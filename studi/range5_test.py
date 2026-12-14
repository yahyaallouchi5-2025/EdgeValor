# Algoritmo Range 5G: verifica su OGNI mercato. Per ogni giorno: quantili 5%-95% delle variazioni (log) a h giorni
# degli ultimi 1000 giorni (minimo 250) -> il prezzo h giorni dopo e' dentro? Atteso 90%. Si guarda h=5 (e h=1).
import csv,glob,json,os,statistics as st,math
def leggi(p):
    out=[]
    for r in csv.reader(open(p)):
        try: out.append((r[0],float(r[1])))
        except: pass
    return [x for x in out if x[1]>0]
base='storico/';U={}
for f in glob.glob(base+'*.csv'):
    k=os.path.basename(f)[:-4]
    if k in('COT','COT_COMB','TFF','CPIAUCSL','INDPRO','UNRATE','ECBDFR','DTB3','DGS10','DGS2','BAMLH0A0HYM2'):continue
    U[k]=leggi(f)
for f in glob.glob(base+'yahoo/*.csv'):U[os.path.basename(f)[:-4]]=leggi(f)
def q(a,p):return a[int((len(a)-1)*p)]
out=[]
for nome,D in sorted(U.items()):
    p=[x[1] for x in D];n=len(p)
    if n<400:continue
    for h in (5,):
        r=[math.log(p[i]/p[i-h]) for i in range(h,n)]   # r[k] = variazione che finisce al giorno k+h
        dentro=tot=0
        for i in range(250+h,n-h,2):
            past=sorted(r[max(0,i-h-1000):i-h+1])
            lo,hi=q(past,.05),q(past,.95);f=math.log(p[i+h]/p[i])
            dentro+=lo<=f<=hi;tot+=1
        out.append((nome,dentro/tot*100,tot))
out.sort(key=lambda x:x[1])
print("strumenti",len(out),"| copertura mediana %.1f%%"%st.median(x[1] for x in out))
print("piu' bassi:",[(a,round(b,1)) for a,b,_ in out[:8]])
print("piu' alti:",[(a,round(b,1)) for a,b,_ in out[-6:]])
print("sotto 87%:",[a for a,b,_ in out if b<87])
