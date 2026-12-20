# -*- coding: utf-8 -*-
"""v9.166 giri programmati non partiti (Azioni per area, Orari), prezzi del grafico e ponte del tempo reale."""
import unittest
from datetime import datetime, timezone

from cot_radar import sorveglianza as so

# stato del ramo "azioni" del 02/12/2026: il giro USA delle 21:35 UTC non e' partito (ultimo "usa" alle 17:59 italiane)
AZ = {"aree": {"asia": {"quando": "2026-12-02 09:12"}, "europa": {"quando": "2026-12-02 18:26"},
               "usa": {"quando": "2026-12-02 17:59"}}}
ORARI = {"agg": "2026-12-02 03:30"}


def test_ultimo_orario_giorni_feriali():
    sab = datetime(2026, 12, 5, 12, tzinfo=timezone.utc)
    assert so.ultimo_orario(sab, "21:35", (0, 1, 2, 3, 4)) == datetime(2026, 12, 4, 21, 35, tzinfo=timezone.utc)
    assert so.ultimo_orario(sab, "02:17", range(7)) == datetime(2026, 12, 5, 2, 17, tzinfo=timezone.utc)


def test_usa_mancato_dopo_un_ora():
    m = so.giri_mancati(datetime(2026, 12, 2, 22, 40, tzinfo=timezone.utc), AZ, ORARI)
    assert [x[0] for x in m] == ["Azioni USA"] and m[0][2] == "usa"


def test_prima_di_un_ora_si_aspetta():
    # v9.523 attesa ridotta a 3 minuti (l'orologio avvia i giri all'orario): 2 minuti dopo si aspetta ancora
    assert so.giri_mancati(datetime(2026, 12, 2, 21, 37, tzinfo=timezone.utc), AZ, ORARI) == []


def test_giro_fatto_nessun_mancato():
    az = {"aree": dict(AZ["aree"], usa={"quando": "2026-12-02 23:20"})}
    assert so.giri_mancati(datetime(2026, 12, 2, 23, 40, tzinfo=timezone.utc), az, ORARI) == []


def test_orari_mancato():
    m = so.giri_mancati(datetime(2026, 12, 3, 3, 30, tzinfo=timezone.utc),
                        {"aree": {k: {"quando": "2026-12-03 01:00"} for k in ("asia", "europa", "usa")}}, ORARI)
    assert [x[0] for x in m] == ["Orari"] and m[0][2] is None


def test_dati_illeggibili_niente():
    assert so.giri_mancati(datetime(2026, 12, 2, 22, 40, tzinfo=timezone.utc), None, None) == []


def test_anomalia_solo_dopo_3_ore():
    prima = so.problemi(datetime(2026, 12, 2, 23, 0, tzinfo=timezone.utc), az_stato=AZ, orari=ORARI)
    dopo = so.problemi(datetime(2026, 12, 3, 0, 40, tzinfo=timezone.utc), az_stato=AZ, orari=ORARI)
    assert not [p for p in prima if p.startswith("Giro \"")]
    g = [p for p in dopo if p.startswith("Giro \"")]
    assert len(g) == 1 and "Azioni USA" in g[0] and so.area(g[0]) == "Giri programmati"


def test_avvia_una_volta_con_area():
    chiamate = []
    def chiama(url, token, corpo):
        chiamate.append((url, corpo))
        return True
    mem, adesso = {}, datetime(2026, 12, 2, 22, 40, tzinfo=timezone.utc)
    m = so.giri_mancati(adesso, AZ, ORARI)
    f = so.avvia_mancati(m, mem, adesso, "tok", chiama, in_corso=lambda wf, tk: 0)
    assert len(f) == 1 and chiamate[0][0].endswith("/workflows/azioni.yml/dispatches")
    assert chiamate[0][1] == {"ref": "main", "inputs": {"area": "usa"}}
    assert so.avvia_mancati(m, mem, adesso, "tok", chiama, in_corso=lambda wf, tk: 0) == [] and len(chiamate) == 1


def test_un_avvio_per_workflow_e_niente_se_in_corso():
    # 03/12/2026: europa e usa mancanti insieme -> si avvia solo il primo; con un giro in corso nessuno
    chiamate = []
    def chiama(url, token, corpo):
        chiamate.append(corpo)
        return True
    az = {"aree": dict(AZ["aree"], europa={"quando": "2026-12-02 15:26"})}
    adesso = datetime(2026, 12, 2, 22, 40, tzinfo=timezone.utc)
    m = so.giri_mancati(adesso, az, ORARI)
    assert len(m) == 2
    assert so.avvia_mancati(m, {}, adesso, "tok", chiama, in_corso=lambda wf, tk: 1) == [] and chiamate == []
    f = so.avvia_mancati(m, {}, adesso, "tok", chiama, in_corso=lambda wf, tk: 0)
    assert len(f) == 1 and chiamate == [{"ref": "main", "inputs": {"area": "europa"}}]


def test_prezzi_del_grafico_pochi_simboli():
    import time
    adesso = datetime(2026, 12, 2, 15, tzinfo=timezone.utc)         # mercoledi', borse aperte
    live = {"quando": adesso.timestamp() - 300, "graf": {"EURUSD.FOREX": {"p": 1}}}
    p = [x for x in so.problemi(adesso, live=live, cal={}) if x.startswith("Prezzi del grafico")]
    assert len(p) == 1 and so.area(p[0]) == "Tempo reale"
    live["graf"] = {str(i): {"p": 1} for i in range(51)}
    assert not [x for x in so.problemi(adesso, live=live, cal={}) if x.startswith("Prezzi del grafico")]


def test_ponte():
    assert so.ponte_tempo_reale(lambda: {"ok": True, "chiave": True}) is None
    assert "chiave" in so.ponte_tempo_reale(lambda: {"ok": True, "chiave": False})
    def giu():
        raise TimeoutError()
    assert "non risponde" in so.ponte_tempo_reale(giu)


def test_giro_prima_della_chiusura_non_vale():
    # 02/12/2026: il giro "europa" e' partito alle 15:26 italiane, prima della chiusura delle borse europee
    az = {"aree": dict(AZ["aree"], europa={"quando": "2026-12-02 15:26"})}
    m = so.giri_mancati(datetime(2026, 12, 2, 18, 30, tzinfo=timezone.utc), az, ORARI)
    assert [x[0] for x in m] == ["Azioni Europa"]


def test_orari_giro_della_sera_prima_vale():
    m = so.giri_mancati(datetime(2026, 12, 3, 3, 30, tzinfo=timezone.utc),
                        {"aree": {k: {"quando": "2026-12-03 01:00"} for k in ("asia", "europa", "usa")}},
                        {"agg": "2026-12-03 01:47"})
    assert m == []


def test_registratore_ore():
    """v9.231 registra-ore fermo da piu' di 15 minuti = anomalia; risposta assente o vuota = anomalia."""
    from datetime import datetime, timezone
    adesso = datetime(2026, 12, 5, 17, 0, tzinfo=timezone.utc)
    assert so.registratore_ore(adesso, lambda: {"ok": True, "ultima": "2026-12-05T16:52:00+00:00"}) is None
    assert "fermo da 40 minuti" in so.registratore_ore(adesso, lambda: {"ok": True, "ultima": "2026-12-05T16:20:00+00:00"})
    assert "nessun prezzo" in so.registratore_ore(adesso, lambda: {"ok": True, "ultima": None})

    def giu():
        raise OSError("rete")
    assert "non risponde" in so.registratore_ore(adesso, giu)


class CandeleD1(unittest.TestCase):
    """v9.241 controllo delle candele giornaliere (data nel futuro, giorni mancanti delle cripto, file fermo)."""
    def _dati(self, oggi, futuro=False, buco=False):
        from datetime import timedelta
        cr = [(oggi - timedelta(days=i)).isoformat() for i in range(0, 20) if not (buco and i == 3)]
        bd = [(oggi - timedelta(days=i)) for i in range(1, 20)]
        fx = [g.isoformat() for g in bd if g.weekday() < 5] + ([(oggi + timedelta(days=2)).isoformat()] if futuro else [])
        return {"BTC-USD.CC": {"d": [[g, 1, 1, 1, 1] for g in sorted(cr)]},
                "EURUSD.FOREX": {"d": [[g, 1, 1, 1, 1] for g in sorted(fx)]},
                "SPY.US": {"d": [[g.isoformat(), 1, 1, 1, 1] for g in bd if g.weekday() < 5]},
                # v9.438 nuovi mercati controllati (stesse candele regolari dei giorni di borsa)
                **{k: {"d": [[g.isoformat(), 1, 1, 1, 1] for g in bd if g.weekday() < 5]}
                   for k in ("FTSEMIB.INDX", "FTSE.INDX", "DFF.FRED", "SOFR.FRED", "XLK.US")}}

    def test_regolare_e_difetti(self):
        from datetime import datetime, timezone
        from cot_radar import sorveglianza as S
        adesso = datetime(2026, 12, 5, 21, 0, tzinfo=timezone.utc)          # sabato sera
        ok = self._dati(adesso.date())
        self.assertEqual(S.candele_d1(adesso, lambda s: ok[s]), [])
        brutto = self._dati(adesso.date(), futuro=True, buco=True)
        p = S.candele_d1(adesso, lambda s: brutto[s])
        self.assertTrue(any("EURUSD.FOREX" in x and "futuro" in x for x in p))
        self.assertTrue(any("BTC-USD.CC" in x and "mancano" in x for x in p))

    def test_fermo_e_frazionamento(self):
        # v9.438 indice fermo da anni e ETF con il prezzo dimezzato in un giorno (frazionamento non rettificato)
        from datetime import datetime, timezone
        from cot_radar import sorveglianza as S
        adesso = datetime(2026, 12, 17, 12, 0, tzinfo=timezone.utc)
        d = self._dati(adesso.date())
        d["FTSEMIB.INDX"] = {"d": [["2021-09-02", 1, 1, 1, 1], ["2021-09-03", 1, 1, 1, 1]]}
        x = d["XLK.US"]["d"]
        for r in x[:5]:
            r[1:5] = [290, 291, 289, 290]
        for r in x[5:]:
            r[1:5] = [145, 146, 144, 145]
        p = S.candele_d1(adesso, lambda s: d[s])
        self.assertTrue(any("FTSEMIB.INDX" in y and "ferme" in y for y in p))
        self.assertTrue(any("XLK.US" in y and "frazionamento" in y for y in p))

    def test_domenica_sera_forex(self):
        # domenica dopo le 17 di New York il forex ha gia' la candela del lunedi': non e' un'anomalia
        from datetime import datetime, timezone
        from cot_radar import sorveglianza as S
        adesso = datetime(2026, 12, 6, 23, 0, tzinfo=timezone.utc)
        d = self._dati(adesso.date())
        d["EURUSD.FOREX"]["d"].append(["2026-12-07", 1, 1, 1, 1])
        self.assertEqual(S.candele_d1(adesso, lambda s: d[s]), [])
