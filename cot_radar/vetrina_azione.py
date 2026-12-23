"""v9.433 LANDING: grafico di UN'AZIONE disegnato dal server (Ya, 16/12/2026: "mostrare il Sinewave in un'azione, in un
grafico EdgeValor, per colpire gli occhi di chi visita la landing" + "mostra anche il Range 5 giorni, il ventaglio,
perche' tanti non sanno nemmeno cos'e'").

Dati veri dal ramo "azioni" (gli stessi file del terminale):
  pubblico/titoli/<T>.json  -> chiusure "d" [[data, c]] e rapporti "cd" [[data, max/c, min/c, apertura/c]]
  pubblico/utili/<T>.json   -> uscite dei conti "u" [{d, per, st, ef, quando, sorp}]
Fra alcune azioni molto note si sceglie quella con i conti usciti piu' di recente: la schedina "E" resta fresca.

Sul grafico (stessi calcoli del terminale, portati qui da web/js):
  - candele giornaliere (22_azioni.js candele), segni E con l'esito (eventiE) e la schedina dei conti (mostraE)
  - ventaglio Range 5G (13c_candele.js rangeAlg: quantili 5-50-95% delle variazioni a 1..5 giorni, normalizzate
    per la volatilita' EWMA lambda 0,94, sulle ultime 1000 candele)
  - Sinewave di Ehlers in un riquadro sotto (13d_indicatori.js sinewave, min 6 max 50) con i tratti in tendenza
Nessuna libreria: SVG + qualche riga di JS per aprire la schedina di ogni E.

PROVA in locale: PROVA_AZIONE=<cartella con titoli/<T>.json e utili/<T>.json>
DEBUG: python -c "from cot_radar import vetrina_azione as v; print(v.html(lang='it')[:500])"
"""
import json
import math
import os
import urllib.request
from datetime import date
from html import escape

from .log import log

CANDIDATI = {"NVDA": "Nvidia", "AAPL": "Apple", "MSFT": "Microsoft", "AMZN": "Amazon", "META": "Meta",
             "GOOGL": "Alphabet", "TSLA": "Tesla", "TTWO": "Take-Two"}
N_CANDELE = 110          # candele a schermo (circa 5 mesi di borsa)
GIORNI_FAN = 5           # spazio a destra per il ventaglio
MESI = {"it": ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"],
        "en": ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]}
QUANDO = {"it": {"prima": "prima dell'apertura", "dopo": "dopo la chiusura"},
          "en": {"prima": "before the open", "dopo": "after the close"}}


# --------------------------------------------------------------------------- dati
def _leggi(cartella, timeout=20):
    """File JSON del ramo azioni (cartella = "titoli" / "utili" + nome). None se non si legge."""
    try:
        prova = os.environ.get("PROVA_AZIONE")
        if prova:
            p = os.path.join(prova, cartella)
            if not os.path.exists(p):
                return None
            with open(p, encoding="utf-8") as f:
                return json.load(f)
        repo = os.environ.get("GITHUB_REPOSITORY")
        if not repo:
            return None
        if cartella.startswith("titoli/"):                # v9.578 le schede nel ramo sono cifrate
            import subprocess
            from . import chiusi
            subprocess.run(["git", "fetch", "-q", "--depth", "1", "origin", "azioni"], check=True, timeout=120, capture_output=True)
            b = chiusi.dal_ramo().get("pubblico/" + cartella)
            if b:
                return json.loads(b)
        url = f"https://raw.githubusercontent.com/{repo}/azioni/pubblico/{cartella}"
        req = urllib.request.Request(url, headers={"User-Agent": "edgevalor/vetrina"})
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.load(r)
    except Exception as e:
        log.warning("landing: %s non letto (%s)", cartella, type(e).__name__)
        return None


def scegli():
    """-> (ticker, utili) dell'azione con i conti (stima ed effettivo) usciti piu' di recente, o (None, None)."""
    meglio = (None, None, "")
    for t in CANDIDATI:
        u = _leggi(f"utili/{t}.json")
        ok = [o for o in (u or {}).get("u") or [] if o.get("d") and o.get("st") is not None and o.get("ef") is not None]
        if ok:
            d = max(o["d"] for o in ok)
            if d > meglio[2]:
                meglio = (t, u, d)
    return meglio[0], meglio[1]


def candele(x):
    """[[data, apertura, massimo, minimo, chiusura]] dalle chiusure e dai rapporti "cd" (come 22_azioni.js)."""
    m = {r[0]: r for r in x.get("cd") or []}
    out, ok = [], 0
    for g, c in x.get("d") or []:
        r = m.get(g)
        if not c:
            continue
        if r:
            ok += 1
            out.append([g, c * r[3], c * r[1], c * r[2], c])
        else:
            out.append([g, c, c, c, c])
    return out if out and ok >= len(out) * .8 else None


# --------------------------------------------------------------------------- calcoli (porting da web/js)
def range5(c):
    """Rapporti del ventaglio a 1..5 giorni [[h, basso, centro, alto]] (13c_candele.js rangeAlg). None se poca storia."""
    n = len(c)
    if n < 256:
        return None
    L, v = .94, [None] * n
    s2, m = 0.0, 0
    for i in range(1, min(n, 31)):
        if c[i] > 0 and c[i - 1] > 0:
            r = math.log(c[i] / c[i - 1])
            s2 += r * r
            m += 1
    s2 = s2 / m if m else 1e-8
    for i in range(1, n):
        if c[i] > 0 and c[i - 1] > 0:
            r = math.log(c[i] / c[i - 1])
            s2 = L * s2 + (1 - L) * r * r
        v[i] = math.sqrt(max(s2, 1e-12))
    q = lambda a, p: a[int((len(a) - 1) * p)]
    vo, f = v[n - 1], []
    for h in range(1, 6):
        a = sorted(math.log(c[i] / c[i - h]) / v[i - h] for i in range(max(h + 1, n - 1000), n)
                   if c[i] > 0 and c[i - h] > 0 and v[i - h])
        if len(a) < 200:
            return None
        f.append([h, math.exp(q(a, .05) * vo), math.exp(q(a, .5) * vo), math.exp(q(a, .95) * vo)])
    return f


def sinewave(h, l, mn=6, mx=50):
    """Sinewave di Ehlers (13d_indicatori.js sinewave) -> (sine, lead, ciclo, tendenza), liste con None all'inizio."""
    n = len(h)
    pr = [(h[i] + l[i]) / 2 for i in range(n)]
    Z = lambda: [0.0] * n
    sm, de, q1, i1, ji, jq, i2, q2, re_, im, per, sp = (Z() for _ in range(12))
    sine, lead, ciclo, tend = ([None] * n for _ in range(4))
    R = math.pi / 180
    hil = lambda x, i: 0.0962 * x[i] + 0.5769 * x[i - 2] - 0.5769 * x[i - 4] - 0.0962 * x[i - 6]
    ph0, giorni = 0.0, 0
    for i in range(n):
        per[i] = per[i - 1] if i else 0
        sp[i] = sp[i - 1] if i else 0
        if i < 6:
            continue
        sm[i] = (4 * pr[i] + 3 * pr[i - 1] + 2 * pr[i - 2] + pr[i - 3]) / 10
        k = 0.075 * per[i - 1] + 0.54
        de[i] = hil(sm, i) * k
        q1[i] = hil(de, i) * k
        i1[i] = de[i - 3]
        ji[i] = hil(i1, i) * k
        jq[i] = hil(q1, i) * k
        i2[i] = 0.2 * (i1[i] - jq[i]) + 0.8 * i2[i - 1]
        q2[i] = 0.2 * (q1[i] + ji[i]) + 0.8 * q2[i - 1]
        re_[i] = 0.2 * (i2[i] * i2[i - 1] + q2[i] * q2[i - 1]) + 0.8 * re_[i - 1]
        im[i] = 0.2 * (i2[i] * q2[i - 1] - q2[i] * i2[i - 1]) + 0.8 * im[i - 1]
        P = per[i - 1]
        if im[i] != 0 and re_[i] != 0:
            P = 360 / (math.atan(im[i] / re_[i]) / R)
        if per[i - 1] > 0:
            P = min(1.5 * per[i - 1], max(0.67 * per[i - 1], P))
        P = min(mx, max(mn, P))
        per[i] = 0.2 * P + 0.8 * per[i - 1]
        sp[i] = 0.33 * per[i] + 0.67 * sp[i - 1]
        dc = _round(sp[i])
        if i < dc + 6 or i < 40:
            continue
        rp = sum(math.sin(R * 360 * c / dc) * sm[i - c] for c in range(dc))
        ip = sum(math.cos(R * 360 * c / dc) * sm[i - c] for c in range(dc))
        ph = math.atan(rp / ip) / R if abs(ip) > 0 else 0
        if abs(ip) <= 0.001:
            ph += 90 * ((rp > 0) - (rp < 0))
        ph += 90 + 360 / sp[i]
        if ip < 0:
            ph += 180
        if ph > 315:
            ph -= 360
        sine[i], lead[i], ciclo[i] = math.sin(ph * R), math.sin((ph + 45) * R), sp[i]
        t = 1
        giorni += 1
        if sine[i - 1] is not None and lead[i - 1] is not None and ((lead[i] > sine[i]) != (lead[i - 1] > sine[i - 1])):
            giorni, t = 0, 0
        if giorni < 0.5 * sp[i]:
            t = 0
        dph = ph - ph0
        if 0.67 * 360 / sp[i] < dph < 1.5 * 360 / sp[i]:
            t = 0
        ph0 = ph
        tend[i] = t
    return sine, lead, ciclo, tend


def _round(x):
    """Math.round di JavaScript (0,5 va su), non l'arrotondamento bancario di Python."""
    return int(math.floor(x + 0.5))


def reazione(cs, o):
    """Variazione % del prezzo attorno ai conti (22_azioni.js reazione)."""
    i = next((k for k, r in enumerate(cs) if r[0] >= o["d"]), -1)
    if i < 1:
        return None
    a, b = (i, i + 1) if o.get("quando") == "dopo" else (i - 1, i) if o.get("quando") == "prima" else (i - 1, i + 1)
    if b >= len(cs):
        return None
    return (cs[b][4] / cs[a][4] - 1) * 100


# --------------------------------------------------------------------------- disegno
def _it(v, d=2):
    """Numero all'italiana (la versione inglese lo converte con vetrina_en._numeri)."""
    return f"{v:,.{d}f}".replace(",", "\x00").replace(".", ",").replace("\x00", ".")


def _pc(v):
    return ("+" if v > 0 else "−" if v < 0 else "") + _it(abs(v), 1) + "%"


def _trim(per, lang):
    """"2026-09-30" -> "T3 26" (EN "Q3 26"): trimestre di fine periodo, come per() del terminale."""
    try:
        y, m = int(per[:4]), int(per[5:7])
        return f"{'Q' if lang == 'en' else 'T'}{(m - 1) // 3 + 1} {y % 100:02d}"
    except (TypeError, ValueError):
        return ""


def _data(g, lang):
    y, m, d = (int(x) for x in g.split("-"))
    return f"{MESI['en'][m - 1]} {d}, {y}" if lang == "en" else f"{d:02d}/{m:02d}/{y}"


def grafico(t, x, u, lang="it"):
    """HTML del pannello "Un'azione" (barra, candele, E, ventaglio, Sinewave, schedine). None se mancano i dati."""
    en = lang == "en"
    tutte = candele(x)
    if not tutte or len(tutte) < 260:
        return None
    rng = range5([r[4] for r in tutte])
    sine, lead, ciclo, tend = sinewave([r[2] for r in tutte], [r[3] for r in tutte])
    k0 = len(tutte) - N_CANDELE
    cs, sn, ld, td = tutte[k0:], sine[k0:], lead[k0:], tend[k0:]
    ult, prec = cs[-1][4], cs[-2][4]
    n = len(cs) + GIORNI_FAN
    W, H1, G, H2, BA = 940, 300, 22, 92, 24               # larghezza disegno, prezzo, spazio, Sinewave, asse date
    H = H1 + G + H2 + BA
    X = lambda i: (i + .5) / n * W
    fan = [[h, ult * a, ult * m, ult * b] for h, a, m, b in rng] if rng else []
    lo = min([r[3] for r in cs] + [f[1] for f in fan])
    hi = max([r[2] for r in cs] + [f[3] for f in fan])
    pad = (hi - lo) * .05
    lo, hi = lo - pad, hi + pad
    Y = lambda v: 10 + (hi - v) / (hi - lo) * (H1 - 40)    # 30 px in basso per i segni E
    cw = W / n * .62
    svg = []
    passo = (hi - lo) / 4
    for k in range(5):
        v = lo + passo * k
        svg.append(f'<line x1="0" x2="{W}" y1="{Y(v):.1f}" y2="{Y(v):.1f}" class="cg"/>'
                   f'<text x="{W + 10}" y="{Y(v) + 4:.1f}" class="ca">{_it(v, 0 if hi - lo > 20 else 2)}</text>')
    # tratti in tendenza della Sinewave (grigio, come nel terminale) e riquadro
    y2a, y2b = H1 + G, H1 + G + H2
    i0 = None
    for i in range(len(cs) + 1):
        on = i < len(cs) and td[i] == 1
        if on and i0 is None:
            i0 = i
        if not on and i0 is not None:
            svg.append(f'<rect class="swt" x="{X(i0) - W / n / 2:.1f}" y="{y2a}" width="{X(i - 1) - X(i0) + W / n:.1f}" height="{H2}"/>')
            i0 = None
    svg.append(f'<rect class="swb" x="0" y="{y2a}" width="{W}" height="{H2}"/>')
    YS = lambda v: y2a + (1.15 - v) / 2.3 * H2
    svg.append(f'<line x1="0" x2="{W}" y1="{YS(0):.1f}" y2="{YS(0):.1f}" class="cg z"/>')
    for serie, cl in ((ld, "swl"), (sn, "sws")):
        pts = " ".join(f"{X(i):.1f},{YS(v):.1f}" for i, v in enumerate(serie) if v is not None)
        if pts:
            svg.append(f'<polyline points="{pts}" class="{cl}"/>')
    # candele
    for i, (_, o, h, l, c) in enumerate(cs):
        cl, xx = ("su" if c >= o else "gi"), X(i)
        y1, y2 = Y(max(o, c)), Y(min(o, c))
        svg.append(f'<line x1="{xx:.1f}" x2="{xx:.1f}" y1="{Y(h):.1f}" y2="{Y(l):.1f}" class="w {cl}"/>'
                   f'<rect x="{xx - cw / 2:.1f}" y="{y1:.1f}" width="{cw:.1f}" height="{max(1, y2 - y1):.1f}" class="{cl}"/>')
    # ventaglio Range 5G: dall'ultima chiusura ai prossimi 5 giorni di borsa
    xs = X(len(cs) - 1)
    if fan:
        alto = [(xs, Y(ult))] + [(X(len(cs) - 1 + f[0]), Y(f[3])) for f in fan]
        basso = [(X(len(cs) - 1 + f[0]), Y(f[1])) for f in reversed(fan)]
        svg.append('<polygon class="fan" points="' + " ".join(f"{a:.1f},{b:.1f}" for a, b in alto + basso) + '"/>')
        svg.append('<polyline class="fanb" points="' + " ".join(f"{a:.1f},{b:.1f}" for a, b in alto) + '"/>')
        svg.append('<polyline class="fanb" points="' + " ".join(f"{a:.1f},{b:.1f}" for a, b in [(xs, Y(ult))] + basso[::-1]) + '"/>')
        svg.append(f'<line class="lp" x1="0" x2="{W}" y1="{Y(ult):.1f}" y2="{Y(ult):.1f}"/>')
    # date sotto la Sinewave (inizio di ogni mese)
    ultm = cs[0][0][:7]
    for i, r in enumerate(cs):
        if r[0][:7] != ultm:
            ultm = r[0][:7]
            svg.append(f'<text x="{X(i):.1f}" y="{H - 6}" class="ca" text-anchor="middle">{MESI[lang][int(r[0][5:7]) - 1]} {r[0][2:4]}</text>')
    # segni E (HTML sopra l'SVG: l'SVG si stira in larghezza e un tondo diventerebbe un'ellisse) e schedine
    segni, schede, ultimo = [], [], None
    for o in sorted((u or {}).get("u") or [], key=lambda o: o.get("d") or ""):
        if not o.get("d") or o["d"] < cs[0][0] or o["d"] > cs[-1][0]:
            continue
        i = next(k for k, r in enumerate(cs) if r[0] >= o["d"])
        sp = o.get("sorp")
        tipo = "pari" if sp is None or sp == 0 else "su" if sp > 0 else "giu"
        j = len(segni)
        segni.append(f'<button type="button" class="ae ae-{tipo}" data-e="{j}" style="left:{X(i) / (W + 70) * 100:.2f}%;top:{(H1 - 26) / H * 100:.2f}%" '
                     f'aria-label="{"Earnings" if en else "Conti"} {_data(o["d"], lang)}">E</button>')
        svg.append(f'<line class="eg" x1="{X(i):.1f}" x2="{X(i):.1f}" y1="10" y2="{H1 - 30}"/>')
        rz, f2 = reazione(tutte, o), (lambda v: "‒" if v is None else _it(v))
        cl = lambda v: "" if v is None or v == 0 else "up" if v > 0 else "down"
        riga = lambda k, v, c="": f'<div class="aer"><span>{k}</span><b class="{c}">{v}</b></div>'
        q = QUANDO[lang].get(o.get("quando"))
        corpo = (riga("EPS estimate" if en else "Stima utile per azione", f2(o.get("st")))
                 + riga("Reported EPS" if en else "Utile effettivo", f2(o.get("ef")), cl(sp))
                 + (riga("Surprise" if en else "Sorpresa", _pc(sp), cl(sp)) if sp is not None else "")
                 + (riga("Price reaction" if en else "Reazione del prezzo", _pc(rz), cl(rz)) if rz is not None else ""))
        schede.append(f'<div class="aec" data-e="{j}" hidden><div class="aeh"><i class="ae-{tipo}">E</i><div><b>{"Earnings" if en else "Conti"} {_trim(o.get("per"), lang)}</b>'
                      f'<small>{_data(o["d"], lang)}{" · " + q if q else ""}</small></div>'
                      f'<button type="button" class="aex" aria-label="{"Close" if en else "Chiudi"}">×</button></div>{corpo}</div>')
        ultimo = j
    nome = CANDIDATI.get(t, t)
    var = (ult / prec - 1) * 100
    leg_fan = ""
    if fan:
        z = fan[4]
        leg_fan = (f'<span class="lf">Range 5{"D" if en else "G"} ({"9 out of 10" if en else "9 su 10"}): '
                   f'<b class="up">▲ {_it(z[3])}</b> <b class="down">▼ {_it(z[1])}</b></span>')
    return f"""<div class="gra" data-ap="{ultimo if ultimo is not None else ''}">
  <div class="gr-bar"><div class="gr-tit"><b>{escape(nome)}</b><span class="num">{_it(ult)}</span><em class="{cl(var)} num">{_pc(var)}</em></div>
   <div class="gr-tf"><button class="on">{"D" if en else "G"}</button><button>{"W" if en else "S"}</button><button>M</button></div>
   <div class="gr-az"><span class="gr-b">{"Indicators" if en else "Indicatori"} <i class="gr-n">2</i></span><span class="gr-b acc">{CAMPANA}Alert</span></div></div>
  <div class="gr-leg"><span class="ls">Sinewave · {"cycle" if en else "ciclo"} {_round(_ultimo(ciclo)) if _ultimo(ciclo) is not None else ""}</span>{leg_fan}</div>
  <div class="gr-c gr-c2" style="height:{H}px"><svg viewBox="0 0 {W + 70} {H}" preserveAspectRatio="none" aria-label="{"Daily chart of" if en else "Grafico giornaliero di"} {escape(nome)}">{"".join(svg)}</svg>
   <span class="gr-lp num" style="top:{Y(ult) / H * 100:.2f}%">{_it(ult)}</span>
   <div class="aew">{"".join(segni)}</div>{"".join(schede)}</div>
  <p class="gr-spi"><b>{"The fan" if en else "Il ventaglio"}</b> {"shows how far the price has gone in the next 5 days, 9 times out of 10, measured on this stock's own history." if en else "mostra fin dove è arrivato il prezzo nei 5 giorni successivi, 9 volte su 10, misurato sulla storia di questo titolo."}</p>
 </div>"""


def _ultimo(a):
    return next((v for v in reversed(a) if v is not None), None)


def cl(v):
    return "" if v is None or v == 0 else "up" if v > 0 else "down"


CAMPANA = ('<svg viewBox="0 0 24 24"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/>'
           '<path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/></svg>')


def html(lang="it"):
    """-> (nome breve, HTML del pannello) oppure (None, None). Mai bloccante: un errore lascia la landing com'e'."""
    try:
        t, u = scegli()
        if not t:
            return None, None
        x = _leggi(f"titoli/{t}.json")
        g = grafico(t, x, u, lang) if x else None
        return (CANDIDATI[t], g) if g else (None, None)
    except Exception as e:
        log.warning("landing: grafico dell'azione non creato (%s: %s)", type(e).__name__, e)
        return None, None
