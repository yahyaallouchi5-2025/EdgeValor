# quanto valgono l'anno dopo le finestre che superano la soglia calibrata con le permutazioni (permutazioni.py)
import json,numpy as np
import os
S=os.environ.get('ESITI_DIR','./')   # esiti.json (studio.py) ed esiti_cedole.json (cedole.py)
A=json.load(open(S+'esiti.json'));C=json.load(open(S+'esiti_cedole.json'))
cs={r['s'] for r in C};R=[r for r in A if r['s'] not in cs]+C
import re
def gr(s):
    if re.match(r'X(AU|AG)',s):return 'materie'
    if '.FOREX' in s or s.startswith('UUP'):return 'cambi'
    if s in('SHY.US','IEF.US','TLT.US','LQD.US','HYG.US'):return 'obbl'
    if re.match(r'XL[A-Z]+\.US',s):return 'settori'
    if s[:-3] in 'GLD SLV CPER USO BNO UGA UNG CORN WEAT SOYB DBA CANE'.split():return 'materie'
    return 'borse'
TH={10:5.17,15:4.18,20:3.84}
def riga(nome,X):
    X=[r for r in X if r['fut'] is not None and r['caso']]
    if len(X)<30:print(nome,len(X),'pochi');return
    f=np.array([(r['fut']>0)==(r['v']>0) for r in X]);c=np.array([r['caso'][1] if r['v']>0 else 1-r['caso'][1] for r in X])
    g=np.array([r['v']*(r['fut']-r['caso'][0]) for r in X]);pr=np.mean([r['q'] for r in X])
    # errore per mercato-anno (finestre vicine non indipendenti)
    k={}
    for r,a,b in zip(X,f,c):k.setdefault((r['s'],r['T'][:4]),[]).append(a-b)
    z=np.array([np.mean(v) for v in k.values()]);se=z.std()/np.sqrt(len(z))
    yr={}
    for r,a,b in zip(X,f,c):yr.setdefault(r['T'][:4],[]).append(a-b)
    y=np.array([np.mean(v) for v in yr.values()])
    print(f"{nome:28s} n {len(X):5d} promesso {100*pr:4.0f} ottenuto {100*f.mean():4.1f} caso {100*c.mean():4.1f} diff {100*(f-c).mean():+5.1f} (t per mercato-anno {z.mean()/se:+.1f}, t per anno {y.mean()/(y.std()/np.sqrt(len(y))):+.1f}) extra {np.mean(g):+.2f}%  quota etichettata")
ok=[r for r in R if r['ok']];nu=[r for r in ok if abs(r['t'])>=TH[r['N']]]
print('etichette oggi %.0f%%'%(100*len(ok)/len(R)),'con soglia %.1f%%'%(100*len(nu)/len(R)),len(R))
for nome,X in(('OGGI',ok),('SOGLIA PERMUTAZIONI',nu)):
    riga(nome,X)
    for g in('cambi','borse','settori','obbl','materie'):
        riga('  '+g,[r for r in X if gr(r['s'])==g])
    for a,b in(('2010','2018'),('2019','2026')):riga(f'  {a}-{b}',[r for r in X if a<=r['T'][:4]<=b])
