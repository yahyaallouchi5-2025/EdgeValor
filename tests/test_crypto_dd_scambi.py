# -*- coding: utf-8 -*-
"""v9.366 studio dei drawdown delle crypto: solo storia con scambi veri (crypto.inizio_studio, episodi_dd con "dal")."""
import unittest
from datetime import date, timedelta

from cot_radar import crypto as C


def serie(prezzi, volumi, dal=date(2020, 1, 1)):
    return [((dal + timedelta(days=i)).isoformat(), float(p), float(v)) for i, (p, v) in enumerate(zip(prezzi, volumi))]


class InizioStudio(unittest.TestCase):
    def test_salto_del_primo_giorno_di_quotazione(self):
        # prezzo segnaposto 16, poi quotazione vera a 5 (oltre 3 volte): la storia parte dal giorno del salto
        s = serie([16] * 10 + [5] * 100, [20e6] * 110)
        i0, dal = C.inizio_studio(s)
        self.assertEqual(i0, 10)
        self.assertEqual(dal, s[10 + 19][0])                 # 20 giorni con volume e media dei 30 giorni sopra la soglia

    def test_salto_dopo_i_primi_180_giorni_non_sposta_la_partenza(self):
        s = serie([1] * 200 + [5] * 50, [20e6] * 250)       # rialzo vero di 5 volte in un giorno, a mercato avviato
        self.assertEqual(C.inizio_studio(s)[0], 0)

    def test_scambi_insufficienti_o_assenti(self):
        self.assertEqual(C.inizio_studio(serie([1] * 100, [5000] * 100)), (0, None))       # pochi scambi
        self.assertEqual(C.inizio_studio(serie([1] * 100, [0] * 100)), (0, None))          # volume assente
        s = serie([1] * 100, [0] * 60 + [30e6] * 40)                                       # il volume arriva dopo
        self.assertEqual(C.inizio_studio(s)[1], s[60 + 19][0])

    def test_volume_in_monete_convertito_in_dollari(self):
        s = serie([100] * 60, [200000] * 60)                                                # 200.000 monete x 100 $ = 20 mln $
        self.assertIsNone(C.inizio_studio(s)[1])
        self.assertIsNotNone(C.inizio_studio(s, lambda r: r[2] * r[1])[1])


class EpisodiDal(unittest.TestCase):
    def test_casi_prima_degli_scambi_non_contati_ma_il_ciclo_resta_consumato(self):
        # massimo 100, -60% al giorno 10 (prima degli scambi veri), poi resta giu': dopo il "dal" nessun caso nuovo
        p = [100] * 10 + [40] * 300
        s = serie(p, [0] * 50 + [30e6] * 260)
        i0, dal = C.inizio_studio(s)
        ep = C.episodi_dd(s[i0:], dal=dal)
        self.assertEqual([len(ep[k]) for k in (30, 50, 70)], [0, 0, 0])
        # nuovo massimo dopo il "dal" e nuovo drawdown: questo si conta
        p2 = p + [150] * 5 + [60] * 30
        s2 = serie(p2, [0] * 50 + [30e6] * (len(p2) - 50))
        ep2 = C.episodi_dd(s2, dal=C.inizio_studio(s2)[1])
        self.assertEqual([len(ep2[k]) for k in (30, 50, 70)], [1, 1, 0])

    def test_senza_dal_come_prima(self):
        s = serie([100] * 10 + [40] * 30, [0] * 40)
        self.assertEqual(len(C.episodi_dd(s)[50]), 1)

    def test_storia_di_scambi_minuscoli_esclusa(self):
        # stile SHIB 2020: prezzi minuscoli e scambi di poche migliaia di dollari, poi il mercato vero
        p = [5e-10, 1.4e-10] + [1e-10] * 200 + [3e-6] * 40 + [1.5e-6] * 400
        v = [8000] * 202 + [60e6] * 440
        s = serie(p, v)
        i0, dal = C.inizio_studio(s)
        self.assertEqual(i0, 1)                                                              # salto del secondo giorno
        ep = C.episodi_dd(s[i0:], dal=dal)
        self.assertEqual([e["d"] >= dal for e in ep[50]], [True])
        self.assertEqual(len(ep[50]), 1)
        self.assertLess(abs(ep[50][0]["r"][365]), 1)                                         # niente +4.000.000%


if __name__ == "__main__":
    unittest.main()
