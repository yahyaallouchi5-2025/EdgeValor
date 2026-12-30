# -*- coding: utf-8 -*-
"""v9.700 AGENTE EDGEVALOR: regole che non si devono rompere.

1) ISOLAMENTO: lo stile dell'agente non tocca il terminale (ogni regola parte da una classe sua) e nessuna classe ha lo stesso nome di
   una del terminale (il 30/12/2026 ".ag-b" era anche la card dell'Agenda: aprire l'agente l'avrebbe ridotta a 36 pixel).
2) RISERVATEZZA (Ya, 30/12/2026: "restrizioni ovvero non leggere dati profilo utente (e-mail) pagamento ecc dati sensibili"): nel codice
   dell'agente non compaiono le funzioni e i campi dell'account, tranne aprire una finestra gia' esistente.
3) CONOSCENZA: ogni argomento, legame e visita punta a cose che esistono.
4) RISPOSTE: il motore gira in Node con dati finti e non lascia buchi (undefined, NaN, graffe).
"""
import json
import os
import re
import shutil
import subprocess

import pytest

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AG = os.path.join(R, "web", "agente")


def leggi(*p):
    with open(os.path.join(R, *p), encoding="utf-8") as f:
        return f.read()


def senza_commenti(t):
    return re.sub(r"/\*.*?\*/", "", t, flags=re.S)


def regole(css):
    """(selettore, corpo) di ogni regola, anche dentro @media e @container; @keyframes esclusi."""
    t = re.sub(r"@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})*\s*\}", "", senza_commenti(css))
    t = re.sub(r"@(?:media|container|supports)[^{]*\{", "", t)
    for m in re.finditer(r"([^{}]+)\{([^{}]*)\}", t):
        yield m.group(1).strip(), m.group(2)


def test_ogni_regola_dell_agente_parte_da_una_sua_classe():
    fuori = [s.strip() for sel, _ in regole(leggi("web", "agente", "agente.css")) for s in sel.split(",")
             if s.strip() and not re.match(r"(html)?\.?(ag[\w-]*)|#ag\b|\.pensa \.ag|\.ag", s.strip()) and ".ag" not in s]
    assert fuori == []


def test_nessuna_classe_dell_agente_esiste_nel_terminale():
    classi = lambda t: set(re.findall(r"\.(-?[_a-zA-Z][\w-]*)", senza_commenti(t)))
    stile = leggi("web", "stile.css")
    terminale = classi(stile[:stile.index("v9.700")])
    # nomi di stato, sempre legati a un contenitore dell'agente (test sopra)
    stato = {"av", "c", "gira", "giu", "n", "ok", "on", "ora", "p", "pr", "pri", "sotto", "su", "wrap"}
    assert classi(leggi("web", "agente", "agente.css")) & terminale - stato == set()


VIETATE = ("access_token", "refresh_token", "ebAccount.profilo", "ebAccount.email", "ebAccount.utente", "ebAccount.token", "ebAccount.db",
           "ebAccount.rpc", "auth/v1", "paypal", "premium_fino", "prova_fino", "/rest/v1", "document.cookie", "XMLHttpRequest", "sendBeacon")


def test_l_agente_non_legge_i_dati_dell_account():
    for n in sorted(os.listdir(AG)):
        if n.endswith(".js"):
            t = leggi("web", "agente", n)
            t = re.sub(r"^\s*//.*$", "", senza_commenti(t), flags=re.M).replace('paypal:"PYPL"', "")   # qui e' il titolo in borsa
            trovate = [v for v in VIETATE if v.lower() in t.lower()]
            assert trovate == [], n
            for u in re.findall(r"fetch\(\s*([^,)]+)", t):                 # solo file del terminale stesso
                assert re.match(r"[\"'`]\.\./", u.strip()), (n, u)


def test_file_montati_sul_sito(tmp_path):
    from cot_radar import agente
    pagina = agente.monta("<html>" + agente.TAG + ">x</script></html>", str(tmp_path))
    assert re.search(r'data-agente="[0-9a-f]{10}"', pagina)
    for n in ("agente.js", "agente.css", "agente_sapere.json", "agente_rete.json"):
        assert (tmp_path / n).stat().st_size > 1000, n
    json.loads((tmp_path / "agente_sapere.json").read_text(encoding="utf-8"))
    json.loads((tmp_path / "agente_rete.json").read_text(encoding="utf-8"))


def test_l_avvertenza_c_e_ed_e_una_sola():
    """Ya, 30/12/2026: l'agente ricorda sempre che non e' consulenza finanziaria e che la responsabilita' resta dell'utente, ma UNA volta:
    nella riga fissa sotto la chat, non dentro ogni risposta."""
    volto = leggi("web", "agente", "5_volto.js")
    for frase in ("Dati a scopo informativo, non consulenza finanziaria. Decisioni e responsabilità restano tue.",
                  "Data for information only, not financial advice. Decisions and responsibility remain yours."):
        assert volto.count(frase) == 1
    for n in ("2_sapere.js", "3_ragiona.js", "3b_legami.js", "3c_idee.js", "3d_replica.js", "3e_controllo.js", "4_dialogo.js"):
        t = re.sub(r"^\s*//.*$", "", senza_commenti(leggi("web", "agente", n)), flags=re.M)
        assert not re.search(r"consulenza finanziaria|consiglio di investimento|investment advice|financial advice", t), n


def test_conoscenza_coerente():
    K = json.loads(leggi("web", "agente", "sapere.json"))
    ids = {c["id"] for c in K["concetti"]}
    assert len(ids) == len(K["concetti"]) >= 170
    for c in K["concetti"]:
        assert set(c["r"]) <= ids, c["id"]
        for k in ("di", "de", "li", "le"):
            assert c.get(k) and "|" not in c[k], (c["id"], k)
    V = {v["id"] for v in K["legami"]["variabili"]} if isinstance(K["legami"], dict) and isinstance(K["legami"].get("variabili"), list) else None
    if V:
        for x in K["legami"]["legami"]:
            assert x[0] in V and x[1] in V, x


@pytest.mark.skipif(not shutil.which("node"), reason="serve Node")
def test_risposte_senza_buchi():
    esito = subprocess.run(["node", os.path.join(R, "tests", "agente_9700.js")], capture_output=True, text=True, timeout=180)
    assert esito.returncode == 0, esito.stdout[-3000:] + esito.stderr[-3000:]
