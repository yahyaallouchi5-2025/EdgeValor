# -*- coding: utf-8 -*-
"""v9.523 OROLOGIO DEI GIRI (sorveglianza.avvii_all_orario) e TETTO AI RILANCI (sorveglianza.ripara).
Ya, 20/12/2026: "tutto deve girare come un orologio svizzero", "l'anomalia deve essere una rarita'"."""
from datetime import datetime, timezone

from cot_radar import sorveglianza as S

UTC = timezone.utc
PIANO = (("Pattern", "pattern.yml", "10:08", (0, 1, 2, 3, 4, 5, 6)),)


def _giro(adesso, mem, creato=None, attivo=0, piano=PIANO):
    chiamate = []
    f = S.avvii_all_orario(adesso, mem, "tok", chiama=lambda u, t, c: chiamate.append(u) or True,
                           in_corso=lambda wf, tk: attivo, ultimo=lambda wf, tk: creato, piano=piano)
    return f, chiamate


def test_avvia_all_orario_una_volta_sola():
    adesso, mem = datetime(2026, 12, 21, 10, 13, tzinfo=UTC), {}
    f, ch = _giro(adesso, mem, creato=datetime(2026, 12, 21, 6, 30, tzinfo=UTC))
    assert f == ["Pattern: avviato all'orario (10:08 UTC)."] and len(ch) == 1 and "pattern.yml/dispatches" in ch[0]
    f, ch = _giro(datetime(2026, 12, 21, 10, 40, tzinfo=UTC), mem, creato=datetime(2026, 12, 21, 6, 30, tzinfo=UTC))
    assert f == [] and ch == []                                   # lo stesso orario non si avvia due volte


def test_non_avvia_se_github_e_partito_o_se_un_giro_e_acceso():
    adesso = datetime(2026, 12, 21, 10, 13, tzinfo=UTC)
    f, ch = _giro(adesso, {}, creato=datetime(2026, 12, 21, 10, 9, tzinfo=UTC))      # GitHub puntuale
    assert f == [] and ch == []
    f, ch = _giro(adesso, {}, creato=None, attivo=1)                                  # ciclo dei prezzi live gia' acceso
    assert f == [] and ch == []


def test_finestra_dell_orario():
    f, ch = _giro(datetime(2026, 12, 21, 10, 9, tzinfo=UTC), {})                      # troppo presto (meno di 3 minuti)
    assert ch == []
    f, ch = _giro(datetime(2026, 12, 21, 11, 50, tzinfo=UTC), {})                     # oltre 90 minuti: non si recupera
    assert ch == []
    f, ch = _giro(datetime(2026, 12, 21, 11, 5, tzinfo=UTC), {})                      # controllo dell'ora dopo: ancora valido
    assert len(ch) == 1


def test_piano_vero_coerente():
    nomi = {x[1] for x in S.PIANO_AVVII}
    assert nomi == {"pattern.yml", "prezzi-live-continuo.yml", "controllo-visivo.yml", "sito.yml"}
    assert sum(1 for x in S.PIANO_AVVII if x[0] == "Pattern") == 12
    for _n, wf, hhmm, giorni in S.PIANO_AVVII:
        h, m = hhmm.split(":")
        assert 0 <= int(h) < 24 and 0 <= int(m) < 60 and giorni and wf in S.WORKFLOW


def test_tetto_ai_rilanci():
    adesso = datetime(2026, 12, 17, 5, 34, tzinfo=UTC)
    url = "https://github.com/x/y/actions/runs/%d"
    chiamate = []
    chiama = lambda u, t, c: chiamate.append(u) or True
    prec = {"riparazioni": {}}
    for n, rid in enumerate((101, 102, 103, 104)):
        prob = ['Ultimo giro "Controllo visivo" fallito al passo "Controllo": ' + url % rid]
        mem, az = S.ripara(prob, prec, adesso, "tok", chiama=chiama, in_corso=lambda tk: [])
        prec = {"riparazioni": mem}
        assert (len(az) == 1) == (n < S.RILANCI_GIORNO), (n, az)
    assert len(chiamate) == S.RILANCI_GIORNO                      # due rilanci, poi resta anomalia aperta
    # il giorno dopo si puo' riprovare
    domani = datetime(2026, 12, 18, 6, 0, tzinfo=UTC)
    mem, az = S.ripara(['Ultimo giro "Controllo visivo" fallito al passo "Controllo": ' + url % 105], prec, domani, "tok",
                       chiama=chiama, in_corso=lambda tk: [])
    assert len(az) == 1
