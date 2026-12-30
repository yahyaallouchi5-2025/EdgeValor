# -*- coding: utf-8 -*-
"""prova_gdelt.py - PROVA dell'archivio aperto GDELT (titoli delle notizie nel mondo, uso commerciale permesso citando la fonte).
Che cosa si vuole sapere: risponde a un browser (intestazioni CORS)? con quale ritmo? i titoli su un'azienda sono pertinenti? quanto sono freschi?
USCITA: studio_out/gdelt.json (solo titolo, sito, data, lingua, paese: mai il testo degli articoli)"""
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request

API = "https://api.gdeltproject.org/api/v2/doc/doc?"
Q = {
    "nvda_nome": '"Nvidia" sourcelang:english', "nvda_borsa": '"Nvidia" (shares OR stock OR earnings) sourcelang:english',
    "nke_borsa": '"Nike" (shares OR stock OR earnings) sourcelang:english', "nke_it": '"Nike" (azioni OR borsa) sourcelang:italian',
    "aapl_tema": '"Apple" theme:ECON_STOCKMARKET sourcelang:english', "enel_it": '"Enel" (azioni OR borsa) sourcelang:italian',
    "oro_en": '"gold price" sourcelang:english', "oro_it": '"prezzo dell\'oro" sourcelang:italian', "fed": '"Federal Reserve" rates sourcelang:english',
    "ceo": '"steps down" ("chief executive" OR CEO) shares sourcelang:english', "opa": '"to acquire" ("per share" OR takeover) sourcelang:english',
}


def chiama(q, **k):
    p = {"query": q, "mode": "artlist", "maxrecords": "50", "format": "json", "timespan": "3d", "sort": "datedesc"}
    p.update(k)
    req = urllib.request.Request(API + urllib.parse.urlencode(p), headers={"User-Agent": "EdgeValor prova", "Origin": "https://edgevalor.com"})
    t = time.time()
    try:
        with urllib.request.urlopen(req, timeout=40) as r:
            b = r.read().decode("utf-8", "replace")
            return r.status, dict(r.headers), b, time.time() - t
    except urllib.error.HTTPError as e:
        return e.code, dict(e.headers), e.read().decode("utf-8", "replace")[:300], time.time() - t
    except Exception as e:                                      # noqa: BLE001
        return 0, {}, f"{type(e).__name__} {e}", time.time() - t


def main():
    os.makedirs("studio_out", exist_ok=True)
    out = {}
    for k, q in Q.items():
        for giro in range(3):
            s, h, b, sec = chiama(q)
            if s == 200:
                break
            print(k, "stato", s, b[:160].replace("\n", " "), flush=True)
            time.sleep(8 + 8 * giro)
        try:
            A = json.loads(b).get("articles", []) if s == 200 else []
        except ValueError:
            A = []
            print(k, "risposta non leggibile:", b[:200], flush=True)
        out[k] = {"stato": s, "sec": round(sec, 2), "cors": h.get("Access-Control-Allow-Origin") or h.get("access-control-allow-origin"),
                  "n": len(A), "a": [[x.get("seendate"), x.get("domain"), x.get("language"), x.get("sourcecountry"), x.get("title")] for x in A]}
        print(k, s, round(sec, 1), "s", len(A), "titoli, cors", out[k]["cors"], flush=True)
        for x in out[k]["a"][:8]:
            print("   ", x[0], x[1], "|", (x[4] or "")[:110], flush=True)
        time.sleep(6)
    s, h, b, sec = chiama(Q["nvda_borsa"], mode="timelinetone", timespan="30d")
    out["tono"] = {"stato": s, "testo": b[:1500]}
    print("tono", s, b[:400], flush=True)
    time.sleep(6)
    # ritmo: 4 richieste ravvicinate
    R = [chiama(f'"{n}" (shares OR stock) sourcelang:english', maxrecords="5")[0] for n in ("Tesla", "Intel", "Boeing", "Pfizer")]
    print("quattro di fila:", R, flush=True)
    out["ritmo"] = R
    json.dump(out, open("studio_out/gdelt.json", "w", encoding="utf-8"), ensure_ascii=False)


if __name__ == "__main__":
    main()
