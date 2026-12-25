# -*- coding: utf-8 -*-
"""v9.607 correzioni nate dall'ispezione notturna del 25/12/2026: ognuna ha il suo controllo, cosi' non torna."""
import json
import os
import re
import shutil
import subprocess
import unittest

JS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web", "js")


def leggi(n):
    with open(os.path.join(JS, n), encoding="utf-8") as fh:
        return fh.read()


def node(codice):
    r = subprocess.run(["node", "-e", codice], capture_output=True, text=True, timeout=60)
    if r.returncode:
        raise AssertionError(r.stderr[-600:])
    return json.loads(r.stdout)


@unittest.skipUnless(shutil.which("node"), "serve node")
class Ispezione(unittest.TestCase):
    def test_zero_senza_segno(self):
        """-0,04 arrotondato a un decimale e' 0,0: mai "−0,0%" ne' colore rosso."""
        r = re.search(r"^const ebZ=.*$", leggi("01_base.js"), re.M).group(0)
        self.assertEqual(node(r + "console.log(JSON.stringify([ebZ(-.04,1),ebZ(.04,1),ebZ(-.05,1),ebZ(-.004),ebZ(null,1)].map(x=>Object.is(x,-0)?'-0':x)))"),
                         [0, 0, -0.05, 0, None])

    def _feste(self, adesso, giorni=3):
        s = leggi("02b_mercati.js")
        s = s[s.index(" const BASE="):s.index(" window.ebMercati={html")].replace("let CAL=null", "let CAL=FINTO")
        cal = {"borse": {b: {"festivi": {"2026-12-25": "Christmas Day"}} for b in ("US", "TO", "XETRA", "LSE", "PA", "AS", "MC", "MI", "AU")}}
        return node("const FINTO=%s,EB_LOC='it-IT',esc=x=>x;const V=Date;Date=class extends V{constructor(...a){super(...(a.length?a:[%s]));}static now(){return %s;}};%s;console.log(JSON.stringify(feste(%d)))"
                    % (json.dumps(cal), adesso, adesso, s, giorni))

    def test_natale_di_notte(self):
        """All'1:43 di Roma a New York e' ancora il 24: la festa resta il 25 per tutte le borse, USA comprese."""
        for ora in ("V.UTC(2026,11,25,0,43)", "V.UTC(2026,11,25,14,0)", "V.UTC(2026,11,24,23,30)"):
            with self.subTest(ora=ora):
                f = self._feste(ora)
                self.assertEqual([(x["ymd"], x["mercati"]) for x in f],
                                 [("2026-12-25", ["USA", "Canada", "Europa", "Londra", "Australia"])])

    def test_wall_street_aperta_solo_due_feste(self):
        self.assertIn("/^(Columbus|Veterans)/.test(nome)", leggi("04a_avvisi.js"))

    def test_sussidi_settimanali(self):
        """L'esito dei sussidi USA ha un periodo settimanale: vale se la settimana finisce 3-9 giorni prima dell'uscita."""
        s = leggi("04e_settimana.js")
        a = s.index("  const st=/^settimana al")
        pezzo = s[a:s.index("  else if(atteso", a)]
        f = "const v=(data,periodo)=>{const e={data},sc={periodo},dd=new Date(e.data+'T12:00:00Z');" + pezzo + "return 1;};"
        self.assertEqual(node(f + "console.log(JSON.stringify([v('2026-12-24','settimana al 19/12'),v('2026-12-24','settimana al 12/12'),v('2027-01-07','settimana al 02/01'),v('2027-01-02','settimana al 26/12')]))"),
                         [1, None, 1, 1])

    def test_portafogli_avanzo_una_volta(self):
        """Le righe senza quote non si contano sia nell'importo sia nell'avanzo (10.000 diventava 20.000)."""
        self.assertIn("resto:Math.max(0,avanzo-doppi)", leggi("21_portafogli.js"))          # v9.615: dentro npQuadra


if __name__ == "__main__":
    unittest.main()
