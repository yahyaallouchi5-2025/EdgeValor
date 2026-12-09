# -*- coding: utf-8 -*-
"""v9.306 Carburanti in Europa (carburanti_ue.py): lettura del file .xlsx del bollettino UE, riassunto per la scheda,
cache in costo_vita.json e allarme di sorveglianza. Il file di prova si costruisce a mano (zip + XML), come quello vero."""
import io
import unittest
import zipfile
from datetime import date, datetime, timedelta, timezone

from cot_radar import carburanti_ue as C
from cot_radar import costo_vita, sorveglianza

PAESI = ["EU", "IT", "DE", "GR", "UK"] + ["P%02d" % i for i in range(20)]


def _xlsx(settimane=60):
    """File con i due fogli: riga 1 = codici delle colonne, righe 2-3 = intestazioni, poi una riga per settimana."""
    sh = []

    def s(t):
        sh.append(t)
        return len(sh) - 1

    def foglio(tipo, fatt):
        col = lambda j: (chr(65 + j // 26 - 1) if j >= 26 else "") + chr(65 + j % 26)
        testa = [(0, s("Date"))]
        for i, p in enumerate(PAESI):
            testa += [(1 + 2 * i, s("%s_price_%s_euro95" % (p, tipo))), (2 + 2 * i, s("%s_price_%s_diesel" % (p, tipo)))]
        righe = ['<row r="1">' + "".join('<c r="%s1" t="s"><v>%d</v></c>' % (col(j), v) for j, v in testa) + "</row>",
                 '<row r="2"><c r="A2" t="s"><v>%d</v></c></row>' % s("x"), '<row r="3"/>']
        inizio = date(2026, 11, 30) - timedelta(weeks=settimane - 1)
        for w in range(settimane):
            d = inizio + timedelta(weeks=w)
            seriale = (d - date(1899, 12, 30)).days
            celle = ['<c r="A%d"><v>%d</v></c>' % (4 + w, seriale)]
            for i, p in enumerate(PAESI):
                base = 1500 + 10 * i + 2 * w                  # benzina che sale di 2 euro/1000 l a settimana
                celle.append('<c r="%s%d"><v>%s</v></c>' % (col(1 + 2 * i), 4 + w, base * fatt))
                celle.append('<c r="%s%d"><v>%s</v></c>' % (col(2 + 2 * i), 4 + w, (base + 200) * fatt))
            righe.append('<row r="%d">%s</row>' % (4 + w, "".join(celle)))
        return ('<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>%s</sheetData>'
                "</worksheet>" % "".join(righe))

    f1, f2 = foglio("with_tax", 1), foglio("wo_tax", 0.5)
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w") as z:
        z.writestr("xl/workbook.xml", '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
                   'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'
                   '<sheet name="Prices with taxes" sheetId="1" r:id="rId1"/><sheet name="Prices wo taxes" sheetId="2" r:id="rId2"/>'
                   "</sheets></workbook>")
        z.writestr("xl/_rels/workbook.xml.rels", '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
                   '<Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="/xl/worksheets/sheet2.xml"/>'
                   "</Relationships>")
        z.writestr("xl/worksheets/sheet1.xml", f1)
        z.writestr("xl/worksheets/sheet2.xml", f2)
        z.writestr("xl/sharedStrings.xml", '<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
                   "".join("<si><t>%s</t></si>" % t for t in sh) + "</sst>")
    return b.getvalue()


class TestCarburantiUE(unittest.TestCase):
    def test_lettura_e_riassunto(self):
        raw = C.leggi_xlsx(_xlsx(70))
        self.assertEqual(len(raw["t"]["IT"]), C.SETTIMANE)          # solo le ultime 60 settimane
        r = C.riassunto(raw)
        self.assertEqual(r["al"], "2026-11-30")
        self.assertIn("EL", r["p"])                                  # Grecia: GR -> EL
        self.assertNotIn("GR", r["p"])
        self.assertNotIn("UK", r["p"])                               # Regno Unito fuori
        it = r["p"]["IT"]
        self.assertAlmostEqual(it["b"], (1510 + 2 * 69) / 1000, places=4)
        self.assertAlmostEqual(it["tb"], 0.5, places=3)              # senza tasse = meta' del prezzo
        self.assertAlmostEqual(it["b4"], ((1510 + 138) / (1510 + 130) - 1) * 100, places=2)
        self.assertIsNotNone(it["b52"])
        self.assertIn("ue", r)

    def test_pochi_dati(self):
        self.assertIsNone(C.riassunto(None))
        self.assertIsNone(C.riassunto({"t": {"IT": {"2026-11-30": {"b": 1.9, "g": 2.1}}}}))   # niente media UE

    def test_link_nella_pagina(self):
        h = '<a href="/document/download/abc_en?filename=Weekly_Oil_Bulletin_Prices_History_maticni_4web.xlsx">x</a>'
        self.assertTrue(C.link_storico(h).startswith("https://energy.ec.europa.eu/document/download/abc_en"))
        self.assertIsNone(C.link_storico("<html></html>"))

    def test_pagina_assente_usa_il_link_di_riserva(self):
        chiesti = []

        def get(u):
            chiesti.append(u)
            if u == C.PAGINA:
                raise OSError("giu")
            return _xlsx(10)
        self.assertTrue(C.scarica(get=get)["t"])
        self.assertEqual(chiesti[-1], C.STORICO)

    def test_cache_e_copia_precedente(self):
        import os
        import tempfile
        d = tempfile.mkdtemp()

        def get(u):
            raise OSError("rete giu")                               # le altre fonti non rispondono: restano vuote
        cache = costo_vita.aggiorna_cache(d, get=get, get_bce=lambda *a: {}, get_eu=lambda *a, **k: None,
                                          get_ue=lambda u: _xlsx(10) if u == C.STORICO else b"")
        self.assertTrue(cache["ue"]["t"])
        # il bollettino non risponde: resta la copia precedente
        cache2 = costo_vita.aggiorna_cache(d, adesso=datetime.now(timezone.utc) + timedelta(days=2), get=get,
                                           get_bce=lambda *a: {}, get_eu=lambda *a, **k: None,
                                           get_ue=lambda u: (_ for _ in ()).throw(OSError("429")))
        self.assertEqual(cache2["ue"], cache["ue"])
        self.assertTrue(os.path.exists(os.path.join(d, costo_vita.FILE)))

    def test_sorveglianza(self):
        adesso = datetime(2026, 12, 20, 12, tzinfo=timezone.utc)
        base = {"carb": "2026-12-15"}
        msg = lambda cv: [m for m in sorveglianza.problemi(adesso, stato={"cv": cv}) if "Europa" in m]
        self.assertEqual(msg(dict(base, ue="2026-12-14")), [])
        self.assertEqual(len(msg(dict(base, ue="2026-11-30"))), 1)   # 20 giorni: fermo
        self.assertEqual(len(msg(dict(base, ue=None))), 1)           # bollettino non letto
        self.assertEqual(msg(base), [])                              # stato vecchio senza la chiave: nessun allarme


if __name__ == "__main__":
    unittest.main()
