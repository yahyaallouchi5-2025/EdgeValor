# Finding Alphas cap. 21 (momentum): fra ETF dello stesso tipo, i migliori degli ultimi 12 mesi (escluso l'ultimo) battono gli altri?
# Gruppi: paesi (ETF iShares), settori USA (XL*). Mensile, top 1/3 contro media del gruppo, IS < 2015 / OOS >= 2015, costi 0,1% a cambio.
import csv,math,statistics as st,os
B='storico/yahoo/'
PAESI="ARGT ECH EDEN EFNL EIDO EIRL EIS ENZL EPHE EPOL EPU EWA EWC EWD EWG EWH EWI EWJ EWK EWL EWM EWN EWO EWP EWQ EWS EWT EWU EWW EWY EWZ EZA GREK INDA KSA MCHI NORW THD TUR UAE VNM SPY".split()
SETT="XLB XLE XLF XLI XLK XLP XLU XLV XLY XLRE XLC".split()
def mens(t):
    o={}
    for r in csv.reader(open(B+t+'.csv')):
        try:o[r[0][:7]]=float(r[1])
        except:pass
    return o
for nome,G in (("Paesi",PAESI),("Settori USA",SETT)):
    D={t:mens(t) for t in G if os.path.exists(B+t+'.csv')}
    M=sorted(set().union(*[set(v) for v in D.values()]))
    for L,S in((12,1),(6,1),(3,0)):
        res={"IS":[],"OOS":[]}
        for i in range(L+1,len(M)-1):
            m,mn=M[i],M[i+1];sc=[]
            for t,v in D.items():
                if all(x in v for x in (M[i-L],M[i-S],m,mn)):sc.append((v[M[i-S]]/v[M[i-L]]-1,v[mn]/v[m]-1))
            if len(sc)<6:continue
            sc.sort(key=lambda x:-x[0]);k=max(1,len(sc)//3);top=st.mean(x[1] for x in sc[:k]);tutti=st.mean(x[1] for x in sc)
            res["IS" if m<"2015" else "OOS"].append(top-tutti-0.001*0.5)
        s=[]
        for per in("IS","OOS"):
            r=res[per]
            if len(r)<24:s.append(f"{per}: pochi dati");continue
            mm=st.mean(r);sd=st.pstdev(r);s.append(f"{per}: {mm*100:+.2f}%/mese t {mm/sd*math.sqrt(len(r)):+.1f} (n {len(r)})")
        print(f"{nome:11} momentum {L}-{S} mesi: "+" | ".join(s))
