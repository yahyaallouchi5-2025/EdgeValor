# -*- coding: utf-8 -*-
"""
chiusi.py - v9.578 DATI PREMIUM CIFRATI ANCHE NEI RAMI DI GITHUB (Ya, 23/12/2026).

PERCHE'
  Sul sito i dati Premium escono cifrati (premium.py), ma il repository e' pubblico: nei rami "azioni" e "storico" gli
  stessi file si leggevano in chiaro. Qui si chiudono all'origine, con una chiave che vive solo nei Secrets di GitHub.

CHIAVE: Secret ARCHIVIO_KEY (una frase di almeno 24 caratteri, scritta da Ya; va conservata: senza, i file non si riaprono).
  - Secret assente e nessun file chiuso: tutto resta come prima (solo un avviso nel log);
  - Secret assente o sbagliato con file gia' chiusi: ERRORE e il giro si ferma. Mai pubblicare o salvare dati vuoti.

DUE FORME
  azioni  (ramo riscritto a ogni giro): un archivio unico in chiuso/pNNN.bin, a pezzi sotto il limite di GitHub (100 MB);
  storico (ramo con la storia dei commit): ogni file diventa <file>.enc; se il contenuto non cambia il .enc non si tocca.

USO: python -m cot_radar.chiusi apri|chiudi <cartella> azioni|storico
DEBUG: python -c "from cot_radar import chiusi as c; print(c.elenco('dati_azioni', 'azioni')[:5])"
"""
import glob
import hashlib
import io
import json
import os
import subprocess
import sys
import tarfile

from .log import log

PEZZO = 45 * 1024 * 1024
MINIMO = 24
# file Premium dei due rami (gli altri restano leggibili: servono al terminale e alla sorveglianza)
PREMIUM = {
    "azioni": ["grezzi", "satellite_registro.json", "satellite_sfidante.json"] + ["pubblico/" + x for x in (
        "titoli", "bilanci", "bilanci_storia", "dividendi", "notizie", "intraday", "profili", "indice.json", "top.json",
        "satellite.json", "bilanci.json", "mag7.json", "miliardari.json", "insider_gruppo.json", "agente_azioni.json")],
    # v9.794 (ispezione del 1/1/2027) anche i registri: dentro ci sono i segnali Forex, le azioni del Forecaster e gli ingressi della card Opportunita', tutti Premium.
    #   Li leggono solo i giri di GitHub, che aprono l'archivio prima (sito.yml, notifiche.yml); gli avvisi sul telefono leggono verifica.json del sito, gia' cifrato
    "storico": ["portafogli/*.json", "segnali/dati_notifiche.json", "segnali/fotografia.json", "segnali/registro.jsonl", "segnali/prova_contro.jsonl",
                "forecaster/registro.jsonl", "ritracciamenti/*.json"],
    # v9.669 Stagionalita' oraria: tabelle di ogni strumento e ore per settimana (orari_sito.py le porta nel sito)
    "orari": ["pubblico/*.json", "pubblico/oresett"],
}
# file che restano in chiaro anche se rientrano negli elenchi sopra: l'elenco degli strumenti e l'assaggio del Basic
ESCLUSI = {"orari": ("pubblico/indice.json", "pubblico/EURUSD.FOREX.json", "pubblico/oresett/EURUSD.FOREX.json")}


class ChiaveErrata(RuntimeError):
    """File chiusi presenti ma Secret assente o diverso da quello usato per chiuderli."""


def chiave():
    """32 byte ricavati dal Secret ARCHIVIO_KEY; None se il Secret non c'e' o e' troppo corto."""
    f = (os.environ.get("ARCHIVIO_KEY") or "").strip()
    if not f:
        return None
    if len(f) < MINIMO:
        raise ChiaveErrata("ARCHIVIO_KEY troppo corta: servono almeno %d caratteri" % MINIMO)
    return hashlib.scrypt(f.encode(), salt=b"edgevalor-archivio-1", n=2 ** 15, r=8, p=1, maxmem=2 ** 26, dklen=32)


def _aes(k):
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    return AESGCM(k)


def cifra(dati, k):
    iv = os.urandom(12)
    return iv + _aes(k).encrypt(iv, dati, None)


def decifra(b, k):
    if not k:
        raise ChiaveErrata("file chiusi presenti ma manca il Secret ARCHIVIO_KEY")
    from cryptography.exceptions import InvalidTag
    try:
        return _aes(k).decrypt(b[:12], b[12:], None)
    except InvalidTag:
        raise ChiaveErrata("ARCHIVIO_KEY diversa da quella usata per chiudere i file")


def elenco(cartella, tipo):
    """Percorsi (relativi) dei file Premium presenti in chiaro nella cartella."""
    out = []
    for x in PREMIUM[tipo]:
        for p in glob.glob(os.path.join(cartella, x)):
            if os.path.isdir(p):
                out += [os.path.join(r, f) for r, _, ff in os.walk(p) for f in ff]
            else:
                out.append(p)
    via = ESCLUSI.get(tipo, ())
    return sorted(n for n in (os.path.relpath(p, cartella).replace(os.sep, "/") for p in out) if n not in via)


def _leggi(p):
    with open(p, "rb") as f:
        return f.read()


def _scrivi(p, b):
    os.makedirs(os.path.dirname(p) or ".", exist_ok=True)
    with open(p, "wb") as f:
        f.write(b)


def _scompatta(dati):
    """archivio -> {percorso: contenuto}; percorsi strani scartati."""
    with tarfile.open(fileobj=io.BytesIO(dati), mode="r:gz") as t:
        return {m.name: t.extractfile(m).read() for m in t.getmembers()
                if m.isfile() and not m.name.startswith("/") and ".." not in m.name.split("/")}


def _stati(cartella):
    """Riassunti senza dati Premium per la sorveglianza, che legge il ramo dall'esterno e non ha la chiave."""
    try:
        d = json.loads(_leggi(os.path.join(cartella, "pubblico", "mag7.json")))
        _scrivi(os.path.join(cartella, "pubblico", "mag7_stato.json"), json.dumps({
            "aggiornato": d.get("aggiornato"),
            "titoli": [{"t": t.get("t"), **{c: bool(t.get(c)) for c in ("p", "w_sp", "w_ndx")}} for t in d.get("titoli") or []],
            "indici": {i: {"peso7": (v or {}).get("peso7")} for i, v in (d.get("indici") or {}).items()
                       if isinstance(v, dict)}}).encode())
    except (OSError, ValueError) as e:
        log.warning("chiusi: stato delle Magnifiche 7 non scritto (%s)", type(e).__name__)
    try:
        d = json.loads(_leggi(os.path.join(cartella, "pubblico", "miliardari.json")))
        _scrivi(os.path.join(cartella, "pubblico", "miliardari_stato.json"), json.dumps({
            "agg": d.get("agg"), "investitori": [{"chi": s.get("chi"), "periodo": s.get("periodo")}
                                                 for s in d.get("investitori") or []]}, ensure_ascii=False).encode())
    except (OSError, ValueError) as e:
        log.warning("chiusi: stato dei grandi investitori non scritto (%s)", type(e).__name__)


def chiudi(cartella, tipo):
    """Cifra i file Premium e toglie le copie in chiaro (solo dopo averle rilette dal cifrato). -> numero di file chiusi."""
    k = chiave()
    if tipo == "azioni":
        _stati(cartella)
    if not k:
        log.warning("chiusi: Secret ARCHIVIO_KEY assente, i dati Premium del ramo %s restano leggibili", tipo)
        return 0
    nomi = elenco(cartella, tipo)
    if tipo == "storico":
        for n in nomi:
            p, q = os.path.join(cartella, n), os.path.join(cartella, n + ".enc")
            b = _leggi(p)
            if not (os.path.exists(q) and decifra(_leggi(q), k) == b):
                _scrivi(q, cifra(b, k))
                assert decifra(_leggi(q), k) == b
            os.remove(p)
    elif nomi:
        buf = io.BytesIO()
        with tarfile.open(fileobj=buf, mode="w:gz", compresslevel=6) as t:
            for n in nomi:
                t.add(os.path.join(cartella, n), arcname=n)
        c = cifra(buf.getvalue(), k)
        for p in glob.glob(os.path.join(cartella, "chiuso", "p*.bin")):
            os.remove(p)
        for i in range(0, len(c), PEZZO):
            _scrivi(os.path.join(cartella, "chiuso", "p%03d.bin" % (i // PEZZO)), c[i:i + PEZZO])
        if len(_scompatta(decifra(_pezzi(cartella), k))) != len(nomi):
            raise RuntimeError("archivio cifrato incompleto")
        for n in nomi:
            os.remove(os.path.join(cartella, n))
        log.info("chiusi: archivio di %d MB", len(c) // 2 ** 20)
    log.info("chiusi: %d file Premium cifrati nel ramo %s", len(nomi), tipo)
    return len(nomi)


def _pezzi(cartella):
    return b"".join(_leggi(p) for p in sorted(glob.glob(os.path.join(cartella, "chiuso", "p*.bin"))))


def apri(cartella, tipo):
    """Rimette in chiaro i file nella cartella di lavoro (mai nel ramo). -> numero di file aperti."""
    if tipo == "storico":
        q = [os.path.join(r, f) for r, _, ff in os.walk(cartella) for f in ff if f.endswith(".enc")]
        k = chiave() if q else None
        for p in q:
            _scrivi(p[:-4], decifra(_leggi(p), k))
        log.info("chiusi: %d file aperti (%s)", len(q), tipo)
        return len(q)
    b = _pezzi(cartella)
    if not b:
        return 0
    d = _scompatta(decifra(b, chiave()))
    for n, x in d.items():
        _scrivi(os.path.join(cartella, n), x)
    for p in glob.glob(os.path.join(cartella, "chiuso", "p*.bin")):
        os.remove(p)
    log.info("chiusi: %d file aperti (%s)", len(d), tipo)
    return len(d)


_RAMO = {}                 # commit -> file aperti: il ramo si apre una volta sola per giro


def dal_ramo(ref="FETCH_HEAD"):
    """File Premium del ramo "azioni" gia' scaricato (git fetch): {percorso: contenuto}. {} se il ramo non e' chiuso."""
    git = lambda *a: subprocess.run(["git"] + list(a), check=True, timeout=300, capture_output=True).stdout
    c = git("rev-parse", ref).decode().strip()
    if c not in _RAMO:
        nomi = sorted(x for x in git("ls-tree", "-r", "--name-only", c, "chiuso").decode().split() if x.endswith(".bin"))
        _RAMO.clear()
        _RAMO[c] = _scompatta(decifra(b"".join(git("show", c + ":" + n) for n in nomi), chiave())) if nomi else {}
    return _RAMO[c]


def main(argv):
    if len(argv) != 4 or argv[1] not in ("apri", "chiudi") or argv[3] not in PREMIUM:
        print(__doc__)
        return 2
    try:
        print(argv[1], {"apri": apri, "chiudi": chiudi}[argv[1]](argv[2], argv[3]), "file")
        return 0
    except Exception as e:
        print("::error::chiusi: %s non riuscito (%s: %s)" % (argv[1], type(e).__name__, e))
        return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
