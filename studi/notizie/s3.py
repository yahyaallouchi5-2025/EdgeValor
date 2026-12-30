import sys; sys.path.insert(0,'/home/claude/ai/notizie')
import io,contextlib
with contextlib.redirect_stdout(io.StringIO()): from s2 import *
def notte(ev,nome):
    a=[];b=[];pr=[]
    for i,j in sorted(set(ev)):
        if i<6 or not (np.isfinite(O[i,j]) and np.isfinite(C[i-1,j]) and np.isfinite(C[i,j])): continue
        mo=np.nanmean(O[i]/C[i-1]-1); mc=np.nanmean(C[i]/O[i]-1); a.append((O[i,j]/C[i-1,j]-1-mo)*100); b.append((C[i,j]/O[i,j]-1-mc)*100); pr.append((np.exp(LC[i-1,j]-LC[i-6,j])-np.exp(LM[i-1]-LM[i-6]))*100)
    a,b,pr=map(np.array,(a,b,pr)); print(f"{nome:46s} n {len(a):5d} | notte {a.mean():+.2f} (t {a.mean()/a.std()*len(a)**.5:+.1f}, su {np.mean(a>0)*100:.0f}%) | dall'apertura alla chiusura {b.mean():+.2f} (t {b.mean()/b.std()*len(b)**.5:+.1f}, su {np.mean(b>0)*100:.0f}%) | 5 sedute prima {pr.mean():+.2f}")
def L(f,X): 
    s=set(); out=[]
    for e in X:
        if f(e) and (e['t'],e['d'][:7]) not in s: s.add((e['t'],e['d'][:7])); out.append((e['i'],e['j']))
    return out
print('QUANDO SI MUOVE dopo il deposito')
notte(L(lambda e:True,dir_),'dirigenti, tutti'); notte(L(lambda e:('C' in e['r'] or 'F' in e['r']) and e['v']>=2.5e5,dir_),'CEO o CFO >= 250 mila $'); notte(L(lambda e:e['v']>=1e6,dir_),'>= 1 milione'); notte(L(lambda e:e['chi']>=3,dir_),'3+ persone'); notte(L(lambda e:True,ten),'grandi azionisti >10%')
# a caso ma con lo stesso andamento dei 5 giorni prima
print('GRANDI AZIONISTI: quali titoli'); c=collections.Counter(e['t'] for e in ten); print(len(c),c.most_common(25))
G10=L(lambda e:True,ten); by=collections.defaultdict(list)
for i,j in G10:
    z=ecc(i,j,60)
    if np.isfinite(z): by[T[j]].append((z,G[i]))
m=sorted(((np.mean([z for z,_ in v]),len(v),t) for t,v in by.items()),reverse=True); print('migliori',[(t,n,round(a,1)) for a,n,t in m[:12]]); print('peggiori',[(t,n,round(a,1)) for a,n,t in m[-12:]]); a=np.array([x[0] for x in m]); print('media per titolo',round(a.mean(),2),'mediana',round(np.median(a),2),'t',round(a.mean()/a.std()*len(a)**.5,2),'titoli in positivo',round(100*np.mean(a>0)),'% di',len(a))
for h in (20,60,120):
    v=np.array([ecc(i,j,h) for i,j in G10]); v=v[np.isfinite(v)]; print(h,'media',round(v.mean(),2),'mediana',round(np.median(v),2),'su',round(100*np.mean(v>0)),'%','senza i 10 migliori',round(np.sort(v)[:-10].mean(),2))
# primo acquisto dopo 6 mesi di silenzio
pr=[]; ul={}
for e in sorted(ten,key=lambda e:e['d']):
    if e['t'] not in ul or giorni(ul[e['t']],e['d'])>180: pr.append(e)
    ul[e['t']]=e['d']
tab([(e['i'],e['j']) for e in pr],'grandi azionisti, primo acquisto dopo 6 mesi')
pr2=[]; ul={}
for e in sorted(dir_,key=lambda e:e['d']):
    if e['t'] not in ul or giorni(ul[e['t']],e['d'])>365: pr2.append(e)
    ul[e['t']]=e['d']
tab([(e['i'],e['j']) for e in pr2],'dirigenti, primo acquisto dopo un anno'); tab([(e['i'],e['j']) for e in pr2 if e['v']>=1e5],'  idem >= 100 mila $')
