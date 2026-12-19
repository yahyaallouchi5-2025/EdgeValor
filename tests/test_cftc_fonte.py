"""v9.485 download CFTC a prova di cambi: colonne rinominate e dataset spostato (finti, senza rete)."""
import json
import unittest
import urllib.parse

from cot_radar import cftc_fonte as F

CAMPI = ["report_date_as_yyyy_mm_dd", "cftc_contract_market_code", "open_interest_all", "noncomm_positions_long_all"]
# la CFTC "cambia formato": nuovi nomi di colonna (con il refuso "postions") e nuovo id del dataset
VERE = ["report_date", "cftc_contract_market_code", "open_interest_all", "noncommercial_postions_long_all"]
RIGA = {"report_date": "2026-12-16T00:00:00.000", "cftc_contract_market_code": "088691",
        "open_interest_all": "100", "noncommercial_postions_long_all": "60"}


def finto(id_vivo, colonne):
    chiamate = []

    def http(url):
        chiamate.append(url)
        if "catalog" in url:
            return json.dumps({"results": [{"resource": {"id": "nuov-o001", "name": "Legacy - Futures Only"}}]})
        if "/api/views/" in url:
            if id_vivo not in url:
                raise IOError("404")
            return json.dumps({"columns": [{"fieldName": c} for c in colonne]})
        if id_vivo not in url:
            raise IOError("404")
        sel = urllib.parse.parse_qs(urllib.parse.urlparse(url).query)["$select"][0].split(",")
        if any(s not in colonne for s in sel):
            raise IOError("400 colonna sconosciuta")
        return json.dumps([{k: RIGA.get(k, RIGA.get("report_date")) for k in sel}])
    return http, chiamate


class TestCftcFonte(unittest.TestCase):
    def test_normale(self):
        http, ch = finto("6dca-aqww", CAMPI)
        r = F.scarica(http, "6dca-aqww", CAMPI, ["088691"], "2026-01-01")
        self.assertEqual(len(ch), 1)
        self.assertEqual(set(r[0]), set(CAMPI))

    def test_colonne_rinominate(self):
        # "report_date" non e' abbastanza simile: la data deve restare un nome sicuro, quindi qui la teniamo uguale
        vere = ["report_date_as_yyyy_mm_dd"] + VERE[1:]
        http, ch = finto("6dca-aqww", vere)
        r = F.scarica(http, "6dca-aqww", CAMPI, ["088691"], "2026-01-01")
        self.assertEqual(r[0]["noncomm_positions_long_all"], "60")       # torna con il NOSTRO nome
        self.assertTrue(any("/api/views/" in c for c in ch))

    def test_dataset_spostato(self):
        vere = ["report_date_as_yyyy_mm_dd"] + VERE[1:]
        http, ch = finto("nuov-o001", vere)
        r = F.scarica(http, "6dca-aqww", CAMPI, ["088691"], "2026-01-01")
        self.assertEqual(r[0]["open_interest_all"], "100")
        self.assertTrue(any("catalog" in c for c in ch))

    def test_colonna_assente_non_indovina(self):
        with self.assertRaises(KeyError):
            F.mappa(["noncomm_positions_long_all"], ["comm_positions_long_all", "open_interest_all"])

    def test_tutto_giu(self):
        http, _ = finto("nessuno", CAMPI)
        with self.assertRaises(RuntimeError):
            F.scarica(http, "6dca-aqww", CAMPI, ["088691"], "2026-01-01")


if __name__ == "__main__":
    unittest.main()
