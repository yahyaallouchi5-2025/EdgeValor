# v9.557 Portafogli senza il doppione del questionario; la Dashboard lo apre con ebPortTest
import os
R = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")
L = lambda p: open(os.path.join(R, p), encoding="utf-8").read()
def test_niente_riquadro_questionario_in_portafogli():
    s = L("js/21_portafogli.js")
    assert 'class="pcell pcell-prof"' not in s and "Non sai quale scegliere?" not in s
    assert "window.ebPortTest=()=>" in s
def test_dashboard_apre_il_questionario():
    assert "vaiPort(null,()=>window.ebPortTest?ebPortTest():false);" in L("js/04i_benvenuto.js")
