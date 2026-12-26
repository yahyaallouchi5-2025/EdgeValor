"""v9.648 DRAWDOWN DAL VIVO (Ya, 26/12/2026: spazio vuoto sotto il grafico "Dal vivo", accanto al Simulato).
- Sotto il grafico dal vivo una striscia col drawdown del portafoglio (area rossa) e dell'S&P 500 (tratteggio),
  con il massimo del periodo scritto una volta sola in testata.
- Il mirino attraversa grafico e striscia e il riquadro aggiunge il drawdown del giorno.
- Su computer le card "Dal vivo" e "Simulato" finiscono alla stessa altezza (grafico 186px + striscia 50px)."""
import os, unittest
QUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def leggi(p):
    with open(os.path.join(QUI, p), encoding="utf-8") as f:
        return f.read()
def dd(a):
    """Stessa regola di npDD nel terminale: distanza in % dal massimo progressivo (mai sotto il valore di partenza)."""
    m, out = 1.0, []
    for r in a:
        v = 1 + r / 100
        m = max(m, v)
        out.append((v / m - 1) * 100)
    return out
class VivoDrawdown(unittest.TestCase):
    def test_regola_del_drawdown(self):
        s = leggi("web/js/21_portafogli.js")
        self.assertIn("const npDD=a=>{let m=1;return a.map(r=>{const v=1+r/100;if(v>m)m=v;return (v/m-1)*100;});};", s)
        d = dd([0, 2, -3, 1, 5, 4])
        self.assertEqual(d[0], 0)
        self.assertEqual(d[1], 0)                                   # nuovo massimo: nessun drawdown
        self.assertAlmostEqual(d[2], (0.97 / 1.02 - 1) * 100)       # dal massimo +2% a -3%
        self.assertEqual(d[4], 0)
        self.assertAlmostEqual(d[5], (1.04 / 1.05 - 1) * 100)
        self.assertAlmostEqual(dd([-2, -1])[0], -2)                 # partenza in perdita: si misura dal valore iniziale
        self.assertTrue(all(x <= 0 for x in d))
    def test_striscia_nella_card(self):
        s = leggi("web/js/21_portafogli.js")
        self.assertIn("function npVivoDD(S){if(S.p.length<5)return \"\";", s)          # registro troppo corto: niente striscia
        self.assertIn("${npVivoDD(S)}<div class=\"np-x\">", s)                         # tra il grafico e le date
        self.assertEqual(s.count(">Drawdown</span><span class=\"np-ddn\">"), 1)        # etichetta una volta sola
    def test_mirino_segue_la_striscia(self):
        s = leggi("web/js/21_portafogli.js")
        self.assertIn('cd=el.querySelector(".np-ddg i")', s)
        self.assertIn('if(cd){cd.hidden=false;cd.style.left=x+"%";}', s)
        self.assertIn("if(cd)cd.hidden=true;", s)
        self.assertIn('gd.addEventListener("pointermove",mv)', s)
        self.assertIn('closest(".np-g,.np-ddg")', s)                                   # toccare la striscia non chiude il mirino
        self.assertIn("Drawdown S&amp;P 500<em>", s)
    def test_stile(self):
        css = leggi("web/stile.css")
        self.assertIn(".np-ddg{position:relative;height:50px;", css)
        self.assertIn("@media(min-width:761px){.np-vivo .np-g{height:186px}}", css)
        self.assertIn(".np-ddg path.p{stroke:var(--s);stroke-width:2}", css)
if __name__ == "__main__":
    unittest.main()
