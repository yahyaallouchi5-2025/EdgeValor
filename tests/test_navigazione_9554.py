# navigazione dei Mercati (v9.554, cambiata in v9.593 con la pagina nuova)
import os
R = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")
L = lambda p: open(os.path.join(R, p), encoding="utf-8").read()

def test_pc_apre_la_pagina_mercati():
    # v9.593 la pagina con i numeri vale anche su PC: niente salto all'ultima sezione, niente voci di cronologia sostituite
    s = L("js/03c_sidebar.js")
    assert 'if(qui!="mercati"){apriMercati(true);go("mercati");segna();return;}' in s
    assert "senzaHub" not in s and "ebStoriaSost" not in s + L("js/03_navigazione.js")

def test_tutti_i_mercati_nascosto_su_pc():
    assert "html.sidev2:not(.ridotta) .ssub2 .stutti{display:none}" in L("stile.css")
