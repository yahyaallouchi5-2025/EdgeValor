# v9.552 ricerca in alto: sigla, borsa e valuta sotto il nome dell'azienda
import os
R = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")
def test_risultato_dice_la_borsa():
    s = open(os.path.join(R, "js/02c_lista.js"), encoding="utf-8").read()
    assert 'u.push(["az",t.t,t.n,dove(t),(t.n+" "+t.t).toLowerCase()])' in s and 'MI:"Milano"' in s
