"""v9.673 (Ya, 28/12/2026): "Collabora con EdgeValor" sta nelle Note legali (sezione 9) e si raggiunge dal fondo di ogni
pagina, accanto a Contatti. Non e' una sezione della landing e non riporta numeri di compenso."""
import os
from cot_radar import vetrina, vetrina_en
G = open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web", "legale.html"), encoding="utf-8").read()
LAND = open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web", "landing.html"), encoding="utf-8").read()


def test_sezione_e_indice():
    assert '<section id="collabora"><h2><small>9</small>Collabora con EdgeValor</h2>' in G
    assert '<a href="#collabora">Collabora</a><a href="#contatti">Contatti</a></nav>' in G
    for k in ("<b>Partner.</b>", "<b>Freelance.</b>", "<b>Analista abilitato.</b>", "<b>Socio.</b>"):
        assert k in G
    blocco = G.split('id="collabora"')[1].split('id="contatti"')[0]
    assert "%" not in blocco and "non raccoglie denaro da investire" in blocco


def test_link_nel_fondo_pagina_e_non_nella_landing():
    assert '<a href="/legale/#collabora">Collabora</a><a href="/legale/#contatti">Contatti</a>' in vetrina.PIEDE
    assert 'id="collabora"' not in LAND
    assert '(">Collabora<", ">Work with us<")' in open(vetrina_en.__file__, encoding="utf-8").read()
