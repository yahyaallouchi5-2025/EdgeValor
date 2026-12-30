import sys; sys.path.insert(0,'/home/claude/ai/notizie')
from studio import *
from datetime import date
F=json.load(gzip.open('/home/claude/ai/notizie/fatti/fatti_sec.json.gz'))
# acquisti: una riga per persona e giorno di deposito
A0=collections.defaultdict(lambda:[0,0,None,'',None])
for t,d,dt,k,r,px,sh,dopo,di in F['acq']:
    if t not in iT: continue
    a=A0[(t,d,k)]; a[0]+=px*sh; a[1]+=sh; a[2]=dopo if dopo is not None else a[2]; a[3]=r; a[4]=dt
E=[]
for (t,d,k),(v,sh,dopo,r,dt) in A0.items():
    if v<10000: continue
    i=seduta(d,'21:00')                              # si entra dal giorno dopo il deposito
    if i is None or i<252: continue
    prima=max(0,(dopo or 0)-sh) if dopo is not None else None; rel=sh/prima if prima and prima>0 else (9 if prima==0 else None)
    E.append(dict(t=t,d=d,k=k,v=v,r=r,i=i,j=iT[t],rel=rel,dt=dt))
E.sort(key=lambda e:(e['t'],e['d'])); print('acquisti per persona e giorno',len(E))
mx=np.full(C.shape,np.nan)
def dd(i,j): 
    w=C[max(0,i-252):i+1,j]; m=np.nanmax(w) if np.isfinite(w).any() else np.nan; return (C[i,j]/m-1)*100
per=collections.defaultdict(list)
for e in E: per[e['t']].append(e)
def giorni(a,b): return (date.fromisoformat(b)-date.fromisoformat(a)).days
for t,L0 in per.items():
    for n,e in enumerate(L0):
        w=[x for x in L0[:n+1] if giorni(x['d'],e['d'])<=30 and 'T' not in x['r']]
        e['chi']=len({x['k'] for x in w}); e['tot']=sum(x['v'] for x in w); e['capo']=any(c in x['r'] for x in w for c in 'CF')
        m=int(e['d'][5:7]); p=[x for x in L0[:n] if x['k']==e['k']]; e['abit']=len({x['d'][:4] for x in p if int(x['d'][5:7])==m and int(e['d'][:4])-int(x['d'][:4]) in (1,2,3)})>=2; e['dd']=dd(e['i'],e['j'])
dir_=[e for e in E if 'T' not in e['r'] and e['r']]
def g(nome,f,X=dir_):
    s=set(); out=[]
    for e in X:                                       # uno per titolo e mese
        if f(e) and (e['t'],e['d'][:7]) not in s: s.add((e['t'],e['d'][:7])); out.append((e['i'],e['j']))
    return tab(out,nome)
print('ACQUISTI DEI DIRIGENTI E CONSIGLIERI'); g('tutti >=10 mila $',lambda e:True)
for v in (1e5,5e5,1e6,5e6): g(f'>= {int(v/1000)} mila $',lambda e:e['v']>=v)
g('CEO',lambda e:'C' in e['r']); g('CFO',lambda e:'F' in e['r']); g('CEO o CFO >= 250 mila',lambda e:('C' in e['r'] or 'F' in e['r']) and e['v']>=2.5e5); g('solo consiglieri',lambda e:e['r']=='D')
for n in (2,3,4,5): g(f'{n}+ persone in 30 giorni',lambda e:e['chi']>=n)
g('3+ persone con CEO o CFO',lambda e:e['chi']>=3 and e['capo'])
for x in (.1,.25,.5,1): g(f'aumenta la quota di oltre {int(x*100)}%',lambda e:e['rel'] and e['rel']>=x and e['v']>=5e4)
for x in (-10,-20,-30,-40,-50): g(f'titolo a {x}% dal massimo',lambda e:e['dd']<=x)
g('titolo vicino ai massimi (>-5%)',lambda e:e['dd']>-5)
g('2+ persone e titolo a -30%',lambda e:e['chi']>=2 and e['dd']<=-30); g('3+ persone e titolo a -30%',lambda e:e['chi']>=3 and e['dd']<=-30); g('CEO/CFO e titolo a -30%',lambda e:('C' in e['r'] or 'F' in e['r']) and e['dd']<=-30)
g('abitudinari (stesso mese ogni anno)',lambda e:e['abit']); g('non abitudinari >= 100 mila',lambda e:not e['abit'] and e['v']>=1e5)
print('GRANDI AZIONISTI OLTRE IL 10%'); ten=[e for e in E if 'T' in e['r']]; g('tutti',lambda e:True,ten); g('>= 5 milioni',lambda e:e['v']>=5e6,ten); g('titolo a -30%',lambda e:e['dd']<=-30,ten)
# confronto: titoli a -30% senza acquisti
print('CONFRONTO: titolo a -30% dal massimo, qualsiasi'); import random; random.seed(2); b=[]
while len(b)<12000:
    i,j=random.randrange(260,N-130),random.randrange(len(T))
    if np.isfinite(C[i,j]) and np.isfinite(C[i-1,j]) and dd(i,j)<=-30: b.append((i,j))
tab(b,'titoli a -30% (a caso)')
