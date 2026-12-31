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

import unittest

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
    stato = {"av", "c", "gira", "giu", "n", "no", "ok", "on", "ora", "p", "pr", "pri", "si", "sotto", "su", "wrap"}
    css = senza_commenti(leggi("web", "agente", "agente.css"))
    # le regole che adattano il terminale quando il pannello e' aperto (finestre spostate, tabella Paesi piu' stretta) valgono solo sotto html.agp
    for selettori in re.findall(r"([^{}]+)\{", css):
        for s in selettori.split(","):
            if classi(s) & terminale - stato and "@" not in s:
                assert "html.agp" in s or "html.ptmod-on" in s or "html.azaperto .ag" in s, s.strip()     # azaperto: con la scheda di un'azione aperta si sposta l'agente, non il terminale


VIETATE = ("access_token", "refresh_token", "ebAccount.profilo", "ebAccount.email", "ebAccount.utente", "ebAccount.token", "ebAccount.db",
           "ebAccount.rpc", "auth/v1", "paypal", "premium_fino", "prova_fino", "/rest/v1", "document.cookie", "XMLHttpRequest", "sendBeacon")


def test_l_agente_non_legge_i_dati_dell_account():
    for n in sorted(os.listdir(AG)):
        if n.endswith(".js"):
            t = leggi("web", "agente", n)
            t = re.sub(r"^\s*//.*$", "", senza_commenti(t), flags=re.M)
            t = re.sub(r"paypal(?!\.|\w*\()", "", t, flags=re.I)                 # la parola serve a capire la domanda ("accettate PayPal?") e il titolo in borsa: vietato e' l'uso (paypal.Buttons)
            trovate = [v for v in VIETATE if v.lower() in t.lower()]
            assert trovate == [], n
            if n == "3g_laboratorio.js":                                  # una sola funzione, "file(u)": si controllano i suoi indirizzi
                ind = re.findall(r"\bfile\(\s*([^)]{0,40})", t)
                assert ind and all(re.match(r"\"\.\./azioni/titoli/\"|\"agente_indicatori\.json\"|EB_RAW\+\"azioni/lunghi/\"|ORARI\(", x) for x in ind), ind
    # tutti gli altri collegamenti: lista chiusa in test_agente_sicuro_9700.py (un indirizzo nuovo va aggiunto li', dopo averlo guardato)


def test_file_montati_sul_sito(tmp_path):
    from cot_radar import agente
    pagina = agente.monta("<html>" + agente.TAG + ">x</script></html>", str(tmp_path))
    assert re.search(r'data-agente="[0-9a-f]{10}"', pagina)
    for n in ("agente.js", "agente.css", "agente_sapere.json", "agente_rete.json", "agente_indicatori.json"):
        assert (tmp_path / n).stat().st_size > 1000, n
    json.loads((tmp_path / "agente_indicatori.json").read_text(encoding="utf-8"))
    json.loads((tmp_path / "agente_sapere.json").read_text(encoding="utf-8"))
    json.loads((tmp_path / "agente_rete.json").read_text(encoding="utf-8"))


def test_l_avvertenza_c_e_ed_e_una_sola():
    """Ya, 30/12/2026: l'agente ricorda sempre che non e' consulenza finanziaria e che la responsabilita' resta dell'utente, ma UNA volta:
    nella riga fissa sotto la chat, non dentro ogni risposta."""
    volto = leggi("web", "agente", "5_volto.js")
    for frase in ("Dati a scopo informativo, non consulenza finanziaria. Decisioni e responsabilità restano tue.",
                  "Data for information only, not financial advice. Decisions and responsibility remain yours."):
        assert volto.count(frase) == 1
    for n in ("2_sapere.js", "3_ragiona.js", "3b_legami.js", "3c_idee.js", "3d_replica.js", "3e_controllo.js", "3g_laboratorio.js", "3h_classifiche.js", "3i_conti.js", "3j_calcoli.js", "3k_paesi.js", "3l_seguito.js", "3m_livelli.js",
              "3p_candele.js", "3q_notizie.js", "3r_statistica.js", "3s_fornitori.js", "3t_tavola.js", "3u_quadro.js", "3v_conti.js", "3w_prova.js", "3y_analista.js",
              "3z_casi.js", "3z2_casi.js", "3z3_casi.js", "3z4_basic.js", "4_dialogo.js"):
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


def test_si_legge_anche_sui_telefoni_non_aggiornati():
    """Safari prima della 16.4 rifiuta l'intero file se trova (?<= o (?<!: agente morto e riquadro rosso sul terminale (collaudo 30/12/2026)."""
    for cartella in ("js", "agente"):
        for n in sorted(os.listdir(os.path.join(R, "web", cartella))):
            if n.endswith(".js"):
                assert not re.search(r"\(\?<[=!]", leggi("web", cartella, n)), n


def test_le_formule_non_sono_codice():
    """Laboratorio: la formula scritta dall'utente (o dall'agente) passa da un linguaggio chiuso, mai da eval."""
    for f in (("web", "js", "13e_laboratorio.js"), ("web", "agente", "3g_laboratorio.js"), ("web", "js", "13c_candele.js")):
        t = re.sub(r"//.*$", "", senza_commenti(leggi(*f)), flags=re.M)
        assert not re.search(r"\beval\(|new Function\(|setTimeout\(\s*[\"'`]", t), f


NODE = unittest.skipIf(not shutil.which("node"), "serve Node")


def node(nome, *arg):
    esito = subprocess.run(["node", os.path.join(R, "tests", nome), *arg], capture_output=True, text=True, timeout=400)
    assert esito.returncode == 0, esito.stdout[-3000:] + esito.stderr[-3000:]


@NODE
def test_risposte_senza_buchi():
    node("agente_9700.js")


@NODE
def test_laboratorio_degli_indicatori():
    node("agente_laboratorio_9700.js")


@NODE
def test_robustezza_dal_collaudo(tmp_path):
    from cot_radar import premium
    basic, _ = premium.separa(json.loads(leggi("tests", "dati_agente.json"))["D"])
    f = tmp_path / "basic.json"
    f.write_text(json.dumps(basic), encoding="utf-8")
    node("agente_robusto_9700.js", str(f))


@NODE
def test_il_guardiano_riconosce_i_messaggi_delicati():
    """246 messaggi scritti da due collaudatori che non conoscevano le regole: ogni categoria ha una quota minima, chi sta male non riceve mai
    mercati o proposte, e le domande normali non vengono fermate."""
    node("agente_guardiano_9700.js")


@NODE
def test_le_risposte_preparate_e_i_testi_per_il_basic():
    node("agente_casi_9700.js")


@NODE
def test_le_risposte_avanzate():
    """v9.704: scatola chiusa, guasti invisibili, limiti, messaggi delicati, Basic."""
    node("agente_lettore_9704.js")


@NODE
def test_le_formule_fisse():
    """v9.720: stessa definizione e stessi numeri in italiano e in inglese, nessuna domanda presa per sbaglio."""
    node("agente_formule_9720.js")


@NODE
def test_i_conti_dello_statistico():
    node("agente_statistica_9700.js")


def test_le_frasi_del_guardiano_stanno_solo_compresse():
    """contengono volgarita' e messaggi inventati di persone in difficolta': in un archivio pubblico non si leggono aprendo il file"""
    for f in (("strumenti", "assistente", "guardia.b64"), ("tests", "dati_guardiano.b64")):
        t = leggi(*f)
        assert re.fullmatch(r"[A-Za-z0-9+/=\n]+", t), f
    assert not [n for n in os.listdir(os.path.join(R, "strumenti", "assistente")) if re.match(r"guardia.*\.(txt|json|tsv)$", n)]


def test_scatola_nera_dell_agente():
    """Un'app che si pianta deve lasciare traccia (Ya, 30/12/2026): passi annotati prima, segnalazione alla riapertura, mai il testo delle domande."""
    from cot_radar import sorveglianza as V
    un = [{"sezione": "Agente: app interrotta", "messaggio": 'passo "voce: ascolto" da 6 s; iPhone 26, app', "n": 1}]
    assert len(V.problemi_terminale(un)) == 1 and "voce: ascolto" in V.problemi_terminale(un)[0]
    assert V.problemi_terminale([{"sezione": "Grafico candele", "messaggio": "x", "n": 1}]) == []
    t = leggi("web", "js", "51_agente.js")
    i = t.index("window.ebNero=")
    assert "ebAgenteNero" in t[i:i + 200] and "pagehide" in t
    for n in ("5_volto.js", "6_voce.js"):
        for x in re.findall(r"\bnero\(([^)]*)\)", leggi("web", "agente", n)):                  # solo nomi di passi, mai la domanda
            assert not re.search(r"\b(?:q|testo|t|NOME)\b", x) or x.startswith('"'), x



def test_la_voce_non_ripete_l_avvertenza():
    """Ya, 30/12/2026: a voce l'avviso a ogni risposta e' insopportabile. Resta scritto nella riga fissa sotto la chat."""
    t = senza_commenti(leggi("web", "agente", "6_voce.js"))
    assert not re.search(r"consiglio finanziario|consulenza|financial advice", t)
