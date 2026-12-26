"""v9.644 ANALISI UI (Ya, 26/12/2026: contrasti, valori negativi/positivi, allineamenti): correzioni misurate.
- Magnifiche 7, barra "Le altre": testo bianco su verde/rosso con contrasto sopra 4,5;
- Portafogli: drawdown del mese e del simulato in rosso come gli altri numeri negativi;
- Stagionalita': "Anno peggiore" colorato secondo il segno."""
import os, unittest
QUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def leggi(p):
    with open(os.path.join(QUI, p), encoding="utf-8") as f:
        return f.read()
def lum(h):
    f = lambda v: v / 12.92 if v <= .03928 else ((v + .055) / 1.055) ** 2.4
    r, g, b = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return .2126 * f(r) + .7152 * f(g) + .0722 * f(b)
class Colori(unittest.TestCase):
    def test_contrasto_barra_magnifiche(self):
        import re
        css = leggi("web/stile.css")
        m = re.search(r"\.m7dv div\.alt\.up\{background:(#[0-9a-f]{6});color:#fff\}\.m7dv div\.alt\.down\{background:(#[0-9a-f]{6});color:#fff\}", css)
        self.assertTrue(m)
        for c in m.groups():
            self.assertGreaterEqual(1.05 / (lum(c) + .05), 4.5, c)             # bianco sopra: soglia di leggibilita'
    def test_drawdown_colorati(self):
        s = leggi("web/js/21_portafogli.js")
        self.assertIn('c.attesa||c.dd==null?"":npCl(c.dd)', s)
        self.assertIn('<b class="np-ddm ${npCl(dd)}">', s)
        self.assertIn('dm.className="np-ddm "+npCl(vd);', s)                   # resta colorato quando cambia il periodo
        self.assertIn(".np-col b.down,.np-num b.np-ddm.down{color:var(--s)}", leggi("web/stile.css"))
    def test_anno_peggiore(self):
        self.assertIn('<dd class="${cl(f.peggiore)}">${segno(f.peggiore)}</dd>', leggi("web/js/10c_stag_smart.js"))
class SpaziCard(unittest.TestCase):
    """v9.645 scala unica degli spazi interni delle card grandi: 20px 24px su computer, 18px 16px su telefono."""
    def test_scala(self):
        css = leggi("web/stile.css")
        self.assertIn("#volat .card,#azioni .card.m7,#stag .sgs .card{padding:20px 24px}", css)
        self.assertIn("@media(max-width:640px){#volat .card,#azioni .card.m7,#stag .sgs .card{padding:18px 16px}}", css)
if __name__ == "__main__":
    unittest.main()
