"""AGENTE EDGEVALOR - LA BUSSOLA (2): addestra la rete piccola che capisce CHE COSA VUOLE chi scrive.
  Dati: circa 5 mila messaggi scritti come li scrive la gente (28 intenzioni) + 11 mila domande normali ("no").
  Maestro: EmbeddingGemma 2 (solo qui, mai nel browser): una regressione sui suoi vettori da' le risposte "morbide" che la rete piccola imita.
  Rete: tracce della frase (parole, coppie, pezzi di parola: 8.192 caselle) + numeri densi della rete grande -> h -> intenzioni. Pesi a 8 bit.
Uso: python3 intenti_addestra.py <tracce> <morbide.npy> <classi.json> <uscita.json> [d=24 h=96 giri=30 seme=1 tieni=0]
  tieni=5 : convalida (un quinto delle frasi tenuto fuori); tieni=0 : usa tutto."""
import base64
import json
import sys

import jax
import jax.numpy as jnp
import numpy as np
import optax

P = {"d": 24, "h": 96, "giri": 30, "seme": 1, "tieni": 0, "lr": 3e-3, "spegni": .3, "pd": .25, "km": .6, "wd": 2e-3}
for x in sys.argv[5:]:
    k, v = x.split("=")
    P[k] = type(P[k])(float(v))
U, MOR, CLA, ESCE = sys.argv[1:5]
J = json.load(open(U + ".json", encoding="utf-8"))
R, DI, NBU, MAXF, B = J["righe"], int(J["dim"]), 8192, 220, 256
X = np.fromfile(U + ".den", np.float32).reshape(len(R), DI)
IX = np.fromfile(U + ".idx", np.uint32)
BI = np.fromfile(U + ".bin", np.uint16)
CL = json.load(open(CLA))
Y = np.array([CL.index(r[0]) for r in R], np.int32)
G = np.array([r[3] for r in R])
S = np.load(MOR)
NC, NO = len(CL), CL.index("no")
F = np.full((len(R), MAXF), NBU, np.int32)
for i in range(len(R)):
    f = BI[IX[i]:IX[i + 1]][:MAXF]
    F[i, :len(f)] = f
MED, SCA = X.mean(0), X.std(0) + 1e-3
X = (X - MED) / SCA
peso = np.where(G == "libri", .5, 1.) * np.where(G == "vive", .35, 1.) * np.where(G == "lab", .6, 1.)
rng = np.random.default_rng(P["seme"])
fuori = np.zeros(len(R), bool)
if P["tieni"]:
    fuori[rng.permutation(len(R))[:len(R) // P["tieni"]]] = True
tr = np.where(~fuori)[0]
k0 = jax.random.PRNGKey(P["seme"])
ks = jax.random.split(k0, 3)
W = {"E": jax.random.normal(ks[0], (NBU, P["d"])) * .05, "W": jax.random.normal(ks[1], (DI + P["d"], P["h"])) * .06, "wb": jnp.zeros(P["h"]),
     "V": jax.random.normal(ks[2], (P["h"], NC)) * .08, "vb": jnp.zeros(NC)}


def avanti(w, f, x, k=None):
    E = jnp.concatenate([w["E"], jnp.zeros((1, P["d"]))])
    m = (f < NBU).astype(jnp.float32)
    if k is not None:
        a, b, c = jax.random.split(k, 3)
        m = m * jax.random.bernoulli(a, 1 - P["spegni"], m.shape)
        x = x * jax.random.bernoulli(b, 1 - P["pd"], x.shape) / (1 - P["pd"])
    e = (E[f] * m[..., None]).sum(1) / jnp.sqrt(jnp.maximum(1., m.sum(1)))[:, None]
    y = jax.nn.relu(jnp.concatenate([x, e], 1) @ w["W"] + w["wb"])
    if k is not None:
        y = y * jax.random.bernoulli(c, .8, y.shape) / .8
    return y @ w["V"] + w["vb"]


def costo(w, f, x, y, s, p, k):
    z = jax.nn.log_softmax(avanti(w, f, x, k))
    dura = -(z * (jax.nn.one_hot(y, NC) * .94 + .06 / NC)).sum(1)
    molle = -(z * s).sum(1)
    return (((1 - P["km"]) * dura + P["km"] * molle) * p).sum() / p.sum()


passi = int(P["giri"] * len(tr) / B)
ott = optax.adamw(optax.cosine_onecycle_schedule(passi, P["lr"], .15), weight_decay=P["wd"])
st = ott.init(W)
MM = W


@jax.jit
def passo(w, st, mm, f, x, y, s, p, k):
    g = jax.grad(costo)(w, f, x, y, s, p, k)
    u, st = ott.update(g, st, w)
    w = optax.apply_updates(w, u)
    return w, st, jax.tree.map(lambda a, b: .995 * a + .005 * b, mm, w)


n = 0
# ogni giro prende tutte le frasi con un'intenzione e una parte delle domande normali
pos, neg = tr[Y[tr] != NO], tr[Y[tr] == NO]
while n < passi:
    L = np.concatenate([pos, rng.choice(neg, min(len(neg), int(len(pos) * 1.3)), replace=False)])
    rng.shuffle(L)
    for a in range(0, len(L) - B, B):
        i = L[a:a + B]
        k0, k = jax.random.split(k0)
        W, st, MM = passo(W, st, MM, F[i], X[i], Y[i], S[i], peso[i], k)
        n += 1
        if n >= passi:
            break
W = MM


def quant(w):
    o = {}
    for k, v in w.items():
        v = np.asarray(v)
        s = float(np.quantile(np.abs(v), .9995) / 127) or 1e-6
        o[k] = {"d": base64.b64encode(np.clip(np.round(v / s), -127, 127).astype(np.int8).tobytes()).decode(), "s": s}
    return o


Q = quant(W)
json.dump({"di": DI, "d": P["d"], "h": P["h"], "classi": CL, "media": [round(float(v), 4) for v in MED], "scarto": [round(float(v), 4) for v in SCA], **Q}, open(ESCE, "w"), separators=(",", ":"))
if P["tieni"]:
    i = np.where(fuori)[0]
    p = np.asarray(jax.nn.softmax(avanti(W, F[i], X[i])))
    a = p.argmax(1)
    q = (Y[i] != NO) & (G[i] != "libri")
    print("tenute fuori", len(i), "| con intenzione giuste %.1f%%" % (100 * (a[q] == Y[i][q]).mean()), "| normali giuste %.1f%%" % (100 * (a[~q & (Y[i] == NO)] == NO).mean()), flush=True)
print("passi", n, "salvato", ESCE)
