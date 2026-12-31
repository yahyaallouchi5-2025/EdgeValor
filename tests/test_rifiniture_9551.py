# v9.551 rifiniture: pulsante senza senso tolto dal registro, "sì" e virgola nel Forex, nomi nella tendina delle Notizie
import os
R = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")
L = lambda p: open(os.path.join(R, p), encoding="utf-8").read()

def test_registro_senza_pulsante_che_porta_dove_sei():
    assert 'class="pxc-apri"' not in L("js/04h_port_dash.js")     # il registro e' dentro Portafogli: "Apri il portafoglio" non serve

def test_forex_italiano():
    s = L("js/05_forex.js")
    assert "si\\'</span>" not in s and '<span class="tag div">sì</span>' in s
    assert 'c2(p.corr).replace("-","−").replace(".",' in s   # v9.741 segno meno tipografico

def test_notizie_nomi_leggibili():
    s = L("js/44b_notizie.js")
    assert '"GSPC":"S&P 500"' in s and '"XLK":"Tecnologia (XLK)"' in s and "return NOMI_MK[e]||e;" in s
