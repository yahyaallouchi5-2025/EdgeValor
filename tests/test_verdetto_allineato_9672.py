"""v9.672 (Ya, 28/12/2026): nella card "Dal vivo" dei Portafogli la riga "Rispetto al Simulato (i) ... esito" sta in fondo,
sulla stessa linea della didascalia del Simulato; la frase con i numeri passa sopra (solo ordine visivo, stesso HTML)."""
import os
CSS = open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web", "stile.css"), encoding="utf-8").read()


def test_ordine_e_allineamento_della_riga_del_verdetto():
    assert ".np-vd>small{order:1}.np-vd>.np-vdl{order:2}.np-vd>b{order:3}" in CSS
    assert "@media (min-width:901px){.np-vd>.np-vdl,.np-vd>b{position:relative;top:2px}}" in CSS
