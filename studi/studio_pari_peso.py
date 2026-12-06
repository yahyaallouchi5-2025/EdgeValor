# studio_pari_peso.py - Ya, 06/12/2026 (libro Greenblatt). Dati Yahoo mensili RSP, SPY, EURUSD=X nella cartella corrente.
# USO: python studi/studio_pari_peso.py (dalla cartella con RSP.json, SPY.json, EURUSD%3DX.json)
# Studio: S&P 500 a pari peso (RSP) contro S&P 500 classico (SPY), in EURO, rendimento totale (dividendi reinvestiti).
# Regole fissate prima: il pari peso "passa" solo se batte il classico in rendimento composto E in rendimento/volatilita'
# sia nello sviluppo (2004-2014) sia nella verifica (2015 in poi).
import json, math, datetime as D
def serie(f):
    r=json.load(open(f))['chart']['result'][0]
    return {D.datetime.utcfromtimestamp(t).strftime('%Y-%m'):v for t,v in zip(r['timestamp'],r['indicators']['adjclose'][0]['adjclose']) if v}
def chiusure(f):
    r=json.load(open(f))['chart']['result'][0]
    return {D.datetime.utcfromtimestamp(t).strftime('%Y-%m'):v for t,v in zip(r['timestamp'],r['indicators']['quote'][0]['close']) if v}
rsp,spy,fx=serie('RSP.json'),serie('SPY.json'),chiusure('EURUSD%3DX.json')   # fx = dollari per 1 euro
mesi=sorted(set(rsp)&set(spy)&set(fx))[:-1]        # l'ultimo mese e' incompleto
def rend(p):  # rendimenti mensili in euro
    return {mesi[i]:(p[mesi[i]]/fx[mesi[i]])/(p[mesi[i-1]]/fx[mesi[i-1]])-1 for i in range(1,len(mesi))}
R,S=rend(rsp),rend(spy)
def stat(r):
    v=1;pk=1;dd=0
    for x in r: v*=1+x;pk=max(pk,v);dd=min(dd,v/pk-1)
    n=len(r);c=v**(12/n)-1;m=sum(r)/n;sd=(sum((x-m)**2 for x in r)/(n-1))**.5*12**.5
    return c*100,sd*100,dd*100,c/sd
def per(a,b):
    k=[m for m in R if a<=m[:4]<=b]
    return stat([R[m] for m in k]),stat([S[m] for m in k]),k[0],k[-1]
print(f"dati {mesi[1]} - {mesi[-1]}")
for nome,a,b in (('SVILUPPO','2004','2014'),('VERIFICA','2015','2026'),('TUTTO','2004','2026')):
    e,s,i,f=per(a,b)
    print(f"{nome:9} {i}..{f}  pari peso: CAGR {e[0]:5.1f}% vol {e[1]:4.1f}% maxDD {e[2]:6.1f}% R/V {e[3]:.2f} | classico: CAGR {s[0]:5.1f}% vol {s[1]:4.1f}% maxDD {s[2]:6.1f}% R/V {s[3]:.2f}")
# finestre di 5 anni (60 mesi) in cui il pari peso fa meglio
k=sorted(R);w=[(k[i],math.prod(1+R[m] for m in k[i:i+60])-math.prod(1+S[m] for m in k[i:i+60])) for i in range(len(k)-59)]
print(f"finestre di 5 anni: pari peso meglio in {sum(1 for _,d in w if d>0)} su {len(w)}")
print("anno per anno (pari peso - classico, punti %):")
for a in sorted({m[:4] for m in R}):
    ks=[m for m in R if m[:4]==a]
    print(a, round((math.prod(1+R[m] for m in ks)-math.prod(1+S[m] for m in ks))*100,1), end=" | ")
print()
e1,s1,_,_=per('2004','2014');e2,s2,_,_=per('2015','2026')
print("ESITO pari peso:", "PASSA" if e1[0]>s1[0] and e1[3]>s1[3] and e2[0]>s2[0] and e2[3]>s2[3] else "SCARTATO")
