# -*- coding: utf-8 -*-
"""v9.724 lo studio degli indicatori che si rifa' da solo ogni mese: quando parte, quando il risultato nuovo NON prende il posto di quello di prima."""
import copy
import json
import os
from datetime import datetime, timezone

from cot_radar import agente as AG
from cot_radar import studio_mese as S

V = json.load(open(os.path.join(S.RAD, "web", "agente", "indicatori.json"), encoding="utf-8"))
ORA = datetime(2027, 1, 1, 2, 30, tzinfo=timezone.utc)


def nuovo(**k):
    n = copy.deepcopy(V)
    n["al"] = "2027-01-04"
    n.update(k)
    return n


def test_controllo():
    assert S.controllo(nuovo(), V) == ""
    assert S.controllo(nuovo(al=V["al"]), V)
    assert S.controllo(None, V) and S.controllo({"g": {}}, V)
    n = nuovo()
    n["g"].pop("crypto")
    assert "gruppi" in S.controllo(n, V)
    n = nuovo()
    n["m"] = dict(list(n["m"].items())[:20])
    assert "mancanti" in S.controllo(n, V)
    assert "tarata peggio" in S.controllo(nuovo(cal=[[a + 30, b, c] for a, b, c in V["cal"]]), V)


def test_una_volta_al_mese_e_mai_bloccante(tmp_path, monkeypatch):
    volte = []

    def finto(storie, lavoro, scade):
        volte.append(1)
        p = os.path.join(lavoro, "indicatori.json")
        json.dump(nuovo(), open(p, "w", encoding="utf-8"))
        return p
    monkeypatch.setattr(S, "_azioni", lambda d, t: 300)
    monkeypatch.setattr(S, "studia", finto)
    assert S.aggiorna(str(tmp_path), ORA) == "" and S.aggiorna(str(tmp_path), ORA) is None and len(volte) == 1
    d = json.load(open(tmp_path / "pubblico" / "studio_mese.json", encoding="utf-8"))
    assert d["mese"] == "2027-01" and d["dati"]["al"] == "2027-01-04" and d["cambi"] == []
    monkeypatch.setattr(S, "studia", lambda *a: 1 / 0)
    e = S.aggiorna(str(tmp_path), datetime(2027, 2, 1, tzinfo=timezone.utc))
    d = json.load(open(tmp_path / "pubblico" / "studio_mese.json", encoding="utf-8"))
    assert "non riuscito" in e and d["dati"]["al"] == "2027-01-04"            # resta l'ultimo buono


def test_il_sito_usa_il_piu_recente():
    assert json.loads(AG._indicatori(json.dumps({"dati": nuovo()})))["al"] == "2027-01-04"
    assert AG._indicatori(json.dumps({"dati": nuovo(al="2020-01-01")})) == AG._leggi("indicatori.json")
    assert AG._indicatori("rotto") == AG._leggi("indicatori.json") and AG._indicatori() == AG._leggi("indicatori.json")
    n = nuovo()
    n.pop("cand", None)
    assert json.loads(AG._indicatori(json.dumps({"dati": n}))).get("cand") == V.get("cand")
