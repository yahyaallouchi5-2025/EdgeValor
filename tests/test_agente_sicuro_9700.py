# -*- coding: utf-8 -*-
"""v9.700 AGENTE EDGEVALOR: A CHE COSA PUO' ARRIVARE. Se una di queste prove cade, la versione non si pubblica.

DA DOVE VIENE (Ya, 30/12/2026): "agente meglio che non vede i dati vulnerabili e non puo' arrivarci, altrimenti puo' sottrarre i dati sensibili come
la carta... questa parte deve essere solidissima". Il principio: quello che l'agente non puo' raggiungere non lo puo' nemmeno rivelare.
  1) LISTA CHIUSA dei collegamenti: ogni fetch dell'agente deve essere uno di quelli scritti qui, tutti file di dati di mercato. Uno nuovo va
     aggiunto a mano in questa lista, dopo averlo guardato.
  2) LISTA CHIUSA delle caselle del browser che legge o scrive: solo le sue. La sessione dell'utente sta in altre caselle.
  3) Nessun altro modo di uscire dalla pagina (WebSocket, sendBeacon, cookie, import dinamico) e nessuna esecuzione di testo come codice.
  4) Le parole di recupero, le password e i messaggi di chi sta male non finiscono nel Registro ne' nella memoria della finestra."""
import os
import re

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AG = os.path.join(R, "web", "agente")
FILE = sorted(n for n in os.listdir(AG) if n.endswith(".js"))


def codice(n):
    with open(os.path.join(AG, n), encoding="utf-8") as f:
        t = re.sub(r"/\*.*?\*/", "", f.read(), flags=re.S)
    return re.sub(r"(?m)^\s*//.*$", "", t)


# file -> inizio di ogni indirizzo ammesso (testo esatto dopo "fetch(")
COLLEGAMENTI = {
    "2_sapere.js": ['"../azioni/"+c+"/"', 'RAW+"azioni/bilanci_mondo/"'],                       # utili, notizie, dividendi, bilanci di un titolo
    "3c_idee.js": ['"../orari/agente_quadro.json"'],                                             # il quadro dei mercati del giorno
    "3d_replica.js": ['"../azioni/"+p'],                                                         # portafogli pubblici dei grandi investitori
    "3g_laboratorio.js": ["u,"],                                                                 # una sola funzione, file(u): indirizzi controllati in test_agente_9700
    "3q_notizie.js": ["BASE()"],                                                                 # reazioni dei prezzi ai dati macro (ramo pubblico)
    "3t_tavola.js": ["u)"],                                                                      # la tavola delle azioni della sera
    "3y2_banco.js": ["BR()+"],                                                                   # portafogli pubblici, date delle uscite, tasso Fed
    "3y_analista.js": ["b)"],                                                                    # storia del tasso della Fed (ramo pubblico)
}
CASELLE = {"ebAgente", "ebAgenteLezioni", "ebAgenteVisto", "ebSide", "ebAgenteChat", "ebAgenteAvanzate"}
USCITE = ("WebSocket", "EventSource", "sendBeacon", "XMLHttpRequest", "document.cookie", "indexedDB", "navigator.credentials", "importScripts",
          "new Function", "eval(", "import(", ".rpc(", "auth/v1", "/rest/v1", "/functions/v1", "getSession", "access_token", "refresh_token")


def test_ogni_collegamento_e_nella_lista_chiusa():
    for n in FILE:
        for u in re.findall(r"\bfetch\(\s*(.{0,60})", codice(n)):
            assert any(u.startswith(x) for x in COLLEGAMENTI.get(n, [])), (n, u)


def test_gli_indirizzi_passati_per_nome_sono_dati_di_mercato():
    t = codice("3t_tavola.js")
    ind = re.findall(r"\bu\s*=\s*([\"'`][^;,]{0,60})", t)
    assert ind and all(re.match(r"[\"'`]\.\./azioni/", x) for x in ind), ind
    t = codice("3y_analista.js")
    assert 'orari/pubblico/d1/DFF.FRED.json' in t
    t = codice("3q_notizie.js")
    assert re.search(r'BASE=\(\)=>.{0,140}"orari/pubblico/impatto/"', t)


def test_legge_solo_le_sue_caselle():
    for n in FILE:
        t = codice(n)
        for k in re.findall(r"(?:local|session)Storage\.(?:get|set|remove)Item\(\s*([^,)]+)", t):
            k = k.strip()
            if k == "k":                                                                         # 3e_controllo.js: leggi(k)/scrivi(k): si controllano i nomi
                nomi = set(re.findall(r"\b(?:leggi|scrivi)\(\s*\"([^\"]+)\"", t))
                assert nomi and nomi <= CASELLE, (n, nomi)
            else:
                assert k.strip("\"'") in CASELLE, (n, k)
        assert not re.search(r"(?:local|session)Storage\.(?:key|length|clear)|Object\.(?:keys|entries)\((?:local|session)Storage", t), n


def test_nessun_altra_uscita():
    for n in FILE:
        t = codice(n)
        if n == "3x_guardiano.js":                                                               # qui quelle parole servono a riconoscerle nei messaggi
            t = re.sub(r"const CODICE=/.*?/i;", "", t)
        for v in USCITE:
            assert v not in t, (n, v)


def test_le_risposte_avanzate_girano_in_una_scatola_chiusa():
    """v9.704: il programma scritto dal modello esterno gira solo in un riquadro senza rete e senza origine; l'accesso dell'utente resta al terminale."""
    t = codice("7_lettore.js")
    assert '"sandbox","allow-scripts")' in t and "allow-same-origin" not in t
    assert "default-src 'none'" in t and "connect-src" not in t
    assert not re.search(r"\bfetch\(|ebAccount|token\(", t)
    assert not re.search(r"\beval\b", t.replace("(0,eval)", "").replace("'unsafe-eval'", "")), "eval solo dentro la scatola"
    assert t.count("(0,eval)") == 1 and t.index("const DENTRO=") < t.index("(0,eval)") < t.index("const PAGINA=")
    with open(os.path.join(R, "web", "js", "51_agente.js"), encoding="utf-8") as f:
        s = f.read()
    i = s.index("window.ebAgenteAvanzate=")
    corpo = s[i:s.index("finally{clearTimeout(t);}};", i)]                                          # v9.763 la funzione intera, non i primi 1500 caratteri: il divieto vale fino in fondo
    assert "/functions/v1/agente-lettore" in corpo and "email" not in corpo
    f1 = open(os.path.join(R, "supabase", "functions", "agente-lettore", "index.ts"), encoding="utf-8").read()
    # v9.753 le chiavi le legge modelli.ts (Haiku, Gemini, Grok), sempre e solo dai Secret; nel codice non ce n'e' nessuna
    f2 = open(os.path.join(R, "supabase", "functions", "agente-lettore", "modelli.ts"), encoding="utf-8").read()
    assert "Deno.env.get(m.chiave)" in f2 and all('"%s"' % k in f2 for k in ("ANTHROPIC_API_KEY", "GEMINI_API_KEY", "XAI_API_KEY"))
    assert not re.search(r"sk-ant-|AIza[0-9A-Za-z_-]{20}|xai-[0-9A-Za-z]{20}", f1 + f2)
    # al modello non arriva mai chi scrive: nei corpi delle richieste non c'e' l'utente
    assert not re.search(r"JSON\.stringify\([^)]*(?:utente|email|p_utente)", f2)
    assert re.search(r"agente_lettore_prendi\(uuid.*from public, anon, authenticated", open(os.path.join(R, "supabase", "sql", "2026-12-30_agente_lettore.sql"), encoding="utf-8").read())


def test_i_messaggi_delicati_non_restano():
    g = codice("3x_guardiano.js")
    for classe in ("vita", "segreto", "controllo", "difficolta"):
        for m in re.finditer(r'esci\("%s",' % classe, g):
            pezzo = g[m.start():m.start() + 2600]
            assert "umano:1" in pezzo.split("esci(", 2)[1] if "esci(" in pezzo[5:] else "umano:1" in pezzo, (classe, pezzo[:80])
    assert g.count("nascondi:1") >= 2
    v = codice("5_volto.js")
    assert "if(r.nascondi)" in v                                                                 # la bolla dell'utente viene coperta
    # chi e' "umano" non puo' essere segnalato: il testo non parte verso il Registro
    assert re.search(r"\.umano", v), "le risposte umane devono restare senza segnalazione"


def test_il_guardiano_viene_prima_di_tutti():
    t = codice("4_dialogo.js")
    assert t.index("A.gd.guarda(") < t.index("A.qu.premesse(")
    from cot_radar import agente
    assert "3x_guardiano.js" in agente.CODICE and agente.CODICE.index("3x_guardiano.js") < agente.CODICE.index("4_dialogo.js")


def test_le_prove_si_caricano_anche_senza_pytest():
    """La costruzione del sito usa unittest e non ha pytest: un "import pytest" in testa a una prova ferma la pubblicazione (30/12/2026, ore 18:05)."""
    d = os.path.join(R, "tests")
    for n in sorted(os.listdir(d)):
        if n.endswith(".py"):
            with open(os.path.join(d, n), encoding="utf-8") as f:
                assert not re.search(r"(?m)^(?:import|from) pytest\b", f.read()), n
