"""v9.211 salto sugli ultimi giorni: in attesa di conferma = AVVISO (niente spia); smentito = CRITICO."""
import logging
import unittest

from cot_radar import storico


def _serie(n=300, v=100.0):
    return [["2026-01-%02d" % (i % 28 + 1), v + (i % 3) * 0.1] for i in range(n)]


class TestAttesaConferma(unittest.TestCase):
    def test_salto_ultimo_giorno_e_avviso(self):
        with self.assertLogs("cot_radar", level="WARNING") as cm:
            buoni = storico.nuovi_validi(_serie(), [["2026-12-04", 82.0]], "CBBTCUSD")
        self.assertEqual(buoni, [])                                   # non salvato finche' non e' confermato
        self.assertTrue(all(r.levelno == logging.WARNING for r in cm.records))

    def test_salto_confermato_si_salva(self):
        nuovi = [["2026-12-04", 82.0], ["2026-12-05", 81.0], ["2026-12-06", 83.0]]
        with self.assertLogs("cot_radar", level="WARNING"):
            buoni = storico.nuovi_validi(_serie(), nuovi, "CBBTCUSD")
        self.assertEqual(len(buoni), 3)

    def test_crollo_che_continua_e_confermato(self):
        # v9.238 Bitcoin dicembre 2026: -18% e poi altri ribassi = movimento vero, niente spia critica
        nuovi = [["2026-12-04", 82.0], ["2026-12-05", 76.0], ["2026-12-06", 74.0]]
        with self.assertLogs("cot_radar", level="WARNING") as cm:
            buoni = storico.nuovi_validi(_serie(), nuovi, "CBBTCUSD")
        self.assertGreaterEqual(len(buoni), 1)
        self.assertFalse(any(r.levelno == logging.CRITICAL for r in cm.records))

    def test_salto_smentito_resta_critico(self):
        nuovi = [["2026-12-04", 82.0], ["2026-12-05", 100.0], ["2026-12-06", 100.1]]
        with self.assertLogs("cot_radar", level="WARNING") as cm:
            buoni = storico.nuovi_validi(_serie(), nuovi, "CBBTCUSD")
        self.assertEqual(buoni, [])
        self.assertTrue(any(r.levelno == logging.CRITICAL for r in cm.records))


if __name__ == "__main__":
    unittest.main()
