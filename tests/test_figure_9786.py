"""v9.786 UN GRAFICO AL POSTO DI TANTI NUMERI (web/agente/7d4_figure.js)
Ogni figura delle voci scritte a mano deve avere la sua voce nel manuale (stesso id), i nomi e i valori devono essere in numero uguale,
e i grafici restano accesi: l'OK di Ya e' del 1/1/2027."""
import json
import pathlib
import re
import subprocess
import unittest

QUI = pathlib.Path(__file__).resolve().parent.parent / "web" / "agente"
FIG = (QUI / "7d4_figure.js").read_text(encoding="utf-8")


class Figure(unittest.TestCase):
    def test_accesi(self):
        self.assertIn("A.figure={acceso:true", FIG)

    def test_ogni_figura_ha_la_sua_voce(self):
        tutte = "".join(p.read_text(encoding="utf-8") for p in QUI.glob("7d3*.js"))
        voci = re.findall(r"^  (\w+):\(\)=>", FIG, re.M)
        self.assertGreater(len(voci), 12)
        for v in voci:
            if v in ("interessecomposto", "spesecambio"):  # si riconoscono dalla domanda
                continue
            self.assertRegex(tutte, r'\["%s"' % v, v)

    def test_nomi_e_valori_in_pari(self):
        prog = ("globalThis.EB_AGENTE={sa:{tx:a=>a,lingua:()=>'it'},norma:x=>x};require(process.argv[1]);"
                "const V=EB_AGENTE.figure.VOCI;console.log(JSON.stringify(Object.keys(V).map(k=>{const g=V[k]();return [k,g.x.length,g.strati.map(s=>s.y.length),g.titolo];})))")
        r = subprocess.run(["node", "-e", prog, str(QUI / "7d4_figure.js")], capture_output=True, text=True, timeout=60)
        self.assertEqual(r.returncode, 0, r.stderr[:400])
        for k, n, L, t in json.loads(r.stdout):
            self.assertTrue(t, k)
            self.assertTrue(all(x == n for x in L), (k, n, L))


if __name__ == "__main__":
    unittest.main()
