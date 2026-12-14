# VIX sopra 30 (paura) -> cosa fa l'S&P 500 nei 20 / 60 giorni dopo? IS 1990-2009, OOS 2010-2026. Anche Bollinger-in-trend solo su indici azionari.
import csv,math,statistics as st
def leggi(p,h=True):
    o={}
    for r in csv.reader(open(p)):
        try:o[r[0]]=float(r[1])
        except:pass
    return o
V=leggi('studi/dati_vix/vix.csv');S=leggi('storico/yahoo/_GSPC.csv')
d=sorted(k for k in S if k in V);p=[S[k] for k in d];v=[V[k] for k in d]
for a,b in (('1990','2010'),('2010','2100')):
    ix=[i for i in range(len(d)-60) if a<=d[i]<b]
    for h in (20,60):
        base=[math.log(p[i+h]/p[i]) for i in ix];
        for soglia in (30,40):
            ev=[];last=-99
            for i in ix:
                if v[i]>soglia and i-last>=h:ev.append(math.log(p[i+h]/p[i]));last=i   # eventi non sovrapposti
            if ev:print(f"{a}-{b} VIX>{soglia} a {h}gg: {st.mean(ev)*100:+.2f}% (n {len(ev)}, positivi {100*sum(x>0 for x in ev)/len(ev):.0f}%) | base {st.mean(base)*100:+.2f}%")
