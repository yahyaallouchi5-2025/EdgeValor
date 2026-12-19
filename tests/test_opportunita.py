# -*- coding: utf-8 -*-
"""Test di cot_radar/opportunita.py (messaggi Telegram "Opportunita'" sulle crypto, v9.173)."""
import os
import tempfile
import unittest
import unittest.mock
from datetime import datetime, timedelta, timezone

from cot_radar import opportunita as o


def serie(n=300, rottura=False):
    """Candele finte lun-ven: prezzo laterale fra 99 e 101, con una chiusura a 120 nell'ultima se rottura."""
    d, out = datetime(2025, 1, 6), []
    while len(out) < n:
        if d.weekday() < 5:
            c = 100 + (1 if len(out) % 2 else -1)
            out.append([d.strftime("%Y-%m-%d"), 100.0, 102.0, 98.0, float(c)])
        d += timedelta(days=1)
    if rottura:
        out[-1] = [out[-1][0], 101.0, 121.0, 100.0, 120.0]
    return out


class Numeri(unittest.TestCase):
    def test_formato(self):
        self.assertEqual(o.num(55180.7), "55.181")
        self.assertEqual(o.num(64.86), "64,86")
        self.assertEqual(o.num(0.8608), "0,8608")
        self.assertEqual(o.num(0.05076), "0,05076")
        self.assertEqual(o.num(-1.5, 1), "−1,5")


class Regola(unittest.TestCase):
    def test_solo_candele_chiuse(self):
        B = serie(10)
        ultimo = datetime.strptime(B[-1][0], "%Y-%m-%d")
        prima = datetime(ultimo.year, ultimo.month, ultimo.day, 21, tzinfo=timezone.utc)   # 16:00 a New York
        self.assertEqual(len(o.completate(B, prima)), 9)
        self.assertEqual(len(o.completate(B, prima + timedelta(hours=2))), 10)

    def test_giorno_atteso_fine_settimana(self):
        dom = datetime(2026, 12, 6, 8, tzinfo=timezone.utc)
        self.assertEqual(o.giorno_atteso(dom), "2026-12-04")
        mar = datetime(2026, 12, 8, 7, tzinfo=timezone.utc)
        self.assertEqual(o.giorno_atteso(mar), "2026-12-07")

    def test_rottura_e_stop(self):
        B = serie(300, rottura=True)
        ev, pos, atr = o.simula(B)
        self.assertEqual(ev[-1]["tipo"], "apertura")
        self.assertEqual(ev[-1]["verso"], 1)
        self.assertAlmostEqual(pos["stop"], 120 - 2 * atr, delta=1e-9)


class Messaggi(unittest.TestCase):
    def stati(self, rottura):
        B = serie(300, rottura)
        return [o.stato(s, B) for s, _ in o.CRYPTO]

    def test_primo_avvio_nessun_arretrato(self):
        m, cur = o.componi(self.stati(True), None, datetime(2026, 12, 7, 8, tzinfo=timezone.utc))
        self.assertEqual(m, [])
        self.assertTrue(cur["inviati"])

    def test_rottura_una_volta(self):
        adesso = datetime(2026, 12, 8, 8, tzinfo=timezone.utc)
        _, cur = o.componi(self.stati(False), None, adesso)
        m, nuovo = o.componi(self.stati(True), cur, adesso)
        rotture = [k for _, k in m if k.startswith("ev:")]
        self.assertEqual(len(rotture), 9)
        self.assertIn("rottura confermata", m[0][0] if m[0][1].startswith("ev:") else m[-1][0])
        self.assertNotIn("ESEMPIO", "".join(t for t, _ in m))
        for _, k in m:
            o.segna(nuovo, k)
        m2, _ = o.componi(self.stati(True), nuovo, adesso)
        self.assertEqual([k for _, k in m2 if k.startswith("ev:")], [])

    def test_lunedi_livelli_una_volta(self):
        lun = datetime(2026, 12, 7, 8, tzinfo=timezone.utc)
        _, cur = o.componi(self.stati(False), None, lun - timedelta(days=3))
        m, nuovo = o.componi(self.stati(False), cur, lun)
        sett = [t for t, k in m if k.startswith("settimana:")]
        self.assertEqual(len(sett), 1)
        self.assertIn("Livelli della settimana", sett[0])
        for _, k in m:
            o.segna(nuovo, k)
        m2, _ = o.componi(self.stati(False), nuovo, lun + timedelta(hours=3))
        self.assertFalse([k for _, k in m2 if k.startswith("settimana:")])

    def test_dati_in_ritardo_niente_invio(self):
        with tempfile.TemporaryDirectory() as d:
            cart = os.path.join(d, "d1")
            os.makedirs(cart)
            import json
            for s, _ in o.CRYPTO:
                with open(os.path.join(cart, s + "-USD.CC.json"), "w") as fh:
                    json.dump({"d": serie(300)}, fh)
            esito, m = o.esegui(os.path.join(d, "seg"), env={}, adesso=datetime(2027, 6, 1, 8, tzinfo=timezone.utc), d1=cart)
            self.assertEqual(esito["esito"], "dati_in_ritardo")
            self.assertEqual(m, [])


class Sorveglianza(unittest.TestCase):
    # v9.493 controllo attivo solo con Telegram acceso: qui si prova la logica a Telegram acceso
    @__import__('unittest').mock.patch('cot_radar.sorveglianza._telegram_spento', return_value=False)
    def test_giro_fermo(self, _spento):
        from cot_radar import sorveglianza as sv
        adesso = datetime(2026, 12, 5, 12, tzinfo=timezone.utc)
        p = sv.problemi(adesso, opp={"ultimo_giro": "2026-12-03T07:00Z"})
        self.assertTrue(any(x.startswith("Opportunità Telegram") for x in p))
        p = sv.problemi(adesso, opp={"ultimo_giro": "2026-12-05T07:00Z"})
        self.assertFalse(any(x.startswith("Opportunità Telegram") for x in p))


if __name__ == "__main__":
    unittest.main()
