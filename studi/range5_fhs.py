# Range 5G: taratura. A = quantili storici puri (1000 gg). B = storici "riscalati" sulla volatilita' attuale
# (filtered historical simulation: variazioni a 5 gg divise per la volatilita' EWMA del momento, quantili, poi x volatilita' di oggi).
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
L=float(os.environ.get('LAM','0.94'))
res=[]
for nome,D in sorted(U.items()):
    d=[x[0] for x in D];p=[x[1] for x in D];n=len(p)
    if n<600:continue
    r1=[0]+[math.log(p[i]/p[i-1]) for i in range(1,n)]
    v=[None]*n;s2=st.pvariance(r1[1:30]) or 1e-8
    for i in range(1,n):s2=L*s2+(1-L)*r1[i]**2;v[i]=math.sqrt(max(s2,1e-12))
    r5=[None]*n;z5=[None]*n
    for i in range(6,n):r5[i]=math.log(p[i]/p[i-5]);z5[i]=r5[i]/v[i-5]   # standardizzata con la vol nota all'inizio
    A=[0,0];B=[0,0];Ar=[0,0];Br=[0,0]
    for i in range(255,n-5,2):
        pa=sorted(x for x in r5[max(6,i-1000):i+1]);pz=sorted(x for x in z5[max(11,i-1000):i+1])
        fv=math.log(p[i+5]/p[i])
        a=q(pa,.05)<=fv<=q(pa,.95);b=q(pz,.05)*v[i]<=fv<=q(pz,.95)*v[i]
        A[0]+=a;A[1]+=1;B[0]+=b;B[1]+=1
        if d[i]>='2024':Ar[0]+=a;Ar[1]+=1;Br[0]+=b;Br[1]+=1
    res.append((nome,100*A[0]/A[1],100*B[0]/B[1],100*Ar[0]/max(1,Ar[1]),100*Br[0]/max(1,Br[1])))
a=[x[1] for x in res];b=[x[2] for x in res];ar=[x[3] for x in res if x[3]>0];br=[x[4] for x in res if x[4]>0]
print(f"lambda {L} strumenti {len(res)}")
print(f"TUTTO  A mediana {st.median(a):.1f} min {min(a):.1f} max {max(a):.1f} sotto87 {sum(x<87 for x in a)} | B mediana {st.median(b):.1f} min {min(b):.1f} max {max(b):.1f} sotto87 {sum(x<87 for x in b)}")
print(f"2024+  A mediana {st.median(ar):.1f} min {min(ar):.1f} sotto85 {sum(x<85 for x in ar)} | B mediana {st.median(br):.1f} min {min(br):.1f} sotto85 {sum(x<85 for x in br)}")
for k in ['CBBTCUSD','DEXUSEU','GLD','SLV','DCOILWTICO','SP500','DEXJPUS','CBETHUSD','NASDAQCOM']:
    for x in res:
        if x[0]==k:print(f"  {k:11} A {x[1]:.1f} B {x[2]:.1f} | dal 2024: A {x[3]:.1f} B {x[4]:.1f}")
