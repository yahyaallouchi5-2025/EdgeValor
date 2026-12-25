# -*- coding: utf-8 -*-
"""v9.610 indicatore "Salti di apertura" (13d_indicatori.js): riconosce i salti, quando si chiudono e la frequenza della tabella."""
import json
import os
import shutil
import subprocess
import unittest

JS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web", "js")


def leggi(n):
    with open(os.path.join(JS, n), encoding="utf-8") as fh:
        return fh.read()


@unittest.skipUnless(shutil.which("node"), "serve node")
class Salti(unittest.TestCase):
    def _calcola(self, coda):
        """70 sedute che oscillano dell'1% attorno a 100, poi le candele di `coda` (o,h,l,c)."""
        base = [[100, 101.2, 98.8, 101 if i % 2 else 100] for i in range(70)]
        codice = leggi("13d_indicatori.js") + ";const B=%s,K={o:B.map(b=>b[0]),h:B.map(b=>b[1]),l:B.map(b=>b[2]),c:B.map(b=>b[3])};console.log(JSON.stringify(EB_IND.calcola('salti',K,{min:2}).salti))" % json.dumps(base + coda)
        r = subprocess.run(["node", "-e", codice], capture_output=True, text=True, timeout=60)
        self.assertEqual(r.returncode, 0, r.stderr[-500:])
        return json.loads(r.stdout)

    def test_salto_aperto_al_rialzo(self):
        s = self._calcola([[105, 106, 104.5, 105.5], [105.5, 107, 105, 106]])
        self.assertEqual(len(s), 1)
        self.assertIsNone(s[0]["u"])
        self.assertEqual(s[0]["liv"], 101)
        self.assertAlmostEqual(s[0]["s"], 3.96, 2)
        self.assertEqual(s[0]["p"], 42)       # 2 sedute, 3-5 movimenti giornalieri, al rialzo

    def test_salto_chiuso(self):
        s = self._calcola([[105, 106, 104.5, 105.5], [105, 105.5, 100.5, 101]])
        self.assertEqual((s[0]["u"], s[0]["p"]), (71, None))

    def test_sotto_soglia(self):
        self.assertEqual(self._calcola([[102.5, 103, 102, 102.5]]), [])

    def test_solo_azioni_giornaliere_e_spento(self):
        c = leggi("13c_candele.js")
        self.assertIn('startsWith("az:")&&S.tf=="d"', c)
        self.assertIn('{id:"salti",nome:"Salti di apertura",cat:"Tendenza",dove:"prezzo",azioni:true', leggi("13d_indicatori.js"))


if __name__ == "__main__":
    unittest.main()
