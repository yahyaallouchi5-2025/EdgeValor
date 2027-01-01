# -*- coding: utf-8 -*-
"""v9.800 (quarta ispezione, punto 13): una risposta 429 sui dati di adesso si rilegge una volta sola, dopo una pausa; le altre restano come sono."""
import os
import re
import shutil
import subprocess
import unittest

RADICE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

PROVA = r"""
global.window=global;global.location={hostname:"edgevalor.com",pathname:"/"};const A=setTimeout;global.setTimeout=(f,ms)=>A(f,ms>1000?1:ms);
let R=[],V=[];window.fetch=async u=>{V.push(u);return {status:R.length?R.shift():200,get ok(){return this.status==200;}};};
%s
(async()=>{const o=[],b=EB_RAW,f=async(u,r)=>{R=r;V=[];const x=await fetch(u);o.push([x.status,V.length]);};
 await f(b+"live/live.json",[429,200]);await f(b+"live/live.json",[200]);await f(b+"anomalie/feed.json",[429,429]);await f(b+"live/live.json",[500]);await f(b+"orari/pubblico/d1/X.json",[429,200]);
 console.log(JSON.stringify(o));})();
"""


class TroppeRichieste(unittest.TestCase):
    @unittest.skipUnless(shutil.which("node"), "serve node")
    def test_rilettura(self):
        s = open(os.path.join(RADICE, "web", "js", "01_base.js"), encoding="utf-8").read()
        pezzo = s[s.index("const EB_GH="):s.index("/* v9.568 LETTORE UNICO")]
        pezzo = re.sub(r"\(function\(\)\{if\(typeof window==\"undefined\"\|\|window\.__ebMM\)[\s\S]*?\}\)\(\);", "", pezzo, count=1)
        r = subprocess.run(["node", "-e", PROVA % pezzo], capture_output=True, text=True, timeout=30)
        self.assertEqual(r.stdout.strip().splitlines()[-1], "[[200,2],[200,1],[429,2],[500,1],[200,2]]", r.stderr[-400:])


if __name__ == "__main__":
    unittest.main()
