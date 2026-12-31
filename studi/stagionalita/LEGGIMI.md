# Quanto valgono, fuori campione, le finestre stagionali e la tendenza (30/12/2026)

Domanda: quando il terminale dice "affidabile" su una finestra stagionale, l'anno dopo succede davvero?

## Metodo
- 78 mercati con almeno 10 anni di storia (senza crypto e VIX), ogni primo del mese dal 2010 a settembre 2026.
- A ogni data si usano SOLO i prezzi fino a quel giorno e si applicano le regole vere di `cot_radar/stagionale_curva.py`
  (il calcolo veloce di `studio.py` e' stato confrontato col modulo su 12 casi: identico in tutti).
- Poi si guarda che cosa ha fatto il prezzo nella finestra scelta, contro una data a caso dei 30 giorni con la stessa durata.

## Risultati
| | promesso (passato) | riuscite l'anno dopo | data a caso | guadagno in piu' promesso | ottenuto |
|---|---|---|---|---|---|
| finestra proposta dal terminale (la migliore tra 527), "affidabile" | 81% | **55%** | 52% | +1,99% | **+0,26%** |
| - obbligazioni | 82% | 59% | 49% | +1,06% | +0,28% |
| - settori USA | 82% | 60% | 55% | +2,31% | +0,50% |
| - borse | 82% | 57% | 55% | +2,48% | +0,33% |
| - cambi incrociati | 79% | 53% | 50% | +1,41% | +0,16% |
| - agricole | 81% | 53% | 50% | +2,71% | -0,10% |
| - solo con t oltre 3,5 | 88% | 58% | 54% | +2,24% | +0,41% |
| finestra fissa (prossime 4 settimane), "affidabile" | 77% | **54%** | 45% | +2,04% | +0,12% |

- L'etichetta "affidabile" compare nel **91%** dei casi: provando 527 finestre una bella si trova quasi sempre.
- Il vantaggio esiste ma e' circa un ottavo di quello che la scheda lascia capire. Piu' serio su obbligazioni e settori USA, nullo sulle agricole.
- Tendenza (`tendenza.js`): in **0 mercati su 89** la tendenza di oggi cambia in modo netto la probabilita' di salire nelle 4 settimane dopo.
  (contando tutte le giornate in salita e tutte quelle in discesa: 1 mercato su 89 per parte, meno di quanti ne darebbe il caso).
  Cambia pero' il rischio: in discesa il drawdown di 1 caso su 10 e' piu' ampio del 14% nel mercato tipico e di oltre il 25% in 1 mercato su 3.

## Dove si usa
L'Agente (`S.provaStag` in `web/agente/2_sapere.js`, `dopo` in `3_ragiona.js`) accompagna ogni effetto stagionale con questi numeri e ogni analisi con
"che cosa e' successo dopo" e il drawdown di 1 caso su 10. La scheda Stagionalita' del sito NON e' stata cambiata: la proposta e' nella relazione a Ya.

## Ricalcolo del 31/12/2026 (v9.741): perche' l'etichetta e' "Regolare" e non piu' "Affidabile"
- Regole piu' severe non bastano: con t oltre 3, 3,5, 4 o 5, quota oltre l'80-90% o accordo tra 10, 15 e 20 anni, il vantaggio su una data a caso resta
  tra 2 e 4 punti in entrambe le meta' (2010-2018 e 2019-2026). Nessuna soglia separa finestre buone e meno buone.
- Le obbligazioni sembravano l'eccezione (+12,8 e +9,0 punti): era la CEDOLA. I prezzi degli ETF non la contengono e scendono il primo giorno di ogni mese
  (SHY -0,12%, LQD -0,27%, HYG -0,37%). Con la cedola stimata riaggiunta (`cedole.py`) il vantaggio scende a +6,0 e +2,8. Stessa correzione ai dividendi dei settori.
- Numeri mostrati nella scheda, "Confermata l'anno dopo" (riuscite su 100 / data a caso): cambi 52/50, borse 58/55, settori USA 60/56, obbligazioni 56/52,
  materie prime 51/51. In tutto 54/52 su 21.910 finestre e 78 mercati. Crypto e VIX: fuori dallo studio, nessun numero.
- APERTO: gli ETF obbligazionari nella scheda usano prezzi senza cedole; per averli servono le date di stacco dal fornitore.
