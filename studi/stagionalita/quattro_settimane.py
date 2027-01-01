# fuori campione della regola "robusto" a 4 settimane (stagionalita.finestra): ogni primo e quindici del mese 2005-2026, solo anni prima
import sys,json,os,math,numpy as np,logging
logging.disable(50);sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..'))
from datetime import date
from multiprocessing import Pool
from cot_radar import stagionalita as S
D=os.environ.get('D1X','d1x/')   # storie giornaliere del ramo orari
def f(sym):
    j=json.load(open(D+sym+'.json'));d=j['d'] if isinstance(j,dict) else j
    s=S.Serie(sorted((r[0],float(r[4])) for r in d if r and r[4] and r[4]>0));out=[];y0=int(s.d[0][:4])
    for y in range(y0+11,2027):
        for m in range(1,13):
            for g in (1,15):
                T=date(y,m,g);st=S.finestra(s,T,prima_di=y,dettagli=False);r=S._rend(s,T.isoformat()) if T.isoformat()<s.d[-1] else None
                if st and r is not None:out.append((sym,y,m,1 if st['score']>0 else -1 if st['score']<0 else 0,r,S._deriva(s,y)))
    return out
if __name__=='__main__':
    sy=sorted(x[:-5] for x in os.listdir(D) if not x.startswith('VIX') and not x.endswith('.CC.json'))
    with Pool(2) as p:R=sum(p.map(f,sy,chunksize=4),[])
    json.dump(R,open('esiti_4sett.json','w'))
    A=np.array([(r[3],r[4],r[1]) for r in R]);rob=A[A[:,0]!=0]
    # base: quanto spesso quel mercato sale/scende comunque in 4 settimane (stesso mercato)
    up={}
    for r in R:up.setdefault(r[0],[]).append(r[4]>0)
    up={k:np.mean(v) for k,v in up.items()}
    h=np.array([(r[4]>0)==(r[3]>0) for r in R if r[3]]);b=np.array([up[r[0]] if r[3]>0 else 1-up[r[0]] for r in R if r[3]])
    k={}
    for r,a,c in zip([r for r in R if r[3]],h,b):k.setdefault((r[1]),[]).append(a-c)
    z=np.array([np.mean(v) for v in k.values()]);ex=np.array([r[3]*(r[4]-r[5]) for r in R if r[3]])
    print('casi',len(R),'robusto',len(h),'riuscite %.1f base %.1f'%(100*h.mean(),100*b.mean()),'t per anno %.2f'%(z.mean()/(z.std()/np.sqrt(len(z)))),'extra medio 4 settimane %.3f%%'%(100*ex.mean()))
    for a,c in((2010,2018),(2019,2026)):
        q=[(x,y) for r,x,y in zip([r for r in R if r[3]],h,b) if a<=r[1]<=c];print(a,c,len(q),'%.1f contro %.1f'%(100*np.mean([x for x,_ in q]),100*np.mean([y for _,y in q])))
