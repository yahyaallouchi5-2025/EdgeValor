# -*- coding: utf-8 -*-
"""v9.801 (Ya, 01/01/2027): la barra delle 15:00 di Roma di DAX, CAC 40 ed Euro Stoxx 50 si ferma dopo pochi minuti. Si ricostruisce la chiusura dall'ora
dopo, si controlla il salto tra le ore e si rifanno le ore dalle barre da 5 minuti quando la fonte le ha intere."""
import os
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from unittest import mock

from cot_radar import orari, sorveglianza


def seduta(rotta=True, giorni=40):
    """40 giorni di ore 8-16 UTC (estate) che salgono di 10 punti base l'ora; l'ora delle 13 UTC (9 di New York) si ferma a 1 punto base."""
    ore, p = {}, 10000.0
    for g in range(giorni):
        d = datetime(2026, 6, 1, 8, tzinfo=timezone.utc) + timedelta(days=g)
        for h in range(8):
            o, c = p, p * 1.001
            ts = int((d + timedelta(hours=h)).timestamp())
            fine = o * 1.0001 if rotta and h == 5 else c
            ore[ts] = [o, max(o, fine), o, fine, 60]
            p = c
    return ore


class OraTronca(unittest.TestCase):
    def test_ricostruisce(self):
        ore = seduta()
        self.assertTrue(orari.ore_con_salto(ore))
        out, r = orari.ora_tronca("GDAXI.INDX", ore)
        self.assertEqual((r["ricostruite"], r["restano"]), (40, []))
        ts = min(ore) + 5 * 3600
        self.assertAlmostEqual(out[ts][3], out[ts + 3600][0])                 # la chiusura e' l'apertura dell'ora dopo
        self.assertAlmostEqual((out[ts][3] / out[ts][0] - 1) * 1e4, 10, places=3)
        self.assertGreaterEqual(out[ts][1], out[ts][3])
        self.assertNotEqual(ore[ts][3], out[ts][3])                           # l'archivio grezzo non si tocca

    def test_vix(self):
        """v9.831: il VIX ha lo stesso difetto, ma si muove dieci volte di piu': la soglia minima e' sua."""
        ore = {}
        for g in range(40):
            d = datetime(2026, 6, 1, 8, tzinfo=timezone.utc) + timedelta(days=g)
            for h in range(8):                                # ogni ora il VIX sale del 2%, quella delle 9 di New York si ferma quasi subito
                o = 15 * 1.02 ** h
                c = o * (1.0005 if h == 5 else 1.02)
                ore[int((d + timedelta(hours=h)).timestamp())] = [o, c, o, c, 60]
        out, r = orari.ora_tronca("VIX.INDX", ore)
        self.assertEqual(r["ricostruite"], 40)
        self.assertEqual(orari.ora_tronca("HSI.INDX", ore)[1]["ricostruite"], 0)          # Tokyo e Hong Kong pausano: non si toccano

    def test_dati_buoni_non_si_toccano(self):
        ore = seduta(rotta=False)
        out, r = orari.ora_tronca("GDAXI.INDX", ore)
        self.assertEqual(out, ore)
        self.assertEqual(r["ricostruite"], 0)

    def test_ore_ferme_dopo_la_chiusura_anticipata(self):
        ore = seduta(rotta=False, giorni=1)
        u = max(ore)
        for k in (1, 2):
            ore[u + 3600 * k] = [ore[u][3]] * 4 + [60]
        self.assertEqual(max(orari.ora_tronca("GDAXI.INDX", ore)[0]), u)

    def test_tokyo_ha_la_pausa(self):
        self.assertEqual(orari.ora_tronca("N225.INDX", seduta())[1]["ricostruite"], 0)

    def test_cinque_minuti(self):
        ore = seduta()
        ts = min(ore) + 5 * 3600                                              # l'ora interrotta del primo giorno
        o, c = ore[ts][0], ore[ts + 3600][0]                                  # l'ora vera: parte dalla chiusura di prima e arriva all'apertura dopo
        barre = [{"timestamp": ts + 300 * i, "open": o + (c - o) * i / 12, "high": c * 1.002, "low": o * 0.999, "close": o + (c - o) * (i + 1) / 12} for i in range(12)]
        sfasata = [{"timestamp": ts + 2 * 86400 + 300 * i, "open": 90.0, "high": 120.0, "low": 80.0, "close": 95.0} for i in range(12)]      # si stacca dalle vicine: non si usa
        barre += sfasata
        barre += [{"timestamp": ts + 86400 + 300 * i, "open": 50, "high": 51, "low": 50, "close": 50} for i in range(2)]      # ora incompleta: non si usa
        st = {}
        with tempfile.TemporaryDirectory() as d:
            orari.scrivi(orari.nome_file(d, "GDAXI.INDX"), ore)
            with mock.patch.object(orari, "pezzo", return_value=barre) as pz:
                chiesti, n = orari.da_cinque_minuti(d, "GDAXI.INDX", st, ts + 60 * 86400)
                self.assertEqual(pz.call_count, 1)                            # un periodo solo
                x = orari.leggi(orari.nome_file(d, "GDAXI.INDX"))
                orari.da_cinque_minuti(d, "GDAXI.INDX", st, ts + 60 * 86400)
                self.assertEqual(pz.call_count, 1)                            # gia' provate: non si richiedono a ogni giro
        self.assertEqual((chiesti, n), (40, 1))
        self.assertAlmostEqual(x[ts][3] / c, 1, places=4)
        self.assertAlmostEqual(x[ts][1] / (c * 1.002), 1, places=4)
        self.assertNotEqual(x[ts + 2 * 86400][0], 90.0)
        self.assertNotEqual(x[ts + 86400][0], 50)

    def cambi(self, ora=2, giorni=30, quante=10):
        """30 giorni feriali di ore che si muovono; l'ora data e' piatta nei primi 'quante'."""
        ore, g, fatti = {}, datetime(2026, 11, 2, tzinfo=timezone.utc), 0
        while fatti < giorni:
            if g.weekday() < 5:
                for h in range(24):
                    o = 1.1 + h * 1e-4
                    ore[int((g + timedelta(hours=h)).timestamp())] = [o, o] + [o, o, 60] if h == ora and fatti >= giorni - quante else [o, o * 1.0006, o, o * 1.0003, 60]
                fatti += 1
            g += timedelta(days=1)
        return ore

    def test_ora_piatta_dei_cambi(self):
        ore = self.cambi()
        via = orari.piatte("EURUSD.FOREX", ore)
        self.assertEqual(len(via), 10)
        self.assertEqual(len(orari.utc_vero("EURUSD.FOREX", ore)), len(ore) - 10)            # mai mostrate piatte: mancano
        m = orari.ultimo_mese_piatto("EURUSD.FOREX", ore, via)
        self.assertEqual([(x[0], x[1]) for x in m], [(2, 10)])
        f = sorveglianza.salti_orari({"salti": {"EURUSD.FOREX": {"piatte": 10, "mese": m}}}, datetime(2026, 12, 20, tzinfo=timezone.utc))
        self.assertEqual(len(f), 1)
        self.assertIn("02 UTC", f[0])

    def test_fascia_ferma_e_poche_non_segnalate(self):
        self.assertEqual(orari.piatte("EURUSD.FOREX", self.cambi(ora=21)), set())            # chiusura di New York: ferma davvero
        self.assertEqual(orari.piatte("SPY.US", self.cambi()), set())                         # ETF fuori orario
        ore = self.cambi(quante=2)
        self.assertEqual(orari.ultimo_mese_piatto("EURUSD.FOREX", ore, orari.piatte("EURUSD.FOREX", ore)), [])

    def test_anomalia_nel_registro(self):
        ad = datetime(2027, 1, 2, tzinfo=timezone.utc)
        r = {"salti": {"GDAXI.INDX": {"restano": [["2026-12", 9, 14.2, 0.1]]}, "FCHI.INDX": {"restano": [["2024-09", 9, 14.2, 0.1]]}, "GSPC.INDX": {"restano": []}}}
        f = sorveglianza.salti_orari(r, ad)
        self.assertEqual(len(f), 1)
        self.assertIn("GDAXI", f[0])
        self.assertEqual(sorveglianza.salti_orari({}, ad), [])


if __name__ == "__main__":
    unittest.main()
