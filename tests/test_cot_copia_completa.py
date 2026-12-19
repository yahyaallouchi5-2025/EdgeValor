"""v9.496: CFTC non raggiungibile ma la copia salvata ha gia' l'ultimo report uscito -> niente avviso di manutenzione
(grave falso) e COT verde; se la copia e' indietro rispetto al report atteso l'avviso resta."""
import unittest
from datetime import date, timedelta
from unittest import mock

from cot_radar import calendario


class CopiaCot(unittest.TestCase):
    def _righe(self, ultimo, late):
        finto = {"next": None, "next_ms": 0, "festa": "", "nominale": None, "nominale_ms": 0, "late": late,
                 "expected": ultimo, "last_pub": None}
        with mock.patch.object(calendario, "calendario_cot", return_value=finto), \
             mock.patch.object(calendario, "fdt", return_value=""):
            return calendario.sources_status({}, {"cot": "cache", "fred": "online", "ecb": "online"},
                                             {"cot": "HTTP Error 503: Service Temporarily Unavailable"},
                                             {"EUR": {"date": ultimo}}, None, {})

    def test_copia_aggiornata_niente_avviso(self):
        r = self._righe((date.today() - timedelta(days=3)).isoformat(), late=False)
        cot = [x for x in r if x["name"] == "COT (CFTC)"][0]
        dl = [x for x in r if x["name"] == "Download CFTC"][0]
        self.assertEqual(cot["st"], "ok")
        self.assertFalse(dl["grave"])

    def test_copia_indietro_avviso(self):
        r = self._righe((date.today() - timedelta(days=12)).isoformat(), late=True)
        dl = [x for x in r if x["name"] == "Download CFTC"][0]
        self.assertTrue(dl["grave"])


if __name__ == "__main__":
    unittest.main()
