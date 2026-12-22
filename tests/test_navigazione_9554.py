# v9.554 navigazione mossa 1: su PC "Mercati" apre subito una sezione, la pagina a riquadri resta su telefono e barra ridotta
import os
R = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")
L = lambda p: open(os.path.join(R, p), encoding="utf-8").read()

def test_pc_senza_pagina_di_passaggio():
    s = L("js/03c_sidebar.js")
    assert 'const senzaHub=()=>!mob()&&!h.classList.contains("ridotta")&&SUB.length>0;' in s
    assert 'localStorage.setItem("ebUltimoMercato",tm)' in s and "go(ultimoM());segna();return;}" in s
    assert 'if(t=="mercati"&&senzaHub()){window.ebStoriaSost=true;' in s

def test_cronologia_senza_trappola():
    assert "if(window.ebStoriaSost){window.ebStoriaSost=false;history.replaceState({ebT:t}" in L("js/03_navigazione.js")

def test_tutti_i_mercati_nascosto_su_pc():
    assert "html.sidev2:not(.ridotta) .ssub2 .stutti{display:none}" in L("stile.css")
