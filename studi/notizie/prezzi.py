# matrici dei prezzi (apertura e chiusura rettificate) dei titoli USA del ramo "azioni": date x titoli
import json,glob,os,numpy as np
D='/home/claude/ai/notizie/px/lunghi/'
T=[os.path.basename(f)[:-5] for f in sorted(glob.glob(D+'*.json')) if '.' not in os.path.basename(f)[:-5]]
S={}
for t in T:
    try: j=json.load(open(D+t+'.json'))
    except Exception: continue
    d=j.get('d') or []
    if len(d)>300: S[t]=d
G=sorted({r[0] for t in ('AAPL','MSFT','KO','JNJ','PG') for r in S[t]}); ix={g:i for i,g in enumerate(G)}
T=sorted(S); O=np.full((len(G),len(T)),np.nan,np.float32); C=O.copy(); H=O.copy(); L=O.copy()
for j,t in enumerate(T):
    for g,o,h,l,c in S[t]:
        i=ix.get(g)
        if i is not None: O[i,j],H[i,j],L[i,j],C[i,j]=o,h,l,c
np.savez_compressed('/home/claude/ai/notizie/px.npz',O=O,C=C,H=H,L=L,G=np.array(G),T=np.array(T)); print(len(G),G[0],G[-1],len(T),'celle piene',round(100*np.isfinite(C).mean(),1))
