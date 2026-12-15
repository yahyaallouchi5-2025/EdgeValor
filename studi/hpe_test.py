# High Probability ETF Trading (Connors & Alvarez, 2009): verifica delle strategie su chiusure giornaliere degli ETF.
# IS = fino al 2008 (dati del libro), OOS = 2009-2026 (dopo la pubblicazione). Costo 0,1% andata e ritorno.
# Regole (versione base): long sopra la SMA200, short sotto. RSI 25/75 (RSI 4), R3 (RSI 2 in calo 3 giorni, sotto 10 / sopra 90),
# %b (Bollinger 20,2 sotto 0,2 per 3 giorni / sopra 0,8), MDD (4 ribassi negli ultimi 5 giorni, uscita sopra la SMA5).
# Confronto: rendimento medio di un giorno qualsiasi nella stessa direzione x giorni tenuti.
import csv,math,statistics as st,os
B='storico/yahoo/'
ETF="SPY QQQ DIA IWM EEM EFA EWZ EWJ EWG EWU EWA EWC EWH EWT EWY EWW MCHI INDA GLD SLV TLT IEF XLE XLF XLK XLV XLY XLP XLI XLB XLU USO UNG".split()
def leggi(t):
    o=[]
    for r in csv.reader(open(B+t+'.csv')):
        try:o.append((r[0],float(r[1])))
        except:pass
    return o
def rsi(p,n):
    o=[None]*len(p);g=l=0
    for i in range(1,len(p)):
        ch=p[i]-p[i-1];u=max(ch,0);dn=max(-ch,0)
        if i<=n:g+=u/n;l+=dn/n
        else:g=(g*(n-1)+u)/n;l=(l*(n-1)+dn)/n
        if i>=n:o[i]=100 if l==0 else 100-100/(1+g/l)
    return o
def sma(p,n):
    o=[None]*len(p);s=0
    for i,x in enumerate(p):
        s+=x
        if i>=n:s-=p[i-n]
        if i>=n-1:o[i]=s/n
    return o
def pb(p,n=20,k=2):
    o=[None]*len(p)
    for i in range(n-1,len(p)):
        w=p[i-n+1:i+1];m=sum(w)/n;sd=math.sqrt(sum((x-m)**2 for x in w)/n)
        o[i]=(p[i]-(m-k*sd))/(2*k*sd) if sd else .5
    return o
R={}
for t in ETF:
    if not os.path.exists(B+t+'.csv'):continue
    D=leggi(t);d=[x[0] for x in D];p=[x[1] for x in D];n=len(p)
    if n<400:continue
    r2,r4,s5,s200,b=rsi(p,2),rsi(p,4),sma(p,5),sma(p,200),pb(p)
    def entra(nome,i,lato):
        if nome=="RSI25":return r4[i]<25 if lato>0 else r4[i]>75
        if nome=="R3":
            if r2[i-3] is None:return False
            if lato>0:return r2[i]<r2[i-1]<r2[i-2]<r2[i-3] and r2[i-2]<60 and r2[i]<10
            return r2[i]>r2[i-1]>r2[i-2]>r2[i-3] and r2[i-2]>40 and r2[i]>90
        if nome=="%b":return all((b[i-k]<.2) if lato>0 else (b[i-k]>.8) for k in range(3))
        if nome=="MDD":return sum(1 for k in range(5) if (p[i-k]<p[i-k-1])==(lato>0)) >=4 and ((p[i]<s5[i]) if lato>0 else (p[i]>s5[i]))
    def esce(nome,j,lato):
        if nome=="RSI25":return r4[j]>55 if lato>0 else r4[j]<45
        if nome=="R3":return r2[j]>70 if lato>0 else r2[j]<30
        if nome=="%b":return b[j]>.8 if lato>0 else b[j]<.2
        if nome=="MDD":return p[j]>s5[j] if lato>0 else p[j]<s5[j]
    dr=[0]+[p[i]/p[i-1]-1 for i in range(1,n)]
    for nome in("RSI25","R3","%b","MDD"):
        for lato in(1,-1):
            i=210
            while i<n-1:
                if s200[i] and ((p[i]>s200[i]) if lato>0 else (p[i]<s200[i])) and entra(nome,i,lato):
                    j=i+1
                    while j<n-1 and not esce(nome,j,lato) and j-i<30:j+=1
                    ret=lato*(p[j]/p[i]-1)-0.001;per="IS" if d[i]<"2009" else "OOS"
                    base=lato*st.mean(dr[max(1,i-250):i+1])*(j-i)    # deriva media recente x giorni tenuti
                    R.setdefault((nome,lato,per),[]).append((ret,base,j-i));i=j+1
                else:i+=1
print("strategia    lato  periodo  operazioni  vinte  media/op  deriva attesa  giorni")
for (nome,lato,per),v in sorted(R.items()):
    print(f"{nome:6} {'long ' if lato>0 else 'short'} {per:4} {len(v):6d}  {100*sum(x[0]>0 for x in v)/len(v):4.0f}%  {st.mean(x[0] for x in v)*100:+6.2f}%  {st.mean(x[1] for x in v)*100:+6.2f}%  {st.mean(x[2] for x in v):4.1f}")
