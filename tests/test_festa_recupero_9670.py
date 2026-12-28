"""v9.670 (Ya, 28/12/2026): "Borse chiuse: Canada, Londra, Australia (Santo Stefano)" di lunedi' 28 sembrava un errore.
Il dato e' giusto (festa caduta di sabato, recuperata il lunedi'): ora l'avviso lo dice, "giorno di recupero"."""
import pathlib
JS = pathlib.Path(__file__).resolve().parents[1] / "web" / "js"
S = (JS / "04a_avvisi.js").read_text(encoding="utf-8")


def test_recupero_dal_nome_o_dalla_data():
    assert "/substitute|observed|in lieu/i.test(n||\"\")" in S
    assert '[/boxing/i,"12-26"]' in S and '[/christmas/i,"12-25"]' in S and '[/new year/i,"01-01"]' in S
    assert "ymd.slice(5)!=f[1]" in S


def test_avviso_passa_la_data_e_inglese():
    assert "(${nomeIt(f.nome,f.ymd)})" in S
    assert '"giorno di recupero":"substitute day"' in (JS / "00t_lingua.js").read_text(encoding="utf-8")
