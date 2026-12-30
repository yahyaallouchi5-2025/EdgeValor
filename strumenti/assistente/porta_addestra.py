# -*- coding: utf-8 -*-
"""LA PORTA dell'agente (web/agente/1_capire.js, funzione porta): sfogo, richiesta di metodo o domanda normale?
Una regressione logistica a tre classi sui 20 segni calcolati dal codice dell'agente (funzione segni), mai riscritti qui.
USO: python3 porta_addestra.py positivi.json normali.json uscita.json [ciechi.json]
  positivi = frasi NON usate per addestrare la bussola che ha prodotto i segni; normali = domande vere mai viste da nessuna delle due reti.
  ciechi = prova finale, mai usata per scegliere. Righe: {"e": etichetta, "f": [20 numeri], "M": ..., "C": ...}"""
import json
import sys

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import StratifiedKFold, cross_val_predict

ME = set("vivere rincorsa caldo aperta errore ripete insulto rientro serie euforia fomo incasso schermo colpa causa leva nascosta recupero stop impulso".split())
fam = lambda e: 0 if e == "no" else 1 if e in ME else 2                                     # noqa: E731
P, N = (json.load(open(f, encoding="utf-8")) for f in sys.argv[1:3])
T = [x for x in P if x["e"] != "no"] + N
X, y = np.array([x["f"] for x in T]), np.array([fam(x["e"]) for x in T])
mu, sd = X.mean(0), X.std(0) + 1e-9
M = LogisticRegression(C=.5, max_iter=4000)
CV = cross_val_predict(M, (X - mu) / sd, y, cv=StratifiedKFold(5, shuffle=True, random_state=1), method="predict_proba")
M.fit((X - mu) / sd, y)
for th in (.6, .7, .8, .9):
    k = np.where(CV[:, 1:].max(1) >= th, CV[:, 1:].argmax(1) + 1, 0)
    print(th, "stati riconosciuti %.1f%%, richieste %.1f%%, domande normali prese per sbaglio %d su %d" % (100 * np.mean(k[y == 1] == 1), 100 * np.mean(k[y == 2] == 2), np.sum(k[y == 0] > 0), np.sum(y == 0)))
g = lambda v: [round(float(z), 4) for z in v]                                                # noqa: E731
json.dump({"mu": g(mu), "sd": g(sd), "w": [g(w) for w in M.coef_], "b": g(M.intercept_)}, open(sys.argv[3], "w"), separators=(",", ":"))
