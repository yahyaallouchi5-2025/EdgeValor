# v9.588 nuova Dashboard (35_dashboard.js): isolata, dietro interruttore, con le card di prima come dettaglio
import os
R = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")
L = lambda p: open(os.path.join(R, p), encoding="utf-8").read()

def test_interruttore_e_protezioni():
    s = L("js/35_dashboard.js")
    assert "const PER_TUTTI=" in s and 'localStorage.getItem("ebDashPrima")' in s
    for p in ("clima", "rischio", "ciclo", "regime", "indici", "speculatori", "calendario"):
        assert 'parte("%s",%s)' % (p, p) in s                         # ogni card protetta da sola
    assert 'fail("Dashboard"' in s

def test_scelta_vecchia_non_blocca():
    s = L("js/35_dashboard.js")
    assert 'if(PER_TUTTI)try{localStorage.removeItem("ebDashPrima")' in s and "if(PER_TUTTI)return provaVecchia" in s

def test_card_di_prima_restano():
    h = L("index.html")
    for i in ("kpis", "dopp", "topaz", "quadro"):
        assert 'id="%s"' % i in h
    c = L("stile.css")
    assert "html.nd #kpis,html.nd #topaz,html.nd #dopp:not(.nd-su),html.nd #settimana:not(.nd-su),html.nd #quadro:not(.nd-su){display:none!important}" in c

def test_agganci():
    assert "window.ebBandiera=bandiera" in L("js/34_quadro.js")
    assert "window.ebEventi=" in L("js/04_dashboard.js")
    assert "statoDi,tempo}" in L("js/04w_opportunita.js")
    assert "esitoDi:" in L("js/04e_settimana.js")
    assert "ebDash.faro(n.q)" in L("js/39b_novita_chat.js")

def test_parole():
    s = L("js/35_dashboard.js").lower()
    for v in ("caduta", "gratis", "smart quant", "eodhd", "non è un consiglio"):
        assert v not in s
    assert '"Regime di mercato": "Market regime"' in L("js/00s_lingua.js")
