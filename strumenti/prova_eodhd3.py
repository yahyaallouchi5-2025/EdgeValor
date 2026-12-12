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


def main():
    chiave = os.environ.get("ESTAT_APP_ID")
    out = {"chiave_presente": bool(chiave)}
    if not chiave:
        print("manca ESTAT_APP_ID")
    else:
        for nome, codice in STATISTICHE.items():
            try:
                j = chiedi("getStatsList", chiave, statsCode=codice, limit=400)
                ris = j.get("GET_STATS_LIST", {})
                stato = ris.get("RESULT", {})
                tab = lista(ris.get("DATALIST_INF", {}).get("TABLE_INF"))
                righe = [{"id": t.get("@id"), "titolo": str(testo(t.get("TITLE")))[:110], "ciclo": t.get("CYCLE"),
                          "periodo": t.get("SURVEY_DATE"), "agg": t.get("UPDATED_DATE"),
                          "statistica": str(testo(t.get("STATISTICS_NAME")))[:80]} for t in tab]
                mensili = [r for r in righe if str(r["ciclo"]).lower().startswith("month")]
                mensili.sort(key=lambda r: str(r["agg"]), reverse=True)
                out[nome] = {"stato": stato.get("STATUS"), "messaggio": stato.get("ERROR_MSG"), "tabelle": len(righe),
                             "mensili": len(mensili), "cicli": sorted({str(r["ciclo"]) for r in righe}),
                             "prime_mensili": mensili[:25], "altre": [r for r in righe if r not in mensili][:6]}
                print(nome, stato.get("STATUS"), len(righe), "tabelle,", len(mensili), "mensili")
            except Exception as e:                       # noqa: BLE001
                out[nome] = {"errore": type(e).__name__}
                print(nome, "errore", type(e).__name__)
            time.sleep(0.5)
        # prezzi al consumo: metadati e ultimi valori delle tabelle mensili piu' recenti
        det = []
        for t in (out.get("prezzi al consumo") or {}).get("prime_mensili", [])[:6]:
            try:
                m = chiedi("getMetaInfo", chiave, statsDataId=t["id"])
                classi = lista(m["GET_META_INFO"]["METADATA_INF"]["CLASS_INF"]["CLASS_OBJ"])
                riass = [{"id": c.get("@id"), "nome": c.get("@name"),
                          "voci": [(v.get("@code"), str(v.get("@name"))[:50]) for v in lista(c.get("CLASS"))[:14]],
                          "n": len(lista(c.get("CLASS")))} for c in classi]
                d = chiedi("getStatsData", chiave, statsDataId=t["id"], limit=40, metaGetFlg="N", cntGetFlg="N")
                val = lista(d["GET_STATS_DATA"]["STATISTICAL_DATA"].get("DATA_INF", {}).get("VALUE"))[:40]
                det.append({"id": t["id"], "titolo": t["titolo"], "classi": riass, "valori": val})
            except Exception as e:                       # noqa: BLE001
                det.append({"id": t["id"], "errore": type(e).__name__})
            time.sleep(0.5)
        out["prezzi_dettaglio"] = det
    with open("estat.json", "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
