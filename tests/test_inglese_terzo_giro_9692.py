"""v9.692 inglese, terzo giro: si eseguono davvero i file della lingua (Node) e si traducono i testi trovati in italiano."""
import glob
import json
import os
import shutil
import subprocess
import unittest

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CASI = {
    "Marocco": "Morocco", "Paesi Bassi": "Netherlands", "Rep. Ceca": "Czech Republic", "Sudafrica": "South Africa",
    "ARGX.BR · Euro Stoxx 50, Eurozona": "ARGX.BR · Euro Stoxx 50, Eurozone",
    "LSEG.L · FTSE 100, Regno Unito": "LSEG.L · FTSE 100, United Kingdom",
    "Forza 93 su 100: Forte": "Strength 93 out of 100: Strong",
    "8 investitori su 13": "8 investors out of 13",
    "829 mila $": "829 thousand $",
    "Oro (XAU/USD) (fino al 2020)": "Gold (XAU/USD) (until 2020)",
    "Cina (FXI)": "China (FXI)",
    "score stagionale +52": "seasonal score +52",
    "Variazione dell'ultima seduta (28/12/2026) · ≈ 14,762 pip.": "Change in the last session (28 Dec 2026) · ≈ 14,762 pips.",
    ": confronto serale con tutti i titoli (rendimento a 12 e 3 mesi, trend, stagionalità di dicembre).":
        ": nightly comparison with all stocks (12- and 3-month return, trend, December seasonality).",
}


class Inglese(unittest.TestCase):
    @unittest.skipUnless(shutil.which("node"), "serve Node")
    def test_testi_trovati_in_italiano(self):
        js = "".join(open(f, encoding="utf-8").read() for f in sorted(glob.glob(os.path.join(R, "web", "js", "00?_lingua.js"))))
        # pagina finta: serve solo a far partire il traduttore
        finto = """const EL=()=>({classList:{toggle(){},add(){}},dataset:{},setAttribute(){},appendChild(){},querySelectorAll:()=>[],style:{}});
globalThis.localStorage={getItem:k=>k=="ebLang"?"en":null,setItem(){}};globalThis.window=globalThis;globalThis.location={reload(){}};
globalThis.document={documentElement:EL(),body:EL(),querySelectorAll:()=>[],addEventListener(){},createTreeWalker:()=>({nextNode:()=>null})};
globalThis.NodeFilter={SHOW_TEXT:4};globalThis.MutationObserver=class{observe(){}};globalThis.D={};
"""
        prog = finto + js + "\nconsole.log('@@'+JSON.stringify(" + json.dumps(list(CASI), ensure_ascii=False) + ".map(x=>ebTr(x))));process.exit(0);"
        r = subprocess.run(["node", "-e", prog] if len(prog) < 100000 else ["node", "-"], input=prog, capture_output=True, text=True, timeout=60)
        riga = [x for x in r.stdout.splitlines() if x.startswith("@@")]
        self.assertTrue(riga, r.stderr[-800:])
        self.assertEqual(dict(zip(CASI, json.loads(riga[0][2:]))), CASI)


if __name__ == "__main__":
    unittest.main()
