"""v9.743 il colore di un numero segue il segno scritto: verde con il piu', rosso con il meno. Mai il risultato di un confronto."""
import os, re, shutil, subprocess, unittest
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
leggi = lambda *p: open(os.path.join(R, *p), encoding="utf-8").read()


@unittest.skipUnless(shutil.which("node"), "serve node")
class Colori(unittest.TestCase):
    def esegui(self, codice):
        z = subprocess.run(["node", "-e", codice], capture_output=True, text=True)
        self.assertEqual(z.returncode, 0, z.stderr)
        return z.stdout.strip().split("\n")

    def test_col_segue_il_segno_scritto(self):
        s = leggi("web", "agente", "2_sapere.js")
        pezzi = [re.search(p, s).group(0) for p in (r"const zero=.*", r"const segnoDi=.*", r"const col=.*")]
        out = self.esegui("const es=t=>String(t);" + "\n".join(pezzi) + """
          for(const [n,t] of [[-3.1,"+10,6%"],[3,"\u22123,0%"],[-1,"6% sotto"],[2,"0,0%"],[1,"-4%"]])console.log(col(n,t));""")
        self.assertEqual(out, ['<b class="su">+10,6%</b>', '<b class="giu">\u22123,0%</b>', '<b class="giu">6% sotto</b>', '<b class="">0,0%</b>', '<b class="giu">-4%</b>'])

    def test_anche_i_numeri_gia_colorati(self):
        s = leggi("web", "agente", "5_volto.js")
        a, b = s.index(" const giusti="), s.index(" const unito=")
        out = self.esegui(s[a:b] + """
          console.log(segni('ha reso <b class="giu">+10,6%</b> l\\'anno (+13,7%)'));console.log(segni('fa <b class="su">\u22123,0%</b>'));console.log(segni('da -100 a +100'));""")
        self.assertEqual(out[0], 'ha reso <b class="su">+10,6%</b> l\'anno (<b class="su">+13,7%</b>)')
        self.assertEqual(out[1], 'fa <b class="giu">\u22123,0%</b>')


if __name__ == "__main__":
    unittest.main()
