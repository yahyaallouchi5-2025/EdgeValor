# ---------- scuola_grafici/allena.py (v9.794): la rete di casa impara a scegliere il grafico dalle scelte di Haiku ----------
# ENTRANO   tratti.json (che cosa vede la rete, calcolato dallo stesso codice del sito: 7d5_scelta.js), scelte.json (tre passaggi di Haiku), righe.json
# ESCE      7d5b_pesi.js con i pesi in interi a 8 bit e le soglie per tipo di grafico
# REGOLA    le domande quasi uguali stanno tutte nella stessa parte: la rete si giudica solo su domande che non assomigliano a quelle studiate
# DEBUG     python3 allena.py   stampa quanto indovina, quante domande decide da sola e quali confonde
import json,collections,base64,sys,numpy as np
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import connected_components
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import GroupKFold
N=4096; T=json.load(open("tratti.json")); S=json.load(open("scelte.json")); R={r["id"]:r for r in json.load(open("righe.json"))}
V=collections.defaultdict(list)
for i,g,z,o,m in S: V[i].append(z)
ids=[t["id"] for t in T if t["id"] in V and max(collections.Counter(V[t["id"]]).values())>=2]; F={t["id"]:t["f"] for t in T}
def mat(L): 
    r=[a for a,i in enumerate(L) for _ in F[i]]; c=[f for i in L for f in F[i]]; return csr_matrix((np.ones(len(c),dtype=np.float32),(r,c)),shape=(len(L),N))
X=mat(ids); y=[collections.Counter(V[i]).most_common(1)[0][0] for i in ids]; G=sorted(set(y)); K={g:k for k,g in enumerate(G)}; Y=np.array([K[z] for z in y])
# gruppi: parole della domanda in comune almeno al 60%
import re,unicodedata
pul=lambda t:set(re.sub(r"[^a-z0-9 ]"," ",unicodedata.normalize("NFD",t.lower()).encode("ascii","ignore").decode()).split())
W=[pul(R[i]["q"]) for i in ids]; voc={w:k for k,w in enumerate(sorted(set().union(*W)))}
Q=csr_matrix((np.ones(sum(map(len,W))),([a for a,w in enumerate(W) for _ in w],[voc[x] for w in W for x in w])),shape=(len(W),len(voc)))
I=(Q@Q.T).tocoo(); n=np.array([len(w) for w in W]); jac=I.data/(n[I.row]+n[I.col]-I.data); m=jac>=.6
ng,gr=connected_components(csr_matrix((np.ones(m.sum()),(I.row[m],I.col[m])),shape=(len(W),len(W))),directed=False); print("domande",len(ids),"gruppi",ng,"tipi",len(G))
# pesi: ogni domanda conta per i voti ricevuti (3 su 3 piu' di 2 su 3)
def prepara(ix):
    r=[];l=[];w=[]
    for a in ix:
        for g,c in collections.Counter(V[ids[a]]).items():
            if g in K: r.append(a);l.append(K[g]);w.append(c/3)
    return X[r],np.array(l),np.array(w)
def fit(ix,C): 
    a,b,c=prepara(ix); return LogisticRegression(C=C,max_iter=600,solver="lbfgs").fit(a,b,sample_weight=c)
best=None
for C in (.05,.1,.2,.4,.8):
    P=np.zeros((len(ids),len(G)))
    for tr,te in GroupKFold(5).split(X,Y,gr):
        M=fit(tr,C); P[np.ix_(te,M.classes_)]=M.predict_proba(X[te])
    acc=(P.argmax(1)==Y).mean(); ll=-np.log(np.maximum(P[np.arange(len(Y)),Y],1e-9)).mean(); print("C",C,"giuste %.3f"%acc,"logloss %.3f"%ll)
    if best is None or ll<best[1]: best=(C,ll,P,acc)
C,ll,P,acc=best; p=P.argmax(1); q=P.max(1)
# quanto e' d'accordo Haiku con se stesso: un passaggio contro la maggioranza degli altri
s=[V[i] for i in ids if len(V[i])==3]; print("Haiku, un passaggio contro un altro: %.3f"%np.mean([a[0]==a[1] for a in s]+[a[1]==a[2] for a in s]))
for so in (.4,.5,.6,.7,.8,.9): k=q>=so; print("soglia",so,"decide %.2f"%k.mean(),"giuste %.3f"%(p[k]==Y[k]).mean())
# soglie per tipo: la piu' bassa con almeno il 90% di giuste
SO={}
for g,k in K.items():
    a=p==k; o=None
    for so in np.arange(.35,.96,.05):
        z=a&(q>=so)
        if z.sum()>=8 and (Y[z]==k).mean()>=.9: o=round(float(so),2); break
    SO[g]=max(o or .95,.7); z=a&(q>=SO[g]); print("%-13s scelto %4d  soglia %.2f  decide %4d  giuste %.2f"%(g,a.sum(),SO[g],z.sum(),(Y[z]==k).mean() if z.sum() else 0))
z=np.array([q[a]>=SO[G[p[a]]] and G[p[a]]!="barre" for a in range(len(p))]); print("IN TUTTO decide da sola %.2f, giuste %.3f"%(z.mean(),(p[z]==Y[z]).mean()))
e=collections.Counter((G[Y[a]],G[p[a]]) for a in np.where(z&(p!=Y))[0]); print("scambi:",e.most_common(12))
M=fit(np.arange(len(ids)),C); B=M.coef_.T.copy(); B[:, :]-=B.mean(1,keepdims=True); hb=5381
for ch in "_": hb=((hb*33)^ord(ch))&0xffffffff
B[hb%N]+=M.intercept_-M.intercept_.mean(); sc=np.abs(B).max()/127; I8=np.clip(np.round(B/sc),-127,127).astype(np.int8)
ris=(X@(I8*sc)); print("dopo l'arrotondamento, stesse scelte: %.4f"%((ris.argmax(1)==M.predict(X)).mean()))
o={"g":G,"s":float("%.6g"%sc),"w":base64.b64encode(I8.tobytes()).decode(),"soglia":.95,"soglie":SO}
open("7d5b_pesi.js","w").write("""/* 7d5b_pesi.js - v9.794 AGENTE EDGEVALOR: i pesi della rete che sceglie il grafico (7d5_scelta.js). FILE GENERATO da scuola_grafici/allena.py: non si tocca a mano.
   %d domande scritte da noi, tre passaggi di Haiku, vale la maggioranza. Su domande mai viste: decide da sola nel %d%% dei casi e indovina %d volte su 100.
   g = tipi di grafico, w = pesi (interi a 8 bit, una riga per tratto), s = scala, soglie = sicurezza minima per tipo (sotto, decide il modello esterno) */
(function(radice){const A=radice.EB_AGENTE=radice.EB_AGENTE||{};A.PESI_SCELTA=%s;})(typeof globalThis!="undefined"?globalThis:window);
"""%(len(ids),round(100*z.mean()),round(100*(p[z]==Y[z]).mean()),json.dumps(o,separators=(",",":"))))
import os,gzip; print("file",os.path.getsize("7d5b_pesi.js"),"compresso",len(gzip.compress(open("7d5b_pesi.js","rb").read())))
