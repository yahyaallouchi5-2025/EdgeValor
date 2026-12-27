# STUDIO: le Magnifiche 7 dicono qualcosa su S&P 500 e Nasdaq 100 (QQQ)?
#   Misura 1: quante delle 7 sono sopra la propria media a 200 giorni.
#   Misura 2: le 7 (paniere a pesi uguali) contro l'S&P 500 negli ultimi 3 mesi.
#   Esito: rendimento e drawdown dell'indice nei 3 mesi dopo, dentro (fino al 2019) e fuori campione (dal 2020).
import json, subprocess
import numpy as np
M7=["AAPL","MSFT","GOOGL","AMZN","NVDA","META","TSLA"]
def serie(nome):
    out={}
    for r in subprocess.run(["git","-C","/home/claude/edgevalor","show","origin/storico:yahoo/%s.csv"%nome],capture_output=True).stdout.decode().splitlines()[1:]:
        p=r.split(",")
        try: out[p[0]]=float(p[1])
        except (ValueError,IndexError): pass
    return out
sp=serie("_GSPC"); qq=serie("QQQ")
tit={t:{r[0]:r[4] for r in json.load(open("/tmp/az_wt/lunghi/%s.json"%t))["d"]} for t in M7}
date=sorted(d for d in sp if d>="2013-06-01" and d in qq and all(d in tit[t] for t in M7))   # da quando ci sono tutte e 7 con 200 giorni
print("giorni:",len(date),date[0],date[-1])
N=len(date); S=np.array([sp[d] for d in date]); Q=np.array([qq[d] for d in date])
C=np.array([[tit[t][d] for d in date] for t in M7])
def media(x,n):
    cs=np.cumsum(np.insert(x,0,0)); m=np.full(len(x),np.nan); m[n-1:]=(cs[n:]-cs[:-n])/n; return m
sopra=np.sum([C[k]>media(C[k],200) for k in range(7)],axis=0).astype(float); sopra[:199]=np.nan
# paniere a pesi uguali ribilanciato ogni giorno
rend=C[:,1:]/C[:,:-1]-1; pan=np.insert(np.cumprod(1+rend.mean(axis=0)),0,1.0)
rel=np.full(N,np.nan); rel[63:]=(pan[63:]/pan[:-63]-1)*100-(S[63:]/S[:-63]-1)*100       # 7 meno S&P a 3 mesi, in punti
H=63
def riga(nome,idx,X):
    idx=[i for i in idx if i+H<N]
    if len(idx)<40: return "  %-30s n=%4d (pochi casi)"%(nome,len(idx))
    r=np.array([(X[i+H]/X[i]-1)*100 for i in idx]); d=np.array([(X[i+1:i+H+1].min()/X[i]-1)*100 for i in idx])
    return "  %-30s n=%4d  3 mesi %+5.1f%%  positivi %3.0f%%  drawdown medio %5.1f%%"%(nome,len(idx),r.mean(),100*(r>0).mean(),d.mean())
ok=[i for i in range(N) if not np.isnan(sopra[i]) and not np.isnan(rel[i])]
for nomeX,X in (("S&P 500",S),("NASDAQ 100 (QQQ)",Q)):
    for per,a,b in (("TUTTO","0","9"),("IN CAMPIONE fino 2019","0","2020"),("FUORI CAMPIONE dal 2020","2020","9")):
        I=[i for i in ok if a<=date[i]<b]
        print("\n==",nomeX,"|",per,"(%d giorni)"%len(I)); print(riga("tutti i giorni",I,X))
        for nome,f in (("7 su 7 sopra la media",lambda i:sopra[i]==7),("5-6 su 7",lambda i:5<=sopra[i]<=6),("3-4 su 7",lambda i:3<=sopra[i]<=4),("0-2 su 7",lambda i:sopra[i]<=2)):
            print(riga(nome,[i for i in I if f(i)],X))
        for nome,f in (("le 7 battono S&P di oltre 10 pt",lambda i:rel[i]>10),("tra 0 e +10 pt",lambda i:0<=rel[i]<=10),("le 7 sotto l'S&P",lambda i:rel[i]<0)):
            print(riga(nome,[i for i in I if f(i)],X))
# episodi indipendenti con 0-2 su 7
ep=0; prima=False
for i in ok:
    ora=sopra[i]<=2
    if ora and not prima: ep+=1
    prima=ora
print("\nepisodi distinti con 0-2 su 7:",ep,"| giorni per stato:",{k:int(np.sum(sopra[ok]==k)) for k in range(8)})
print("ultimo dato (%s): %d su 7 sopra la media; 7 meno S&P a 3 mesi: %+.1f pt"%(date[-1],sopra[-1],rel[-1]))
# peso: quanto del movimento dell'S&P si spiega con le 7 (correlazione dei rendimenti giornalieri, ultimi 2 anni dei dati)
rs=S[1:]/S[:-1]-1; rp=pan[1:]/pan[:-1]-1
print("correlazione giornaliera paniere 7 / S&P: tutto %.2f | ultimi 2 anni %.2f"%(np.corrcoef(rs,rp)[0,1],np.corrcoef(rs[-504:],rp[-504:])[0,1]))
