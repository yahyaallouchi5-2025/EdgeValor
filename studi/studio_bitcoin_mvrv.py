# v9.802 (domanda di Ya, 02/01/2027) Bitcoin nell'Aggressivo anche con MVRV < 1 e prezzo sotto la media: +0,3 punti l'anno in tutti i periodi, ma su 4 episodi (2011, 2015, 2018, 2022).
# Troppo pochi per cambiare la regola: si riguarda al prossimo. USO python studi/studio_bitcoin_mvrv.py <cartella storico>
import sys,os,json,bisect;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import studio_bitcoin_quota as Q;P=Q.P
c0=sys.argv[1];px=P.prezzi(scarica=None,cartella=c0);P.CRESCITA_CALO.update(P.fasi_crescita(c0));P.INFL_SALE.update(P.fasi_inflazione(c0));px['SAT']=list(px['SPY']);fx,te=P.cambio_eur(c0),P.tassi_eur(c0);g=P.Griglia(px);gi=P.date_ribilancio(g)
S=json.load(open(c0+'/onchain.json'))['storia'];D=[x[0] for x in S];V=[x[3] for x in S]
def mv(d):
    i=bisect.bisect_left(D,d)-1;return V[i] if i>=0 else None
def piani(reg):
    out,prec={},None
    for i in gi:
        w,_,_=P.scegli(Q.profilo(.05),g,i,{});w=dict(w);m=mv(g.date[i]);q=.05*.85
        if reg(m) is True and 'BTC' not in w and g.date[i]>='2011-08':w['BTC']=q;w['CASH']=max(0,w.get('CASH',0)-q)
        if reg(m) is False and 'BTC' in w:w['CASH']=w.get('CASH',0)+w.pop('BTC')
        ins=frozenset(k for k in w if k!='CASH')
        if prec is None or ins!=prec or g.date[i][5:7] in P.TRIMESTRI:out[i]=w
        prec=ins
    return out
for n,r in(('tetto 5%, regola di oggi',lambda m:None),('+ entra anche con MVRV < 1',lambda m:True if m and m<1 else None),('+ MVRV < 1 entra, > 3 esce',lambda m:None if not m else True if m<1 else False if m>3 else None),('solo MVRV < 1 o trend, hold fino a 3',lambda m:None)):
    c,w,v=Q.simula(g,piani(r),gi[0],fx,te,.05);T,O,A,B=Q.mis(c,'2006','2099'),Q.mis(c,'2016','2099'),Q.mis(c,'2016','2020-12-31'),Q.mis(c,'2021','2099');print(f"{n:38s} tot {T['cagr']:.1f} {T['maxdd']:.1f} | 2016+ {O['cagr']:.1f} {O['maxdd']:.1f} | 2016-20 {A['cagr']:.1f} | 2021+ {B['cagr']:.1f}")
m1=[g.date[i] for i in gi if (mv(g.date[i]) or 9)<1];print('rotazioni con MVRV<1:',len(m1),sorted({x[:7] for x in m1}));print('oggi',V[-1],D[-1])
