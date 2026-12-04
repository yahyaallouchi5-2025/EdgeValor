# -*- coding: utf-8 -*-
"""Test di miliardari.py (portafogli 13F): lettura della tabella, unita' in migliaia, confronto fra trimestri,
societa' con piu' classi contate una volta, mosse sulla societa' dell'investitore escluse. Nessuna rete."""
import json

from cot_radar import miliardari as M

XML = b"""<informationTable xmlns="http://www.sec.gov/edgar/document/thirteenf/informationtable">
<infoTable><nameOfIssuer>APPLE INC</nameOfIssuer><titleOfClass>COM</titleOfClass><cusip>037833100</cusip>
<value>600</value><shrsOrPrnAmt><sshPrnamt>3</sshPrnamt><sshPrnamtType>SH</sshPrnamtType></shrsOrPrnAmt></infoTable>
<infoTable><nameOfIssuer>APPLE INC</nameOfIssuer><titleOfClass>COM</titleOfClass><cusip>037833100</cusip>
<value>400</value><shrsOrPrnAmt><sshPrnamt>2</sshPrnamt><sshPrnamtType>SH</sshPrnamtType></shrsOrPrnAmt></infoTable>
<infoTable><nameOfIssuer>APPLE INC</nameOfIssuer><titleOfClass>CALL</titleOfClass><cusip>037833100</cusip>
<value>50</value><shrsOrPrnAmt><sshPrnamt>1</sshPrnamt><sshPrnamtType>SH</sshPrnamtType></shrsOrPrnAmt>
<putCall>Call</putCall></infoTable>
</informationTable>"""


def test_tabella_raggruppa_e_separa_opzioni():
    p = M.tabella(XML)
    assert p["037833100"]["val"] == 1000 and p["037833100"]["az"] == 5
    assert p["037833100_CALL"]["opz"] == "CALL"


def _pos(nome, cusip, val, az):
    return {"cusip": cusip, "nome": nome, "val": val, "az": az, "opz": None, "prn": False}


def test_confronta_variazioni_e_vendute():
    prima = {"pos": {"A": _pos("AAA", "A", 100, 10), "B": _pos("BBB", "B", 50, 5), "C": _pos("CCC", "C", 30, 3)}}
    ora = {"pos": {"A": _pos("AAA", "A", 300, 20), "B": _pos("BBB", "B", 50, 5), "D": _pos("DDD", "D", 100, 1)}}
    righe, vendute, rie = M.confronta(ora, prima)
    v = {r["cusip"]: (r["var"], r["pct"]) for r in righe}
    assert v["A"] == ("aumentata", 100.0) and v["B"][0] == "invariata" and v["D"][0] == "nuova"
    assert [x["cusip"] for x in vendute] == ["C"]
    assert righe[0]["cusip"] == "A" and righe[0]["peso"] == 66.67 and rie["n"] == 3 and rie["n_vendute"] == 1


def test_chiave_classi_diverse():
    assert M._chiave("ALPHABET INC CL C") == M._chiave("Alphabet Inc") == "ALPHABET"
    assert M._chiave("BERKSHIRE HATHAWAY INC DEL") == M._chiave("Berkshire Hathaway") == "BERKSHIRE HATHAWAY"


def test_consenso_conta_una_volta_per_societa():
    a = {"id": "a", "pos": [{"cusip": "G1", "nome": "ALPHABET INC CL A"}, {"cusip": "G2", "nome": "ALPHABET INC CL C"}],
         "vendute": [], "tutte": [("G1", "nuova"), ("G2", "aumentata")]}
    b = {"id": "b", "pos": [{"cusip": "G2", "nome": "Alphabet Inc"}], "vendute": [], "tutte": [("G2", "nuova")]}
    c = M.consenso([a, b], {"G1": "GOOGL"})
    assert len(c["piu_presenti"]) == 1 and c["piu_presenti"][0]["chi"] == ["a", "b"]
    assert c["piu_comprati"][0]["t"] == "GOOGL"


def test_valori_in_migliaia(tmp_path, monkeypatch):
    xml = XML.replace(b"<value>600</value>", b"<value>1</value>").replace(b"<value>400</value>", b"<value>1</value>")
    risposte = {"index.json": json.dumps({"directory": {"item": [{"name": "primary_doc.xml"}, {"name": "t.xml"}]}}).encode(),
                "t.xml": xml}
    monkeypatch.setattr(M, "_scarica", lambda url, ua, **k: risposte.get(url.rsplit("/", 1)[-1]))
    x = M.leggi_13f({"cik": 1, "acc": "0001-26-1", "periodo": "2026-09-30", "d": "2026-11-14"}, "ua", str(tmp_path))
    assert x["pos"]["037833100"]["val"] == 2000                # 2 migliaia per 5 azioni: 400 $ ad azione


def test_ultimi_13f_periodi_diversi():
    dep = [{"form": "13F-HR", "periodo": "2026-09-30", "d": "2026-11-14"},
           {"form": "13F-HR/A", "periodo": "2026-09-30", "d": "2026-11-20"},
           {"form": "13F-HR", "periodo": "2026-06-30", "d": "2026-08-14"},
           {"form": "13F-HR", "periodo": "2026-06-30", "d": "2026-08-10"}]
    u = M.ultimi_13f(dep)
    assert [x["periodo"] for x in u] == ["2026-09-30", "2026-06-30"] and u[1]["d"] == "2026-08-14"


def test_senza_contatto_non_scrive(tmp_path, monkeypatch):
    monkeypatch.delenv("SEC_CONTATTO", raising=False)
    assert M.aggiorna(str(tmp_path)) is None


def test_sorveglianza_13f():
    """v9.189 spia: SEC non letta da oltre 96 ore e 13F mancante dopo la scadenza di legge (45 giorni + 3)."""
    from datetime import datetime, timezone
    from cot_radar import sorveglianza as S
    ok = {"agg": "2026-12-03 23:54", "investitori": [{"chi": "A", "periodo": "2026-09-30"}]}
    assert S.problemi_13f(datetime(2026, 12, 4, 12, tzinfo=timezone.utc), ok) == []
    vecchio = {"agg": "2026-11-25 10:00", "investitori": [{"chi": "A", "periodo": "2026-06-30"}]}
    p = S.problemi_13f(datetime(2026, 12, 4, 12, tzinfo=timezone.utc), vecchio)
    assert len(p) == 2 and "non letti" in p[0] and "30/09/2026" in p[1] and "A" in p[1]
    # a febbraio, prima della scadenza del 14/2 + 3 giorni, il 13F di dicembre non e' ancora richiesto
    assert S.problemi_13f(datetime(2027, 2, 15, tzinfo=timezone.utc), dict(ok, agg="2027-02-14 10:00")) == []
    assert S.problemi_13f(datetime(2026, 12, 4, tzinfo=timezone.utc), None)
