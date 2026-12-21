# v9.544 vista dell'idea: solo prima e dopo (niente legenda COT, Notizie, elenco indicatori, lente del simbolo, stato "R")
import os
R = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")

def test_css_prima_dopo():
    c = open(os.path.join(R, "stile.css"), encoding="utf-8").read()
    assert ".vfc-idea .vfc-leg,.vfc-idea .vfc-nfb,.vfc-idea .vfc-nfw,.vfc-idea .vfc-tl,.vfc-idea .vfc-lb{display:none!important}" in c
    assert ".vfc-idea .vfc-nome:before,.vfc-idea .vfc-nome:after{display:none!important" in c
