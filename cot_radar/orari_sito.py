# -*- coding: utf-8 -*-
"""
orari_sito.py - v9.669 STAGIONALITA' ORARIA DENTRO IL SITO, PROTETTA COME GLI ALTRI DATI PREMIUM.

PERCHE' (Ya, 27/12/2026: "dati non piu' scaricabili da fuori"): le tabelle orarie di ogni strumento stavano in chiaro
nel ramo "orari" e la scheda le leggeva da li': il Basic era fermato solo dall'interfaccia. Ora:
  1) il giro del sito copia i file in <sito>/orari/ e li protegge con la chiave della pubblicazione (premium.py),
     la stessa dei file delle azioni: li apre solo chi ha il Premium;
  2) nel ramo "orari" gli stessi file vengono chiusi con il Secret ARCHIVIO_KEY (chiusi.py, tipo "orari"): il passo
     va aggiunto a mano in .github/workflows/orari.yml, perche' le patch non possono toccare i workflow.

COSA RESTA IN CHIARO (voluto):
  - indice.json: l'elenco degli strumenti serve anche al Basic per il menu;
  - EURUSD.FOREX (tabelle e ore della settimana): e' l'assaggio aperto al Basic (v9.650) e la mappa della vetrina;
  - semplice/<SIMBOLO>.json: solo nome e Stagionalita' semplice, per le pagine pubbliche dei link condivisi (v9.631).
    Lo scrive questo modulo a partire dal file completo: il giro notturno degli orari non cambia.

FLUSSO: git fetch del ramo "orari" -> file in chiaro dal ramo + file chiusi aperti con chiusi.dal_ramo() -> scrittura.
MAI BLOCCANTE: se il ramo non si legge o la chiave manca, il sito esce lo stesso e la scheda ripiega sul ramo dei dati
  (finche' i file sono in chiaro li') oppure mostra il suo stato "non disponibile".
DEBUG: python -c "from cot_radar import orari_sito; print(orari_sito.copia_nel_sito('/tmp/prova_sito'))"
"""
import io
import json
import os
import subprocess
import tarfile

from .log import log

APERTI = ("EURUSD.FOREX",)                       # strumenti in chiaro anche nel sito (assaggio del Basic)
CARTELLE = ("", "oresett/")                      # "" = tabelle di ogni strumento; oresett = ore per settimana


def _nomi(elenco):
    """Dai percorsi del ramo: solo pubblico/<file>.json e pubblico/oresett/<file>.json."""
    out = []
    for p in elenco:
        if not p.startswith("pubblico/") or not p.endswith(".json"):
            continue
        r = p[len("pubblico/"):]
        if "/" not in r or (r.startswith("oresett/") and r.count("/") == 1):
            out.append(r)
    return sorted(set(out))


def scrivi(file, dest):
    """file = {nome relativo: contenuto in byte} -> scrive <dest>/... protetto. Ritorna (protetti, in chiaro, semplici)."""
    from . import premium
    protetti = chiari = semplici = 0
    for nome, b in sorted(file.items()):
        try:
            d = json.loads(b)
        except ValueError:
            log.warning("orari nel sito: %s non e' un JSON valido, saltato", nome)
            continue
        sim = nome.split("/")[-1][:-5]
        aperto = nome == "indice.json" or sim in APERTI
        p = os.path.join(dest, nome)
        os.makedirs(os.path.dirname(p), exist_ok=True)
        with open(p, "w", encoding="utf-8") as fh:
            json.dump(d if aperto else premium.file_premium(d), fh, ensure_ascii=False, separators=(",", ":"))
        protetti, chiari = protetti + (not aperto), chiari + aperto
        if "/" not in nome and nome != "indice.json" and isinstance(d, dict) and d.get("smart"):
            q = os.path.join(dest, "semplice", nome)                     # per i link condivisi: niente tabelle orarie
            os.makedirs(os.path.dirname(q), exist_ok=True)
            with open(q, "w", encoding="utf-8") as fh:
                json.dump({"s": d.get("s") or sim, "n": d.get("n"), "smart": d["smart"]}, fh, ensure_ascii=False,
                          separators=(",", ":"))
            semplici += 1
    return protetti, chiari, semplici


def copia_nel_sito(out, ramo="orari"):
    """Copia e protegge la Stagionalita' oraria in <out>/orari/. True se ha scritto qualcosa."""
    dest = os.path.join(out, "orari")
    git = lambda *a: subprocess.run(["git"] + list(a), check=True, timeout=180, capture_output=True).stdout
    try:
        git("fetch", "-q", "--depth", "1", "origin", ramo)
        nomi = _nomi(git("ls-tree", "-r", "--name-only", "FETCH_HEAD", "pubblico").decode().split("\n"))
        file = {}
        if nomi:
            tar = git("archive", "FETCH_HEAD", *["pubblico/" + n for n in nomi])
            with tarfile.open(fileobj=io.BytesIO(tar)) as tf:
                for m in tf.getmembers():
                    if m.isfile() and m.name.startswith("pubblico/") and ".." not in m.name:
                        file[m.name[len("pubblico/"):]] = tf.extractfile(m).read()
        from . import chiusi                                             # file chiusi nel ramo (dopo il passo in orari.yml)
        for n, b in chiusi.dal_ramo().items():
            if n.startswith("pubblico/") and n[len("pubblico/"):] in _nomi([n]):
                file[n[len("pubblico/"):]] = b
        if not file:
            log.warning("orari nel sito: nessun file della Stagionalita' nel ramo '%s'", ramo)
            return False
        p, c, s = scrivi(file, dest)
        try:                                                             # v9.700 quadro dei prezzi per le idee dell'agente (mai bloccante)
            from . import agente_quadro
            d1, lunghe, smart = {}, {}, {}
            for cart, dove in (("pubblico/d1", d1), ("pubblico/d1x", lunghe)):          # d1x = storia dal 2000: serve ai mesi e ai legami anno per anno
                try:
                    with tarfile.open(fileobj=io.BytesIO(git("archive", "FETCH_HEAD", cart))) as tf:
                        for m in tf.getmembers():
                            if m.isfile() and m.name.endswith(".json"):
                                dove[os.path.basename(m.name)[:-5]] = json.loads(tf.extractfile(m).read()).get("d")
                except Exception as e:                                       # noqa: BLE001  senza la storia lunga il quadro si fa lo stesso
                    if dove is d1:
                        raise
                    log.warning("quadro dell'agente senza storia lunga (%s)", type(e).__name__)
            for n, b in file.items():
                if "/" not in n and n != "indice.json":
                    smart[n[:-5]] = json.loads(b).get("smart")
            d1.update(agente_quadro.materie())                           # v9.810 caffe', cacao, cotone, bestiame: chiusure dal nostro archivio
            agente_quadro.nel_sito(d1, smart, dest, lunghe)
        except Exception as e:                                           # noqa: BLE001
            log.warning("quadro dell'agente non scritto (%s: %s)", type(e).__name__, e)
        log.info("orari nel sito: %d file protetti, %d in chiaro, %d per i link condivisi (%s)", p, c, s, dest)
        return True
    except Exception as e:
        log.warning("orari nel sito: ramo '%s' non copiato (%s): la scheda legge dal ramo dei dati", ramo, type(e).__name__)
        return False
