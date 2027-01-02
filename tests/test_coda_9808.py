"""v9.808 - Un future di cui la fonte non manda piu' la storia intera si aggiorna con gli ultimi mesi (cacao fermo dal 18/12/2026)."""
import unittest
from datetime import date, timedelta
from unittest import mock

from cot_radar import portafogli as P


def serie(inizio, n, base=100.0):
    """n giorni feriali da `inizio`, con un movimento piccolo e sempre uguale."""
    d, out = date.fromisoformat(inizio), []
    while len(out) < n:
        if d.weekday() < 5:
            out.append((d.isoformat(), round(base + (len(out) % 7) * 0.3, 2)))
        d += timedelta(days=1)
    return out


class Coda(unittest.TestCase):
    def setUp(self):
        self.tutta = serie("2026-01-01", 260)
        self.vecchi = self.tutta[:240]

    def test_si_attacca(self):
        """Giorni in comune uguali: la copia resta com'era e si aggiungono solo quelli nuovi."""
        self.assertEqual(P.attacca_coda(self.vecchi, self.tutta[180:]), self.tutta)

    def test_altro_contratto(self):
        """Prezzi diversi nei giorni in comune: non si unisce niente."""
        coda = [(d, round(v * 1.2, 2)) for d, v in self.tutta[180:]]
        self.assertIsNone(P.attacca_coda(self.vecchi, coda))

    def test_pochi_in_comune(self):
        self.assertIsNone(P.attacca_coda(self.vecchi, self.tutta[235:]))

    def test_niente_di_nuovo(self):
        self.assertIsNone(P.attacca_coda(self.vecchi, self.tutta[150:230]))

    def test_solo_future(self):
        """Azioni ed ETF hanno dividendi che riscrivono il passato: per loro la coda non si chiede nemmeno."""
        with mock.patch.object(P, "scarica_yahoo") as y:
            self.assertIsNone(P.scarica_coda("SPY", self.vecchi))
            y.assert_not_called()
            y.return_value = self.tutta[180:]
            self.assertEqual(P.scarica_coda("CC=F", self.vecchi), self.tutta)


if __name__ == "__main__":
    unittest.main()
