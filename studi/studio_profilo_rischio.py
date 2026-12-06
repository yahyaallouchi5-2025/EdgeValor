# -*- coding: utf-8 -*-
"""
studio_profilo_rischio.py - CARTA D'IDENTITA' DEI 3 PORTAFOGLI (Ya, 06/12/2026). Solo dati, nessuna modifica.
Per ogni profilo (regole del sito v9.263, euro, acquisto prudente, Treasury coperti, costi 0,10%) e per l'S&P 500:
  1) PESI: base del profilo e peso medio reale nello storico (il filtro di trend toglie i mercati sotto la media)
  2) VOLATILITA' COME COSTO: media aritmetica annua dei mesi meno rendimento composto = "freno da volatilita'"
     (circa volatilita'^2 / 2): quanto rendimento si perde solo perche' il portafoglio oscilla
  3) DRAWDOWN: massimo, quanti episodi oltre -5% e -10%, mesi medi per recuperare, % del tempo sotto il massimo
  4) ROTAZIONI: mercati entrati e usciti all'anno, rotazioni con scambi all'anno, capitale scambiato e costo annuo
  5) ASIMMETRIA: asimmetria dei mesi (skew), media dei mesi positivi e negativi, rapporto guadagni/perdite,
     cattura al rialzo e al ribasso contro l'S&P 500 (mesi in cui l'S&P sale / scende)
USO: python studi/studio_profilo_rischio.py <cartella storico> <satellite.json>
"""
import json
import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from cot_radar import portafogli as P          # noqa: E402


def mensili(c):
    m = {}
    for d, v in c:
        m[d[:7]] = v
    ks = sorted(m)
    return ks[1:], [m[b] / m[a] - 1 for a, b in zip(ks[:-1], ks[1:])]


def episodi(c, soglia):
    """Episodi di drawdown oltre la soglia: (profondita', mesi per recuperare o None)."""
    out, picco, dpicco, fondo, attivo = [], c[0][1], c[0][0], 0.0, False
    for d, v in c:
        if v >= picco:
            if attivo:
                mesi = (int(d[:4]) - int(dpicco[:4])) * 12 + int(d[5:7]) - int(dpicco[5:7])
                out.append((fondo, mesi))
            picco, dpicco, fondo, attivo = v, d, 0.0, False
        else:
            fondo = min(fondo, v / picco - 1)
            if fondo <= -soglia:
                attivo = True
    if attivo:
        out.append((fondo, None))
    return out


def main():
    cartella, satf = sys.argv[1], sys.argv[2]
    px = P.prezzi(scarica=None, cartella=cartella)
    ss = P.serie_satellite(json.load(open(satf, encoding="utf-8")), [d for d, _ in px["SPY"]])
    if ss:
        px["SAT"] = ss
    fx, te = P.cambio_eur(cartella), P.tassi_eur(cartella)
    ih = P.ief_coperto(px["IEF"], fx, te, P.tassi_usa(cartella))
    if ih:
        px["IEF_H"] = ih
    g = P.Griglia(px)
    giorni = P.date_ribilancio(g)
    P.CRESCITA_CALO.clear()
    P.CRESCITA_CALO.update(P.fasi_crescita(cartella))
    sost = P._coperti(g, fx, {"AZ": "SPY"})
    sp = P.simula_prudente(g, {giorni[0]: {"SP500": 1.0}}, giorni[0], fx=fx, tassi=te)
    ksp, rsp = mensili(sp)
    msp = dict(zip(ksp, rsp))
    anni = (len(g.date) - giorni[0]) / 252
    print(f"Periodo {g.date[giorni[0]]} - {g.date[-1]} ({anni:.1f} anni), euro, costi inclusi.")
    righe = {}
    for prof in P.PROFILI + [None]:
        nome = prof["nome"] if prof else "S&P 500"
        if prof:
            piani, prec, storia = {}, None, []
            for i in giorni:
                pesi, _, _ = P.scegli(prof, g, i, {})
                ins = frozenset(k for k in pesi if k != "CASH")
                if prof.get("difesa_calo") and P.CRESCITA_CALO.get(P._mese_meno(g.date[i][:7], 1)):
                    ins = ins | {"_difesa"}
                if prec is None or ins != prec or g.date[i][5:7] in P.TRIMESTRI:
                    piani[i] = pesi
                prec = ins
                storia.append(pesi)
            scambi = []
            c = P.simula_prudente(g, piani, giorni[0], sostituisci=sost, fx=fx, tassi=te, scambi=scambi)
        else:
            c, storia, piani, scambi = sp, [], {}, []
        ks, r = mensili(c)
        n = len(r)
        st = P.statistiche(c)
        media = sum(r) / n
        sd = math.sqrt(sum((x - media) ** 2 for x in r) / (n - 1))
        arit = ((1 + media) ** 12 - 1) * 100          # media dei mesi, composta su 12 mesi
        skew = sum((x - media) ** 3 for x in r) / n / sd ** 3
        pos, neg = [x for x in r if x > 0], [x for x in r if x < 0]
        up = [(x, msp[k]) for k, x in zip(ks, r) if k in msp and msp[k] > 0]
        dn = [(x, msp[k]) for k, x in zip(ks, r) if k in msp and msp[k] < 0]
        cat_up = sum(a for a, _ in up) / sum(b for _, b in up) * 100
        cat_dn = sum(a for a, _ in dn) / sum(b for _, b in dn) * 100
        e5, e10 = episodi(c, 0.05), episodi(c, 0.10)
        rec = [m for _, m in e5 if m is not None]
        picco, sotto = 0, 0
        for _, v in c:
            picco = max(picco, v)
            sotto += v < picco * 0.95                    # tempo con un drawdown oltre il 5%
        righe[nome] = dict(cagr=st["cagr"], vol=st["vol"], arit=arit, freno=arit - st["cagr"], maxdd=st["maxdd"],
                           e5=len(e5), e10=len(e10), rec=sum(rec) / len(rec) if rec else None, sotto=sotto / len(c) * 100,
                           skew=skew, mpos=sum(pos) / len(pos) * 100, mneg=sum(neg) / len(neg) * 100,
                           gp=sum(pos) / -sum(neg), cup=cat_up, cdn=cat_dn, quota_pos=len(pos) / n * 100)
        if prof:
            entr = usc = 0
            for a, b in zip(storia[:-1], storia[1:]):
                sa, sb = {k for k in a if k != "CASH"}, {k for k in b if k != "CASH"}
                entr += len(sb - sa)
                usc += len(sa - sb)
            tot = sum(x for x in scambi) if scambi and isinstance(scambi[0], (int, float)) else None
            righe[nome].update(entr=entr / anni, usc=usc / anni, rot=len(piani) / anni)
            medi = {}
            for p_ in storia:
                for k, w in p_.items():
                    medi[k] = medi.get(k, 0) + w / len(storia)
            base = {k: w * (1 - prof.get("az", 0)) for k, w in prof["base"].items()}
            if prof.get("az"):
                base["AZ"] = prof["az"]
            righe[nome]["pesi"] = (base, medi)
            # asimmetria senza il mese migliore (un solo mese estremo, es. Bitcoin 2013, gonfia la misura)
            rr = sorted(r)[:-1]
            mm = sum(rr) / len(rr)
            sdd = math.sqrt(sum((x - mm) ** 2 for x in rr) / (len(rr) - 1))
            righe[nome]["skew2"] = sum((x - mm) ** 3 for x in rr) / len(rr) / sdd ** 3
            righe[nome]["top"] = (ks[r.index(max(r))], max(r) * 100)
    print("\n1) PESI: base del profilo -> peso medio reale nello storico (%)")
    for nome, x in righe.items():
        if "pesi" not in x:
            continue
        base, medi = x["pesi"]
        ks_ = sorted(set(base) | set(medi), key=lambda k: -medi.get(k, 0))
        print(f"  {nome:13}" + "  ".join(f"{k} {base.get(k, 0) * 100:.0f}->{medi.get(k, 0) * 100:.0f}" for k in ks_))
    print("\n2) VOLATILITA' COME COSTO (% l'anno)")
    print(f"  {'':13}{'media mesi':>11}{'composto':>10}{'freno':>8}{'volatilita':>11}")
    for nome, x in righe.items():
        print(f"  {nome:13}{x['arit']:11.1f}{x['cagr']:10.1f}{x['freno']:8.1f}{x['vol']:11.1f}")
    print("\n3) DRAWDOWN")
    print(f"  {'':13}{'massimo':>8}{'oltre -5%':>10}{'oltre -10%':>11}{'recupero medio':>15}{'tempo oltre -5%':>16}")
    for nome, x in righe.items():
        print(f"  {nome:13}{x['maxdd']:8.1f}{x['e5']:10d}{x['e10']:11d}{(x['rec'] or 0):12.1f} m{x['sotto']:15.0f}%")
    print("\n4) ROTAZIONI (all'anno)")
    for nome, x in righe.items():
        if "entr" in x:
            print(f"  {nome:13}mercati entrati {x['entr']:.1f} · usciti {x['usc']:.1f} · rotazioni con scambi {x['rot']:.1f}")
    print("\n5) ASIMMETRIA (mesi)")
    for nome, x in righe.items():
        if "skew2" in x:
            print(f"  {nome:13}mese migliore {x['top'][0]} {x['top'][1]:+.1f}% · asimmetria senza quel mese {x['skew2']:.2f}")
    print(f"  {'':13}{'skew':>6}{'mesi +':>8}{'media +':>9}{'media -':>9}{'guad/perd':>10}{'cattura su':>11}{'cattura giu':>12}")
    for nome, x in righe.items():
        print(f"  {nome:13}{x['skew']:6.2f}{x['quota_pos']:7.0f}%{x['mpos']:9.2f}{x['mneg']:9.2f}{x['gp']:10.2f}{x['cup']:10.0f}%{x['cdn']:11.0f}%")


if __name__ == "__main__":
    main()
