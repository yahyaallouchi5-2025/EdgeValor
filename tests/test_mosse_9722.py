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


def test_secondo_controllo_su_ceo_e_acquisizioni():
    """frasi vere (accorciate) rilette il 31/12/2026: il fatto deve riguardare l'azienda, non una controllata, un consigliere o uno stipendio"""
    V = lambda t: {"5.02": t}
    si = [("ceo_nuovo", 'On January 19, 2023, the Company\u2019s Board of Directors appointed Haviv Ilan to the position of President and Chief Executive Officer succeeding Richard K. Templeton.'),
          ("ceo_via", 'Kevin A. Lobo will resign from his role as Chief Executive Officer (\u201cCEO\u201d) of the Company on December 31, 2026'),
          ("cfo_nuovo", 'The Board appointed Peter Walker as the Company\u2019s Executive Vice President and Chief Financial Officer, effective January 18, 2027.'),
          ("cfo_via", 'Travis Marquette resigned as Executive Vice President, Chief Financial Officer and Principal Accounting Officer of Ross Stores, Inc.')]
    no = [("ceo_nuovo", 'On December 23, 2026, the Company amended the employment agreements with each of its named executive officers, Craig S. Billings, Chief Executive Officer, and Craig Fullalove, Chief Financial Officer.'),
          ("ceo_via", 'Donald F. Colleran informed FedEx of his intention to step down as President and Chief Executive Officer of FedEx Express effective August 31, 2022.'),
          ("ceo_via", 'Martine Ferland informed Marsh of her intention to retire as Mercer\u2019s President and Chief Executive Officer on March 31, 2024'),
          ("ceo_nuovo", 'As previously disclosed, the Board appointed Anthony J. Melone as interim President and Chief Executive Officer of the Company.'),
          ("cfo_nuovo", 'the Committee approved a one-time award of restricted stock units to Laurie R. Thomson, who has served as the Company\u2019s Interim Chief Financial Officer since September 5, 2026')]
    for k, t in si:
        assert M.confermato(k, V(t), "Acme"), t
    for k, t in no:
        assert not M.confermato(k, V(t), "Acme"), t
    assert not M.confermato("fusione", {"1.01": "Trimble entered into definitive agreements to sell the entirety of its Transportation business."})
    assert M.confermato("fusione", {"1.01": "On October 26, 2020, Advanced Micro Devices entered into an Agreement and Plan of Merger with Xilinx, Inc."})
    assert not M.confermato("dividendo_su", {"8.01": "the Company increased the regular dividend rate per annum on the Variable Rate Series A Perpetual Preferred Stock"})
    assert not M.confermato("conti_da_rifare", {"4.02": "with Marcum LLP, the independent registered public accounting firm. This Current Report relates to a proposed business combination"})


def test_403_su_un_documento_non_e_un_giorno_vuoto(monkeypatch):
    """v9.731 la SEC risponde 403 quando frena: un documento cosi' manca e il giorno resta da rifare; un indice con 403 invece non esiste (festivo)."""
    import io
    import urllib.error

    def no(r, timeout=0):
        raise urllib.error.HTTPError(r.full_url, 403, "no", {}, io.BytesIO(b""))
    monkeypatch.setattr(M.urllib.request, "urlopen", no)
    monkeypatch.setattr(M.time, "sleep", lambda s: None)
    assert M._leggi("https://www.sec.gov/Archives/edgar/data/1/a.txt", "x") is None
    assert M._leggi(M.URL_IDX.format(a=2026, t=4, g="20261225"), "x") == ""
