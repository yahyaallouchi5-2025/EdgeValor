"""AGENTE EDGEVALOR - LA BUSSOLA (2): addestra la rete piccola che capisce CHE COSA VUOLE chi scrive.
  Dati: circa 5 mila messaggi scritti come li scrive la gente (28 intenzioni) + 11 mila domande normali ("no").
  Maestro: EmbeddingGemma 2 (solo qui, mai nel browser). La rete piccola impara due cose insieme: a dare a ogni frase un vettore vicino a quello del
  maestro (cosi' due frasi con parole diverse e stesso senso finiscono vicine) e a scegliere l'intenzione, imitando le risposte "morbide" del maestro.
  Rete: parole in ordine (fino a 48) con il loro significato -> strati di attenzione -> media; piu' le tracce (parole, coppie, pezzi di parola:
  8.192 caselle), che reggono gli errori di battitura. Dalla loro unione: vettore (128) e intenzione. Pesi a 8 bit.
Uso: python3 intenti_addestra.py <tracce> <maestro.npy> <morbide.npy> <classi.json> <uscita.json> [dm=96 strati=2 giri=40 seme=1 tieni=0]
  tieni=5 : convalida (un quinto delle frasi tenuto fuori, il maestro delle classi non le ha viste); tieni=0 : usa tutto."""
import base64
import json
import os
import sys
import time

import jax
import jax.numpy as jnp
import numpy as np
import optax

P = {"dm": 96, "strati": 2, "te": 4, "ff": 192, "dw": 24, "d": 24, "giri": 40, "seme": 1, "tieni": 0, "lr": 2e-3, "spegni": .3, "pp": .12, "vicini": .12, "km": .5, "ke": 1., "wd": 1e-2, "dz": 128, "drop": .1}
for x in sys.argv[6:]:
    k, v = x.split("=")
    P[k] = type(P[k])(float(v))
U, MAE, MOR, CLA, ESCE = sys.argv[1:6]
LAV = os.path.join(os.path.dirname(os.path.abspath(__file__)), "lavoro")
J = json.load(open(U + ".json", encoding="utf-8"))
R, NBU, MAXF, B, T = J["righe"], 8192, 220, 256, 48
SG = json.load(open(os.path.join(LAV, "significati.json"), encoding="utf-8"))
b = np.frombuffer(base64.b64decode(SG["v"]), np.uint8)
SI = ((np.stack([b >> 4, b & 15], 1).reshape(-1, SG["d"]).astype(np.float32)) - 8) * SG["scala"]
NS, DS = SI.shape
SI1 = jnp.array(np.concatenate([SI, np.zeros((1, DS), np.float32)]))
TK = np.fromfile(U + ".tok", np.int32).reshape(len(R), -1)
LT = TK[:, 0]
SEN = np.where(TK[:, 1::2][:, :T] < 0, NS, TK[:, 1::2][:, :T])
PAR = np.where(TK[:, 2::2][:, :T] < 0, 4096, TK[:, 2::2][:, :T] % 4096)
MK = np.arange(T)[None] < LT[:, None]
SEN = np.where(MK, SEN, NS)
PAR = np.where(MK, PAR, 4096)
IX, BI = np.fromfile(U + ".idx", np.uint32), np.fromfile(U + ".bin", np.uint16)
CL = json.load(open(CLA))
Y = np.array([CL.index(r[0]) for r in R], np.int32)
G = np.array([r[3] for r in R])
S = np.load(MOR)
NC, NO = len(CL), CL.index("no")
F = np.full((len(R), MAXF), NBU, np.int32)
for i in range(len(R)):
    f = BI[IX[i]:IX[i + 1]][:MAXF]
    F[i, :len(f)] = f
rng = np.random.default_rng(P["seme"])
fuori = np.zeros(len(R), bool)
if P["tieni"]:
    fuori[np.random.default_rng(1).permutation(len(R))[:len(R) // P["tieni"]]] = True
tr = np.where(~fuori)[0]
# il maestro ridotto a dz numeri (PCA sulle sole frasi viste)
Z = np.load(MAE)
mz = Z[tr].mean(0)
_, sz, tz = np.linalg.svd(Z[tr][::2] - mz, full_matrices=False)
Z = (Z - mz) @ tz[:P["dz"]].T
Z /= np.linalg.norm(Z, axis=1, keepdims=True) + 1e-9
Z = Z.astype(np.float32)
print("maestro: varianza tenuta", round(float((sz[:P["dz"]] ** 2).sum() / (sz ** 2).sum()), 3), flush=True)
if P["tieni"]:      # le risposte morbide si rifanno senza le frasi tenute fuori
    from sklearn.linear_model import LogisticRegression
    X0 = np.load(MAE)
    m = LogisticRegression(C=20, max_iter=250).fit(X0[tr], Y[tr], sample_weight=np.where(G[tr] == "libri", .5, 1.) * np.where(G[tr] == "vive", .5, 1.))
    S = np.zeros((len(R), NC), np.float32)
    S[:, m.classes_] = m.predict_proba(X0)
SN = SI / (np.linalg.norm(SI, axis=1, keepdims=True) + 1e-9)
usate = np.unique(SEN)
usate = usate[usate < NS]
VIC = np.zeros((NS + 1, 5), np.int32) + NS
for i in range(0, len(usate), 2000):
    c = SN[usate[i:i + 2000]] @ SN.T
    c[np.arange(len(c)), usate[i:i + 2000]] = -1
    VIC[usate[i:i + len(c)]] = np.argpartition(-c, 5, axis=1)[:, :5]
VIC = jnp.array(VIC)
peso = np.where(G == "libri", .5, 1.) * np.where(G == "vive", .5, 1.) * np.where(G == "lab", .6, 1.) * np.where(np.isin(G, ["n1", "n2", "h1", "h2", "h3"]), 2., 1.)   # n1, n2: domande normali ma colloquiali; h1-h3: messaggi detti a meta' e i loro falsi simili (rete del Guardiano)
D, TE = P["dm"], P["te"]
k0 = jax.random.PRNGKey(P["seme"])


def nuovo(k, a, b, s=1.):
    return jax.random.normal(k, (a, b)) * s / np.sqrt(a)


ks = iter(jax.random.split(k0, 64))
W = {"Ps": nuovo(next(ks), DS, D, 2.), "Ew": jax.random.normal(next(ks), (4096, P["dw"])) * .1, "Pw": nuovo(next(ks), P["dw"], D), "Po": jax.random.normal(next(ks), (T, D)) * .02,
     "E": jax.random.normal(next(ks), (NBU, P["d"])) * .05, "Pe": nuovo(next(ks), P["d"], P["dz"]), "gf": jnp.ones(D), "bf": jnp.zeros(D), "Uz": nuovo(next(ks), D, P["dz"]), "bz": jnp.zeros(P["dz"]),
     "V": nuovo(next(ks), P["dz"], NC, .5), "vb": jnp.zeros(NC)}
for j in range(P["strati"]):
    W |= {f"Wq{j}": nuovo(next(ks), D, D), f"Wk{j}": nuovo(next(ks), D, D), f"Wv{j}": nuovo(next(ks), D, D), f"Wo{j}": nuovo(next(ks), D, D, .5), f"F1{j}": nuovo(next(ks), D, P["ff"]), f"f1{j}": jnp.zeros(P["ff"]),
          f"F2{j}": nuovo(next(ks), P["ff"], D, .5), f"f2{j}": jnp.zeros(D), f"g1{j}": jnp.ones(D), f"b1{j}": jnp.zeros(D), f"g2{j}": jnp.ones(D), f"b2{j}": jnp.zeros(D)}


def norma(x, g, b):
    m = x.mean(-1, keepdims=True)
    return (x - m) / jnp.sqrt(((x - m) ** 2).mean(-1, keepdims=True) + 1e-5) * g + b


def avanti(w, sen, par, f, k=None):
    mk = (par < 4096)
    q = [None] * 8 if k is None else list(jax.random.split(k, 8))
    if k is not None:
        via = jax.random.bernoulli(q[0], P["pp"], sen.shape)                         # parole spente
        sost = jax.random.bernoulli(q[1], P["vicini"], sen.shape)                    # parole scambiate con una di significato vicino
        nuova = jnp.take_along_axis(VIC[sen], jax.random.randint(q[2], sen.shape, 0, 5)[..., None], -1)[..., 0]
        par = jnp.where(sost, 4096, par)
        sen = jnp.where(sost, nuova, sen)
        mk = mk & ~via
    ew = jnp.concatenate([w["Ew"], jnp.zeros((1, P["dw"]))])[par] @ w["Pw"]
    h = SI1[sen] @ w["Ps"] + ew + w["Po"][None]
    m = mk.astype(jnp.float32)
    att = jnp.where(mk[:, None, None, :], 0., -1e9)
    dt = D // TE
    for j in range(P["strati"]):
        a = norma(h, w[f"g1{j}"], w[f"b1{j}"])
        sp = lambda M: (a @ M).reshape(*a.shape[:2], TE, dt).transpose(0, 2, 1, 3)
        Q, K, V = sp(w[f"Wq{j}"]), sp(w[f"Wk{j}"]), sp(w[f"Wv{j}"])
        p = jax.nn.softmax(Q @ K.transpose(0, 1, 3, 2) / np.sqrt(dt) + att, -1)
        o = (p @ V).transpose(0, 2, 1, 3).reshape(a.shape) @ w[f"Wo{j}"]
        if k is not None:
            o = o * jax.random.bernoulli(q[3 + j % 2], 1 - P["drop"], o.shape) / (1 - P["drop"])
        h = h + o
        a = norma(h, w[f"g2{j}"], w[f"b2{j}"])
        o = jax.nn.relu(a @ w[f"F1{j}"] + w[f"f1{j}"]) @ w[f"F2{j}"] + w[f"f2{j}"]
        h = h + o
    h = norma(h, w["gf"], w["bf"])
    h = (h * m[..., None]).sum(1) / jnp.maximum(1., m.sum(1))[:, None]
    mf = (f < NBU).astype(jnp.float32)
    if k is not None:
        mf = mf * jax.random.bernoulli(q[5], 1 - P["spegni"], mf.shape)
    e = (jnp.concatenate([w["E"], jnp.zeros((1, P["d"]))])[f] * mf[..., None]).sum(1) / jnp.sqrt(jnp.maximum(1., mf.sum(1)))[:, None]
    z = h @ w["Uz"] + e @ w["Pe"] + w["bz"]
    zc = z
    if k is not None:
        zc = z * jax.random.bernoulli(q[6], .85, z.shape) / .85
    return z, zc @ w["V"] + w["vb"]


def costo(w, sen, par, f, y, s, zt, p, k):
    z, l = avanti(w, sen, par, f, k)
    l = jax.nn.log_softmax(l)
    dura = -(l * (jax.nn.one_hot(y, NC) * .94 + .06 / NC)).sum(1)
    molle = -(l * s).sum(1)
    cos = 1 - (z * zt).sum(1) / (jnp.linalg.norm(z, axis=1) + 1e-6)
    return ((((1 - P["km"]) * dura + P["km"] * molle) + P["ke"] * 4 * cos) * p).sum() / p.sum()


pos, neg = tr[Y[tr] != NO], tr[Y[tr] == NO]
giro = len(pos) + min(len(neg), int(len(pos) * 1.4))
passi = int(P["giri"] * giro / B)
ott = optax.chain(optax.clip_by_global_norm(1.), optax.adamw(optax.cosine_onecycle_schedule(passi, P["lr"], .12), weight_decay=P["wd"]))
st, MM = ott.init(W), W


@jax.jit
def passo(w, st, mm, sen, par, f, y, s, zt, p, k):
    c, g = jax.value_and_grad(costo)(w, sen, par, f, y, s, zt, p, k)
    u, st = ott.update(g, st, w)
    w = optax.apply_updates(w, u)
    return w, st, jax.tree.map(lambda a, b: .997 * a + .003 * b, mm, w), c


piatto = jax.jit(lambda w, a, b, c: jax.nn.softmax(avanti(w, a, b, c)[1]))


def misura(w, nome):
    i = np.where(fuori)[0]
    p = np.concatenate([np.asarray(piatto(w, SEN[j], PAR[j], F[j])) for j in np.array_split(i, 14)])
    a, q, n = p.argmax(1), (Y[i] != NO) & (G[i] != "libri"), Y[i] == NO
    due = np.argsort(-p, 1)[:, :2]
    print(nome, "| intenzione %.1f%% prime due %.1f%% normali %.1f%%" % (100 * (a[q] == Y[i][q]).mean(), 100 * (due[q] == Y[i][q][:, None]).any(1).mean(), 100 * (a[n] == NO).mean()), flush=True)


n, t0, som = 0, time.time(), 0.
while n < passi:
    L = np.concatenate([pos, rng.choice(neg, giro - len(pos), replace=False)])
    rng.shuffle(L)
    for a in range(0, len(L) - B, B):
        i = L[a:a + B]
        k0, k = jax.random.split(k0)
        W, st, MM, c = passo(W, st, MM, SEN[i], PAR[i], F[i], Y[i], S[i], Z[i], peso[i], k)
        som += float(c)
        n += 1
        if n % 400 == 0:
            print(n, "/", passi, "costo", round(som / 400, 3), round(time.time() - t0), "s", flush=True)
            som = 0.
            if P["tieni"]:
                misura(MM, "  ")
        if n >= passi:
            break
W = MM


def quant(w):
    o = {}
    for k, v in w.items():
        v = np.asarray(v)
        s = float(np.quantile(np.abs(v), .9998) / 127) or 1e-6
        o[k] = {"d": base64.b64encode(np.clip(np.round(v / s), -127, 127).astype(np.int8).tobytes()).decode(), "s": s}
    return o


json.dump({"v": 2, "dm": D, "te": TE, "strati": P["strati"], "dw": P["dw"], "d": P["d"], "dz": P["dz"], "classi": CL, **quant(W)}, open(ESCE, "w"), separators=(",", ":"))
if P["tieni"]:
    misura(W, "fine")
print("passi", n, "salvato", ESCE, os.path.getsize(ESCE) // 1024, "KB")
