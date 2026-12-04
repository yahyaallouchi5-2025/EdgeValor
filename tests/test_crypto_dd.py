# v9.205 studio dei drawdown delle cripto (crypto.episodi_dd / sintesi_dd)
from datetime import date, timedelta
from cot_radar import crypto as C


def serie(valori, dal=date(2020, 1, 1)):
    return [((dal + timedelta(days=i)).isoformat(), v) for i, v in enumerate(valori)]


def test_episodio_una_volta_per_ciclo_e_recupero():
    # sale a 100, scende a 40 (-60%), risale a 120 (nuovo massimo), poi scende a 50 (-58%) e resta li'
    v = [50] * 5 + [100] * 5 + [70] * 5 + [40] * 400 + [120] * 5 + [50] * 10
    ep = C.episodi_dd(serie(v))
    assert len(ep[30]) == 2 and len(ep[50]) == 2 and ep[70] == []
    primo = ep[50][0]
    assert primo["rec"] is not None and primo["r"][365] == 0.0      # 12 mesi dopo ancora a 40
    assert ep[50][1]["rec"] is None                                 # l'ultimo non e' ancora tornato al massimo
    s = C.sintesi_dd(ep)
    assert s["50"]["n"] == 2 and s["50"]["n12"] == 1 and s["50"]["nrec"] == 1 and "70" not in s


def test_storia_corta_senza_orizzonti():
    ep = C.episodi_dd(serie([10, 20, 5, 6]))
    assert ep[50][0]["r"][365] is None and ep[50][0]["fondo"] == 0.0
