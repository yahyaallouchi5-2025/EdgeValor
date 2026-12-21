# v9.547 l'avvertenza legale in fondo si vede solo in Dashboard
import os
R = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")
L = lambda p: open(os.path.join(R, p), encoding="utf-8").read()

def test_solo_dashboard():
    assert ".wrap:not(:has(>#sig.on))>#foot{display:none}" in L("stile.css")
    assert '<div class="foot" id="foot"></div>' in L("index.html")           # resta figlio diretto di .wrap
    assert "AVVERTENZA E RISCHIO DI INVESTIMENTO" in L("js/11_guida.js")      # il testo non cambia
