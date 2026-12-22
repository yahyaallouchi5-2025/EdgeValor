# v9.562 nomi dei mercati in italiano con gli accenti, titolo del grafico non ripetuto
import os
R = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web", "js")
def test_nomi_mercati_9562():
    b = open(os.path.join(R, "01_base.js"), encoding="utf-8").read()
    assert "accenti corretti su" in b and 'EB_LANG=="en")?(a.name||k):(a.it||a.name||k)' in b
    g = open(os.path.join(R, "12_grafico.js"), encoding="utf-8").read()
    assert "nome:nm(k)," in g and "nome:a.name||k" not in g and 'a.it?a.it+" · "' not in g
