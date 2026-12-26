"""v9.641 ORE DENTRO LA FINESTRA SCELTA (Stagionalita', linguetta Ore) e matchMedia sempre utilizzabile.
Il server salva per ogni settimana ISO e ogni ora di Roma [somma dei rendimenti %, casi, casi in rialzo]; la scheda somma
le settimane toccate dalla finestra. Senza file restano le ore di tutto lo storico."""
import os, unittest
from datetime import datetime, timezone
from cot_radar import stagionalita_orari as S
QUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def ts(a, m, g, h):
    return int(datetime(a, m, g, h, tzinfo=timezone.utc).timestamp())
class OrePerSettimana(unittest.TestCase):
    def test_somme_e_conteggi(self):
        ore = {ts(2026, 1, 5, 9): [100, 101, 99, 101, 60],      # lun 5 gen 2026 = settimana 2; 9 UTC = 10 di Roma: +1%
               ts(2025, 1, 6, 9): [100, 100, 98, 99, 60],       # lun 6 gen 2025 = settimana 2, stessa ora: -1%
               ts(2026, 1, 5, 10): [100, 100, 100, 100, 60],    # candela ferma: non conta
               ts(2026, 1, 5, 11): [100, 102, 100, 102, 10],    # meno di 30 minuti: non conta
               ts(2026, 7, 6, 8): [100, 100.5, 100, 100.5, 60]} # lun 6 lug = settimana 28; 8 UTC = 10 di Roma (ora legale)
        j = S.ore_per_settimana(ore)
        self.assertEqual(j["v"], S.ORE_SETT_V)
        self.assertEqual(sorted(j["w"]), ["2", "28"])
        self.assertEqual(len(j["w"]["2"]), 24)
        self.assertEqual(j["w"]["2"][10], [0.0, 2, 1])            # +1% e -1%: somma 0, due casi, uno in rialzo
        self.assertEqual(j["w"]["2"][11], [0.0, 0, 0])
        self.assertEqual(j["w"]["2"][12], [0.0, 0, 0])
        self.assertEqual(j["w"]["28"][10], [0.5, 1, 1])
    def test_scheda(self):
        s = open(os.path.join(QUI, "web/js/10c_stag_smart.js"), encoding="utf-8").read()
        self.assertIn('fetch(EB_RAW+"orari/pubblico/oresett/"+encodeURIComponent(sym)+".json")', s)
        self.assertIn("const V=oreFin?Vf:oreV(X)", s)                    # senza file: tutto lo storico, come prima
        self.assertIn('tab=="ore"&&!oreFin?T("tutto lo storico")', s)
        self.assertIn("n>=30?", s)                                      # ore con pochi casi non si mostrano
        self.assertLess(s.index("/*CALCOLO-FINE*/"), s.index("const ORS={};"))   # fuori dal blocco copiato nella pagina pubblica
    def test_match_media_protetto(self):
        s = open(os.path.join(QUI, "web/js/01_base.js"), encoding="utf-8").read()
        self.assertIn("window.matchMedia=function(q){let m=null;try{m=vera?vera(q):null;}catch(e){}", s)
        self.assertIn("return m||{matches:false,media:q,addEventListener(){}", s)
if __name__ == "__main__":
    unittest.main()
