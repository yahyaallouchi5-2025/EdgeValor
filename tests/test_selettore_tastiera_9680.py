"""v9.680 (Ya, 29/12/2026, iPhone): nella finestra "Cambia mercato" la tastiera copriva l'elenco dei risultati. La finestra
ora segue la parte visibile dello schermo (window.visualViewport) e resta sopra la tastiera."""
import os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JS = open(os.path.join(R, "web", "js", "13e_selettore.js"), encoding="utf-8").read()
CSS = open(os.path.join(R, "web", "stile.css"), encoding="utf-8").read()


def test_la_finestra_segue_la_parte_visibile():
    assert 'M.style.top=Math.max(0,v.offsetTop)+"px";M.style.bottom="auto";M.style.height=v.height+"px";' in JS
    assert 'v.addEventListener("resize",VV);v.addEventListener("scroll",VV);' in JS
    assert "ascoltaVista(false);setTimeout(()=>m.remove(),180);" in JS          # gli ascolti si tolgono alla chiusura
    assert "vista();ascoltaVista(true);" in JS


def test_da_telefono_altezza_e_carattere():
    assert "@media (max-width:600px){.msel-box{max-height:min(86vh,100%)}.msel-c input{font-size:16px}}" in CSS


def test_tablet_la_finestra_resta_nella_parte_visibile():
    """v9.681: il limite vale a ogni larghezza (tablet compresi)."""
    assert ".msel-box{max-height:min(640px,84vh,100%)}" in CSS
    assert "@media (pointer:coarse){.msel-c input{font-size:16px}}" in CSS
