# -*- coding: utf-8 -*-
"""
btc_rischio.py - v9.503 RENDIMENTO CORRETTO PER IL RISCHIO DI BITCOIN (Sharpe, Sortino, Calmar a 1 anno).

PERCHE' (Ya, 20/12/2026: "si potrebbe realizzare questo indicatore? Deve essere affidabile e preciso"): stesso schema
  del grafico di Checkonchain "Bitcoin Sharpe, Sortino and Calmar Ratios (1-year)", contro il Treasury USA a 10 anni.
DATI: prezzi giornalieri di Bitcoin (orari/pubblico/d1x = storia lunga dal 2010, + d1 = ultimi anni) e tasso del
  Treasury a 10 anni della FRED (storico/DGS10.csv, in percento). Crypto = si scambia tutti i giorni: l'anno sono 365 giorni.
FORMULE (finestra mobile di 365 rendimenti giornalieri, r = variazione semplice di un giorno, rf = tasso a 10 anni del
  giorno, portato a un giorno con (1+rf)^(1/365)-1; "eccesso" = r - rf giornaliero):
  - Sharpe  = media(eccesso) * 365 / (deviazione standard(r) * radice(365))
  - Sortino = media(eccesso) * 365 / (radice(media(min(eccesso, 0)^2)) * radice(365))   (solo le oscillazioni negative)
  - Calmar  = media(eccesso) * 365 / drawdown massimo degli ultimi 4 anni (un ciclo di Bitcoin; all'inizio della storia
              quello disponibile). Con il drawdown del solo anno il Calmar esplodeva nelle bolle (65 a dicembre 2017):
              confrontato col grafico di Checkonchain (dic 2017 4,0 / apr 2021 2,8 / mar 2024 1,1 / nov 2022 -1,6) il
              drawdown a 4 anni lo riproduce (4,4 / 2,9 / 1,5 / -1,5), quello del solo anno no.
  Valori sopra 0 = Bitcoin ha reso piu' del Treasury per il rischio corso; sotto 0 = meno.
USCITA: <cartella>/pubblico/btc_rischio.json = {"agg", "fonte", "d": [[data, sharpe, sortino, calmar], ...]} dal primo
  anno completo (luglio 2011), 2 decimali. Finisce nel sito in azioni/btc_rischio.json (come strategy_btc.json).
CONTROLLI: prezzi non positivi o salti di data oltre 5 giorni si segnalano nel log; senza tasso del giorno si usa
  l'ultimo disponibile (fine settimana e festivi USA). Se manca un dato essenziale il file NON si riscrive (resta
  l'ultimo buono) e il log lo dice.
DEBUG: python -c "from cot_radar import btc_rischio as b; print(b.prova())"
"""
import csv
import io
import json
import math
import os
import urllib.request
from datetime import date, datetime, timezone

from .log import log

RAW = "https://raw.githubusercontent.com/yahyaallouchi5-2025/EdgeValor/"
URL_LUNGO = RAW + "orari/pubblico/d1x/BTC-USD.CC.json"
URL_D1 = RAW + "orari/pubblico/d1/BTC-USD.CC.json"
URL_DGS10 = RAW + "storico/DGS10.csv"
FINESTRA = 365
CICLO = 4 * 365                  # giorni del drawdown massimo del Calmar


def _leggi(url, timeout=60):
    req = urllib.request.Request(url, headers={"User-Agent": "EdgeValor"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read().decode("utf-8")


def prezzi_btc(lungo, recente):
    """[(data, chiusura)] ordinati: storia lunga + ultimi anni (a parita' di data vince il file recente)."""
    m = {}
    for blocco in (lungo or [], recente or []):
        for r in blocco:
            try:
                if r[4] and float(r[4]) > 0:
                    m[r[0]] = float(r[4])
            except (TypeError, ValueError, IndexError):
                continue
    out = sorted(m.items())
    for (d0, _), (d1, _) in zip(out, out[1:]):
        if (date.fromisoformat(d1) - date.fromisoformat(d0)).days > 5:
            log.warning("btc_rischio: buco nei prezzi di Bitcoin tra %s e %s", d0, d1)
    return out


def tassi_dgs10(testo):
    """{data: tasso annuo in decimali} dal CSV della FRED (righe vuote o '.' saltate)."""
    out = {}
    for r in csv.DictReader(io.StringIO(testo)):
        try:
            v = float(r.get("valore") or r.get("DGS10") or "")
        except ValueError:
            continue
        out[r.get("data") or r.get("DATE")] = v / 100
    return out


def calcola(prezzi, tassi, finestra=FINESTRA):
    """prezzi = [(data, chiusura)], tassi = {data: rf annuo} -> [[data, sharpe, sortino, calmar]] (2 decimali)."""
    if len(prezzi) <= finestra + 1 or not tassi:
        return []
    date_t = sorted(tassi)
    out, j, rf = [], -1, None
    r = [None] + [prezzi[i][1] / prezzi[i - 1][1] - 1 for i in range(1, len(prezzi))]
    for i in range(finestra, len(prezzi)):
        g = prezzi[i][0]
        while j + 1 < len(date_t) and date_t[j + 1] <= g:          # ultimo tasso pubblicato entro quel giorno
            j += 1
            rf = tassi[date_t[j]]
        if rf is None:
            continue
        rfd = (1 + rf) ** (1 / 365) - 1
        w = r[i - finestra + 1:i + 1]
        ecc = [x - rfd for x in w]
        media = sum(ecc) / finestra
        mr = sum(w) / finestra
        dev = math.sqrt(sum((x - mr) ** 2 for x in w) / (finestra - 1))
        giu = math.sqrt(sum(min(x, 0) ** 2 for x in ecc) / finestra)
        sharpe = media * 365 / (dev * math.sqrt(365)) if dev > 0 else None
        sortino = media * 365 / (giu * math.sqrt(365)) if giu > 0 else None
        # Calmar: rendimento annuo oltre il Treasury (stesso numeratore di Sharpe e Sortino) diviso il drawdown massimo
        #   degli ultimi 4 anni
        p = [x[1] for x in prezzi[max(0, i - CICLO):i + 1]]
        picco, mdd = p[0], 0.0
        for v in p:
            picco = max(picco, v)
            mdd = max(mdd, 1 - v / picco)
        calmar = media * 365 / mdd if mdd > 0 else None
        if None in (sharpe, sortino, calmar):
            continue
        out.append([g, round(sharpe, 2), round(sortino, 2), round(calmar, 2)])
    return out


def aggiorna(cartella):
    """Scarica prezzi e tassi, calcola e scrive pubblico/btc_rischio.json. -> numero di giorni. Mai bloccante."""
    try:
        lungo = json.loads(_leggi(URL_LUNGO)).get("d")
        recente = json.loads(_leggi(URL_D1)).get("d")
        tassi = tassi_dgs10(_leggi(URL_DGS10))
    except Exception as e:
        log.warning("btc_rischio: dati non letti (%s: %s), resta l'ultimo file", type(e).__name__, e)
        return 0
    prezzi = prezzi_btc(lungo, recente)
    serie = calcola(prezzi, tassi)
    if len(serie) < 3000 or not prezzi:
        log.warning("btc_rischio: serie troppo corta (%d giorni), file non riscritto", len(serie))
        return 0
    ultimo_tasso = max(tassi)
    if (date.fromisoformat(prezzi[-1][0]) - date.fromisoformat(ultimo_tasso)).days > 10:
        log.warning("btc_rischio: tasso a 10 anni fermo al %s (prezzi al %s)", ultimo_tasso, prezzi[-1][0])
    dest = os.path.join(cartella, "pubblico", "btc_rischio.json")
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    with open(dest, "w", encoding="utf-8") as f:
        json.dump({"agg": datetime.now(timezone.utc).strftime("%Y-%m-%d"), "fonte": "BTC giornaliero, FRED DGS10",
                   "d": serie}, f, separators=(",", ":"))
    u = serie[-1]
    log.info("btc_rischio: %d giorni dal %s al %s, ultimo Sharpe %.2f Sortino %.2f Calmar %.2f",
             len(serie), serie[0][0], u[0], u[1], u[2], u[3])
    return len(serie)


def prova():
    """Calcolo dal vivo senza scrivere nulla: ultimi valori (per il controllo a mano)."""
    p = prezzi_btc(json.loads(_leggi(URL_LUNGO)).get("d"), json.loads(_leggi(URL_D1)).get("d"))
    s = calcola(p, tassi_dgs10(_leggi(URL_DGS10)))
    return s[-3:]
