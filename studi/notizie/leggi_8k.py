# -*- coding: utf-8 -*-
"""
leggi_8k.py - LEGGE i comunicati obbligatori (8-K) delle aziende USA del sito e tiene l'inizio di ogni voce, per riconoscere DI CHE COSA parlano
(lascia il CEO o entra un consigliere? fusione o prestito? riacquisto di azioni o causa?). Il giudizio si da' fuori, con i prezzi.
FONTE: SEC (dati pubblici). Ritmo: 9 richieste al secondo in tutto, sotto il limite di 10 che la SEC chiede a chiunque.
USO: ANNI=2018-2026 python studi/leggi_8k.py  ->  studio_out/testi_8k_<anni>.json.gz = [[ticker, data, ora, {voce: inizio del testo}]]
"""
import csv
import gzip
import html
import json
import os
import re
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cot_radar import fondamentali as F   # noqa: E402
import raccogli_fatti_sec as B   # noqa: E402

VOCI = {"5.02", "8.01", "1.01", "2.01", "2.05", "2.06", "3.01", "3.02", "4.01", "4.02", "5.01", "1.03", "1.05", "2.04"}
LUNGO = 1500
_ritmo, _ultimo = threading.Lock(), [0.0]


def piano():
    """Non piu' di 9 partenze al secondo, contando tutti i fili insieme."""
    with _ritmo:
        a = _ultimo[0] + 1 / 9 - time.time()
        if a > 0:
            time.sleep(a)
        _ultimo[0] = time.time()


def testo(b):
    s = b.decode("utf-8", "replace")
    s = re.sub(r"(?is)<(script|style|ix:header).*?</\1>", " ", s)
    s = re.sub(r"(?i)<(br|/p|/div|/tr|/td|/h\d)[^>]*>", "\n", s)
    s = html.unescape(re.sub(r"<[^>]+>", " ", s)).replace("\xa0", " ")
    return re.sub(r"[ \t]+", " ", re.sub(r"\s*\n\s*", "\n", s))


def voci(s, K):
    """{voce: inizio del suo testo}: dall'intestazione "Item 5.02" fino alla voce dopo, al massimo LUNGO caratteri."""
    P = [(m.start(), m.end(), m.group(1)) for m in re.finditer(r"(?i)\bitem\s*(\d\.\d\d)\b", s)]
    o = {}
    for i, (a, b, k) in enumerate(P):
        if k not in K:
            continue
        fine = next((q[0] for q in P[i + 1:] if q[2] != k), len(s))
        t = re.sub(r"\s+", " ", s[b:min(fine, b + LUNGO + 200)]).strip(" .\u2014-")
        if len(t) > len(o.get(k, "")):
            o[k] = t[:LUNGO]
    return o


def depositi(cik, ua, a0, a1):
    out = []

    def agg(f):
        for i, m in enumerate(f.get("form") or []):
            d = f["filingDate"][i]
            if m != "8-K" or not a0 <= d[:4] <= a1:
                continue
            K = set((f["items"][i] or "").split(","))
            if K & VOCI and "2.02" not in K and f["primaryDocument"][i]:
                out.append((d, str(f["acceptanceDateTime"][i])[11:16], sorted(K & VOCI), f["accessionNumber"][i].replace("-", ""), f["primaryDocument"][i]))
    piano()
    j = B._get(f"https://data.sec.gov/submissions/CIK{cik:010d}.json", ua, 60)
    if not j:
        return out
    j = json.loads(j)
    agg(j["filings"]["recent"])
    for f in j["filings"].get("files") or []:
        if f.get("filingTo", "9999")[:4] < a0 or f.get("filingFrom", "0")[:4] > a1:
            continue
        piano()
        k = B._get("https://data.sec.gov/submissions/" + f["name"], ua, 60)
        if k:
            agg(json.loads(k))
    return out


def main():
    ua = F._ua()
    if not ua:
        raise SystemExit("manca SEC_CONTATTO")
    a0, a1 = (os.environ.get("ANNI") or "2018-2026").split("-")
    base = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    with open(os.path.join(base, "studi", "titoli_fatti.csv"), encoding="utf-8") as fh:
        tit = {r[0]: int(r[1]) for r in csv.reader(fh) if len(r) == 2}
    t0, R, conti, luc = time.time(), [], {"letti": 0, "vuoti": 0, "persi": 0}, threading.Lock()
    os.makedirs("studio_out", exist_ok=True)
    nome = f"studio_out/testi_8k_{a0}-{a1}.json.gz"

    def salva():
        with luc:
            with gzip.open(nome, "wt", encoding="utf-8") as fh:
                json.dump(R, fh, ensure_ascii=False, separators=(",", ":"))

    with ThreadPoolExecutor(6) as ex:
        L = [(t, c, x) for (t, c), xs in zip(tit.items(), ex.map(lambda z: depositi(z[1], ua, a0, a1), tit.items())) for x in xs]
    L.sort(key=lambda z: z[2][0], reverse=True)
    print("comunicati da leggere:", len(L), round(time.time() - t0), "s", flush=True)

    def uno(z):
        t, c, (d, o, K, acc, doc) = z
        if time.time() - t0 > 5300:
            return
        piano()
        b = B._get(f"https://www.sec.gov/Archives/edgar/data/{c}/{acc}/{doc}", ua, 60)
        if not b:
            conti["persi"] += 1
            return
        v = voci(testo(b[:1_500_000]), set(K))
        with luc:
            conti["letti"] += 1
            conti["vuoti"] += not v
            if v:
                R.append([t, d, o, v])
            n = conti["letti"]
        if n % 2000 == 0:
            print(n, conti, round(time.time() - t0), "s", d, flush=True)
            salva()
    with ThreadPoolExecutor(8) as ex:
        list(ex.map(uno, L))
    salva()
    print("fine", conti, round(time.time() - t0), "s", flush=True)


if __name__ == "__main__":
    main()
