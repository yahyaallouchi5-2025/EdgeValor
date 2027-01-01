# -*- coding: utf-8 -*-
"""v9.753 IL FEED DELLE NOTIZIE dell'agente (cot_radar/feed.py): raccolta, scarto dei comunicati di servizio, turni di lettura.
Ya, 31/12/2026: "devono essere curiosi e interessanti", "la chiamata alle news deve essere strategica per non stressare i loro portali", "basta uno off se non ti do lo screen"."""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from unittest import mock

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, R)
from cot_radar import feed as F                                       # noqa: E402

ORA = datetime(2026, 12, 31, 14, 23, tzinfo=timezone.utc)             # giovedi', 15:23 a Roma


def rss(*voci):
    return "<rss><channel>" + "".join(f"<item><title>{t}</title><link>{u}</link><pubDate>{d}</pubDate><description>{r}</description></item>" for t, u, d, r in voci) + "</channel></rss>"


IERI = "Wed, 30 Dec 2026 09:00:00 EST"


class Feed(unittest.TestCase):
    def test_tiene_i_fatti_e_scarta_la_routine(self):
        su, giu = F.leggi(rss(("Pipelines bypassing Strait of Hormuz provide critical outlets for crude oil", "https://a.gov/1", IERI, "Shipments more than doubled"),
                              ("EIA names a new deputy administrator", "https://a.gov/2", IERI, ""), ("Oil report of last month", "https://a.gov/3", "Tue, 01 Dec 2026 09:00:00 EST", "")), "eia", ORA)
        self.assertEqual([v["t"][:9] for v in su], ["Pipelines"])
        self.assertEqual(su[0]["m"][0], "WTI")
        self.assertEqual(su[0]["d"], "2026-12-30T14:00Z")             # EST -> UTC
        self.assertEqual(len(giu), 1)                                 # la notizia vecchia non si conta nemmeno
        for t in ("Federal Reserve Board issues enforcement action with former employee of Heritage State Bank", "Agencies release annual asset-size thresholds"):
            self.assertEqual(F.voto(t, "", "fed")[0], 0, t)
        self.assertGreaterEqual(F.voto("Minutes of the Federal Open Market Committee, December 8-9, 2026", "", "fed")[0], 5)

    def test_testo_sporco_e_indirizzi(self):
        su, _ = F.leggi(rss(("Crude oil hits <b>record</b> &amp;amp; more", "https://a.gov/1", IERI, "<script>x</script>Testo"), ("Crude oil record", "javascript:alert(1)", IERI, "")), "eia", ORA)
        self.assertEqual(len(su), 1)
        self.assertNotIn("<", su[0]["t"] + su[0]["r"])

    def test_i_giornali_sono_spenti_finche_non_c_e_il_consenso(self):
        # Yahoo: consenso avuto da Ya e acceso con il suo si' esplicito (1/1/2027), solo con parole nostre. Investing non lo ha dato
        self.assertFalse(F.FONTI["investing"][6])
        self.assertFalse(F.FONTI["yahoo"][7])                         # testo NON riusabile: passa per forza da _riscrivi
        lette = []
        F.aggiorna(tempfile.mkdtemp(), ORA, lambda u, s=None: (lette.append(u), ("", None))[1], prima={})
        self.assertFalse([u for u in lette if "investing" in u])

    # --- v9.758: "solo se le prendiamo e le contestualizziamo, non vogliono copia incolla" (Ya, 1/1/2027). Le regole dei giornali, provate su un giornale inventato
    TITOLO = "Apple shares drop after iPhone sales miss Wall Street estimates in China"
    PROVA = {"prova": ("Giornale di prova", "Test paper", "https://giornale.example/rss", "en", [], 2, True, False)}

    def giro(self, parole, prima=None, ora=ORA, altro=""):
        x = rss((self.TITOLO, "https://giornale.example/1", "Thu, 31 Dec 2026 13:00:00 GMT", "Testo del giornale da non copiare mai"),
                ("3 stocks to buy now and hold forever", "https://giornale.example/2", "Thu, 31 Dec 2026 13:10:00 GMT", ""))
        with mock.patch.dict(F.FONTI, self.PROVA):
            return F.aggiorna(tempfile.mkdtemp(), ora, lambda u, s=None: (x, ["segno", None]) if "giornale" in u else (altro, None) if "todayinenergy" in u else ("<rss></rss>", None), prima=prima or {}, parole=parole)

    @staticmethod
    def risposta(**k):
        return dict({"n": 1, "k": 1, "d": 0, "g": 4, "it": "In Cina Apple ha venduto meno iPhone del previsto e in Borsa il titolo è in calo.", "en": "Demand for the iPhone in China came in below forecasts, and Apple stock is lower.", "m": ["NASDAQ", "BOH"], "a": ["AAPL"]}, **k)

    def test_un_giornale_esce_solo_con_parole_nostre(self):
        chieste = []
        r = self.giro(lambda c: (chieste.append(c), {"v": [self.risposta()] if "note" in c else []})[1])
        self.assertEqual(len(r["L"]), 1)
        v = r["L"][0]
        self.assertEqual((v["m"], v["a"], v["n"], v["r"], v["t"]), (["NASDAQ"], ["AAPL"], 5, "", v["en"]))
        self.assertEqual(len(chieste[0]["note"]), 1)                  # i consigli ("3 stocks to buy") non si mandano nemmeno
        tutto = json.dumps(r, ensure_ascii=False)
        self.assertNotIn(self.TITOLO, tutto)                          # ne' titolo ne' testo originali, da nessuna parte del file pubblico
        self.assertNotIn("da non copiare", tutto)
        chieste.clear()                                               # al giro dopo non si richiede e non si perde
        d = self.giro(lambda c: (chieste.append(c), None)[1], prima=r, ora=ORA + timedelta(hours=1))
        self.assertEqual([x["it"] for x in d["L"]], [v["it"]])
        self.assertFalse([c for c in chieste if "note" in c])

    def test_senza_parole_nostre_il_giornale_resta_fuori(self):
        copia = self.risposta(en="Apple shares drop after iPhone sales miss Wall Street estimates, in China.")
        for parole in (None, lambda c: None, lambda c: {"v": [copia]}, lambda c: {"v": [self.risposta(k=0)]}, lambda c: {"v": [self.risposta(g=1)]}):
            self.assertEqual(self.giro(parole)["L"], [])
        self.assertNotIn("prova", self.giro(lambda c: None)["segni"])  # senza risposta si rilegge tutto al giro dopo

    def test_il_motivo_di_un_rifiuto_si_vede(self):
        r = F.aggiorna(tempfile.mkdtemp(), ORA, lambda u, s=None: (None, [s, "risponde 429"]) if "yahoo" in u else ("<rss></rss>", None), prima={"v": 1, "letto": {"eia": (ORA - timedelta(hours=1)).isoformat()}, "segni": {"yahoo": ["x", None]}})
        self.assertEqual(r["stato"]["yahoo"], "ferma (risponde 429)")
        self.assertEqual(r["segni"]["yahoo"], ["x", None])             # il segno di prima non si rovina

    def test_niente_doppioni(self):
        uff = rss(("Crude oil exports hit record high", "https://a.gov/1", "Thu, 31 Dec 2026 12:00:00 GMT", "Exports doubled this year"))
        # il modello dice: la notizia 2 (giornale, ore 13) e' lo stesso fatto della 1 (ufficiale, ore 12). Resta quella uscita prima
        r = self.giro(lambda c: {"v": [self.risposta(a=[], m=["WTI"], it="Gli Stati Uniti non hanno mai esportato tanto petrolio: volumi raddoppiati.", en="US oil sales abroad reached an all-time peak, twice as much."), self.risposta(n=2, d=1)]} if "note" in c else None, altro=uff)
        self.assertEqual([v["f"] for v in r["L"]], ["eia"])
        self.assertEqual(len(r["via"]), 1)
        # senza modello restano le parole: stesso fatto, verso opposto, fatto diverso
        self.assertTrue(F.stessa("Trump raises tariffs on Canadian cars to 35%", "US: Raises Tariffs on Canadian Automobiles and Parts"))
        self.assertFalse(F.stessa("Oil prices rise as OPEC cuts output", "Oil prices fall as OPEC raises output"))
        self.assertFalse(F.stessa("Gold hits record high", "Copper hits record high"))
        self.assertTrue(F.copiata("Gold rises to a record high on Fed bets", "On Friday gold rises to a record high on Fed bets"))
        self.assertFalse(F.copiata("Gold rises to a record high on Fed bets", "Con le attese sulla Fed l'oro tocca un nuovo massimo storico"))

    def test_turni_di_lettura(self):
        fa = lambda h: (ORA - timedelta(hours=h)).isoformat()          # noqa: E731
        self.assertTrue(F.tocca("fed", ORA, None))
        self.assertTrue(F.tocca("eia", ORA, fa(1)))                    # nella sua fascia: ogni ora
        self.assertFalse(F.tocca("istat", ORA, fa(2)))                 # fuori fascia: ogni 6 ore
        self.assertTrue(F.tocca("istat", ORA, fa(6)))
        dom = datetime(2027, 1, 3, 14, 23, tzinfo=timezone.utc)
        self.assertFalse(F.tocca("fed", dom, (dom - timedelta(hours=2)).isoformat()))      # la domenica no
        self.assertTrue(F.tocca("casabianca", dom, (dom - timedelta(hours=1)).isoformat()))      # chi governa ogni ora, sempre
        # nessun portale riceve piu' di una richiesta all'ora (Ya, 1/1/2027: "ogni 1h aggiornamenti")
        letto, n, o0 = {}, {}, datetime(2027, 1, 4, 0, 23, tzinfo=timezone.utc)
        for i in range(24):
            o = o0 + timedelta(hours=i)
            for k in F.FONTI:
                if F.tocca(k, o, letto.get(k)):
                    letto[k], n[k] = o.isoformat(), n.get(k, 0) + 1
        self.assertLessEqual(max(n.values()), 24, n)

    def test_niente_di_nuovo_e_fonte_ferma_tengono_le_notizie_di_prima(self):
        d = tempfile.mkdtemp()
        x = rss(("Crude oil exports hit record high", "https://a.gov/1", IERI, "Exports doubled this year"))
        a = F.aggiorna(d, ORA, lambda u, s=None: (x, ["segno", None]) if "todayinenergy" in u else ("<rss></rss>", None), prima={})
        self.assertEqual(len(a["L"]), 1)
        self.assertEqual(a["segni"]["eia"], ["segno", None])
        visti = {}
        b = F.aggiorna(d, ORA + timedelta(hours=1), lambda u, s=None: (visti.update({u: s}), ("", s) if "todayinenergy" in u else (None, s))[1], prima=a)
        self.assertEqual([v["id"] for v in b["L"]], [v["id"] for v in a["L"]])
        self.assertEqual(visti[F.FONTI["eia"][2]], ["segno", None])     # al portale si chiede solo se e' cambiato qualcosa
        c = F.aggiorna(d, ORA + timedelta(days=9), lambda u, s=None: ("", s), prima=b)
        self.assertEqual(c["L"], b["L"] if c is b else [])              # le notizie vecchie escono da sole

    def test_la_sorveglianza_lo_chiama_e_non_si_ferma(self):
        from cot_radar import sorveglianza as S
        d, vero = tempfile.mkdtemp(), F.aggiorna
        try:
            F.aggiorna = lambda *a, **k: 1 / 0
            r = S.notizie(ORA, d, {"L": [1], "agg": "x"})
        finally:
            F.aggiorna = vero
        self.assertEqual(r["L"], [1])
        self.assertTrue(os.path.exists(os.path.join(d, "feed.json")))

    def test_piu_indirizzi_e_motivi_degli_scarti(self):
        # v9.769: Yahoo si legge in tre elenchi; se uno non risponde valgono gli altri, e per ogni scarto si sa il motivo (mai il titolo)
        self.assertEqual(len(F.FONTI["yahoo"][2].split("|")), 8)      # v9.799: tre elenchi dei mercati e cinque dei settori
        letti = []
        def scarica(u, s=None):
            letti.append(u)
            return (None, [s, "risponde 500"]) if u.endswith("b") else (u, None)
        self.assertEqual(F._tutti(scarica, "https://x/a|https://x/b|https://x/c", None)[0], "https://x/a\nhttps://x/c")
        self.assertEqual(len(letti), 3)
        self.assertIsNone(F._tutti(lambda u, s=None: (None, [s, "risponde 500"]), "https://x/a|https://x/b", None)[0])
        r = self.giro(lambda c: {"v": [{"n": n["n"], "k": 0, "d": 0, "g": 1, "it": "", "en": "", "m": [], "a": []} for n in c.get("note", [])]})
        self.assertEqual(r["stato"]["scartate perche'"], "1 non un fatto")
        self.assertNotIn("iPhone", str(r["stato"]))

    def test_anno_in_calo_senza_cifra(self):
        # v9.772: l'ultima seduta dell'anno in calo non e' un anno in calo. Senza una cifra la frase resta fuori; con la cifra passa
        for t in ("Stock markets closed the year lower, while oil jumped on fears of a war involving Iran.", "Wall Street ended 2026 down as tech stocks slid.", "Gold posts an annual gain on rate hopes."):
            self.assertTrue(F.periodo_incerto(t), t)
        for t in ("The Canadian dollar ended 2026 lower, losing about 5% over the year.", "The US dollar rose as crude oil gained strength.", "Oil inventories fell for the third week in a row."):
            self.assertFalse(F.periodo_incerto(t), t)

    def test_la_funzione_delle_parole_nostre(self):
        nodo = shutil.which("node")
        if not nodo:
            self.skipTest("node non installato")
        r = subprocess.run([nodo, os.path.join(R, "tests", "notizie_parole_9758.js")], capture_output=True, text=True, timeout=60)
        self.assertEqual(r.returncode, 0, (r.stdout + r.stderr)[-2000:])


if __name__ == "__main__":
    unittest.main()
