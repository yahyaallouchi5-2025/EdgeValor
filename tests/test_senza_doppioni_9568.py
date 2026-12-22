"""v9.568: un dato, un posto. Rotazione, risultato del mese, lettura dei file condivisi, cerchi (i)."""
import glob
import json
import os
import re
import subprocess

R = os.path.join(os.path.dirname(__file__), "..", "web")
L = lambda p: open(os.path.join(R, p), encoding="utf-8").read()


def _js():
    return {os.path.basename(f): open(f, encoding="utf-8").read() for f in glob.glob(os.path.join(R, "js", "*.js"))}


def test_prossima_rotazione_solo_in_dashboard():
    p = L("js/21_portafogli.js")
    assert "Prossima rotazione" not in re.sub(r"//[^\n]*|/\*[\s\S]*?\*/", "", p)
    assert 'if(!(P.attesa&&!P.partita&&P.prossima&&oraRoma(P.prossima,9)>Date.now()))return "";' in p
    assert L("js/04i_benvenuto.js").count('L("Prossima rotazione"') == 1


def test_file_condivisi_letti_da_un_punto_solo():
    for nome, s in _js().items():
        for f in ("live/live.json", "azioni/indice.json", "azioni/top.json"):
            assert not re.search(r'fetch\([^)]*' + re.escape(f), s), (nome, f)


def test_risultato_del_mese_un_solo_calcolo():
    js = _js()
    assert [n for n, s in js.items() if "x.k==\"AZ\"&&L.ue.SP500" in s] == ["01_base.js"]
    assert "ebMeseOra(p)" in js["04i_benvenuto.js"] and "ebMeseOra(p)" in js["21_portafogli.js"]


def test_calcolo_del_mese_e_lettore():
    """Le due funzioni vere, eseguite: numeri del mese e una sola richiesta per file."""
    b = L("js/01_base.js")
    i, j = b.index("const EB_TEMPI="), b.index("};\n", b.index("window.ebMeseOra=")) + 3
    prova = """
const window={};let n=0;const EB_RAW="x/";
const fetch=async()=>{n++;return {ok:true,text:async()=>'{"a":[1]}'};};
""" + b[i:j] + """
const ebMeseOra=window.ebMeseOra;(async()=>{
 const [a,c]=await Promise.all([ebVivo(),ebVivo()]);a.a.push(2);
 const p={corrente:{r:0.9,al:"2026-12-21"},composizione:[{k:"SP500",peso:50},{k:"CASH",peso:50}]};
 const chiuso=ebMeseOra(p);
 window.ebLive={ue:{SP500:{p:99,prev:100,t:Date.UTC(2026,11,22,16)/1000}}};
 const oggi=ebMeseOra(p);window.ebLive.ue.SP500.t=Date.UTC(2026,11,21,16)/1000;
 console.log(JSON.stringify({n,copia:c.a.length,chiuso:chiuso.v,oggi:+oggi.v.toFixed(4),ieri:ebMeseOra(p).v,attesa:ebMeseOra({corrente:{attesa:true,r:0}})}));
})();"""
    o = json.loads(subprocess.run(["node", "-e", prova], capture_output=True, text=True, check=True).stdout)
    assert o == {"n": 1, "copia": 1, "chiuso": 0.9, "oggi": 0.3955, "ieri": 0.9, "attesa": None}


def test_cerchi_i_una_misura():
    c = L("stile.css")
    assert "html details.info{box-sizing:border-box!important;width:21px!important" in c
    assert "html details.info>summary{" in c and "border:0!important" in c[c.index("html details.info>summary{"):][:400]
