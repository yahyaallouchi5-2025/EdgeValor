# candele giornaliere lunghe dalle orarie vere (ramo "orari"): valute e metalli chiudono alle 17 di New York, ETF e indici al giorno di borsa, crypto in UTC
import gzip,glob,os,json,datetime as dt
from zoneinfo import ZoneInfo
NY=ZoneInfo("America/New_York"); B=os.environ.get("STORIE","/home/claude/ai/studio_ind/"); out=B+"lunghe"; os.makedirs(out,exist_ok=True); rap=[]
for f in sorted(glob.glob(B+"h1/**/*.csv.gz",recursive=True)):
    s=os.path.basename(f)[:-7]; G={}
    with gzip.open(f,"rt") as g:
        next(g)
        for r in g:
            t,o,h,l,c,n=r.split(","); t=int(t); o,h,l,c=float(o),float(h),float(l),float(c)
            if min(o,h,l,c)<=0: continue
            if s.endswith(".FOREX"): d=dt.datetime.fromtimestamp(t,NY)+dt.timedelta(hours=7); k=d.date()
            elif s.endswith(".CC"): k=dt.datetime.fromtimestamp(t,dt.timezone.utc).date()
            else: k=dt.datetime.fromtimestamp(t,NY).date() if s.endswith(".US") or s in("GSPC.INDX","NDX.INDX","DJI.INDX","VIX.INDX") else dt.datetime.fromtimestamp(t,dt.timezone.utc).date()
            if not s.endswith(".CC") and k.weekday()>4: continue
            x=G.get(k)
            if x is None: G[k]=[o,h,l,c,1]
            else: x[1]=max(x[1],h); x[2]=min(x[2],l); x[3]=c; x[4]+=1
    D=sorted(G.items()); D=[(k,v) for k,v in D if v[4]>=(2 if not s.endswith(".CC") else 8)]
    # frazionamenti: salto oltre il 35% in un giorno fuori dalle crypto = cambio di scala, si riporta alla scala di oggi
    fat=1.0; R=[]; salti=0
    for i in range(len(D)-1,-1,-1):
        k,v=D[i]; R.append([k.isoformat()]+[round(x*fat,6) for x in v[:4]])
        if i and not s.endswith(".CC") and s!="VIX.INDX":
            q=v[0]/D[i-1][1][3]
            if q>1.35 or q<.65: fat*=q; salti+=1
    R.reverse(); json.dump({"s":s,"d":R},open(f"{out}/{s}.json","w"),separators=(",",":")); rap.append((s,len(R),R[0][0],salti))
print(len(rap)); print([r for r in rap if r[3]]); print([(r[0],r[1],r[2]) for r in rap if r[1]>2500][:70])
