# v9.533 Box di Darvas (web/js/13d_indicatori.js): box, acquisto sulla rottura, stop sul fondo e stop che sale.
# Si esegue il JS vero con node su candele costruite a mano; senza node il test si salta.
import json, os, shutil, subprocess, unittest

RADICE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JS = os.path.join(RADICE, "web", "js", "13d_indicatori.js")
C13 = os.path.join(RADICE, "web", "js", "13c_candele.js")


def candele():
    """300 sedute di salita lenta (cosi' il box e' ai massimi a 52 settimane), poi un box stretto di 20 sedute
    tra 99 e 104, la rottura sopra 104, un secondo box piu' alto e infine il crollo sotto lo stop."""
    o, h, l, c = [], [], [], []
    def metti(op, hi, lo, cl):
        o.append(op); h.append(hi); l.append(lo); c.append(cl)
    for i in range(300):
        p = 50 + i * 0.17
        metti(p, p + 0.3, p - 0.3, p + 0.1)
    metti(101, 104, 100, 103)                     # massimo del box: 104
    for i in range(20):
        metti(102, 103 if i % 2 else 102.5, 99.5 if i == 3 else 100.5, 101.5)   # fondo del box: 99,5
    metti(104.5, 106, 104.2, 105.5)              # rottura sopra 104: acquisto a 104,5 (apertura sopra l'alto)
    for i in range(6):
        metti(106 + i, 108 + i, 105.5 + i, 107.5 + i)
    metti(113, 116, 112.5, 115)                   # nuovo massimo 116
    for i in range(20):
        metti(114, 115, 111 if i == 1 else 112, 113.5)   # secondo box: fondo 111
    metti(115.5, 118, 115.2, 117)                 # rottura del secondo box
    for i in range(5):
        metti(117, 118.5, 116, 117.5)
    metti(110, 110.5, 95, 96)                     # crollo: esce allo stop
    t = [1_600_000_000_000 + i * 86_400_000 for i in range(len(c))]
    return {"t": t, "o": o, "h": h, "l": l, "c": c, "v": None}


@unittest.skipUnless(shutil.which("node"), "node non disponibile")
class TestDarvas(unittest.TestCase):
    def calcola(self, K, v):
        prog = ("const E=require(%s);const R=E.calcola('darvas',%s,%s);"
                "console.log(JSON.stringify({box:R.box,op:R.op,stop:R.stop.filter(x=>x!=null).length}));") % (
            json.dumps(JS), json.dumps(K), json.dumps(v))
        out = subprocess.run(["node", "-e", prog], capture_output=True, text=True, timeout=60)
        self.assertEqual(out.returncode, 0, out.stderr)
        return json.loads(out.stdout)

    def test_box_acquisto_e_stop(self):
        R = self.calcola(candele(), {"conf": 3, "alt": 10, "dur": 15, "mass": "sì", "perd": 10, "picco": 20})
        validi = [b for b in R["box"] if b["ok"]]
        self.assertGreaterEqual(len(validi), 1)
        b = validi[0]
        self.assertEqual(b["t"], 104)
        self.assertEqual(b["f"], 99.5)
        self.assertEqual(b["e"], "su")
        self.assertEqual(len(R["op"]), 1)
        op = R["op"][0]
        self.assertEqual(op["px"], 104.5)            # max(apertura, alto del box)
        self.assertIsNotNone(op["u"])               # il crollo chiude la posizione
        # lo stop e' salito sul fondo del secondo box (111 * 0,999), quindi si esce in guadagno
        self.assertAlmostEqual(op["pu"], 110.0, places=3)   # apertura 110 sotto lo stop: si esce all'apertura
        self.assertGreater(op["r"], 0)

    def test_box_troppo_alto_non_compra(self):
        R = self.calcola(candele(), {"conf": 3, "alt": 2, "dur": 15, "mass": "sì", "perd": 10, "picco": 20})
        self.assertEqual(R["op"], [])

    def test_disegno_e_lettura_nel_grafico(self):
        s = open(C13, encoding="utf-8").read()
        self.assertIn('t.id=="darvas"', s)
        self.assertIn("function tecStatDv(", s)
        self.assertIn('if(t.id=="darvas")return tecStatDv(t);', s)
        self.assertIn("r0.box", s)                  # indici riportati sulle candele del grafico
        self.assertIn("DV_CC", s)                   # valori misurati su Bitcoin per le cripto


if __name__ == "__main__":
    unittest.main()
