# v9.555 nessuna istruzione deve finire dentro un commento "//" scritto senza andare a capo
import os, re, glob
R = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web", "js")
# commento a fine riga seguito, attaccato all'ultima parola, da codice riconoscibile
RX = re.compile(r"""//[^"'`]{8,}[a-zàèéìòù)](document\.|window\.|const |let |var |if\(|for\(|return |try\{|[a-z]{2,8}\.(addEventListener|querySelector|innerHTML|classList|onclick|forEach)\b)""")

def test_codice_non_mangiato_dai_commenti():
    trovati = []
    for f in sorted(glob.glob(os.path.join(R, "*.js"))):
        for i, riga in enumerate(open(f, encoding="utf-8"), 1):
            if re.match(r"\s*(//|\*|/\*)", riga):
                continue                                        # riga tutta di commento: va bene
            if RX.search(riga):
                trovati.append(f"{os.path.basename(f)}:{i}")
    assert not trovati, trovati

def test_esc_chiude_la_pagina_azienda():
    s = open(os.path.join(R, "22_azioni.js"), encoding="utf-8").read()
    assert "\n  document.removeEventListener(\"keydown\",ov._tasto||(()=>{}));ov._tasto=tasto;document.addEventListener(\"keydown\",tasto);" in s
