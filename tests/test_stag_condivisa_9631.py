# -*- coding: utf-8 -*-
"""v9.631 (Ya, 26/12/2026): Stagionalita' condivisa come nella Community. Pagina pubblica /stagionalita/ con lo STESSO
calcolo del terminale, pulsante Condividi e apertura dal link (?stag=). Le prove di comportamento girano nel browser."""
import os
import subprocess
import tempfile
import unittest

RADICE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def leggi(*p):
    with open(os.path.join(RADICE, *p), encoding="utf-8") as fh:
        return fh.read()


class StagCondivisa(unittest.TestCase):
    def test_un_solo_codice_di_calcolo(self):
        from cot_radar import pagine_pubbliche as P
        c = P._stag_calcolo()
        self.assertIn("function finestraScelta(", c)
        self.assertIn("function rischio(", c)
        # v9.700 "serie" passa da una funzione: chi la chiede da fuori (agente, pagina pubblica) non scrive nel Registro se la storia non c'e'
        self.assertRegex(c, r"window\.ebStagScelta=\{serie(:s=>\{SILENZIO\.add\(s\);return serie\(s\);\})?,finestraScelta,rischio,piu,diffG\}")
        self.assertIn("SILENZIO=new Set", c)
        self.assertNotIn("querySelector", c)                           # calcolo puro: nessun disegno
        self.assertIn("__CALCOLO__", P.JS_STAG)
        self.assertIn("/terminale/?stag=", P.JS_STAG)                  # il link riporta sul terminale

    def test_il_blocco_gira_da_solo(self):
        from cot_radar import pagine_pubbliche as P
        with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False, encoding="utf-8") as fh:
            fh.write("const EB_RAW='x';const window={};" + P._stag_calcolo() +
                     ";const Z={d:[],p:[]};let d=new Date(Date.UTC(2010,0,4));let p=100;while(d<new Date(Date.UTC(2026,11,24))){"
                     "if(d.getUTCDay()%6){p*=1+0.0005*Math.sin(d.getTime()/4e9);Z.d.push(d.toISOString().slice(0,10));Z.p.push(p);}d=new Date(d.getTime()+864e5);}"
                     "const an=[];for(let y=2016;y<=2025;y++)an.push(y);const f=window.ebStagScelta.finestraScelta(Z,an,'2026-12-26',85,84),"
                     "r=window.ebStagScelta.rischio(Z,an,f);console.log(f.entrata,f.giorni,f.n,r.anni.length,r.medio<=0)")
            nome = fh.name
        try:
            out = subprocess.run(["node", nome], capture_output=True, text=True, timeout=30)
        finally:
            os.unlink(nome)
        self.assertEqual(out.returncode, 0, out.stderr[-400:])
        self.assertEqual(out.stdout.strip(), "2027-03-21 84 10 10 true")

    def test_terminale_condividi_e_link(self):
        js = leggi("web", "js", "10c_stag_smart.js")
        self.assertIn('"https://link.edgevalor.com/s/"+encodeURIComponent(sym)+"?"+coda', js)   # v9.643 link al volo se la pagina e' pronta
        self.assertIn('let u="https://edgevalor.com/stagionalita/?s="+encodeURIComponent(sym)+"&"+coda;', js)   # altrimenti il link di prima
        self.assertIn('localStorage.setItem("ebStagLink"', js)
        self.assertIn("{2,20}$/.test(sy)", js)                          # il simbolo del link e' controllato prima dell'uso
        self.assertIn('localStorage.getItem("ebStagLink")', leggi("web", "js", "10b_stag_roma.js"))


if __name__ == "__main__":
    unittest.main()
