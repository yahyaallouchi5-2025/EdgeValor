# -*- coding: utf-8 -*-
"""
analisi.py - mette insieme COT + Mercato e costruisce strumenti, coppie e correlazioni.

Flusso:
  righe CFTC -> serie per mercato -> punteggio COT
                                   + punteggio Mercato (se lo strumento ha un prezzo)
                                   = punteggio FINALE -> etichetta (BUY/SELL/...)
  finali delle valute -> coppie (EURUSD, ...) -> etichette con regola della divergenza
  flussi settimanali  -> matrice delle correlazioni
"""
from datetime import date

from .calcoli import clip, pearson
from .config import ASSETS, EXTRA_PAIRS, FX_ORDER, MACRO_R2_MIN, MACRO_WEIGHT, NOMI_EN, PAIR_NAMES
from . import conferme
from .cot import cot_series, cot_strength, is_divergence, label
from .log import log
from .mercato import market_model


def flussi(ser, settimane=26):
    """Pannello COT sotto il grafico: per ognuna delle ultime 'settimane' la variazione del netto Non Commercial
    in % dell'open interest. Positivo = hanno comprato (netto salito), negativo = hanno venduto.
    La data e' il MARTEDI' di riferimento (il dato esce il venerdi' successivo)."""
    n = [(x["date"], x["net"] / x["oi"] * 100) for x in ser]
    return [[n[i][0], round(n[i][1] - n[i - 1][1], 2)] for i in range(max(1, len(n) - settimane), len(n))]


def flussi_ls(ser, settimane=26):
    """v9.369 (Ya, 12/12/2026) dettaglio del fumetto dei flussi: per le stesse settimane di flussi() la variazione, in
    contratti, dei long e degli short degli speculatori: [[long, short], ...] nello stesso ordine. Serve a leggere
    COME e' cambiato il netto: long chiusi, short aperti o tutti e due."""
    return [[round(ser[i]["long"] - ser[i - 1]["long"]), round(ser[i]["short"] - ser[i - 1]["short"])]
            for i in range(max(1, len(ser) - settimane), len(ser))]


def posizioni(ser, settimane=350):
    """v9.62 (Ya, 27/11/2026) riquadro "Speculatori · % open interest" del grafico: la posizione VERA di ogni settimana
    (netto Non Commercial in % dell'open interest) degli ultimi ~3 anni, cosi' copre tutto il grafico giornaliero
    (prima si ricostruiva a ritroso dai flussi delle ultime 26 settimane: meta' grafico restava vuoto).
    Formato compatto: [[martedi' di riferimento, %], ...]. Va nel file Premium caricato a richiesta (verifica.json).
    v9.102 (Ya, 29/11: "solito!!", COT Index vuoto all'inizio del grafico): 350 settimane (~6,7 anni, prima 160). Il COT
    Index guarda i 3 anni PRIMA di ogni candela: con 160 settimane i primi ~3 anni del grafico (~3,3 anni) restavano vuoti.
    v9.441 (Ya, 17/12/2026: "commercials e non commercials sul grafico, l'incrocio come lettura") terzo valore = netto
    dei Commercial (hedger) in % dell'open interest, per il riquadro "COT: speculatori e commerciali" del grafico.
    Se il report non ha i Commercial resta [data, %] (il grafico disegna solo la linea degli speculatori)."""
    out = []
    for x in ser[-settimane:]:
        if not x.get("oi"):
            continue
        r = [x["date"], round(x["net"] / x["oi"] * 100, 1)]
        if x.get("comm") is not None:
            r.append(round(x["comm"] / x["oi"] * 100, 1))
        out.append(r)
    return out


# v9.799 (Ya, 1/1/2027, foto di USD/CHF: "come mai l'indicatore non copre a parita' del prezzo presente?") LA STORIA PRIMA
#   DEL 2020. L'archivio COT parte dal 1986, ma al grafico arrivavano solo gli ultimi 350 report. Qui ci sono tutti quelli
#   prima, in un file per mercato (<sito>/storia_cot/<MERCATO>.json) che il grafico chiede quando si apre quel mercato:
#   il file generale resta leggero e chi non apre il grafico non scarica niente.
#   Si parte da ottobre 1992, quando la CFTC ha iniziato a pubblicarli ogni settimana: prima erano due al mese e il COT Index
#   (3 anni di report) non avrebbe lo stesso significato. L'euro parte dal 1999, quando nasce.
STORIA_DAL, STORIA_DAL_K = "1992-10-06", {"EUR": "1999-01-05"}


def storia_lunga(chiave, ser, prima):
    """Report con data < prima, compatti: {d0: prima data, g: giorni dal report precedente, s: fondi x10, c: commerciali x10
    (None se mancano)}. None se non c'e' niente da aggiungere."""
    dal = STORIA_DAL_K.get(chiave, STORIA_DAL)
    righe = [r for r in posizioni(ser, len(ser) or 1) if dal <= r[0] < prima]
    if len(righe) < 26:
        return None
    out, ieri = {"d0": righe[0][0], "g": [], "s": [], "c": []}, date.fromisoformat(righe[0][0])
    for r in righe:
        oggi = date.fromisoformat(r[0])
        out["g"].append((oggi - ieri).days)
        out["s"].append(round(r[1] * 10))
        out["c"].append(round(r[2] * 10) if len(r) > 2 else None)
        ieri = oggi
    return out


def analyse(cot_rows, fred, ecb):
    """Restituisce (assets, pairs, corr, market)."""
    series = cot_series(cot_rows)
    by_code = {a[1]: a for a in ASSETS}

    # ---- 1. punteggio COT di ogni strumento (oggi e settimana scorsa)
    assets, hist = {}, {}
    for code, ser in series.items():
        if code not in by_code or len(ser) < 30:
            continue
        k, _, name, group = by_code[code]
        now, prev = cot_strength(ser, len(ser) - 1), cot_strength(ser, len(ser) - 2)
        if not now:
            continue
        now.update(key=k, name=NOMI_EN.get(k, name), it=name, group=group, cot_prev=prev["cot"] if prev else None, mkt=None,
                   flussi=flussi(ser), flussi_ls=flussi_ls(ser), pos=posizioni(ser))
        assets[k] = now
        hist[k] = ser
    missing = [a[0] for a in ASSETS if a[0] not in assets]
    if missing:
        log.debug("strumenti senza dati COT sufficienti: %s", ", ".join(missing))

    # ---- 2. punteggio Mercato e punteggio finale
    # isolato: se il modello di mercato ha un problema, i segnali COT restano validi (solo senza la parte "Mercato")
    try:
        market, mk = market_model(fred, ecb) if fred else (None, {})
    except Exception:
        log.exception("modello di mercato non calcolato: i segnali usano solo il COT")
        market, mk = None, {}
    for k, a in assets.items():
        m = mk.get(k)
        a["mkt"] = m
        # v9.656 il Mercato conta solo dove il modello e' affidabile (config.MACRO_R2_MIN): sotto la soglia "macro" resta
        #   vuoto e il finale e' il solo COT. "mkt" resta sempre, cosi' il dettaglio mostra modello e affidabilita'.
        a["macro"] = m["score"] if m and m.get("r2", 0) >= MACRO_R2_MIN else None
        if m and a["macro"] is None:
            log.info("mercato: %s escluso dal punteggio finale, R2 %.2f sotto %.2f (resta il solo COT)", k, m.get("r2", 0), MACRO_R2_MIN)
        a["score"] = (round(clip((1 - MACRO_WEIGHT) * a["cot"] + MACRO_WEIGHT * a["macro"], -100, 100), 1)
                      if a["macro"] is not None else a["cot"])
        a["prev"] = a["cot_prev"]          # settimana scorsa: solo COT (il mercato di allora non lo ricalcoliamo)
        a["label"] = label(a["score"], single=True)
        a["prev_label"] = label(a["prev"], single=True) if a["prev"] is not None else None
        a["new"] = a["prev_label"] is not None and a["prev_label"] != a["label"]

    # ---- 3. dollaro "composito": i futures CME sulle valute sono quotati CONTRO il dollaro,
    #         quindi comprare EUR, GBP, JPY... equivale a vendere USD. USD = 50% indice DXY + 50% inverso delle altre.
    majors = [c for c in ("EUR", "GBP", "JPY", "CHF", "CAD", "AUD", "NZD") if c in assets]
    if majors:
        dxy = assets.get("DXY")
        inv = -sum(assets[c]["score"] for c in majors) / len(majors)
        inv_c = -sum(assets[c]["cot"] for c in majors) / len(majors)
        inv_p = -sum(assets[c]["prev"] or 0 for c in majors) / len(majors)
        u = dict(dxy) if dxy else {"idx": None, "crowded": False, "net": None, "d_net": None}
        u.update(key="USD", name="U.S. Dollar (composite)", it="Dollaro USA (composito)", group="Valute", composite=True, crowded=False,
                 score=round(0.5 * dxy["score"] + 0.5 * inv, 1) if dxy else round(inv, 1),
                 cot=round(0.5 * dxy["cot"] + 0.5 * inv_c, 1) if dxy else round(inv_c, 1),
                 prev=round(0.5 * (dxy["prev"] or 0) + 0.5 * inv_p, 1) if dxy else round(inv_p, 1),
                 macro=dxy.get("macro") if dxy else None, new=False)
        u["label"] = label(u["score"], single=True)
        # flussi settimanali del dollaro: stessa ricetta del punteggio (50% DXY + 50% inverso delle altre valute)
        per_data = {}
        for c in majors:
            for d, v in assets[c].get("flussi", []):
                per_data.setdefault(d, []).append(v)
        dx = dict(dxy.get("flussi", [])) if dxy else {}
        u["flussi"] = [[d, round(0.5 * dx[d] - 0.5 * sum(v) / len(v), 2) if dxy else round(-sum(v) / len(v), 2)]
                       for d, v in sorted(per_data.items()) if not dxy or d in dx]
        assets["USD"] = u

    # ---- 4. coppie: punteggio = (base - quotata) / 2, cosi' resta tra -100 e +100
    pairs = []
    fx = [c for c in FX_ORDER if c in assets]
    combos = [(fx[i], fx[j]) for i in range(len(fx)) for j in range(i + 1, len(fx))] + EXTRA_PAIRS
    for b, q in combos:
        if b not in assets or q not in assets:
            continue
        sb, sq = assets[b]["score"], assets[q]["score"]
        sc = round((sb - sq) / 2, 1)
        div = is_divergence(sb, sq)
        pb, pq = assets[b].get("prev"), assets[q].get("prev")
        prev_lab = label((pb - pq) / 2, is_divergence(pb, pq)) if pb is not None and pq is not None else None
        lab = label(sc, div)
        mb, mq = assets[b].get("macro"), assets[q].get("macro")
        pairs.append({"pair": PAIR_NAMES.get((b, q), b + q), "base": b, "quote": q, "score": sc, "label": lab,
                      "div": div, "prev": prev_lab, "new": prev_lab is not None and prev_lab != lab,
                      "cot": round((assets[b]["cot"] - assets[q]["cot"]) / 2, 1),
                      "macro": round((mb - mq) / 2, 1) if mb is not None and mq is not None else None})

    # ---- 4b. CONFERME del segnale (vedi conferme.py): Commercials, open interest, affidabilita' storica.
    #          Isolate: se qualcosa va storto i segnali restano, manca solo questa informazione in piu'.
    try:
        for k, a in assets.items():
            if k in hist:
                a["comm"] = conferme.commercials(hist[k])
                a["comm_acc"] = conferme.accordo(a["score"], a["comm"])
                a["oi4"] = conferme.open_interest(hist[k])
        for p in pairs:
            cb, cq = assets[p["base"]].get("comm"), assets[p["quote"]].get("comm")
            v = (cb["verso"] if cb else 0) - (cq["verso"] if cq else 0)   # base molto long / quotata molto short = rialzo
            p["comm_acc"] = None if v == 0 or p["label"] == "NEUTRO" else ("conferma" if (v > 0) == (p["score"] > 0) else "contrasto")
        aff_a, aff_p = conferme.affidabilita(hist, fred or {}, pairs)
        for k, e in aff_a.items():
            assets[k]["affid"] = e
        for p in pairs:
            p["affid"] = aff_p.get(p["pair"])
    except Exception:
        log.exception("conferme (Commercials / open interest / affidabilita') non calcolate")

    # ---- 5. correlazioni tra i FLUSSI settimanali degli speculatori (ultime 52 settimane)
    flows = {}
    for k, ser in hist.items():
        n = {x["date"]: x["net"] / x["oi"] * 100 for x in ser}
        ds = sorted(n)
        flows[k] = {ds[i]: n[ds[i]] - n[ds[i - 1]] for i in range(1, len(ds))}
    keys = [a[0] for a in ASSETS if a[0] in flows]
    dates = sorted(set().union(*[set(f) for f in flows.values()]))[-52:] if flows else []

    def corr_of(fa, fb):
        common = [d for d in dates if d in fa and d in fb]        # solo le settimane presenti in entrambi
        c = pearson([fa[d] for d in common], [fb[d] for d in common])
        return round(c, 2) if c is not None else None

    matrix = [[None if i == j else corr_of(flows[a], flows[b]) for j, b in enumerate(keys)] for i, a in enumerate(keys)]
    fl = dict(flows)
    fl["USD"] = flows.get("DXY", {})
    for p in pairs:
        p["corr"] = corr_of(fl[p["base"]], fl[p["quote"]]) if fl.get(p["base"]) and fl.get(p["quote"]) else None
        p["rank"] = abs(p["score"]) + (25 if p["div"] else 0)     # le divergenze salgono in classifica
    pairs.sort(key=lambda p: -p["rank"])
    return assets, pairs, {"keys": keys, "m": matrix}, market
