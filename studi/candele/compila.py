"""studi/candele/compila.py - v9.700: riassunto dello studio sulle figure di candele per l'agente -> web/agente/indicatori.json, chiave "cand".
Per ogni figura e verso, dopo 5 sedute: casi, quante volte e' andata nel verso giusto, quante di norma, vantaggio medio %, t prima e dopo.
Uso: python3 compila.py /tmp/candele.json ../../web/agente/indicatori.json"""
import json, sys
J = json.load(open(sys.argv[1])); D = json.load(open(sys.argv[2], encoding="utf-8")); S = J["S"]
def riga(f, cx, v, g):
    z, a, b = (S.get(f"{f}|{cx}|{v}|{g}|{p}|5") for p in (2, 0, 1))
    if not z or z["n"] < 60: return None
    return [z["n"], round(z["ba"] + z["v"], 1), round(z["ba"], 1), round(z["e"], 2), round(a["t"], 1) if a else None, round(b["t"], 1) if b else None]
O = {}
for f in J["F"]:
    for v in (1, -1):
        x = {cx[0]: {g[0]: riga(f, cx, v, g) for g in ("mercati", "azioni")} for cx in ("sola", "tendenza", "livello")}
        if x["s"]["m"]: O[f"{f}{'+' if v > 0 else '-'}"] = x
# senza verso: quanto si muove nei 5 giorni dopo rispetto al normale, e quante volte sale
for f in J["N"]:
    m, su = J["MOV"][f"{f}|mercati|5"], J["MOV"][f"{f}|mercati|su"]
    O[f] = {"n": m[1], "mov": round(m[0] / m[1] / (m[2] / m[3]), 3), "su": round(100 * su[0] / su[1], 1), "norma": round(100 * su[2] / su[1], 1)}
D["cand"] = {"nm": J["nm"], "na": J["na"], "f": O, "F": J["F"], "N": J["N"]}
json.dump(D, open(sys.argv[2], "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
buone = [(k, c, g) for k, x in O.items() if "s" in x for c in x for g, z in x[c].items() if z and z[4] is not None and z[5] is not None and min(z[4], z[5]) >= 1.5]
print("figure", len(O), "| reggono in tutti e due i periodi:", buone or "nessuna")
print("differenza massima dalla norma (sola):", max(abs(z[1] - z[2]) for x in O.values() if "s" in x for z in x["s"].values() if z))
