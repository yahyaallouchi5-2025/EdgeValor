"""v9.650 ASSAGGIO PER IL BASIC (Ya, 26/12/2026: "il Basic e' grazie a lui che avremo conversioni").
- Stagionalita': chi non ha Premium vede la scheda vera su Euro/Dollaro; gli altri strumenti sono spenti nel selettore.
- Volatilita': premium.py lascia in chiaro UNO strumento (EURUSD), il resto del blocco resta cifrato.
- Sotto la scheda aperta c'e' il lucchetto con quanti altri strumenti ci sono; senza assaggio torna il solo lucchetto."""
import os, unittest
from cot_radar import premium as P
QUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def leggi(p):
    with open(os.path.join(QUI, p), encoding="utf-8") as f:
        return f.read()
class Assaggio(unittest.TestCase):
    def test_un_solo_strumento_in_chiaro(self):
        self.assertEqual(P.ASSAGGIO, {"vol": ("EURUSD",)})
        d, toppe = P.separa({"vol": {"EURUSD": {"a": 1}, "GOLD": {"a": 2}, "BTC": {"a": 3}}, "stag": {"X": {"m": 1}}, "pairs": [1, 2]})
        self.assertEqual(d["vol"], {"EURUSD": {"a": 1}})                 # solo l'assaggio resta al Basic
        self.assertEqual(d["assaggio"], {"vol": 3})                      # quanti strumenti in tutto (per il lucchetto)
        self.assertEqual(d["stag"], {})                                  # gli altri blocchi restano chiusi
        self.assertEqual(d["pairs"], [])
        completo = dict((tuple(t[0]), t[1]) for t in toppe)
        self.assertEqual(sorted(completo[("vol",)]), ["BTC", "EURUSD", "GOLD"])   # il Premium riceve il blocco intero
    def test_senza_lo_strumento_resta_chiuso(self):
        d, _ = P.separa({"vol": {"GOLD": {"a": 2}}})
        self.assertEqual(d["vol"], {})                                   # niente assaggio: scheda col solo lucchetto
    def test_stagionalita_e_lucchetto(self):
        s, c, css = leggi("web/js/10b_stag_roma.js"), leggi("web/js/45_chiuse.js"), leggi("web/stile.css")
        self.assertIn('const ASSAGGIO="EURUSD.FOREX",BASIC=typeof EB_PREMIUM!="undefined"&&!EB_PREMIUM;', s)
        self.assertIn('${BASIC&&x.s!=ASSAGGIO?" disabled":""}', s)                       # gli altri strumenti non si scelgono
        self.assertIn("if(BASIC){R.sel=j.simboli.some(x=>x.s==ASSAGGIO)?ASSAGGIO:j.simboli[0].s;", s)
        self.assertNotIn("if(!EB_PREMIUM&&window.EB_CHIUSE){box.remove();return;}", s)
        self.assertIn("if(BASIC&&e.target.value!=ASSAGGIO){e.target.value=R.sel;", s)   # v9.651 il selettore non esce dall'assaggio   # la scheda non si chiude piu'
        self.assertIn("APERTE={stag:!!AS.stag,volat:Object.keys(D.vol||{}).length>0}", c)
        self.assertIn('s.innerHTML=`<h2>${t}</h2>${ebBlocco("",x,{velo:true,righe:7,cls:"plk-scheda"})}`;}', c)   # le altre restano chiuse
        self.assertIn("#stag.sgs-solo>:not(h2):not(p.sub):not(.sr):not(.plk-assaggio){display:none}", css)
if __name__ == "__main__":
    unittest.main()
