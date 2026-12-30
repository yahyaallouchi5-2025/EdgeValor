import sys; sys.path.insert(0,'/home/claude/ai/notizie')
from studio import *
F=json.load(gzip.open('/home/claude/ai/notizie/fatti/fatti_sec.json.gz'))
ev=collections.defaultdict(list); solo=collections.defaultdict(list)
for t,L0 in F['fatti'].items():
    j=iT.get(t)
    if j is None: continue
    res={x[0] for x in L0 if '2.02' in x[3]}                    # giorni dei conti: si tengono a parte
    for d,o,m,v in L0:
        i=seduta(d,o)
        if i is None: continue
        if m=='8-K':
            K=[k for k in v.split(',') if k and k!='9.01']
            for k in K:
                ev[k].append((i,j))
                if k=='2.02' or d not in res: solo[k].append((i,j))
        else: ev[m].append((i,j)); 
N1={'2.02':'conti trimestrali','8.01':'altro fatto importante','7.01':'comunicazione al mercato','5.02':'dirigenti e consiglieri','1.01':'accordo importante','5.07':'voto dei soci','2.03':'nuovo debito','5.03':'statuto','1.02':'accordo chiuso','2.01':'acquisto o vendita conclusi','3.02':'azioni emesse senza offerta','3.03':'diritti dei soci','2.05':'ristrutturazione, tagli','2.06':'svalutazione','3.01':'avviso della borsa','4.01':'cambio revisore','4.02':'bilanci non affidabili','2.04':'debito accelerato','5.01':'cambio di controllo','1.05':'attacco informatico','1.03':'fallimento'}
print('FATTI 8-K (senza i giorni dei conti)  rea = reazione media, |.| = ampiezza mediana, poi eccesso a 1/5/20/60/120 sedute: 2010-17 (t) 2018-25 (t)')
for k in sorted(solo,key=lambda k:-len(solo[k])):
    if len(solo[k])>=30: tab(solo[k],k+' '+N1.get(k,''))
print('ALTRI MODULI')
for k in sorted(ev,key=lambda k:-len(ev[k])):
    if '.' not in k and len(ev[k])>=30: tab(ev[k],k)
import random
random.seed(1); base=[(random.randrange(60,N-130),random.randrange(len(T))) for _ in range(20000)]; base=[(i,j) for i,j in base if np.isfinite(C[i,j]) and np.isfinite(C[i-1,j])]; tab(base,'un giorno qualsiasi')
