# -*- coding: utf-8 -*-
"""
studio_costo_vita.py - COME I PREZZI DELL'ENERGIA ARRIVANO A POMPA E BOLLETTA (Ya, 07/12/2026). Solo studio: non tocca il sito.

DOMANDE (fissate PRIMA di guardare i risultati)
  1) Carburanti: di quanto e dopo quante settimane una variazione del Brent arriva al prezzo di benzina e gasolio?
     Sale piu' in fretta di quanto scende ("razzo e piuma")?
  2) Composizione del prezzo alla pompa oggi: tasse (accisa + IVA), materia prima (Brent), raffinazione/margini.
  3) Bollette: di quanto e dopo quanti mesi una variazione del prezzo del gas europeo arriva all'indice dei prezzi
     di luce e gas in Italia?
  4) Fase economica: come si muovono carburanti e bollette in espansione e in recessione, e negli episodi storici.
  5) COT: le posizioni dei grandi operatori su petrolio e gasolio anticipano il Brent delle 4 settimane dopo?
     (vale solo se il test passa sia nel periodo di sviluppo sia in quello di verifica)

DATI (tutti pubblici)
  - MASE (Ministero dell'Ambiente e della Sicurezza Energetica): prezzi medi settimanali alla pompa dal 2005, euro/1000 l.
  - FRED: Brent giornaliero (DCOILBRENTEU), cambio euro/dollaro (DEXUSEU), gas naturale Europa mensile (PNGASEUUSDM, FMI),
    indici HICP Italia (Eurostat): elettricita' CP0451, gas CP0452, carburanti CP0722, generale CP0000;
    recessioni Italia (ITARECDM, fino al 2022) e PIL reale trimestrale (CLVMNACSCAB1GQIT).
  - CFTC COT: WTI 067651, gasolio NY (ULSD) 022651.
  - ACCISE (euro/1000 l): 2012-2022 benzina 728,40 gasolio 617,40; taglio 22/03/2022-30/11/2022 -305 (250 + IVA) ->
    si usa -250 sull'accisa; 01/12/2022-31/12/2022 -150; dal 15/05/2025 benzina 713,40 gasolio 632,40 (ACI);
    dal 01/01/2026 672,90 entrambe (Il Post, 31/12/2025). Prima del 2012 l'accisa cambiava spesso: la scomposizione
    usa solo i dati dal 2012; il passaggio del Brent usa le VARIAZIONI settimanali escludendo le settimane con cambio accisa.
USO: python studi/studio_costo_vita.py <cartella dati>
"""
import csv
import math
import os
import sys
from datetime import date, timedelta

LITRI_BARILE = 158.987
IVA = 0.22
CAMBIO = "2016-01-01"          # sviluppo prima, verifica dopo (come gli altri studi)


# ---------- lettura dati ----------
def fred(cart, nome):
    """{data iso: valore} da un CSV di FRED (salta i valori mancanti '.')."""
    out = {}
    with open(os.path.join(cart, nome + ".csv")) as f:
        for r in csv.reader(f):
            if len(r) < 2 or not r[0][:1].isdigit() or r[1] in ("", "."):
                continue
            out[r[0]] = float(r[1])
    return out


def num_it(s):
    """'1.941,59' -> 1941.59 ; '1.088' (senza virgola, gia' in migliaia) -> 1088."""
    if not s:
        return None
    if "," in s:
        return float(s.replace(".", "").replace(",", "."))
    return float(s.replace(".", "")) if s.count(".") == 1 and len(s.split(".")[1]) == 3 else float(s)


def mase(cart):
    """[(data, benzina euro/l, gasolio euro/l)] settimanale."""
    out = []
    with open(os.path.join(cart, "mase.csv")) as f:
        for r in csv.DictReader(f):
            b, g = num_it(r["BENZINA"]), num_it(r["GASOLIO_AUTO"])
            if b and g:
                out.append((r["DATA_RILEVAZIONE"], b / 1000, g / 1000))
    return out


def accisa(d, tipo):
    """Accisa in euro/l alla data d (iso) per 'b' benzina o 'g' gasolio; None prima del 2012 (troppi cambi)."""
    if d < "2012-01-01":
        return None
    if "2022-03-22" <= d <= "2022-11-30":
        return (728.40 if tipo == "b" else 617.40) / 1000 - 0.250
    if "2022-12-01" <= d <= "2022-12-31":
        return (728.40 if tipo == "b" else 617.40) / 1000 - 0.150
    if d >= "2026-01-01":
        return 0.6729
    if d >= "2025-05-15":
        return (713.40 if tipo == "b" else 632.40) / 1000
    return (728.40 if tipo == "b" else 617.40) / 1000


CAMBI_ACCISA = ["2022-03-22", "2022-12-01", "2023-01-01", "2025-05-15", "2026-01-01"]


def brent_eur_litro(brent, cambio, d0, d1):
    """Media del Brent in euro/l tra d0 (escluso) e d1 (incluso)."""
    v = []
    d = date.fromisoformat(d0) + timedelta(days=1)
    while d <= date.fromisoformat(d1):
        s = d.isoformat()
        if s in brent and s in cambio:
            v.append(brent[s] / cambio[s] / LITRI_BARILE)
        d += timedelta(days=1)
    return sum(v) / len(v) if v else None


# ---------- strumenti statistici ----------
def ols(Y, X):
    """Minimi quadrati con intercetta: coefficienti, errori standard (robusti HC1), R2. X = lista di righe."""
    n, k = len(Y), len(X[0]) + 1
    A = [[1.0] + list(x) for x in X]
    # (A'A)^-1 con eliminazione di Gauss
    M = [[sum(A[r][i] * A[r][j] for r in range(n)) for j in range(k)] for i in range(k)]
    I = [[float(i == j) for j in range(k)] for i in range(k)]
    for c in range(k):
        p = max(range(c, k), key=lambda r: abs(M[r][c]))
        M[c], M[p], I[c], I[p] = M[p], M[c], I[p], I[c]
        dv = M[c][c]
        M[c] = [x / dv for x in M[c]]; I[c] = [x / dv for x in I[c]]
        for r in range(k):
            if r != c:
                f = M[r][c]
                M[r] = [a - f * b for a, b in zip(M[r], M[c])]; I[r] = [a - f * b for a, b in zip(I[r], I[c])]
    Aty = [sum(A[r][i] * Y[r] for r in range(n)) for i in range(k)]
    b = [sum(I[i][j] * Aty[j] for j in range(k)) for i in range(k)]
    e = [Y[r] - sum(A[r][i] * b[i] for i in range(k)) for r in range(n)]
    S = [[sum(A[r][i] * A[r][j] * e[r] ** 2 for r in range(n)) for j in range(k)] for i in range(k)]
    V = [[sum(I[i][a] * S[a][c] * I[c][j] for a in range(k) for c in range(k)) * n / (n - k) for j in range(k)] for i in range(k)]
    my = sum(Y) / n
    r2 = 1 - sum(x * x for x in e) / sum((y - my) ** 2 for y in Y)
    return b, [math.sqrt(max(V[i][i], 0)) for i in range(k)], r2


def corr(a, b):
    n = len(a); ma, mb = sum(a) / n, sum(b) / n
    sa = math.sqrt(sum((x - ma) ** 2 for x in a)); sb = math.sqrt(sum((x - mb) ** 2 for x in b))
    return sum((x - ma) * (y - mb) for x, y in zip(a, b)) / (sa * sb) if sa and sb else 0.0


# ---------- 1) e 2) carburanti ----------
def carburanti(cart):
    P = mase(cart)
    brent, cambio = fred(cart, "DCOILBRENTEU"), fred(cart, "DEXUSEU")
    righe = []
    for i in range(1, len(P)):
        d0, d1 = P[i - 1][0], P[i][0]
        br = brent_eur_litro(brent, cambio, d0, d1)
        righe.append({"d": d1, "b": P[i][1], "g": P[i][2], "br": br})
    righe = [r for r in righe if r["br"] is not None]
    print("\n=== 1) CARBURANTI: passaggio del Brent al prezzo alla pompa (settimanale, %s - %s) ===" % (righe[0]["d"], righe[-1]["d"]))
    LAG = 6
    esiti = {}
    for tipo, nome in (("b", "BENZINA"), ("g", "GASOLIO")):
        for periodo, filtro in (("tutto", lambda d: True), ("sviluppo", lambda d: d < CAMBIO), ("verifica", lambda d: d >= CAMBIO)):
            Y, X = [], []
            for i in range(LAG + 1, len(righe)):
                d = righe[i]["d"]
                if not filtro(d):
                    continue
                if any(righe[i - 1]["d"] < c <= d for c in CAMBI_ACCISA):     # settimana con cambio accisa: fuori
                    continue
                # variazione del prezzo alla pompa SENZA IVA (l'IVA moltiplica tutto: si toglie per confrontare euro con euro)
                Y.append((righe[i][tipo] - righe[i - 1][tipo]) / (1 + IVA))
                X.append([righe[i - k]["br"] - righe[i - k - 1]["br"] for k in range(LAG + 1)])
            b, se, r2 = ols(Y, X)
            cum = sum(b[1:]); cum_se = math.sqrt(sum(s * s for s in se[1:]))      # approssimazione (covarianze ignorate)
            esiti[(tipo, periodo)] = (b[1:], cum)
            print("%-8s %-9s n=%4d  passaggio totale %.2f (±%.2f)  per settimana: %s  R2 %.2f" % (
                nome, periodo, len(Y), cum, 2 * cum_se, " ".join("%+.2f" % x for x in b[1:]), r2))
    # razzo e piuma: separo rialzi e ribassi del Brent
    print("\n--- razzo e piuma (tutto il periodo): passaggio dei RIALZI e dei RIBASSI del Brent in 6 settimane ---")
    for tipo, nome in (("b", "BENZINA"), ("g", "GASOLIO")):
        Y, X = [], []
        for i in range(LAG + 1, len(righe)):
            d = righe[i]["d"]
            if any(righe[i - 1]["d"] < c <= d for c in CAMBI_ACCISA):
                continue
            Y.append((righe[i][tipo] - righe[i - 1][tipo]) / (1 + IVA))
            dd = [righe[i - k]["br"] - righe[i - k - 1]["br"] for k in range(LAG + 1)]
            X.append([max(x, 0) for x in dd] + [min(x, 0) for x in dd])
        b, se, r2 = ols(Y, X)
        su, giu = b[1:LAG + 2], b[LAG + 2:]
        print("%-8s rialzi: dopo 1 sett %.2f, dopo 3 %.2f, totale %.2f | ribassi: dopo 1 sett %.2f, dopo 3 %.2f, totale %.2f" % (
            nome, sum(su[:2]), sum(su[:4]), sum(su), sum(giu[:2]), sum(giu[:4]), sum(giu)))

    # 2) composizione del prezzo nell'ultima settimana e media 2024-2025
    print("\n=== 2) COMPOSIZIONE DEL PREZZO (euro/l) ===")
    for lab, sel in (("ultima settimana " + righe[-1]["d"], righe[-1:]), ("media 2019", [r for r in righe if r["d"][:4] == "2019"]),
                     ("media 2022", [r for r in righe if r["d"][:4] == "2022"]), ("media 2025", [r for r in righe if r["d"][:4] == "2025"])):
        for tipo, nome in (("b", "benzina"), ("g", "gasolio")):
            p = sum(r[tipo] for r in sel) / len(sel)
            ac = sum(accisa(r["d"], tipo) for r in sel) / len(sel)
            br = sum(r["br"] for r in sel) / len(sel)
            iva = p - p / (1 + IVA)
            resto = p - iva - ac - br
            print("%-28s %-8s prezzo %.3f = accisa %.3f (%2.0f%%) + IVA %.3f (%2.0f%%) + Brent %.3f (%2.0f%%) + raffinazione, "
                  "logistica e margini %.3f (%2.0f%%)" % (lab, nome, p, ac, 100 * ac / p, iva, 100 * iva / p, br, 100 * br / p, resto, 100 * resto / p))
    return righe


# ---------- 3) bollette ----------
def mensile(serie):
    return {k[:7]: v for k, v in serie.items()}


def bollette(cart):
    gas = mensile(fred(cart, "PNGASEUUSDM"))
    cam = {}
    for k, v in fred(cart, "DEXUSEU").items():
        cam.setdefault(k[:7], []).append(v)
    gas_eur = {m: gas[m] / (sum(cam[m]) / len(cam[m])) for m in gas if m in cam}      # gas in euro
    print("\n=== 3) BOLLETTE: passaggio del prezzo del gas europeo agli indici dei prezzi in Italia (mensile) ===")
    LAG = 12
    for cod, nome in (("CP0452ITM086NEST", "GAS (bolletta)"), ("CP0451ITM086NEST", "LUCE (bolletta)")):
        h = mensile(fred(cart, cod))
        mesi = sorted(m for m in h if m in gas_eur)
        for periodo, filtro in (("tutto", lambda m: True), ("sviluppo", lambda m: m < CAMBIO[:7]), ("verifica", lambda m: m >= CAMBIO[:7])):
            Y, X = [], []
            for i in range(LAG + 1, len(mesi)):
                if not filtro(mesi[i]):
                    continue
                Y.append(math.log(h[mesi[i]] / h[mesi[i - 1]]))
                X.append([math.log(gas_eur[mesi[i - k]] / gas_eur[mesi[i - k - 1]]) for k in range(LAG + 1)])
            b, se, r2 = ols(Y, X)
            cum = sum(b[1:])
            c3, c6 = sum(b[1:5]), sum(b[1:8])
            print("%-16s %-9s n=%3d  elasticita' totale in 12 mesi %.2f | entro 3 mesi %.2f, entro 6 mesi %.2f  R2 %.2f" % (
                nome, periodo, len(Y), cum, c3, c6, r2))
    return gas_eur


# ---------- 4) fasi economiche ed episodi ----------
def fasi(cart, righe, gas_eur):
    rec = {}
    for k, v in fred(cart, "ITARECDM").items():
        rec[k[:7]] = v                                 # 1 = recessione (OECD), fino al 2022
    pil = fred(cart, "CLVMNACSCAB1GQIT")
    q = sorted(pil)
    for i in range(1, len(q)):                         # dopo il 2022: recessione = PIL in calo nel trimestre
        if q[i][:7] > "2022-08":
            for m in range(3):
                mm = date.fromisoformat(q[i]).replace(day=1)
                mese = date(mm.year + (mm.month - 1 + m) // 12, (mm.month - 1 + m) % 12 + 1, 1).isoformat()[:7]
                rec[mese] = 1.0 if pil[q[i]] < pil[q[i - 1]] else 0.0
    h_el, h_gas, h_tot = (mensile(fred(cart, c)) for c in ("CP0451ITM086NEST", "CP0452ITM086NEST", "CP0000ITM086NEST"))
    print("\n=== 4) FASE ECONOMICA: variazione media in un anno (%) secondo la fase del mese di partenza ===")
    for fase, val in (("espansione", 0.0), ("recessione", 1.0)):
        out = {}
        for nome, s in (("luce", h_el), ("gas", h_gas), ("prezzi in generale", h_tot)):
            v = []
            for m in s:
                y, mo = int(m[:4]), int(m[5:7])
                m12 = "%04d-%02d" % (y + 1, mo)
                if m in rec and rec[m] == val and m12 in s:
                    v.append(100 * (s[m12] / s[m] - 1))
            out[nome] = (sum(v) / len(v), len(v)) if v else (None, 0)
        print("%-11s " % fase + " | ".join("%s %+.1f%% (%d mesi)" % (k, x[0], x[1]) for k, x in out.items() if x[0] is not None))
    # episodi: variazione di Brent, gas, pompa e bollette dal primo all'ultimo mese
    br_m = {}
    for r in righe:
        br_m.setdefault(r["d"][:7], []).append(r)
    def pompa(m, t):
        L = br_m.get(m)
        return sum(x[t] for x in L) / len(L) if L else None
    def brm(m):
        L = br_m.get(m)
        return sum(x["br"] for x in L) / len(L) if L else None
    EP = [("2007-07", "2008-07", "Petrolio record prima della crisi"), ("2008-07", "2009-03", "Crisi finanziaria"),
          ("2014-06", "2016-01", "Petrolio dimezzato"), ("2020-01", "2020-04", "Covid"),
          ("2021-01", "2022-08", "Crisi del gas e guerra in Ucraina"), ("2022-08", "2024-02", "Rientro dopo la crisi del gas"),
          ("2026-02", "2026-10", "Crisi di Hormuz")]
    print("\n--- episodi (variazione dal mese di inizio al mese di fine) ---")
    for a, z, nome in EP:
        def ch(s, f=lambda x: x):
            va, vz = s(a), s(z)
            return "%+5.0f%%" % (100 * (vz / va - 1)) if va and vz else "  n.d."
        print("%-36s %s..%s  Brent %s  gas %s  benzina %s  gasolio %s  bolletta luce %s  bolletta gas %s  inflazione %s" % (
            nome, a, z, ch(brm), ch(lambda m: gas_eur.get(m)), ch(lambda m: pompa(m, "b")), ch(lambda m: pompa(m, "g")),
            ch(lambda m: h_el.get(m)), ch(lambda m: h_gas.get(m)), ch(lambda m: h_tot.get(m))))


# ---------- 5) COT ----------
def cot(cart, righe):
    """Indice COT 0-100 sui non commercial netti (3 anni) di WTI e gasolio: anticipa il Brent a 4 settimane?"""
    S = {}
    with open(os.path.join(cart, "COT.csv")) as f:
        for r in csv.DictReader(f):
            if r["cftc_contract_market_code"] in ("067651", "022651"):
                S.setdefault(r["cftc_contract_market_code"], []).append(
                    (r["report_date_as_yyyy_mm_dd"], (float(r["noncomm_positions_long_all"]) - float(r["noncomm_positions_short_all"])) / float(r["open_interest_all"])))
    brent = fred(cart, "DCOILBRENTEU")
    giorni = sorted(brent)
    def br_dopo(d, n):
        i = next((k for k, g in enumerate(giorni) if g >= d), None)
        return (brent[giorni[i]], brent[giorni[min(i + n, len(giorni) - 1)]]) if i is not None and i + n < len(giorni) else None
    print("\n=== 5) COT: posizione dei grandi operatori (indice 0-100 su 3 anni) e Brent nelle 4 settimane dopo ===")
    for cod, nome in (("067651", "WTI"), ("022651", "GASOLIO NY")):
        L = sorted(S[cod])
        for periodo, filtro in (("sviluppo", lambda d: d < CAMBIO), ("verifica", lambda d: d >= CAMBIO)):
            alto, basso, xs, ys = [], [], [], []
            for i in range(156, len(L)):
                d = L[i][0]
                if not filtro(d):
                    continue
                fin = [x[1] for x in L[i - 156:i + 1]]
                lo, hi = min(fin), max(fin)
                idx = 100 * (L[i][1] - lo) / (hi - lo) if hi > lo else 50
                b = br_dopo(d, 20)
                if not b:
                    continue
                r = 100 * (b[1] / b[0] - 1)
                xs.append(idx); ys.append(r)
                (alto if idx >= 80 else basso if idx <= 20 else []).append(r)
            m = lambda v: sum(v) / len(v) if v else float("nan")  # noqa: E731
            print("%-10s %-9s settimane %4d  correlazione %+.2f | indice >=80: Brent %+.2f%% (%d) | indice <=20: Brent %+.2f%% (%d)" % (
                nome, periodo, len(xs), corr(xs, ys), m(alto), len(alto), m(basso), len(basso)))


def main():
    cart = sys.argv[1]
    righe = carburanti(cart)
    gas_eur = bollette(cart)
    fasi(cart, righe, gas_eur)
    cot(cart, righe)


if __name__ == "__main__":
    main()
