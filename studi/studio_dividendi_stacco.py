# -*- coding: utf-8 -*-
"""
studio_dividendi_stacco.py - COMPRARE IL GIORNO PRIMA DELLO STACCO DEL DIVIDENDO (Ya, 11/12/2026). Solo studio.

DOMANDA DI YA: "Esiste una strategia di comprare le aziende il giorno prima per incassare il dividendo, tenendole
  (e mediando il prezzo) se l'esito e' negativo? Si puo' studiare?"

COSA SI MISURA, per ogni stacco:
  1) quanto scende il prezzo all'apertura e alla chiusura del giorno dello stacco, in rapporto al dividendo;
  2) il risultato di chi compra alla chiusura del giorno PRIMA dello stacco e tiene 1, 5, 20, 60 sedute:
     - LORDO = prezzo + dividendo intero;  - OLTRE IL MERCATO = lordo meno SPY nelle stesse sedute;
     - NETTO per un investitore italiano su azioni USA: del dividendo restano 62,9 centesimi per dollaro
       (ritenuta USA 15%, poi 26% in Italia sul resto), senza contare il credito d'imposta;
  3) il confronto con chi compra alla chiusura del giorno DELLO stacco (senza dividendo) e tiene le stesse sedute.

DATI: prezzi giornalieri rettificati (ramo studio-giornaliero, fino al 30/10/2026) e gli ultimi 8 dividendi di ogni
  titolo (ramo azioni, pubblico/dividendi). I prezzi sono rettificati per i dividendi: il prezzo vero di ogni giorno si
  ricostruisce togliendo la rettifica dei dividendi successivi. LIMITI: solo titoli USA oggi quotati, stacchi da marzo
  2025 a ottobre 2026 (circa 20 mesi, un solo tipo di mercato); niente costi di negoziazione (si citano a parte).
USO: python studi/studio_dividendi_stacco.py <cartella studio-giornaliero> <cartella azioni>
"""
import csv
import glob
import gzip
import json
import os
import statistics as st
import sys

NETTO_DIV = 0.85 * 0.74          # 0,629: quanto resta di 1 dollaro di dividendo USA a un residente italiano
SEDUTE = (1, 5, 20, 60)


def prezzi(f):
    out = []
    with gzip.open(f, "rt") as fh:
        for r in csv.DictReader(fh):
            try:
                out.append((r["data"], float(r["o"]), float(r["c"])))
            except (KeyError, ValueError):
                continue
    return out


def pulita(v):
    v = sorted(v)
    k = int(len(v) * 0.02)
    v = v[k:len(v) - k] if len(v) > 100 else v
    return sum(v) / len(v)


def riga(nome, v):
    return (f"  {nome:<58} n={len(v):>5}  media {100 * pulita(v):+6.3f}%  mediana {100 * st.median(v):+6.3f}%  "
            f"positivi {100 * sum(x > 0 for x in v) / len(v):5.1f}%")


def main():
    cg, ca = sys.argv[1], sys.argv[2]
    spy = prezzi(os.path.join(cg, "giornaliero", "SPY.csv.gz"))
    ispy = {d: i for i, (d, _, _) in enumerate(spy)}
    ev = []
    titoli = 0
    for f in sorted(glob.glob(os.path.join(ca, "pubblico", "dividendi", "*.json"))):
        t = os.path.basename(f)[:-5]
        fp = os.path.join(cg, "giornaliero", t + ".csv.gz")
        if "." in t or not os.path.exists(fp):          # solo titoli USA (senza suffisso di borsa)
            continue
        dv = json.load(open(f))
        if dv.get("valuta") != "USD":
            continue
        P = prezzi(fp)
        idx = {d: i for i, (d, _, _) in enumerate(P)}
        fatt = 1.0                                      # prezzo vero = prezzo rettificato * fatt (per le date PRIMA dello stacco)
        usato = False
        for u in sorted(dv.get("ultimi") or [], key=lambda x: x["d"], reverse=True):   # dal piu' recente al piu' vecchio
            i = idx.get(u["d"])
            if i is None or i < 1 or not u.get("v"):
                continue
            c_prima = P[i - 1][2] * fatt                # per ora: rettificata solo per gli stacchi successivi
            # la serie rettificata abbassa i prezzi prima dello stacco di (1 - div/chiusura vera del giorno prima)
            vera = c_prima / (1 - u["v"] / (c_prima + u["v"])) if c_prima > 0 else None
            # risolve vera = c_prima_rett / (1 - v/vera)  ->  vera = c_prima_rett + v
            vera = c_prima + u["v"]
            y = u["v"] / vera
            if not (0.0005 < y < 0.05):                 # dividendi straordinari o dati rotti: fuori
                fatt *= vera / c_prima
                continue
            e = {"t": t, "d": u["d"], "y": y}
            # dopo lo stacco i prezzi rettificati (per gli stacchi successivi) si confrontano tra loro: rendimento di solo prezzo
            ap, ch = P[i][1] * fatt, P[i][2] * fatt
            e["ap"] = ap / vera - 1                      # apertura dello stacco contro chiusura vera del giorno prima
            e["ch"] = ch / vera - 1
            j0 = ispy.get(P[i - 1][0])
            for k in SEDUTE:
                if i - 1 + k < len(P) and j0 is not None and j0 + k < len(spy):
                    # rendimento rettificato = totale (prezzo + dividendi) tra le due chiusure
                    tot = P[i - 1 + k][2] / P[i - 1][2] - 1
                    e[f"tot{k}"] = tot
                    e[f"mk{k}"] = spy[j0 + k][2] / spy[j0][2] - 1
                    e[f"netto{k}"] = tot - y * (1 - NETTO_DIV)
                    if i + k < len(P) and j0 + 1 + k < len(spy):
                        e[f"dopo{k}"] = P[i + k][2] / P[i][2] - 1          # compra alla chiusura dello stacco
                        e[f"mkdopo{k}"] = spy[j0 + 1 + k][2] / spy[j0 + 1][2] - 1
            ev.append(e)
            usato = True
            fatt *= vera / c_prima
        titoli += usato
    ev.sort(key=lambda e: e["d"])
    print(f"stacchi: {len(ev)} su {titoli} titoli USA, dal {ev[0]['d']} al {ev[-1]['d']}; dividendo medio {100 * st.mean(e['y'] for e in ev):.2f}% "
          f"del prezzo (mediana {100 * st.median(e['y'] for e in ev):.2f}%)")
    print("\n1) IL GIORNO DELLO STACCO: quanto scende il prezzo")
    print(riga("dividendo (in % del prezzo del giorno prima)", [e["y"] for e in ev]))
    print(riga("apertura dello stacco contro chiusura del giorno prima", [e["ap"] for e in ev]))
    print(riga("chiusura dello stacco contro chiusura del giorno prima", [e["ch"] for e in ev]))
    rap = [-e["ap"] / e["y"] for e in ev if e["y"] > 0.004]
    print(f"  calo all'apertura in rapporto al dividendo (stacchi oltre lo 0,4%): mediana {st.median(rap):.2f} volte, n={len(rap)}")
    print("\n2) COMPRA ALLA CHIUSURA DEL GIORNO PRIMA DELLO STACCO E TIENI")
    for k in SEDUTE:
        s = [e for e in ev if f"tot{k}" in e]
        if len(s) < 100:
            continue
        print(f" -- {k} sedute")
        print(riga("lordo (prezzo + dividendo intero)", [e[f"tot{k}"] for e in s]))
        print(riga("lordo oltre il mercato (meno SPY)", [e[f"tot{k}"] - e[f"mk{k}"] for e in s]))
        print(riga("netto del dividendo tassato (62,9%), oltre il mercato", [e[f"netto{k}"] - e[f"mk{k}"] for e in s]))
        s2 = [e for e in s if f"dopo{k}" in e]
        if len(s2) >= 100:
            print(riga("CONFRONTO: compra alla chiusura DELLO stacco, oltre mercato", [e[f"dopo{k}"] - e[f"mkdopo{k}"] for e in s2]))
    print("\n3) PER GRANDEZZA DEL DIVIDENDO (tenuta 20 sedute, netto oltre il mercato)")
    s = sorted([e for e in ev if "netto20" in e], key=lambda e: e["y"])
    n = len(s) // 3
    for nome, sub in (("terzo dei dividendi piu' piccoli", s[:n]), ("terzo centrale", s[n:2 * n]), ("terzo dei dividendi piu' grandi", s[2 * n:])):
        print(riga(f"{nome} (medio {100 * st.mean(e['y'] for e in sub):.2f}%)", [e["netto20"] - e["mk20"] for e in sub]))
    print("\n4) SU 1.000 EURO PER OPERAZIONE (tenuta 1 seduta): dividendo netto incassato e risultato netto, senza costi")
    s = [e for e in ev if "netto1" in e]
    print(f"  dividendo lordo {1000 * st.mean(e['y'] for e in s):.2f} EUR, netto in tasca {1000 * NETTO_DIV * st.mean(e['y'] for e in s):.2f} EUR; "
          f"risultato netto medio {1000 * pulita([e['netto1'] for e in s]):+.2f} EUR (oltre il mercato {1000 * pulita([e['netto1'] - e['mk1'] for e in s]):+.2f} EUR)")


if __name__ == "__main__":
    main()
