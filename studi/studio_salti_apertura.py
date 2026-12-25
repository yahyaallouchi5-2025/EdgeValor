# -*- coding: utf-8 -*-
"""
studio_salti_apertura.py - QUANTE VOLTE SI CHIUDE UN SALTO DI APERTURA (azioni, 25/12/2026)

DOMANDA: il titolo apre lontano dalla chiusura del giorno prima. Entro quante sedute il prezzo torna a quella chiusura?
REGOLE FISSATE PRIMA DI GUARDARE I NUMERI
  - salto = apertura / chiusura precedente - 1, da 2% in su o in giu'; chiuso = il minimo (salto al rialzo) o il massimo
    (al ribasso) raggiunge la chiusura precedente, dal giorno stesso in poi; orizzonti 5, 20 e 60 sedute;
  - A = salti fino al 31/12/2018 (si misura), B = dal 01/01/2019 (si verifica); servono 60 sedute dopo, altrimenti si scarta;
  - quattro modi di dire la probabilita', giudicati su B con l'errore quadratico (Brier: piu' basso = meglio):
      fisso   = una sola percentuale per tutti;           misura  = per grandezza del salto (2-3, 3-5, 5-10, oltre 10%);
      vol     = per grandezza divisa per il movimento giornaliero del titolo (60 sedute prima);
      titolo  = "vol" corretta con la storia del singolo titolo (peso n/(n+40)).
DATI: ramo "azioni" (lunghi/ = storia, grezzi/ = ultimi 2 anni). Salti oltre il 60% scartati (frazionamenti non corretti).
USO: python studi/studio_salti_apertura.py      -> stampa e scrive studi/risultati_salti_apertura.txt
"""
import json
import subprocess
from collections import defaultdict

import numpy as np

RAMO, TAGLIO, H = "origin/azioni", "2019-01-01", (5, 20, 60)


def leggi_tutti():
    """{ticker: matrice [apertura, massimo, minimo, chiusura], date} unendo storia e ultimi 2 anni."""
    nomi = subprocess.run(["git", "ls-tree", "-r", "--name-only", RAMO, "lunghi/", "grezzi/"], capture_output=True, text=True).stdout.split("\n")
    nomi = [n for n in nomi if n.endswith(".json") and not n.split("/")[1].startswith("_")]
    p = subprocess.Popen(["git", "cat-file", "--batch"], stdin=subprocess.PIPE, stdout=subprocess.PIPE)
    out = defaultdict(dict)
    for n in nomi:
        p.stdin.write((RAMO + ":" + n + "\n").encode()); p.stdin.flush()
        testa = p.stdout.readline().split()
        if testa[-1] == b"missing":
            continue
        corpo = p.stdout.read(int(testa[2])); p.stdout.read(1)
        cart, tk = n.split("/"); out[tk[:-5]][cart] = json.loads(corpo)
    return out


def candele(x):
    """Candele in ordine di data; gli ultimi 2 anni hanno chiusura + rapporti [massimo, minimo, apertura]."""
    g = []
    c = {r[0]: r[1] for r in (x.get("grezzi") or {}).get("d") or []}
    rec = [(r[0], c[r[0]] * r[3], c[r[0]] * r[1], c[r[0]] * r[2], c[r[0]]) for r in (x.get("grezzi") or {}).get("hl") or [] if r[0] in c and len(r) == 4]
    lun = [tuple(r) for r in (x.get("lunghi") or {}).get("d") or [] if None not in r]
    if lun and rec:
        comuni = {r[0]: r[4] for r in lun}
        k = next((r[4] / comuni[r[0]] for r in rec if r[0] in comuni), None)     # stessa scala nel primo giorno comune
        if k is None or not .02 < k < 50:
            lun = []
        else:
            primo = rec[0][0]
            g = [(d, o * k, a * k, b * k, z * k) for d, o, a, b, z in lun if d < primo]
    elif lun:
        g = lun
    return g + rec


def main():
    T = leggi_tutti(); R = []; usati = 0
    for tk, x in T.items():
        if tk.startswith("^") or tk in ("000001.SS",):
            continue
        g = candele(x)
        if len(g) < 200:
            continue
        usati += 1
        d = [r[0] for r in g]; O, M, m, C = (np.array([r[i] for r in g], float) for i in (1, 2, 3, 4))
        ren = np.zeros(len(C)); ren[1:] = np.log(C[1:] / C[:-1])
        s = np.zeros(len(C)); s[1:] = O[1:] / C[:-1] - 1
        for i in np.where((np.abs(s) >= .02) & (np.abs(s) < .6))[0]:
            if i < 61 or i + 60 > len(C):
                continue
            v = ren[i - 60:i].std()
            if not v > .003:
                continue
            liv = C[i - 1]; fin = (m[i:i + 60] <= liv) if s[i] > 0 else (M[i:i + 60] >= liv)
            q = int(np.argmax(fin)) + 1 if fin.any() else 999                      # 1 = chiuso il giorno stesso
            R.append((tk, d[i], s[i], abs(s[i]) / v, q))
    tk = np.array([r[0] for r in R]); A = np.array([r[1] < TAGLIO for r in R]); s = np.array([r[2] for r in R]); z = np.array([r[3] for r in R]); q = np.array([r[4] for r in R])
    out = [f"SALTI DI APERTURA: {usati} titoli, {len(R)} salti da 2% in su (A fino al 2018: {A.sum()}, B dal 2019: {(~A).sum()})"]
    pr = lambda *a: out.append(" ".join(str(b) for b in a))
    gr = np.digitize(np.abs(s), [.03, .05, .10]); nomi = ["2-3%", "3-5%", "5-10%", "oltre 10%"]
    pr("Chiusi entro 5 / 20 / 60 sedute, per grandezza (A -> B):")
    for su in (1, 0):
        for k in range(4):
            j = (gr == k) & ((s > 0) == bool(su)); a, b = j & A, j & ~A
            pr(" ", "rialzo " if su else "ribasso", nomi[k].ljust(10), " | ".join(f"{100*(q[a]<=h).mean():.0f} -> {100*(q[b]<=h).mean():.0f}" for h in H), f"| n {a.sum()} / {b.sum()}")
    zq = [1, 1.5, 2, 3, 5]; gz = np.digitize(z, zq)
    pr("Per grandezza in movimenti giornalieri del titolo (A -> B, entro 20 sedute):")
    for su in (1, 0):
        pr(" ", "rialzo " if su else "ribasso", " | ".join(f"{e}: {100*(q[a]<=20).mean():.0f} -> {100*(q[b]<=20).mean():.0f}" for k, e in enumerate(["<1", "1-1,5", "1,5-2", "2-3", "3-5", ">5"]) for a, b in [((gz == k) & ((s > 0) == bool(su)) & A, (gz == k) & ((s > 0) == bool(su)) & ~A)] if a.sum() > 50))
    pr("Quale stima sbaglia meno su B (Brier, entro 20 sedute):")
    y = (q <= 20).astype(float); S = (s > 0).astype(int); B = ~A
    P = {"fisso": np.full(len(y), y[A].mean())}
    for nome, g in (("misura", gr), ("vol", gz)):
        p = np.zeros(len(y))
        for k in range(6):
            for u in (0, 1):
                j = (g == k) & (S == u)
                if j.any():
                    p[j] = y[j & A].mean() if (j & A).sum() > 30 else y[A].mean()
        P[nome] = p
    res = defaultdict(list)
    for t, e in zip(tk[A], (y - P["vol"])[A]):
        res[t].append(e)
    corr = {t: sum(v) / (len(v) + 40) for t, v in res.items()}
    P["titolo"] = np.clip(P["vol"] + np.array([corr.get(t, 0) for t in tk]), .02, .98)
    for n, p in P.items():
        pr(f"  {n:8s} {((p[B]-y[B])**2).mean():.4f}")
    pr("Taratura su B della stima migliore: detto -> avvenuto")
    best = min(P, key=lambda n: ((P[n][B] - y[B]) ** 2).mean()); p = P[best]
    pr(" ", best, " | ".join(f"{100*p[j].mean():.0f} -> {100*y[j].mean():.0f} (n {j.sum()})" for a in range(3, 10) for j in [B & (p >= a / 10) & (p < (a + 1) / 10)] if j.sum() > 200))
    pr("Se dopo N sedute e' ancora aperto, chiuso entro le 20 successive (tutti, rialzo / ribasso):")
    for n in (1, 5, 10, 20):
        pr(f"  ancora aperto dopo {n:2d}:", " / ".join(f"{100*((q[j]<=n+20)).mean():.0f} (A {100*(q[j&A]<=n+20).mean():.0f}, B {100*(q[j&B]<=n+20).mean():.0f})" for u in (1, 0) for j in [(S == u) & (q > n)]))
    # TABELLA PER IL GRAFICO: salto ancora aperto alla chiusura della seduta n -> chiuso nelle 20 sedute dopo
    eta, eti = [1, 3, 6, 11, 21, 40], ["1-2", "3-5", "6-10", "11-20", "21-40"]
    pr("Ancora aperto da N sedute: chiuso nelle 20 dopo, per grandezza in movimenti giornalieri (<1,5 | 1,5-3 | 3-5 | >5), A -> B")
    gg = np.digitize(z, [1.5, 3, 5]); tab = {}
    for u in (1, 0):
        for k in range(5):
            r = []
            for g in range(4):
                j = (gg == g) & (S == u); al = [(q[j & w], n) for w in (A, B) for n in (eta[k],)]
                va = [100 * (x[x > n] <= n + 20).mean() if (x > n).sum() > 80 else float("nan") for x, n in al]
                x = q[j]; tab.setdefault("su" if u else "giu", []).append(round(100 * (x[x > eta[k]] <= eta[k] + 20).mean())); r.append(f"{va[0]:.0f} -> {va[1]:.0f}")
            pr("  rialzo " if u else "  ribasso", eti[k].ljust(6), " | ".join(r))
    pr("TABELLA", json.dumps(tab))
    testo = "\n".join(out); print(testo); open("studi/risultati_salti_apertura.txt", "w", encoding="utf-8").write(testo + "\n")


if __name__ == "__main__":
    main()
