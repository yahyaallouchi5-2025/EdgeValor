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
# v9.391 icone grandi del logo EV per l'app installata (manifest del terminale e iPhone). Nomi NUOVI apposta: Android e
#   Windows aggiornano l'icona dell'app gia' installata quando nel manifest cambia il file; "mask" = logo dentro l'area
#   sicura su fondo pieno (Android ritaglia l'icona in cerchio o goccia senza tagliare il logo).
ICONE = {"icona-512.png": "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",
         "icona-mask-512.png": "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",
         "favicon-48.png": "iVBORw0KGgoAAAANSUhEUgAAADAAAAAwCAMAAABg3Am1AAABgFBMVEULFCZPt+sAAABC1NZVqPVJxOJGy9xam/4+4M4sZ4c+3c8bQ1gSJjstdIwZNU4uhZRFqdMmdX0jSGo6ha1EmctGtdYWKkQjVW8uXIgmaHo3eqRbm/9Pt+seRmBbm/9bmv8iO2Q8kLc6orY+4M9RiuRTq/FOuepGzN0aU1o5YqMrk486zME/4M8+4NBGeMdFjMpbm/9SrvJPuulMy91Iyt9Gyd1KwuNMwOZIxeI/nsAvo501vLE5zL872Ng/3c89384+384+39A9388549U+4M8+4M9BcLpVnv9Sr/FAv+pTsfBTsPFRtO5A379V1NRmmf8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADgh74yAAAAgHRSTlP//gD//v7+/f3//v////////////////////9Qbf+Pyv///5P/C47O/////010//9xy0wPT5ZJcYz/////DTVYeJHIEr7Z/xWWDDS80AgGCgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAG7W7O8AAAKASURBVHjajZZnf9owEMZPIG9jCGADgQIJhaRJ2zQ7nene4/t/m95pWPKI4XkD5vf8uaGTZGhpfbpfffRJYRi2jVzXPbq+usxtoD7ffvCVKn6U49z9KAJP/SY/Ao5zYwPvhfXkOIEaJVE3JeLWACu0v5lAgyaIsI0GnqH/FWzRAWNsJgHKvwtb1UHigoA/6D+BHTRAYo0AJvQadtKQkoIWBjjeDehjiBa88/1T+RztKXUOu7FtjEeq3T3GfsJKV9wtrJftR1+g697AZ9+PxNNpYX1Hxfb05BIy9gu++L78vTgPVp8xABvKr4ydQ1gB5Pjk/gj9KiVgnINvA3tyDmjcIrv9TDWBCyA0QEdWSeOZ50T+A7CAsALAIc5mqjwjAkYWENYAE5rmyAwdgwLQrgAxATKnmPz7BaBtAFcBVk4BAY9soG0A7H4URYnKSdp6+apVAb1/U5GTTCSxFqEMmO2OPXmJvlSNBUsaAEcBOnVuxqIWEP6eaQ7tADZuAHTRYncxLsaCxw8CjmPKEzmJAAOwAc8CHBsQOVEFvG8DngU4BUDkRH5ub1ZPAG4tECj/fgVw6wGZE+dJGXAfACgn9A+hEZB5s0GGz2Py86ACHLlurAGmRbaM/Dyz/ZnnLQiQ05sav9wAZ+g/Kx59BFy7Tic/frRE7/vlkuGJ583hSg4PnSeB0ljZ+uPSjfTY86bw12zfbVpizWto3eUhtgkDzPG4v8QQg138XzHAP7qybrCfne1+rNibykvxtjTEtXqO/hf62t3Q0dBY+RLzxwLyi30mBiKIsjpzthzT34v/z18dLvSS8YI8S9Piy0lr9rvJv5iW32ZQ69n38zr/Yj79Zlz/AbkHKgqis2OsAAAAAElFTkSuQmCC",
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



# --------------------------------------------------------------------------- v9.499 FONDO PAGINA UNICO
# Ya, 20/12/2026: "guarda il fondo pagina di TradingView... pian pianino dobbiamo arrivare a fare uguale". Una sola fonte
# per la home (web/home.html), la cornice delle pagine interne (web/landing.html -> prezzi, faq, metodo, idee...) e la
# home inglese (vetrina_en traduce i testi). Gruppi con titolo grigio piccolo in maiuscolo e collegamenti uno per riga,
# SOLO verso pagine che esistono (un link a una pagina vuota fa piu' danno che non averlo). Telegram resta (lo gestisce
# Ya a mano). Le regole CSS stanno qui dentro (classe .pd) e vincono su quelle vecchie dei due modelli.
# Si mette con il segnaposto {{PIEDE}}: va sostituito PRIMA di {{TELEGRAM}} e {{ANNO}} (che ci sono dentro).
PIEDE = """<footer class="pd"><style>
footer.pd .box>.pdg{display:grid;grid-template-columns:1.4fr 1fr 1fr 1.2fr;gap:36px;align-items:start}
footer.pd .pdb p{margin:14px 0 0;max-width:330px;line-height:1.6;color:var(--mute);font-size:14px}
footer.pd .pdlogo{display:inline-flex;align-items:center;gap:10px;text-decoration:none;color:var(--ink);font:800 19px "Inter",system-ui;letter-spacing:-.3px}
footer.pd .pdlogo svg{width:32px;height:32px;flex:none}footer.pd .pdlogo b{font:inherit}footer.pd .pdlogo b span{color:var(--acc,#2ec4b6)}
footer.pd nav{display:flex;flex-direction:column;gap:0}
footer.pd h4{margin:0 0 14px;font:700 12px "Inter",system-ui;letter-spacing:1.3px;text-transform:uppercase;color:var(--mute)}
footer.pd nav a{display:block;padding:5px 0;color:var(--ink2,#c9d4e8);text-decoration:none;font-size:15px;line-height:1.35;transition:color .15s}
footer.pd nav a:hover,footer.pd nav a:focus-visible{color:var(--acc,#2ec4b6)}
footer.pd .soc{margin:36px 0 0}
footer.pd .pdf{display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px;margin-top:28px;padding-top:22px;border-top:1px solid var(--line,rgba(27,50,96,.7));font-size:13px;color:var(--mute)}
footer.pd .pdf a{color:var(--ink2,#c9d4e8);text-decoration:none}footer.pd .pdf a:hover{color:var(--acc,#2ec4b6)}
footer.pd .pdv{margin:18px 0 0;font-size:12px;line-height:1.6;color:#6d7d99;max-width:1000px}
footer.pd .pdv b{color:var(--mute);letter-spacing:.4px}
@media (max-width:900px){footer.pd .box>.pdg{grid-template-columns:1fr 1fr;gap:28px 20px}footer.pd .pdb{grid-column:1/-1}}
</style><div class="box">
 <div class="pdg">
  <div class="pdb"><a class="pdlogo" href="/" aria-label="EdgeValor"><svg viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="evgpd" gradientUnits="userSpaceOnUse" x1="6" y1="6" x2="26" y2="26"><stop offset="0" stop-color="#3ee0cf"/><stop offset="1" stop-color="#5b9bff"/></linearGradient></defs><rect x="1" y="1" width="30" height="30" rx="9" fill="#0b1426" stroke="url(#evgpd)" stroke-width="2"/><g fill="none" stroke="url(#evgpd)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M14 8.5H7.5V23.5H13"/><path d="M7.5 16H11.5"/><path d="M14 8.5L19 23.5L24.5 8.5"/></g></svg><b>Edge<span>Valor</span></b></a>
   <p>Analisi quantitativa dei mercati: portafogli modello, azionario, macro, paesi e report COT. Dati, non opinioni.</p></div>
  <nav aria-label="Prodotto"><h4>Prodotto</h4><a href="/terminale/" data-ev="footer_terminale">Il terminale</a><a href="/prezzi/">Prezzi</a><a href="/metodo/">Il metodo</a><a href="/cot/">Report COT settimanali</a></nav>
  <nav aria-label="Società"><h4>Società</h4><a href="/chi-siamo/">Chi siamo</a><a href="/faq/">Domande frequenti</a><a href="/legale/#contatti">Contatti</a><a href="/legale/#fonti">Fonti dei dati</a><a href="https://www.trustpilot.com/review/edgevalor.com" target="_blank" rel="noopener" data-ev="footer_trustpilot">Recensioni su Trustpilot</a></nav>
  <nav aria-label="Politiche e sicurezza"><h4>Politiche e sicurezza</h4><a href="/legale/#termini">Termini di utilizzo</a><a href="/legale/#rischi">Avvertenze sui rischi</a><a href="/legale/#privacy">Privacy e statistiche</a><a href="/legale/#diritti">Diritto d'autore</a><a href="/stato/" data-ev="footer_stato">Stato dei servizi</a></nav>
 </div>
 <div class="soc"><span>Seguici</span>
  <a class="ig" href="https://www.instagram.com/edgevalor/" target="_blank" rel="noopener" aria-label="EdgeValor su Instagram" data-ev="footer_instagram"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.3" cy="6.7" r="1.1" class="pt"/></svg>Instagram <b>@edgevalor</b></a>
  <a class="tg" href="{{TELEGRAM}}" target="_blank" rel="noopener" aria-label="Canale Telegram di EdgeValor" data-ev="footer_telegram"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 4 3 11.2l5.6 2.1L18 7l-7.2 7.6.1 5.4 3.1-3.6 4.6 3.4z"/></svg>Telegram</a></div>
 <div class="pdf"><span>© {{ANNO}} EdgeValor · Tutti i diritti riservati</span><a href="/en/" hreflang="en" lang="en">English</a></div>
 <p class="pdv"><b>AVVERTENZA E RISCHIO DI INVESTIMENTO</b><br>EdgeValor è una piattaforma a finalità esclusivamente educativa e informativa, dedicata allo studio e all’analisi dei mercati finanziari. Non è un intermediario finanziario né un prestatore di servizi di investimento. Le informazioni, le analisi, gli indicatori, i segnali, i punteggi e le elaborazioni statistiche presenti sulla piattaforma non costituiscono consulenza finanziaria, raccomandazioni personalizzate o sollecitazioni all’investimento. I modelli e le elaborazioni hanno natura statistica e non garantiscono risultati futuri. Le performance passate non sono indicative di quelle future. Investire comporta il rischio di perdere parte o tutto il capitale. Nel caso di strumenti a leva, futures, forex e CFD, le perdite possono anche superare il capitale inizialmente investito. Ogni decisione di investimento deve essere valutata autonomamente dall’utente, che ne assume la piena responsabilità.</p>
</div></footer>"""

def html(ultimi, cartella=None):
    """Pagina completa a partire dai dati dell'ultima dashboard (pagina.ULTIMI). cartella = cartella del sito
    (serve solo all'anteprima delle azioni, che legge azioni/top.json)."""
    dati = ultimi.get("data") or {}
    attivi, _ = riepilogo.segnali(dati)
    mercati = [k for k, a in (dati.get("assets") or {}).items() if k != "USD"]   # USD composito: non e' un future
    dal = (ultimi.get("bt_dal") or "")[:4]
    valori = {
        "{{PIEDE}}": PIEDE,                          # v9.499 prima di TELEGRAM e ANNO (sono dentro)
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
    out["p_giorno"] = f"{ANNUALE * 12 / 365:.2f}".replace(".", ",")   # v9.528 (Ya) prezzo al giorno del piano annuale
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
        for k in ("p_mese", "p_anno_mese", "p_giorno"):
            v[k] = v[k].replace(",", ".")
        v["PF"] = {p: {k: (EN._numeri(x) if isinstance(x, str) else x) for k, x in d.items()} for p, d in v["PF"].items()}
        modello = (modello.replace("{{P_ANNO_MESE}} €", "€{{P_ANNO_MESE}}").replace("{{P_MESE}} €", "€{{P_MESE}}")
                   .replace("{{P_ANNO}} € all'anno", "€{{P_ANNO}} all'anno")
                   .replace("{{P_GIORNO}} € al giorno", "€{{P_GIORNO}} a day"))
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
        "{{PIEDE}}": PIEDE,                          # v9.499 fondo pagina unico (prima di TELEGRAM e ANNO)
        "{{LD}}": json.dumps(ld, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/"),
        "{{PF_JSON}}": json.dumps(v["PF"], ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/"),
        "{{PROFILI_HTML}}": carte, "{{REG_HTML}}": reg, "{{FAQ_HTML}}": faq, "{{ASSE}}": asse,
        # v9.315 grafico (sezione intera, "" se le candele non si leggono), mercati COT estremi, carburanti
        # v9.433 + scheda "Un'azione" (vetrina_azione.py): candele vere, conti E, ventaglio Range 5G e Sinewave
        # v9.469 al posto del grafico disegnato c'e' il video del simulatore (grafico_html resta per le prove)
        "{{SIM_HTML}}": simulatore_html(lang) + disegno_html(lang),      # v9.511 sotto il simulatore, la sezione del grafico
        "{{VIDEO_HTML}}": video_html(lang),
        "{{COT_HTML}}": _cot_righe(dati, lang), "{{CARB_HTML}}": _carb_html(extra.get("cv")), "{{HREFLANG}}": EN.hreflang(),
        "{{M_FIN}}": m["fin"], "{{M_TOT}}": m["tot"], "{{M_CAGR}}": m["cagr"], "{{M_DD}}": m["dd"], "{{M_BDD}}": m["bdd"],
        "{{M_MP}}": m["mp"], "{{BT_DAL}}": v["dal"], "{{OOS_DAL}}": v["oos"], "{{REG_DAL}}": v["reg_dal"],
        "{{ROT_BREVE}}": v["rot_breve"], "{{ROT_GIORNO}}": v["rot_giorno"],
        "{{N_AZIENDE}}": f"{v['n_az']:,}".replace(",", "."), "{{N_PAESI}}": str(v["n_paesi"]), "{{N_MERCATI}}": str(v["n_mercati"]),
        "{{P_MESE}}": v["p_mese"], "{{P_ANNO_MESE}}": v["p_anno_mese"], "{{P_ANNO}}": v["p_anno"], "{{P_GIORNO}}": v["p_giorno"], "{{RISP}}": v["risp"],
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


def _azione(lang):
    from . import vetrina_azione
    return vetrina_azione.html(lang)


# v9.433 VIDEO DEL TERMINALE (Ya, 16/12/2026: "pubblicare il reel sulla landing, integrato"): il file lo carica Ya da
#   GitHub in web/media/ (reel-it.mp4, reel-en.mp4: i video non passano dai pacchetti di testo). Senza file niente sezione.
# v9.436 (Ya, 16/12/2026: "implementa quel reel senza musica, facciamo prima") un solo video muto per le due lingue
#   (era reel.mp4, verticale)
# v9.440 (Ya, 17/12/2026: "gestisci") il video sta nello spazio pubblico "media" di Supabase (solo lettura per tutti,
#   caricabile una sola volta): niente file pesanti nel repository. Se un giorno c'e' web/media/<file>, vince quello.
# v9.449 (Ya, 17/12/2026: "applica il reel sul portatile") reel orizzontale 16:10 senza audio, scene: cicli, Bitcoin, COT, long
REEL = {"it": "reel_pc2.mp4", "en": "reel_pc2.mp4"}   # v9.451 scene piu' lunghe (41 s)
REEL_URL = "https://cwwmqujccwzmqougtedh.supabase.co/storage/v1/object/public/media/"


def video_src(f):
    """Indirizzo del video: copia locale del sito se presente, altrimenti Supabase."""
    if os.path.exists(os.path.join(WEB_DIR, "media", f)):
        return "/media/" + f
    return REEL_URL + f


def video_html(lang="it"):
    f = REEL["en" if lang == "en" else "it"]
    src = video_src(f)
    print("[vetrina] video del terminale:", src)
    if lang == "en":
        t = ("In 40 seconds", "See the terminal in action.", "Everything you need to analyse the markets.",
             [("~", "Market cycles", ": Sinewave and Detrend tested on the history of the market you are watching, with the result in front of you."),
              ("₿", "Bitcoin on-chain since 2011", ": halvings, cycles and a ruler to measure every drawdown."),
              ("L", "Long and short on the chart", ": stop, target and how many lots to open.")], "Turn on sound", "Terminal video", "Mute")
    else:
        t = ("In 40 secondi", "Guarda il terminale in azione.", "Tutto quello che ti serve per analizzare i mercati.",
             [("~", "Cicli di mercato", ": Sinewave e Detrend testati sullo storico del mercato che stai guardando, con il risultato sotto gli occhi."),
              ("₿", "Bitcoin on-chain dal 2011", ": halving, cicli e un righello per misurare ogni drawdown."),
              ("L", "Long e short sul grafico", ": stop, obiettivo e quanti lotti aprire.")], "Attiva l'audio", "Video del terminale", "Togli l'audio")
    voci = "".join(f"<li><i>{i}</i><span><b>{escape(b)}</b>{escape(r)}</span></li>" for i, b, r in t[3])
    return f"""<!-- v9.433 VIDEO DEL TERMINALE: parte muto quando si vede, si ferma quando esce dallo schermo -->
<section id="video" class="vsez"><div class="box vd"><div><span class="eti">{t[0]}</span><h2>{t[1]}</h2>
  <p class="sub">{escape(t[2])}</p><ul>{voci}</ul></div>
 <div class="pc rv"><div class="scr"><video muted loop playsinline preload="metadata" aria-label="{t[5]}" src="{src}#t=4"></video></div><div class="base"></div></div></div></section>
"""


# v9.469 SIMULATORE SULLA LANDING (Ya, 18/12/2026: "reel del simulatore al posto di Il grafico"): video registrato sul
#   terminale vero (EUR/USD a schermo intero, replay, pareggio, conto, diario), muto, 16:10, nello spazio "media" di Supabase.
#   Su un tablet (Ya: "potevi usare un tablet"), a specchio (video a sinistra) per non ripetere il portatile della sezione sopra.
# v9.502 (Ya, 20/12/2026: "togli il testo, lascia solo dove clicchi"; "reel simulatore confermo, sostituiscilo") terza
#   versione senza didascalie, solo cursore e clic (zoom compreso), una per lingua: il terminale si vede nella lingua della pagina
REEL_SIM = {"it": "reel_sim3_it.mp4", "en": "reel_sim3_en.mp4"}


def simulatore_html(lang="it"):
    src = video_src(REEL_SIM["en" if lang == "en" else "it"])
    print("[vetrina] video del simulatore:", src)
    if lang == "en":
        t = ("The simulator", "Find your strategy by backtesting.",
             "Analyse and study the markets with EdgeValor. Manage positions and risk on every trade.",
             [("R", "Candle-by-candle replay", ": what comes next stays hidden, as in live trading."),
              ("€", "Capital and risk", ": the simulator sizes the position for you."),
              ("=", "Break-even stop", ": protect the profit with one click."),
              ("%", "Account and journal", ": profit factor, drawdown, streaks, results by month and day. Excel and PDF.")],
             "Simulator video")
    else:
        t = ("Il simulatore", "Trova la tua strategia facendo backtest.",
             "Analizza e studia i mercati con EdgeValor. Gestisci posizioni e rischio per ogni trade.",
             [("R", "Replay candela per candela", ": quello che viene dopo resta nascosto, come dal vivo."),
              ("€", "Capitale e rischio", ": la dimensione della posizione la calcola il simulatore."),
              ("=", "Stop a pareggio", ": proteggi il guadagno con un clic."),
              ("%", "Conto e diario", ": profit factor, drawdown, serie, risultati per mese e giorno. Excel e PDF.")],
             "Video del simulatore")
    voci = "".join(f"<li><i>{i}</i><span><b>{escape(b)}</b>{escape(r)}</span></li>" for i, b, r in t[3])
    return f"""<!-- v9.469 IL SIMULATORE: video muto, parte quando si vede, si ferma quando esce dallo schermo -->
<section id="simulatore" class="vsez inv" data-ev-vista="simulatore"><div class="box vd">
 <div class="pc tab rv"><div class="scr"><video muted loop playsinline preload="metadata" aria-label="{t[4]}" src="{src}#t=4"></video></div></div>
 <div><span class="eti">{t[0]}</span><h2>{t[1]}</h2><p class="sub">{escape(t[2])}</p><ul>{voci}</ul></div></div></section>
"""


# v9.511 IL GRAFICO SULLA LANDING (Ya, 20/12/2026: "non sostituirlo a Guarda il terminale in azione"; testi suoi: tono
#   umano, righe brevi, niente doppioni). Sezione nuova sotto il simulatore: testo a sinistra, portatile col video a
#   destra (stessa struttura di video_html). Reel registrato sul terminale vero, senza scritte, uno per lingua.
#   Gli indicatori citati esistono nel terminale e non ripetono quelli di "Guarda il terminale in azione".
REEL_DIS = {"it": "reel_dis_it.mp4", "en": "reel_dis_en.mp4"}


def disegno_html(lang="it"):
    src = video_src(REEL_DIS["en" if lang == "en" else "it"])
    print("[vetrina] video del grafico:", src)
    if lang == "en":
        t = ("The chart", "Analyse and study on the EdgeValor chart.",
             [("/", "Drawing tools", " always within reach."),
              ("~", "Indicators", ": Supertrend, VWAP, volume profile, MVRV and many more."),
              ("!", "Price alerts", ": pick the level, the terminal sends you a notification in the app or by email."),
              ("↓", "Save the image", " of the chart with your analyses, ready to share."),
              ("✓", "Your analyses", " always saved on your profile.")],
             "Video of drawing on the chart")
    else:
        t = ("Il grafico", "Analizza e studia sul grafico EdgeValor.",
             [("/", "Strumenti di disegno", " sempre a portata di mano."),
              ("~", "Indicatori", ": Supertrend, VWAP, profilo dei volumi, MVRV e tanti altri."),
              ("!", "Alert sul prezzo", ": scegli il livello, il terminale ti invia una notifica in app o per email."),
              ("↓", "Salva l'immagine", " del grafico con le tue analisi, pronta da condividere."),
              ("✓", "Le tue analisi", " sempre salvate nel tuo profilo.")],
             "Video del disegno sul grafico")
    voci = "".join(f"<li><i>{i}</i><span><b>{escape(b)}</b>{escape(r)}</span></li>" for i, b, r in t[2])
    # v9.529 (Ya: "portatile e tablet gia' usati, manca il telefono") stesso reel dentro un telefono orizzontale (.pc.tel)
    return f"""<!-- v9.511 IL GRAFICO: disegni, indicatori e analisi salvate; video muto come le altre sezioni -->
<section id="disegno" class="vsez" data-ev-vista="disegno"><div class="box vd">
 <div><span class="eti">{t[0]}</span><h2>{t[1]}</h2><ul>{voci}</ul></div>
 <div class="pc tel rv"><div class="scr"><video muted loop playsinline preload="metadata" aria-label="{t[3]}" src="{src}#t=4"></video></div></div></div></section>
"""


def grafico_html(candele, evento=None, azione=(None, None)):
    """Sezione "Il grafico": SVG disegnato qui (niente librerie), stessi colori del terminale.
    v9.433 azione = (nome breve, pannello) da vetrina_azione: due schede, prima l'azione, poi EUR/USD."""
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
    nome_az, pann = azione or (None, None)
    tabs = nasc = az = ""
    if pann:
        tabs = (f'<div class="gr-tabs" role="tablist"><button type="button" role="tab" class="on" data-gt="az">Un\'azione · {escape(nome_az)}</button>'
                f'<button type="button" role="tab" data-gt="fx">{GRAF_NOME}</button></div>')
        nasc = ' data-gp="fx" hidden'
        az = f'\n <div class="gr rv" data-gp="az">{pann}</div>'
    ev = ""
    if evento:
        svg += f'<line x1="{xe:.1f}" x2="{xe:.1f}" y1="{T}" y2="{B}" class="ev"/>'
        ev = f'<span class="gr-ev" style="left:{xe / 1010 * 100:.2f}%">{escape(evento)}</span>'
    return f"""<!-- IL GRAFICO EDGEVALOR: candele vere ({GRAF_NOME} giornaliero), alert tratteggiato, prossimo dato in agenda -->
<section id="grafico" style="padding-top:0" data-ev-vista="grafico"><div class="box">
 <span class="eti">Il grafico</span>
 <h2>Vuoi approfondire? C'è il terminale completo.</h2>
 <p class="sub">Il nostro grafico su ogni mercato: candele giornaliere, settimanali e mensili, indicatori a scelta e alert con un tocco.</p>
 {tabs}<div class="gr rv"{nasc}>
  <div class="gr-bar"><div class="gr-tit"><b>{GRAF_NOME}</b><span class="num">{f4(ult)}</span></div>
   <div class="gr-tf"><button class="on">G</button><button>S</button><button>M</button></div>
   <div class="gr-az"><span class="gr-b">Indicatori</span><span class="gr-b acc">{CAMPANA}Alert</span></div></div>
  <div class="gr-c"><svg viewBox="0 0 1010 {H}" preserveAspectRatio="none" aria-label="Grafico {GRAF_NOME} giornaliero con un alert">{svg}</svg>
   <span class="gr-al" style="top:{Y(alert) / H * 100:.2f}%">{CAMPANA}{f4(alert)}</span>
   <span class="gr-lp num" style="top:{Y(ult) / H * 100:.2f}%">{f4(ult)}</span>{ev}</div>
  <div class="gr-pie"><span>{CAMPANA}Alert sul prezzo</span><span><svg viewBox="0 0 24 24"><path d="M12 3v18M5 8h14M7 16h10"/></svg>Notizie sul grafico</span><span><svg viewBox="0 0 24 24"><path d="M5 4h14v16l-7-4-7 4z"/></svg>Profili salvati</span></div>
 </div>{az}
</div></section>
"""


def _cot_righe(dati, lang="it"):
    """I 3 mercati con il posizionamento degli speculatori piu' estremo (indice COT lontano da 50), come nella Dashboard."""
    a = [x for k, x in (dati.get("assets") or {}).items() if k != "USD" and x.get("idx") is not None]
    a.sort(key=lambda x: -abs(x["idx"] - 50))
    nome = (lambda x: x.get("name") or x.get("it") or "") if lang == "en" else (lambda x: x.get("it") or x.get("name") or "")
    # v9.530 (Ya: "la card dei grandi e' praticamente vuota") 5 mercati: i 2 piu' estremi sul lato Long e i 3 sul lato
    #   Short (o il contrario se mancano), dal piu' alto al piu' basso; il pallino sulla scala 0-100 mostra dove stanno
    ok = [y for y in a if y.get("it") or y.get("name")]
    lo = [y for y in ok if y["idx"] >= 50][:2]
    sh = [y for y in ok if y["idx"] < 50][:5 - len(lo)]
    lo = [y for y in ok if y["idx"] >= 50][:5 - len(sh)]
    scelti = sorted(lo + sh, key=lambda y: -y["idx"])
    righe = "".join(f'<div><span>{escape(nome(x))}</span><i class="gp-i"><b style="left:{max(0, min(100, round(x["idx"])))}%"></b></i>'
                    + f'<small>{round(x["idx"])}</small>'
                    + ('<em class="lo">&#9650; Long</em>' if x["idx"] >= 50 else '<em class="sh">&#9660; Short</em>') + "</div>"
                    for x in scelti)
    nota = "COT index from 0 to 100, the most extreme markets this week" if lang == "en" else "Indice COT da 0 a 100, i mercati più estremi della settimana"
    return righe + (f'<p class="gp-n">{nota}</p>' if righe else "")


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
    # v9.433 video del terminale (web/media/reel-it.mp4, reel-en.mp4, caricati da Ya su GitHub) -> edgevalor.com/media/
    try:
        import shutil
        for f in set(REEL.values()):
            src = os.path.join(WEB_DIR, "media", f)
            if os.path.exists(src):
                os.makedirs(os.path.join(cartella, "media"), exist_ok=True)
                shutil.copyfile(src, os.path.join(cartella, "media", f))
    except Exception as e:
        log.warning("video della landing non copiato (%s: %s)", type(e).__name__, e)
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
- Piano Basic e Premium, con {PROVA} giorni di prova; canale Telegram pubblico con materiale didattico sui mercati.

## Fonti dei dati
CFTC, Federal Reserve (FRED), Banca Centrale Europea, Fondo Monetario Internazionale, prezzi di borsa da fornitori di dati di mercato.

## Avvertenza
Contenuti con finalita' educative e informative: non e' consulenza finanziaria personalizzata.

## Link
- Sito: https://edgevalor.com/
- Note legali e fonti: https://edgevalor.com/legale/
"""
