# -*- coding: utf-8 -*-
"""v9.802 (Ya, 02/01/2027): il Bitcoin dell'Aggressivo non supera mai il 5%. Il giorno dopo averlo superato si vende l'eccesso e si torna alla quota base."""
import unittest

from cot_radar import portafogli as P


class Finta:
    """Griglia minima: SPY fermo, Bitcoin +3% al giorno per 60 giorni."""
    date = [f"2024-{1 + i // 28:02d}-{1 + i % 28:02d}" for i in range(60)]
    pos = {d: i for i, d in enumerate(date)}

    def rend(self, t, i):
        return 0.03 if t == "BTC-USD" else 0.0


class Tetto(unittest.TestCase):
    PIANO = {"SP500": 0.5075, "GOLD": 0.45, "BTC": 0.0425}

    def pesi(self, tetto):
        """Peso massimo del Bitcoin a fine giornata, con e senza tetto."""
        vero, P.TETTO = P.TETTO, tetto
        visti = []
        guarda = P.controlla_tetto

        def spia(piani, i, quote, base):
            visti.append(quote.get("BTC", 0) / sum(quote.values()))
            return guarda(piani, i, quote, base)
        P.controlla_tetto = spia
        try:
            piani = {0: dict(self.PIANO)}
            c = P.simula(Finta(), piani, 0)
            self.assertEqual(list(piani), [0])                   # il calendario di chi chiama non cambia
        finally:
            P.TETTO, P.controlla_tetto = vero, guarda
        return max(visti), c[-1][1]

    def test_non_supera_il_5(self):
        senza, v0 = self.pesi({})
        con, v1 = self.pesi({"BTC": 0.05})
        self.assertGreater(senza, 0.15)                          # prima: partiva dal 4,2% e cresceva senza limite
        self.assertLess(con, 0.0525)                             # dopo: al massimo il movimento di un giorno
        self.assertGreater(v0, v1)
        self.assertGreater(v1, 100)

    def test_ribilancio_normale_rispetta_il_tetto(self):
        # con la soglia di 2 punti il 5,9% restava com'era; adesso torna alla quota base e gli altri prendono l'eccesso
        out = P.con_soglia({"SP500": 0.50, "GOLD": 0.441, "BTC": 0.059}, self.PIANO)
        self.assertAlmostEqual(out["BTC"], 0.0425)
        self.assertAlmostEqual(sum(out.values()), 1)
        self.assertEqual(P.con_soglia({"SP500": 0.51, "GOLD": 0.446, "BTC": 0.044}, self.PIANO)["BTC"], 0.044)

    def test_ritaglio_tocca_solo_chi_supera(self):
        v = {"SP500": 0.55, "GOLD": 0.39, "BTC": 0.06}
        out = P.con_soglia(v, P.Ritaglio({"BTC": 0.0425}))
        self.assertAlmostEqual(out["BTC"], 0.0425)
        self.assertAlmostEqual(out["SP500"] / out["GOLD"], v["SP500"] / v["GOLD"])

    def test_gli_altri_profili_non_hanno_tetto(self):
        self.assertEqual(P.TETTO, {"BTC": 0.05})


if __name__ == "__main__":
    unittest.main()
