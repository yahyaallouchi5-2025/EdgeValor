"""v9.503 Sharpe, Sortino e Calmar a 1 anno di Bitcoin: formule su dati finti noti e confronto col grafico di riferimento."""
import math
import unittest
from datetime import date, timedelta

from cot_radar import btc_rischio as b


def serie(rend, n=800, p0=100.0):
    d0, out, p = date(2015, 1, 1), [], p0
    for i in range(n):
        out.append(((d0 + timedelta(days=i)).isoformat(), p))
        p *= 1 + rend(i)
    return out


class Rischio(unittest.TestCase):
    def test_salita_costante_senza_rischio(self):
        # rendimento identico ogni giorno: volatilita' zero -> nessun valore (divisione per zero evitata)
        s = b.calcola(serie(lambda i: 0.001), {"2015-01-01": 0.02})
        self.assertEqual(s, [])

    def test_segni_e_formule(self):
        alt = lambda i: 0.02 if i % 2 else -0.01             # media positiva, volatilita' nota
        s = b.calcola(serie(alt), {"2015-01-01": 0.0})
        self.assertTrue(s)
        _, sh, so, ca = s[-1]
        w = [alt(k) for k in range(800 - 366, 800 - 1)]            # ultimi 365 rendimenti: prezzo k+1 su prezzo k
        m = sum(w) / 365
        dev = math.sqrt(sum((x - m) ** 2 for x in w) / 364)
        self.assertAlmostEqual(sh, round(m * 365 / (dev * math.sqrt(365)), 2), places=2)
        self.assertGreater(so, sh)                            # il Sortino guarda solo i giorni in perdita: piu' alto
        self.assertGreater(ca, 0)

    def test_discesa_negativa(self):
        s = b.calcola(serie(lambda i: -0.004 if i % 3 else 0.006), {"2015-01-01": 0.04})
        self.assertTrue(all(x[1] < 0 and x[2] < 0 and x[3] < 0 for x in s))

    def test_tasso_ultimo_disponibile(self):
        t = b.tassi_dgs10("data,valore\n2015-01-01,4.0\n2015-01-05,.\n2016-06-01,5.0\n")
        self.assertEqual(t, {"2015-01-01": 0.04, "2016-06-01": 0.05})

    def test_prezzi_uniti(self):
        p = b.prezzi_btc([["2020-01-01", 1, 1, 1, 10], ["2020-01-02", 1, 1, 1, 11]], [["2020-01-02", 1, 1, 1, 12], ["2020-01-03", 1, 1, 1, 0]])
        self.assertEqual(p, [("2020-01-01", 10.0), ("2020-01-02", 12.0)])   # vince il recente, prezzi a zero scartati


if __name__ == "__main__":
    unittest.main()
