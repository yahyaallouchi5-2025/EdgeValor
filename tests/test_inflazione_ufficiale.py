# -*- coding: utf-8 -*-
"""v9.372 inflazione dagli istituti ufficiali (economie.py): lettura delle 4 fonti, regola di sicurezza contro la BIS,
fonti che cadono o rispondono male, copia di ieri che resta. Nessuna rete."""
import json
import os
import random
import tempfile
import unittest
from datetime import date, datetime, timezone

from cot_radar import economie as E
from cot_radar import quadro as Q

OGGI = date(2026, 12, 12)


def mesi(fine, n):
    return [Q.mm(fine, -k) for k in range(n - 1, -1, -1)]


def eurostat(valori, fine="2026-11"):
    ms = mesi(fine, len(valori))
    return json.dumps({"dimension": {"time": {"category": {"index": {m: i for i, m in enumerate(ms)}}}},
                       "value": {str(i): v for i, v in enumerate(valori)}})


def ons(valori, fine="2026-10"):
    nomi = {v: k for k, v in E.MESI_ONS.items()}
    return json.dumps({"years": [{"date": "2025", "value": "2.5"}],
                       "months": [{"date": m[:4] + " " + nomi[m[5:]], "year": m[:4], "value": str(v)}
                                  for m, v in zip(mesi(fine, len(valori)), valori)]})


def statcan(indici, fine="2026-10"):
    return json.dumps([{"status": "SUCCESS", "object": {"vectorDataPoint": [
        {"refPer": m + "-01", "value": v} for m, v in zip(mesi(fine, len(indici)), indici)]}}])


def abs_au(valori, fine="2026-10", serie=1):
    ms = mesi(fine, len(valori))
    return json.dumps({"data": {"structure": {"dimensions": {"observation": [{"values": [{"id": m} for m in ms]}]}},
                                "dataSets": [{"series": {"0:%d" % k: {"observations": {str(i): [v] for i, v in enumerate(valori)}}
                                                         for k in range(serie)}}]}})


def estat(valori, fine="2026-10", stato=0, extra=()):
    righe = [{"@tab": "3", "@cat01": "0001", "@area": "00000", "@time": m[:4] + "00" + m[5:] + m[5:], "@unit": "%", "$": str(v)}
             for m, v in zip(mesi(fine, len(valori)), valori)]
    righe.append({"@tab": "3", "@cat01": "0001", "@area": "00000", "@time": "2025000000", "$": "3.0"})     # anno intero
    righe.append({"@tab": "3", "@cat01": "0001", "@area": "00000", "@time": "2020000101", "$": "-"})       # dato mancante
    return json.dumps({"GET_STATS_DATA": {"RESULT": {"STATUS": stato}, "STATISTICAL_DATA": {"DATA_INF": {"VALUE": righe + list(extra)}}}})


def finta(eu=None, uk=None, ca=None, au=None, jp=None):
    """(get, post) finti: None = la fonte non risponde."""
    def get(url, timeout=0):
        r = eu if "eurostat" in url else uk if "ons.gov" in url else au if "abs.gov" in url else jp if "e-stat" in url else None
        if r is None:
            raise OSError("fonte non raggiungibile")
        return r

    def post(url, corpo, timeout=0):
        if ca is None:
            raise OSError("fonte non raggiungibile")
        return ca
    return get, post


BUONE = dict(eu=eurostat([2.0 + i * 0.05 for i in range(36)]), uk=ons([3.0] * 30),
             ca=statcan([100 * 1.0025 ** i for i in range(40)]), au=abs_au([3.5, 3.6, 3.8, 4.0, 4.1, 4.0, 3.8, 3.5, 4.0, 4.3, 4.9, 4.9, 4.9]))


class TestLettura(unittest.TestCase):
    def test_quattro_fonti(self):
        g, p = finta(**BUONE)
        u = E.scarica_inflazione_ufficiale(g, p, OGGI)
        self.assertEqual(sorted(u), ["AU", "CA", "GB", "XM"])
        self.assertEqual((max(u["XM"]), u["XM"]["2026-11"]), ("2026-11", 3.75))
        self.assertEqual(u["GB"]["2026-10"], 3.0)
        self.assertEqual(u["CA"]["2026-10"], 3.0)            # indice che sale dello 0,25% al mese = 3,0% l'anno
        self.assertEqual(len(u["CA"]), 28)                    # i primi 12 mesi non hanno l'anno prima
        self.assertEqual(u["AU"]["2026-10"], 4.9)

    def test_una_fonte_cade_le_altre_restano(self):
        g, p = finta(**dict(BUONE, uk=None, ca=None))
        self.assertEqual(sorted(E.scarica_inflazione_ufficiale(g, p, OGGI)), ["AU", "XM"])

    def test_risposte_sbagliate_scartate(self):
        casi = {"mese nel futuro": dict(eu=eurostat([2.0] * 20, fine="2027-03")),
                "valore fuori scala": dict(eu=eurostat([2.0] * 19 + [250.0])),
                "troppo corta": dict(eu=eurostat([2.0] * 5)),
                "pagina html": dict(eu="<html>manutenzione</html>"),
                "json vuoto": dict(eu="{}"),
                "piu' serie": dict(au=abs_au([4.0] * 13, serie=2))}
        for nome, c in casi.items():
            g, p = finta(**dict(BUONE, **c))
            u = E.scarica_inflazione_ufficiale(g, p, OGGI)
            self.assertEqual(len(u), 3, nome)

    def test_risposte_a_caso_mai_un_errore(self):
        rnd = random.Random(7)
        pezzi = ["", "null", "[]", "{}", "<html>", '{"value": 3}', '{"months": 5}', '[{"object": {}}]', '{"data": {}}',
                 BUONE["eu"][:80], BUONE["uk"][:120], BUONE["ca"][:90], BUONE["au"][:150], '{"months": [{"date": "x"}]}']
        for _ in range(300):
            g, p = finta(*(rnd.choice(pezzi) for _ in range(4)))
            self.assertEqual(E.scarica_inflazione_ufficiale(g, p, OGGI), {})


class TestGiappone(unittest.TestCase):
    def setUp(self):
        self.prima = os.environ.pop("ESTAT_APP_ID", None)

    def tearDown(self):
        os.environ.pop("ESTAT_APP_ID", None)
        if self.prima is not None:
            os.environ["ESTAT_APP_ID"] = self.prima

    def test_senza_chiave_si_salta_e_le_altre_restano(self):
        g, p = finta(**dict(BUONE, jp=estat([2.0] * 24)))
        self.assertEqual(sorted(E.scarica_inflazione_ufficiale(g, p, OGGI)), ["AU", "CA", "GB", "XM"])

    def test_con_la_chiave_legge_i_mesi_e_salta_anni_e_trattini(self):
        os.environ["ESTAT_APP_ID"] = "chiave-di-prova"
        altra = [{"@tab": "1", "@cat01": "0001", "@area": "00000", "@time": "2026001010", "$": "103.1"},      # indice, non variazione
                 {"@tab": "3", "@cat01": "0001", "@area": "13100", "@time": "2026001010", "$": "9.9"}]       # solo Tokyo
        g, p = finta(**dict(BUONE, jp=estat([1.5, 1.6, 1.9, 1.9, 2.1, 2.3] * 4, extra=altra)))
        u = E.scarica_inflazione_ufficiale(g, p, OGGI)
        self.assertEqual((max(u["JP"]), u["JP"]["2026-10"], u["JP"]["2026-09"], len(u["JP"])), ("2026-10", 2.3, 2.1, 24))

    def test_stato_di_errore_e_chiave_mai_nei_messaggi(self):
        os.environ["ESTAT_APP_ID"] = "chiave-segreta-123"
        g, p = finta(**dict(BUONE, jp=estat([2.0] * 24, stato=100)))
        self.assertNotIn("JP", E.scarica_inflazione_ufficiale(g, p, OGGI))

        def get(url, timeout=0):
            raise OSError("errore su " + url)                  # l'indirizzo contiene la chiave
        with self.assertRaises(OSError) as c:
            E._estat(get)
        self.assertNotIn("chiave-segreta-123", str(c.exception))
        with self.assertLogs("cot_radar", level="WARNING") as registro:
            E.scarica_inflazione_ufficiale(get, p, OGGI)
        self.assertNotIn("chiave-segreta-123", "\n".join(registro.output))


class TestRegolaDiSicurezza(unittest.TestCase):
    def setUp(self):
        self.bis = {m: 2.0 + i * 0.05 for i, m in enumerate(mesi("2026-10", 36))}

    def test_coerente_sostituisce_e_allunga(self):
        uff = dict({m: round(v + 0.03, 2) for m, v in self.bis.items()}, **{"2026-11": 3.7})
        s, fonte = E.unisci_inflazione(self.bis, uff, 0.3)
        self.assertEqual((fonte, max(s), s["2026-11"]), ("ufficiale", "2026-11", 3.7))
        self.assertEqual(s["2026-10"], uff["2026-10"])
        self.assertEqual(len(s), 37)

    def test_serie_diversa_resta_la_bis(self):
        uff = {m: v + 1.2 for m, v in self.bis.items()}          # es. la fonte ha cambiato indicatore
        s, fonte = E.unisci_inflazione(self.bis, uff, 0.3)
        self.assertEqual((fonte, s), ("BIS", self.bis))

    def test_ufficiale_piu_vecchia_resta_la_bis(self):
        uff = {m: v for m, v in self.bis.items() if m <= "2026-07"}
        self.assertEqual(E.unisci_inflazione(self.bis, uff, 0.3)[1], "BIS")

    def test_pochi_mesi_in_comune_o_niente(self):
        self.assertEqual(E.unisci_inflazione(self.bis, {"2026-10": 3.7, "2026-11": 3.8}, 0.3)[1], "BIS")
        self.assertEqual(E.unisci_inflazione(self.bis, None, 0.3), (self.bis, "BIS"))
        self.assertEqual(E.unisci_inflazione(self.bis, {"2026-Q3": 3.0, "x": "y"}, 0.3)[1], "BIS")
        self.assertEqual(E.unisci_inflazione({}, {"2026-10": 3.0}, 0.3), ({"2026-10": 3.0}, "ufficiale"))

    def test_australia_trimestrale_ripetuto_contro_mensile(self):
        bis = dict({m: 3.2 for m in mesi("2026-03", 12)}, **{m: 3.9 for m in mesi("2026-09", 6)})
        uff = dict(zip(mesi("2026-10", 13), [3.0, 3.1, 3.3, 3.2, 3.4, 3.6, 4.1, 4.0, 3.8, 3.5, 4.0, 4.3, 4.9]))
        s, fonte = E.unisci_inflazione(bis, uff, E.TOLLERANZA_INFL["AU"])
        self.assertEqual((fonte, s["2026-10"], s["2026-09"]), ("ufficiale", 4.9, 4.3))
        self.assertEqual(s["2025-08"], 3.2)                    # i mesi prima della serie mensile restano quelli BIS


class TestCacheECalcolo(unittest.TestCase):
    def _cache(self, d, extra=None):
        fine = "2026-11"
        cli = {p: {m: 100 + i * 0.05 for i, m in enumerate(mesi(fine, 40))} for p in ("USA", "JPN", "GBR", "AUS", "CAN", "DEU", "FRA", "ITA", "ESP")}
        cpi = {b: {m: 2.0 + i * 0.03 for i, m in enumerate(mesi("2026-09", 40))} for b in ("US", "XM", "JP", "GB", "AU", "CA")}
        c = {"agg": datetime(2026, 12, 12, 10, tzinfo=timezone.utc).isoformat(timespec="minutes"), "cli": cli, "cpi": cpi,
             "une": {"EA": {"2026-10": 6.5}}, "tassi": {"x": {"2026-10": 1.0}}}
        c.update(extra or {})
        with open(os.path.join(d, E.FILE), "w") as f:
            json.dump(c, f)
        return c

    def test_calcolo_usa_la_fonte_ufficiale_solo_se_coerente(self):
        with tempfile.TemporaryDirectory() as d:
            c = self._cache(d)
            buona = dict({m: v + 0.02 for m, v in c["cpi"]["XM"].items()}, **{"2026-10": 3.4, "2026-11": 3.7})
            strana = {m: v + 2.0 for m, v in c["cpi"]["GB"].items()}
            self._cache(d, {"cpi_uff": {"XM": buona, "GB": strana}})
            r = {x["id"]: x for x in E.calcola({}, d, scarica=False)["economie"]}
            self.assertEqual((r["eur"]["fonte_infl"], r["eur"]["mese_cpi"], r["eur"]["infl"]), ("ufficiale", "2026-11", 3.7))
            self.assertEqual((r["gbr"]["fonte_infl"], r["gbr"]["mese_cpi"]), ("BIS", "2026-09"))
            self.assertEqual(r["jpn"]["fonte_infl"], "BIS")
            self.assertEqual(len(r), 6)

    def test_senza_fonti_ufficiali_tutto_come_prima(self):
        with tempfile.TemporaryDirectory() as d:
            self._cache(d, {"cpi_uff": {}})
            r = E.calcola({}, d, scarica=False)["economie"]
            self.assertEqual({x["fonte_infl"] for x in r}, {"BIS"})
            self.assertEqual(len(r), 6)

    def test_fonte_caduta_oggi_tiene_la_copia_di_ieri(self):
        with tempfile.TemporaryDirectory() as d:
            ieri = {"XM": {"2026-10": 4.0}, "GB": {"2026-10": 3.6}}
            self._cache(d, {"cpi_uff": ieri, "agg": "2026-12-10T10:00+00:00"})
            g, p = finta(**dict(BUONE, uk=None, ca=None, au=None))
            veri = (E.scarica_cli, E.scarica_disoccupazione, E.scarica_inflazione, E.scarica_tassi, E.scarica_inflazione_ufficiale)

            def giu():
                raise OSError("giu'")
            vera_att = E.scarica_attivita                     # v9.374 anche produzione e vendite: mai la rete nei test
            veri_cambi, E.scarica_cambi = E.scarica_cambi, giu  # v9.827 e i cambi della Fed
            E.scarica_cli = E.scarica_disoccupazione = E.scarica_inflazione = E.scarica_tassi = E.scarica_attivita = giu
            E.scarica_inflazione_ufficiale = lambda: veri[4](g, p, OGGI)
            try:
                c = E.aggiorna_cache(d, adesso=datetime(2026, 12, 12, 12, tzinfo=timezone.utc))
            finally:
                (E.scarica_cli, E.scarica_disoccupazione, E.scarica_inflazione, E.scarica_tassi, E.scarica_inflazione_ufficiale) = veri
                E.scarica_attivita = vera_att
                E.scarica_cambi = veri_cambi
            self.assertEqual(max(c["cpi_uff"]["XM"]), "2026-11")     # Eurostat ha risposto: aggiornata
            self.assertEqual(c["cpi_uff"]["GB"], ieri["GB"])           # ONS caduta: resta la copia di ieri
            self.assertIn("cli", c)                                     # le altre fonti cadute non cancellano nulla


class TestRecupero(unittest.TestCase):
    """v9.373 fonte ufficiale mancante nella cache fresca: si riprova solo quella famiglia, una volta l'ora."""

    def test_riprova_una_volta_l_ora_senza_toccare_il_resto(self):
        prima_chiave = os.environ.pop("ESTAT_APP_ID", None)
        vero = E.scarica_inflazione_ufficiale
        chiamate = []
        try:
            with tempfile.TemporaryDirectory() as d:
                completa = {c: {"2026-10": 3.0} for c in ("XM", "GB", "CA", "AU")}
                base = {"agg": "2026-12-12T10:00+00:00", "cli": {"USA": {}}, "cpi": {"US": {}}, "une": {"EA": {}},
                        "tassi": {"x": {}}, "cpi_uff": completa, "att": {}, "cambi": {}}
                with open(os.path.join(d, E.FILE), "w") as f:
                    json.dump(base, f)

                def finto():
                    chiamate.append(1)
                    return {"JP": {"2026-10": 2.3}}
                E.scarica_inflazione_ufficiale = finto
                t0 = datetime(2026, 12, 12, 12, tzinfo=timezone.utc)
                E.aggiorna_cache(d, adesso=t0)                           # senza chiave il Giappone non e' atteso: niente
                self.assertEqual(len(chiamate), 0)
                os.environ["ESTAT_APP_ID"] = "x"
                c = E.aggiorna_cache(d, adesso=t0)                       # con la chiave manca il Giappone: si riprova
                self.assertEqual((len(chiamate), c["cpi_uff"]["JP"], c["cpi_uff"]["XM"], c["agg"]),
                                 (1, {"2026-10": 2.3}, {"2026-10": 3.0}, base["agg"]))
                E.aggiorna_cache(d, adesso=t0)                           # ora c'e': niente
                self.assertEqual(len(chiamate), 1)
                # fonte che continua a mancare: un tentativo, poi riposo di un'ora
                with open(os.path.join(d, E.FILE), "w") as f:
                    json.dump(base, f)
                E.scarica_inflazione_ufficiale = lambda: chiamate.append(1) or {}
                E.aggiorna_cache(d, adesso=t0)
                E.aggiorna_cache(d, adesso=t0.replace(minute=30))
                self.assertEqual(len(chiamate), 2)
                E.aggiorna_cache(d, adesso=t0.replace(hour=13, minute=5))
                self.assertEqual(len(chiamate), 3)
        finally:
            E.scarica_inflazione_ufficiale = vero
            os.environ.pop("ESTAT_APP_ID", None)
            if prima_chiave is not None:
                os.environ["ESTAT_APP_ID"] = prima_chiave


if __name__ == "__main__":
    unittest.main()
