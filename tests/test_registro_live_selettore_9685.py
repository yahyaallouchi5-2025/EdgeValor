"""v9.685 (analisi UI/UX del 29/12/2026, anteprima approvata da Ya): nel Registro live niente card vuote con il
trattino prima della scelta, e un solo selettore per volta (prima menu ed etichette facevano la stessa cosa)."""
import os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JS = open(os.path.join(R, "web", "js", "13_verifica.js"), encoding="utf-8").read()
CSS = open(os.path.join(R, "web", "stile.css"), encoding="utf-8").read()


def test_niente_card_vuote_prima_della_scelta():
    assert "if(!V.sl)return confronto();" in JS
    assert "vfghost" not in JS and "vfvuoto2" not in JS


def test_invito_dentro_il_riquadro_del_selettore():
    assert '<p class="vfsc-inv"><b>Scegli uno strumento</b> Vedrai come sono andati i suoi segnali, giorno per giorno.</p>' in JS
    assert 'class="card vfsc${V.sl?" scelto":""}"' in JS
    assert ".vfsc.scelto .vfsc-inv{display:none}" in CSS


def test_un_solo_selettore_per_volta():
    assert "@media (min-width:761px){.vfsc .vfsc-s{display:none}}" in CSS                     # computer: solo etichette
    assert "@media (max-width:760px){.vfsc:not(.scelto) .vfsc-s{display:none}" in CSS         # telefono: menu solo dopo la scelta
    assert ".vfsc.scelto .vfsc-g{display:none}" in CSS                                        # telefono: etichette via dopo la scelta
    assert '>Tutti gli strumenti</option>' in JS                                              # dal menu si torna a tutti
