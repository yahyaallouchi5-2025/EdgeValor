# -*- coding: utf-8 -*-
"""v9.800 (Ya, 1/1/2027): l'archivio di 45 giorni e il giro che passa tutte le aziende, anche quelle poco seguite."""
import json
import os
import tempfile
import unittest
from datetime import datetime, timedelta, timezone

from cot_radar import feed as F

ORA = datetime(2027, 1, 2, 9, 0, tzinfo=timezone.utc)
ELENCO = [("CDA.AX", "Codan"), ("NVDA", "NVIDIA"), ("ENI.MI", "Eni"), ("7203.T", "Toyota Motor"), ("CBA.AX", "Commonwealth Bank"), ("XOM", "Exxon Mobil")]


def rss(*voci):
    return "<rss><channel>" + "".join(f"<item><title>{t}</title><link>https://x.example/{i}</link><pubDate>{(ORA - timedelta(days=g)).strftime('%a, %d %b %Y %H:%M:%S +0000')}</pubDate></item>"
                                      for i, (t, g) in enumerate(voci)) + "</channel></rss>"


def parole(x):
    return {"v": [{"n": v["n"], "k": 1, "d": 0, "g": 2, "it": "Codan compra una società canadese di radio per la difesa.", "en": "The Australian group is buying a Canadian maker of defence radios.", "m": [], "a": []} for v in x["note"]]}


class Archivio(unittest.TestCase):
    def test_turni_passano_tutte_le_aziende(self):
        L = [(f"T{i}", f"Nome{i}") for i in range(1932)]
        viste, ore = set(), 0
        while len(viste) < len(L) and ore < 60:
            g = F.turno_aziende(L, ORA + timedelta(hours=ore))
            self.assertEqual((len(g), {len(x) for x in g}), (F.GRUPPI, {F.PER_GRUPPO}))
            viste |= {t for x in g for t, _ in x}
            ore += 1
        self.assertEqual(len(viste), len(L))
        self.assertLessEqual(ore, 48)                                 # due giorni al massimo
        self.assertEqual(F.turno_aziende([], ORA), [])

    def test_solo_chi_e_nominato(self):
        x = F.leggi_aziende(rss(("Codan agrees to buy Canadian radio maker", 12), ("Markets end the week higher", 1), ("3 stocks to buy now: Codan", 1), ("Codan profit warning", 60)), ELENCO[:4], ORA)
        self.assertEqual([(v["di"], v["t"]) for v in x], [("CDA.AX", "Codan agrees to buy Canadian radio maker")])   # niente articoli generici, consigli o notizie di due mesi fa

    def test_archivio(self):
        chiesti = []

        def scarica(u, _s):
            chiesti.append(u)
            return (rss(("Codan agrees to buy Canadian radio maker", 12)) if "CDA.AX" in u else "", None)
        r = {"L": [{"id": "a1", "d": "2027-01-01T10:00Z", "f": "bce", "t": "x", "u": "https://e", "l": "en", "m": ["EUR"], "n": 4, "it": "La BCE decide.", "en": "The ECB decides.", "p": 1, "r": "testo lungo"}]}
        prima = {"v": 1, "via": {}, "L": [{"id": "v1", "t": "Old but useful.", "d": "2026-12-20T10:00Z", "it": "Vecchia ma utile.", "en": "Old but useful."}, {"id": "v2", "t": "Too old.", "d": "2026-10-01T10:00Z", "it": "Troppo vecchia.", "en": "Too old."}]}
        with tempfile.TemporaryDirectory() as d:
            a = F.archivia(d, r, ORA, prima=prima, parole=parole, scarica=scarica, elenco=ELENCO, dormi=lambda s: None)
            with open(os.path.join(d, F.ARCHIVIO), encoding="utf-8") as f:
                self.assertEqual(json.load(f)["L"], a["L"])
            self.assertEqual([v["id"] for v in a["L"]][0], "a1")
            self.assertNotIn("v2", {v["id"] for v in a["L"]})
            c = next(v for v in a["L"] if v.get("a") == ["CDA.AX"])
            self.assertNotIn("Codan agrees", json.dumps(c, ensure_ascii=False))      # mai il titolo del giornale
            self.assertNotIn("r", a["L"][0])
            # senza la funzione che scrive con parole nostre il giro non parte nemmeno: un titolo di giornale non si pubblica
            chiesti.clear()
            F.archivia(d, r, ORA, prima=a, parole=None, scarica=scarica, elenco=ELENCO, dormi=lambda s: None)
            self.assertEqual(chiesti, [])

    def test_portale_fermo(self):
        n = []
        with tempfile.TemporaryDirectory() as d:
            a = F.archivia(d, {"L": []}, ORA, prima={}, parole=parole, scarica=lambda u, s: (n.append(u), (None, None))[1], elenco=ELENCO * 20, dormi=lambda s: None)
        self.assertEqual((len(n), a["giro"]["gruppi fermi"]), (3, 3))  # dopo tre silenzi non si insiste


if __name__ == "__main__":
    unittest.main()
