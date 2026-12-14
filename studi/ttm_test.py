# Technical Trading Mastery: verifica delle regole del libro su 121 mercati (chiusure giornaliere), IS < 2010, OOS >= 2010.
# A) 4 stadi con la SMA 150 (Weinstein): stadio 2 = sopra e in salita, stadio 4 = sotto e in discesa, 1/3 = il resto.
# B) Tenere il long solo con: SMA50>SMA200 / SMA5>SMA20 / stadio 2. Confronto con tenere sempre (CAGR, drawdown, rendimento per rischio).
# C) "Ibrido" volatilita'+deviazioni: chiusura fuori Bollinger (20,2) NELLA direzione del trend lungo -> rientro verso la media?
import csv,glob,os,math,statistics as st
def leggi(p):
    o=[]
    for r in csv.reader(open(p)):
        try:o.append((r[0],float(r[1])))
        except:pass
    return [x for x in o if x[1]>0]
base='storico/';U={}
for f in glob.glob(base+'*.csv'):
    k=os.path.basename(f)[:-4]
    if k in('COT','COT_COMB','TFF','CPIAUCSL','INDPRO','UNRATE','ECBDFR','DTB3','DGS10','DGS2','BAMLH0A0HYM2'):continue
    U[k]=leggi(f)
for f in glob.glob(base+'yahoo/*.csv'):U[os.path.basename(f)[:-4]]=leggi(f)
def sma(p,n):
    o=[None]*len(p);s=0
    for i,x in enumerate(p):
        s+=x
        if i>=n:s-=p[i-n]
        if i>=n-1:o[i]=s/n
    return o
def sd(p,n):
    o=[None]*len(p)
    for i in range(n-1,len(p)):
        w=p[i-n+1:i+1];m=sum(w)/n;o[i]=math.sqrt(sum((x-m)**2 for x in w)/n)
    return o
def perf(r):
    if len(r)<250:return None
    v=1;pk=1;dd=0
    for x in r:v*=math.exp(x);pk=max(pk,v);dd=min(dd,v/pk-1)
    y=len(r)/252;cg=v**(1/y)-1;s=st.pstdev(r)*math.sqrt(252);return cg,dd,(cg/s if s else 0)
R={}
def add(per,k,v):R.setdefault(per,{}).setdefault(k,[]).append(v)
for nome,D in sorted(U.items()):
    d=[x[0] for x in D];p=[x[1] for x in D];n=len(p)
    if n<700:continue
    s5,s20,s50,s150,s200=sma(p,5),sma(p,20),sma(p,50),sma(p,150),sma(p,200);dv=sd(p,20)
    r1=[0]+[math.log(p[i]/p[i-1]) for i in range(1,n)]
    for per,(a,b) in (('IS',('0','2010')),('OOS',('2010','9'))):
        ix=[i for i in range(220,n-21) if a<=d[i]<b]
        if len(ix)<500:continue
        # A) stadi: rendimento a 20 giorni dopo
        stad={1:[],2:[],4:[]}
        for i in ix:
            up=s150[i]>s150[i-20];sg=2 if p[i]>s150[i] and up else 4 if p[i]<s150[i] and not up else 1
            stad[sg].append(math.log(p[i+20]/p[i]))
        for k,v in stad.items():
            if len(v)>50:add(per,f'stadio{k}',st.mean(v)*100)
        add(per,'base20',st.mean(math.log(p[i+20]/p[i]) for i in ix)*100)
        # B) temporizzazione (posizione decisa a fine giornata i, rendimento del giorno i+1)
        for nomeS,cond in (('sempre',lambda i:True),('50>200',lambda i:s50[i]>s200[i]),('5>20',lambda i:s5[i]>s20[i]),('stadio2',lambda i:p[i]>s150[i] and s150[i]>s150[i-20])):
            rr=[];prev=None
            for i in ix:
                on=cond(i);x=r1[i+1] if on else 0
                if prev is not None and on!=prev:x-=0.0005   # costo 0,05% a ogni entrata/uscita
                prev=on;rr.append(x)
            pf=perf(rr)
            if pf:add(per,nomeS+'_cagr',pf[0]*100);add(per,nomeS+'_dd',pf[1]*100);add(per,nomeS+'_rr',pf[2])
        # C) Bollinger nel verso del trend: rendimento a 5 e 10 giorni dopo, a favore del trend
        ev=[];evc=[];bs=[]
        for i in ix:
            if dv[i] is None or s200[i] is None:continue
            tr=1 if s50[i]>s200[i] else -1
            bs.append(tr*math.log(p[i+5]/p[i]))
            if tr>0 and p[i]<s20[i]-2*dv[i]:ev.append((math.log(p[i+5]/p[i]),math.log(p[i+10]/p[i])))
            if tr<0 and p[i]>s20[i]+2*dv[i]:ev.append((-math.log(p[i+5]/p[i]),-math.log(p[i+10]/p[i])))
            if tr>0 and p[i]>s20[i]+2*dv[i]:evc.append(-math.log(p[i+5]/p[i]))   # contro trend: vendere l'eccesso in alto (uso "presa profitto")
        if len(ev)>=15:add(per,'bb5',st.mean(x[0] for x in ev)*100);add(per,'bb10',st.mean(x[1] for x in ev)*100);add(per,'bbn',len(ev))
        if bs:add(per,'trend5',st.mean(bs)*100)
        if len(evc)>=15:add(per,'bbsopra5',st.mean(evc)*100)
for per in ('IS','OOS'):
    X=R[per];m=lambda k:st.median(X[k]) if k in X else float('nan');pos=lambda k:100*sum(1 for x in X[k] if x>0)/len(X[k])
    print(f"\n===== {per}  strumenti {len(X['base20'])}")
    print(f"A) rendimento a 20 gg (mediana): base {m('base20'):+.2f}% | stadio2 {m('stadio2'):+.2f}% | stadio1/3 {m('stadio1'):+.2f}% | stadio4 {m('stadio4'):+.2f}%")
    for s in ('sempre','50>200','5>20','stadio2'):
        print(f"B) {s:8} CAGR {m(s+'_cagr'):+6.2f}%  maxDD {m(s+'_dd'):6.1f}%  rend/rischio {m(s+'_rr'):.2f}")
    print(f"C) sotto Bollinger in trend su: a favore del trend 5gg {m('bb5'):+.2f}% 10gg {m('bb10'):+.2f}% (eventi {m('bbn'):.0f}) | un giorno qualsiasi a favore del trend 5gg {m('trend5'):+.2f}% | positivi {pos('bb5'):.0f}% strumenti")
    print(f"   sopra Bollinger in trend su (presa profitto): rendimento evitato 5gg {m('bbsopra5'):+.2f}%")
