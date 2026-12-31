"""v9.690 (analisi UI/UX del 29/12/2026): Forex con la barra sotto il numero del Finale (niente colonna tagliata) e senza
la colonna COT quando ripete il Finale; Correlazioni con i nomi degli strumenti interi (valore e barra a destra)."""
import os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FX = open(os.path.join(R, "web", "js", "05_forex.js"), encoding="utf-8").read()
CSS = open(os.path.join(R, "web", "stile.css"), encoding="utf-8").read()
HTML = open(os.path.join(R, "web", "index.html"), encoding="utf-8").read()


def test_forex_barra_nella_cella_del_finale():
    assert '<td class="num fxfin"><b>${fmt(s)}</b><span class="bar">' in FX
    assert "<th></th>" not in FX                                       # niente piu' colonna senza titolo per la barra


def test_forex_cot_solo_se_dice_qualcosa_in_piu():
    assert """${!FX_MKT?"":`<td class="num">${fmt(p.cot)}</td><td class="num">""" in FX


def test_forex_telefono_quattro_colonne_giuste():
    assert '<div class="fxw"><div class="tablewrap"><table id="ptable">' in HTML
    assert "#ptable th:nth-child(4){min-width:calc((100vw - 34px)*.17)" in CSS


def test_correlazioni_nomi_interi():
    assert ".crow{grid-template-columns:minmax(0,1fr) 76px;gap:3px 12px}" in CSS
