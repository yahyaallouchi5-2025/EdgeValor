# -*- coding: utf-8 -*-
"""
studio_mese.py - v9.724 LO STUDIO DEGLI INDICATORI SI RIFA' DA SOLO, una volta al mese.

PERCHE'   (Ya, 30/12/2026: l'Agente deve studiare da solo) quali indicatori hanno retto su ogni mercato cambia con i dati nuovi: qui 306 regole su 113
          mercati e 300 azioni si riprovano con i prezzi del mese, senza nessuno che lo lanci.
QUANDO    alla fine del primo giro notturno del mese (ramo "orari", stagionalita_orari.py), quando i prezzi sono gia' nella cartella di lavoro. Dura circa mezz'ora.
FLUSSO    1) prezzi: <orari>/pubblico/d1, d1x e h1; azioni dal ramo "azioni" (lunghi/, solo i 300 titoli di studi/indicatori/titoli.json);
          2) studi/indicatori: giornaliere.py, studio.js, studio2.js, studio3.js, compila.py, studio4.js, compila.py (stesso ordine di LEGGIMI.md);
          3) controllo(): il risultato nuovo prende il posto di quello di prima solo se e' completo e se le sue previsioni di affidabilita' non sono
             peggiori; altrimenti resta quello di prima e lo si scrive nel log e in "esito";
          4) <orari>/pubblico/studio_mese.json = {"mese","esito","cambi","dati": contenuto di indicatori.json}. La costruzione del sito (agente.py) lo usa
             se e' piu' recente del file del progetto.
REGOLE    mai bloccante per la Stagionalita'; tempo massimo TEMPO; nessuna chiave, nessun servizio esterno a pagamento.
DEBUG     python -m cot_radar.studio_mese dati_orari --subito
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
from datetime import datetime, timezone

from .log import log

RAD = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STUDI = os.path.join(RAD, "studi", "indicatori")
FILE = "studio_mese.json"
TEMPO = 100 * 60


def _json(p):
    try:
        with open(p, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def errore_taratura(d):
    """Di quanto sbaglia l'affidabilita' dichiarata: distanza media, pesata sui casi, tra quanto prevedeva e quanto e' successo (tabella "cal")."""
    c = [x for x in (d.get("cal") or []) if len(x) >= 3 and x[2]]
    return sum(abs(x[0] - x[1]) * x[2] for x in c) / sum(x[2] for x in c) if c else None


def controllo(nuovo, vecchio):
    """"" se il risultato nuovo puo' sostituire il vecchio, altrimenti il motivo."""
    if not isinstance(nuovo, dict) or not nuovo.get("g") or not nuovo.get("m") or not nuovo.get("cal"):
        return "risultato incompleto"
    if set(nuovo["g"]) != set(vecchio["g"]):
        return "gruppi di mercati diversi"
    if len(nuovo["m"]) < .9 * len(vecchio["m"]) or nuovo["n"]["titoli"] < .9 * vecchio["n"]["titoli"]:
        return "troppi mercati o titoli mancanti"
    if nuovo.get("al", "") <= vecchio.get("al", ""):
        return "prezzi non piu' recenti"
    a, b = errore_taratura(nuovo), errore_taratura(vecchio)
    if a is None or b is not None and a > b + 3:
        return f"affidabilita' tarata peggio ({a} contro {b})"
    return ""


def cambi(nuovo, vecchio):
    """Che cosa e' cambiato, per chi fa manutenzione: gruppi in cui la regola consigliata non e' piu' la stessa."""
    r = []
    for g, x in nuovo["g"].items():
        a, b = [t["id"] for t in vecchio["g"][g]["top"]], [t["id"] for t in x["top"]]
        if a != b or vecchio["g"][g]["mem"][2] != x["mem"][2]:
            r.append({"g": g, "prima": a, "ora": b, "memoria": [vecchio["g"][g]["mem"][0], x["mem"][0]]})
    return r


def _azioni(dove, titoli):
    """I prezzi lunghi dei titoli dello studio, dal ramo "azioni"."""
    os.makedirs(dove, exist_ok=True)
    subprocess.run(["git", "fetch", "-q", "--depth", "1", "origin", "azioni"], cwd=RAD, check=True, timeout=600)
    n = 0
    for i in range(0, len(titoli), 60):
        p = subprocess.run(["git", "archive", "FETCH_HEAD"] + [f"lunghi/{t}.json" for t in titoli[i:i + 60]], cwd=RAD, capture_output=True, timeout=300)
        if p.returncode == 0:
            subprocess.run(["tar", "-x", "-C", dove], input=p.stdout, check=True, timeout=300)
            continue
        for t in titoli[i:i + 60]:                                    # un titolo che non c'e' piu' non ferma gli altri
            q = subprocess.run(["git", "show", f"FETCH_HEAD:lunghi/{t}.json"], cwd=RAD, capture_output=True, timeout=60)
            if q.returncode == 0:
                os.makedirs(os.path.join(dove, "lunghi"), exist_ok=True)
                with open(os.path.join(dove, "lunghi", t + ".json"), "wb") as f:
                    f.write(q.stdout)
    if os.path.isdir(os.path.join(dove, "lunghi")):
        n = len(os.listdir(os.path.join(dove, "lunghi")))
    log.info("studio del mese: prezzi di %d titoli su %d", n, len(titoli))
    return n


def studia(storie, lavoro, scade):
    """Esegue lo studio. storie = cartella con pubblico/d1, pubblico/d1x, h1, azioni/lunghi. -> percorso del file nuovo."""
    env = dict(os.environ, STORIE=storie.rstrip("/") + "/", INDICATORI_USCITA=os.path.join(lavoro, "indicatori.json"))
    env.pop("EODHD_API_KEY", None)
    p = lambda n: os.path.join(lavoro, n)
    tit = os.path.join(STUDI, "titoli.json")

    def fai(*gruppi):
        """gruppi di comandi che possono andare insieme"""
        P = [subprocess.Popen(c, cwd=STUDI, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE) for c in gruppi]
        try:
            for x in P:
                _, err = x.communicate(timeout=max(5, scade - time.time()))
                if x.returncode:
                    raise RuntimeError(" ".join(x.args[:3]) + ": " + err.decode("utf-8", "replace")[-300:])
        finally:
            for x in P:
                if x.poll() is None:
                    x.kill()
    nodo, py = "node", sys.executable
    if not os.path.isdir(os.path.join(storie, "lunghe")):
        fai([py, "giornaliere.py"])
    fai([nodo, "studio.js", "0", "2", p("mercati")], [nodo, "studio.js", "1", "2", p("mercati")])
    fai([nodo, "studio2.js", p("mercati"), p("gruppi.json")])
    fai([nodo, "studio3.js", tit, "0", "2", p("az0.json")], [nodo, "studio3.js", tit, "1", "2", p("az1.json")])
    base = [py, "compila.py", p("mercati"), p("gruppi.json"), p("az0.json"), p("az1.json")]
    fai(base)
    fai([nodo, "studio4.js", "/tmp/compila_grezzo.json", tit, p("soldi.json")])
    fai(base + [p("soldi.json")])
    return p("indicatori.json")


def aggiorna(cartella, adesso=None, subito=False):
    """Rifa' lo studio se in questo mese non e' ancora stato fatto. -> esito ("" = nuovo risultato in uso) o None se non toccava."""
    mese = (adesso or datetime.now(timezone.utc)).strftime("%Y-%m")
    f = os.path.join(cartella, "pubblico", FILE)
    v = _json(f) or {}
    if v.get("mese") == mese and not subito:
        return None
    vecchio = v.get("dati") or _json(os.path.join(RAD, "web", "agente", "indicatori.json"))
    t0, lavoro = time.time(), tempfile.mkdtemp(prefix="studio_mese_")
    try:
        storie = os.path.join(lavoro, "storie")
        os.makedirs(storie)
        for d in ("pubblico", "h1", "lunghe"):
            if os.path.isdir(os.path.join(cartella, d)):
                os.symlink(os.path.abspath(os.path.join(cartella, d)), os.path.join(storie, d))
        if os.path.isdir(os.path.join(cartella, "azioni", "lunghi")):  # prova in locale
            os.symlink(os.path.abspath(os.path.join(cartella, "azioni")), os.path.join(storie, "azioni"))
        else:
            _azioni(os.path.join(storie, "azioni"), _json(os.path.join(STUDI, "titoli.json")))
        nuovo = _json(studia(storie, lavoro, t0 + TEMPO))
        esito = controllo(nuovo, vecchio)
        fuori = {"mese": mese, "esito": esito, "cambi": [] if esito else cambi(nuovo, vecchio), "dati": vecchio if esito else nuovo}
    except Exception as e:                                           # noqa: BLE001  si riprova il mese dopo, oppure a mano con --subito
        esito = f"non riuscito ({type(e).__name__}: {str(e)[:200]})"
        fuori = {"mese": mese, "esito": esito, "cambi": [], "dati": vecchio}
    finally:
        shutil.rmtree(lavoro, ignore_errors=True)
    os.makedirs(os.path.dirname(f), exist_ok=True)
    with open(f, "w", encoding="utf-8") as h:
        json.dump(fuori, h, ensure_ascii=False, separators=(",", ":"))
    log.warning("studio del mese %s: %s, %d cambi, %.0f minuti", mese, esito or "nuovo risultato in uso", len(fuori["cambi"]), (time.time() - t0) / 60)
    return esito


if __name__ == "__main__":
    from .log import setup
    setup()
    print(repr(aggiorna(sys.argv[1], subito="--subito" in sys.argv)))
