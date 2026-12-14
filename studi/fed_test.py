# Follow the Fed (Roberts 2008) - Standard Strategy, verifica IS (1928-2006, periodo del libro) e OOS (2007-2026).
# Regola del libro: rendimento T-bill 12 mesi < inflazione 12 mesi (tasso reale negativo = moneta facile) -> SMALL, altrimenti LARGE.
# Dati del mese m-3 per decidere il mese m (Dicembre -> Marzo: due mesi di attesa per le revisioni dell'inflazione).
# Large = Fama-French "Hi 20" value weight, Small = "Lo 20" (gli stessi indici del libro). T-bill = RF di Fama-French. CPI = CPIAUCNS.
import csv,math,statistics as st,sys
B='studi/dati_ff/'   # Portfolios_Formed_on_ME.csv, F-F_Research_Data_Factors.csv (Ken French) e cpi.csv (FRED CPIAUCNS)
def ff_me():
    L=open(B+'Portfolios_Formed_on_ME.csv').read().splitlines();out={}
    i=[k for k,l in enumerate(L) if 'Average Value Weight Returns -- Monthly' in l][0]+2
    while L[i].strip() and L[i][:6].strip().isdigit():
        c=[x.strip() for x in L[i].split(',')];out[c[0]]=(float(c[9])/100,float(c[5])/100);i+=1   # (Hi20, Lo20)
    return out
def ff_rf():
    out={}
    for l in open(B+'F-F_Research_Data_Factors.csv').read().splitlines():
        c=[x.strip() for x in l.split(',')]
        if len(c)==5 and len(c[0])==6 and c[0].isdigit():out[c[0]]=float(c[4])/100
    return out
def cpi():
    out={}
    for r in list(csv.reader(open(B+'cpi.csv')))[1:]:
        if r[1].strip():out[r[0][:4]+r[0][5:7]]=float(r[1])
    return out
ME,RF,CPI=ff_me(),ff_rf(),cpi()
M=sorted(k for k in ME if k in RF and k in CPI and k>='192701')
def segnale(i,lag=3,soglia=0.0):
    j=i-lag
    if j<12:return None
    tb=sum(RF[M[k]] for k in range(j-11,j+1));inf=CPI[M[j]]/CPI[M[j-12]]-1
    return 'S' if tb-inf<soglia else 'L'
def stat(r,nome):
    v=1;pk=1;dd=0
    for x in r:v*=1+x;pk=max(pk,v);dd=min(dd,v/pk-1)
    n=len(r)/12;cg=v**(1/n)-1;sd=st.pstdev(r)*math.sqrt(12)
    return f"{nome:22} CAGR {cg*100:6.2f}%  vol {sd*100:5.1f}%  maxDD {dd*100:6.1f}%"
def periodo(a,b,lag=3):
    idx=[i for i,m in enumerate(M) if a<=m<=b and segnale(i,lag)];L=[ME[M[i]][0] for i in idx];S=[ME[M[i]][1] for i in idx]
    sig=[segnale(i,lag) for i in idx];FF=[S[k] if sig[k]=='S' else L[k] for k in range(len(idx))]
    cambi=sum(1 for k in range(1,len(sig)) if sig[k]!=sig[k-1])
    # costo di cambio 0,2% a ogni switch
    FFc=[FF[k]-(0.002 if k and sig[k]!=sig[k-1] else 0) for k in range(len(FF))]
    print(f"\n== {a}-{b}  mesi {len(idx)}  cambi {cambi}  mesi Small {100*sig.count('S')/len(sig):.0f}%")
    for r,n in((FF,'Follow the Fed'),(FFc,'FtF con costi 0,2%'),(L,'Large (Hi 20)'),(S,'Small (Lo 20)')):print(stat(r,n))
    # quanto conta il segnale: differenza Small-Large media mensile nei due stati
    dS=[S[k]-L[k] for k in range(len(idx)) if sig[k]=='S'];dL=[S[k]-L[k] for k in range(len(idx)) if sig[k]=='L']
    print(f"Small meno Large al mese: con segnale Small {st.mean(dS)*100:+.2f}% (n {len(dS)}) | con segnale Large {st.mean(dL)*100:+.2f}% (n {len(dL)})")
    return sig
periodo('192801','200612');periodo('200701',M[-1]);periodo('192801',M[-1])
print("\nultimi segnali:",[(M[i],segnale(i)) for i in range(len(M)-6,len(M))])

# --- approfondimento: il segnale (tasso reale negativo) su altro: premio azionario (Mkt-RF) e value-growth (HML), per sottoperiodi
F3={}
for l in open(B+'F-F_Research_Data_Factors.csv').read().splitlines():
    c=[x.strip() for x in l.split(',')]
    if len(c)==5 and len(c[0])==6 and c[0].isdigit():F3[c[0]]=[float(x)/100 for x in c[1:]]
print("\n== il segnale su altri premi: media mensile con tasso reale NEGATIVO | POSITIVO")
for a,b in (('192801','196612'),('196701','200612'),('200701',M[-1])):
    idx=[i for i,m in enumerate(M) if a<=m<=b and segnale(i)]
    for k,n in ((0,'Mkt-RF'),(1,'SMB'),(2,'HML')):
        neg=[F3[M[i]][k] for i in idx if segnale(i)=='S'];pos=[F3[M[i]][k] for i in idx if segnale(i)=='L']
        print(f"{a}-{b} {n:6} neg {st.mean(neg)*100:+.2f}% (n {len(neg)})  pos {st.mean(pos)*100:+.2f}% (n {len(pos)})")

# --- significativita' (t) della differenza SMB tra i due regimi, e prova investibile IWM / SPY 2007-2026
def tdiff(a,b):
    import math
    return (st.mean(a)-st.mean(b))/math.sqrt(st.pvariance(a)/len(a)+st.pvariance(b)/len(b))
for a,b in (('192801','196612'),('196701','200612'),('200701',M[-1])):
    idx=[i for i,m in enumerate(M) if a<=m<=b and segnale(i)]
    neg=[F3[M[i]][1] for i in idx if segnale(i)=='S'];pos=[F3[M[i]][1] for i in idx if segnale(i)=='L']
    print(f"t SMB {a}-{b}: {tdiff(neg,pos):+.2f}")
def mens(p):
    o={}
    for r in csv.reader(open(p)):
        try:o[r[0][:4]+r[0][5:7]]=float(r[1])
        except:pass
    return o
I=mens('storico/yahoo/IWM.csv');Sp=mens('storico/yahoo/SPY.csv')
ks=sorted(k for k in I if k in Sp and k>='200612')
r=[];rl=[];rs=[];sw=0;prev=None
for a,b in zip(ks,ks[1:]):
    if b not in M:continue
    sg=segnale(M.index(b));ri=I[b]/I[a]-1;rp=Sp[b]/Sp[a]-1
    x=ri if sg=='S' else rp
    if prev and sg!=prev:x-=0.002;sw+=1
    prev=sg;r.append(x);rl.append(rp);rs.append(ri)
print("\nIWM/SPY 2007-2026 (prezzi Yahoo, switch",sw,")");print(stat(r,'Follow the Fed'));print(stat(rl,'SPY'));print(stat(rs,'IWM'))
