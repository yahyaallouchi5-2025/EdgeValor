# -*- coding: utf-8 -*-
"""
studio_quadro_mondo.py - Il Quadro a 3 mesi regge anche FUORI dagli USA? (Ya, 12/12/2026: "anche le estere hanno i loro
bilanci ufficiali: Europa, Giappone, Cina, Australia, Regno Unito, Canada").

DATI
  prezzi   storico mensile dell'Azionario (ramo "azioni", cartella grezzi): prezzi di fine mese dal 1995 circa;
  bilanci  conti annuali pubblicati dalle societa' nel loro paese, letti dalla stessa fonte dei prezzi (ultimi 4 anni):
           utile netto e azioni in circolazione a fine anno. Un bilancio si usa da 4 mesi dopo la chiusura dell'anno.
AREE       Europa (Londra, Milano, Francoforte, Parigi, Amsterdam, Madrid, Bruxelles, Helsinki), Giappone, Cina e Hong
           Kong, India, Canada, Australia. I terzi (forza, volatilita') si calcolano DENTRO l'area, mese per mese.
DUE PROVE
  A) solo i 4 dati di prezzo (trend, forza, volatilita', stagionalita'), 2010-2026, divisa in 2010-2017 e 2018-2026;
     gruppi: punteggio <= -1, da 0 a +1, >= +2;
  B) i 6 dati con le soglie del terminale (>= +3 favorevole, <= -1 sfavorevole), solo dove c'e' il bilancio: 2023-2026.
LIMITI DICHIARATI
  - l'universo sono le azioni che OGGI sono negli indici: mancano quelle uscite o fallite (i numeri assoluti sono piu'
    belli del vero; il confronto tra gruppi resta utile ma e' meno severo di quello USA);
  - la prova B copre poco piu' di 3 anni: un solo tipo di mercato;
  - rendimenti in valuta locale, senza dividendi dove lo storico non li include.
USO: python studi/studio_quadro_mondo.py <cartella grezzi> <cartella bilanci> <cartella azioni>  -> stampa i risultati
"""
import glob
import json
import math
import os
import sys

AREE = {"EU": ("L", "MI", "DE", "PA", "AS", "MC", "BR", "HE"), "JP": ("T",), "CN": ("HK", "SS"), "IN": ("NS",),
        "CA": ("TO",), "AU": ("AX",)}
NOMI = {"EU": "Europa", "JP": "Giappone", "CN": "Cina e Hong Kong", "IN": "India", "CA": "Canada", "AU": "Australia",
        "TUTTE": "Tutte le aree"}
MIN_AREA = 30                 # titoli validi nel mese per calcolare i terzi dell'area
RITARDO = 4                   # mesi tra la chiusura dell'anno e l'uso del bilancio
MAX_ETA = 18


def mese(m, k):
    y, mm = int(m[:4]), int(m[5:7]) + k
    y += (mm - 1) // 12
    return "%04d-%02d" % (y, (mm - 1) % 12 + 1)


def area_di(t):
    suff = t.rsplit(".", 1)[1] if "." in t else ""
    for a, s in AREE.items():
        if suff in s:
            return a
    return None


def serie(percorso):
    """{fine anno: {chiave: valore}} dal file della fonte"""
    out = {}
    try:
        d = json.load(open(percorso))
    except (OSError, ValueError):
        return out
    for r in (d.get("timeseries") or {}).get("result") or []:
        k = r["meta"]["type"][0]
        for x in r.get(k) or []:
            if x and x.get("reportedValue"):
                out.setdefault(x["asOfDate"], {})[k] = x["reportedValue"]["raw"]
    return out


def terzi(v):
    o = sorted(v, key=v.get)
    n = len(o)
    return {t: (-1 if i < n / 3 else 1 if i >= 2 * n / 3 else 0) for i, t in enumerate(o)}


def main(grezzi, bil, azi):
    P, B = {}, {}
    for f in glob.glob(os.path.join(grezzi, "*.json")):
        t = os.path.basename(f)[:-5]
        a = area_di(t)
        if not a:
            continue
        try:
            d = json.load(open(f))
        except ValueError:
            continue
        pm = {m: v for m, v in d.get("m") or [] if v and v > 0}
        if len(pm) >= 30:
            P[t] = pm
        s, z = serie(os.path.join(bil, t + ".json")), serie(os.path.join(azi, t + ".json"))
        anni = []
        for fine in sorted(s):
            anni.append((fine, s[fine].get("annualNetIncome"), (z.get(fine) or {}).get("annualOrdinarySharesNumber")))
        B[t] = anni
    print("titoli con prezzi: %d  (per area: %s)" % (len(P), ", ".join(
        "%s %d" % (a, sum(1 for t in P if area_di(t) == a)) for a in AREE)))
    casi = []                                    # (area, mese, pt4, pt6 o None, rendimento a 3 mesi)
    m = "2010-01"
    while m <= "2026-09":
        per_area = {}
        for t, pm in P.items():
            p = [pm.get(mese(m, -k)) for k in range(14)]
            f3 = pm.get(mese(m, 3))
            if f3 is None or any(v is None for v in p) or sum(1 for x in pm if x <= m) < 26:
                continue
            ma, ma3 = sum(p[0:10]) / 10, sum(p[3:13]) / 10
            trend = 1 if (p[0] > ma and ma > ma3) else -1 if (p[0] < ma and ma < ma3) else 0
            r = [p[k] / p[k + 1] - 1 for k in range(12)]
            mu = sum(r) / 12
            vol = math.sqrt(sum((x - mu) ** 2 for x in r) / 12)
            su = n = 0
            for a in range(1, 21):
                p0, p1 = pm.get(mese(m, -12 * a)), pm.get(mese(m, -12 * a + 3))
                if p0 and p1:
                    n += 1
                    su += p1 > p0
            stag = 0 if n < 8 else 1 if su / n >= 0.7 else -1 if su / n <= 0.4 else 0
            utile = az = None
            anni = [x for x in B.get(t) or [] if mese(x[0][:7], RITARDO) <= m]
            if anni:
                u = anni[-1]
                eta = (int(m[:4]) - int(u[0][:4])) * 12 + int(m[5:7]) - int(u[0][5:7])
                if eta <= MAX_ETA and u[1] is not None:
                    utile = 1 if u[1] > 0 else -1
                    az = 0
                    if len(anni) >= 2 and u[2] and anni[-2][2]:
                        q = u[2] / anni[-2][2] - 1
                        if -0.25 < q < 0.25:               # oltre: frazionamento o operazione straordinaria, non si usa
                            az = 1 if q < -0.01 else -1 if q > 0.05 else 0
            per_area.setdefault(area_di(t), {})[t] = (trend, p[1] / p[12], vol, stag, utile, az, f3 / p[0] - 1)
        for a, x in per_area.items():
            if len(x) < MIN_AREA:
                continue
            fz, vl = terzi({t: v[1] for t, v in x.items()}), terzi({t: v[2] for t, v in x.items()})
            for t, v in x.items():
                pt4 = v[0] + fz[t] - vl[t] + v[3]
                casi.append((a, m, pt4, None if v[4] is None else pt4 + v[4] + v[5], v[6]))
        m = mese(m, 1)

    def riga(nome, c):
        if not c:
            return "    %-24s nessun caso" % nome
        n = len(c)
        return "    %-24s n=%6d  positivi %5.1f%%  perdita oltre 15%% %5.1f%%  mediana %+5.1f%%" % (
            nome, n, 100 * sum(1 for x in c if x > 0) / n, 100 * sum(1 for x in c if x <= -0.15) / n,
            100 * sorted(c)[n // 2])

    for titolo, da, a_, sei in (("PROVA A - 4 dati di prezzo, 2010-2017", "2010-01", "2017-12", False),
                                ("PROVA A - 4 dati di prezzo, 2018-2026", "2018-01", "2026-09", False),
                                ("PROVA B - 6 dati, soglie del terminale, dal 2023", "2023-01", "2026-09", True)):
        print("\n" + titolo)
        for a in list(AREE) + ["TUTTE"]:
            c = [x for x in casi if (a == "TUTTE" or x[0] == a) and da <= x[1] <= a_ and (not sei or x[3] is not None)]
            if not c:
                continue
            print("  " + NOMI[a])
            print(riga("tutte le azioni", [x[4] for x in c]))
            if sei:
                gr = (("favorevole (>= +3)", lambda x: x[3] >= 3), ("neutro", lambda x: -1 < x[3] < 3),
                      ("sfavorevole (<= -1)", lambda x: x[3] <= -1))
            else:
                gr = ((">= +2", lambda x: x[2] >= 2), ("da 0 a +1", lambda x: 0 <= x[2] <= 1), ("<= -1", lambda x: x[2] <= -1))
            for nome, f in gr:
                print(riga(nome, [x[4] for x in c if f(x)]))


if __name__ == "__main__":
    main(*sys.argv[1:4])
