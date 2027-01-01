import sys; sys.path.insert(0,'/home/claude/ai/notizie')
from studio import *
import pickle,collections,datetime as dt
R=np.full_like(C,np.nan); R[1:]=C[1:]/C[:-1]-1; R[np.abs(R)>2.5]=np.nan
F=json.load(gzip.open('/home/claude/ai/notizie/fatti/fatti_sec.json.gz'))['fatti']; TP=pickle.load(open('/home/claude/ai/notizie/testi/tipi.pkl','rb'))
fa=collections.defaultdict(set)
for t,d,o,s in TP:
    if t in iT:
        i=seduta(d,o)
        if i is not None: fa[(i,iT[t])]|=set(s)
for t,L in F.items():
    if t not in iT: continue
    for d,o,f,v in L:
        if f=='8-K' and '2.02' in v:
            i=seduta(d,o)
            if i is not None: fa[(i,iT[t])].add('conti')
ORD=['fusione_target','farmaco_ok','farmaco_no','studio_ok','studio_no','fallimento','conti_da_rifare','conti','fusione_saltata','fusione_compra','fusione_passi','attivista','dividendo_giu','attacco','tagli','ceo_via','ceo_nuovo','riacquisto','azioni_nuove','debito_nuovo','causa']
AR=np.abs(R); EV=[]; TUT=0; tipi=collections.Counter()
for j,t in enumerate(T):
    for i in range(130,N):
        r=R[i,j]
        if not np.isfinite(r) or abs(r)<.06: continue
        n=np.nanmean(AR[i-120:i,j]); m=MK[i] if np.isfinite(MK[i]) else 0
        if not n or abs(r)/n<3.5 or abs(r-m)<.04: continue
        TUT+=1; q=fa.get((i,j),set()); k=next((x for x in ORD if x in q),None)
        for z in q: tipi[z]+=1
        if k: EV.append((t,G[i],round(r*100,1),k))
print('giornate forti',TUT,'con causa',len(EV)); print(tipi.most_common(40)); print(collections.Counter(e[3] for e in EV))
pickle.dump(EV,open('/tmp/cause.pkl','wb'))
for t in ('TSLA','NVDA','META','NFLX','MRNA','AAPL'): print(t,[e[1:] for e in EV if e[0]==t][-6:])
import random; random.seed(3)
print(random.sample([e for e in EV if e[3]!='conti'],40))
# ---------- archivio per il terminale
L={'conti':('A','B'),'fusione_preda':'C','farmaco_ok':'D','farmaco_no':'E','studio_ok':'F','studio_no':'G','fallimento':'H','fusione_saltata':'I','fusione_compra':'J','fusione_passi':'K','attivista':'L','dividendo_giu':'M','tagli':'N','ceo_via':'O','ceo_nuovo':'P','riacquisto':'Q','azioni_nuove':'R'}
ORD2=['fusione_preda','farmaco_ok','farmaco_no','studio_ok','studio_no','fallimento','conti','fusione_saltata','fusione_compra','fusione_passi','attivista','dividendo_giu','tagli','ceo_via','ceo_nuovo','riacquisto','azioni_nuove']
def b36(n):
    s=''
    while n: n,r=divmod(n,36); s='0123456789abcdefghijklmnopqrstuvwxyz'[r]+s
    return s.rjust(3,'0')
Z=dt.date(2010,1,1); O=collections.defaultdict(list); con=collections.Counter()
for j,t in enumerate(T):
    for i in range(130,N):
        r=R[i,j]
        if not np.isfinite(r) or abs(r)<.06: continue
        n=np.nanmean(AR[i-120:i,j]); m=MK[i] if np.isfinite(MK[i]) else 0
        if not n or abs(r)/n<3.5 or abs(r-m)<.04: continue
        q=fa.get((i,j),set()); k=next((x for x in ORD2 if x in q),None)
        if not k: continue
        # nei giorni in cui crolla o rimbalza tutto il mercato la causa e' quella: si tengono solo i conti
        if k!='conti' and (abs(m)>.025 or '2020-02-20'<=G[i]<='2020-06-30'): continue
        x=L[k]; x=x[0] if isinstance(x,tuple) and r>0 else x[1] if isinstance(x,tuple) else x
        O[t].append(b36((dt.date.fromisoformat(G[i])-Z).days)+x); con[k]+=1
S=';'.join(t+':'+''.join(v) for t,v in sorted(O.items())); print(con,sum(con.values()),len(O),len(S),G[-1])
open('/tmp/cause.txt','w').write(S)
