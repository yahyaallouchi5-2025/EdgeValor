"""AGENTE EDGEVALOR - 2b) il SIGNIFICATO delle parole, travasato da un modello recente molto piu' grande.
Insegnante: EmbeddingGemma 2 (Google DeepMind, settembre 2026, licenza Apache 2.0, 270 milioni di parametri, oltre 100 lingue).
Lo si interroga UNA VOLTA, qui, per 32 mila parole italiane e inglesi (vet.mjs -> vettori di 768 numeri); si riducono a 64 con la
PCA e a 4 bit. L'agente porta con se' solo questa tabella (circa 1 MB): sa che "quattrini" e "money" vogliono dire quasi la stessa
cosa anche se nessuna frase di addestramento conteneva "quattrini". Nessun modello grande gira nel browser.
Uso: python3 significati.py parole.json parole.f32 <dimensioni>  ->  lavoro/significati.json {parole, d, v (4 bit), scala}"""
import base64
import json
import os
import sys

import numpy as np

LAV = os.path.join(os.path.dirname(os.path.abspath(__file__)), "lavoro")
P = json.load(open(sys.argv[1], encoding="utf-8"))
D = int(sys.argv[3])
V = np.fromfile(sys.argv[2], np.float32).reshape(len(P), -1)
V /= np.linalg.norm(V, axis=1, keepdims=True) + 1e-9
f = np.array([10 ** (p[1] - 9) for p in P])                                  # frequenza della parola (scala Zipf)
w = 1e-4 / (1e-4 + f)                                                        # le parole rare e piene pesano di piu' nella scelta degli assi
m = (V * w[:, None]).sum(0) / w.sum()
X = V - m
U, S, T = np.linalg.svd((X * np.sqrt(w)[:, None])[np.random.default_rng(0).permutation(len(P))[:12000]], full_matrices=False)
Z = X @ T[:D].T
Z /= np.linalg.norm(Z, axis=1, keepdims=True) + 1e-9
s = np.quantile(np.abs(Z), .995) / 7
Q = np.clip(np.round(Z / s), -7, 7).astype(np.int8)
print("parole", len(P), "varianza tenuta", round(float((S[:D] ** 2).sum() / (S ** 2).sum()), 3))
q = (Q + 8).astype(np.uint8)
b = (q[:, 0::2] << 4) | q[:, 1::2]
json.dump({"parole": [p[0] for p in P], "d": D, "v": base64.b64encode(b.tobytes()).decode(), "scala": float(s)}, open(os.path.join(LAV, "significati.json"), "w"), separators=(",", ":"))
Y = Q / (np.linalg.norm(Q, axis=1, keepdims=True) + 1e-9)
ix = {p[0]: i for i, p in enumerate(P)}
for k in ("quattrini", "batosta", "conviene", "scheduled", "petrol", "rischioso", "bolletta", "crolla", "cheap", "abbonamento"):
    if k in ix:
        c = Y @ Y[ix[k]]
        print(k.ljust(12), ", ".join(f"{P[j][0]} {c[j]:.2f}" for j in np.argsort(-c)[1:9]))
