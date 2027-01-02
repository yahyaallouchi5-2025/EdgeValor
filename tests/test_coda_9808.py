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

    def test_contratto_vicino(self):
        """Cacao: marzo, maggio, luglio, settembre, dicembre; da meta' mese di scadenza si passa al contratto dopo."""
        self.assertEqual(P.contratto_vicino("CC=F", date(2027, 1, 2)), "CCH27.NYB")
        self.assertEqual(P.contratto_vicino("CC=F", date(2026, 12, 5)), "CCZ26.NYB")
        self.assertEqual(P.contratto_vicino("CC=F", date(2026, 12, 18)), "CCH27.NYB")
        self.assertEqual(P.contratto_vicino("SB=F", date(2027, 10, 20)), "SBH28.NYB")
        self.assertIsNone(P.contratto_vicino("GC=F", date(2027, 1, 2)))

    def test_attacca_contratto(self):
        """Si aggiungono solo i giorni nuovi, e solo se gli ultimi due salvati hanno lo stesso prezzo del contratto."""
        diverso = [(d, round(v * 1.03, 2)) for d, v in self.tutta[180:238]] + self.tutta[238:]
        self.assertEqual(P.attacca_contratto(self.vecchi, diverso), self.tutta)
        self.assertIsNone(P.attacca_contratto(self.vecchi, [(d, v * 1.03) for d, v in self.tutta[180:]]))

    def test_cacao_dal_contratto(self):
        """La serie continua manda un prezzo solo (None dopo il controllo): si passa al contratto."""
        with mock.patch.object(P, "scarica_yahoo", side_effect=[None, self.tutta[180:]]) as y:
            self.assertEqual(P.scarica_coda("CC=F", self.vecchi), self.tutta)
            self.assertEqual(y.call_count, 2)

    def test_solo_future(self):
        """Azioni ed ETF hanno dividendi che riscrivono il passato: per loro la coda non si chiede nemmeno."""
        with mock.patch.object(P, "scarica_yahoo") as y:
            self.assertIsNone(P.scarica_coda("SPY", self.vecchi))
            y.assert_not_called()
            y.return_value = self.tutta[180:]
            self.assertEqual(P.scarica_coda("CC=F", self.vecchi), self.tutta)


if __name__ == "__main__":
    unittest.main()
