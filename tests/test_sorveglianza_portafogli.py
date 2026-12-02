# -*- coding: utf-8 -*-
"""v9.159 la spia dei PORTAFOGLI: prezzi fermi e scheda di riserva (Ya, 02/12/2026)."""
from datetime import datetime, timezone

from cot_radar import sorveglianza as so

STATO_OK = {"creato": "2026-12-02 16:30:21", "esito": "ok", "fonti": {}, "cot_ultimo": None}


def _p(adesso, **extra):
    return [p for p in so.problemi(adesso, stato=dict(STATO_OK, **extra)) if p.startswith("Portafogli")]


def test_giorni_borsa_persi():
    mer = datetime(2026, 12, 2, 15, tzinfo=timezone.utc)
    assert so.giorni_borsa_persi(mer, "2026-12-01") == 0       # ieri: in regola
    assert so.giorni_borsa_persi(mer, "2026-11-30") == 1       # manca martedi'
    assert so.giorni_borsa_persi(mer, "2026-11-26") == 3       # gio -> mar: ven, lun, mar
    lun = datetime(2026, 12, 7, 9, tzinfo=timezone.utc)
    assert so.giorni_borsa_persi(lun, "2026-12-04") == 0       # venerdi' -> lunedi' mattina
    assert so.giorni_borsa_persi(lun, "brutto") == 0


def test_portafogli_in_regola_nessuna_anomalia():
    assert _p(datetime(2026, 12, 2, 15, tzinfo=timezone.utc), port_al="2026-12-01") == []


def test_un_giorno_di_ritardo_tollerato():
    # festivo USA o EODHD in ritardo di un giorno: niente email
    assert _p(datetime(2026, 12, 2, 15, tzinfo=timezone.utc), port_al="2026-11-30") == []


def test_prezzi_fermi_anomalia():
    p = _p(datetime(2026, 12, 2, 15, tzinfo=timezone.utc), port_al="2026-11-26")
    assert len(p) == 1 and "fermi al 2026-11-26" in p[0]
    assert so.area(p[0]) == "Portafogli"


def test_scheda_di_riserva_anomalia():
    p = _p(datetime(2026, 12, 2, 15, tzinfo=timezone.utc), port_al="2026-12-01", port_riserva=True)
    assert len(p) == 1 and "scheda salvata" in p[0]


def test_stato_vecchio_senza_campo_nessun_errore():
    assert _p(datetime(2026, 12, 2, 15, tzinfo=timezone.utc)) == []


def test_campi_portafogli_restano_nello_stato_pubblico():
    # v9.160: senza questi campi nello stato.json pubblico la spia dei portafogli non scatterebbe mai
    from cot_radar.admin import pubblico
    s = pubblico({"creato": "x", "esito": "ok", "port_al": "2026-12-01", "port_riserva": False, "voci": ["interno"]})
    assert s["port_al"] == "2026-12-01" and s["port_riserva"] is False and "voci" not in s
