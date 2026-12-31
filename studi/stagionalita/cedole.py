# stesso studio su prezzi con cedole e dividendi stimati riaggiunti: obbligazioni (primo giorno del mese) e settori (trimestre)
import sys; sys.argv=["x"]; exec(open("/home/claude/ai/stagione/studio.py").read().split('if __name__')[0])
import warnings; warnings.simplefilter("ignore"); from multiprocessing import Pool
OB=['SHY.US','IEF.US','LQD.US','HYG.US','TLT.US']; TRI={'XLP.US':.65,'XLU.US':.8,'XLE.US':.85,'XLB.US':.5,'XLI.US':.45,'XLF.US':.45,'XLV.US':.4,'XLK.US':.25,'XLY.US':.25,'SPY.US':.45,'DIA.US':.5,'IWM.US':.3,'QQQ.US':.18}
def corretta(s):
    P=serie(s);R=[(P[i][1]/P[i-1][1]-1)*100 for i in range(1,len(P))];d=[p[0] for p in P[1:]]
    if s in OB:
        ix=[i for i in range(1,len(d)) if d[i][:7]!=d[i-1][:7]]; b=np.array([R[i] for i in ix]); m=np.mean(R)
        for k,i in enumerate(ix): R[i]+= -(b[max(0,k-18):k+19].mean()-m)       # toglie lo stacco medio del periodo (3 anni intorno)
    else:
        q=TRI[s]
        ix=[i for i in range(1,len(d)) if d[i][5:7] in('03','06','09','12') and d[i][8:]>='16' and (d[i-1][8:]<'16' or d[i-1][:7]!=d[i][:7])]
        # lo stacco cade tra il 16 e il 25: si spalma sulle 6 sedute
        for i in ix:
            for z in range(6):
                if i+z<len(R): R[i+z]+=q/6
    x=100.0;out=[(P[0][0],x)]
    for a,r in zip(d,R): x*=1+r/100; out.append((a,x))
    return out
def uno(s):
    out=[];pts=corretta(s);F,L,n=griglia(pts); a0=int(pts[0][0][:4]) if pts[0][0][5:]<="01-10" else int(pts[0][0][:4])+1
    for Y in range(max(a0+10,2010),2027):
        for M in range(1,13):
            T=date(Y,M,1)
            for N in (20,15,10):
                anni=[a for a in range(Y-N,Y) if a>=a0]
                if len(anni)<N: continue
                z=T.toordinal()-E0
                if z+30+90>=n: continue
                w=finestra(F,L,T,anni)
                if w is None: continue
                r=rend(F,L,np.array([z+w["av"]]),np.array([w["g"]]),n-1)[0]; c=rend(F,L,z+AV,np.full(31,w["g"]),n-1)
                if np.isfinite(r): out.append(dict(w,s=s,T=T.isoformat(),N=N,fut=float(r),caso=[float(np.nanmean(c)),float(np.nanmean(c>0))]))
    return out
with Pool(4) as p: X=[o for L in p.map(uno,OB+list(TRI)) for o in L]
json.dump(X,open('/home/claude/ai/stagione/esiti_cedole.json','w'))
def riga(L):
    if not L: return '-'
    h=[(o['fut']>0)==(o['v']>0) for o in L];c=[o['caso'][1] if o['v']>0 else 1-o['caso'][1] for o in L];e=[o['v']*(o['fut']-o['caso'][0]) for o in L]
    return f"n {len(L):4d} riuscite {100*np.mean(h):4.1f} caso {100*np.mean(c):4.1f} diff {100*(np.mean(h)-np.mean(c)):+5.1f} extra {np.mean(e):+.2f}"
for g,S in(('obbligazioni',OB),('settori',[s for s in TRI if s.startswith('XL')]),('indici ETF',['SPY.US','DIA.US','IWM.US','QQQ.US'])):
    for t,f in(('2010-18',lambda y:y<=2018),('2019-26',lambda y:y>2018)): print(g,t,riga([o for o in X if o['s'] in S and o['ok'] and f(int(o['T'][:4]))]))
for s in OB+[x for x in TRI if x.startswith('XL')]: print(s,'|',riga([o for o in X if o['s']==s and o['ok'] and int(o['T'][:4])<=2018]),'|',riga([o for o in X if o['s']==s and o['ok'] and int(o['T'][:4])>2018]))
