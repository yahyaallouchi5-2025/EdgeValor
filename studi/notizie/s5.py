import sys; sys.path.insert(0,'/home/claude/ai/notizie')
import io,contextlib
with contextlib.redirect_stdout(io.StringIO()): from s4 import *
sel=lambda e:('C' in e['r'] or 'F' in e['r']) and e['v']>=2.5e5
EV=[(i,j) for i,j in L(sel,dir_) if np.isfinite(ON[i,j]) and np.isfinite(ID[i,j])]
b=np.array([ID[i,j] for i,j in EV]); y=np.array([int(G[i][:4]) for i,j in EV])
print('per anno (apertura-chiusura):',' '.join(f"{a}:{b[y==a].mean():+.2f}({np.sum(y==a)})" for a in range(2010,2026) if np.sum(y==a)>5), '| anni positivi',sum(b[y==a].mean()>0 for a in range(2010,2026) if np.sum(y==a)>5))
s=np.sort(b); print('senza i 10 migliori e i 10 peggiori',round(s[10:-10].mean(),2),'senza i 10 migliori',round(s[:-10].mean(),2))
# vicino ai conti?
F2={(t,x[0]) for t,L0 in F['fatti'].items() for x in L0 if '2.02' in x[3]}
def vicino(i,j): return any((T[j],G[k]) in F2 for k in range(max(0,i-3),i+2) if k<N)
v=np.array([vicino(i,j) for i,j in EV]); print('entro 3 giorni dai conti',v.sum(),round(b[v].mean(),2),'| lontano dai conti',(~v).sum(),round(b[~v].mean(),2),'t',round(b[~v].mean()/b[~v].std()*(~v).sum()**.5,1))
# per caduta precedente
p=np.array([P5[i,j] for i,j in EV]); 
for lo,hi in ((-99,-5),(-5,0),(0,99)): m=(p>=lo)&(p<hi); print('5 sedute prima fra',lo,hi,'n',m.sum(),'notte',round(np.mean([ON[i,j] for (i,j),q in zip(EV,m) if q]),2),'giorno',round(b[m].mean(),2))
# giorni dopo, uno alla volta
print('giorno per giorno dopo:',[round(float(np.nanmean([(R[i+q,j]-MK[i+q])*100 for i,j in EV if i+q<N])),2) for q in range(0,11)])
# rendimento grezzo (non corretto per il mercato) e costi
g=np.array([(C[i,j]/O[i,j]-1)*100 for i,j in EV]); print('grezzo apertura-chiusura',round(g.mean(),2),'su',round(100*np.mean(g>0)),'% ; netto 0,10 di costi',round(g.mean()-.1,2),'pf',round(g[g>0].sum()/-g[g<0].sum(),2),'operazioni/anno',round(len(g)/15.2,1),'peggiore',round(g.min(),1))
# prima di tutto quanti titoli
print('titoli diversi',len({j for _,j in EV}))
# VENDITE: mese con vendite di CEO/CFO molto sopra il solito
mesi=sorted({g[:7] for g in G}); fine={m:max(i for i,g in enumerate(G) if g[:7]==m) for m in mesi}
ev1=[];ev2=[]
for t,V in F['ven'].items():
    j=iT.get(t); 
    if j is None: continue
    for m in V:
        if m not in fine or m<'2012-01': continue
        a=[V.get(k,[0,0,0])[2] for k in mesi if k<m][-24:]; x=V[m][2]
        if x>=2e6 and x>=5*max(1e5,np.mean(a)): ev1.append((fine[m],j))
        if V[m][1]>=6: ev2.append((fine[m],j))
tab(ev1,'vendite di CEO/CFO oltre 5 volte il solito'); tab(ev2,'6+ dirigenti che vendono nel mese')
