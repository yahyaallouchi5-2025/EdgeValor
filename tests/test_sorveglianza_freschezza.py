"""v9.483 sentinella dei dati fermi: indipendente dalla fonte, guarda solo l'ultima data del file."""
import unittest
from datetime import datetime, timezone

from cot_radar import sorveglianza as s

T = [("Prova", "u1", lambda j: j["agg"], 4), ("Prova punti", "u1", lambda j: j["p"][-1][0], 30)]
ADESSO = datetime(2026, 12, 19, 10, tzinfo=timezone.utc)


class TestFreschezza(unittest.TestCase):
    def test_regolare(self):
        self.assertEqual(s.problemi_freschezza(ADESSO, {"u1": {"agg": "2026-12-18", "p": [["2026-12-14", 1, 2]]}}, T), [])

    def test_fermo(self):
        p = s.problemi_freschezza(ADESSO, {"u1": {"agg": "2026-12-10", "p": [["2026-10-01", 1, 2]]}}, T)
        self.assertEqual(len(p), 2)
        self.assertIn("dati fermi al 2026-12-10", p[0])

    def test_illeggibile_e_formato_cambiato(self):
        self.assertEqual(s.problemi_freschezza(ADESSO, {}, T), ["Prova: file non leggibile.", "Prova punti: file non leggibile."])
        p = s.problemi_freschezza(ADESSO, {"u1": {"nuovo": 1}}, T)
        self.assertTrue(all("formato cambiato" in x for x in p))

    def test_tabella_vera(self):
        # le righe vere leggono i file con la forma attuale (manifest COT e Strategy)
        letti = {s.FRESCHEZZA[0][1]: {"report": {"legacy_futures": {"al": "2026-12-16"}}},
                 s.FRESCHEZZA[1][1]: {"agg": "2026-12-19", "p": [["2026-12-13", 853500, 75392]]},
                 s.FRESCHEZZA[3][1]: {"pub": "2026-12-19T06:00+00:00"},
                 s.FRESCHEZZA[4][1]: {"agg": "2026-12-19", "d": [["2026-12-18", -1.17, -1.55, -0.87]]}}
        self.assertEqual(s.problemi_freschezza(ADESSO, letti), [])


if __name__ == "__main__":
    unittest.main()
