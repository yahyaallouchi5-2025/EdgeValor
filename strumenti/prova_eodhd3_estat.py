# -*- coding: utf-8 -*-
"""
prova_eodhd3.py - v9.373 PROVA DELLA CHIAVE DELL'ISTITUTO DI STATISTICA GIAPPONESE (e-Stat) e di cosa offre
(Ya, 13/12/2026: "testa subito la chiave del Giappone e dimmi cosa potremmo tirare giu' per il terminale").
Lanciato a mano dal workflow prova-eodhd3.yml (Actions -> Prova EODHD 3). La versione precedente (elenchi degli indici)
e' in prova_eodhd3_indici.py.

COSA FA: con la chiave ESTAT_APP_ID (solo dall'ambiente, mai stampata) chiede a e-Stat
  1) l'elenco delle tabelle delle statistiche che ci interessano (prezzi al consumo, produzione industriale, vendite
     al dettaglio, lavoro, consumi delle famiglie, fiducia e indicatori anticipatori, bilancia commerciale);
  2) per le tabelle mensili dei prezzi al consumo, le voci disponibili (metadati) e gli ultimi valori dell'indice
     generale nazionale.
Scrive nel ramo "prova-eodhd3" il file estat.json: per ogni statistica quante tabelle, le prime con titolo, ciclo e
ultimo aggiornamento; per i prezzi le classi e gli ultimi mesi. Nessuna chiave nel file.
"""
import json
import os
import time
import urllib.parse
import urllib.request

BASE = "https://api.e-stat.go.jp/rest/3.0/app/json/"
STATISTICHE = {"prezzi al consumo": "00200573", "produzione industriale": "00550300", "commercio al dettaglio": "00550030",
               "forze di lavoro (disoccupazione)": "00200531", "consumi delle famiglie": "00200561",
               "indicatori anticipatori (Cabinet Office)": "00100406", "fiducia dei consumatori": "00100405",
               "commercio estero": "00350300", "ordini di macchinari": "00100401", "conti nazionali (PIL)": "00100409"}


def chiedi(metodo, chiave, **par):
    q = urllib.parse.urlencode(dict(par, appId=chiave, lang="E"))
    with urllib.request.urlopen(BASE + metodo + "?" + q, timeout=90) as r:
        return json.loads(r.read().decode("utf-8", "replace"))


def lista(x):
    return x if isinstance(x, list) else ([x] if x else [])


def testo(x):
    return x.get("$") if isinstance(x, dict) else x


TABELLE = {"prezzi base 2025": "0004052037", "prezzi base 2020": "0003427113",
           "disoccupazione": "0003005865", "indicatori anticipatori": "0003446461"}
# parole che scelgono la voce giusta di ogni classe (minuscolo): la prima che combacia vince
SCELTE = {"cat": ["all items", "unemployment rate"], "area": ["japan", "all japan"], "sex": ["both sexes", "total"],
          "age": ["15 years old and over", "total"]}


def dettaglio(chiave, sid):
    """Classi della tabella (codici e nomi) e ultimi valori con i filtri scelti da SCELTE."""
    m = chiedi("getMetaInfo", chiave, statsDataId=sid)
    classi = lista(m["GET_META_INFO"]["METADATA_INF"]["CLASS_INF"]["CLASS_OBJ"])
    riass, filtri = [], {}
    for c in classi:
        voci = lista(c.get("CLASS"))
        riass.append({"id": c.get("@id"), "nome": c.get("@name"), "n": len(voci),
                      "voci": [[v.get("@code"), str(v.get("@name"))[:60], v.get("@unit")] for v in (voci[:45] if c.get("@id") != "time" else voci[-6:])]})
        cid = str(c.get("@id"))
        if cid == "time" or cid == "tab":
            continue
        for gruppo, parole in SCELTE.items():
            for p in parole:
                trovata = next((v for v in voci if str(v.get("@name", "")).strip().lower() == p), None) or \
                    next((v for v in voci if p in str(v.get("@name", "")).lower()), None)
                if trovata and cid not in filtri:
                    filtri[cid] = trovata.get("@code")
    par = {"cd" + k[0].upper() + k[1:]: v for k, v in filtri.items()}
    d = chiedi("getStatsData", chiave, statsDataId=sid, metaGetFlg="N", cntGetFlg="N", limit=100000, **par)
    val = lista(d["GET_STATS_DATA"]["STATISTICAL_DATA"].get("DATA_INF", {}).get("VALUE"))
    stato = d["GET_STATS_DATA"].get("RESULT", {})
    per_serie = {}
    for v in val:
        k = "|".join("%s=%s" % (a[1:], v[a]) for a in sorted(v) if a.startswith("@") and a not in ("@time", "@unit"))
        per_serie.setdefault(k, []).append([v.get("@time"), v.get("$")])
    serie = {k: sorted(x)[-16:] for k, x in list(per_serie.items())[:40]}
    return {"classi": riass, "filtri": filtri, "stato": stato.get("STATUS"), "messaggio": stato.get("ERROR_MSG"),
            "valori_totali": len(val), "serie": serie, "n_serie": len(per_serie)}


def main():
    chiave = os.environ.get("ESTAT_APP_ID")
    out = {"chiave_presente": bool(chiave)}
    for nome, sid in TABELLE.items() if chiave else []:
        try:
            out[nome] = dict(dettaglio(chiave, sid), id=sid)
            print(nome, out[nome]["stato"], out[nome]["valori_totali"], "valori,", out[nome]["n_serie"], "serie")
        except Exception as e:                           # noqa: BLE001
            out[nome] = {"id": sid, "errore": type(e).__name__, "testo": str(e)[:160].replace(chiave, "***")}
            print(nome, "errore", type(e).__name__)
        time.sleep(0.6)
    with open("estat2.json", "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
