"""v9.663 (Ya, 27/12/2026): su XAG/USD di domenica la finestra "Nuovo alert" diceva "Prezzo non disponibile: riprova
tra poco" e l'alert non si creava. A mercato chiuso il fornitore non da' il prezzo di oro e argento spot: ora si usa
l'ultima chiusura del grafico aperto, e l'intestazione dice "Ultimo prezzo" quando il prezzo non e' di adesso."""
import pathlib, re
JS = pathlib.Path(__file__).resolve().parents[1] / "web" / "js"
S = (JS / "46b_allerte.js").read_text(encoding="utf-8")


def test_ultima_risorsa_il_grafico():
    assert "function ultimoGrafico(sim)" in S
    assert "await prezzoDi(S.simbolo)" in S          # v9.799 prima il fornitore, poi il grafico, poi l'ultima chiusura (prezzoDi)
    assert re.search(r"prezzoDi=async[\s\S]{0,400}ultimoGrafico\(", S) or re.search(r"function prezzoDi[\s\S]{0,400}ultimoGrafico\(", S)


def test_grafico_di_un_altro_strumento_non_si_usa():
    # v9.664 il controllo e' sul simbolo delle candele, non sulla distanza del livello (un livello lontano e' legittimo)
    assert "c.sim!==sim" in S and "liv/x.c" not in S
    assert "sim:s&&s[0]" in (JS / "13c_candele.js").read_text(encoding="utf-8")


def test_intestazione_dice_ultimo_prezzo_quando_e_fermo():
    assert 'T_(px.fermo?"Ultimo prezzo":"Prezzo attuale")' in S
    assert "fermo:!(j.t>0&&Date.now()/1000-j.t<=FRESCO)" in S           # prezzo del server vecchio = fermo
    assert '"Ultimo prezzo":"Last price"' in (JS / "00t_lingua.js").read_text(encoding="utf-8")
