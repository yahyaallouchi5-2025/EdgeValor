# v9.545 ingresso in una schermata: 4 punti, casella, testo completo dal link; guide dalla terza visita
import os
R = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")
L = lambda p: open(os.path.join(R, p), encoding="utf-8").read()

def test_finestra_nuova():
    s = L("js/25_consenso.js")
    assert 'CONSENSO_VERSIONE="2026-11-25"' in s                     # stessa versione: chi ha accettato non rivede nulla
    assert s.count('class="cpt"') == 4 and 'class="cok"' in s and "Entra nel terminale" in s
    assert "data-ctesto" in s and "${TESTO}" in s and "11. Accettazione delle condizioni" in s   # testo completo ancora dentro
    assert "Scorri fino in fondo" not in s and "window.ebVisite=" in s
    assert 'go.onclick=()=>{if(!ok.checked)return;ricorda();' in s   # si entra solo con la casella spuntata

def test_guide_dalla_terza_visita():
    assert "if(!forza&&(window.ebVisite||0)<3)return;" in L("js/39b_novita_chat.js")
    assert "if(!forza&&(window.ebVisite||0)<3)return;" in L("js/41_hub_mercati.js")

def test_css_e_inglese():
    c = L("stile.css")
    assert ".cmodal-box.cnuovo{" in c and "overflow-y:auto" in c and "rgba(6,8,12,.3) 46px" in c
    assert '"Entra nel terminale": "Enter the terminal"' in L("js/00t_lingua.js")
