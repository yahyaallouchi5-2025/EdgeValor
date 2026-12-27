# STUDIO del 27/12/2026 (v9.656). Come si rifa': scaricare il ramo "storico" (git worktree add /tmp/st origin/storico),
#   poi  STORICO=/tmp/st python3 studi/bt_macro_soglia.py 8   (8 = anni). Stampa i risultati per periodo e per mercato.
#   Dalla v9.661 l'archivio contiene anche DFII10, T10YIE e VIXCLS, i tre driver che il 27/12 erano stati scaricati a mano.
#   ESITO del 27/12/2026: indici USA (R2 alto) il Mercato aiuta dentro e fuori campione; Bitcoin, Ether e gas naturale
#   (R2 basso) peggiora in entrambi; Forex nessuna differenza. Differenze dentro il margine di incertezza.
# BACKTEST: il peso "Mercato" (25%) nel punteggio finale dei segnali serve? E serve di piu' se conta solo dove il
#   modello e' affidabile (R2 >= 0,30)? Tre varianti sugli stessi dati, punto nel tempo (niente sbirciate al futuro):
#   A = solo COT; B = come il sito oggi (COT + Mercato sempre); C = COT + Mercato solo se R2 >= 0,30.
import sys, os, time, json, pickle
from datetime import datetime, timedelta, date
from bisect import bisect_right
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from cot_radar import storico, speculatori, mercato
from cot_radar.cot import cot_series
from cot_radar.eventi import Calendario
CART = os.environ.get("STORICO", os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "storico"))   # archivio: ramo "storico"
cot = storico.leggi_cot(CART)
fred = {}
for f in os.listdir(CART):
    if f.endswith(".csv") and not f.startswith("COT"):
        try:
            p = storico.leggi(CART, f[:-4])
            if p:
                fred[f[:-4]] = p
        except Exception:
            pass
prezzi = storico.prezzi_usd(fred, CART)
print("COT righe", len(cot), "| serie FRED", len(fred), "| prezzi", len(prezzi))
ANNI = float(sys.argv[1]) if len(sys.argv) > 1 else 8
MAXS = int(sys.argv[2]) if len(sys.argv) > 2 else 10 ** 9      # quante settimane nuove calcolare in questa chiamata
dal = (date.today() - timedelta(days=int(365.25 * ANNI))).isoformat()
mar = sorted({x["date"] for s in cot_series(cot).values() for x in s if x["date"] >= dal})
print("settimane", len(mar), mar[0], mar[-1])
CACHE = "/tmp/bt_macro_cache.pkl"
M = pickle.load(open(CACHE, "rb")) if os.path.exists(CACHE) else {}
F = {k: sorted(v) for k, v in fred.items() if v}
Fd = {k: [x[0] for x in v] for k, v in F.items()}
t0, fatti = time.time(), 0
for m in mar:
    if m in M:
        continue
    if fatti >= MAXS or time.time() - t0 > 95:
        break
    fino = (datetime.strptime(m, "%Y-%m-%d").date() + timedelta(days=3)).isoformat()
    f = {k: v[:bisect_right(Fd[k], fino)] for k, v in F.items()}
    try:
        _, mk = mercato.market_model({k: v for k, v in f.items() if v}, {})
    except Exception:
        mk = {}
    M[m] = {k: (x["score"], x["r2"]) for k, x in mk.items()}
    fatti += 1
pickle.dump(M, open(CACHE, "wb"))
mancano = [m for m in mar if m not in M]
print("calcolate ora %d settimane in %.1f s | in archivio %d | mancano %d" % (fatti, time.time() - t0, len(M), len(mancano)))
if mancano:
    sys.exit(0)
print("punteggi Mercato storici:", sum(1 for m in mar if M[m]), "settimane con dati su", len(mar))
VAR = {"A solo COT": None,
       "B come oggi": {m: {k: s for k, (s, r) in M[m].items()} for m in mar},
       "C solo R2>=0,30": {m: {k: s for k, (s, r) in M[m].items() if r >= .3} for m in mar}}
cal = Calendario()
taglio = (date.today() - timedelta(days=730)).isoformat()
RIS = {}
for nome, mk in VAR.items():
    D = speculatori.direzioni(cot, prezzi, mk)
    per = {}
    for k, st in D.items():
        st = dict(st)
        st["sett"] = [x for x in st["sett"] if x[0] >= dal]
        per[k] = [e for e in speculatori.episodi(st, cal) if not e["attivo"]]
    RIS[nome] = per


def riass(eps):
    if not eps:
        return None
    r = speculatori.riassunto(eps)
    media = sum(e["ris"] for e in eps) / len(eps)
    return {"n": r["n"], "ris_mediana": r["ris"], "ris_media": round(media, 2),
            "positivi%": round(100 * sum(1 for e in eps if e["ris"] > 0) / len(eps)),
            "mfe": r["mfe"], "mae": r["mae"], "durata": r["dur"]}


for per, f in (("TUTTO il periodo", lambda e: True),
               ("IN CAMPIONE (prima degli ultimi 2 anni)", lambda e: e["inizio"] < taglio),
               ("FUORI CAMPIONE (ultimi 2 anni)", lambda e: e["inizio"] >= taglio)):
    print("\n==", per)
    for nome in VAR:
        print("  ", nome.ljust(18), riass([e for eps in RIS[nome].values() for e in eps if f(e)]))
con_modello = sorted({k for m in mar for k in M[m]})
print("\nstrumenti con modello Mercato:", con_modello)
r2med = {}
for k in con_modello:
    v = sorted(M[m][k][1] for m in mar if k in M[m])
    r2med[k] = (v[len(v) // 2], round(100 * sum(1 for x in v if x >= .3) / len(v)))
print("R2 mediano e % settimane con R2>=0,30:", {k: r2med[k] for k in con_modello})
print("\n== PER MERCATO dove le varianti differiscono (tutto il periodo): n, risultato medio %, positivi %")
for k in sorted(RIS["A solo COT"]):
    riga = []
    for nome in VAR:
        r = riass(RIS[nome].get(k) or [])
        riga.append("%s n=%s media=%s pos=%s" % (nome[0], r["n"], r["ris_media"], r["positivi%"]) if r else nome[0] + " -")
    if len({x[2:] for x in riga}) > 1:
        print("  ", k.ljust(9), " | ".join(riga))
json.dump({n: {k: [(e["inizio"], e["verso"], e["ris"], e["mfe"], e["mae"], e["sett"]) for e in v] for k, v in p.items()}
           for n, p in RIS.items()}, open("/tmp/bt_macro_ris.json", "w"))
