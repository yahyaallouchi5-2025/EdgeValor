# Range 5G tarato: la DIREZIONE da dove la prendo? Il libro la prende da cicli+canali (gia' bocciati: dati futuri/instabili).
# Qui si prova una direzione semplice e verificabile + il ventaglio per stop e obiettivo. IS < 2010, OOS >= 2010.
# Operazione ogni 5 giorni (non sovrapposte), ingresso alla chiusura, ventaglio fissato all'ingresso:
#   long: stop = bordo basso a 5 gg, obiettivo = bordo alto a 5 gg, altrimenti uscita al 5o giorno. Short speculare.
# Direzioni provate: SEMPRE LONG, TREND (chiusura sopra/sotto media 200), CASUALE (controllo).
import csv,glob,os,math,random,statistics as st
random.seed(7)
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
q=lambda a,p:a[int((len(a)-1)*p)]
R={}
def add(per,k,v):R.setdefault(per,{}).setdefault(k,[]).append(v)
for nome,D in sorted(U.items()):
    d=[x[0] for x in D];p=[x[1] for x in D];n=len(p)
    if n<1400:continue
    r5=[None]*n
    for i in range(5,n):r5[i]=math.log(p[i]/p[i-5])
    T={}
    sm=sum(p[:200])
    for i in range(1005,n-6):
        if i%5:continue
        per='IS' if d[i]<'2010' else 'OOS'
        ma=st.mean(p[i-199:i+1])
        past=sorted(r5[i-1000:i-4]);lo,hi=q(past,.05),q(past,.95)
        for reg,dirz in (('long',1),('trend',1 if p[i]>ma else -1),('caso',random.choice((1,-1)))):
            # con ventaglio: stop al bordo contrario, obiettivo al bordo a favore
            st_=p[i]*math.exp(lo if dirz>0 else hi);tg=p[i]*math.exp(hi if dirz>0 else lo);ex=p[i+5];esito='tempo'
            for j in range(1,6):
                x=p[i+j]
                if (dirz>0 and x<=st_) or (dirz<0 and x>=st_):ex=x;esito='stop';break
                if (dirz>0 and x>=tg) or (dirz<0 and x<=tg):ex=x;esito='obiettivo';break
            rv=dirz*math.log(ex/p[i])*100;r0=dirz*math.log(p[i+5]/p[i])*100
            T.setdefault((per,reg),[]).append((rv,r0,esito))
    for (per,reg),v in T.items():
        if len(v)<50:continue
        add(per,reg+'_con',st.mean(x[0] for x in v));add(per,reg+'_senza',st.mean(x[1] for x in v))
        add(per,reg+'_vinte',100*st.mean(1 if x[0]>0 else 0 for x in v))
        add(per,reg+'_stop',100*st.mean(1 if x[2]=='stop' else 0 for x in v));add(per,reg+'_ob',100*st.mean(1 if x[2]=='obiettivo' else 0 for x in v))
        add(per,reg+'_batte',1 if st.mean(x[0] for x in v)>0 else 0)
for per in('IS','OOS'):
    X=R[per];m=lambda k:st.median(X[k])
    print(f"\n== {per}  strumenti {len(X['long_con'])}  (mediana fra strumenti, % per operazione di 5 giorni)")
    for reg in('long','trend','caso'):
        print(f"{reg:6} con ventaglio {m(reg+'_con'):+.3f}% | senza {m(reg+'_senza'):+.3f}% | vinte {m(reg+'_vinte'):.0f}% | stop {m(reg+'_stop'):.1f}% obiettivo {m(reg+'_ob'):.1f}% | strumenti in utile {100*st.mean(X[reg+'_batte']):.0f}%")
