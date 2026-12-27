# STUDIO: l'ampiezza del mercato (quota di titoli USA sopra la propria media a 200 giorni) dice qualcosa sull'S&P 500?
#   Prima di costruire la metrica si controlla sui dati se informa, dentro e fuori campione. Se non informa, si scarta.
import json, os, subprocess, sys
import numpy as np
CART="/tmp/az_wt/lunghi"
nomi=[f for f in os.listdir(CART) if f.endswith(".json") and not f.startswith("_") and "." not in f[:-5]]
def gspc():
    out=[]
    for r in subprocess.run(["git","-C","/home/claude/edgevalor","show","origin/storico:yahoo/_GSPC.csv"],capture_output=True).stdout.decode().splitlines()[1:]:
        d,v=r.split(",")[:2]
        try: out.append((d,float(v)))
        except ValueError: pass
    return out
sp=[x for x in gspc() if x[0]>="2010-01-01"]; date=[d for d,_ in sp]; ix={d:i for i,d in enumerate(date)}; N=len(date)
sopra=np.zeros(N); conta=np.zeros(N)
for k,f in enumerate(nomi):
    d=json.load(open(os.path.join(CART,f)))["d"]
    if len(d)<260: continue
    c=np.array([r[4] for r in d],dtype=float); cs=np.cumsum(np.insert(c,0,0)); m=(cs[200:]-cs[:-200])/200      # media a 200 giorni
    for j in range(199,len(d)):
        i=ix.get(d[j][0])
        if i is not None:
            conta[i]+=1; sopra[i]+=c[j]>m[j-199]
amp=np.where(conta>=300,100*sopra/np.maximum(conta,1),np.nan)
s=np.array([v for _,v in sp])
ok=[i for i in range(N) if not np.isnan(amp[i])]
print("titoli USA:",len(nomi),"| giorni con ampiezza:",len(ok),date[ok[0]],date[ok[-1]],"| titoli contati oggi:",int(conta[ok[-1]]))
print("ampiezza oggi: %.0f%% | 1 mese fa %.0f%% | 3 mesi fa %.0f%% | minimo 1 anno %.0f%% | massimo 1 anno %.0f%%"%(amp[ok[-1]],amp[ok[-22]],amp[ok[-64]],np.nanmin(amp[ok[-252]:]),np.nanmax(amp[ok[-252]:])))
H=63
def fwd(i): return (s[i+H]/s[i]-1)*100
def ddf(i): return (s[i+1:i+H+1].min()/s[i]-1)*100
def riga(nome,idx):
    idx=[i for i in idx if i+H<N]
    if len(idx)<30: return "%-34s n=%d (pochi casi)"%(nome,len(idx))
    r=np.array([fwd(i) for i in idx]); d=np.array([ddf(i) for i in idx])
    return "%-34s n=%4d  rend. 3 mesi medio %+5.1f%%  positivi %2.0f%%  drawdown medio %5.1f%%  drawdown peggiore %5.1f%%"%(nome,len(idx),r.mean(),100*(r>0).mean(),d.mean(),d.min())
mx=np.array([s[max(0,i-251):i+1].max() for i in range(N)])
for per,a,b in (("TUTTO",date[ok[0]],"9999"),("IN CAMPIONE fino al 2019",date[ok[0]],"2020-01-01"),("FUORI CAMPIONE dal 2020","2020-01-01","9999")):
    I=[i for i in ok if a<=date[i]<b]
    print("\n==",per,"(%d giorni)"%len(I))
    print(riga("tutti i giorni",I))
    for nome,lo,hi in (("ampiezza sotto 30%",0,30),("ampiezza 30-50%",30,50),("ampiezza 50-70%",50,70),("ampiezza sopra 70%",70,101)):
        print(riga(nome,[i for i in I if lo<=amp[i]<hi]))
    vic=[i for i in I if s[i]>=0.98*mx[i]]
    print(riga("S&P vicino ai massimi, amp. >=60%",[i for i in vic if amp[i]>=60]))
    print(riga("S&P vicino ai massimi, amp. <60%",[i for i in vic if amp[i]<60]))
    print(riga("S&P vicino ai massimi, amp. <50%",[i for i in vic if amp[i]<50]))
json.dump({"date":[date[i] for i in ok],"amp":[round(float(amp[i]),1) for i in ok],"sp":[float(s[i]) for i in ok]},open("/tmp/ampiezza.json","w"))
