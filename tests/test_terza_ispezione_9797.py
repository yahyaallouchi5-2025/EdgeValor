# -*- coding: utf-8 -*-
"""v9.797 Terza ispezione (1/1/2027): primo mese nelle statistiche, euro, lingue, PDF, CSV, operazioni del Simulatore."""
import os
import pathlib
import shutil
import subprocess
import unittest
from datetime import date, datetime, timedelta, timezone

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


class QuartaIspezione(unittest.TestCase):
    ORA = datetime(2027, 1, 1, 18, 0, tzinfo=timezone.utc)

    def test_calendario_completato_dalle_date_ufficiali(self):
        from cot_radar import agenda as A, calendario_unico as U
        usa = [A._evento(c, g, g + "T13:30Z") for c, g in (("us-nfp", "2027-01-08"), ("us-cpi", "2027-01-13"), ("us-ppi", "2027-01-14"), ("us-claims", "2027-01-07"))]
        solo = [{"utc": "2027-01-14T13:30Z", "valuta": "USD", "codice": "us-ppi", "nome": "PPI USA", "stima": 0.2}]
        m = U.completa_macro(solo, self.ORA, A.gratuito(self.ORA.date(), lambda o: usa))
        codici = [x["codice"] for x in m]
        self.assertEqual(codici.count("us-ppi"), 1)                                   # la riga con la stima resta
        self.assertEqual([x for x in m if x["codice"] == "us-ppi"][0]["stima"], 0.2)
        for c in ("us-nfp", "us-cpi", "fomc"):
            self.assertIn(c, codici)
        self.assertNotIn("us-claims", codici)                                         # settimanale: rumore
        self.assertEqual(m, sorted(m, key=lambda x: x["utc"]))
        self.assertIsNone(U.pochi(m, self.ORA))
        self.assertIn("solo 1", U.pochi(solo, self.ORA))

    def test_il_precedente_e_una_variazione(self):
        from cot_radar import calendario_eco as E
        righe = [["2026-12-11T13:30Z", "US", "inf", "PPI", "nov 2026", 0.2, 0.3, 0.1, "%"], ["2027-01-14T13:30Z", "US", "inf", "PPI", "dic 2026", None, None, 160.254, ""]]
        self.assertEqual(E._percento(160.254, "US", "PPI", "2027-01-14T13:30Z", righe), 0.3)
        self.assertIsNone(E._percento(160.254, "US", "PPI", "2026-12-01T13:30Z", righe))
        self.assertEqual(E._percento(2.9, "US", "CPI", "2027-01-14T13:30Z", righe), 2.9)
        self.assertEqual(E._percento(160, "US", "NFP", "2027-01-14T13:30Z", righe), 160)

    def test_quadro_petrolio_sul_barile(self):
        from cot_radar import agente_quadro as Q
        etf = [["2026-01-%02d" % i, 10, 11, 9, 10 + i / 10] for i in range(1, 29)]
        spot = {"2026-01-%02d" % i: 60 + i for i in range(1, 26)}
        spot.update({"2025-%02d-%02d" % (m, g): 60 for m in range(1, 13) for g in range(1, 28)})
        o = Q.barile("USO.US", etf, spot)
        self.assertEqual(round(o[24][4], 6), 85)
        self.assertAlmostEqual(o[27][4] / o[24][4], etf[27][4] / etf[24][4])         # dopo l'ultimo dato ufficiale: le variazioni dell'ETF
        self.assertIs(Q.barile("UNG.US", etf, spot), etf)
        self.assertIs(Q.barile("USO.US", etf, {}), etf)

    def test_una_sola_inflazione_per_paese(self):
        from cot_radar import paesi as P
        p = {"paesi": [{"iso": "ITA", "im": {"v": 5.5, "p": "2026-10", "v3": 2.9}}, {"iso": "USA", "im": {"v": 3.7, "p": "2026-11", "v3": 3.4}}, {"iso": "FRA", "im": {"v": 3.4, "p": "2026-12", "v3": 2}}]}
        cv = {"paesi": {"IT": {"k": {"TOTAL": {"al": "2026-11", "v": 5.6, "spark": [2.9, 4.2, 5.6, 5.6]}}}, "FR": {"k": {"TOTAL": {"al": "2026-11", "v": 3.1, "spark": []}}}}}
        r = {x["iso"]: x["im"] for x in P.armonizza(p, cv)["paesi"]}
        self.assertEqual((r["ITA"]["v"], r["ITA"]["p"], r["ITA"]["v3"]), (5.6, "2026-11", 2.9))
        self.assertEqual(r["USA"]["v"], 3.7)
        self.assertEqual(r["FRA"]["p"], "2026-12")                                    # il dato piu' recente non si sostituisce con uno vecchio
        self.assertIsNone(P.armonizza(None, cv))

    def test_percentuale_annuale_che_non_torna(self):
        from cot_radar import feed as F
        serie = {"DCOILBRENTEU": {"2025-12-31": 61.35, "2026-12-29": 88.09}, "SP500": {"2025-12-31": 6845, "2026-12-31": 7266}}
        g = lambda n: serie.get(n, {})
        self.assertIn("DCOILBRENTEU 2026", F.non_torna("Brent finishes 2026 up 7% as inventories stay low", "2026-12-31T20:00Z", g))
        self.assertTrue(F.non_torna("S&P 500 ends the year down 4%", "2027-01-01T01:00Z", g))
        for t in ("Brent ends 2026 with a 45% gain", "S&P 500 closes the year up 6.1%", "S&P 500 falls 0.9% on the last session of the year", "Brent rises 3% today",
                  "Brent and WTI gain 7% in 2026", "Gold ends 2026 down 17%", "US inflation at 3.7% in 2026"):
            self.assertEqual(F.non_torna(t, "2026-12-31T20:00Z", g), "", t)
        self.assertEqual(F.non_torna("Brent finishes 2026 up 7%", "2026-12-31T20:00Z", lambda n: {}), "")     # senza riferimento non si scarta

    def test_pagina(self):
        a, s, c = leggi("web", "js", "22_azioni.js"), leggi("web", "js", "10c_stag_smart.js"), leggi("web", "stile.css")
        self.assertIn("const gd=l&&l.g!=null?l.gg||og:i.data", a)
        self.assertIn("passo<.15?2:passo<1.5?1:0", s)
        self.assertIn("@media (min-width:1320px){#stag .vfcomandi .vfriga{flex-wrap:nowrap}", c)


if __name__ == "__main__":
    unittest.main()
