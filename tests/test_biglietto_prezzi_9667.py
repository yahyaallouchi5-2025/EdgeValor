"""v9.667 (Ya, 27/12/2026): il codice di accesso non compare piu' in nessun indirizzo delle richieste dei prezzi.
  - candele orarie recenti (?ore=): codice nell'intestazione Authorization;
  - prezzi in diretta (WebSocket): biglietto a tempo chiesto al server (ebBiglietto), perche' il browser non permette
    intestazioni su un WebSocket. Se il server risponde male resta il vecchio accesso, scritto nel Registro anomalie."""
import pathlib, re
JS = pathlib.Path(__file__).resolve().parents[1] / "web" / "js"
L = (JS / "04g_prezzi_lista.js").read_text(encoding="utf-8")
C = (JS / "13c_candele.js").read_text(encoding="utf-8")


def test_nessun_websocket_con_il_codice_scritto_nell_indirizzo():
    for s in (L, C):
        for riga in s.splitlines():
            if "new WebSocket(" in riga and "prezzi-ws" in riga + "PONTE":
                assert "&token=" not in riga and "+acc)" in riga


def test_ore_recenti_con_intestazione():
    riga = [r for r in C.splitlines() if "functions/v1/prezzi-ws?ore=" in r][0]
    assert "&token=" not in riga and 'headers:{Authorization:"Bearer "+tk}' in riga


def test_biglietto_regole():
    assert "window.ebBiglietto=async function(tk)" in L
    assert 'prezzi-ws?biglietto=1",{headers:{Authorization:"Bearer "+tk},cache:"no-store"}' in L
    assert 'if(r.status==403)' in L                                     # non ammesso: nessuna connessione
    assert 'ebErrore("Prezzi in diretta: biglietto",e)' in L              # il vecchio accesso si usa solo segnalandolo
    assert "if(!acc||RT.ws||!visibile())return;" in L and "if(!acc||RT.ws||!qui())return;" in C
