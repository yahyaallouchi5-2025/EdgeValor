# -*- coding: utf-8 -*-
"""v9.725 gli avvisi sulle azioni della watchlist leggono file che esistono davvero.

PERCHE': indice.json, insider_gruppo.json e miliardari.json non sono piu' nel ramo "azioni" (parte Premium cifrata, solo sul sito): le due funzioni li
cercavano ancora li' e quegli avvisi non partivano, senza che nessuno se ne accorgesse. Qui si controlla che non succeda di nuovo."""
import os
import re

RADICE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def _f(nome):
    with open(os.path.join(RADICE, "supabase", "functions", nome, "index.ts"), encoding="utf-8") as f:
        return f.read()


def test_file_chiusi_mai_dal_ramo_azioni():
    for nome in ("allerte", "allerte-mercato"):
        codice = "\n".join(r for r in _f(nome).split("\n") if not r.strip().startswith("//"))
        for file in ("indice.json", "insider_gruppo.json", "miliardari.json"):
            assert "azioni/pubblico/" + file not in codice, (nome, file)
        assert 'const AZ = "https://edgevalor.com/azioni/"' in codice


def test_forza_non_prezzo():
    """Nell'elenco delle azioni p e' il prezzo, pt e' la Forza da 0 a 100."""
    s = _f("allerte-mercato")
    assert "classe(x.pt)" in s and not re.search(r"\bx\.p\)", s.split("async function daAzioni")[1].split("// ---------- 5)")[0])


def test_nessun_segreto_nel_codice():
    for nome in ("allerte", "allerte-mercato"):
        assert not re.search(r"eyJ[A-Za-z0-9_-]{20,}|re_[A-Za-z0-9]{16,}|sk-[A-Za-z0-9-]{16,}", _f(nome)), nome


def test_registro_anomalie_se_non_legge():
    from cot_radar import sorveglianza as S
    assert S.avvisi_azioni(lambda: {"ok": True, "forza": 1932, "investitori": 13}) is None
    assert "Forza" in S.avvisi_azioni(lambda: {"ok": True, "forza": 0, "investitori": 13})

    def rotto():
        raise OSError("500")
    assert "non legge" in S.avvisi_azioni(rotto)
