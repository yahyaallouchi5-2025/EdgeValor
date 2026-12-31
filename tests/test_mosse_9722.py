# -*- coding: utf-8 -*-
"""v9.722 le mosse delle aziende (cot_radar/mosse.py): indice SEC, acquisti dei dirigenti, fatti dagli 8-K. Tutto con documenti finti, nessuna rete."""
import json
from datetime import date

from cot_radar import mosse as M
from cot_radar import fondamentali as F

IDX = """Description: Daily Index of EDGAR Dissemination Feed by Form Type

Form Type   Company Name                                                  CIK         Date Filed  File Name
---------------------------------------------------------------------------------------------------------------
4           ACME CORP                                                     111         20261230    edgar/data/111/0000111111-26-000001.txt
4           DOE JOHN                                                      999         20261230    edgar/data/999/0000111111-26-000001.txt
4           BETA HOLDINGS INC                                             222         20261230    edgar/data/222/0000222222-26-000009.txt
8-K         ACME CORP                                                     111         20261230    edgar/data/111/0000111111-26-000002.txt
8-K/A       ACME CORP                                                     111         20261230    edgar/data/111/0000111111-26-000003.txt
SC 13D/A    BETA HOLDINGS INC                                             222         20261230    edgar/data/222/0000222222-26-000010.txt
8-K         GAMMA INC                                                     333         20261230    edgar/data/333/0000333333-26-000004.txt
"""


def modulo4(emittente, cod="P", az="10000", px="200.5", titolo="Chief Executive Officer"):
    return f"""<SEC-HEADER>x
<ACCEPTANCE-DATETIME>20261230183015
</SEC-HEADER><DOCUMENT><TYPE>4<TEXT><XML>
<?xml version="1.0"?>
<ownershipDocument><issuer><issuerCik>{emittente:010d}</issuerCik></issuer><reportingOwner><reportingOwnerId><rptOwnerName>DOE JOHN</rptOwnerName></reportingOwnerId>
<reportingOwnerRelationship><isDirector>1</isDirector><isOfficer>1</isOfficer><officerTitle>{titolo}</officerTitle></reportingOwnerRelationship></reportingOwner>
<nonDerivativeTable><nonDerivativeTransaction><transactionDate><value>2026-12-29</value></transactionDate><transactionCoding><transactionCode>{cod}</transactionCode></transactionCoding>
<transactionAmounts><transactionShares><value>{az}</value></transactionShares><transactionPricePerShare><value>{px}</value></transactionPricePerShare></transactionAmounts>
<postTransactionAmounts><sharesOwnedFollowingTransaction><value>50000</value></sharesOwnedFollowingTransaction></postTransactionAmounts></nonDerivativeTransaction></nonDerivativeTable></ownershipDocument>
</XML></TEXT></DOCUMENT>"""


def ottok(corpo):
    return f"""<SEC-HEADER><ACCEPTANCE-DATETIME>20261230161205</SEC-HEADER>
<DOCUMENT>
<TYPE>8-K
<SEQUENCE>1
<TEXT><html><body><p>Item 8.01 Other Events.</p><p>{corpo}</p><p>Item 9.01 Exhibits</p></body></html></TEXT>
</DOCUMENT>"""


def test_indice():
    L = M.indice(IDX)
    assert ("4", 111, "edgar/data/111/0000111111-26-000001.txt") in L and ("8-K", 333, "edgar/data/333/0000333333-26-000004.txt") in L
    assert ("SC 13D/A", 222, "edgar/data/222/0000222222-26-000010.txt") in L and len(L) == 7


def test_acquisto_solo_dell_azienda_giusta_e_solo_acquisti():
    p = "edgar/data/111/0000111111-26-000001.txt"
    r = M.acquisto(modulo4(111), 111, "2026-12-30", "ACME", "Acme Corp", p)
    assert r["val"] == 2005000 and r["az"] == 10000 and r["px"] == 200.5 and r["ora"] == "18:30" and r["quota"] == 25.0
    assert r["link"] == "https://www.sec.gov/Archives/edgar/data/111/000011111126000001/"
    assert M.acquisto(modulo4(555), 111, "2026-12-30", "ACME", "Acme Corp", p) is None      # Acme compra azioni di un'altra
    assert M.acquisto(modulo4(111, cod="S"), 111, "2026-12-30", "ACME", "Acme Corp", p) is None
    assert M.acquisto(modulo4(111, cod="A", px="0"), 111, "2026-12-30", "ACME", "Acme Corp", p) is None   # azioni ricevute, non comprate
    assert M.acquisto(modulo4(111, az="10"), 111, "2026-12-30", "ACME", "Acme Corp", p) is None


def test_fatto():
    p = "edgar/data/111/0000111111-26-000002.txt"
    r, tipi = M.fatto(ottok("On December 30, 2026, the Board of Directors authorized a new share repurchase program of up to $5.0 billion of common stock."), "2026-12-30", "ACME", "Acme Corp", p)
    assert r["tipi"] == ["riacquisto"] and r["ora"] == "16:12"
    r, tipi = M.fatto(ottok("The Company entered into a credit agreement with its lenders providing for a term loan."), "2026-12-30", "ACME", "Acme Corp", p)
    assert r is None and tipi                                                                  # un prestito si conta ma non si mostra


def test_giro_intero(tmp_path, monkeypatch):
    chiesti = []

    def finto(url, ua, massimo=0):
        chiesti.append(url)
        if url.endswith("form.20261230.idx"):
            return IDX
        if ".idx" in url:
            return "" if "20261229" in url else "vuoto"
        if "0000111111-26-000001" in url:
            return modulo4(111)
        if "0000222222-26-000009" in url:
            return None                                                                        # non arrivato: il giorno resta da rifare
        return ottok("The Board of Directors approved an increase in the quarterly dividend to $0.50 per share, a 10% increase.")
    monkeypatch.setattr(M, "_leggi", finto)
    monkeypatch.setattr(F, "_cik", lambda c, ua, o: {"ACME": 111, "BETA": 222})
    el = [{"t": "ACME", "nome": "Acme Corp"}, {"t": "BETA", "nome": "Beta Holdings"}, {"t": "ENI.MI", "nome": "Eni"}]
    v = M.aggiorna(str(tmp_path), oggi=date(2026, 12, 31), el=el)
    assert [r["t"] for r in v["acq"]] == ["ACME"] and v["fatti"][0]["tipi"] == ["dividendo_su"]
    assert "2026-12-30" not in v["giorni"] and "2026-12-29" not in v["giorni"] and "2026-12-28" in v["giorni"]
    assert not any("0000333333" in u for u in chiesti)                                         # azienda fuori dal nostro elenco: mai scaricata
    v = M.aggiorna(str(tmp_path), oggi=date(2026, 12, 31), el=el)                              # secondo giro: nessun doppione
    assert len(v["acq"]) == 1 and len(v["fatti"]) == 1
    assert json.loads((tmp_path / "mosse.json").read_text(encoding="utf-8"))["v"] == M.VERSIONE


def test_non_blocca_i_pattern(monkeypatch, tmp_path):
    from cot_radar import pattern as P
    monkeypatch.setattr(P, "esegui", lambda c: {"strumenti": [1], "anomalia": None})
    monkeypatch.setattr(M, "aggiorna", lambda c: 1 / 0)
    assert P.main(["x", str(tmp_path)]) == 0
