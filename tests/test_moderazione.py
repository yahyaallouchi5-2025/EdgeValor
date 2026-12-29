# v9.541 moderazione dei commenti della Community: menu "⋮", modifica, elimina con conferma, segnalazione 48 ore,
#   congelamento a tempo (solo fondatore), sezione "Community e moderazione" nelle Note legali, novita'.
import os
R = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")
L = lambda p: open(os.path.join(R, p), encoding="utf-8").read()

def test_menu_commento():
    s = L("js/44d_idee.js")
    for k in ("data-cmpiu", "data-cmmod", "data-cmdel", "data-segnala-cm", 'data-cong="7"', 'data-cong="30"', "idee_commento_modifica", "idee_admin_congela"):
        assert k in s, k
    assert "data-togli-cm" not in s                     # la vecchia X non c'e' piu'
    assert "Analizzeremo la segnalazione entro 48 ore." in s
    assert "Sei sicuro di voler eliminare il tuo commento? Non si può recuperare." in s
    assert "Perché segnali questo commento?" in s
    assert 'get("cm")' in s                               # link dell'email al fondatore

def test_congelato():
    s = L("js/44d_idee.js")
    assert "Non puoi scrivere nella Community fino al " in s and "S.scrittura" in s
    assert "c.mio&&!S.scrittura" in s                     # chi e' congelato non vede Modifica
    assert "!c.mio&&!S.admin" in s                        # il fondatore non segnala: elimina

def test_css_e_legale():
    c = L("stile.css")
    assert ".idcm>.idcmw{" in c and ".idcmm[hidden]{display:none}" in c
    g = L("legale.html")
    assert 'id="community"' in g and "entro 48 ore" in g and "<small>10</small>Contatti" in g
    assert "../legale/#community" in L("js/44d_idee.js")

def test_novita_inglese():
    assert "Community: menu ⋮ sui commenti" in L("js/39_novita.js")
    assert '"Community: menu ⋮ sui commenti":"Community: ⋮ menu on comments"' in L("js/00t_lingua.js")
