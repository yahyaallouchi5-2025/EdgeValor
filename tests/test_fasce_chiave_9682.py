"""v9.682 (Ya, 29/12/2026, grafico XAGUSD): "clicco i filtri del COT e non li vedo sul grafico". Le fasce Comprano /
Vendono erano cercate con la chiave del grafico (XAGUSD) mentre il motore le salva con la chiave del mercato COT
(SILVER): gli interruttori si accendevano a vuoto. Qui si blocca la regola: alias per oro e argento spot, coppia
disegnata per le valute singole, interruttori nascosti dove le fasce non esistono."""
import os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JS = open(os.path.join(R, "web", "js", "13c_candele.js"), encoding="utf-8").read()


def test_alias_oro_e_argento_spot():
    assert 'const EP_ALIAS={XAUUSD:"GOLD",XAUEUR:"GOLD",XAGUSD:"SILVER"};' in JS


def test_gli_alias_esistono_nel_motore():
    """Le chiavi a cui puntano gli alias sono mercati COT con un prezzo: il motore ne calcola davvero le fasce."""
    from cot_radar.config import ASSETS, PREZZI_YAHOO, PRICES
    chiavi = {a[0] for a in ASSETS}
    for k in ("GOLD", "SILVER"):
        assert k in chiavi and (k in PREZZI_YAHOO or k in PRICES)


def test_valuta_singola_usa_la_coppia_disegnata():
    assert 'const c=/^([A-Z]{6})\\.FOREX$/.exec(s[0]||"");if(c&&E[c[1]]&&E[c[1]].length)return {k:c[1],inv:false};' in JS


def test_senza_fasce_niente_interruttori():
    assert 'const FB=()=>!EP.length?"":[["su","Comprano"],["giu","Vendono"]]' in JS


def test_la_chiave_usata_finisce_nel_registro_di_console():
    assert '"[EdgeValor] grafico: fasce COT di"' in JS and "window.ebCandele.fasce=" in JS
