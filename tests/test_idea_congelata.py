# v9.542 vista dell'idea pubblicata: analisi congelata (disegni, indicatori, simbolo, timeframe); solo assi, zoom e Play
import os
R = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")
L = lambda p: open(os.path.join(R, p), encoding="utf-8").read()

def test_disegni_congelati():
    s = L("js/13c_candele.js")
    assert "function dGiu1(e,p,Pa){\n   if(IDEA)return;" in s
    assert 'removeEventListener("keydown",tastoD);return;}if(IDEA)return;' in s
    assert 'g.addEventListener("contextmenu",e=>{if(IDEA){e.preventDefault();return;}' in s
    assert "const dop=e=>{if(IDEA)return;" in s and 'if(e.pointerType=="touch"||IDEA)return;' in s
    assert 'if(IDEA&&b.dataset.a!="cmp")return;' in s

def test_simbolo_e_css():
    assert 'if(t.closest(".vfc-idea"))return;' in L("js/13e_selettore.js")
    c = L("stile.css")
    assert ".vfc-idea .vfc-indb,.vfc-idea .vfc-setb," in c and ".vfc-idea .vfc-tfb,.vfc-idea .vfc-nome{pointer-events:none}" in c
