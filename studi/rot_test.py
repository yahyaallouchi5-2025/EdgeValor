# Rotazione guidata da tassi e liquidita': ipotesi fissate PRIMA del test (niente ricerca di parametri), mese per mese.
# Segnale a fine mese m, rendimento nel mese m+1. IS = 2000-2013, OOS = 2014-2026. Spread = A meno B (long A, short B).
# Ipotesi:
#  H1 denaro facile (tasso reale 3 mesi < 0)         -> small (IWM) meglio di large (SPY); cicliche meglio di difensive
#  H2 tassi in calo (T-bill 3m giu' nei 6 mesi)      -> idem H1
#  H3 credito in tensione (spread Baa-10y su 3 mesi) -> difensive meglio di cicliche; bond lunghi (TLT) e oro meglio di SPY
#  H4 curva che si irripidisce (10y-2y su 3 mesi)    -> finanziari (XLF) meglio di SPY
#  H5 dollaro forte (indice dollaro su 3 mesi)       -> emergenti (EEM) peggio di SPY
import csv,math,statistics as st
S='storico/';R='studi/dati_fred/'
def ser(p,col=1):
    o={}
    for r in csv.reader(open(p)):
        try:o[r[0][:7]]=float(r[col])     # ultimo valore del mese
        except:pass
    return o
px={t:ser(S+'yahoo/'+t+'.csv') for t in "SPY IWM XLY XLI XLF XLB XLE XLK XLP XLU XLV TLT GLD EEM".split()}
tb,cpi,baa,curve,usd=ser(S+'DTB3.csv'),ser(S+'CPIAUCSL.csv'),ser(R+'BAA10Y.csv'),ser(R+'T10Y2Y.csv'),ser(S+'DTWEXBGS.csv')
M=sorted(px['SPY'])
def ret(t,i):v=px[t];return v[M[i+1]]/v[M[i]]-1 if M[i] in v and M[i+1] in v else None
def bask(ts,i):
    r=[ret(t,i) for t in ts];r=[x for x in r if x is not None];return st.mean(r) if len(r)==len(ts) else None
CIC=["XLY","XLI","XLF","XLB"];DIF=["XLP","XLU","XLV"]
def lag(s,i,k):return s.get(M[i]),s.get(M[i-k]) if i-k>=0 else None
def segnali(i):
    m=M[i];out={}
    # inflazione: CPI con un mese di ritardo (pubblicazione)
    j=i-1
    if j>=12 and M[j] in cpi and M[j-12] in cpi and m in tb:out["H1"]=tb[m]-(cpi[M[j]]/cpi[M[j-12]]-1)*100<0
    a,b=lag(tb,i,6)
    if a is not None and b is not None:out["H2"]=a<b-0.1
    a,b=lag(baa,i,3)
    if a is not None and b is not None:out["H3"]=a>b
    a,b=lag(curve,i,3)
    if a is not None and b is not None:out["H4"]=a>b
    a,b=lag(usd,i,3)
    if a is not None and b is not None:out["H5"]=a>b
    return out
PROVE=[("H1","IWM-SPY",lambda i:(ret("IWM",i),ret("SPY",i))),("H1","Cicliche-Difensive",lambda i:(bask(CIC,i),bask(DIF,i))),
 ("H2","IWM-SPY",lambda i:(ret("IWM",i),ret("SPY",i))),("H2","Cicliche-Difensive",lambda i:(bask(CIC,i),bask(DIF,i))),
 ("H3","Difensive-Cicliche",lambda i:(bask(DIF,i),bask(CIC,i))),("H3","TLT-SPY",lambda i:(ret("TLT",i),ret("SPY",i))),("H3","GLD-SPY",lambda i:(ret("GLD",i),ret("SPY",i))),
 ("H4","XLF-SPY",lambda i:(ret("XLF",i),ret("SPY",i))),("H5","SPY-EEM",lambda i:(ret("SPY",i),ret("EEM",i)))]
print("ipotesi  spread               periodo  segnale ON        segnale OFF       differenza  t")
for h,nome,f in PROVE:
    for per,(a,b) in (("IS",("2000","2014")),("OOS",("2014","2100"))):
        on=[];off=[]
        for i in range(13,len(M)-1):
            if not(a<=M[i]<b):continue
            s=segnali(i).get(h)
            if s is None:continue
            x,y=f(i)
            if x is None or y is None:continue
            (on if s else off).append(x-y)
        if len(on)<12 or len(off)<12:print(f"{h:3} {nome:20} {per:4} pochi dati ({len(on)}/{len(off)})");continue
        d=st.mean(on)-st.mean(off);t=d/math.sqrt(st.pvariance(on)/len(on)+st.pvariance(off)/len(off))
        print(f"{h:3}    {nome:20} {per:4}  {st.mean(on)*100:+.2f}% (n{len(on):3})  {st.mean(off)*100:+.2f}% (n{len(off):3})  {d*100:+.2f}%   {t:+.1f}")
