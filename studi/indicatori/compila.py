#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""studi/indicatori/compila.py - v9.700: dai risultati dello studio al file che legge l'Agente (web/agente/indicatori.json).

USO:  python3 compila.py <mercati: cartella di studio.js> <gruppi: file di studio2.js> <azioni: file di studio3.js ...> [soldi: file di studio4.js]
      Due giri: il primo scrive /tmp/compila_grezzo.json, che serve a studio4.js; il secondo, con soldi.json, scrive il file finale.

AFFIDABILITA' (0-100, 50 = una moneta): probabilita' stimata che la famiglia batta il caso nei prossimi 10 anni, tolti i costi.
Un vantaggio visto in passato puo' essere fortuna o puo' essere finito. Si stima cosi' (Bayes empirico, tutto dai dati):
  1. quanto cambiano davvero i vantaggi da un periodo all'altro (DERIVA) e quanto sono diverse tra loro le famiglie (TAU): si ricavano dalla
     dispersione dei risultati, tolto il rumore di misura;
  2. il gruppo (mercati simili) da' la stima di partenza, il singolo mercato la corregge in base a quanta storia ha (KAPPA);
  3. il risultato si riporta verso zero in proporzione al rumore: poche prove = vicino a 50;
  4. i vantaggi calano col tempo (CALO, misurato tra i due periodi): si toglie anche dal futuro.
  5. TARATURA: la stessa stima fatta SOLO con il primo periodo si confronta con cosa e' successo davvero nel secondo, mercato per mercato, e si
     corregge (due numeri, regressione logistica) finche' "60" vuol dire che e' andata bene circa 60 volte su 100. Tabella "cal" = la prova."""
import glob
import json
import math
import os
import sys

FAM = ["tendenza", "momentum", "oscillatori", "ciclo", "detrend", "divergenza", "range", "volatilita", "pivot", "candele", "stagionalita"]
GR = {"forex": "forex", "cross": "cross", "emergenti": "emergenti", "metalli": "metalli", "energia": "materie", "agricoli": "materie", "azionario": "azionario",
      "settori": "azionario", "obbligazioni": "obbligazioni", "dollaro": "forex", "crypto": "crypto"}
NOMI = {"forex": ["cambi principali", "major currency pairs"], "cross": ["cambi incrociati", "cross rates"], "emergenti": ["valute emergenti", "emerging currencies"], "metalli": ["metalli", "metals"],
        "materie": ["materie prime", "commodities"], "azionario": ["indici e settori", "indices and sectors"], "obbligazioni": ["obbligazioni", "bonds"], "crypto": ["crypto", "cryptocurrencies"], "azioni": ["azioni americane", "US stocks"]}
TAGLIO = {"crypto": "2021-01-01", "azioni": "2018-01-01"}
# mercati la cui fonte ha aperture non vere: si legge lo studio dell'ETF che li segue
PRIMO, ULTIMO = {"crypto": 2014, "azioni": 2011}, {"azioni": "25"}          # primo e ultimo anno dello studio, per le intestazioni
COME = {"XAGUSD.FOREX": "SLV.US", "GSPC.INDX": "SPY.US", "NDX.INDX": "QQQ.US", "DJI.INDX": "DIA.US", "STOXX50E.INDX": "GDAXI.INDX", "FTSE.INDX": "GDAXI.INDX"}
phi = lambda x: .5 * (1 + math.erf(x / math.sqrt(2)))


def es(z):
    """errore standard del rapporto annuo: dal t se c'e', altrimenti dagli anni"""
    if not z:
        return .45
    if z.get("t") and z.get("ir"):
        s = abs(z["ir"] / z["t"])
        if .08 < s < 3:
            return s
    return .45


def stima(a, sa, b, sb, m0, v0, deriva):
    """media e varianza a posteriori del vantaggio FUTURO: partenza N(m0, v0), due periodi con rumore proprio e una deriva tra periodi"""
    p, q = 1 / v0, m0 / v0
    if a is not None:
        w = 1 / (sa * sa + deriva ** 2)          # periodo lontano: vale meno
        p += w
        q += w * a
    if b is not None:
        w = 1 / (sb * sb + deriva ** 2 / 2)
        p += w
        q += w * b
    return q / p, 1 / p + deriva ** 2 / 2


def prob(m, v, calo, anni=10):
    """probabilita' di vedere un risultato sopra il caso in un periodo di `anni`: conta anche il rumore del periodo stesso"""
    return 100 * phi((m + calo) / math.sqrt(v + 1 / anni))


def taratura(L):
    """[(probabilita' grezza, esito)] -> funzione che la riporta alle frequenze vere"""
    lg = lambda p: math.log(min(99.5, max(.5, p)) / (100 - min(99.5, max(.5, p))))
    X, a, b = [(lg(p), 1. if y else 0.) for p, y in L], 0., 1.
    for _ in range(60):                       # Newton
        g0 = g1 = h00 = h01 = h11 = 0
        for x, y in X:
            q = 1 / (1 + math.exp(-(a + b * x)))
            w = q * (1 - q)
            g0 += y - q
            g1 += (y - q) * x
            h00 += w
            h01 += w * x
            h11 += w * x * x
        d = h00 * h11 - h01 * h01
        a, b = a + (h11 * g0 - h01 * g1) / d, b + (h00 * g1 - h01 * g0) / d
    print(f"taratura: a {a:.2f} b {b:.2f}")
    return lambda p: 100 / (1 + math.exp(-(a + b * lg(p))))


def main():
    mer, gru, *azi = [x for x in sys.argv[1:] if "soldi" not in os.path.basename(x)]
    J = json.load(open(gru))
    M = {}
    for f in glob.glob(os.path.join(mer, "*.json")):
        x = json.load(open(f))
        M[x["k"]] = x
    buono = lambda z: z if z and z.get("ir") is not None and z.get("t") is not None else None
    fam = {k: {q: buono(v.get(q)) for q in "abt"} for k, v in J["fam"].items()}
    reg = dict(J["reg"])
    ntit = 0
    if azi:
        gg, rr = {}, {}
        for f in azi:
            z = json.load(open(f))
            ntit += z["fatti"]
            for k, d in z["giorno"].items():
                o = gg.setdefault(k, {})
                for g, (s, n) in d.items():
                    q = o.setdefault(g, [0, 0])
                    q[0] += s
                    q[1] += n
            for k, v in z["reg"].items():
                o = rr.setdefault(k, {"fam": v["fam"], "a": [0] * 5, "b": [0] * 6})
                o["a"] = [x + y for x, y in zip(o["a"], v["a"])]
                o["b"] = [x + y for x, y in zip(o["b"], v["b"])]

        def nw(v):
            n = len(v)
            if n < 250:
                return None
            m = sum(v) / n
            g0 = sum((x - m) ** 2 for x in v) / n
            if g0 <= 0:                          # famiglia che non e' mai entrata in quel periodo: nessuna misura
                return None
            s = g0
            for q in range(1, 6):
                s += 2 * (1 - q / 6) * sum((v[j] - m) * (v[j - q] - m) for j in range(q, n)) / n
            s = max(s, g0 * .2)
            return {"ir": round(m / math.sqrt(g0) * math.sqrt(252), 2), "t": round(m / math.sqrt(s / n), 2), "n": n}
        for k, d in gg.items():
            g = sorted(d)
            v = {x: d[x][0] / d[x][1] for x in g}
            fam[k] = {"a": nw([v[x] for x in g if x < TAGLIO["azioni"]]), "b": nw([v[x] for x in g if x >= TAGLIO["azioni"]]), "t": nw([v[x] for x in g])}
        for k, o in rr.items():
            a, b = o["a"], o["b"]
            if a[2] < 20 or b[2] < 20:
                continue
            reg[k] = {"fam": o["fam"], "ta": round(a[0] / a[2], 2), "na": a[2], "pa": a[3], "tb": round(b[0] / b[2], 2), "nb": b[2], "pb": b[3], "xb": round(b[1] / b[2], 1), "wb": round(100 * b[5] / b[4], 1), "ob": b[4]}
    gruppi = [g for g in NOMI if any(k.startswith(g + "|") for k in fam)]
    # ---- quanto rumore, quanta deriva, quanta differenza vera: dai dati
    P = [(fam.get(f"{g}|{f}") or {}) for g in gruppi for f in FAM]
    P = [(z["a"]["ir"], es(z["a"]), z["b"]["ir"], es(z["b"])) for z in P if z.get("a") and z.get("b")]
    media = lambda v: sum(v) / len(v)
    dq = media([(b - a) ** 2 - sa * sa - sb * sb for a, sa, b, sb in P])
    deriva = math.sqrt(max(.04, dq))
    df = sorted(b - a for a, _, b, _ in P)
    calo = min(0, df[len(df) // 2])
    # differenza stabile tra famiglie: covarianza tra i due periodi (il rumore e la deriva non la gonfiano)
    tau = math.sqrt(max(.02, media([a * b for a, _, b, _ in P])))
    # quanto il singolo mercato si scosta dal suo gruppo, tolto il rumore
    sc = []
    for x in M.values():
        g = GR[x["g"]]
        for f in FAM:
            z = x["fam"].get(f)
            gz = fam.get(f"{g}|{f}")
            if z and z.get("a") and z.get("b") and gz and gz.get("t"):
                sc.append((z["a"]["ir"], z["b"]["ir"], g, f))
    per = {}
    for a, b, g, f in sc:
        per.setdefault((g, f), []).append((a, b))
    cv = []
    for v in per.values():
        if len(v) < 5:
            continue
        ma, mb = media([x[0] for x in v]), media([x[1] for x in v])
        cv.append(media([(x[0] - ma) * (x[1] - mb) for x in v]))
    kappa = math.sqrt(max(.0025, media(cv)))
    print(f"calo {calo:.2f} · deriva {deriva:.2f} · tau {tau:.2f} · kappa {kappa:.2f} · prove {len(P)} · mercati {len(M)} · titoli {ntit}")
    # il gruppo diversifica: il suo rapporto e' piu' alto di quello di un solo mercato. Fattore = rapporto medio singolo / gruppo
    fatt = {}
    for g in gruppi:
        n1 = n2 = 0
        for f in FAM:
            v = per.get((g, f))
            gz = fam.get(f"{g}|{f}") or {}
            if v and gz.get("a") and gz.get("b"):
                n1 += abs(media([x[0] for x in v])) + abs(media([x[1] for x in v]))
                n2 += abs(gz["a"]["ir"]) + abs(gz["b"]["ir"])
        fatt[g] = min(1, n1 / n2) if n2 else .5
    G, Mout, cal = {}, {}, []
    for g in gruppi:
        F = {}
        for f in FAM:
            z = fam.get(f"{g}|{f}") or {}
            if not z.get("t"):
                continue
            a, b = z.get("a"), z.get("b")
            m, v = stima(a["ir"] if a else None, es(a), b["ir"] if b else None, es(b), 0, tau * tau + .02, deriva)
            F[f] = [round(a["ir"], 1) if a else None, round(b["ir"], 1) if b else None, round(prob(m, v, calo))]
        # filtro della stagionalita': quante famiglie migliorano in tutti e due i periodi messi insieme
        su = tot = 0
        for f in FAM[:-1]:
            x, y = fam.get(f"{g}|{f}") or {}, fam.get(f"{g}|{f}+stagione") or {}
            if x.get("b") and y.get("b") and x.get("a") and y.get("a"):
                tot += 1
                su += y["a"]["ir"] + y["b"]["ir"] > x["a"]["ir"] + x["b"]["ir"] + .05
        G[g] = {"n": NOMI[g], "taglio": TAGLIO.get(g, "2016-01-01"), "f": F, "st": [su, tot] if tot >= 5 else None, "top": []}
    # ---- regole: scelte SOLO sul primo periodo. Punteggio = media dei t su tutte le uscite della regola (robusta) piu' quella migliore
    for g in gruppi:
        R = {}
        nm = max([v["na"] for k, v in reg.items() if k.startswith(g + "|")] or [0])
        for k, v in reg.items():
            gg, q, u, vs = k.split("|")
            if gg != g or v["na"] < max(3, nm * .5) or v["nb"] < 3:
                continue
            R.setdefault((q, vs), []).append((v["ta"], u, v))
        L = []
        for (q, vs), z in R.items():
            z.sort(key=lambda x: -x[0])
            m = media([x[0] for x in z])
            L.append((m * .6 + z[0][0] * .4, q, int(vs), z[0][1], z[0][2]))        # punteggio, regola, verso, uscita, conti
        L.sort(key=lambda x: -x[0])
        G[g]["_L"] = L
    # ---- mercati uno per uno
    for k, x in M.items():
        g = GR[x["g"]]
        if g not in G:
            continue
        F = {}
        for f in FAM:
            z = x["fam"].get(f)
            gz = fam.get(f"{g}|{f}") or {}
            if not gz.get("t"):
                continue
            a, b = gz.get("a"), gz.get("b")
            c = fatt[g]
            m, v = stima(a["ir"] * c if a else None, es(a) * c, b["ir"] * c if b else None, es(b) * c, 0, (tau * c) ** 2 + .01, deriva * c)
            if z and z.get("a") and z.get("b"):
                m, v = stima(z["a"]["ir"], es(z["a"]), z["b"]["ir"], es(z["b"]), m, v + kappa ** 2, deriva * c)
            F[f] = [round(z["a"]["ir"], 1) if z and z.get("a") else None, round(z["b"]["ir"], 1) if z and z.get("b") else None, round(prob(m, v, calo * c))]
            # controllo onesto: stima fatta solo con il primo periodo, giudicata sul secondo
            if z and z.get("a") and z.get("b") and a and not x["corta"]:
                m1, v1 = stima(a["ir"] * c, es(a) * c, None, None, 0, (tau * c) ** 2 + .01, deriva * c)
                m1, v1 = stima(z["a"]["ir"], es(z["a"]), None, None, m1, v1 + kappa ** 2, deriva * c)
                cal.append((prob(m1, v1, calo * c, 1 / es(z["b"]) ** 2), z["b"]["ir"] > 0))
        Mout[k] = {"g": g, "f": F}
    vera = taratura(cal)
    for F in [x["f"] for x in G.values()] + [x["f"] for x in Mout.values()]:
        for v in F.values():
            v[2] = round(vera(v[2]))
    fasce = [(0, 20), (20, 35), (35, 50), (50, 65), (65, 101)]
    C = []
    for a, b in fasce:
        v = [(vera(p), y) for p, y in cal if a <= vera(p) < b]
        if len(v) >= 12:
            C.append([round(sum(x[0] for x in v) / len(v)), round(100 * sum(x[1] for x in v) / len(v)), len(v)])
    print("controllo:", C)
    lunghi = [x for x in M.values() if not x["corta"]]
    best = [max((z for z in x["fam"].values() if z.get("t1") is not None), key=lambda z: z["t1"]) for x in lunghi]
    dopo = [sum(1 for z in best if z["t2"] > 0), len(best)]
    print("migliore del passato sul singolo mercato, dopo:", dopo)
    json.dump({"G": G, "M": Mout, "cal": C, "dopo": dopo, "ntit": ntit, "nm": len(M), "calo": calo, "deriva": deriva, "tau": tau, "kappa": kappa}, open("/tmp/compila_grezzo.json", "w"))
    return G, Mout, C, dopo, ntit, len(M)


REGOLE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "regole_elenco.json")      # node -e '...' (vedi LEGGIMI.md): chiave regola -> {id, v, fam}


def uscite(G, Mo, C, dopo, ntit, nm):
    """web/agente/indicatori.json: solo cio' che l'Agente mostra"""
    E = json.load(open(REGOLE))
    fs = [x for x in sys.argv[1:] if "soldi" in os.path.basename(x)]
    SO = json.load(open(fs[0])) if fs else {}
    if not SO:
        print("ATTENZIONE: manca soldi.json (studio4.js): nessuna regola viene consigliata")
    # una regola si consiglia solo se, oltre a battere il caso, e' IN GUADAGNO tolti i costi su almeno 6 mercati su 10, in tutti e due i periodi
    in_guadagno = lambda x: bool(x and x["a"] and x["b"] and x["a"]["su"] >= .6 * x["a"]["n"] and x["b"]["su"] >= .6 * x["b"]["n"])
    conto = lambda x: [x["su"], x["n"], x["anno"], x["mercato"], round(x["dd"]), round(x["ddm"]), round(x["espo"]), x["vinte"]]
    out = {"v": 1, "al": max(x for x in [json.load(open(f))["d2"] for f in glob.glob(os.path.join(sys.argv[1], "*.json"))]), "come": COME,
           "n": {"regole": len([1 for e in E.values() if e["fam"] != "volumi"]), "mercati": nm, "titoli": ntit, "uscite": 8, "dopo": dopo}, "cal": C, "g": {}, "m": {}}
    for g, x in G.items():
        t, L = x["taglio"][:4], x["_L"]
        # MEMORIA del gruppo: le 20 regole migliori del PRIMO periodo (nessuno sguardo al secondo), dopo quanto spesso hanno battuto il caso?
        v20 = [z[4] for z in L[:20]]
        quota = 100 * sum(v["pb"] / v["nb"] for v in v20) / max(1, len(v20))
        tb20 = sum(v["tb"] for v in v20) / max(1, len(v20))
        mem = [round(quota), round(tb20, 2), int(quota >= 55 and tb20 >= .2 and len(v20) == 20 and v20[0]["nb"] >= 8)]
        # regola piu' solida in TUTTI E DUE i periodi, una per famiglia (serve solo se il gruppo ha memoria: altrimenti e' fortuna)
        top, viste = [], set()
        for z in sorted((z for z in L if z[4]["pa"] >= .6 * z[4]["na"] and z[4]["pb"] >= .6 * z[4]["nb"]), key=lambda z: -min(z[4]["ta"], z[4]["tb"])):
            _, q, vs, u, v = z
            so = SO.get(f"{g}|{q}|{u}|{vs}")
            if v["fam"] in viste or min(v["ta"], v["tb"]) < .3 or not in_guadagno(so):
                continue
            viste.add(v["fam"])
            e = E[q]
            top.append({"id": e["id"], "v": e["v"], "fam": v["fam"], "u": [u[0], int(u[1:])], "vs": vs, "na": v["na"], "pa": v["pa"], "nb": v["nb"], "pb": v["pb"], "ta": v["ta"], "tb": v["tb"], "xb": v["xb"], "wb": v["wb"], "sa": conto(so["a"]), "sb": conto(so["b"])})
            if len(top) >= 3:
                break
        # SOLO ACQUISTI contro acquisti e vendite: le stesse regole, mediana dei risultati del secondo periodo
        cop = [(SO[k]["b"], SO[k[:-1] + "1"]["b"]) for k in SO if k.startswith(g + "|") and k.endswith("|0") and SO[k]["b"] and (SO.get(k[:-1] + "1") or {}).get("b")]
        me = lambda v: sorted(v)[len(v) // 2]
        lun = [len(cop)] + [round(me([f(z[i]) for z in cop]), 1) for f in (lambda z: z["anno"], lambda z: z["dd"], lambda z: 100 * z["su"] / z["n"]) for i in (0, 1)] if len(cop) >= 5 else None
        out["g"][g] = {"lun": lun, "n": x["n"], "taglio": x["taglio"], "per": [f"{PRIMO.get(g, 2001)}–{str(int(t) - 1)[2:]}", f"{t}–{ULTIMO.get(g, out['al'][2:4])}"], "f": x["f"], "st": x["st"], "mem": mem, "top": top}
        print("  %-13s memoria %s  %s  %s %s" % (g, mem, [(z["id"], z["v"], z["u"], z["vs"], "%d/%d" % (z["pa"], z["na"]), "%d/%d" % (z["pb"], z["nb"]), z["tb"], z["sa"], z["sb"]) for z in top], "solo acquisti", lun))
    for k, x in Mo.items():
        if k in COME:
            continue
        out["m"][k] = x
    p0 = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "web", "agente", "indicatori.json")
    p = os.environ.get("INDICATORI_USCITA") or p0            # il giro mensile (cot_radar/studio_mese.py) scrive altrove e controlla prima di sostituire
    try:                                              # strategie (studi/strategie) e candele (studi/candele) restano dove sono
        vecchio = json.load(open(p0, encoding="utf-8"))
        out.update({k: vecchio[k] for k in ("str", "cand") if k in vecchio})
    except (OSError, ValueError):
        pass
    json.dump(out, open(p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("scritto", os.path.getsize(p) // 1024, "KB")


if __name__ == "__main__":
    G, Mo, C, dopo, ntit, nm = main()
    for g in G:
        print("==", g, "st", G[g]["st"], {f: v for f, v in G[g]["f"].items()})
        for p, q, vs, u, v in G[g]["_L"][:7]:
            print("     %.2f %-20s v%d %-4s A %+.2f %d/%d  B %+.2f %d/%d  x %+.0f bp w %.0f%%" % (p, q, vs, u, v["ta"], v["pa"], v["na"], v["tb"], v["pb"], v["nb"], v["xb"], v["wb"]))
    uscite(G, Mo, C, dopo, ntit, nm)
