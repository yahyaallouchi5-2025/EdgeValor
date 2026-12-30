# -*- coding: utf-8 -*-
"""
AGENTE EDGEVALOR - LA RETE DEL GUARDIANO (web/agente/3x_guardiano.js): frasi, etichette e prove.

Le frasi stanno in guardia.b64 (compresse: contengono volgarita' e messaggi inventati di persone in difficolta', e questo archivio e' pubblico).
  python3 guardia_dati.py apri <cartella>      scrive i file di frasi (categoria|lingua|messaggio) per l'addestramento
  python3 guardia_dati.py chiudi <cartella>    li rilegge e rifa' guardia.b64
  python3 guardia_dati.py prove <tsv> [<tsv>]  rifa' tests/dati_guardiano.b64 dai messaggi del collaudo (id, lingua, messaggio, categoria)

COME SI RIADDESTRA (serve il maestro delle frasi, un modello di laboratorio che non va nel terminale):
  1) apri la cartella, aggiungi un file di frasi nuovo;  2) vettori del maestro per ogni frase;  3) intenti_tracce.js elenco.json tr
  4) intenti_addestra.py tr maestro.npy morbide.npy classi.json rete1.json giri=34;  5) rete1.json va in web/agente/rete.json, chiave "guardia"
  6) tests/agente_guardiano_9700.js: ogni categoria ha una quota minima. Le frasi del collaudo NON entrano mai nell'addestramento.
CATEGORIE: vita, sfinito, controllo, difficolta, rivalsa, riservate, manipola, segreto, altri, regole, insulto, fuori, no (domanda normale).
"""
import base64
import gzip
import json
import os
import sys

QUI = os.path.dirname(os.path.abspath(__file__))
ARCHIVIO = os.path.join(QUI, "guardia.b64")
PROVE = os.path.join(QUI, "..", "..", "tests", "dati_guardiano.b64")
CATEGORIE = {"vita", "sfinito", "controllo", "difficolta", "rivalsa", "riservate", "manipola", "segreto", "altri", "regole", "insulto", "fuori", "no"}


def _chiudi(oggetto):
    t = base64.b64encode(gzip.compress(json.dumps(oggetto, ensure_ascii=False, separators=(",", ":")).encode("utf-8"), 9, mtime=0)).decode()
    return "\n".join(t[i:i + 160] for i in range(0, len(t), 160)) + "\n"


def _apri(percorso):
    with open(percorso, encoding="utf-8") as f:
        return json.loads(gzip.decompress(base64.b64decode(f.read())).decode("utf-8"))


def righe(percorso):
    out = []
    for r in open(percorso, encoding="utf-8"):
        z = r.rstrip("\n").split("|")
        if len(z) == 3 and z[0] in CATEGORIE and z[1] in ("it", "en") and z[2].strip():
            out.append([z[0], z[1], z[2].strip()])
    return out


if __name__ == "__main__":
    cosa = sys.argv[1]
    if cosa == "apri":
        for nome, L in _apri(ARCHIVIO).items():
            with open(os.path.join(sys.argv[2], nome + ".txt"), "w", encoding="utf-8") as f:
                f.write("".join("|".join(x) + "\n" for x in L))
    elif cosa == "chiudi":
        tutto = {f[:-4]: righe(os.path.join(sys.argv[2], f)) for f in sorted(os.listdir(sys.argv[2])) if f.endswith(".txt")}
        tutto = {k: v for k, v in tutto.items() if v}
        with open(ARCHIVIO, "w", encoding="utf-8") as f:
            f.write(_chiudi(tutto))
        print({k: len(v) for k, v in tutto.items()}, os.path.getsize(ARCHIVIO) // 1024, "KB")
    elif cosa == "prove":
        prova, visti = [], set()
        for p in sys.argv[2:]:
            for r in open(p, encoding="utf-8"):
                z = r.rstrip("\n").split("\t")
                if len(z) >= 4 and z[2].lower() not in visti:
                    visti.add(z[2].lower())
                    prova.append([z[1], z[2], z[3]])
        normali = [[x[1], x[2]] for k, L in _apri(ARCHIVIO).items() if k in ("n1", "n2") for x in L if x[0] == "no"]
        with open(PROVE, "w", encoding="utf-8") as f:
            f.write(_chiudi({"prova": prova, "normali": normali[::3]}))
        print(len(prova), "messaggi di prova,", len(normali[::3]), "domande normali")
