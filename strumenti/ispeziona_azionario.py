# -*- coding: utf-8 -*-
"""
ispeziona_azionario.py - CONTROLLO DEI DATI DELL'AZIONARIO, TITOLO PER TITOLO (Ya, 25/12/2026: "candele allineate e dati")
Legge il ramo "azioni" di GitHub (nessuna scrittura) e cerca, in ogni file:
  1) candele impossibili (massimo sotto apertura o chiusura, minimo sopra, prezzi nulli o negativi);
  2) date doppie, fuori ordine o di sabato e domenica;   3) date di chiusure, candele e volumi non allineate;
  4) raccordo tra storia lunga e ultimi 2 anni fuori scala;   5) salti di prezzo sospetti (oltre il 45% in un giorno);
  6) titoli fermi rispetto alla loro borsa;   7) buchi di oltre 7 sedute;   8) indice e scheda con prezzo diverso.
USO: python strumenti/ispeziona_azionario.py      (prima: git fetch origin azioni)
"""
import json
import os
import sys
from collections import Counter, defaultdict
from datetime import date

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "studi"))
from studio_salti_apertura import RAMO, leggi_tutti  # noqa: E402  stessa lettura dello studio
import subprocess  # noqa: E402


def git(p):
    return json.loads(subprocess.run(["git", "show", RAMO + ":" + p], capture_output=True).stdout or b"null")


def main():
    T = leggi_tutti(); idx = git("pubblico/indice.json"); G = defaultdict(list); ult = defaultdict(list)
    for tk, x in T.items():
        z = x.get("grezzi") or {}; d = z.get("d") or []; hl = z.get("hl") or []; vo = z.get("vo") or []
        if not d:
            G["senza chiusure"].append(tk); continue
        dd = [r[0] for r in d]; c = dict((r[0], r[1]) for r in d)
        ult[z.get("borsa") or "?"].append((dd[-1], tk))
        if dd != sorted(set(dd)): G["date doppie o fuori ordine"].append(tk)
        w = [g for g in dd if date.fromisoformat(g).weekday() > 4]
        if w and not tk.endswith((".SR", ".TA", ".CC")): G["candele di sabato o domenica"].append((tk, w[-1], len(w)))
        if any(not v or v <= 0 for v in c.values()): G["prezzi nulli o negativi"].append(tk)
        bad = [r[0] for r in hl if len(r) == 4 and (r[1] < max(1, r[3]) - .0011 or r[2] > min(1, r[3]) + .0011 or r[2] <= 0)]
        if bad: G["candele impossibili"].append((tk, len(bad), bad[-1]))
        if hl:
            h = {r[0] for r in hl}; manca = [g for g in dd if g not in h]; extra = [g for g in h if g not in c]
            if extra: G["candele senza chiusura"].append((tk, len(extra)))
            if len(manca) > 5: G["chiusure senza candela (oltre 5)"].append((tk, len(manca), manca[-1]))
            elif dd[-1] not in h: G["ultima candela mancante"].append((tk, dd[-1]))
        else: G["nessuna candela"].append(tk)
        if vo and vo[-1][0] != dd[-1]: G["volume non allineato all'ultima data"].append((tk, vo[-1][0], dd[-1]))
        v = [r[1] for r in d]
        for i in range(1, len(v)):
            if v[i - 1] and v[i] and abs(v[i] / v[i - 1] - 1) > .45: G["variazione oltre il 45% in un giorno"].append((tk, dd[i], round((v[i] / v[i - 1] - 1) * 100)))
        gap = [(dd[i - 1], dd[i]) for i in range(1, len(dd)) if (date.fromisoformat(dd[i]) - date.fromisoformat(dd[i - 1])).days > 12]
        if gap: G["buco di oltre 12 giorni"].append((tk, gap[-1], len(gap)))
        l = (x.get("lunghi") or {}).get("d") or []
        if l:
            com = [(r[0], r[4], c[r[0]]) for r in l if r[0] in c]
            bl = [r[0] for r in l if None in r[1:5] or r[2] < max(r[1], r[4]) * .9985 or r[3] > min(r[1], r[4]) * 1.0015]
            if bl: G["storia lunga: candele impossibili"].append((tk, len(bl), bl[-1]))
            if not com: G["storia lunga senza giorni in comune"].append((tk, l[-1][0], dd[0]))
            else:
                k = [b / a for _, a, b in com]; k.sort(); r = k[-1] / k[0]
                if r > 1.03: G["storia lunga: scala che cambia nei giorni in comune"].append((tk, round(r, 2)))
    for b, L in ult.items():
        top = Counter(g for g, _ in L).most_common(1)[0][0]
        for g, tk in L:
            if (date.fromisoformat(top) - date.fromisoformat(g)).days > 5: G["fermi rispetto alla loro borsa"].append((tk, g, top))
    pz = {t["t"]: t.get("p") for t in idx["titoli"]}
    for tk, p in pz.items():
        c = ((T.get(tk) or {}).get("grezzi") or {}).get("d")
        if not c: G["nell'indice ma senza file"].append(tk)
        elif p and abs(p / c[-1][1] - 1) > .005: G["prezzo diverso tra elenco e scheda"].append((tk, p, c[-1][1], c[-1][0]))
    print(f"TITOLI CONTROLLATI: {len(T)} (in elenco {len(pz)}), elenco del {idx.get('generato')}")
    print("ultime date per borsa:", {b: Counter(g for g, _ in L).most_common(2) for b, L in ult.items()})
    for k, v in sorted(G.items(), key=lambda q: -len(q[1])):
        print(f"- {k}: {len(v)}  es. {v[:7]}")


if __name__ == "__main__":
    main()
