# v9.553 navigazione: tasto indietro che segue le schede e riga dei Mercati sul telefono
import os
R = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")
L = lambda p: open(os.path.join(R, p), encoding="utf-8").read()

def test_indietro_e_riga_mercati():
    s = L("js/03_navigazione.js")
    assert "function storia(t)" in s and 'addEventListener("popstate"' in s and "history.pushState({ebT:t,ebN:(st.ebN||0)+1}" in s
    assert "function schedeMercati(t)" in s and 'const MADRE={notizie:"mkt",verifica:"assets",corr:"volat",costo:"paesi"}' in s
    assert "storia(b.dataset.t);schedeMercati(b.dataset.t);" in s

def test_paesi_fuori_dal_gruppo_community():
    # v9.595 Paesi ha la sua voce: nel selettore della Community resta solo Potere d'acquisto
    s = L("js/03_navigazione.js")
    assert '[["idee","Community"],["costo","Potere d\'acquisto"]]' in s and '["idee","Community"]];' in s
    assert "__fsDir" not in s + L("js/41_hub_mercati.js")

def test_riga_solo_senza_barra_laterale():
    c = L("stile.css")
    assert ".msub{position:sticky" in c and "@media (min-width:901px){html.sidev2 .msub{display:none}}" in c
