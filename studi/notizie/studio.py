# che cosa fa il titolo dopo ogni tipo di fatto ufficiale: reazione del giorno e strada dopo, contro la media delle altre aziende
import json,gzip,sys,numpy as np,collections,re
P=np.load('/home/claude/ai/notizie/px.npz',allow_pickle=False); O,C,H,L=[P[k].astype(np.float64) for k in 'OCHL']; G=[str(g) for g in P['G']]; T=[str(t) for t in P['T']]
iG={g:i for i,g in enumerate(G)}; iT={t:j for j,t in enumerate(T)}; N=len(G)
R=np.full_like(C,np.nan); R[1:]=C[1:]/C[:-1]-1
R[np.abs(R)>1.5]=np.nan                       # salti impossibili (frazionamenti non rettificati)
MK=np.nanmean(R,axis=1); MK[0]=0              # mercato = media semplice di tutte le aziende dello stesso elenco
LC=np.nancumsum(np.nan_to_num(np.log1p(np.clip(R,-.99,None))),axis=0); LM=np.cumsum(np.log1p(np.nan_to_num(MK)))
import bisect
def seduta(d,ora):
    """la prima seduta in cui il fatto e' scambiabile, e se la notizia e' uscita a mercato chiuso"""
    i=bisect.bisect_left(G,d)
    if i>=N: return None
    if G[i]==d and ora>='20:00': i+=1         # depositato dopo la chiusura: vale dal giorno dopo (le 20 UTC coprono anche l'ora legale)
    return i if i<N else None
def ecc(i,j,h):
    """rendimento in eccesso dalla chiusura della seduta i a quella di i+h"""
    k=i+h
    if k>=N or not np.isfinite(C[i,j]) or not np.isfinite(C[k,j]): return np.nan
    return (np.exp(LC[k,j]-LC[i,j])-np.exp(LM[k]-LM[i]))*100
def rea(i,j): return (R[i,j]-MK[i])*100 if i>0 else np.nan
HZ=(1,5,20,60,120)
AB=np.abs(R-MK[:,None])*100
def tab(ev,nome,taglio='2018-01-01',mostra=True):
    """ev = [(i,j)]; medie per mese di calendario, t sui mesi"""
    ev=sorted(set(ev)); out={'nome':nome}
    for per,f in (('A',lambda g:g<taglio),('B',lambda g:g>=taglio),('T',lambda g:True)):
        E=[(i,j) for i,j in ev if f(G[i])]; r={'n':len(E)}
        if len(E)>=20:
            x=np.array([rea(i,j) for i,j in E]); ok=np.isfinite(x); r['rea']=float(np.mean(x[ok])); r['su']=float(np.mean(x[ok]>0)*100); r['ampia']=float(np.median(np.abs(x[ok])))
            for h in HZ:
                m=collections.defaultdict(list); v=[]
                for i,j in E:
                    z=ecc(i,j,h)
                    if np.isfinite(z): m[G[i][:7]].append(z); v.append(z)
                if len(m)>=12:
                    a=np.array([np.mean(q) for q in m.values()]); w=np.array([len(q)**.5 for q in m.values()]); mu=np.sum(a*w)/np.sum(w); se=np.sqrt(np.sum(w**2*(a-mu)**2))/np.sum(w); r[h]=(float(np.mean(v)),float(mu/se) if se else 0.,float(np.mean(np.array(v)>0)*100))
        out[per]=r
    if mostra:
        t=out['T']; s=f"{nome[:44]:44s} n {t['n']:6d} rea {t.get('rea',float('nan')):+5.2f} |{t.get('ampia',float('nan')):4.1f}| su {t.get('su',0):3.0f}%"
        for h in HZ:
            s+=' | '+str(h)+' '+' '.join(f"{out[p][h][0]:+5.2f}({out[p][h][1]:+4.1f})" if h in out[p] else '   -      ' for p in 'AB')
        print(s,flush=True)
    return out
if __name__=='__main__':
    print('normale: movimento anomalo mediano in un giorno',round(float(np.nanmedian(AB)),2),'% ; sedute',N,'titoli',len(T))
