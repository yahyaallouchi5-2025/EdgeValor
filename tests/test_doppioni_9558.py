# v9.558 doppioni tolti da Portafogli e Dashboard
import os
R = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")
L = lambda p: open(os.path.join(R, p), encoding="utf-8").read()
def test_storico_senza_ripetizioni():
    s = L("js/21_portafogli.js")
    assert 'class="phmese"' not in s and "Composizione del mese <details" not in s and "prossimo controllo" not in s
    assert 'class="phcomp phsolo">' in s and "${rkNota}</div>" in s            # mese difficile e cambio restano
    assert "${rkGr(g)}<b>" in s                                              # la quota di rischio non si perde
def test_dashboard_data_e_periodo_una_volta():
    b = L("js/04i_benvenuto.js")
    assert b.count("dataRot()") == 1 and "<em>${esc(dataRot())}</em>" in b     # la data compare una volta sola, nel riquadro
    assert "kz5" not in L("js/04h_port_dash.js")                               # v9.579 riquadro "I portafogli" tolto: era un doppione
