# -*- coding: utf-8 -*-
# v9.151 robustezza delle strategie promosse da studio_bande_momentum.py: costi doppi, risultato per anno e per mercato.
# USO: cambiare D con la cartella dei .csv.gz del ramo orari.
# robustezza delle promosse: per anno, per moneta, costi doppi
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import studio_bande_momentum as S
D=sys.argv[1] if len(sys.argv)>1 else 'dati_orari'
casi=[("Crypto","M2 Donchian 20g"),("Crypto","M2 Donchian 55g"),("Crypto","B1 compressione Bollinger q30"),("Crypto","M1 momentum 60g"),("Azioni (ETF)","B2 ritorno alla media k2.5"),("Azioni (ETF)","B2 ritorno alla media k2.0")]
res={}
for f in sorted(os.listdir(D)):
    sym=f[:-7];fam,costo=S.famiglia(sym)
    if fam not in ("Crypto","Azioni (ETF)"):continue
    B=S.giornaliere(os.path.join(D,f),sym)
    if len(B)<600:continue
    st=S.strategie(B)
    for fa,nome in casi:
        if fa!=fam:continue
        seg,usc,mx=st[nome]
        for k,c in (("costo",costo),("costo x2",costo*2)):
            for d,r in S.simula(B,seg,usc,c,mx):
                res.setdefault((nome,k),[]).append((d,sym.split('.')[0],r))
for (nome,k),L in sorted(res.items()):
    if k!="costo x2":continue
    fu=[r for d,s,r in L if d>=S.TAGLIO];x=S.riassunto(fu)
    print(f"{nome:32s} costi doppi fuori campione: n {x['n']} media {x['media']:+.3f} t {x['t']:.1f} PF {x['pf']:.2f}")
for (nome,k),L in sorted(res.items()):
    if k!="costo":continue
    print("\n"+nome)
    anni={}
    for d,s,r in L: anni.setdefault(d[:4],[]).append(r)
    print("  per anno:"," ".join(f"{a}:{sum(v)/len(v):+.2f}({len(v)})" for a,v in sorted(anni.items())))
    mon={}
    for d,s,r in L:
        if d>=S.TAGLIO: mon.setdefault(s,[]).append(r)
    print("  per mercato (fuori campione):"," ".join(f"{s}:{sum(v)/len(v):+.2f}" for s,v in sorted(mon.items())))
