"""v9.666: la richiesta del prezzo (finestra degli alert e grafico) manda il codice di accesso nell'intestazione
Authorization, non nell'indirizzo, dove restava nei registri del server. I WebSocket restano con "?token=" perche'
il browser non permette intestazioni su un WebSocket."""
import pathlib
JS = pathlib.Path(__file__).resolve().parents[1] / "web" / "js"


def test_registra_ore_senza_token_nell_indirizzo():
    for f in ("46b_allerte.js", "13c_candele.js"):
        s = (JS / f).read_text(encoding="utf-8")
        assert "registra-ore?prezzo=" in s
        for riga in s.splitlines():
            if "functions/v1/registra-ore?prezzo=" in riga:              # solo le richieste vere, non i commenti
                assert "&token=" not in riga.split("registra-ore?prezzo=")[1][:120], f
                assert 'headers:{Authorization:"Bearer "+tk}' in riga, f
