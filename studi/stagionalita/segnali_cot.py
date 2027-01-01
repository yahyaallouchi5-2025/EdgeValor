import sys,json,os,csv,bisect,numpy as np,logging,math
logging.disable(50);sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..'))
from datetime import date,timedelta
from multiprocessing import Pool
from cot_radar import stagionalita as S,conferme
D=os.environ.get('D1X','d1x/')   # storie giornaliere del ramo orari
M={'EUR':('099741','EURUSD.FOREX',0),'GBP':('096742','GBPUSD.FOREX',0),'AUD':('232741','AUDUSD.FOREX',0),'NZD':('112741','NZDUSD.FOREX',0),'JPY':('097741','USDJPY.FOREX',1),'CHF':('092741','USDCHF.FOREX',1),'CAD':('090741','USDCAD.FOREX',1),'MXN':('095741','USDMXN.FOREX',1),'GOLD':('088691','XAUUSD.FOREX',0),'SILVER':('084691','XAGUSD.FOREX',0),'SP500':('13874A','GSPC.INDX',0),'NASDAQ':('209742','NDX.INDX',0),'DOW':('124603','DJI.INDX',0),'NIKKEI':('240741','N225.INDX',0),'WTI':('067651','USO.US',0),'NATGAS':('023651','UNG.US',0),'COPPER':('085692','CPER.US',0),'CORN':('002602','CORN.US',0),'WHEAT':('001602','WEAT.US',0),'SOY':('005602','SOYB.US',0),'US10Y':('043602','IEF.US',0),'RUSSELL':('239742','IWM.US',0)}
C={}
for r in csv.DictReader(open(os.environ.get('COT','COT.csv'))):C.setdefault(r['cftc_contract_market_code'],[]).append(r)
def f(k):
    cod,fi,inv=M[k];L=C.get(cod)
    if not L:return k,None
    ser=[{'date':r['report_date_as_yyyy_mm_dd'][:10],'oi':float(r['open_interest_all'] or 0),'long':float(r['noncomm_positions_long_all']),'short':float(r['noncomm_positions_short_all'])} for r in L];ser=[dict(x,net=x['long']-x['short']) for x in sorted(ser,key=lambda x:x['date']) if x['oi']>0]
    j=json.load(open(D+fi+'.json'));d=j['d'] if isinstance(j,dict) else j
    s=S.Serie(sorted((r[0],(1/float(r[4]) if inv else float(r[4]))) for r in d if r and r[4] and r[4]>0));out=[]
    for d,sc in conferme.punteggi_storici(ser).items():
        if abs(sc)<conferme.NORMAL:continue
        g=date.fromisoformat(d)+timedelta(days=3)
        if g.isoformat()<s.d[0] or g.isoformat()>=s.d[-1]:continue
        st=S.finestra(s,g,prima_di=g.year,dettagli=False);r=S._rend(s,g.isoformat())
        if st is None or r is None:continue
        v=1 if sc>0 else -1;out.append((k,d,v,0 if not st['score'] else (1 if (st['score']>0)==(v>0) else -1),r*v,(1 if r*v>0 else 0)))
    return k,out
if __name__=='__main__':
    with Pool(2) as p:R=p.map(f,list(M),chunksize=1)
    print('senza dati',[k for k,o in R if not o]);A=[x for k,o in R if o for x in o];print('segnali',len(A),'dal',min(x[1] for x in A))
    ba={}
    for x in A:ba.setdefault((x[0],x[2]),[]).append(x[5])
    ba={k:np.mean(v) for k,v in ba.items()}
    for nome,c in(('favore',1),('neutra',0),('contraria',-1)):
        X=[x for x in A if x[3]==c];h=np.mean([x[5] for x in X]);b=np.mean([ba[x[0],x[2]] for x in X])
        g={}
        for x in X:g.setdefault(x[1][:4],[]).append(x[5]-ba[x[0],x[2]])
        z=np.array([np.mean(v) for v in g.values()]);print(f"{nome:10s} {len(X):5d} riuscite {100*h:.1f} | stesso mercato e verso senza filtro {100*b:.1f} | diff {100*(h-b):+.1f} t per anno {z.mean()/(z.std()/np.sqrt(len(z))):+.2f} | resa media {100*np.mean([x[4] for x in X]):+.2f}%")
