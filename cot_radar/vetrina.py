# -*- coding: utf-8 -*-
"""
vetrina.py - LANDING PAGE del sito (public/index.html). Il terminale sta in public/terminale/.

Prende il modello web/landing.html e ci mette i numeri VERI dell'ultimo aggiornamento (pagina.ULTIMI):
mercati seguiti, inizio del backtest e le anteprime delle schede ("Dentro il terminale", vedi dentro()).
Nessun numero inventato: se un dato manca si scrive "n.d." e la pagina resta comunque valida.

DEBUG: python -c "from cot_radar import vetrina; print(vetrina.html({'data':{'assets':{},'pairs':[]}})[:300])"
"""
import base64
import json
import os
import re
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from html import escape, unescape

from . import campagne, domande, pagina, riepilogo
from .pagine_pubbliche import PROVA                 # v9.14 giorni di prova del listino di oggi
from .config import CONTATTO_EMAIL, FEEDBACK_CHIAVE, NORMAL, SECTORS, SITO_PUBBLICO, STRONG, TELEGRAM_CANALE, TITOLARE, WEB_DIR
from .log import log

# favicon: barra luminosa + ED/VA (logo "EDGE VALOR" in miniatura)
# v9.326 logo definitivo: icona EV a tratto unico su fondo scuro con bordo a gradiente
FAVICON = ("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cdefs%3E%3ClinearGradient id='g' gradientUnits='userSpaceOnUse' x1='6' y1='6' x2='26' y2='26'%3E%3Cstop offset='0' stop-color='%233ee0cf'/%3E%3Cstop offset='1' stop-color='%235b9bff'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect x='1' y='1' width='30' height='30' rx='9' fill='%230b1426' stroke='url(%23g)' stroke-width='2'/%3E%3Cg fill='none' stroke='url(%23g)' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M14 8.5H7.5V23.5H13'/%3E%3Cpath d='M7.5 16H11.5'/%3E%3Cpath d='M14 8.5L19 23.5L24.5 8.5'/%3E%3C/g%3E%3C/svg%3E")
# v8.06 Google non usa le icone "data:" nei risultati di ricerca (mostrava il globo grigio): l'icona diventa un file vero
# /favicon.svg (stesso disegno) e le pagine pubbliche puntano a quello. Il terminale tiene la versione "data:".
FAVICON_SVG = urllib.parse.unquote(FAVICON.split(",", 1)[1])
FAVICON_URL = "/favicon.svg"
# v8.16 ICONE PNG per Google (risultati di ricerca: vuole un'icona quadrata multipla di 48 px; logo dell'organizzazione)
# e per iPhone/Android (apple-touch-icon). Stesso disegno di favicon.svg, gia' convertito in PNG (base64 qui sotto).
ICONE = {"favicon-48.png": "iVBORw0KGgoAAAANSUhEUgAAADAAAAAwCAMAAABg3Am1AAABgFBMVEULFCZPt+sAAABC1NZVqPVJxOJGy9xam/4+4M4sZ4c+3c8bQ1gSJjstdIwZNU4uhZRFqdMmdX0jSGo6ha1EmctGtdYWKkQjVW8uXIgmaHo3eqRbm/9Pt+seRmBbm/9bmv8iO2Q8kLc6orY+4M9RiuRTq/FOuepGzN0aU1o5YqMrk486zME/4M8+4NBGeMdFjMpbm/9SrvJPuulMy91Iyt9Gyd1KwuNMwOZIxeI/nsAvo501vLE5zL872Ng/3c89384+384+39A9388549U+4M8+4M9BcLpVnv9Sr/FAv+pTsfBTsPFRtO5A379V1NRmmf8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADgh74yAAAAgHRSTlP//gD//v7+/f3//v////////////////////9Qbf+Pyv///5P/C47O/////010//9xy0wPT5ZJcYz/////DTVYeJHIEr7Z/xWWDDS80AgGCgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAG7W7O8AAAKASURBVHjajZZnf9owEMZPIG9jCGADgQIJhaRJ2zQ7nene4/t/m95pWPKI4XkD5vf8uaGTZGhpfbpfffRJYRi2jVzXPbq+usxtoD7ffvCVKn6U49z9KAJP/SY/Ao5zYwPvhfXkOIEaJVE3JeLWACu0v5lAgyaIsI0GnqH/FWzRAWNsJgHKvwtb1UHigoA/6D+BHTRAYo0AJvQadtKQkoIWBjjeDehjiBa88/1T+RztKXUOu7FtjEeq3T3GfsJKV9wtrJftR1+g697AZ9+PxNNpYX1Hxfb05BIy9gu++L78vTgPVp8xABvKr4ydQ1gB5Pjk/gj9KiVgnINvA3tyDmjcIrv9TDWBCyA0QEdWSeOZ50T+A7CAsALAIc5mqjwjAkYWENYAE5rmyAwdgwLQrgAxATKnmPz7BaBtAFcBVk4BAY9soG0A7H4URYnKSdp6+apVAb1/U5GTTCSxFqEMmO2OPXmJvlSNBUsaAEcBOnVuxqIWEP6eaQ7tADZuAHTRYncxLsaCxw8CjmPKEzmJAAOwAc8CHBsQOVEFvG8DngU4BUDkRH5ub1ZPAG4tECj/fgVw6wGZE+dJGXAfACgn9A+hEZB5s0GGz2Py86ACHLlurAGmRbaM/Dyz/ZnnLQiQ05sav9wAZ+g/Kx59BFy7Tic/frRE7/vlkuGJ583hSg4PnSeB0ljZ+uPSjfTY86bw12zfbVpizWto3eUhtgkDzPG4v8QQg138XzHAP7qybrCfne1+rNibykvxtjTEtXqO/hf62t3Q0dBY+RLzxwLyi30mBiKIsjpzthzT34v/z18dLvSS8YI8S9Piy0lr9rvJv5iW32ZQ69n38zr/Yj79Zlz/AbkHKgqis2OsAAAAAElFTkSuQmCC",
         "icona-192.png": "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",
         "favicon.ico": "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"}
# righe da mettere nell'<head> di home e pagine pubbliche (al posto della sola favicon.svg)
ICONE_HEAD = ('<link rel="icon" href="/favicon.ico" sizes="48x48">'
              '<link rel="icon" href="/favicon.svg" type="image/svg+xml">'
              '<link rel="icon" href="/favicon-48.png" type="image/png" sizes="48x48">'
              '<link rel="apple-touch-icon" href="/icona-192.png">')


# --------------------------------------------------------------------------- v7.69 "DENTRO IL TERMINALE"
# La landing mostra le schermate del terminale con i NUMERI VERI dell'ultimo aggiornamento (niente immagini: sono
# piccoli riquadri disegnati dalla pagina con questi dati, quindi sempre aggiornati e leggeri).
# REGOLA: qui non entrano mai i NOMI di cio' che sara' in abbonamento (composizione dei portafogli, azioni della
# selezione): nella pagina compaiono sfocati, e sotto la sfocatura non c'e' il nome vero ma un segnaposto.
PROFILO = "moderato"                    # profilo mostrato nell'anteprima dei portafogli
ECONOMIE = ("usa", "eur", "jpn")        # economie mostrate in apertura
STAG = "EURUSD.FOREX"                   # strumento della mappa oraria (24 ore su 24: griglia piena)


def _freccia(ora, prima, bene, verso):
    """Come la freccia del Quadro economico (34_quadro.js): [sale?, classe]. Grigia se la variazione e' minima."""
    if ora is None or prima is None or verso is None:
        return None
    return [bool(verso), "flat" if abs(ora - prima) < 0.05 else ("up" if bene == bool(verso) else "down")]


def _dashboard(dati, extra):
    out = {}
    eco = {e.get("id"): e for e in ((extra.get("economie") or {}).get("economie") or [])}
    righe = [{"id": i, "nome": eco[i].get("nome"), "regime": eco[i].get("regime"), "infl": eco[i].get("infl"),
              "cr": _freccia(eco[i].get("cli"), eco[i].get("cli3"), True, eco[i].get("cresce")),
              "in": _freccia(eco[i].get("infl"), eco[i].get("infl6"), False, eco[i].get("sale"))}
             for i in ECONOMIE if i in eco and eco[i].get("regime")]
    if righe:
        out["eco"] = righe
    rischio = (extra.get("market") or {}).get("risk")
    if rischio is not None:
        out["clima"] = rischio
    port = extra.get("port") or {}
    if port.get("prossima"):
        out["rot"] = {"a": port["prossima"], "da": port.get("rotazione")}
    # posizionamento e settori: stessi conti dei riquadri della Dashboard (04_dashboard.js)
    assets = {k: a for k, a in (dati.get("assets") or {}).items() if k != "USD"}
    etic = [p.get("label") or "" for p in dati.get("pairs") or []]
    etic += [a.get("label") or "" for a in assets.values() if a.get("group") != "Valute"]
    su, giu = sum("BUY" in e for e in etic), sum("SELL" in e for e in etic)
    if su + giu:
        out["pos"] = {"su": su, "giu": giu, "forti": sum(e.startswith("STRONG") for e in etic)}
    settori = []
    for g in SECTORS:
        v = [a.get("score") or 0 for a in assets.values() if a.get("group") == g]
        if not v:
            continue
        media = sum(v) / len(v)
        x = media * 1.6
        settori.append({"n": g, "v": round(media), "su": sum(p >= NORMAL for p in v), "giu": sum(p <= -NORMAL for p in v),
                        "l": (2 if x >= STRONG else 1 if x >= NORMAL else -2 if x <= -STRONG else -1 if x <= -NORMAL else 0)})
    if settori:
        out["settori"] = settori
    return out


# v9.46 (Ya) anteprima MACRO: chi spinge il clima e "quanto e' gia' scontato" (stessi numeri della scheda Macro,
#   07_macro.js / mercato.py). I nomi degli strumenti NON escono: solo la famiglia (Valuta, Indice azionario...).
FAM_MACRO = {"Valute": "Valuta", "Indici azionari": "Indice azionario", "Metalli": "Metallo", "Energia": "Energia",
             "Crypto": "Crypto", "Tassi USA": "Titolo di Stato USA"}
SPINTE = (("vix", "VIX", ("più paura", "meno paura")), ("hy", "Spread high yield", ("si allarga", "si restringe")),
          ("real", "Rendimenti reali", ("salgono", "scendono")))


def _macro(dati, extra):
    m = extra.get("market") or {}
    z = {d.get("key"): d.get("z4") for d in m.get("drivers") or []}
    spinte = []
    for k, nome, testi in SPINTE:
        if z.get(k) is None:
            continue
        c = round(-z[k] / 4 * 100)                       # stessa formula del terminale (punti portati al clima)
        spinte.append({"n": nome, "c": max(-100, min(100, c)),
                       "t": "stabile" if abs(c) < 5 else (testi[0] if c < 0 else testi[1])})
    righe = [a for a in (dati.get("assets") or {}).values()
             if a.get("mkt") and a.get("key") != "USD" and a.get("group") in FAM_MACRO]
    tot = len(righe)
    # i tre piu' netti tra quelli che seguono almeno in parte il macro (affidabilita' media o alta, R2 >= 0,10)
    scelti = sorted((a for a in righe if (a["mkt"].get("r2") or 0) >= 0.10), key=lambda a: -abs(a["mkt"].get("score") or 0))[:3]
    sc = [{"f": FAM_MACRO[a["group"]], "s": round(a["mkt"]["score"]), "impl": round(a["mkt"]["impl"], 1) + 0.0,
           "act": round(a["mkt"]["act"], 1) + 0.0, "liv": 3 if a["mkt"]["r2"] >= 0.3 else 2} for a in scelti]
    if not spinte and not sc:
        return None
    return {"spinte": spinte, "sc": sc, "tot": tot}


def _portafoglio(extra):
    port = extra.get("port") or {}
    p = next((x for x in port.get("profili") or [] if x.get("id") == PROFILO), None)
    if not p or not p.get("corrente"):
        return None
    c, m = p["corrente"], p.get("mese") or {}
    anni = [a.get("r") for a in m.get("anni") or [] if a.get("r") is not None]
    comp = sorted((x.get("peso") or 0 for x in p.get("composizione") or [] if x.get("k") != "CASH"), reverse=True)
    return {"nome": p.get("nome"), "al": port.get("aggiornato"),
            "cor": {k: c.get(k) for k in ("mese", "r", "dd", "live", "attesa", "dal")},
            "st": {"n": m.get("n"), "pos": m.get("positivi"), "media": m.get("media"),
                   "lo": min(anni) if anni else None, "hi": max(anni) if anni else None},
            "pesi": comp,                               # solo i PESI: i nomi restano nel terminale
            "liq": next((x.get("peso") for x in p.get("composizione") or [] if x.get("k") == "CASH"), None)}


def _azioni(cartella):
    """Selezione di oggi da <sito>/azioni/top.json, SENZA nome, sigla e prezzo dei titoli."""
    if not cartella:
        return None
    try:
        with open(os.path.join(cartella, "azioni", "top.json"), encoding="utf-8") as f:
            d = json.load(f)
    except (OSError, ValueError):
        return None
    titoli = [{"s": (d.get("settori") or {}).get(t.get("s")) or t.get("s"), "pt": t.get("pt"),
               "v1a": t.get("v1a"), "v3m": t.get("v3m"), "t200": t.get("t200"), "dmax": t.get("dmax"),
               "pos": t.get("st_pos"), "anni": t.get("st_n"), "sp": t.get("sp")} for t in d.get("titoli") or []]
    if not titoli:
        return None
    return {"al": d.get("aggiornato"), "mese": d.get("mese"), "titoli": titoli,
            "tot": ((d.get("ampiezza") or {}).get("tot") or {}).get("n")}


def _stagionalita(timeout=20):
    """Mappa oraria (5 giorni x 24 ore, ora di Roma) di uno strumento dal ramo "orari". Solo sul sito vero
    (serve GITHUB_REPOSITORY): in prova e nei test non si fa nessuna chiamata."""
    repo = os.environ.get("GITHUB_REPOSITORY")
    if not repo:
        return None
    base = f"https://raw.githubusercontent.com/{repo}/orari/pubblico/"

    def leggi(nome):
        req = urllib.request.Request(base + urllib.parse.quote(nome), headers={"User-Agent": "boardedge/vetrina"})
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.load(r)
    try:
        d = leggi(STAG + ".json")
        ore = d.get("ora") or {}
        righe = [[([round(ore[g][str(h)][1]), 1 if ore[g][str(h)][-1] else 0] if (ore.get(g) or {}).get(str(h)) else None)
                  for h in range(24)] for g in "01234"]
        try:
            mercati = len((leggi("indice.json").get("simboli")) or [])
        except Exception:
            mercati = None
        return {"nome": d.get("n"), "dal": (d.get("dal") or "")[:4], "righe": righe, "mercati": mercati}
    except Exception as e:                         # rete o formato: la scena della stagionalita' non si mostra
        log.warning("landing: mappa della stagionalita' non letta (%s)", type(e).__name__)
        return None


def _paesi(extra):
    p = extra.get("paesi") or {}
    em = p.get("paesi") or []                                                          # v8.70 tutti e 3 i gruppi
    righe = [{"n": r.get("nome"), "pil": r.get("pil"), "tend": r.get("tend"), "a1": r["b"].get("a1"),
              "su": r["b"].get("su"), "reg": r["b"].get("reg")} for r in em if r.get("b")]
    return {"righe": righe[:5], "tot": len(em), "anno": p.get("anno")} if righe else None


def _frase(testo):
    """Prima frase di un messaggio Telegram, senza intestazione, senza tag e senza simboli."""
    righe = [x for x in (testo or "").split("\n") if x.strip()]
    if len(righe) < 2:
        return None
    t = unescape(re.sub(r"<[^>]+>", "", righe[1])).strip()
    t = re.split(r"(?<=[\w)%])[;.] ", t)[0].rstrip(".;")
    return t + "." if t else None


def _telegram(dati, extra):
    """Le frasi VERE che il canale manderebbe oggi (stesse funzioni dei messaggi: briefing.py e riepilogo.py)."""
    out = {}
    tutto = dict(dati, **{k: v for k, v in extra.items() if v is not None})
    try:
        from . import briefing
        out["briefing"] = _frase(briefing.messaggio_chiave(tutto, datetime.now()))
    except Exception as e:
        log.warning("landing: frase del briefing non creata (%s)", type(e).__name__)
    try:
        attivi, chiusi = riepilogo.segnali(tutto)
        if attivi:
            out["cot"] = _frase(riepilogo.in_breve(tutto, attivi, chiusi))
    except Exception as e:
        log.warning("landing: frase del riepilogo COT non creata (%s)", type(e).__name__)
    return {k: v for k, v in out.items() if v}


def dentro(ultimi, cartella=None):
    """Tutti i dati delle anteprime: {dash, port, az, stag, paesi, tg}. Ogni pezzo e' isolato: se manca o si rompe,
    la sua scena nella pagina resta nascosta e le altre si vedono lo stesso."""
    dati, extra = ultimi.get("data") or {}, ultimi.get("extra") or {}
    pezzi = (("dash", lambda: _dashboard(dati, extra)), ("macro", lambda: _macro(dati, extra)),
             ("port", lambda: _portafoglio(extra)),
             ("az", lambda: _azioni(cartella)), ("stag", _stagionalita), ("paesi", lambda: _paesi(extra)),
             ("tg", lambda: _telegram(dati, extra)),
             ("reale", lambda: (extra.get("port") or {}).get("reale")))         # v9.41 traccia reale (mesi chiusi)
    out = {}
    for nome, fn in pezzi:
        try:
            v = fn()
        except Exception as e:
            log.warning("landing: anteprima '%s' non creata (%s: %s)", nome, type(e).__name__, e)
            v = None
        if v:
            out[nome] = v
    return pagina.clean(out)


def nastro(dati):
    """Nomi dei mercati coperti per il nastro che scorre (solo nomi, nessun segnale)."""
    nomi = [a.get("it") or k for k, a in (dati.get("assets") or {}).items() if a.get("group") != "Valute"]
    nomi = ["EUR/USD", "GBP/USD", "USD/JPY", "AUD/USD"] + nomi
    return "".join(f"<span>{escape(n)}</span>" for n in nomi)


def html(ultimi, cartella=None):
    """Pagina completa a partire dai dati dell'ultima dashboard (pagina.ULTIMI). cartella = cartella del sito
    (serve solo all'anteprima delle azioni, che legge azioni/top.json)."""
    dati = ultimi.get("data") or {}
    attivi, _ = riepilogo.segnali(dati)
    mercati = [k for k, a in (dati.get("assets") or {}).items() if k != "USD"]   # USD composito: non e' un future
    dal = (ultimi.get("bt_dal") or "")[:4]
    valori = {
        "{{TELEGRAM}}": TELEGRAM_CANALE,
        # offerta di lancio (email): stessa "Access Key" pubblica di Web3Forms del modulo Feedback (Secret WEB3FORMS_KEY)
        "{{MODULO_KEY}}": "".join(c for c in (os.environ.get("WEB3FORMS_KEY") or FEEDBACK_CHIAVE)
                                  if c.isalnum() or c == "-"),
        "{{STATISTICHE}}": pagina.statistiche(),     # statistiche anonime senza cookie (web/statistiche.js)
        "{{FAVICON}}": FAVICON_URL, "{{ICONE}}": ICONE_HEAD,
        "{{N_SEGNALI}}": str(sum(len(v) for v in attivi.values())),
        "{{N_MERCATI}}": str(len(mercati)),
        "{{N_COPPIE}}": str(len(dati.get("pairs") or [])),
        "{{BT_DAL}}": dal or "n.d.",
        "{{ANNI_BT}}": str(datetime.now().year - int(dal)) if dal.isdigit() else "0",
        # v8.30 domande frequenti e dati strutturati FAQPage da domande.py (fonte unica); niente piu' "Aggiornato il"
        "{{FAQ_HTML}}": domande.html(radice=True),
        "{{FAQ_LD}}": domande.dati_strutturati(),
        "{{ANNO}}": str(datetime.now().year),
        "{{NASTRO}}": nastro(dati),
        "{{PROVA}}": str(PROVA),
        "{{CAMPAGNA}}": campagne.striscia(campagne.in_vista()) + campagne.finestra(campagne.in_vista()),   # v9.20 + finestra   # v9.18 offerta stagionale (anche per Google)                       # v9.14 giorni di prova: 14, oppure 7 dal 1/12/2026
        # "</" spezzato: dentro <script> chiuderebbe il tag
        "{{DENTRO_JSON}}": json.dumps(dentro(ultimi, cartella), ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/"),
    }
    with open(os.path.join(WEB_DIR, "landing.html"), encoding="utf-8") as f:
        pagina_html = f.read()
    for k, v in valori.items():
        pagina_html = pagina_html.replace(k, v)
    return pagina_html


# --------------------------------------------------------------------------- v9.313 HOME NUOVA (web/home.html)
# Ya, 09/12/2026: "breve, efficace", fiducia e conversione, zero rumore. Numeri VERI dei 3 portafogli (in euro, come
# il terminale), registro dal vivo, prossima rotazione e conteggi. Se manca anche un solo dato la funzione rende None
# e crea() pubblica la home precedente (web/landing.html): mai "n.d." in pagina.
# web/landing.html resta la CORNICE delle pagine interne (prezzi, faq, metodo, chi siamo, archivio COT).
MESI_IT = ("gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre",
           "novembre", "dicembre")
GIORNI_IT = ("lun", "mar", "mer", "gio", "ven", "sab", "dom")
MENO = "−"                                         # segno meno tipografico (come nel terminale)


def _pc(v, dec=1, segno=True):
    """Percentuale all'italiana: +6,3% / −10,6%."""
    from decimal import ROUND_HALF_UP, Decimal                 # arrotondamento come nel terminale: -2,15 -> -2,2
    t = str(Decimal(str(abs(v))).quantize(Decimal(1).scaleb(-dec), rounding=ROUND_HALF_UP)).replace(".", ",")
    return (MENO if v < 0 else ("+" if segno and v > 0 else "")) + t + "%"


def _mig(v):
    """Euro con il punto delle migliaia: 36.240 €."""
    return f"{round(v):,}".replace(",", ".") + " €"


def _data_it(iso, anno=True):
    d = datetime.strptime(iso[:10], "%Y-%m-%d")
    return f"{d.day} {MESI_IT[d.month - 1]}" + (f" {d.year}" if anno else "")


def _foto():
    """Foto del fondatore (data URI) presa dalla home precedente: una sola fonte."""
    with open(os.path.join(WEB_DIR, "landing.html"), encoding="utf-8") as f:
        m = re.search(r'<img src="(data:image/[a-z]+;base64,[A-Za-z0-9+/=]+)" alt="Yahya Allouchi"', f.read())
    return m.group(1) if m else None


def _n_aziende(cartella):
    if not cartella:
        return None
    try:
        with open(os.path.join(cartella, "azioni", "top.json"), encoding="utf-8") as f:
            return ((json.load(f).get("ampiezza") or {}).get("tot") or {}).get("n")
    except (OSError, ValueError):
        return None


def _domande_home(v):
    """Le 6 domande della home (testo e dati strutturati dalla stessa lista)."""
    return [("Che cos'è EdgeValor?",
             "Un terminale italiano di analisi quantitativa: portafogli modello con ISIN, azionario globale, macro, "
             f"paesi e report COT, con regole provate sui dati dal {v['dal']}."),
            ("Serve esperienza?",
             "No. Scegli il profilo con un questionario di un minuto e copi gli ISIN nel tuo broker. Una volta al mese "
             "il terminale indica cosa cambia."),
            ("EdgeValor gestisce il mio denaro?",
             "No. EdgeValor non è un broker, non chiede denaro da investire e non tocca il tuo conto: compri tu, dal "
             "tuo broker."),
            ("I risultati includono i costi?",
             f"Sì: commissioni, spread e costi degli ETF sono inclusi. Lo storico parte dal {v['dal']} e dal {v['oos']} "
             f"è verificato fuori campione; dal {v['reg_dal']} ogni mese è registrato dal vivo, anche quando è negativo."),
            ("Quanto costa?",
             f"Basic è senza costi. Premium costa {v['p_mese']} € al mese oppure {v['p_anno']} € all'anno, con "
             f"{v['prova']} giorni di prova senza carta."),
            ("Posso perdere denaro?",
             "Sì. Ogni investimento può perdere valore e i risultati passati non garantiscono quelli futuri. EdgeValor "
             "ha finalità educative e non è consulenza finanziaria.")]


def dati_home(ultimi, cartella=None):
    """Tutti i numeri della home nuova, gia' formattati. None se ne manca uno (si pubblica la home precedente)."""
    from .pagine_pubbliche import ANNUALE, MENSILE, RISP
    dati, extra = ultimi.get("data") or {}, ultimi.get("extra") or {}
    port = extra.get("port") or {}
    prof = {x.get("id"): x for x in port.get("profili") or []}
    g = port.get("reale_g") or {}
    out = {"PF": {}, "card": []}
    for pid in ("conservativo", "moderato", "aggressivo"):
        p = prof[pid]
        tot, oos = p["stat_eur"]["totale"], p["stat_eur"]["oos"]
        b = p["bench_p"]
        bdd = b["stat"]["totale"]["maxdd"]
        curva = [c[1] for c in p["curva"] if c[1]]
        passo = max(1, len(curva) // 160)
        cc = curva[::passo] + ([curva[-1]] if (len(curva) - 1) % passo else [])
        v = {"nome": p["nome"], "rischio": p.get("rischio") or "", "fin": _mig(10000 * (1 + tot["totale"] / 100)),
             "tot": _pc(tot["totale"], 0), "cagr": _pc(tot["cagr"]), "dd": _pc(tot["maxdd"]),
             "bdd": f"{b['corto']}: {_pc(bdd)}", "bcorto": b["corto"], "bddv": bdd, "ddv": tot["maxdd"],
             "mp": f"{round(tot['mesi_pos'])}%", "oos": _pc(oos["cagr"]), "c": [round(x, 2) for x in cc]}
        if len(cc) < 20:
            return None
        out["PF"][pid] = {k: v[k] for k in ("fin", "tot", "cagr", "dd", "bdd", "mp", "c")}
        out["card"].append((pid, v))
    out["reg"] = [(prof[k]["nome"], g["profili"][k]["r"][-1]) for k in ("conservativo", "moderato", "aggressivo")]
    out["reg"].append(("S&P 500", g["sp"]["r"][-1]))
    out["reg_dal"] = _data_it(g["dal"])
    pr = datetime.strptime(port["prossima"][:10], "%Y-%m-%d")
    out["rot_breve"] = f"{GIORNI_IT[pr.weekday()]} {pr.day:02d}/{pr.month:02d} · 09:00"
    out["rot_giorno"] = f"{pr.day} {MESI_IT[pr.month - 1]}"
    out["dal"], out["oos"] = port["dal"][:4], port["oos_dal"][:4]
    out["n_az"] = _n_aziende(cartella)
    out["n_paesi"] = len((extra.get("paesi") or {}).get("paesi") or [])
    out["n_mercati"] = len([k for k in (dati.get("assets") or {}) if k != "USD"])
    out["foto"] = _foto()
    out["p_mese"] = f"{MENSILE:.2f}".replace(".", ",")
    out["p_anno_mese"] = f"{ANNUALE:.2f}".replace(".", ",")
    out["p_anno"] = f"{round(ANNUALE * 12)}"
    out["risp"] = str(RISP)
    if not out["foto"]:                                       # v9.315 i conteggi non sono piu' in pagina
        return None
    return out


def html_home(ultimi, cartella=None, lang="it"):
    """Home nuova (web/home.html) con i numeri veri. None se un dato manca o il modello non c'e'.
    v9.325 lang="en": stessa pagina in inglese (parti dinamiche qui, testi fissi in vetrina_en.traduci)."""
    from . import vetrina_en as EN
    try:
        v = dati_home(ultimi, cartella)
    except Exception as e:                                    # dato mancante o di forma diversa: home precedente
        log.warning("home nuova non creata (%s: %s): resta la precedente", type(e).__name__, e)
        return None
    if not v:
        log.warning("home nuova non creata: manca un dato, resta la precedente")
        return None
    try:
        with open(os.path.join(WEB_DIR, "home.html"), encoding="utf-8") as f:
            modello = f.read()
    except OSError:
        return None
    m = next(x for k, x in v["card"] if k == "moderato")
    dati, extra = ultimi.get("data") or {}, ultimi.get("extra") or {}
    cand = _candele()
    carte = ""
    colori = {"conservativo": "#2ee6c9", "moderato": "#5b9bff", "aggressivo": "#b46cff"}
    # barre del drawdown in scala comune ai 3 profili: il drawdown piu' profondo (di solito un riferimento) e' pieno
    sc = max(max(abs(c["ddv"]), abs(c["bddv"])) for _, c in v["card"]) or 1
    for pid, x in v["card"]:
        carte += (f'<div class="pr rv" style="--c:{colori[pid]}"><div class="pr-h"><b>{escape(x["nome"])}</b>'
                  f'<span>Rischio {escape(x["rischio"].lower())}</span></div>'
                  f'<div class="pr-big up num">{x["cagr"]}</div><small>all\'anno, media dal {v["dal"]}</small>'
                  f'<div class="pr-dd"><div><span>Drawdown massimo</span><b class="down num">{x["dd"]}</b></div>'
                  f'<div class="bar"><i style="transform:scaleX({abs(x["ddv"]) / sc:.2f})"></i></div>'
                  f'<div><span>Riferimento {escape(x["bcorto"])}</span><b class="num">{_pc(x["bddv"])}</b></div>'
                  f'<div class="bar b"><i style="transform:scaleX({abs(x["bddv"]) / sc:.2f})"></i></div></div>'
                  f'<div class="pr-oos">Dal {v["oos"]}, fuori campione: <b>{x["oos"]}</b> l\'anno</div></div>')
    reg = "".join(f'<div><small>{escape(n)}</small><b class="{"down" if r < 0 else "up" if r > 0 else ""} num">'
                  f'{_pc(r)}</b></div>' for n, r in v["reg"])
    anni = int(v["dal"]), datetime.now().year
    asse = "".join(f"<span>{a}</span>" for a in [anni[0] + round((anni[1] - anni[0]) * i / 4) for i in range(4)]) + "<span>oggi</span>"
    en = lang == "en"
    if en:                                                    # v9.325 date e numeri delle parti dinamiche in inglese
        pt = (ultimi.get("extra") or {}).get("port") or {}
        v["reg_dal"] = EN.data_en(datetime.strptime(pt["reale_g"]["dal"][:10], "%Y-%m-%d"))
        pr = datetime.strptime(pt["prossima"][:10], "%Y-%m-%d")
        v["rot_breve"] = f"{EN.GIORNI_EN[pr.weekday()]} {pr.day} {EN.MESI_EN[pr.month - 1][:3]} · 09:00"
        v["rot_giorno"] = f"{pr.day} {EN.MESI_EN[pr.month - 1]}"
        for k in ("p_mese", "p_anno_mese"):
            v[k] = v[k].replace(",", ".")
        v["PF"] = {p: {k: (EN._numeri(x) if isinstance(x, str) else x) for k, x in d.items()} for p, d in v["PF"].items()}
        modello = (modello.replace("{{P_ANNO_MESE}} €", "€{{P_ANNO_MESE}}").replace("{{P_MESE}} €", "€{{P_MESE}}")
                   .replace("{{P_ANNO}} € all'anno", "€{{P_ANNO}} all'anno"))
    dom_v = {"dal": v["dal"], "oos": v["oos"], "reg_dal": v["reg_dal"], "p_mese": v["p_mese"], "p_anno": v["p_anno"], "prova": PROVA}
    dom = EN.domande(dom_v) if en else _domande_home(dom_v)
    faq = "".join(f"<details><summary>{escape(q)}</summary><p>{escape(a)}</p></details>" for q, a in dom)
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": "Organization", "@id": "https://edgevalor.com/#org", "name": "EdgeValor", "alternateName": "Edge Valor",
         "url": "https://edgevalor.com/", "logo": "https://edgevalor.com/icona-192.png", "foundingDate": "2026",
         "founder": {"@id": "https://edgevalor.com/#fondatore"},
         "sameAs": [TELEGRAM_CANALE, "https://www.trustpilot.com/review/edgevalor.com"],
         "description": ("Terminale italiano di analisi quantitativa dei mercati finanziari, fondato da Yahya Allouchi, "
                         "a finalità educativa e informativa: portafogli modello con ISIN, azionario globale, macro, paesi "
                         f"e report COT, con regole provate sui dati dal {v['dal']}. Non è un intermediario e non gestisce denaro.")},
        {"@type": "Person", "@id": "https://edgevalor.com/#fondatore", "name": "Yahya Allouchi",
         "jobTitle": "Fondatore di EdgeValor", "worksFor": {"@id": "https://edgevalor.com/#org"},
         "description": "Fondatore di EdgeValor. Studia i mercati finanziari dal 2019: analisi quantitativa, dati macroeconomici e gestione del rischio.",
         "knowsAbout": ["analisi quantitativa", "mercati finanziari", "portafogli modello", "report COT", "macroeconomia"]},
        {"@type": "WebSite", "@id": "https://edgevalor.com/#sito", "name": "EdgeValor", "url": "https://edgevalor.com/",
         "inLanguage": "it", "publisher": {"@id": "https://edgevalor.com/#org"}},
        {"@type": "SoftwareApplication", "name": "EdgeValor", "applicationCategory": "FinanceApplication",
         "operatingSystem": "Web", "inLanguage": ["it", "en"], "publisher": {"@id": "https://edgevalor.com/#org"},
         "offers": [{"@type": "Offer", "name": "Basic", "price": "0", "priceCurrency": "EUR"},
                    {"@type": "Offer", "name": "Premium mensile", "price": f"{float(v['p_mese'].replace(',', '.')):.2f}", "priceCurrency": "EUR"},
                    {"@type": "Offer", "name": "Premium annuale", "price": f"{float(v['p_anno']):.2f}", "priceCurrency": "EUR"}]},
        {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}}
                                             for q, a in dom]}]}
    valori = {
        "{{LD}}": json.dumps(ld, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/"),
        "{{PF_JSON}}": json.dumps(v["PF"], ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/"),
        "{{PROFILI_HTML}}": carte, "{{REG_HTML}}": reg, "{{FAQ_HTML}}": faq, "{{ASSE}}": asse,
        # v9.315 grafico (sezione intera, "" se le candele non si leggono), mercati COT estremi, carburanti
        "{{GRAFICO_HTML}}": (grafico_html(cand, _evento(extra.get("agenda"), lang)) if cand else ""),
        "{{COT_HTML}}": _cot_righe(dati, lang), "{{CARB_HTML}}": _carb_html(extra.get("cv")), "{{HREFLANG}}": EN.hreflang(),
        "{{M_FIN}}": m["fin"], "{{M_TOT}}": m["tot"], "{{M_CAGR}}": m["cagr"], "{{M_DD}}": m["dd"], "{{M_BDD}}": m["bdd"],
        "{{M_MP}}": m["mp"], "{{BT_DAL}}": v["dal"], "{{OOS_DAL}}": v["oos"], "{{REG_DAL}}": v["reg_dal"],
        "{{ROT_BREVE}}": v["rot_breve"], "{{ROT_GIORNO}}": v["rot_giorno"],
        "{{N_AZIENDE}}": f"{v['n_az']:,}".replace(",", "."), "{{N_PAESI}}": str(v["n_paesi"]), "{{N_MERCATI}}": str(v["n_mercati"]),
        "{{P_MESE}}": v["p_mese"], "{{P_ANNO_MESE}}": v["p_anno_mese"], "{{P_ANNO}}": v["p_anno"], "{{RISP}}": v["risp"],
        "{{PROVA}}": str(PROVA), "{{FOTO}}": v["foto"], "{{TELEGRAM}}": TELEGRAM_CANALE, "{{ICONE}}": ICONE_HEAD,
        "{{STATISTICHE}}": pagina.statistiche(), "{{ANNO}}": str(datetime.now().year),
        "{{CAMPAGNA}}": "" if en else campagne.striscia(campagne.in_vista()) + campagne.finestra(campagne.in_vista()),
    }
    for k, x in valori.items():
        modello = modello.replace(k, x)
    if "{{" in modello:                                       # segnaposto dimenticato: meglio la home precedente
        log.warning("home nuova non creata: segnaposto non sostituito %s", re.findall(r"\{\{[A-Z_]+\}\}", modello)[:3])
        return None
    return EN.traduci(modello) if en else modello


# --------------------------------------------------------------------------- v9.315 HOME v3: grafico, COT, carburanti
# Ya, 09/12/2026: al posto del blocco "Meno drawdown" (doppione dell'apertura) il NOSTRO grafico (candele vere di
# EUR/USD, linea tratteggiata di un alert, prossimo dato ad alto impatto dell'agenda) e 5 tessere snelle.
GRAF_SIMBOLO, GRAF_NOME, GRAF_N = "EURUSD.FOREX", "EUR/USD", 80
CAMPANA = ('<svg viewBox="0 0 24 24"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/>'
           '<path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/></svg>')


def _candele(timeout=20):
    """Ultime GRAF_N candele giornaliere [data, apertura, massimo, minimo, chiusura] dal ramo "orari" (solo sul sito
    vero, serve GITHUB_REPOSITORY). In prova: variabile PROVA_CANDELE = file JSON locale. None se non si leggono."""
    try:
        prova = os.environ.get("PROVA_CANDELE")
        if prova:
            with open(prova, encoding="utf-8") as f:
                d = json.load(f)
        else:
            repo = os.environ.get("GITHUB_REPOSITORY")
            if not repo:
                return None
            url = f"https://raw.githubusercontent.com/{repo}/orari/pubblico/d1/{GRAF_SIMBOLO}.json"
            req = urllib.request.Request(url, headers={"User-Agent": "edgevalor/vetrina"})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                d = json.load(r)
        c = [x for x in d.get("d") or [] if len(x) >= 5 and all(v for v in x[1:5])][-GRAF_N:]
        return c if len(c) >= 30 else None
    except Exception as e:                            # rete o formato: la sezione del grafico non si mostra
        log.warning("landing: candele del grafico non lette (%s)", type(e).__name__)
        return None


def _evento(agenda, lang="it"):
    """Prossimo dato ad alto impatto su dollaro o euro (agenda.py): "Fed · oggi 20:00", "CPI USA · gio 14:30"."""
    from zoneinfo import ZoneInfo
    roma = ZoneInfo("Europe/Rome")
    ora = datetime.now(timezone.utc)
    prossimi = sorted((e for e in (agenda or {}).get("eventi") or []
                       if e.get("utc") and not e.get("uscito") and e.get("impatto") == "high"
                       and e.get("valuta") in ("USD", "EUR")), key=lambda e: e["utc"])
    for e in prossimi:
        t = datetime.strptime(e["utc"], "%Y-%m-%dT%H:%MZ").replace(tzinfo=timezone.utc)
        if t <= ora:
            continue
        r, oggi = t.astimezone(roma), ora.astimezone(roma).date()
        if lang == "en":                                  # v9.325 versione inglese della home
            from .vetrina_en import EVENTI_EN, GIORNI_EN
            giorno = "today" if r.date() == oggi else GIORNI_EN[r.weekday()]
            nome = EVENTI_EN.get(e.get("codice"), "")
        else:
            giorno = "oggi" if r.date() == oggi else GIORNI_IT[r.weekday()]
            nome = re.sub(r"\s*\(.*\)$", "", e.get("nome") or "").strip()
        return f"{nome} · {giorno} {r:%H:%M}" if nome else None
    return None


def grafico_html(candele, evento=None):
    """Sezione "Il grafico": SVG disegnato qui (niente librerie), stessi colori del terminale."""
    W, H, T, B = 940, 300, 14, 286
    ult = candele[-1][4]
    alert = round(ult * 1.0075 / 0.0005) * 0.0005                 # livello d'esempio poco sopra il prezzo
    lo = min(x[3] for x in candele) - 0.002
    hi = max(max(x[2] for x in candele), alert) + 0.002
    Y = lambda v: T + (hi - v) / (hi - lo) * (B - T)
    f4 = lambda v: f"{v:.4f}".replace(".", ",")
    n, cw = len(candele), W / len(candele)
    svg = ""
    for k in range(5):
        v = lo + (hi - lo) * k / 4
        svg += (f'<line x1="0" x2="{W}" y1="{Y(v):.1f}" y2="{Y(v):.1f}" class="cg"/>'
                f'<text x="{W + 10}" y="{Y(v) + 4:.1f}" class="ca">{f4(v)}</text>')
    for i, (_, o, h, l, c) in enumerate(candele):
        x, cl = i * cw + cw / 2, ("su" if c >= o else "gi")
        y1, y2 = Y(max(o, c)), Y(min(o, c))
        svg += (f'<line x1="{x:.1f}" x2="{x:.1f}" y1="{Y(h):.1f}" y2="{Y(l):.1f}" class="w {cl}"/>'
                f'<rect x="{x - cw * .32:.1f}" y="{y1:.1f}" width="{cw * .64:.1f}" height="{max(1, y2 - y1):.1f}" rx="1" class="{cl}"/>')
    xe = (n - 1) * cw + cw / 2
    svg += (f'<line x1="0" x2="{W}" y1="{Y(alert):.1f}" y2="{Y(alert):.1f}" class="al"/>'
            f'<line x1="0" x2="{W}" y1="{Y(ult):.1f}" y2="{Y(ult):.1f}" class="lp"/>')
    ev = ""
    if evento:
        svg += f'<line x1="{xe:.1f}" x2="{xe:.1f}" y1="{T}" y2="{B}" class="ev"/>'
        ev = f'<span class="gr-ev" style="left:{xe / 1010 * 100:.2f}%">{escape(evento)}</span>'
    return f"""<!-- IL GRAFICO EDGEVALOR: candele vere ({GRAF_NOME} giornaliero), alert tratteggiato, prossimo dato in agenda -->
<section id="grafico" style="padding-top:0" data-ev-vista="grafico"><div class="box">
 <span class="eti">Il grafico</span>
 <h2>Vuoi approfondire? C'è il terminale completo.</h2>
 <p class="sub">Il nostro grafico su ogni mercato: candele giornaliere, settimanali e mensili, indicatori a scelta e alert con un tocco.</p>
 <div class="gr rv">
  <div class="gr-bar"><div class="gr-tit"><b>{GRAF_NOME}</b><span class="num">{f4(ult)}</span></div>
   <div class="gr-tf"><button class="on">G</button><button>S</button><button>M</button></div>
   <div class="gr-az"><span class="gr-b">Indicatori</span><span class="gr-b acc">{CAMPANA}Alert</span></div></div>
  <div class="gr-c"><svg viewBox="0 0 1010 {H}" preserveAspectRatio="none" aria-label="Grafico {GRAF_NOME} giornaliero con un alert">{svg}</svg>
   <span class="gr-al" style="top:{Y(alert) / H * 100:.2f}%">{CAMPANA}{f4(alert)}</span>
   <span class="gr-lp num" style="top:{Y(ult) / H * 100:.2f}%">{f4(ult)}</span>{ev}</div>
  <div class="gr-pie"><span>{CAMPANA}Alert sul prezzo</span><span><svg viewBox="0 0 24 24"><path d="M12 3v18M5 8h14M7 16h10"/></svg>Notizie sul grafico</span><span><svg viewBox="0 0 24 24"><path d="M5 4h14v16l-7-4-7 4z"/></svg>Profili salvati</span></div>
 </div>
</div></section>
"""


def _cot_righe(dati, lang="it"):
    """I 3 mercati con il posizionamento degli speculatori piu' estremo (indice COT lontano da 50), come nella Dashboard."""
    a = [x for k, x in (dati.get("assets") or {}).items() if k != "USD" and x.get("idx") is not None]
    a.sort(key=lambda x: -abs(x["idx"] - 50))
    nome = (lambda x: x.get("name") or x.get("it") or "") if lang == "en" else (lambda x: x.get("it") or x.get("name") or "")
    return "".join(f'<div><span>{escape(nome(x))}</span>'
                   + ('<em class="lo">&#9650; Long</em>' if x["idx"] >= 50 else '<em class="sh">&#9660; Short</em>') + "</div>"
                   for x in a[:3] if x.get("it") or x.get("name"))


def _carb_html(cv):
    """Benzina e gasolio in Italia (costo_vita.py), euro al litro. "" se mancano: la tessera resta senza numeri."""
    c = (cv or {}).get("carb") or {}
    try:
        b, g = c["b"]["p"], c["g"]["p"]
    except (KeyError, TypeError):
        return ""
    e = lambda v: f"{v:.3f}".replace(".", ",") + " €"
    return (f'<div class="pa2-n"><div><small>Benzina</small><b class="num">{e(b)}</b></div>'
            f'<div><small>Gasolio</small><b class="num">{e(g)}</b></div></div>')


def legale():
    """Pagina delle NOTE LEGALI (web/legale.html -> /legale/): titolare e contatti da config, statistiche anonime."""
    titolare = (f"un servizio gestito da {escape(TITOLARE)}" if TITOLARE else
                "un servizio indipendente di analisi quantitativa dei mercati finanziari")
    if CONTATTO_EMAIL:
        contatti = (f'Per segnalazioni, richieste di autorizzazione e comunicazioni: '
                    f'<a href="mailto:{escape(CONTATTO_EMAIL)}">{escape(CONTATTO_EMAIL)}</a>.')
    else:
        contatti = (f'Per segnalazioni, richieste di autorizzazione e comunicazioni scrivi tramite il canale Telegram '
                    f'<a href="{escape(TELEGRAM_CANALE)}" target="_blank" rel="noopener">EdgeValor</a>.')
    valori = {"{{FAVICON}}": FAVICON_URL, "{{ICONE}}": ICONE_HEAD, "{{TELEGRAM}}": TELEGRAM_CANALE, "{{STATISTICHE}}": pagina.statistiche(),
              "{{DATA}}": datetime.now().strftime("%d/%m/%Y"), "{{ANNO}}": str(datetime.now().year),
              "{{TITOLARE}}": titolare, "{{CONTATTI}}": contatti}
    with open(os.path.join(WEB_DIR, "legale.html"), encoding="utf-8") as f:
        pagina_html = f.read()
    for k, v in valori.items():
        pagina_html = pagina_html.replace(k, v)
    return pagina_html


def crea(cartella):
    """Scrive cartella/index.html (la landing). Chiamata da main.py solo in modalita' sito, dopo il terminale."""
    if not pagina.ULTIMI.get("data"):
        log.warning("landing page non aggiornata: mancano i dati della dashboard")
        return None
    f = os.path.join(cartella, "index.html")
    home = html(pagina.ULTIMI, cartella)            # home precedente: resta la CORNICE delle pagine interne qui sotto
    nuova = html_home(pagina.ULTIMI, cartella)      # v9.313 home nuova (None se manca un dato: si usa la precedente)
    with open(f, "w", encoding="utf-8") as fh:
        fh.write(nuova or home)
    # v9.325 HOME IN INGLESE (edgevalor.com/en/): solo se c'e' la home nuova e la traduzione e' completa
    en = None
    if nuova:
        try:
            en = html_home(pagina.ULTIMI, cartella, lang="en")
        except Exception as e:
            log.warning("landing inglese non creata (%s: %s)", type(e).__name__, e)
    if en:
        os.makedirs(os.path.join(cartella, "en"), exist_ok=True)
        with open(os.path.join(cartella, "en", "index.html"), "w", encoding="utf-8") as fh:
            fh.write(en)
    # v8.07 pagine pubbliche vere (prezzi, accedi, metodo, domande): servono a Google per le sotto-voci del risultato
    from . import pagine_pubbliche
    altre = pagine_pubbliche.crea(cartella, home)
    # v8.39 archivio pubblico dei report COT: la settimana nuova si salva nel ramo "storico" (solo su GitHub), poi le pagine
    try:
        from . import archivio_cot
        if os.environ.get("GITHUB_ACTIONS"):
            archivio_cot.salva(pagina.ULTIMI.get("data") or {})
        altre += archivio_cot.crea(cartella, home)
    except Exception as e:
        log.warning("archivio COT non creato (%s: %s)", type(e).__name__, e)
    # v9.25 immagini di testa delle email delle campagne (servite da edgevalor.com/email/, le usa la funzione
    # email-campagne di Supabase). Servono Pillow e il font Inter (workflow sito.yml); se mancano il sito esce lo stesso.
    try:
        from . import email_campagne_img
        email_campagne_img.crea_tutte(cartella)
    except Exception as e:
        log.warning("immagini delle email non create (%s: %s)", type(e).__name__, e)
    # v9.40 card di anteprima del sito (og:image, edgevalor.com/anteprima.jpg): marchio riconoscibile quando il link
    #       viene condiviso. Stessi requisiti delle immagini delle email (Pillow + Inter); se mancano il sito esce lo stesso.
    try:
        from . import social_img
        social_img.crea(cartella)
    except Exception as e:
        log.warning("anteprima del sito non creata (%s: %s)", type(e).__name__, e)
    # v8.06 icona del sito come file (per Google: favicon nei risultati e logo dell'organizzazione)
    with open(os.path.join(cartella, "favicon.svg"), "w", encoding="utf-8", newline="\n") as fh:
        fh.write(FAVICON_SVG)
    for nome, b64 in ICONE.items():                     # v8.16 icone PNG/ICO (decodificate dal base64 qui sopra)
        with open(os.path.join(cartella, nome), "wb") as fh:
            fh.write(base64.b64decode(b64))
    # note legali in /legale/ (pagina fissa, indipendente dai dati)
    os.makedirs(os.path.join(cartella, "legale"), exist_ok=True)
    with open(os.path.join(cartella, "legale", "index.html"), "w", encoding="utf-8") as fh:
        fh.write(legale())
    # v7.89 FARSI TROVARE SU GOOGLE: robots.txt (cosa indicizzare) e sitemap.xml (elenco delle pagine pubbliche).
    # Il terminale (/terminale/) e' dietro l'accesso: non serve indicizzarlo.
    oggi = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    with open(os.path.join(cartella, "robots.txt"), "w", encoding="utf-8", newline="\n") as fh:
        fh.write("User-agent: *\nAllow: /\nDisallow: /terminale/\n\nSitemap: " + SITO_PUBBLICO + "sitemap.xml\n")
    pagine = [(SITO_PUBBLICO, "1.0")] + ([(SITO_PUBBLICO + "en/", "0.9")] if en else []) + [(u, "0.8") for u in altre] + [(SITO_PUBBLICO + "legale/", "0.3")]
    with open(os.path.join(cartella, "sitemap.xml"), "w", encoding="utf-8", newline="\n") as fh:
        fh.write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
                 "".join(f"  <url><loc>{u}</loc><lastmod>{oggi}</lastmod><priority>{p}</priority></url>\n" for u, p in pagine) +
                 "</urlset>\n")
    # v9.69 INDEXNOW (indexnow.py): file della chiave nel sito + una segnalazione al giorno a Bing e agli altri motori
    # (da li' pescano anche diversi assistenti AI). Mai bloccante.
    try:
        from . import indexnow, storico as _sto
        indexnow.scrivi_chiave(cartella)
        indexnow.segnala([u for u, _ in pagine], _sto.CARTELLA)
    except Exception as e:
        log.warning("IndexNow non eseguito (%s: %s)", type(e).__name__, e)
    # v7.94 llms.txt: presentazione in testo semplice per gli assistenti AI (ChatGPT, Claude, Perplexity, Gemini...),
    # che lo leggono per spiegare cos'e' il sito e chi l'ha fondato. Solo informazioni pubbliche, mai email private.
    with open(os.path.join(cartella, "llms.txt"), "w", encoding="utf-8", newline="\n") as fh:
        fh.write(LLMS.replace("{PROVA}", str(PROVA)))
    log.info("Landing page creata: %s", f)
    return f


LLMS = """# EdgeValor

> EdgeValor (edgevalor.com) e' un terminale italiano di analisi dei mercati finanziari, fondato da Yahya Allouchi.
> Trasforma dati pubblici in informazioni pronte all'uso con un approccio di analisi quantitativa: ogni indicatore
> e' provato sullo storico e resta nel terminale solo se ha un vantaggio statistico (l'"edge").

## Fondatore
- Yahya Allouchi, fondatore di EdgeValor. Studia i mercati finanziari dal 2019: analisi quantitativa, dati
  macroeconomici, cicli economici, diversificazione e gestione del rischio.

## Cosa offre il terminale
- Portafogli modello (Conservativo, Moderato, Aggressivo) provati dal 2006, con controllo mensile e drawdown sempre visibile.
- Clima di mercato e fase delle grandi economie; posizionamento dei grandi operatori (report COT della CFTC).
- Azionario per settore, schede delle aziende, stagionalita' degli strumenti.
- Scheda Bitcoin: bussola macro (condizioni finanziarie, dollaro, credito) e termometro del sentiment.
- Piano Basic e Premium, con {PROVA} giorni di prova; canale Telegram pubblico con le analisi settimanali.

## Fonti dei dati
CFTC, Federal Reserve (FRED), Banca Centrale Europea, Fondo Monetario Internazionale, prezzi di borsa da fornitori di dati di mercato.

## Avvertenza
Contenuti con finalita' educative e informative: non e' consulenza finanziaria personalizzata.

## Link
- Sito: https://edgevalor.com/
- Note legali e fonti: https://edgevalor.com/legale/
"""
