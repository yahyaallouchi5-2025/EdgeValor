# v9.556 una sola forma per la X di chiusura delle finestre
import os
R = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")
def test_x_unica():
    c = open(os.path.join(R, "stile.css"), encoding="utf-8").read()
    assert ".fbx,.idx,.ugx,.ptest-x,.nvx,.vfc-galx{box-sizing:border-box;width:34px;height:34px;" in c and "border-radius:10px;border:1px solid var(--line)" in c
