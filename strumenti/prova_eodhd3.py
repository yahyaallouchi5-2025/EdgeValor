# -*- coding: utf-8 -*-
"""
prova_eodhd3.py - v9.366 CONTROLLO DELLO STUDIO "DOPO I GRANDI DRAWDOWN" DELLE CRYPTO (Ya, 12/12/2026: "i drawdown
passati di XRP non coincidono: analizza tutte le crypto della scheda e correggi dove ci sono errori").
Lanciato a mano dal workflow prova-eodhd3.yml (Actions -> Prova EODHD 3). La versione precedente (simboli degli ETC)
e' in prova_eodhd3_etc.py.

COSA FA: scarica lo storico di ogni moneta come fa il terminale (cot_radar/crypto.py) e scrive, nel ramo
"prova-eodhd3", il file diagnosi_crypto.json con:
  - per ogni moneta: simbolo, prima e ultima data, giorni, giorni senza volume, giorni mancanti, salti di prezzo
    anomali da un giorno all'altro (oltre x3 o sotto 1/3), volume medio in dollari dei primi mesi;
  - per ogni soglia di drawdown, OGNI episodio: data, data del massimo, prezzo dell'episodio e del massimo, rendimento
    a 3 e 12 mesi, ulteriore drawdown, giorni per tornare al massimo, volume medio in dollari dei 30 giorni prima.
Serve a capire se un episodio viene da dati veri o da prezzi iniziali senza scambi. Nessuna serie completa di prezzi.
Chiave solo dall'ambiente (EODHD_API_KEY), mai stampata.
"""
import json
import os
import sys
from datetime import date

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from cot_radar import crypto as C  # noqa: E402


def sig3(v):
    return float("%.4g" % v) if v else v


def main():
    dati = C.scarica()
    b = (dati.get("BTC") or {}).get("serie") or []
    in_dollari = bool(b) and sum(x[2] for x in b[-30:]) / max(1, len(b[-30:])) > 1e9
    out = {"in_dollari": in_dollari, "monete": {}}
    for sig, x in dati.items():
        s = x["serie"]
        usd = (lambda r: r[2]) if in_dollari else (lambda r: r[2] * r[1])
        giorni = [date.fromisoformat(r[0]) for r in s]
        mancanti = sum(max(0, (giorni[i] - giorni[i - 1]).days - 1) for i in range(1, len(giorni)))
        salti = [[s[i][0], sig3(s[i - 1][1]), sig3(s[i][1])] for i in range(1, len(s))
                 if s[i - 1][1] > 0 and not (1 / 3 < s[i][1] / s[i - 1][1] < 3)]
        pos = {r[0]: i for i, r in enumerate(s)}

        def vol30(d):
            i = pos[d]
            v = [usd(r) for r in s[max(0, i - 29):i + 1]]
            return round(sum(v) / len(v)) if v else None
        ep = C.episodi_dd(s)
        i0, dal_dd = C.inizio_studio(s, usd)                 # v9.366 studio nuovo: solo storia con scambi veri
        ep2 = C.episodi_dd(s[i0:], dal=dal_dd) if dal_dd else {}
        episodi = {}
        for soglia, ev in ep.items():
            episodi[str(soglia)] = [{"d": e["d"], "max": e["max"], "p": sig3(s[pos[e["d"]]][1]), "pmax": sig3(s[pos[e["max"]]][1]),
                                     "r3": e["r"].get(90), "r12": e["r"].get(365), "fondo": e["fondo"], "rec": e["rec"],
                                     "vol30": vol30(e["d"]), "giorno": pos[e["d"]]} for e in ev]
        # volume medio in dollari per ogni blocco di 90 giorni del primo anno e mezzo
        primi = [round(sum(usd(r) for r in s[k:k + 90]) / max(1, len(s[k:k + 90]))) for k in range(0, min(len(s), 540), 90)]
        out["monete"][sig] = {"sym": x.get("sym"), "dal": s[0][0], "al": s[-1][0], "giorni": len(s),
                              "senza_volume": sum(1 for r in s if not r[2]), "mancanti": mancanti, "salti": salti[:40],
                              "n_salti": len(salti), "vol_primi": primi, "episodi": episodi, "sintesi": C.sintesi_dd(ep),
                              "partenza": s[i0][0], "dal_dd": dal_dd, "sintesi_nuova": C.sintesi_dd(ep2),
                              "casi_nuovi": {str(k): [[e["d"], e["r"].get(90), e["r"].get(365), e["fondo"], e["rec"]] for e in v]
                                             for k, v in ep2.items()}}
        print(sig, x.get("sym"), s[0][0], len(s), "salti", len(salti), "mancanti", mancanti, flush=True)
    with open("diagnosi_crypto.json", "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    print("monete", len(out["monete"]))


if __name__ == "__main__":
    main()
