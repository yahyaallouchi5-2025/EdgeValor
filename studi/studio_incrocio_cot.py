# -*- coding: utf-8 -*-
"""
studio_incrocio_cot.py - INCROCIO SPECULATORI / COMMERCIALI NEL REPORT COT (Ya, 17/12/2026).

DOMANDA DI YA (grafico AUD/USD "Prices & Net Positions"): quando la linea dei Non Commercial (speculatori) incrocia
quella dei Commercial (hedger), il prezzo cambia direzione e segue gli speculatori. Vale su ogni mercato, soprattutto
forex e materie prime? Numeri, migliore entrata e migliore uscita.

REGOLE FISSATE PRIMA DI GUARDARE I RISULTATI (17/12/2026)
  DATO       = archivio storico/COT.csv (legacy futures, dal 1986). Per ogni mercato:
               scarto g = (netto Non Commercial - netto Commercial) / open interest x 100.
               L'incrocio delle due linee e' il cambio di segno di g (le due linee sono quasi lo specchio l'una
               dell'altra, quindi si incrociano vicino allo zero).
  SEGNALE    = con una "zona morta" h (in % dell'open interest): rialzo quando g arriva a +h dopo essere stato a -h
               (o sotto), ribasso a specchio. h = 0 e' l'incrocio puro. Si provano h = 0, 5, 10.
               Variante "conferma": l'incrocio puro deve restare tale anche nel report successivo (ingresso una
               settimana dopo).
  VERSO      = quello degli speculatori dopo l'incrocio (sopra i Commercial = rialzo del future).
               Prezzo = prezzo del future in dollari (valute: valuta contro dollaro, come i future CME).
  INGRESSO   = prima chiusura dopo la pubblicazione del report (venerdi' 15:30 di New York), come gli altri studi.
  USCITE     = (a) all'incrocio opposto (stesse regole di ingresso): sempre a mercato, stop and reverse;
               (b) tenuta fissa 4, 13, 26 settimane.
               Rendimento nel verso del segnale MENO i costi del sito (motore.costo), andata e ritorno.
  MIGLIORE ENTRATA / USCITA (sulle chiusure giornaliere, uscita a):
               MAE = quanto il prezzo va contro prima di girare (dice di quanto si poteva entrare meglio);
               MFE = massimo guadagno toccato durante il segnale e in quante settimane (dice quando conviene uscire).
  PERIODI    = STUDIO fino al 31/12/2014 (si sceglie qui la variante), VERIFICA dal 01/01/2015 (mai usata per
               scegliere). Il segnale appartiene al periodo della sua data.
  CONFRONTO  = "a caso": stesso verso e stessa durata in settimane qualunque (deriva media del mercato nel periodo),
               per capire quanto del risultato viene dall'incrocio e quanto dal trend di fondo.
  LETTURA    = una variante "funziona" se in STUDIO ha media netta > 0 con t >= 2 e batte il caso, e in VERIFICA
               resta > 0 con % a favore > 50. Le famiglie contano piu' dei singoli mercati (pochi casi a testa).
USO: python3 studi/studio_incrocio_cot.py <cartella archivio storico> [json di uscita]
DEBUG: stampa le tabelle; con il json di uscita salva ogni operazione (per il grafico e le verifiche).
"""
import json
import math
import os
import sys
from collections import defaultdict

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from cot_radar import motore, storico as S                       # noqa: E402
from cot_radar.config import ASSETS, PRICES                        # noqa: E402
from cot_radar.cot import cot_series                               # noqa: E402

FINE_STUDIO = "2014-12-31"
FAM = {"Valute": "Valute", "Energia": "Materie prime", "Metalli": "Materie prime", "Cereali": "Materie prime",
       "Soft": "Materie prime", "Bestiame": "Materie prime", "Indici azionari": "Indici", "Tassi USA": "Tassi",
       "Crypto": "Crypto"}
ZONE = (0, 5, 10)
TENUTE = (4, 13, 26)


def stat(v):
    """n, % a favore, media, mediana, t di una lista di rendimenti netti in %."""
    n = len(v)
    if n < 2:
        return {"n": n}
    m = sum(v) / n
    sd = math.sqrt(sum((x - m) ** 2 for x in v) / (n - 1))
    s = sorted(v)
    return {"n": n, "pos": round(100 * sum(1 for x in v if x > 0) / n, 1), "media": round(m, 2),
            "med": round(s[n // 2], 2), "t": round(m / (sd / math.sqrt(n)), 2) if sd else 0.0}


def segnali(ser, h, conferma=False):
    """[(indice settimana, verso)] dalla serie COT di un mercato. h = zona morta in % OI."""
    g = [((x["net"] - x["comm"]) / x["oi"] * 100) if x.get("comm") is not None else None for x in ser]
    out, stato = [], 0
    for i, v in enumerate(g):
        if v is None:
            continue
        nuovo = 1 if v >= h and v > 0 else -1 if v <= -h and v < 0 else stato
        if stato and nuovo != stato:
            if not conferma:
                out.append((i, nuovo))
            elif i + 1 < len(g) and g[i + 1] is not None and (g[i + 1] > 0) == (nuovo > 0):
                out.append((i + 1, nuovo))
        stato = nuovo
    return out, g


def tratto(pts, a, b, v):
    """Rendimento lordo, MFE, MAE (in %) e giorni al MFE da a a b inclusi, nel verso v."""
    p0, mfe, mae, gm = pts[a][1], 0.0, 0.0, 0
    for j in range(a, b + 1):
        r = (pts[j][1] / p0 - 1) * 100 * v
        if r > mfe:
            mfe, gm = r, j - a
        mae = min(mae, r)
    return (pts[b][1] / p0 - 1) * 100 * v, mfe, mae, gm


def main():
    cart = sys.argv[1]
    uscita = sys.argv[2] if len(sys.argv) > 2 else None
    righe = S.leggi_cot(cart)
    arch = {sid: S.leggi(cart, sid) for sid, _ in PRICES.values()}
    prezzi = S.prezzi_usd(arch, cart)
    serie = cot_series(righe)
    ops = []
    deriva = {}                                   # (mercato, periodo, settimane) -> rendimento medio % a caso
    for k, code, _nome, cat in ASSETS:
        if k not in prezzi or code not in serie:
            print(f"[salto] {k}: {'manca il prezzo' if k not in prezzi else 'manca il COT'}")
            continue
        fam = FAM.get(cat, cat)
        cls = "fx" if cat == "Valute" else motore.CLASSE_PREZZO.get(k, "indici")
        pts, ser = prezzi[k], [x for x in serie[code] if x.get("comm") is not None]
        if len(ser) < 60:
            continue
        cst = motore.costo(k, k, "USD") if cat == "Valute" else motore.costo(k)
        sett = [x["date"] for x in ser]
        ing = [motore._primo_dopo(pts, motore.pubblicazione_cot(d), cls) for d in sett]   # ingresso per report
        # deriva "a caso": per ogni report, rendimento a H settimane (H = 4, 13, 26 e durata episodio media dopo)
        for H in TENUTE:
            for per in (True, False):
                v = [(pts[ing[i + H]][1] / pts[ing[i]][1] - 1) * 100 for i in range(len(sett) - H)
                     if ing[i] is not None and ing[i + H] is not None and (sett[i] <= FINE_STUDIO) == per]
                deriva[(k, per, H)] = sum(v) / len(v) if v else 0.0
        for h in ZONE:
            for conf in ((False, True) if h == 0 else (False,)):
                sg, g = segnali(ser, h, conf)
                var = f"h{h}" + ("c" if conf else "")
                for n, (i, v) in enumerate(sg):
                    a = ing[i]
                    if a is None:
                        continue
                    studio = sett[i] <= FINE_STUDIO
                    base = {"k": k, "fam": fam, "var": var, "data": sett[i], "verso": v, "studio": studio}
                    # (a) fino all'incrocio opposto
                    j = sg[n + 1][0] if n + 1 < len(sg) else None
                    b = ing[j] if j is not None else None
                    if b is not None and b > a:
                        r, mfe, mae, gm = tratto(pts, a, b, v)
                        w = j - i
                        dr = deriva.get((k, studio, 13), 0) * w / 13 * v     # caso: stessa durata, stesso verso
                        ops.append(dict(base, uscita="incrocio", sett=w, ris=round(r - cst, 3), mfe=round(mfe, 2),
                                        mae=round(mae, 2), g_mfe=gm, caso=round(dr, 3)))
                    # (b) tenute fisse
                    for H in TENUTE:
                        if i + H < len(ing) and ing[i + H] is not None and ing[i + H] > a:
                            r, mfe, mae, gm = tratto(pts, a, ing[i + H], v)
                            ops.append(dict(base, uscita=f"{H}s", sett=H, ris=round(r - cst, 3), mfe=round(mfe, 2),
                                            mae=round(mae, 2), g_mfe=gm, caso=round(deriva[(k, studio, H)] * v, 3)))
    stampa(ops)
    if uscita:
        json.dump(ops, open(uscita, "w"), separators=(",", ":"))


def riga(E):
    s = stat([e["ris"] for e in E])
    if s["n"] < 2:
        return f"n {s['n']}"
    c = sum(e["caso"] for e in E) / len(E)
    mfe = sorted(e["mfe"] for e in E)[len(E) // 2]
    mae = sorted(e["mae"] for e in E)[len(E) // 2]
    gm = sorted(e["g_mfe"] for e in E)[len(E) // 2]
    sw = sorted(e["sett"] for e in E)[len(E) // 2]
    return (f"n {s['n']:4} a favore {s['pos']:5}% media {s['media']:6} med {s['med']:6} t {s['t']:5} | caso {c:6.2f}"
            f" | MFE med {mfe:5} MAE med {mae:6} giorni al MFE {gm:3} durata {sw:3} sett")


def stampa(ops):
    print(f"\noperazioni {len(ops)}, mercati {len({e['k'] for e in ops})}")
    for usc in ("incrocio", "4s", "13s", "26s"):
        print(f"\n===================== USCITA: {usc} =====================")
        for var in ("h0", "h0c", "h5", "h10"):
            print(f"\n-- variante {var}")
            for fam in ("TUTTI", "Valute", "Materie prime", "Indici", "Tassi", "Crypto"):
                for per, nome in ((True, "STUDIO  "), (False, "VERIFICA")):
                    E = [e for e in ops if e["uscita"] == usc and e["var"] == var and e["studio"] == per
                         and (fam == "TUTTI" or e["fam"] == fam)]
                    if E:
                        print(f"   {fam:14} {nome} {riga(E)}")
    print("\n===================== PER MERCATO (variante h5, uscita all'incrocio opposto) =====================")
    per = defaultdict(list)
    for e in ops:
        if e["var"] == "h5" and e["uscita"] == "incrocio":
            per[e["k"]].append(e)
    for k in sorted(per, key=lambda x: (per[x][0]["fam"], x)):
        E = per[k]
        print(f"{k:10} {E[0]['fam']:14} S {riga([e for e in E if e['studio']])}")
        print(f"{'':10} {'':14} V {riga([e for e in E if not e['studio']])}")


if __name__ == "__main__":
    main()
