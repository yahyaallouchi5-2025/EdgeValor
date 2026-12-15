# 18 Trading Champions (Gettess): "giorno esterno ampio che chiude sui minimi: se il giorno dopo il mercato sale, comprare".
# Giornaliere OHLC (88 strumenti, 2023-2026). Evento: massimo > massimo di ieri, minimo < minimo di ieri, range >= 1,5x media 20 gg,
# chiusura nel 25% basso del range. Ingresso: chiusura del giorno dopo SE chiude sopra la chiusura dell'evento. Rendimento a 1, 3, 5 gg.
# Confronto: stesso ingresso in un giorno qualsiasi che chiude in rialzo. Anche il caso speculare (chiude sui massimi, giorno dopo in calo).
import json,glob,statistics as st,math
ev={1:[],3:[],5:[]};bs={1:[],3:[],5:[]};evs={1:[],3:[],5:[]};bss={1:[],3:[],5:[]}
for f in glob.glob('studi/dati_d1/*.json'):
    B=[x for x in json.load(open(f))['d'] if x[4]]
    n=len(B)
    for i in range(21,n-7):
        o,h,l,c=B[i][1],B[i][2],B[i][3],B[i][4];rg=h-l;mr=st.mean(B[k][2]-B[k][3] for k in range(i-20,i))
        if rg<=0:continue
        fut=lambda k:math.log(B[i+1+k][4]/B[i+1][4])
        su=B[i+1][4]>c;giu=B[i+1][4]<c
        out=h>B[i-1][2] and l<B[i-1][3] and rg>=1.5*mr
        for k in(1,3,5):
            if su:bs[k].append(fut(k))
            if giu:bss[k].append(-fut(k))
            if out and (c-l)/rg<=.25 and su:ev[k].append(fut(k))
            if out and (h-c)/rg<=.25 and giu:evs[k].append(-fut(k))
for nome,E,Bv in(("sui minimi, poi rialzo -> long",ev,bs),("sui massimi, poi ribasso -> short",evs,bss)):
    print(nome)
    for k in(1,3,5):
        e=E[k];t=(st.mean(e)-st.mean(Bv[k]))/(st.pstdev(e)/math.sqrt(len(e)))
        print(f"  a {k} gg: evento {st.mean(e)*100:+.2f}% (n {len(e)}, vinte {100*sum(x>0 for x in e)/len(e):.0f}%) | giorno qualsiasi {st.mean(Bv[k])*100:+.2f}% | t {t:+.1f}")
