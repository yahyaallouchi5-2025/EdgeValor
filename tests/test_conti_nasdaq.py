# v9.428 conti USA dal calendario del Nasdaq: esiti passati, prossima data, fusione col file esistente
import json, os, tempfile, unittest
from datetime import date
from cot_radar import utili_az as U


class TestNasdaq(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.mkdtemp()
        os.makedirs(os.path.join(self.dir, "pubblico", "utili"))
        # file vecchio di JBL: ultimi conti a settembre, prossimi conti oggi senza esito
        with open(os.path.join(self.dir, "pubblico", "utili", "JBL.json"), "w") as f:
            json.dump({"t": "JBL", "v": 1, "agg": "2026-12-08T22:18+00:00", "s": [[1, 2, 3]],
                       "u": [{"d": "2026-09-30", "per": "2026-08-31", "st": 3.89, "ef": 4.17, "quando": "prima", "sorp": 7.2}],
                       "p": {"d": "2026-12-16", "quando": "prima", "st": 3.64}}, f)
        self.righe = {"2026-12-16": [{"symbol": "JBL", "eps": "$3.92", "epsForecast": "$3.64", "time": "time-pre-market", "fiscalQuarterEnding": "Nov/2026"},
                                     {"symbol": "ZZZZ", "eps": "$1.00", "epsForecast": "$0.90"}],
                      "2026-12-17": [{"symbol": "FDX", "eps": "", "epsForecast": "$4.10", "time": "time-after-hours", "fiscalQuarterEnding": "Nov/2026"}],
                      "2027-03-18": [{"symbol": "JBL", "eps": "", "epsForecast": "$2.80", "time": "time-pre-market", "fiscalQuarterEnding": "Feb/2027"}]}

    def leggi(self, g):
        if g == "2026-12-10":
            raise TimeoutError("prova")              # un giorno che non risponde non ferma il giro
        return self.righe.get(g, [])

    def test_esito_e_prossimi(self):
        r = U.nasdaq(self.dir, el=["JBL", "FDX", "ENI.MI"], oggi=date(2026, 12, 16), leggi=self.leggi, pausa=0)
        self.assertEqual(r["esiti"], 1)
        self.assertEqual(r["giorni_ko"], 1)
        j = json.load(open(os.path.join(self.dir, "pubblico", "utili", "JBL.json")))
        self.assertEqual(j["u"][0]["d"], "2026-12-16")
        self.assertEqual(j["u"][0]["ef"], 3.92)
        self.assertEqual(j["u"][0]["sorp"], 7.7)
        self.assertEqual(j["u"][0]["per"], "2026-11-30")
        self.assertEqual(j["u"][1]["d"], "2026-09-30")        # lo storico resta
        self.assertEqual(j["p"]["d"], "2027-03-18")           # prossimi conti = trimestre dopo
        self.assertEqual(j["s"], [[1, 2, 3]])                 # il sentiment resta com'era
        f = json.load(open(os.path.join(self.dir, "pubblico", "utili", "FDX.json")))
        self.assertEqual(f["p"], {"d": "2026-12-17", "per": "2026-11-30", "st": 4.1, "ef": None, "quando": "dopo"})
        self.assertFalse(os.path.exists(os.path.join(self.dir, "pubblico", "utili", "ZZZZ.json")))   # non e' nell'elenco

    def test_numeri(self):
        self.assertEqual(U._usd("($0.12)"), -0.12)
        self.assertIsNone(U._usd("N/A"))
        self.assertEqual(U._fine_trimestre("Feb/2028"), "2028-02-29")


if __name__ == "__main__":
    unittest.main()


class TestSorveglianzaConti(unittest.TestCase):
    def test_fermi_e_riparazione(self):
        from datetime import datetime, timezone
        from cot_radar import sorveglianza as S
        ora = datetime(2026, 12, 16, 19, 0, tzinfo=timezone.utc)          # mercoledi'
        vecchi = {"AAPL": {"agg": "2026-12-08T22:18+00:00"}, "MSFT": {"agg": "2026-12-08T22:18+00:00"}}
        p = S.problemi_conti(ora, vecchi)
        self.assertEqual(len(p), 1)
        self.assertTrue(p[0].startswith("Conti delle azioni fermi da"))
        self.assertTrue(S.riparabile(p[0]))
        self.assertEqual(S.problemi_conti(ora, {"AAPL": {"agg": "2026-12-15T22:40+00:00"}}), [])
        self.assertTrue(S.problemi_conti(ora, {})[0].startswith("Conti delle azioni fermi"))
        chiamate = []
        mem, az = S.ripara(p, {}, ora, "tok", chiama=lambda u, t, c: chiamate.append((u, c)) or True, in_corso=lambda t: [])
        self.assertIn("conti", mem)
        self.assertTrue(chiamate[0][0].endswith("workflows/azioni.yml/dispatches"))
        self.assertEqual(chiamate[0][1]["inputs"], {"area": "usa"})
        # subito dopo: nessun secondo avvio (al massimo ogni ORE_TRA_CONTI ore)
        chiamate.clear()
        S.ripara(p, {"riparazioni": mem}, ora, "tok", chiama=lambda u, t, c: chiamate.append(u) or True, in_corso=lambda t: [])
        self.assertEqual(chiamate, [])


class TestPonte(unittest.TestCase):
    # v9.467 il ponte Supabase da' tutti i giorni in una chiamata; senza ponte e senza Nasdaq il giro si ferma subito
    def setUp(self):
        self.dir = tempfile.mkdtemp()
        os.makedirs(os.path.join(self.dir, "pubblico", "utili"))

    def test_ponte_prima_strada(self):
        vecchio_p, vecchio_l = U._ponte_nasdaq, U._leggi_nasdaq
        chiamate = []
        U._ponte_nasdaq = lambda dal, al, timeout=120: {"2026-12-17": [{"symbol": "MU", "eps": "$39.65", "epsForecast": "$38.23", "time": "", "fiscalQuarterEnding": "Nov/2026"}]}
        U._leggi_nasdaq = lambda g: chiamate.append(g) or []
        try:
            r = U.nasdaq(self.dir, el=["MU"], oggi=date(2026, 12, 18), pausa=0)
        finally:
            U._ponte_nasdaq, U._leggi_nasdaq = vecchio_p, vecchio_l
        self.assertEqual(r["esiti"], 1)
        j = json.load(open(os.path.join(self.dir, "pubblico", "utili", "MU.json")))
        self.assertEqual(j["u"][0]["ef"], 39.65)
        self.assertEqual(len(chiamate), U.INDIETRO + U.AVANTI)     # gli altri giorni: strada diretta (il ponte ne aveva 1)

    def test_nasdaq_muto_si_ferma(self):
        n = []
        def muto(g):
            n.append(g)
            raise TimeoutError("prova")
        r = U.nasdaq(self.dir, el=["MU"], oggi=date(2026, 12, 18), leggi=muto, pausa=0)
        self.assertEqual(len(n), 5)
        self.assertEqual(r["file"], 0)
