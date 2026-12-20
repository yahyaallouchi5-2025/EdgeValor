# v9.196 spia delle Magnifiche 7 nella sorveglianza (sorveglianza.problemi_mag7)
from datetime import datetime, timezone
from cot_radar import sorveglianza as S

T = ["AAPL", "MSFT", "NVDA", "AMZN", "GOOGL", "META", "TSLA"]
OK = {"aggiornato": "2026-12-03", "indici": {"sp500": {"peso7": 32.6}, "ndx": {"peso7": 56.6}},
      "titoli": [{"t": t, "p": 100.0, "w_sp": 4.0, "w_ndx": 7.0} for t in T]}
VEN = datetime(2026, 12, 4, 16, tzinfo=timezone.utc)


def test_regolare():
    assert S.problemi_mag7(VEN, OK) == []


def test_file_mancante_e_fermo():
    assert S.problemi_mag7(VEN, {}) == ["Magnifiche 7: mag7.json non leggibile."]
    p = S.problemi_mag7(VEN, dict(OK, aggiornato="2026-11-27"))
    assert p and "fermi" in p[0]


def test_titolo_senza_peso_e_peso_assurdo():
    tit = [dict(x) for x in OK["titoli"]]
    tit[2]["w_sp"] = None
    p = S.problemi_mag7(VEN, dict(OK, titoli=tit, indici={"sp500": {"peso7": 3.0}, "ndx": {"peso7": 56.6}}))
    assert any("NVDA" in x for x in p) and any("S&P 500" in x for x in p)
    assert all(S.area(x) == "Magnifiche 7" for x in p)


def test_prossimo_controllo_si_sveglia_dopo_i_giri():
    # v9.200 alle 10:00 UTC di un venerdi' il giro Asia (10:35) arriva prima dell'ora piena: sveglia alle 10:52
    # v9.523 l'orologio avvia i giri all'orario: alle 10:00 il primo orario e' il Pattern delle 10:08 (+3+2 minuti)
    assert S.prossimo_controllo(datetime(2026, 12, 4, 10, 0, tzinfo=timezone.utc)) == 13 * 60
    # alle 10:20 il prossimo e' il giro Asia delle 10:35: sveglia alle 10:40
    assert S.prossimo_controllo(datetime(2026, 12, 4, 10, 20, tzinfo=timezone.utc)) == 20 * 60
    # alle 12:00 nessun giro entro un'ora: un'ora intera
    assert S.prossimo_controllo(datetime(2026, 12, 4, 12, 0, tzinfo=timezone.utc)) == 3600
    # mai meno di 5 minuti: alle 10:50 la sveglia delle 10:52 e' troppo vicina, resta l'ora
    assert S.prossimo_controllo(datetime(2026, 12, 4, 10, 50, tzinfo=timezone.utc)) == 3600
