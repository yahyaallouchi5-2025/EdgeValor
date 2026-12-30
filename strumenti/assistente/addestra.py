"""AGENTE EDGEVALOR - 4) addestra la rete (JAX, solo processore). Stessa matematica di web/agente/1_capire.js.
  strada 1: tracce -> somma dei vettori (d);   strada 2: parole in ordine, con il significato travasato da EmbeddingGemma 2
  (significati.py) -> 2 strati di attenzione (dm);   unione -> strato nascosto h -> atto, argomento, lingua.
Uso: python3 addestra.py d=48 dm=96 h=192 giri=4   ->  lavoro/modello.json (pesi a 8 bit)
  terzo aiuto, solo durante l'addestramento (maestro=vettori.f32): lo strato nascosto impara anche a somigliare al vettore che
  l'insegnante da' a ogni domanda vera. Cosi' due domande con parole diverse e stesso senso finiscono vicine. Nel browser non resta nulla.
  VICINI: ogni tanto una parola si scambia con una di significato simile ("soldi" -> "quattrini"): si impara il senso, non la parola.
Accorgimenti: si spengono a caso il 25% delle tracce e il 12% delle parole, a volte una strada intera (nessuna delle due diventa
indispensabile), etichette ammorbidite 5%, media mobile dei pesi alla fine, una parte delle frasi tenuta da parte per controllare."""
import base64
import json
import os
import sys
import time

import jax
import jax.numpy as jnp
import numpy as np
import optax

LAV = os.path.join(os.path.dirname(os.path.abspath(__file__)), "lavoro")
O = {"d": 48, "dm": 96, "h": 192, "giri": 4.0, "te": 4, "strati": 2, "lr": 3e-3, "seme": 3, "esce": "modello.json", "maestro": "", "pm": 1.0, "vicini": .15}
for x in sys.argv[1:]:
    k, v = x.split("=")
    O[k] = type(O[k])(v)
D, DM, H, TE, ST = O["d"], O["dm"], O["h"], O["te"], O["strati"]
NB, MAXF, B, G = 1 << 15, 160, 1024, 20
leggi = lambda e, t: np.fromfile(os.path.join(LAV, "frasi." + e), t)
X, I = leggi("bin", np.uint16).astype(np.int32), leggi("idx", np.uint32).astype(np.int64)
J = json.load(open(os.path.join(LAV, "frasi.json"), encoding="utf-8"))
SG = json.load(open(os.path.join(LAV, "significati.json"), encoding="utf-8"))
b = np.frombuffer(base64.b64decode(SG["v"]), np.uint8)
S = ((np.stack([b >> 4, b & 15], 1).reshape(-1, SG["d"]).astype(np.float32)) - 8) * SG["scala"]
NS = len(S)
S = jnp.array(np.concatenate([S, np.zeros((1, SG["d"]), np.float32)]))        # ultima riga = parola senza significato noto
TK = leggi("tok", np.uint16).reshape(-1, G, 2).astype(np.int32)
ya, yt, yl = (np.array(J[k], np.int32) for k in "atl")
yv = np.array(J.get("v") or [-1] * len(ya), np.int32)
DZ = 128                                                                      # insegnante ridotto a 128 numeri (PCA sulle sole domande viste)
if O["maestro"]:
    Z0 = np.fromfile(O["maestro"], np.float32).reshape(-1, 768)
    Z0 = Z0 / np.linalg.norm(Z0, axis=1, keepdims=True)
    viste = np.unique(yv[yv >= 0])
    mz = Z0[viste].mean(0)
    _, sz, tz = np.linalg.svd(Z0[viste] - mz, full_matrices=False)
    Z0 = (Z0 - mz) @ tz[:DZ].T
    Z0 = np.concatenate([Z0 / (np.linalg.norm(Z0, axis=1, keepdims=True) + 1e-9), np.zeros((1, DZ), np.float32)]).astype(np.float32)
    print("insegnante: domande viste", len(viste), "varianza tenuta", round(float((sz[:DZ] ** 2).sum() / (sz ** 2).sum()), 3), flush=True)
else:
    Z0 = np.zeros((1, DZ), np.float32)
Zg = jnp.array(Z0)
yv = np.where(yv < 0, len(Z0) - 1, yv)
SN = np.asarray(S[:NS]) / (np.linalg.norm(np.asarray(S[:NS]), axis=1, keepdims=True) + 1e-9)
VIC = np.zeros((NS + 1, 6), np.int32) + NS                                    # le 6 parole piu' vicine di significato
for i in range(0, NS, 2000):
    c = SN[i:i + 2000] @ SN.T
    c[np.arange(len(c)), np.arange(i, i + len(c))] = -1
    VIC[i:i + len(c)] = np.argpartition(-c, 6, axis=1)[:, :6]
n, NA, NT = len(ya), len(J["atti"]), len(J["argomenti"])
rng = np.random.default_rng(7)
ordine = rng.permutation(n)
val, tr = ordine[:6000], ordine[6000:]


def lotto(ix, spegni):
    F = np.full((len(ix), MAXF), NB, np.int32)
    for r, i in enumerate(ix):
        f = X[I[i]:I[i + 1]]
        if spegni:
            f = f[rng.random(len(f)) > .25]
        f = f[:MAXF]
        F[r, :len(f)] = f
    t = TK[ix]
    m = t[..., 0] != 65535                                                   # parola presente
    s, w = np.where(t[..., 0] >= 65534, NS, t[..., 0]), np.where(m, t[..., 1], 0)
    if spegni:                                                               # si nasconde qualche parola: resta il segno che c'era
        z = (rng.random(m.shape) < O["vicini"]) & m & (s < NS)                # parola scambiata con una di significato simile
        s, w = np.where(z, VIC[s, rng.integers(0, 6, m.shape)], s), np.where(z, 4096, w)
        z = (rng.random(m.shape) < .12) & m
        s, w = np.where(z, NS, s), np.where(z, 4096, w)
        w = np.where((rng.random(m.shape) < .15) & m, 4096, w)               # a volte resta solo il significato
    return F, s, w, m


def pesi(k):
    k = iter(jax.random.split(k, 64))
    g = lambda a, b, s: jax.random.normal(next(k), (a, b)) * s
    p = {"E": g(NB, D, .05), "W": g(D + DM, H, (2 / (D + DM)) ** .5), "wb": jnp.zeros(H), "A": g(H, NA, .05), "ab": jnp.zeros(NA),
         "T": g(H, NT, .05), "tb": jnp.zeros(NT), "L": g(H, 2, .05), "lb": jnp.zeros(2)}
    if O["maestro"]:
        p |= {"MZ": g(H, DZ, .05)}
    if DM:
        q = DM ** -.5
        p |= {"Ps": g(SG["d"], DM, .12), "Ew": g(4097, DM, .05), "Po": g(G, DM, .02), "g3": jnp.ones(DM), "b3": jnp.zeros(DM)}
        for j in range(ST):
            p |= {f"Wq{j}": g(DM, DM, q), f"Wk{j}": g(DM, DM, q), f"Wv{j}": g(DM, DM, q), f"Wo{j}": g(DM, DM, q * .5), f"F1{j}": g(DM, 2 * DM, q), f"f1{j}": jnp.zeros(2 * DM),
                  f"F2{j}": g(2 * DM, DM, q * .4), f"f2{j}": jnp.zeros(DM), f"g1{j}": jnp.ones(DM), f"b1{j}": jnp.zeros(DM), f"g2{j}": jnp.ones(DM), f"b2{j}": jnp.zeros(DM)}
    return p


def ln(x, g, b):
    m = x.mean(-1, keepdims=True)
    return (x - m) / jnp.sqrt(((x - m) ** 2).mean(-1, keepdims=True) + 1e-5) * g + b


def in_ordine(p, s, w, m):
    h = S[s] @ p["Ps"] + p["Ew"][w] + p["Po"][None]
    r, c = h.shape[:2]
    q = lambda z: z.reshape(r, c, TE, DM // TE).transpose(0, 2, 1, 3)
    for j in range(ST):
        a = ln(h, p[f"g1{j}"], p[f"b1{j}"])
        Q, K, V = (q(a @ p[f"W{k}{j}"]) for k in "qkv")
        z = Q @ K.transpose(0, 1, 3, 2) / (DM // TE) ** .5 + jnp.where(m, 0., -1e9)[:, None, None, :]
        o = (jax.nn.softmax(z) @ V).transpose(0, 2, 1, 3).reshape(r, c, DM)
        h = h + o @ p[f"Wo{j}"]
        f = ln(h, p[f"g2{j}"], p[f"b2{j}"])
        h = h + jax.nn.relu(f @ p[f"F1{j}"] + p[f"f1{j}"]) @ p[f"F2{j}"] + p[f"f2{j}"]
    h = ln(h, p["g3"], p["b3"]) * m[..., None]
    return h.sum(1) / jnp.maximum(1, m.sum(1))[:, None]


def rete(p, L, k=None, pieno=False):
    F, s, w, m = L
    E = jnp.concatenate([p["E"], jnp.zeros((1, D))])
    x = E[F].sum(1) / jnp.sqrt(jnp.maximum(1, (F < NB).sum(1)))[:, None]
    if DM:
        y = in_ordine(p, s, w, m)
        if k is not None:                                                    # ogni tanto lavora una strada sola
            u = jax.random.uniform(jax.random.fold_in(k, 1), (len(F), 1))
            x, y = jnp.where(u < .15, 0., x), jnp.where(u > .9, 0., y)
        x = jnp.concatenate([x, y], 1)
    y = jax.nn.relu(x @ p["W"] + p["wb"])
    if pieno:
        z = y @ p["MZ"]
        return z / (jnp.linalg.norm(z, axis=1, keepdims=True) + 1e-6), y
    if k is not None:
        y = y * jax.random.bernoulli(k, .8, y.shape) / .8
    return y @ p["A"] + p["ab"], y @ p["T"] + p["tb"], y @ p["L"] + p["lb"]


def perdita(p, L, a, t, l, v, k):
    A, T, Z = rete(p, L, k)
    m = 0.
    if O["maestro"]:
        z, _ = rete(p, L, k, True)
        b = Zg[v]
        c = (b ** 2).sum(1)                                                  # 0 = frase senza insegnante
        m = O["pm"] * ((1 - (z * b).sum(1)) * c).sum() / jnp.maximum(1., c.sum())
    ce = lambda z, y: optax.softmax_cross_entropy(z, optax.smooth_labels(jax.nn.one_hot(y, z.shape[-1]), .05)).mean()
    return ce(A, a) + 1.2 * ce(T, t) + .2 * ce(Z, l) + m


passi = int(O["giri"] * len(tr) / B)
opt = optax.chain(optax.clip_by_global_norm(1.), optax.adam(optax.cosine_onecycle_schedule(passi, O["lr"], .1, 10, 100)))
p = pesi(jax.random.PRNGKey(O["seme"]))
s = opt.init(p)


@jax.jit
def passo(p, e, s, L, a, t, l, n, k):
    v, g = jax.value_and_grad(perdita)(p, L, a, t, l, n, k)
    u, s = opt.update(g, s)
    p = optax.apply_updates(p, u)
    return p, jax.tree.map(lambda x, y: .998 * x + .002 * y, e, p), s, v


prova = jax.jit(rete)


def controlla(p):
    A, T, Z = prova(p, lotto(val, False))
    return tuple(round(float((np.asarray(z).argmax(1) == y[val]).mean()), 4) for z, y in ((A, ya), (T, yt), (Z, yl)))


t0, k, mescola, media = time.time(), jax.random.PRNGKey(11), np.array([], np.int64), p
for i in range(passi):
    if len(mescola) < B:
        mescola = np.concatenate([mescola, rng.permutation(tr)])
    ix, mescola = mescola[:B], mescola[B:]
    k, k1 = jax.random.split(k)
    p, media, s, v = passo(p, media, s, lotto(ix, True), ya[ix], yt[ix], yl[ix], yv[ix], k1)
    if (i + 1) % max(1, passi // 6) == 0 or i == 30:
        print(f"passo {i + 1}/{passi} errore {float(v):.3f} atto/argomento/lingua {controlla(p)} {time.time() - t0:.0f}s", flush=True)
p = {q: np.asarray(w) for q, w in media.items() if q != "MZ"}                 # la testa dell'insegnante serve solo per imparare
usate = np.bincount(X, minlength=NB) >= 6
bit = np.packbits(usate, bitorder="little")


def otto(w):
    b = lambda a: base64.b64encode(a.astype(np.int8).tobytes()).decode()
    if w.ndim == 2:
        s = np.maximum(np.abs(w).max(1), 1e-8) / 127
        return {"d": b(np.clip(np.round(w / s[:, None]), -127, 127)), "s": [float(f"{x:.4g}") for x in s]}
    s = max(float(np.abs(w).max()), 1e-8) / 127
    return {"d": b(np.clip(np.round(w / s), -127, 127)), "s": s}


def imp32(w):
    h = 2166136261
    for c in w.encode("utf-16-le")[::2]:
        h = ((h ^ c) * 16777619) & 0xFFFFFFFF
    return h


eu = p["E"][usate]
se = max(float(np.abs(eu).max()), 1e-8) / 127
M = {"d": D, "h": H, "righe": base64.b64encode(bit.tobytes()).decode(), "E": {"d": base64.b64encode(np.clip(np.round(eu / se), -127, 127).astype(np.int8).tobytes()).decode(), "s": se}, "atti": J["atti"], "argomenti": J["argomenti"]}
if DM:
    M |= {"dm": DM, "te": TE, "strati": ST, "sign": {"d": SG["d"], "v": SG["v"], "scala": SG["scala"], "h": base64.b64encode(np.array([imp32(w) for w in SG["parole"]], np.uint32).tobytes()).decode()}}
    p["Ew"] = p["Ew"][:4096]
for q in p:
    if q != "E":
        M[q] = otto(p[q])
with open(os.path.join(LAV, O["esce"]), "w") as f:
    json.dump(M, f, separators=(",", ":"))
print("caselle usate", int(usate.sum()), "parametri", sum(w.size for q, w in p.items() if q != "E") + int(usate.sum()) * D, "KB", os.path.getsize(os.path.join(LAV, O["esce"])) // 1024, "accuratezza finale", controlla(media))
