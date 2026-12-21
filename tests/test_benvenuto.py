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
    assert 'classList.add("kzben")' in s                             # l'ordine delle card dipende da questa classe
    for vietata in ("gratis", "gratuit", "caduta", "non è un consiglio"):
        assert vietata not in s.lower()

def test_borse_chiuse_fuori_dall_avviso():
    s = L("js/04a_avvisi.js")
    assert "window.ebChiuse=chiuse.map(" in s and 'new Event("eb-chiuse")' in s
    assert 'chiavi.push("chiuse-"+f.ymd)' not in s                   # niente piu' riga gialla in cima

def test_css_ordine_e_inglese():
    c = L("stile.css")
    assert "#kpis.kzg>.kzb{grid-column:1/-1;order:-1;" in c
    assert "#kpis.kzben>.kz2{order:1}#kpis.kzben>.kz4{order:2}#kpis.kzben>.kz5{order:3}#kpis.kzben>.kz1{order:4}" in c
    assert '"Borse chiuse": "Markets closed"' in L("js/00t_lingua.js")
