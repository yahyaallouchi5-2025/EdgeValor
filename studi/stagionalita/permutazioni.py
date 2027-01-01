# soglia del test t per la finestra MIGLIORE tra 527: si ruota a caso il calendario di ogni anno (stessa volatilita', stessi giorni, nessuna stagionalita' vera)
import json,sys,os,math
import numpy as np
from datetime import date
D=os.environ.get('D1X','d1x/')   # storie giornaliere del ramo orari
DUR=np.arange(10,91,5)
def mat(sym,n):
    j=json.load(open(D+sym+".json"));d=j.get("d") if isinstance(j,dict) else j
    p=dict((r[0],float(r[4])) for r in d if r and r[4] and r[4]>0);k=sorted(p)
    M={}
    for a,b in zip(k,k[1:]):
        y=int(b[:4]);g=min(364,(date.fromisoformat(b)-date(y,1,1)).days);M.setdefault(y,np.zeros(365))[g]+=math.log(p[b]/p[a])
    ys=[y for y in sorted(M) if y<2026 and k[0]<=f"{y}-01-10"][-n:]
    return np.array([M[y] for y in ys]) if len(ys)==n else None
def nulla(X,P,rng):
    n=len(X);X2=np.hstack([X,X,X]);C=np.concatenate([np.zeros((n,1)),np.cumsum(X2,1)],1)
    tip=np.array([np.mean(np.exp(C[:,g+1:365+g+1]-C[:,:365])-1)*100 for g in DUR])   # periodo qualsiasi
    off=rng.integers(0,365,(P,n));E=np.arange(-3,34)
    i=off[:,:,None]+E[None,None,:]+3;i=i  # P,n,37
    yy=np.arange(n)[None,:,None]
    best=np.zeros(P)
    R=np.stack([(np.exp(C[yy,i+g+1]-C[yy,i])-1)*100 for g in DUR],-1)   # P,n,37,17
    m=R.mean(1);sd=R.std(1);su=(R>0).sum(1);t=(m-tip)/(sd/math.sqrt(n));v=np.where(m>tip,1,-1)
    h=n//2;ma=R[:,:h].mean(1);mb=R[:,h:].mean(1)
    q=np.where(v>0,su,n-su)/n
    ok=(q>=.7)&((m>0)==(v>0))&(np.abs(t)>=2)&(np.where(ma>tip,1,-1)==v)&(np.where(mb>tip,1,-1)==v)
    c=slice(3,34);ok2=ok[:,c]&(v[:,0:31]==v[:,c])&(v[:,6:37]==v[:,c])
    return np.where(ok2,np.abs(t[:,c]),0).reshape(P,-1).max(1)
if __name__=="__main__":
    rng=np.random.default_rng(7);S=sorted(f[:-5] for f in os.listdir(D) if not f.startswith("VIX") and not f.endswith(".CC.json"));R={}
    for n in (10,15,20,25,30):
        A=[]
        for s in S:
            X=mat(s,n)
            if X is None: continue
            b=np.concatenate([nulla(X,100,rng) for _ in range(4)]);A.append((s,(b>0).mean(),np.quantile(b,.95),b))
        if not A: continue
        tut=np.concatenate([a[3] for a in A]);so=np.quantile(tut,.95)
        fp=[(a[3]>=so).mean() for a in A]
        print(n,"mercati",len(A),"| falsi positivi con la regola di oggi %.0f%%"%(100*np.mean([a[1] for a in A])),"| soglia 95%% insieme %.2f"%so,"per mercato min %.2f med %.2f max %.2f"%(min(a[2] for a in A),np.median([a[2] for a in A]),max(a[2] for a in A)),"| falsi positivi per mercato con la soglia: max %.1f%%"%(100*max(fp)),flush=True)
