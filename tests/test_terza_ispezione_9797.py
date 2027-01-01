# -*- coding: utf-8 -*-
"""v9.797 Terza ispezione (1/1/2027): primo mese nelle statistiche, euro, lingue, PDF, CSV, operazioni del Simulatore."""
import os
import pathlib
import shutil
import subprocess
import unittest
from datetime import date, timedelta

R = pathlib.Path(__file__).resolve().parent.parent
leggi = lambda *p: (R.joinpath(*p)).read_text(encoding="utf-8")


def serie(da, a, f):
    """Una chiusura per giorno feriale tra due date."""
    d, fine, out = date.fromisoformat(da), date.fromisoformat(a), []
    while d <= fine:
        if d.weekday() < 5:
            out.append((d.isoformat(), f(d)))
        d += timedelta(days=1)
    return out


class PrimoMese(unittest.TestCase):
    """Punto 1: il primo mese si misura dal primo valore della curva."""

    def test_aggressivo_dal_vivo(self):
        from cot_radar.portafogli import statistiche
        curva = serie("2026-11-02", "2026-12-30", lambda d: 100 - 2.8 * min(1, (d.day - 2) / 28) if d.month == 11 else 97.2 + 1.1 * d.day / 30)
        s = statistiche(curva)
        self.assertEqual(s["peggior_mese"][0], "2026-11")
        self.assertAlmostEqual(s["peggior_mese"][1], -2.8, places=1)
        self.assertEqual(round(s["mesi_pos"]), 50)

    def test_una_sola_chiusura_non_e_un_mese(self):
        from cot_radar.portafogli import statistiche
        # la curva parte l'ultimo giorno di ottobre: ottobre e' il punto di partenza, non un mese a 0%
        s = statistiche(serie("2026-10-30", "2026-12-30", lambda d: 100 if d.month == 10 else 100 + d.day / 30 + (2 if d.month == 12 else 0)))
        self.assertEqual(round(s["mesi_pos"]), 100)
        self.assertNotEqual(s["peggior_mese"][0], "2026-10")


class Agente(unittest.TestCase):
    def test_casi(self):
        node = shutil.which("node")
        if not node:
            self.skipTest("node non installato")
        r = subprocess.run([node, os.path.join(R, "tests", "agente_terza_9797.js")], capture_output=True, text=True, timeout=240, env=dict(os.environ, TZ="Europe/Rome"))
        self.assertEqual(r.returncode, 0, (r.stdout + r.stderr)[-3000:])


class Pagina(unittest.TestCase):
    def test_trend_senza_segno(self):
        p = leggi("web", "js", "21_portafogli.js")
        self.assertNotIn("${pc(c.trend)} sopra la media", p)
        self.assertEqual(p.count("${su200(c.trend)}"), 4)

    def test_pdf_portafoglio_dice_il_mese_e_la_regola(self):
        pdf = leggi("web", "js", "21_portafogli.js").split("async function pdfPort()")[1][:4000]
        self.assertIn("Regola dei 200 giorni", pdf)
        self.assertIn("200-day rule", pdf)

    def test_pdf_azionario_con_l_anno(self):
        a = leggi("web", "js", "22_azioni.js")
        self.assertIn("r(DAG,i.vytd,y+51)", a)
        self.assertIn('"nel "+ANNOD', a)

    def test_operazioni_una_regola_sola(self):
        c = leggi("web", "js", "13c_candele.js")
        self.assertEqual(c.count("(x.eur||0)*CAPR/(x.cap||10000)"), 2)

    def test_traduzione_della_domanda(self):
        m = leggi("supabase", "functions", "agente-lettore", "modelli.ts")
        self.assertIn("TRADOMANDA", m)
        self.assertIn("keep every sign of distress", m)

    def test_prove_dei_prezzi_solo_con_accesso(self):
        # quarta ispezione, punto 1: ?prova= rispondeva a chiunque, con il prezzo, e consumava l'abbonamento dati
        f = leggi("supabase", "functions", "prezzi-ws", "index.ts")
        self.assertIn('if (q.get("prova") && !(await ammesso(', f)
        self.assertNotIn('esci({ esito: "ok", p })', f)
        self.assertLess(f.index('if (q.get("prova") && !(await ammesso('), f.index('if (q.get("prova") == "ore"'))


if __name__ == "__main__":
    unittest.main()
