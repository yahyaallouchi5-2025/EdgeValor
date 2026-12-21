# v9.542 menu "⋮" nella Community di Costo della vita: stesse voci della Community delle idee, finestre condivise
import os
R = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")
L = lambda p: open(os.path.join(R, p), encoding="utf-8").read()

def test_menu_costo():
    s = L("js/44b_comunita.js")
    for k in ("data-cvpiu", "data-cvmod", "data-cvdel", "data-cvseg", 'data-cvcong="7"', "cv_segnala_motivo", "cv_commento_modifica", "cv_commento_togli"):
        assert k in s, k
    assert "data-flag" not in s and "cvconf" not in s          # bandierina e conferma in riga sostituite dal menu
    assert "Grazie. Analizzeremo la segnalazione entro 48 ore." in s and "entro 24 ore" not in s
    assert "usa il menu ⋮." in s

def test_finestre_condivise_e_css():
    assert "window.ebIdee={pubblica,motivo,conferma,ico:ICO," in L("js/44d_idee.js")
    c = L("stile.css")
    assert "#costo .cvcom .cvmsg>.idcmw{" in c and "opacity:.9" in c and ".idcmx svg{width:18px" in c

def test_novita():
    assert "Costo della vita: menu ⋮ sui commenti" in L("js/39_novita.js")
    assert '"Costo della vita: menu ⋮ sui commenti": "Cost of living: ⋮ menu on comments"' in L("js/00t_lingua.js")
