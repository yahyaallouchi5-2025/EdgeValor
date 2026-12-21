# v9.546 Dashboard di benvenuto: prima card = il portafoglio; borse chiuse fuori dall'avviso giallo
import os
R = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")
L = lambda p: open(os.path.join(R, p), encoding="utf-8").read()

def test_card_benvenuto():
    s = L("js/04i_benvenuto.js")
    for a in ('data-ben="scegli"', 'data-ben="test"', 'data-ben="vedi"', 'data-ben="cambia"'):
        assert a in s                                                # i quattro gesti della card
    assert 'localStorage.getItem("ebProfilo")' in s and "window.ebPortScegli" in s and 'go("port")' in s
    assert "window.ebBenvenuto=" in s and "[EdgeValor] benvenuto:" in s
    assert 'kp.before(c)' in s and 'kp.prepend' not in s             # v9.549 la card sta sopra la griglia, non dentro
    assert 'classList.add("kzben")' in s                             # l'ordine delle card dipende da questa classe
    for vietata in ("gratis", "gratuit", "caduta", "non è un consiglio"):
        assert vietata not in s.lower()

def test_borse_chiuse_fuori_dall_avviso():
    s = L("js/04a_avvisi.js")
    assert "window.ebChiuse=chiuse.map(" in s and 'new Event("eb-chiuse")' in s
    assert 'chiavi.push("chiuse-"+f.ymd)' not in s                   # niente piu' riga gialla in cima

def test_css_ordine_e_inglese():
    c = L("stile.css")
    assert "#sig>.kzbv{margin-bottom:24px;display:flex;" in c and "#kpis.kzg>.kzb{" not in c   # v9.549 fuori dalla griglia
    assert "#kpis.kzg.kzben{grid-template-columns:repeat(auto-fit,minmax(max(220px,min(37.5%," in c                # mai 3 colonne
    assert "#kpis.kzben>.kz2{order:1}#kpis.kzben>.kz4{order:2}#kpis.kzben>.kz5{order:3}#kpis.kzben>.kz1{order:4}" in c
    assert '"Borse chiuse": "Markets closed"' in L("js/00t_lingua.js")
