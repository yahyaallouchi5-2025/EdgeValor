# -*- coding: utf-8 -*-
# Uso: D1X=/percorso/d1x/ python studi/stagionalita/studio.py   (circa 15 minuti)   poi  python studi/stagionalita/leggi.py esiti.json
# Studio fuori campione delle finestre stagionali "affidabili": regole identiche a cot_radar/stagionale_curva.py, calcolo vettoriale.
# Per ogni mercato e ogni inizio mese T: si usano SOLO i dati fino a T, si sceglie la finestra come fa il terminale, poi si guarda cosa e' successo davvero.
import json,os,sys,math
import numpy as np
from datetime import date,timedelta
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),"..",".."))
import logging; logging.disable(logging.CRITICAL)
D=os.environ.get("D1X","d1x/")          # cartella con le storie giornaliere del ramo "orari" (pubblico/d1x/*.json)
DUR=np.arange(10,91,5); AV=np.arange(0,31); E0=date(1999,1,1).toordinal()
def serie(sym):
    j=json.load(open(D+sym+".json")); d=j.get("d") if isinstance(j,dict) else j
    p={r[0]:float(r[4]) for r in d if r and r[4] and r[4]>0}; return sorted(p.items())
def griglia(pts):
    n=date.fromisoformat(pts[-1][0]).toordinal()-E0+1; F=np.full(n+200,np.nan); L=np.full(n+200,-99999)
    k=[date.fromisoformat(d).toordinal()-E0 for d,_ in pts]; v=[x for _,x in pts]
    j=0; last=np.nan; ld=-99999
    for i in range(n):
        while j<len(k) and k[j]==i: last=v[j]; ld=i; j+=1
        F[i]=last; L[i]=ld
    return F,L,n
def giorno(a,m,g):
    try: return date(a,m,g).toordinal()-E0
    except ValueError: return date(a,m,28).toordinal()-E0
def rend(F,L,e,g,fine):
    """rendimento % di finestre con entrata e (array) e durata g (array), dati fino a 'fine' compreso; nan se bucate"""
    i=e-1; u=e+g; ok=(i>=0)&(u<len(F)); i2=np.where(ok,i,0); u2=np.where(ok,np.minimum(u,fine),0)
    r=(F[u2]/F[i2]-1)*100
    buco=(e-L[i2]>7)|(u-L[u2]>7)|(L[u2]<=L[i2])|~ok|~np.isfinite(r)
    return np.where(buco,np.nan,r)
def finestra(F,L,T,anni):
    """la scelta del terminale: dizionario della finestra migliore con entrata in T..T+30, usando i soli dati < T (chiusura del giorno prima)"""
    fine=T.toordinal()-E0
    tip=[]
    for g in DUR:
        v=[]
        for a in anni:
            e=np.arange(date(a,1,1).toordinal()-E0,date(a,12,31).toordinal()-E0+1,5); v.append(rend(F,L,e,g,fine))
        v=np.concatenate(v); v=v[np.isfinite(v)]; tip.append(v.mean() if len(v) else 0.0)
    tip=np.array(tip)
    def tab(sp):
        R=np.full((len(anni),len(AV),len(DUR)),np.nan)
        for x,av in enumerate(AV):
            q=T+timedelta(days=int(av)); m,gg=(q.month,q.day) if (q.month,q.day)!=(2,29) else (2,28)
            if sp:
                z=date(2023,m,gg)+timedelta(days=sp); m,gg=z.month,z.day
            e=np.array([giorno(a,m,gg) for a in anni])
            for y,g in enumerate(DUR): R[:,x,y]=rend(F,L,e,g,fine)
        return R
    def st(R):
        n=np.isfinite(R).sum(0); m=np.nanmean(R,0); sd=np.nanstd(R,0); su=(R>0).sum(0); t=np.where(sd>0,(m-tip)/(sd/np.sqrt(np.maximum(n,1))),0); return n,m,sd,su,t
    import warnings; warnings.simplefilter("ignore")
    R=tab(0); n,m,sd,su,t=st(R); v=np.where(m-tip>0,1,-1); q=np.where(v>0,su,n-su)/np.maximum(n,1)
    ok=(n>=10)&(q>=.7)&((m>0)==(v>0))&(np.abs(t)>=2)
    for sp in (-3,3):
        n2,m2,_,_,_=st(tab(sp)); ok&=(n2>=2)&(np.where(m2-tip>0,1,-1)==v)
    # stabile nel tempo: prima e seconda meta' degli anni validi (le finestre hanno quasi sempre tutti gli anni)
    h=len(anni)//2; ma=np.nanmean(R[:h],0); mb=np.nanmean(R[h:],0); ok&=(np.where(ma-tip>0,1,-1)==v)&(np.where(mb-tip>0,1,-1)==v)
    ten=(m>0)==(v>0); K=np.where(n>=10,ok*1e6+ten*1e3+np.abs(t),-1); x,y=np.unravel_index(np.argmax(K),K.shape)
    if K[x,y]<0: return None
    return {"av":int(AV[x]),"g":int(DUR[y]),"v":int(v[x,y]),"ok":bool(ok[x,y]),"t":float(t[x,y]),"q":float(q[x,y]),"n":int(n[x,y]),"m":float(m[x,y]),"tip":float(tip[y]),"quante":int(ok.sum())}
if __name__=="__main__":
    from cot_radar import stagionale_curva as S
    out=[]; syms=sorted(f[:-5] for f in os.listdir(D) if f.endswith(".json")); solo=sys.argv[1:] 
    prova=0
    for s in syms:
        if solo and s not in solo: continue
        if s.endswith(".CC") or s=="VIX.INDX": continue
        pts=serie(s); 
        if len(pts)<2520: continue
        F,L,n=griglia(pts); a0=int(pts[0][0][:4]) if pts[0][0][5:]<="01-10" else int(pts[0][0][:4])+1
        fineD=E0+n-1
        for Y in range(max(a0+10,2010),2027):
            for M in range(1,13):
                T=date(Y,M,1)
                if T.toordinal()+5>fineD: break
                for N in (20,15,10):
                    anni=[a for a in range(Y-N,Y) if a>=a0]
                    if len(anni)<N: continue
                    w=finestra(F,L,T,anni)
                    if w is None: continue
                    e=T.toordinal()-E0+w["av"]; u=e+w["g"]
                    fut=None
                    if u<n:
                        r=rend(F,L,np.array([e]),np.array([w["g"]]),n-1)[0]; fut=None if not np.isfinite(r) else float(r)
                    # base: tutte le entrate dei 30 giorni con la stessa durata, stesso mercato, stesso momento (cosa avrebbe reso una data a caso)
                    c=rend(F,L,T.toordinal()-E0+AV,np.full(31,w["g"]),n-1) if T.toordinal()-E0+30+w["g"]<n else None
                    caso=None if c is None or not np.isfinite(c).any() else [float(np.nanmean(c)),float(np.nanmean(c>0))]
                    out.append(dict(w,s=s,T=T.isoformat(),N=N,fut=fut,caso=caso))
                    # controllo contro il modulo vero su un campione
                    if prova<12 and (Y*12+M)%37==0:
                        z=S.prossima_finestra([p for p in pts if p[0]<T.isoformat()],T,N); prova+=1
                        print("controllo",s,T,N,"ok" if z and z["giorni"]==w["g"] and z["affidabile"]==w["ok"] and abs(z["t"]-w["t"])<.02 and z["entrata"]==(T+timedelta(days=w["av"])).isoformat() else ("DIVERSO",z and (z["entrata"],z["giorni"],z["affidabile"],z["t"]),w),flush=True)
        print(s,len(out),flush=True)
    json.dump(out,open(os.environ.get("ESITI","esiti.json"),"w"))
