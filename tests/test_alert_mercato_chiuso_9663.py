"""v9.663 (Ya, 27/12/2026): su XAG/USD di domenica la finestra "Nuovo alert" diceva "Prezzo non disponibile: riprova
tra poco" e l'alert non si creava. A mercato chiuso il fornitore non da' il prezzo di oro e argento spot: ora si usa
l'ultima chiusura del grafico aperto, e l'intestazione dice "Ultimo prezzo" quando il prezzo non e' di adesso."""
import pathlib, re
JS = pathlib.Path(__file__).resolve().parents[1] / "web" / "js"
S = (JS / "46b_allerte.js").read_text(encoding="utf-8")


def test_ultima_risorsa_il_grafico():
    assert "function ultimoGrafico(liv)" in S
    assert "(await prezzo(S.simbolo))||ultimoGrafico(liv)" in S          # prima il fornitore, poi il grafico


def test_grafico_di_un_altro_strumento_non_si_usa():
    assert re.search(r"Math\.abs\(liv/x\.c-1\)>0\.5\)return null", S)


def test_intestazione_dice_ultimo_prezzo_quando_e_fermo():
    assert 'T_(px.fermo?"Ultimo prezzo":"Prezzo attuale")' in S
    assert "fermo:!(j.t>0&&Date.now()/1000-j.t<=FRESCO)" in S           # prezzo del server vecchio = fermo
    assert '"Ultimo prezzo":"Last price"' in (JS / "00t_lingua.js").read_text(encoding="utf-8")
