# v9.561 la X unica vale anche per Assistenza e Guida
import os
R = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")
def test_x_unica_assistenza_guida():
    c = open(os.path.join(R, "stile.css"), encoding="utf-8").read()
    assert ".fb2 .fbx,#gchiudi{box-sizing:border-box;width:34px;height:34px;" in c
    assert 'id="gchiudi"' in open(os.path.join(R, "index.html"), encoding="utf-8").read()
