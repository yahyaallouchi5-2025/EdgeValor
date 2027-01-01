"""v9.649 VERDETTO DAL VIVO (Ya, 26/12/2026: "da analista, cosa manca"): il dal vivo si comporta come il Simulato?
- Stessa misura sui due lati: curva settimanale del profilo; le L settimane dal vivo contro tutti i periodi di L
  settimane della storia simulata. Meno dell'1% dei periodi = fuori intervallo; meno del 5% = sotto la norma.
- Una riga sotto le date della card "Dal vivo", con la frequenza scritta "50 su 1.079" e il fumetto (i)."""
import os, unittest
QUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def leggi(p):
    with open(os.path.join(QUI, p), encoding="utf-8") as f:
        return f.read()
def verdetto(c, k0):
    """Stessa regola di npVerdetto nel terminale. c = valori settimanali, k0 = ultima chiusura prima del dal vivo."""
    L = len(c) - 1 - k0
    if k0 < 0 or L < 4 or k0 - L < 100:
        return None
    def mdd(a, b):
        m, d = c[a], 0.0
        for k in range(a, b + 1):
            m = max(m, c[k]); d = min(d, c[k] / m - 1)
        return d
    rl, dl = c[-1] / c[k0] - 1, mdd(k0, len(c) - 1)
    n = nd = nr = 0
    for k in range(L, k0 + 1):
        n += 1
        nd += mdd(k - L, k) <= dl + 1e-12
        nr += c[k] / c[k - L] - 1 <= rl + 1e-12
    q = min(nd, nr) / n
    return {"L": L, "n": n, "nd": nd, "nr": nr, "st": "fuori" if q < .01 else "bassa" if q < .05 else "norma"}
class Verdetto(unittest.TestCase):
    def test_regola(self):
        base = [100 * 1.001 ** k * (1 + 0.01 * ((k * 7) % 5 - 2)) for k in range(400)]   # storia regolare, oscillazioni piccole
        calmo = base + [base[-1] * 1.002 ** j for j in range(1, 9)]
        self.assertEqual(verdetto(calmo, 399)["L"], 8)
        self.assertEqual(verdetto(calmo, 399)["n"], 392)
        crollo = base + [base[-1] * (1 - 0.05 * j) for j in range(1, 9)]                 # -40% in 8 settimane: mai visto
        v = verdetto(crollo, 399)
        self.assertEqual((v["st"], v["nd"]), ("fuori", 0))
        self.assertIsNone(verdetto(base + [base[-1]] * 3, 399))                          # meno di 4 settimane: niente riga
        self.assertIsNone(verdetto(base[:60] + [base[59]] * 8, 59))                      # storia troppo corta
    def test_codice_e_testi(self):
        s, css = leggi("web/js/21_portafogli.js"), leggi("web/stile.css")
        self.assertIn('const q=Math.min(nd,nr)/n,st=q<.01?"fuori":q<.05?"bassa":q<.1?"limite":"norma";', s)
        self.assertIn("if(k0<0||L<4||k0-L<100)return null;", s)
        self.assertIn("${npVerdettoHTML(p,S.d[0])}</div>`;}", s)
        self.assertIn('bassa:["Sotto la norma","mid"],fuori:["Fuori intervallo","down"]', s)
        self.assertIn("su ${m(V.n)}</b> periodi di ${V.L} settimane", s)                 # frequenza col numero prima
        self.assertIn('console.log("[portafogli] verdetto dal vivo"', s)                 # traccia per la manutenzione
        self.assertNotIn("consiglio", s[s.index("function npVerdettoHTML"):s.index("// --- 3) dal vivo e simulato")])
        self.assertIn("@media(min-width:761px){.np-vivo .np-g{height:138px}.np-vivo .np-ddg{height:40px}}", css)
if __name__ == "__main__":
    unittest.main()
