# Finding Alphas (cap. 30): "comprare gli strumenti dove gli speculatori AUMENTANO le posizioni, vendere dove le riducono,
# confrontando dentro gruppi di strumenti trattati dagli stessi speculatori". Verifica settimanale IS 2000-2012 / OOS 2013-2026.
# COT legacy (storico/COT.csv): netto non-commercial in % dell'open interest; dato del martedi', noto il venerdi'.
# Prezzi settimanali (studio_cot/px). Ingresso alla chiusura della settimana DOPO quella del report (prudente).
import csv,json,os,math,statistics as st
from datetime import date,timedelta
COD={"EUR":"099741","GBP":"096742","JPY":"097741","CHF":"092741","CAD":"090741","AUD":"232741","NZD":"112741","MXN":"095741",
 "SP500":"13874A","NASDAQ":"209742","DOW":"124603","RUSSELL":"239742","NIKKEI":"240743",
 "US10Y":"043602","USBOND":"020601","WTI":"067651","NATGAS":"023651","GASOLINE":"111659",
 "GOLD":"088691","SILVER":"084691","COPPER":"085692","CORN":"002602","SOY":"005602","WHEAT":"001602","SUGAR":"080732"}
GR={"Valute":["EUR","GBP","JPY","CHF","CAD","AUD","NZD","MXN"],"Indici":["SP500","NASDAQ","DOW","RUSSELL","NIKKEI"],
 "Energia":["WTI","NATGAS","GASOLINE"],"Metalli":["GOLD","SILVER","COPPER"],"Agricoli":["CORN","SOY","WHEAT","SUGAR"],"Bond":["US10Y","USBOND"]}
inv={v:k for k,v in COD.items()};C={}
for r in csv.DictReader(open('storico/COT.csv')):
    k=inv.get(r['cftc_contract_market_code'])
    if not k:continue
    try:oi=float(r['open_interest_all']);n=float(r['noncomm_positions_long_all'])-float(r['noncomm_positions_short_all'])
    except:continue
    if oi>0:
        t=date.fromisoformat(r['report_date_as_yyyy_mm_dd'][:10]);C.setdefault(k,{})[(t-timedelta(days=t.weekday())).isoformat()]=n/oi*100
P={}
for k in COD:
    f=f'studi/dati_px/{k}.json'
    if os.path.exists(f):
        for d,h,l,c in json.load(open(f)):
            t=date.fromisoformat(d);P.setdefault(k,{})[(t-timedelta(days=t.weekday())).isoformat()]=c
W=sorted(set().union(*[set(v) for v in P.values()]))
def ana(K,H,lag=1,modo="xs"):
    out={"IS":[],"OOS":[]}
    for i in range(K,len(W)-H-lag):
        w=W[i];per="IS" if w<"2013" else "OOS";tot=[];
        for g,ks in GR.items():
            v=[]
            for k in ks:
                c,p=C.get(k,{}),P.get(k,{})
                a,b,e0,e1=w,W[i-K],W[i+lag],W[i+lag+H]
                if a in c and b in c and e0 in p and e1 in p and p[e0]>0:v.append((c[a]-c[b],math.log(p[e1]/p[e0])))
            if len(v)<2:continue
            if modo=="xs":
                m=st.mean(x[0] for x in v);pos=[(1 if x[0]>m else -1 if x[0]<m else 0) for x in v]
            else:pos=[(1 if x[0]>0 else -1 if x[0]<0 else 0) for x in v]
            tot.append(sum(p_*x[1] for p_,x in zip(pos,v))/len(v))
        if tot:out[per].append(st.mean(tot))
    return out
def riga(o,H):
    s=[]
    for per in("IS","OOS"):
        r=o[per][::H]     # periodi non sovrapposti
        m=st.mean(r);sd=st.pstdev(r);t=m/sd*math.sqrt(len(r)) if sd else 0;sh=m/sd*math.sqrt(52/H) if sd else 0
        s.append(f"{per}: {m*100:+.3f}% a periodo, Sharpe {sh:+.2f}, t {t:+.1f}, n {len(r)}")
    return " | ".join(s)
for modo in("xs","ts"):
    print(f"\n=== {'dentro il gruppo (relativo)' if modo=='xs' else 'assoluto (segno della variazione)'}")
    for K in(1,4,13):
        for H in(1,4,13):print(f"variazione {K:2} sett, tenuta {H:2} sett -> "+riga(ana(K,H,1,modo),H))
