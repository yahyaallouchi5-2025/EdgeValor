# -*- coding: utf-8 -*-
"""
stag_img.py - v9.637 IMMAGINE DI ANTEPRIMA DEI LINK DELLA STAGIONALITA' (Ya, 26/12/2026: "mi piacerebbe che si veda
l'anteprima ancora prima del click", come per le Idee della Community).
Quando un link edgevalor.com/stagionalita/<strumento>/ viene incollato su Telegram, WhatsApp o X, al posto della card
generica del sito compare QUESTA: il nome dello strumento, la curva media dell'anno e la prossima finestra evidenziata.

FLUSSO: pagine_pubbliche.pagine_stag legge dal ramo "orari" il file dello strumento (campo "smart", lo stesso che usa il
terminale), prende la curva a 10 anni (o il periodo piu' lungo che c'e') e chiama crea(). Nessun dato nuovo: e' un disegno
di numeri gia' calcolati da stagionale_curva.py.
DEBUG: python -m cot_radar.stag_img <file.json dello strumento> [uscita.jpg]
"""
import json
import os
import sys

from PIL import Image, ImageDraw

from . import email_campagne_img as E
from .log import log
from .social_img import _font

W, H = 1200, 630
S = 2                                             # si disegna al doppio e si rimpicciolisce: linee senza scalini
MESI = ("gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic")
VERDE, ROSSO, TURCHESE = (46, 230, 160), (255, 107, 107), (46, 196, 182)


def _gm(iso):
    """'2027-01-25' -> '25 gen'."""
    return f"{int(iso[8:10])} {MESI[int(iso[5:7]) - 1]}"


def _giorno_anno(iso):
    """Posizione 0..364 del giorno nell'anno (29 febbraio = 28 febbraio)."""
    from datetime import date
    m, g = int(iso[5:7]), int(iso[8:10])
    if m == 2 and g == 29:
        g = 28
    return (date(2023, m, g) - date(2023, 1, 1)).days


def scegli(smart):
    """Il periodo da disegnare: 10 anni se c'e', altrimenti il piu' lungo disponibile. None se non c'e' nulla."""
    anni = (smart or {}).get("anni") or {}
    for k in ("10", "15", "20", "25", "5"):
        v = anni.get(k)
        if v and len(v.get("curva") or []) >= 300:
            return k, v
    return None


def crea(nome, smart, percorso):
    """Disegna la card 1200 x 630 e la salva in percorso (JPEG). Restituisce True se fatta, False se mancano i dati."""
    sc = scegli(smart)
    if not sc:
        log.info("[stag_img] %s: curva assente, anteprima non creata", nome)
        return False
    k, v = sc
    curva, f = v["curva"], v.get("finestra") or {}
    img = Image.new("RGB", (W * S, H * S), (9, 13, 22))
    d = ImageDraw.Draw(img, "RGBA")
    P = lambda n: n * S                                                          # noqa: E731  misure in pixel finali
    # --- testata: marchio piccolo, titolo, periodo
    d.rounded_rectangle((P(60), P(50), P(68), P(92)), radius=P(4), fill=TURCHESE)
    fb = _font("InterDisplay-Black.otf", P(34))
    d.text((P(82), P(71)), "Edge", font=fb, fill=(244, 247, 252), anchor="lm")
    d.text((P(82) + d.textlength("Edge", font=fb), P(71)), "Valor", font=fb, fill=TURCHESE, anchor="lm")
    d.text((P(1140), P(71)), "Stagionalità", font=_font("Inter-SemiBold.otf", P(26)), fill=(160, 176, 200), anchor="rm")
    ft = _font("InterDisplay-Bold.otf", P(60))
    t = nome
    while d.textlength(t, font=ft) > P(1080) and len(t) > 8:                     # nome lungo: si accorcia con i puntini
        t = t[:-2].rstrip() + "…"
    d.text((P(60), P(150)), t, font=ft, fill=(244, 247, 252), anchor="lm")
    d.text((P(60), P(205)), f"Andamento medio dell'anno · {v['dal']}–{v['al']} ({v['n']} anni)",
           font=_font("Inter-Medium.otf", P(26)), fill=(160, 176, 200), anchor="lm")
    # --- grafico
    x0, x1, y0, y1 = P(60), P(1140), P(250), P(505)
    mi, ma = min(curva), max(curva)
    amp = (ma - mi) or 1
    mi, ma = mi - amp * 0.08, ma + amp * 0.08
    X = lambda i: x0 + (x1 - x0) * i / (len(curva) - 1)                          # noqa: E731
    Y = lambda val: y1 - (y1 - y0) * (val - mi) / (ma - mi)                      # noqa: E731
    fm = _font("Inter-Medium.otf", P(19))
    giorni_mese = (0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334)
    for m, g in enumerate(giorni_mese):                                          # griglia dei mesi
        d.line((X(g), y0, X(g), y1), fill=(255, 255, 255, 16), width=P(1))
        d.text((X(g) + P(6), y1 + P(18)), MESI[m], font=fm, fill=(130, 146, 170), anchor="lm")
    if mi < 100 < ma:                                                            # linea dello zero (inizio anno = 100)
        d.line((x0, Y(100), x1, Y(100)), fill=(255, 255, 255, 46), width=P(1))
    col = VERDE if f.get("verso") != "ribasso" else ROSSO
    if f.get("entrata") and f.get("uscita"):                                     # prossima finestra evidenziata
        a, b = _giorno_anno(f["entrata"]), _giorno_anno(f["uscita"])
        for s0, s1 in ([(a, b)] if a <= b else [(a, 364), (0, b)]):              # una finestra puo' passare da dicembre a gennaio
            d.rectangle((X(s0), y0, X(s1), y1), fill=col + (40,))
            d.line((X(s0), y0, X(s0), y1), fill=col + (150,), width=P(2))
            d.line((X(s1), y0, X(s1), y1), fill=col + (150,), width=P(2))
    pts = [(X(i), Y(val)) for i, val in enumerate(curva)]
    d.line(pts, fill=TURCHESE + (255,), width=P(4), joint="curve")
    # --- riga sotto: la finestra in parole (numero prima: "9 su 10")
    if f.get("entrata") and f.get("n"):
        media = f.get("media") or 0
        seg = "+" if media > 0 else "−" if media < 0 else ""
        testo = (f"Prossima finestra: {_gm(f['entrata'])} → {_gm(f['uscita'])}   ·   {f.get('a_favore', 0)} su {f['n']} al "
                 f"{'ribasso' if f.get('verso') == 'ribasso' else 'rialzo'}   ·   media {seg}{abs(media):.2f}%".replace(".", ","))
        d.rounded_rectangle((P(60), P(556), P(72), P(596)), radius=P(4), fill=col)
        d.text((P(88), P(576)), testo, font=_font("Inter-SemiBold.otf", P(27)), fill=(232, 238, 248), anchor="lm")
    img = img.resize((W, H), Image.LANCZOS)
    os.makedirs(os.path.dirname(percorso) or ".", exist_ok=True)
    img.save(percorso, quality=88, optimize=True, progressive=True)
    log.info("[stag_img] %s: anteprima creata (%s anni, %d KB)", nome, k, os.path.getsize(percorso) // 1024)
    return True


if __name__ == "__main__":
    with open(sys.argv[1], encoding="utf-8") as fh:
        j = json.load(fh)
    print(crea(j.get("n") or j.get("s"), j.get("smart"), sys.argv[2] if len(sys.argv) > 2 else "out_social/stag.jpg"))
