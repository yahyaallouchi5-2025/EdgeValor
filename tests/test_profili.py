# -*- coding: utf-8 -*-
"""Test di cot_radar/profili.py (v6.73): varianti del ticker, nome pulito, scelta dell'ISIN."""
import unittest

from cot_radar import profili as P


class Profili(unittest.TestCase):
    def test_varianti(self):
        self.assertEqual(P.varianti("0300.HK"), ["0300", "300"])           # Hong Kong con e senza zeri
        self.assertEqual(P.varianti("BAJAJ-AUTO.NS"), ["BAJAJ-AUTO"])      # India: il trattino resta
        self.assertIn("BRK.B", P.varianti("BRK-B"))                         # USA: trattino -> punto

    def test_nome(self):
        self.assertEqual(P.pulisci_nome("Bajaj Auto Ltd."), "Bajaj Auto")
        self.assertEqual(P.pulisci_nome("Brunello Cucinelli S.p.A."), "Brunello Cucinelli")
        self.assertEqual(P.pulisci_nome("Baycurrent, Inc."), "Baycurrent")

    def test_isin(self):
        self.assertEqual(P.scegli_isin(["US0000000001", "JP3240400006"], "2801.T"), "JP3240400006")
        self.assertEqual(P.scegli_isin(["KYG875721634"], "0700.HK"), "KYG875721634")
        self.assertIsNone(P.scegli_isin(["corto"], "AAPL"))                # ISIN non valido: niente


if __name__ == "__main__":
    unittest.main()


class RicercaWikipedia(unittest.TestCase):
    """v7.7: se Wikidata non trova l'azienda per nome, si cerca su Wikipedia (stesso controllo: quotata, paese)."""

    def test_fallback_wikipedia(self):
        from unittest import mock
        from cot_radar import profili as PR

        def finto_get(url, timeout=40):
            if "wbsearchentities" in url:
                return {"search": []}                            # Wikidata non la trova
            if "list=search" in url:
                return {"query": {"search": [{"title": "JD.com"}, {"title": "Altro"}]}}
            if "prop=pageprops" in url:
                return {"query": {"pages": {"1": {"title": "JD.com", "pageprops": {"wikibase_item": "Q123"}},
                                            "2": {"title": "Altro", "pageprops": {"wikibase_item": "Q999"}}}}}
            return {}

        def finto_sparql(q):
            return [{"item": {"value": "http://www.wikidata.org/entity/Q123"}, "paese": {"value": "http://www.wikidata.org/entity/Q148"},
                     "nb": {"value": "1"}, "ni": {"value": "0"}},
                    {"item": {"value": "http://www.wikidata.org/entity/Q999"}, "nb": {"value": "0"}, "ni": {"value": "0"}}]
        with mock.patch.object(PR, "_get", finto_get), mock.patch.object(PR, "_sparql", finto_sparql), \
                mock.patch.object(PR, "PAUSA", 0):
            self.assertEqual(PR.per_nome([("9618.HK", "JD.com, Inc.")]), {"9618.HK": "Q123"})
            # paese sbagliato (Cina per un titolo USA) -> scartato
            self.assertEqual(PR.per_nome([("JD", "JD.com, Inc.")]), {})


class DescrizioneWikipedia(unittest.TestCase):
    """v7.13: elemento trovato ma senza voce collegata -> descrizione dalla voce inglese con lo stesso elemento."""

    def test_stesso_elemento(self):
        from unittest import mock
        from cot_radar import profili as PR

        def finto_get(url, timeout=40):
            if "list=search" in url:
                return {"query": {"search": [{"title": "PayPal"}]}}
            if "prop=pageprops" in url:
                return {"query": {"pages": {"1": {"title": "PayPal", "pageprops": {"wikibase_item": "Q483959"}}}}}
            if "page/summary" in url:
                return {"extract": "PayPal Holdings, Inc. is an American multinational financial technology company."}
            return {}
        with mock.patch.object(PR, "_get", finto_get), mock.patch.object(PR, "_sparql", lambda q: []):
            d = PR.desc_da_wikipedia("PYPL", "PayPal Holdings, Inc.", "Q483959")
        self.assertEqual(d["lingua"], "en")
        self.assertIn("PayPal", d["testo"])


class TestSparqlLimitato(unittest.TestCase):
    """v9.512 Wikidata risponde 429 (una richiesta al minuto): si aspetta e si riprova, senza perdere il lotto."""

    def test_riprova_dopo_429(self):
        import urllib.error
        from unittest import mock
        from cot_radar import profili as P
        P._stato_sparql.update(lento=False, ultima=0.0)
        risposte = [urllib.error.HTTPError("u", 429, "limite", {}, None), {"results": {"bindings": [1, 2]}}]
        attese = []

        def finto(url, timeout=40):
            r = risposte.pop(0)
            if isinstance(r, Exception):
                raise r
            return r
        with mock.patch.object(P, "_get", finto):
            self.assertEqual(P._sparql("SELECT 1", dormi=attese.append), [1, 2])
        self.assertTrue(P._stato_sparql["lento"])
        self.assertEqual(len(attese), 1)
        self.assertGreater(attese[0], 50)
        P._stato_sparql.update(lento=False, ultima=0.0)


class TestRiservaSenzaSparql(unittest.TestCase):
    """v9.512 profilo costruito con le API normali di Wikipedia/Wikidata quando SPARQL non risponde."""

    def _finto(self, quotata=True):
        def finto(url, timeout=40):
            if "list=search" in url:
                return {"query": {"search": [{"title": "Bombardier Inc."}]}}
            if "prop=pageprops" in url:
                return {"query": {"pages": {"1": {"title": "Bombardier Inc.", "pageprops": {"wikibase_item": "Q1"}}}}}
            if "wbgetentities" in url and "ids=Q1" in url:
                cl = {"P571": [{"mainsnak": {"datavalue": {"value": {"time": "+1942-00-00T00:00:00Z"}}}}],
                      "P159": [{"mainsnak": {"datavalue": {"value": {"id": "Q340"}}}}],
                      "P17": [{"mainsnak": {"datavalue": {"value": {"id": "Q16"}}}}],
                      "P856": [{"mainsnak": {"datavalue": {"value": "https://bombardier.com"}}}]}
                if quotata:
                    cl["P414"] = [{"mainsnak": {"datavalue": {"value": {"id": "Q16"}}}}]
                return {"entities": {"Q1": {"claims": cl, "sitelinks": {"itwiki": {"title": "Bombardier (azienda)"}}}}}
            if "wbgetentities" in url:
                return {"entities": {"Q340": {"labels": {"it": {"value": "Montréal"}}}, "Q16": {"labels": {"it": {"value": "Canada"}}}}}
            if "it.wikipedia.org/api/rest_v1" in url:
                return {"extract": "Bombardier è un'azienda canadese che costruisce aerei d'affari. Fondata nel 1942."}
            raise AssertionError(url)
        return finto

    def test_profilo_completo(self):
        from datetime import date
        from unittest import mock
        from cot_radar import profili as P
        with mock.patch.object(P, "_get", self._finto()):
            p = P.profilo_riserva("BBD-B.TO", "Bombardier Class B", date(2026, 12, 20))
        self.assertEqual((p["fondata"], p["sede"], p["paese"], p["sito"]), ("1942", "Montréal", "Canada", "https://bombardier.com"))
        self.assertEqual(p["desc"]["lingua"], "it")
        self.assertIn("aerei", p["desc"]["testo"])

    def test_omonimo_non_quotato_scartato(self):
        from datetime import date
        from unittest import mock
        from cot_radar import profili as P
        with mock.patch.object(P, "_get", self._finto(quotata=False)):
            self.assertIsNone(P.profilo_riserva("BBD-B.TO", "Bombardier Class B", date(2026, 12, 20)))


class TestVoceDiUnAltraAzienda(unittest.TestCase):
    """v9.517 il ticker porta a un'altra societa' (Keyera KEY.TO -> KeyCorp): i suoi dati NON si pubblicano."""

    def _giro(self, etichetta, riass):
        import json
        import os
        import tempfile
        from datetime import date
        from unittest import mock
        from cot_radar import profili as P
        cart = tempfile.mkdtemp()
        el = [{"t": "KEY.TO", "nome": "Keyera"}]
        f = {"fond": "1825", "sede": "Cleveland", "paese": "Stati Uniti d'America", "web": "https://www.key.com/",
             "it": None, "en": "https://en.wikipedia.org/wiki/X", "nome": etichetta,
             "ceo": [], "borse": [], "acq": [], "da": [], "dip": [], "isin": []}
        with mock.patch.object(P, "trova_item", lambda lotto: {"KEY.TO": "Q1"}), \
                mock.patch.object(P, "fatti", lambda q: {"Q1": f}), \
                mock.patch.object(P, "riassunto", lambda u: riass if u else None), \
                mock.patch.object(P, "desc_da_wikipedia", lambda *a, **k: None), \
                mock.patch.object(P, "per_nome", lambda l: {}), \
                mock.patch.object(P, "traduci", lambda d: d):
            P.aggiorna(cart, oggi=date(2026, 12, 20), el=el, pausa=0)
        with open(os.path.join(cart, "pubblico", "profili", "KEY.TO.json"), encoding="utf-8") as fh:
            return json.load(fh)

    def test_altra_societa_scartata(self):
        p = self._giro("KeyCorp", {"testo": "KeyCorp is an American bank based in Cleveland.", "lingua": "en", "url": "u"})
        self.assertEqual(p.get("vuoto"), 1)
        self.assertNotIn("sede", p)

    def test_stessa_societa_senza_descrizione_resta(self):
        p = self._giro("Keyera Corp.", None)
        self.assertEqual(p.get("sede"), "Cleveland")          # dati tenuti: il nome dell'elemento corrisponde
        self.assertEqual(p.get("cv"), 1)

    def test_scheda_mai_verificata_si_rifa(self):
        from cot_radar import profili as P
        self.assertFalse(P.voce_giusta(None, "TMX Group", "Element Fleet Management", "EFN.TO"))
        self.assertTrue(P.voce_giusta({"testo": "x"}, None, "Element Fleet Management", "EFN.TO"))
        self.assertTrue(P.voce_giusta(None, "Element Fleet Management Corp", "Element Fleet Management", "EFN.TO"))


class TestStessaAzienda(unittest.TestCase):
    """v9.520 la descrizione di un'altra societa' con lo stesso ticker o con una parola comune nel nome si scarta."""

    def test_altre_societa_scartate(self):
        from cot_radar import profili as P
        for t, nome, testo in [("U", "Unity Software Inc.", "US Airways Group Inc. era una holding di compagnie aeree."),
                               ("LIN", "Linde plc", "LIN Media era una holding americana fondata nel 1994."),
                               ("JD.L", "JD Sports Fashion Plc", "JD.com è una società cinese di commercio elettronico."),
                               ("WISE.L", "Wise Group plc", "HSBC Holdings plc è uno dei più grandi gruppi bancari."),
                               ("SFR.AX", "Sandfire Resources", "Iluka Resources è una società di risorse australiana."),
                               ("PAG.L", "Paragon Banking Group PLC", "Penske Automotive Group, Inc. (PAG) è una società americana.")]:
            self.assertFalse(P.pertinente(testo, nome, t), t)

    def test_stesse_societa_tenute(self):
        from cot_radar import profili as P
        for t, nome, testo in [("3988.HK", "Bank of China Limited", "Bank of China è una banca cinese controllata dallo Stato."),
                               ("GM", "General Motors Company", "La General Motors Corporation, nota anche come GM, produce auto."),
                               ("MTD", "Mettler-Toledo International Inc.", "Mettler Toledo è una multinazionale che produce strumenti."),
                               ("URW.PA", "Unibail Rodamco WE Stapled Units", "Unibail-Rodamco-Westfield (URW) è un gruppo francese."),
                               ("PLUS.L", "Plus500 Ltd.", "Plus500 è una società globale di tecnologia finanziaria."),
                               ("BP.L", "BP p.l.c.", "BP plc (in precedenza British Petroleum) è una società britannica."),
                               ("KO", "The Coca-Cola Company", "The Coca-Cola Company è un'azienda multinazionale."),
                               ("EOAN.DE", "E.ON SE", "E.ON SE è un'azienda energetica tedesca."),
                               ("A2A.MI", "A2A S.p.A.", "A2A S.p.A. è una multiutility italiana."),
                               ("MMM", "3M Company", "3M Company è un'azienda multinazionale."),
                               ("AAPL", "Apple Inc.", "Apple Inc. è un'azienda multinazionale statunitense.")]:
            self.assertTrue(P.pertinente(testo, nome, t), t)
