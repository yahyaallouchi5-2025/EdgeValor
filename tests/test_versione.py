# v9.591 aggiornamento automatico delle sessioni aperte e dell'app installata (web/index.html)
import os
S = open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web", "index.html"), encoding="utf-8").read()

def test_controllo_anche_a_schermo_acceso():
    for a in ('"visibilitychange"', '"pageshow"', '"online"', '"focus"', "setInterval("):
        assert a in S
    assert "n>=3" in S and "scrive()" in S          # niente giri a vuoto, niente testi persi
