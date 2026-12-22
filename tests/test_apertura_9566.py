# v9.566 apertura della landing: titolo unico nella pagina, nelle due lingue, senza le etichette tolte
import json, os, re, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cot_radar import vetrina as V
from test_home import dati


def pagina(lang):
    c = tempfile.mkdtemp(); os.makedirs(os.path.join(c, "azioni"))
    json.dump({"ampiezza": {"tot": {"n": 1229}}}, open(os.path.join(c, "azioni", "top.json"), "w"))
    return V.html_home(dati(), c, lang)


def test_apertura():
    for lang, titolo in (("it", "Il portafoglio è solo il punto di partenza."), ("en", "The portfolio is only the starting point.")):
        h = pagina(lang); assert h, lang
        h1 = re.sub("<[^>]+>", "", re.search("<h1>(.*?)</h1>", h).group(1))
        assert h1 == titolo
        titoli = [re.sub("<[^>]+>", "", x) for x in re.findall("<h2[^>]*>(.*?)</h2>", h)]
        assert titolo not in titoli and len(titoli) == len(set(titoli))      # nessun titolo ripetuto
        assert "pfDb" not in h and "pf-tag\">" not in h and 'id="pfP"' in h and h.count('class="hl"') == 1 and "IL MONDO SI MUOVE" in h
    b = open(os.path.join(V.WEB_DIR, "media", V.IMG_APERTURA[0]), "rb").read()
    assert b[4:12] == b"ftypavif" and len(b) < 40000
