# Prova aggiuntiva Connors RSI(2): (a) azioni USA singole (long), (b) lato VENDITA a specchio su ETF e azioni.
# Regole fissate prima: come studio_connors.py. Vendita: sotto la media a 200, RSI(2) > 95, esce quando chiude sotto la media a 5.
import sys, os, csv, gzip, math
sys.path.insert(0,'/tmp/claude-0/g/studi')
import studio_connors as S
def ops(D,C,lato):
    R=S.rsi2(C);out=[];i=200;N=len(C)
    while i<N-1:
        s200=S.sma(C,200,i)
        e=(C[i]>s200 and R[i] is not None and R[i]<5) if lato>0 else (C[i]<s200 and R[i] is not None and R[i]>95)
        if not e: i+=1; continue
        j=i+1
        while j<N-1 and not ((C[j]>S.sma(C,5,j)) if lato>0 else (C[j]<S.sma(C,5,j))): j+=1
        # peggior scostamento durante l'operazione (chiusure)
        mae=min(lato*(C[k]/C[i]-1) for k in range(i+1,j+1))
        out.append((D[i],lato*(C[j]/C[i]-1)-S.COSTO,j-i,mae)); i=j+1
    return out
def prova(nome,serie,lato):
    print(f"\n=== {nome} {'COMPRA' if lato>0 else 'VENDE'}")
    tutte=[]
    for per,f in (("fino al 2015",lambda d:d<S.CAMBIO),("2016-2026",lambda d:d>=S.CAMBIO)):
        L=[];gg=0;base=[];mae=[]
        for D,C in serie:
            o=[x for x in ops(D,C,lato) if f(x[0])];L+=[x[1] for x in o];gg+=sum(x[2] for x in o);mae+=[x[3] for x in o]
            base+=[lato*(C[k]/C[k-1]-1) for k in range(201,len(C)) if f(D[k])]
        tutte+=L
        if not L: print(per,'nessuna');continue
        g=sum(x for x in L if x>0);p=-sum(x for x in L if x<0)
        v=(sum(L)/gg-sum(base)/len(base))*100
        mae.sort()
        print(f"{per:13} {len(L):6d} op. media {sum(L)/len(L)*100:5.2f}% vinte {100*sum(1 for x in L if x>0)/len(L):3.0f}% g/p {g/p:4.2f} giorni {gg/len(L):4.1f} vantaggio {v:+.3f}%/giorno  scostamento peggiore mediano {mae[len(mae)//2]*100:.1f}% (5% peggiori {mae[len(mae)//20]*100:.1f}%)")
    print('t',round(S.tstat(tutte),2))
etf=[]
for e in S.ETF:
    v=S.leggi(f'/tmp/claude-0/sto5/yahoo/{e}.csv');etf.append(([x[0] for x in v],[x[1] for x in v]))
az=[]
cart='/tmp/claude-0/gd/giornaliero'
for f in sorted(os.listdir(cart)):
    if not f.endswith('.csv.gz') or '.' in f[:-7]: continue
    D=[];C=[]
    for r in csv.DictReader(gzip.open(os.path.join(cart,f),'rt')):
        try: c=float(r['c'])
        except: continue
        if c>0: D.append(r['data']);C.append(c)
    if len(C)>300: az.append((D,C))
prova('ETF',etf,1);prova('ETF',etf,-1);prova('AZIONI USA',az,1);prova('AZIONI USA',az,-1)
