# -*- coding: utf-8 -*-
"""v9.574 schede azienda (23/12/2026): sede attuale con il SUO paese, voci di societa' dal nome simile scartate, scheda a mano che vince."""
import json
import os
from datetime import date

from cot_radar import profili as P

RAD = os.path.join(os.path.dirname(__file__), "..", "cot_radar")
S = lambda nome, paese, pq, **k: dict({"id": nome, "nome": nome, "paese": paese, "pq": pq}, **k)
N = lambda nome, q, **k: dict({"id": q, "nome": nome}, **k)


def test_il_paese_e_quello_della_sede():
    usa, il = N("Stati Uniti d'America", "Q30"), N("Israele", "Q801")
    assert P.scegli_sede([S("Austin", "Stati Uniti d'America", "Q30")], [il, usa], "TSLA") == ("Austin", "Stati Uniti d'America")
    assert P.scegli_sede([S("Krefeld", "Germania", "Q183"), S("Tokyo", "Giappone", "Q17")], [], "7751.T") == ("Tokyo", "Giappone")
    # sede chiusa scartata, preferita prima, poi la piu' recente
    assert P.scegli_sede([S("Palo Alto", "USA", "Q30", fine="2021"), S("Austin", "USA", "Q30")], [], "X")[0] == "Austin"
    assert P.scegli_sede([S("A", "USA", "Q30", da="2001"), S("B", "USA", "Q30", da="2020")], [], "X")[0] == "B"
    # azienda con sede all'estero: resta la sua sede
    assert P.scegli_sede([S("Dublino", "Irlanda", "Q27")], [usa], "ACN") == ("Dublino", "Irlanda")


def test_paese_incerto_non_si_mostra():
    ca, se = N("Canada", "Q16"), N("Svezia", "Q34")
    assert P.scegli_sede([], [ca, se], "URI") == (None, None)
    assert P.scegli_sede([], [ca, N("Stati Uniti d'America", "Q30")], "FDX") == (None, "Stati Uniti d'America")


def test_societa_dal_nome_simile():
    assert P.altra_azienda("Kite Pharma, Inc. is an American company", "Kite Pharma", "NewAmsterdam Pharma Company N.V.", "NAMS")
    assert P.altra_azienda("Oxford Nanopore Technologies plc is", "Oxford Nanopore", "Oxford Biomedica plc", "OXB.L")
    assert P.altra_azienda("The Mitsui Fudosan Co., Ltd.", "Mitsui Fudosan", "Tokyu Fudosan Holdings Corporation", "3289.T")
    assert not P.altra_azienda("Beiersdorf AG e' una multinazionale", "Beiersdorf", "Beiersdorf Aktiengesellschaft", "BEI.DE")
    assert not P.altra_azienda("L'Oréal S.A. e' un gruppo", "L'Oréal", "L'Oréal S.A.", "OR.PA")


def test_la_scheda_a_mano_vince():
    p = P.unisci_manuale({"t": "P", "sede": "Oakland", "fondata": "2000", "ceo": []}, {"testo": "x", "sede": "Santa Clara", "fondata": "2009"}, "P", date(2026, 12, 23))
    assert (p["sede"], p["fondata"]) == ("Santa Clara", "2009")


def test_schede_corrette():
    C = json.load(open(os.path.join(RAD, "correzioni_profili.json"), encoding="utf-8"))
    D = json.load(open(os.path.join(RAD, "descrizioni.json"), encoding="utf-8"))
    for t in ("TSLA", "FDX", "DLTR", "SNA", "PLD", "URI", "TPR"):
        assert C[t]["paese"] == "Stati Uniti d'America", t
    for t, parola in (("NAMS", "NewAmsterdam"), ("OXB.L", "Biomedica"), ("JSG.L", "Johnson Service"), ("3289.T", "Tokyu"), ("FOXA", "Fox Corporation"),
                      ("MANH", "Manhattan"), ("5713.T", "Metal Mining"), ("EQR.AX", "EQ Resources"), ("WEB.AX", "WebBeds"), ("IMI.L", "IMI")):
        assert parola in D[t]["testo"] and C[t]["isin"], t
