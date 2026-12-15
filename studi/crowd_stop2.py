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
                res[metodo]["prima" if d[i]<DIV else "dopo"].append((r,r/rischio,j-i,d[i]))
                i=j+1
            else:i+=1
def riass(T):
    if not T:return "nessuna"
    r=[t[0] for t in T];R=[t[1] for t in T];g=[t[2] for t in T]
    v=[x for x in r if x>0];l=[x for x in r if x<=0]
    # serie peggiore di perdite consecutive
    s=m=0
    for x in r:
        s=s+1 if x<=0 else 0;m=max(m,s)
    return (f"{len(T):5d} op. | vinte {len(v)/len(T)*100:3.0f}% | media {st.mean(r)*100:+5.2f}% ({st.mean(R):+.2f}R) | "
            f"vincita media {st.mean(v)*100 if v else 0:+5.1f}% perdita media {st.mean(l)*100 if l else 0:+5.1f}% | durata media {st.mean(g):4.0f}g")
for m in res:
    for per in ("prima","dopo"):print(f"{m:4s} {per:5s}: {riass(res[m][per])}")

# conto da prop firm: rischio fisso 0,5% del conto per operazione, operazioni in ordine di data d'ingresso
print("\nConto simulato a rischio fisso 0,5% per operazione (in ordine di ingresso):")
for m in res:
    for per in ("prima","dopo"):
        T=sorted(res[m][per],key=lambda t:t[3]);eq=1.0;pk=1.0;dd=0;s=mx=0
        for t in T:
            eq*=1+0.005*max(-1.5,t[1]);pk=max(pk,eq);dd=max(dd,1-eq/pk)
            s=s+1 if t[0]<=0 else 0;mx=max(mx,s)
        print(f"{m:4s} {per:5s}: perdite di fila max {mx:3d} | drawdown max del conto {dd*100:5.1f}% | risultato {(eq-1)*100:+7.1f}% su {len(T)} op.")
