# v9.537 Stochastic RSI di Tom Basso: calcolo, segnali nella fascia di rumore, lettura con la nota per mercato
import json, os, shutil, subprocess, unittest

WEB = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")


@unittest.skipUnless(shutil.which("node"), "node non disponibile")
class TestStochRsi(unittest.TestCase):
    def test_valori_e_segnali(self):
        prog = ("const E=require(%s);const n=400,K={t:[],o:[],h:[],l:[],c:[]};let x=100,s=7;"
                "const r=()=>{s=(s*16807)%%2147483647;return s/2147483647;};"
                "for(let i=0;i<n;i++){const o=x;x=x*(1+(r()-.5)*0.03);K.t.push(i);K.o.push(o);K.c.push(x);K.h.push(Math.max(o,x)*1.003);K.l.push(Math.min(o,x)*0.997);}"
                "const R=E.calcola('stochrsi',K,{});const k=R.k.filter(v=>v!=null);"
                "console.log(JSON.stringify({n:k.length,min:Math.min(...k),max:Math.max(...k),su:R.sig.filter(v=>v==1).length,giu:R.sig.filter(v=>v==-1).length,"
                "ok:R.sig.every((v,i)=>!v||(i>0&&R.k[i-1]!=null))}));") % json.dumps(os.path.join(WEB, "js", "13d_indicatori.js"))
        out = subprocess.run(["node", "-e", prog], capture_output=True, text=True, timeout=60)
        self.assertEqual(out.returncode, 0, out.stderr)
        R = json.loads(out.stdout)
        self.assertGreater(R["n"], 300)
        self.assertGreaterEqual(R["min"], 0)
        self.assertLessEqual(R["max"], 100)
        self.assertTrue(R["ok"])                      # ogni segnale nasce dal valore della candela prima

    def test_grafico(self):
        s = open(os.path.join(WEB, "js", "13c_candele.js"), encoding="utf-8").read()
        self.assertIn("function tecStatSr(", s)
        self.assertIn('if(t.id=="stochrsi")return tecStatSr(t);', s)
        self.assertIn("vfc-srs", s)


    def test_piano_swing(self):
        s = open(os.path.join(WEB, "js", "13c_candele.js"), encoding="utf-8").read()
        self.assertIn("data-swing", s)
        self.assertIn("D.piano=1", s)
        self.assertIn("m-dir*dist", s)                 # stop a 2 ATR dal 50% della candela
        self.assertIn("m+dir*3*dist", s)               # obiettivo a 3R


if __name__ == "__main__":
    unittest.main()


def test_testi_v9540():
    # v9.540: la (i) del Piano swing ha un testo per cripto e indici; la nota metalli non promette troppo
    s = open(os.path.join(os.path.dirname(__file__), "..", "web", "js", "13c_candele.js"), encoding="utf-8").read()
    assert "Sulle cripto lo storico è troppo breve" in s
    assert "Sugli indici il piano non è stato misurato" in s
    assert "qualche decimo di punto in più" not in s
    assert "non si vede su ogni grafico" in s
