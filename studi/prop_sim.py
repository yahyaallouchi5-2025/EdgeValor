# "Crowd Money" cap. Stop: sequenza di stop di Fuller contro stop semplici, su ingressi swing di rottura
# (chiusura sopra il massimo delle chiusure degli ultimi 55 giorni), solo posizioni lunghe, una per strumento alla volta.
#  F10  : stop fisso -10%, uscita dopo 60 giorni se non toccato
#  FULL : stop iniziale a meta' del range dei 55 giorni (MDL), pareggio quando il guadagno e' pari al rischio iniziale,
#         poi stop mobile a 1,2 volte il ribasso piu' grande degli ultimi 120 giorni ("reazione normale"); max 250 giorni
#  VOL  : stop mobile a 3 volte la volatilita' giornaliera degli ultimi 20 giorni (in prezzo), max 250 giorni
# Risultati per operazione in %, e in multipli del rischio iniziale (R) dove il rischio e' la distanza dallo stop.
import csv,glob,json,os,statistics as st
def leggi(p):
    out=[]
    for r in csv.reader(open(p)):
        try: out.append((r[0],float(r[1])))
        except: pass
    return out
base='storico/';U={}
for k in ['NASDAQCOM','NIKKEI225','DCOILWTICO','DEXUSEU','DEXJPUS','DEXUSUK','DEXUSAL']:U[k]=leggi(base+k+'.csv')
for f in glob.glob(base+'yahoo/*.csv'):U[os.path.basename(f)[:-4]]=leggi(f)
U['BTC']=[tuple(x) for x in json.load(open('studi/dati_btc/btc.json')) if x[0]>='2012-01-01']
DIV="2018-01-01"
res={m:{"prima":[],"dopo":[]} for m in ("F10","FULL","VOL")}
for nome,D in U.items():
    if len(D)<600:continue
    d=[x[0] for x in D];p=[x[1] for x in D];n=len(p)
    for metodo in res:
        i=130
        while i<n-1:
            if p[i]>max(p[i-55:i]):
                e=p[i];hi55=max(p[i-55:i+1]);lo55=min(p[i-55:i+1])
                if metodo=="F10":stop=e*.9
                elif metodo=="FULL":stop=(hi55+lo55)/2
                else:
                    ch=[abs(p[k]-p[k-1]) for k in range(i-19,i+1)];stop=e-3*st.mean(ch)
                rischio=(e-stop)/e
                if rischio<=0.002:i+=1;continue
                picco=e;pull=0
                # ribasso piu' grande (dal massimo) negli ultimi 120 giorni, in prezzo relativo
                mx=p[i-120];
                for k in range(i-120,i+1):mx=max(mx,p[k]);pull=max(pull,1-p[k]/mx)
                j=i+1;pareggio=False
                while j<n:
                    x=p[j];picco=max(picco,x)
                    if metodo=="F10":
                        if x<=stop or j-i>=60:break
                    elif metodo=="FULL":
                        if not pareggio and x>=e*(1+rischio):pareggio=True;stop=max(stop,e)
                        if pareggio:stop=max(stop,picco*(1-1.2*pull))
                        if x<=stop or j-i>=250:break
                    else:
                        ch=[abs(p[k]-p[k-1]) for k in range(j-19,j+1)];stop=max(stop,picco-3*st.mean(ch))
                        if x<=stop or j-i>=250:break
                    j+=1
                j=min(j,n-1);r=p[j]/e-1
                res[metodo]["prima" if d[i]<DIV else "dopo"].append((r,r/rischio,j-i,d[i],d[j],nome))
                i=j+1
            else:i+=1

# ===== Sfida da prop firm (Prop Trader Secrets + regole tipiche a 2 fasi): obiettivo +8%, perdita massima -10% dal capitale iniziale,
# perdita massima giornaliera -5%. Operazioni swing della sequenza di stop di Fuller (FULL) e dello stop a volatilita' (VOL), in ordine
# di ingresso, con al massimo M posizioni aperte insieme e rischio fisso r% del capitale iniziale per operazione.
# Si parte a date diverse (ogni 15 operazioni) e si conta: superata, bocciata, ancora in corso dopo 12 mesi.
import json
from datetime import date
json.dump({m:{k:v for k,v in res[m].items()} for m in res},open('studi/prop_trades.json','w'))
def sfida(T,r,M,obiettivo=.08,maxp=.10,maxg=.05,mesi=12):
    out={"ok":0,"ko":0,"aperta":0,"giorni":[]}
    for s0 in range(0,len(T),15):
        eq=0.0;aperte=[];d0=T[s0][3];fine=None;eta=None
        lim=date.fromisoformat(d0).toordinal()+mesi*30
        perg={}
        for t in T[s0:]:
            dt=date.fromisoformat(t[3]).toordinal()
            # chiude le posizioni uscite prima di questo ingresso
            for a in sorted([a for a in aperte if date.fromisoformat(a[4]).toordinal()<=dt],key=lambda a:a[4]):
                pl=r*max(-1.5,a[1]);eq+=pl;perg[a[4]]=perg.get(a[4],0)+pl;aperte.remove(a)
                if eq<=-maxp or perg[a[4]]<=-maxg:fine="ko";eta=a[4];break
                if eq>=obiettivo:fine="ok";eta=a[4];break
            if fine or dt>lim:break
            if len(aperte)<M:aperte.append(t)
        if not fine:fine="aperta"
        out[fine]+=1
        if fine=="ok":out["giorni"].append(date.fromisoformat(eta).toordinal()-date.fromisoformat(d0).toordinal())
    n=out["ok"]+out["ko"]+out["aperta"]
    return out["ok"]/n*100,out["ko"]/n*100,out["aperta"]/n*100,(st.median(out["giorni"]) if out["giorni"] else 0),n
print("\nSfida prop firm (+8% obiettivo, -10% massimo, -5% al giorno, 12 mesi): superate / bocciate / non concluse, giorni mediani")
for m in ("FULL","VOL"):
    for per in ("prima","dopo"):
        T=sorted(res[m][per],key=lambda t:t[3])
        for M in (1,3,5):
            riga=[]
            for r in (.0025,.005,.01,.02):
                ok,ko,ap,gg,n=sfida(T,r,M);riga.append(f"r {r*100:.2g}%: {ok:3.0f}/{ko:3.0f}/{ap:3.0f} ({gg:.0f}g)")
            print(f"{m:4s} {per:5s} max {M} pos | "+" | ".join(riga))
