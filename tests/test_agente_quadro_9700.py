# -*- coding: utf-8 -*-
"""v9.700 QUADRO DEI PREZZI dell'Agente: una riga per mercato, numeri giusti, dati fermi scartati, niente Premium in chiaro."""
import json
import math
from datetime import date, timedelta

import pytest

from cot_radar import agente_quadro as Q


def serie(n=600, p0=100.0, passo=0.001, fine=date(2026, 12, 29), onda=0.0):
    """chiusure dei giorni feriali che finiscono a `fine`: salgono di `passo` al giorno, con un'onda facoltativa"""
    g, giorni = fine, []
    while len(giorni) < n:
        if g.weekday() < 5:
            giorni.append(g.isoformat())
        g -= timedelta(days=1)
    giorni.reverse()
    out, p = [], p0
    for i, d in enumerate(giorni):
        p *= 1 + passo + onda * math.sin(i / 7)
        out.append([d, p, p, p, p])
    return out


def test_riga_con_i_numeri_giusti():
    r = Q.riga(serie())
    assert r["g"] == "2026-12-29" and r["p"] > 100
    assert r["a5"] == pytest.approx((1.001 ** 5 - 1) * 100, abs=0.01)
    assert r["a20"] == pytest.approx((1.001 ** 22 - 1) * 100, abs=0.01)       # un mese di calendario: 30 giorni prima e' domenica 29/11, vale la chiusura di venerdi' 27
    media = sum(1.001 ** -k for k in range(200)) / 200                       # media a 200 giorni di una salita costante
    assert r["d"] == pytest.approx((1 / media - 1) * 100, abs=0.1)
    assert r["hi"] == r["p"] and r["lo"] < r["p"] and len(r["l"]) == 30 and r["l"][0] == 100
    assert r["v"] == pytest.approx(0, abs=0.01)


def test_storia_corta_o_rotta_non_entra():
    assert Q.riga(serie(200)) is None
    buchi = serie(400)
    buchi[10][4] = None
    buchi[11][4] = 0
    assert Q.riga(buchi)["p"] > 0                                            # le chiusure mancanti si saltano, il resto resta
    assert Q.riga([]) is None and Q.riga(None) is None


def test_mercato_fermo_scartato_e_correlazione():
    a, b = serie(onda=0.004), serie(onda=0.004, p0=20)
    q = Q.calcola({"XAUUSD.FOREX": a, "XAGUSD.FOREX": b, "GSPC.INDX": serie(fine=date(2026, 12, 1)), "SCONOSCIUTO.US": a})
    assert set(q["m"]) == {"XAUUSD.FOREX", "XAGUSD.FOREX"}                   # l'S&P 500 e' fermo da 28 giorni: non si mostra
    assert q["al"] == "2026-12-29"
    legame = [c for c in q["c"] if c[:2] == ["XAUUSD.FOREX", "XAGUSD.FOREX"]][0]
    assert legame[2] == pytest.approx(1, abs=0.01) and legame[3] == pytest.approx(1, abs=0.01)
    assert Q.calcola({"GSPC.INDX": serie(100)}) is None


def test_finestra_solo_se_affidabile():
    f = {"affidabile": True, "entrata": "2027-01-06", "uscita": "2027-01-16", "a_favore": 14, "n": 20, "mediana": 0.7, "verso": 1}
    assert Q.finestra({"anni": {"20": {"finestra": f}}})["su"] == 14
    assert Q.finestra({"anni": {"20": {"finestra": dict(f, affidabile=False)}}}) is None
    assert Q.finestra(None) is None and Q.finestra({}) is None


def test_il_basic_non_riceve_mercati_ne_stagionalita_premium(tmp_path, monkeypatch):
    f = {"affidabile": True, "entrata": "2027-01-06", "uscita": "2027-01-16", "a_favore": 14, "n": 20, "mediana": 0.7, "verso": 1}
    smart = {s: {"anni": {"20": {"finestra": f}}} for s in ("EURUSD.FOREX", "XAUUSD.FOREX", "BTC-USD.CC")}
    q = Q.calcola({s: serie(onda=0.003) for s in ("EURUSD.FOREX", "XAUUSD.FOREX", "BTC-USD.CC", "DXY.INDX")}, smart)
    b = Q.parte_basic(q)
    assert set(b["m"]) == {"EURUSD.FOREX", "BTC-USD.CC"}
    assert "f" in b["m"]["EURUSD.FOREX"] and "f" not in b["m"]["BTC-USD.CC"]
    assert all(c[0] in b["m"] and c[1] in b["m"] for c in b.get("c", []))
    # il file scritto nel sito: la parte in chiaro e' solo quella del Basic
    visti = {}
    from cot_radar import premium
    monkeypatch.setattr(premium, "file_premium", lambda obj, basic=None: visti.update(obj=obj, basic=basic) or dict(basic or {}, __p="cifrato"))
    Q.nel_sito({s: serie(onda=0.003) for s in ("EURUSD.FOREX", "XAUUSD.FOREX", "BTC-USD.CC", "DXY.INDX")}, smart, str(tmp_path))
    scritto = json.loads(next(tmp_path.rglob("agente_quadro.json")).read_text(encoding="utf-8"))
    assert "XAUUSD.FOREX" not in scritto["m"] and scritto["__p"] and "XAUUSD.FOREX" in visti["obj"]["m"]
