"""v9.676 (Ya, 28/12/2026): scheda Crypto. La statistica della zona ("6 su 7") si legge a colpo d'occhio (conteggio con i
pallini, una frase, due etichette colorate) e la riga aperta di una moneta e' una card sola con il suo profilo."""
import os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JS = open(os.path.join(R, "web", "js", "38b_onchain.js"), encoding="utf-8").read()
CSS = open(os.path.join(R, "web", "stile.css"), encoding="utf-8").read()


def test_statistica_con_pallini_ed_etichette():
    assert 'class="ocs-n"' in JS and 'class="ocs-k"' in JS and "Array.from({length:St.n}" in JS
    assert 'L("Drawdown massimo","Maximum drawdown")' in JS and "ribasso massimo nei 12 mesi" not in JS


def test_riga_aperta_e_profilo_sono_una_card():
    assert '.mz-rc[aria-expanded="true"]+.cyprof{' in CSS and '.mz-rc[aria-expanded="true"]:focus-visible{outline:0}' in CSS
