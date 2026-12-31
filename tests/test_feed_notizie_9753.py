# -*- coding: utf-8 -*-
"""v9.753 IL FEED DELLE NOTIZIE dell'agente (cot_radar/feed.py): raccolta, scarto dei comunicati di servizio, turni di lettura.
Ya, 31/12/2026: "devono essere curiosi e interessanti", "la chiamata alle news deve essere strategica per non stressare i loro portali", "basta uno off se non ti do lo screen"."""
import os
import sys
import tempfile
import unittest
from datetime import datetime, timedelta, timezone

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
        for k in ("yahoo", "investing"):
            self.assertFalse(F.FONTI[k][6], k)
        lette = []
        F.aggiorna(tempfile.mkdtemp(), ORA, lambda u, s=None: (lette.append(u), ("", None))[1], prima={})
        self.assertFalse([u for u in lette if "yahoo" in u or "investing" in u])

    def test_turni_di_lettura(self):
        fa = lambda h: (ORA - timedelta(hours=h)).isoformat()          # noqa: E731
        self.assertTrue(F.tocca("fed", ORA, None))
        self.assertTrue(F.tocca("eia", ORA, fa(1)))                    # nella sua fascia: ogni ora
        self.assertFalse(F.tocca("istat", ORA, fa(2)))                 # fuori fascia: ogni 6 ore
        self.assertTrue(F.tocca("istat", ORA, fa(6)))
        dom = datetime(2027, 1, 3, 14, 23, tzinfo=timezone.utc)
        self.assertFalse(F.tocca("fed", dom, (dom - timedelta(hours=2)).isoformat()))      # la domenica no
        # in un giorno feriale nessun portale riceve piu' di 12 richieste
        letto, n, o0 = {}, {}, datetime(2027, 1, 4, 0, 23, tzinfo=timezone.utc)
        for i in range(24):
            o = o0 + timedelta(hours=i)
            for k in F.FONTI:
                if F.tocca(k, o, letto.get(k)):
                    letto[k], n[k] = o.isoformat(), n.get(k, 0) + 1
        self.assertLessEqual(max(n.values()), 12, n)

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


if __name__ == "__main__":
    unittest.main()
