# -*- coding: utf-8 -*-
# Finestra FISSA (le prossime 4 settimane, senza scegliere la migliore): quanto vale fuori campione il giudizio "affidabile"?
import os,sys; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),"studio.py")).read().split('if __name__')[0])
import warnings; warnings.simplefilter("ignore")
out=[]
for s in sorted(f[:-5] for f in os.listdir(D) if f.endswith(".json")):
    if s.endswith(".CC") or s=="VIX.INDX": continue
    pts=serie(s)
    if len(pts)<2520: continue
    F,L,n=griglia(pts); a0=int(pts[0][0][:4]) if pts[0][0][5:]<="01-10" else int(pts[0][0][:4])+1
    for Y in range(max(a0+10,2010),2027):
        for M in range(1,13):
            T=date(Y,M,1); fine=T.toordinal()-E0
            if fine+35>n: break
            for N in (25,20,15,10):
                anni=[a for a in range(Y-N,Y) if a>=a0]
                if len(anni)<N: continue
                g=28; v=[]
                for a in anni: v.append(rend(F,L,np.arange(date(a,1,1).toordinal()-E0,date(a,12,31).toordinal()-E0+1,5),g,fine))
                v=np.concatenate(v); tip=np.nanmean(v)
                def R(sp):
                    q=date(2023,M,1)+timedelta(days=1+sp); e=np.array([giorno(a,q.month,q.day) for a in anni]); return rend(F,L,e,g,fine)
                r=R(0); r=r[np.isfinite(r)]; k=len(r)
                if k<10: continue
                m,sd=r.mean(),r.std(); vv=1 if m-tip>0 else -1; su=(r>0).sum(); q=(su if vv>0 else k-su)/k; t=(m-tip)/(sd/math.sqrt(k)) if sd>0 else 0
                ok=q>=.7 and (m>0)==(vv>0) and abs(t)>=2
                for sp in (-3,3):
                    r2=R(sp); r2=r2[np.isfinite(r2)]; ok=ok and len(r2)>1 and (1 if r2.mean()-tip>0 else -1)==vv
                h=k//2; ok=ok and (1 if r[:h].mean()-tip>0 else -1)==vv and (1 if r[h:].mean()-tip>0 else -1)==vv
                f=rend(F,L,np.array([fine+1]),np.array([g]),n-1)[0]; c=rend(F,L,fine+np.arange(0,31),np.full(31,g),n-1)
                if not np.isfinite(f): continue
                out.append(dict(s=s,T=T.isoformat(),N=N,ok=bool(ok),v=vv,q=float(q),t=float(t),m=float(m),tip=float(tip),g=g,quante=1,fut=float(f),caso=[float(np.nanmean(c)),float(np.nanmean(c>0))]))
    print(s,len(out),flush=True)
json.dump(out,open(os.environ.get("ESITI","fissa.json"),"w"))
