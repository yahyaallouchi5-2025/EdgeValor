"""v9.688 (29/12/2026) ritocchi chiusi dall'analisi UI/UX: mesi da soli e trimestri tradotti in inglese, barra alta intera
sui telefoni stretti, "Sottovalutato" intero nella card Crypto della pagina Mercati."""
import os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LINGUA = open(os.path.join(R, "web", "js", "00t_lingua.js"), encoding="utf-8").read()
CSS = open(os.path.join(R, "web", "stile.css"), encoding="utf-8").read()


def test_ogni_mese_da_solo_ha_la_voce_inglese():
    coppie = {"Gennaio": "January", "Febbraio": "February", "Marzo": "March", "Aprile": "April", "Maggio": "May",
              "Giugno": "June", "Luglio": "July", "Agosto": "August", "Settembre": "September", "Ottobre": "October",
              "Novembre": "November", "Dicembre": "December"}
    for it, en in coppie.items():
        assert f'"{it}":"{en}"' in LINGUA


def test_trimestri_dei_grandi_investitori():
    assert "Nuovi o aumentati|Ridotti o chiusi) · (gen|apr|lug|ott)–(mar|giu|set|dic)" in LINGUA


def test_barra_alta_e_card_crypto_sui_telefoni_stretti():
    assert "@media (max-width:389px){nav button{padding:8px 9px}}" in CSS
    assert "@media (max-width:389px){.hx-c strong:has(u){font-size:19px;letter-spacing:-.5px}}" in CSS
