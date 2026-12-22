# v9.563 Stagionalita': nomi italiani dei mercati e giorni con l'accento
import os
R = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web", "js")
def test_stagionalita_nomi_9563():
    s = open(os.path.join(R, "10_stagionalita.js"), encoding="utf-8").read()
    assert "const nome=k=>D.assets[k]?nm(k):k;" in s and "<b>${esc(nome(k))}</b>" in s and "<b>${esc(k)}</b>" not in s
    assert "replace(/i\'$/,\"ì\")" in s
