# Range 5G: c'e' un EDGE ai bordi? e lo stop sotto il bordo basso aiuta?  (IS < 2010, OOS >= 2010)
# A) evento "sotto il bordo basso": la variazione degli ultimi 5 giorni e' sotto il 5% storico (finestra 1000 gg, solo passato)
#    -> rendimento dei 5 e 10 giorni dopo, contro il rendimento medio di un giorno qualsiasi (base). Idem bordo alto.
# B) stop: ingresso long ogni 5 giorni, stop alla chiusura sotto il bordo basso fissato all'ingresso, uscita al 5o giorno.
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
q=lambda a,p:a[int((len(a)-1)*p)]
R={}  # periodo -> chiave -> lista di medie per strumento
def add(per,k,v):R.setdefault(per,{}).setdefault(k,[]).append(v)
for nome,D in sorted(U.items()):
    d=[x[0] for x in D];p=[x[1] for x in D];n=len(p)
    if n<1400:continue
    r5=[None]*n
    for i in range(5,n):r5[i]=math.log(p[i]/p[i-5])
    ev={};stp={}
    for i in range(1005,n-10):
        per='IS' if d[i]<'2010' else 'OOS'
        past=sorted(r5[i-1000:i-4])            # solo variazioni gia' concluse al giorno i-5... finestra passata
        lo,hi=q(past,.05),q(past,.95)
        f5=math.log(p[i+5]/p[i]);f10=math.log(p[i+10]/p[i])
        ev.setdefault((per,'base'),[]).append((f5,f10))
        if r5[i]<lo:ev.setdefault((per,'sotto'),[]).append((f5,f10))
        if r5[i]>hi:ev.setdefault((per,'sopra'),[]).append((f5,f10))
        if i%5==0:   # B) stop
            L=p[i]*math.exp(lo);ex=p[i+5];st_=0
            for j in range(1,6):
                if p[i+j]<L:ex=p[i+j];st_=1;break
            stp.setdefault(per,[]).append((math.log(p[i+5]/p[i]),math.log(ex/p[i]),st_))
    for (per,k),v in ev.items():
        if len(v)>=20:add(per,k+'5',st.mean(x[0] for x in v)*100);add(per,k+'10',st.mean(x[1] for x in v)*100);add(per,k+'_n',len(v))
    for per,v in stp.items():
        if len(v)>=50:
            add(per,'nostop',st.mean(x[0] for x in v)*100);add(per,'stop',st.mean(x[1] for x in v)*100)
            add(per,'presi',100*st.mean(x[2] for x in v))
            add(per,'peg_no',100*sorted(x[0] for x in v)[int(len(v)*.01)]);add(per,'peg_si',100*sorted(x[1] for x in v)[int(len(v)*.01)])
for per in ('IS','OOS'):
    X=R[per];m=lambda k:st.median(X[k]) if k in X else float('nan')
    print(f"\n== {per}  strumenti {len(X.get('base5',[]))}")
    for k in('base','sotto','sopra'):
        print(f"{k:6} 5g {m(k+'5'):+.2f}%  10g {m(k+'10'):+.2f}%  (eventi mediana {m(k+'_n'):.0f})")
    b5=X['base5'];s5=X['sotto5'];so5=X['sopra5']
    # quota di strumenti in cui l'evento batte la base
    import itertools
    print("sotto batte base (5g) in %.0f%% strumenti"%(100*st.mean(1 if a>b else 0 for a,b in zip(s5,b5))) if len(s5)==len(b5) else "")
    print(f"stop: presi {m('presi'):.1f}% | media senza {m('nostop'):+.3f}% con {m('stop'):+.3f}% | peggior 1% senza {m('peg_no'):+.1f}% con {m('peg_si'):+.1f}%")
