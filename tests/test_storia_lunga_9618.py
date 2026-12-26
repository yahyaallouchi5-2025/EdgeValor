# -*- coding: utf-8 -*-
"""v9.618 errori della fonte nella storia lunga (EWG e CPER, trovati il 25/12/2026): punte isolate tolte, cambi di
livello riportati al livello nuovo, solo per i simboli .US. E i periodi della Stagionalita' semplice solo se completi."""
import unittest
from datetime import date, timedelta

from cot_radar import stagionale_curva as S
from cot_radar import stagionalita_orari as O


def righe(n=60, prezzo=100.0):
    d, out = date(2014, 1, 1), []
    while len(out) < n:
        if d.weekday() < 5:
            p = prezzo * (1 + 0.001 * (len(out) % 7 - 3))
            out.append([d.isoformat(), p, p * 1.002, p * 0.998, p])
        d += timedelta(days=1)
    return out


class Pulizia(unittest.TestCase):
    def test_punta_isolata_tolta(self):
        r = righe()
        r[30][1:5] = [x * 0.67 for x in r[30][1:5]]                 # un giorno a -33%, come CPER il 04/12/2014
        out = O.ripulisci_lunga("CPER.US", r)
        self.assertEqual(len(out), len(r) - 1)
        self.assertNotIn(r[30][0], [x[0] for x in out])

    def test_cambio_di_livello_riportato(self):
        r = righe()
        for x in r[:30]:
            x[1:5] = [v * 59.45 for v in x[1:5]]                    # come EWG prima del 07/05/2014
        out = O.ripulisci_lunga("EWG.US", r)
        self.assertEqual(len(out), len(r))
        self.assertLess(max(abs(b[4] / a[4] - 1) for a, b in zip(out, out[1:])), 0.02)
        self.assertAlmostEqual(out[0][4], 100, delta=1.5)
        self.assertGreater(r[0][4], 5000)                           # l'elenco ricevuto non viene toccato

    def test_un_crollo_vero_che_rimbalza_resta(self):
        r = righe()
        for k, f in ((30, .72), (31, .80), (32, .90)):              # scende e risale in tre giorni: mercato, non errore
            r[k][1:5] = [x * f for x in r[k][1:5]]
        self.assertEqual(O.ripulisci_lunga("USO.US", r), r)

    def test_solo_simboli_usa(self):
        r = righe()
        for x in r[:30]:
            x[1:5] = [v * 2 for v in x[1:5]]
        self.assertIs(O.ripulisci_lunga("VIX.INDX", r), r)          # la volatilita' fa davvero questi salti
        self.assertIs(O.ripulisci_lunga("BTC-USD.CC", r), r)


class PeriodiCompleti(unittest.TestCase):
    def test_strumento_giovane_offre_solo_i_periodi_interi(self):
        d, p, pts = date(2011, 11, 15), 100.0, []
        while d <= date(2026, 2, 20):
            if d.weekday() < 5:
                p *= 1.0002
                pts.append((d.isoformat(), p))
            d += timedelta(days=1)
        r = S.analizza(pts, date(2026, 3, 1))                       # 14 anni completi (2012-2025)
        self.assertEqual(sorted(r["anni"], key=int), ["5", "10"])   # v9.629: c'e' anche il periodo di 5 anni
        self.assertEqual(S.VERSIONE, 3)


if __name__ == "__main__":
    unittest.main()
