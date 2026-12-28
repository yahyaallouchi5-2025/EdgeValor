"""v9.679 (Ya, 28/12/2026): il tasto "Grafico" del riquadro Macro (e le righe degli strumenti) sono <button data-tv>: la
regola del tocco li scartava e non succedeva nulla. Si scarta solo un comando che sta DENTRO l'elemento con data-tv."""
import os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
G = open(os.path.join(R, "web", "js", "12_grafico.js"), encoding="utf-8").read()


def test_il_pulsante_con_data_tv_apre_il_grafico():
    assert 'if(b&&b!==el&&el.contains(b))return;' in G
    assert 'if(el&&!ev.target.closest("button,a,input"))' not in G


def test_spazio_sopra_la_barra_da_telefono():
    css = open(os.path.join(R, "web", "stile.css"), encoding="utf-8").read()
    assert "@media (max-width:760px){.sct-riga{margin:24px 6px 0}}" in css
