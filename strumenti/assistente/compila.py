"""AGENTE EDGEVALOR - 1) compila la conoscenza: dai file di testo (conoscenza_*.txt, entita.txt, visite.txt) a un solo JSON.
Uso: python3 strumenti/assistente/compila.py [indice.json]   (indice.json = elenco dei titoli, serve solo per le parole ambigue)
Il JSON (lavoro/conoscenza.json) lo usano l'addestramento e, alla pubblicazione, la pagina (cot_radar/agente.py)."""
import glob
import json
import os
import re
import sys
import unicodedata

QUI = os.path.dirname(os.path.abspath(__file__))
LAV = os.path.join(QUI, "lavoro")


def righe(nome):
    with open(os.path.join(QUI, nome), encoding="utf-8") as f:
        return [r.rstrip("\n") for r in f if r.strip() and not r.startswith("# ")]


def concetti():
    out = []
    for f in sorted(glob.glob(os.path.join(QUI, "conoscenza_*.txt"))):
        for r in righe(os.path.basename(f)):
            if r[0] == "@":
                i, s, q, t, p = (r[1:].split("|") + ["", "", "", ""])[:5]
                out.append({"id": i, "s": s, "q": q, "t": t, "p": p == "P"})
            else:
                k, v = r.split("=", 1)
                out[-1][k] = v.split(";") if k in ("it", "en") else v.split(",") if k == "r" else v
    per = {c["id"]: c for c in out}
    for r in righe("toni.txt"):                                   # versione facile (f) e tecnica (t)
        i, fi, fe, ti, te = r.split("|")
        per[i].update({"fi": fi, "fe": fe, "ti": ti, "te": te})
    for r in righe("domande_concetti.txt"):                       # la domanda giusta da proporre (qi italiano, qe inglese)
        i, qi, qe = r.split("|")
        per[i].update({"qi": qi, "qe": qe})
    senza = [c["id"] for c in out if not c.get("qi")]
    assert not senza, "manca la domanda per: " + ", ".join(senza)
    ids = {c["id"] for c in out}
    for c in out:
        manca = [k for k in ("it", "en", "di", "de", "li", "le", "r") if not c.get(k)]
        assert not manca, f"{c['id']}: manca {manca}"
        assert set(c["r"]) <= ids, f"{c['id']}: collegamenti sconosciuti {set(c['r']) - ids}"
    return out


def entita():
    return [[t, k, a.split(";"), b.split(";")] for t, k, a, b in (r.split("|") for r in righe("entita.txt"))]


def legami():
    """legami.txt: variabili (=) e legami di causa ed effetto (>). v = {id: [it, en, parole, oggetto, contrario it, en]},
    l = [causa, effetto, segno, forza, it, en, it quando la causa scende, en]"""
    v, l = {}, []
    for r in righe("legami.txt"):
        p = r[1:].split("|")
        if r[0] == "=":
            v[p[0]] = [p[1], p[2], [x for x in p[3].split(";") if x], p[4]] + p[5:7]
        else:
            assert p[0] in v and p[1] in v and p[2] in "+-?", r
            l.append([p[0], p[1], p[2], int(p[3])] + p[4:8])
    return {"v": v, "l": l}


def visite():
    """visite.txt: la visita guidata di ogni scheda. @scheda|titolo it|titolo en  poi  selettore|testo it|testo en"""
    out, k = {}, None
    for r in righe("visite.txt"):
        p = r.split("|")
        if r[0] == "@":
            k = p[0][1:]
            out[k] = {"it": p[1], "en": p[2], "passi": []}
        else:
            out[k]["passi"].append(p)
    return out


def noti():
    """titoli_noti.txt: come la gente chiama le aziende ({nome: codice}) e quelle famose che il terminale non segue ({nome: come si scrive})."""
    n, a = {}, {}
    for r in righe("titoli_noti.txt"):
        p = r.split("|")
        if p[0] == "-":
            a.update({x: p[1] for x in p[2].split(";")})
        else:
            n.update({x: p[0] for x in p[1].split(";")})
    return n, a


def ambigue(indice):
    """Prime parole dei nomi delle aziende che sono anche parole di tutti i giorni ("target", "best", "gap")."""
    from wordfreq import zipf_frequency as z
    p = set()
    for x in json.load(open(indice, encoding="utf-8"))["titoli"]:
        n = "".join(c for c in unicodedata.normalize("NFD", x["n"].lower()) if not unicodedata.combining(c))
        w = re.findall(r"[a-z0-9&]+", n)
        for i, q in enumerate(w):                                 # la prima parola basta che sia abbastanza comune; le altre molto comuni
            if max(z(q, "it"), z(q, "en")) >= (3.3 if not i else 3.9):    # ("Technology ONE" -> "one", "The Home Depot" -> "home")
                p.add(q)
    return sorted(p)


def main():
    os.makedirs(LAV, exist_ok=True)
    C, E = concetti(), entita()
    A = ambigue(sys.argv[1]) if len(sys.argv) > 1 else json.load(open(os.path.join(LAV, "conoscenza.json"), encoding="utf-8"))["ambigue"]
    # parole conosciute: servono a non "correggere" le parole giuste
    voc = set()
    testo = " ".join(" ".join(c["it"] + c["en"] + [c["di"], c["de"], c["li"], c["le"]]) for c in C)
    for f in ("modelli_domande.txt", "modelli_dialogo.txt", "domande_vive.txt"):
        testo += " " + " ".join(righe(f))
    from wordfreq import top_n_list
    testo += " " + " ".join(w for lg in ("it", "en") for w in top_n_list(lg, 6000))
    testo += " " + " ".join(righe("parole_vere.txt"))
    for w in re.findall(r"[a-z0-9&%$]+", "".join(c for c in unicodedata.normalize("NFD", testo.lower()) if not unicodedata.combining(c))):
        if len(w) >= 4:
            voc.add(w)
    N, X = noti()
    J = {"concetti": C, "entita": E, "ambigue": A, "noti": N, "assenti": X, "visite": visite(), "legami": legami(), "vocabolario": sorted(voc),
         "replica": json.load(open(os.path.join(QUI, "replica.json"), encoding="utf-8"))}                      # studio_replica/: copiare i grandi investitori
    with open(os.path.join(LAV, "conoscenza.json"), "w", encoding="utf-8") as f:
        json.dump(J, f, ensure_ascii=False, separators=(",", ":"))
    print("concetti", len(C), "oggetti", len(E), "parole ambigue", len(A), "vocabolario", len(voc), "KB", os.path.getsize(os.path.join(LAV, "conoscenza.json")) // 1024)


if __name__ == "__main__":
    main()
