# -*- coding: utf-8 -*-
"""v9.574 chiusura giornaliera dei cambi: la fonte scrive l'apertura dello stesso giorno, la chiusura vera e' l'apertura dopo."""
import io, json
from cot_radar import pattern, registro, stagionalita_orari as s
from cot_radar.calcoli import chiusure_cambi


def test_chiusura_vera():
    assert chiusure_cambi([1, 2, 3], [3, 4, 5], [0, 1, 2], [1, 2, 3]) == [2, 3, None]
    assert chiusure_cambi([1, 5], [3, 6], [0, 4], [1, 5]) == [3, None]              # salto del fine settimana: resta nel giorno
    assert chiusure_cambi([1, None, 3], [9] * 3, [0] * 3, [1, None, 3]) == [3, None, None]   # buco nei dati
    assert chiusure_cambi(None, None, None, [1, 2]) == [1, 2]                       # senza aperture non si tocca nulla


def _risposta(n):
    """n giorni feriali col difetto vero: chiusura = apertura dello stesso giorno."""
    import datetime as D
    t, g = [], D.datetime(2015, 1, 5, tzinfo=D.timezone.utc)
    while len(t) < n:
        if g.weekday() < 5:
            t.append(int(g.timestamp()))
        g += D.timedelta(days=1)
    o = [1 + i / 1e4 for i in range(n)]
    q = {"open": o, "high": [x + .01 for x in o], "low": [x - .01 for x in o], "close": o, "volume": [0] * n}
    js = {"chart": {"result": [{"timestamp": t, "meta": {"exchangeTimezoneName": "Europe/London"}, "indicators": {"quote": [q]}}]}}
    return o, lambda *a, **k: io.BytesIO(json.dumps(js).encode())


def test_i_tre_punti_usano_la_chiusura_vera(monkeypatch, tmp_path):
    o, finta = _risposta(1200)
    monkeypatch.setattr("urllib.request.urlopen", finta)
    monkeypatch.setattr(s.time, "sleep", lambda *_: None)
    v = s.yahoo_chiusure("NZDUSD=X", str(tmp_path))
    assert len(v) == 1199 and abs(v["2015-01-05"] - o[1]) < 1e-9                     # lunedi' = apertura di martedi'
    p = pattern.scarica("EURUSD=X", "1d", "2y")
    assert len(p) == 1199 and abs(p[0][4] - o[1]) < 1e-9
    assert abs(pattern.scarica("GC=F", "1d", "2y")[0][4] - o[0]) < 1e-9              # i future non si toccano
    r = registro._yahoo_fx("NZD")
    assert len(r) == 1199 and abs(r[0][1] - 1 / o[1]) < 1e-9
