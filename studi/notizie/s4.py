import sys; sys.path.insert(0,'/home/claude/ai/notizie')
import io,contextlib
with contextlib.redirect_stdout(io.StringIO()): from s3 import *
ON=np.full_like(C,np.nan); ON[1:]=O[1:]/C[:-1]-1; ID=C/O-1; mON=np.nanmean(ON,axis=1); mID=np.nanmean(ID,axis=1); ON=(ON-mON[:,None])*100; ID=(ID-mID[:,None])*100
ON[np.abs(ON)>60]=np.nan; ID[np.abs(ID)>60]=np.nan
P5=np.full_like(C,np.nan); 
for i in range(6,N): P5[i]=(np.exp(LC[i-1]-LC[i-6])-np.exp(LM[i-1]-LM[i-6]))*100      # le 5 sedute prima
VO=np.full_like(C,np.nan); X=np.nan_to_num(R-MK[:,None]); 
for i in range(61,N): VO[i]=np.std(X[i-60:i],axis=0)*100
rng=np.random.default_rng(3)
def controllo(ev,k=20):
    """stessi giorni passati simili: 5 sedute prima entro 0,5 punti e volatilita' entro il 20%, date a caso"""
    a=[];b=[]
    for i,j in ev:
        p,v=P5[i,j],VO[i,j]
        if not np.isfinite(p) or not np.isfinite(v): continue
        ii=rng.integers(61,N,size=400); jj=rng.integers(0,len(T),size=400); ok=(np.abs(P5[ii,jj]-p)<max(.5,abs(p)*.15))&(np.abs(VO[ii,jj]/v-1)<.2)&np.isfinite(ON[ii,jj])&np.isfinite(ID[ii,jj])
        ii,jj=ii[ok][:k],jj[ok][:k]
        if len(ii): a.append(ON[ii,jj].mean()); b.append(ID[ii,jj].mean())
    return np.mean(a),np.mean(b),len(a)
def riga(nome,ev):
    ev=[(i,j) for i,j in ev if np.isfinite(ON[i,j]) and np.isfinite(ID[i,j])]
    for lab,f in (('2010-17',lambda i:G[i]<'2018'),('2018-25',lambda i:G[i]>='2018'),('tutto',lambda i:True)):
        E=[(i,j) for i,j in ev if f(i)]
        if len(E)<25: continue
        a=np.array([ON[i,j] for i,j in E]); b=np.array([ID[i,j] for i,j in E]); s=np.array([sum(np.nan_to_num(R[i+q,j]-MK[i+q]) for q in range(1,6) if i+q<N)*100 for i,j in E]); ca,cb,n=controllo(E) if lab=='tutto' else (np.nan,np.nan,0)
        print(f"{nome[:40]:40s} {lab} n {len(E):5d} | notte {a.mean():+.2f} (t{a.mean()/a.std()*len(a)**.5:+5.1f}, su {np.mean(a>0)*100:.0f}%) | giorno {b.mean():+.2f} (t{b.mean()/b.std()*len(b)**.5:+5.1f}, su {np.mean(b>0)*100:.0f}%, mediana {np.median(b):+.2f}) | 5 sedute dopo {s.mean():+.2f}"+(f" | controllo notte {ca:+.2f} giorno {cb:+.2f}" if n else ''))
riga('dirigenti, tutti',L(lambda e:True,dir_)); riga('dirigenti >= 250 mila $',L(lambda e:e['v']>=2.5e5,dir_)); riga('CEO o CFO, qualsiasi cifra',L(lambda e:'C' in e['r'] or 'F' in e['r'],dir_)); riga('CEO o CFO >= 100 mila $',L(lambda e:('C' in e['r'] or 'F' in e['r']) and e['v']>=1e5,dir_)); riga('CEO o CFO >= 250 mila $',L(lambda e:('C' in e['r'] or 'F' in e['r']) and e['v']>=2.5e5,dir_)); riga('CEO o CFO >= 1 milione',L(lambda e:('C' in e['r'] or 'F' in e['r']) and e['v']>=1e6,dir_)); riga('consiglieri >= 1 milione',L(lambda e:e['r']=='D' and e['v']>=1e6,dir_)); riga('2+ persone, 500 mila in tutto',L(lambda e:e['chi']>=2 and e['tot']>=5e5,dir_)); riga('grandi azionisti',G10)
riga('un giorno qualsiasi',[(int(i),int(j)) for i,j in zip(rng.integers(61,N-6,size=30000),rng.integers(0,len(T),size=30000))])
