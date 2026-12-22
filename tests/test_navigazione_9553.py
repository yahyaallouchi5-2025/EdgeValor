# v9.553 navigazione: tasto indietro che segue le schede e riga dei Mercati sul telefono
import os
R = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")
L = lambda p: open(os.path.join(R, p), encoding="utf-8").read()

def test_indietro_e_riga_mercati():
    s = L("js/03_navigazione.js")
    assert "function storia(t)" in s and 'addEventListener("popstate"' in s and "history.pushState({ebT:t}" in s
    assert "function schedeMercati(t)" in s and 'const MADRE={notizie:"mkt",verifica:"assets",corr:"volat",costo:"paesi",idee:"paesi"}' in s
    assert "storia(b.dataset.t);schedeMercati(b.dataset.t);" in s

def test_riga_solo_senza_barra_laterale():
    c = L("stile.css")
    assert ".msub{position:sticky" in c and "@media (min-width:901px){html.sidev2 .msub{display:none}}" in c
