# Studio: quale indicatore è più adatto a ogni mercato (30/12/2026)

Risponde alla domanda di Ya: *"quale indicatore è più ideale da usare per questo asset? ciclo, momentum, divergenza, detrend, volumi, range, pivot, stagionalità come filtro"*. Il risultato è `web/agente/indicatori.json`, letto dall'Agente (`web/agente/3g_laboratorio.js`, funzioni `adatto` e `generale`).

## Come si rifà
Dati: ramo `orari` (`pubblico/d1`, `pubblico/d1x`, orarie `h1`) e ramo `azioni` (`lunghi`), scaricati in una cartella indicata da `STORIE`.

```
python3 giornaliere.py                                   # cambi: giornaliere vere dalle orarie (chiusura alle 17 di New York)
node studio.js <cartella risultati>                      # 1. ogni regola su ogni mercato, scelta prima, controllo dopo
node studio2.js <cartella risultati> gruppi.json         # 2. gruppi di mercati simili, stagionalità come filtro
node studio3.js titoli.json 0 2 az0.json                 # 3. 300 azioni americane, in due metà
node studio3.js titoli.json 1 2 az1.json
python3 compila.py <cartella risultati> gruppi.json az0.json az1.json            # primo giro: scrive /tmp/compila_grezzo.json
node studio4.js /tmp/compila_grezzo.json titoli.json soldi.json                  # 4. le regole che hanno retto, in soldi
python3 compila.py <cartella risultati> gruppi.json az0.json az1.json soldi.json # secondo giro: file finale
node originali.js                                        # i due indicatori disegnati da EdgeValor
node -e 'const {R}=require("./regole.js"),o={};for(const q of R)o[q.k]={id:q.g.id,v:q.g.v,fam:q.fam};require("fs").writeFileSync("regole_elenco.json",JSON.stringify(o))'
```

## Regole del gioco
- 344 regole (306 senza volumi), 8 uscite, costi inclusi, 113 mercati e 300 azioni.
- Il primo periodo sceglie, il secondo controlla. Taglio: crypto 2021, azioni 2018, gli altri 2016.
- "Battere il caso" = rendere più di un ingresso a caso sullo stesso mercato, stesso verso e stessa durata.
- **In soldi**: una regola si consiglia solo se è anche in guadagno, tolti i costi, su almeno 6 mercati su 10 in tutti e due i periodi.
- Affidabilità 0-100 (50 = una moneta): stima bayesiana corretta su quello che è successo davvero nel secondo periodo (tabella `cal`).

## Cosa è venuto fuori
| Gruppo | Le 20 regole migliori di prima battono il caso anche dopo | Regola che ha retto |
|---|---|---|
| Azioni americane | 70 volte su 100 | CMO di Chande 14, solo acquisti: in guadagno su 255 titoli su 300, +6,2% l'anno (titolo fermo +10,3%), drawdown 40% (50%), 38% del tempo a mercato |
| Crypto | 68 su 100 | Nastro di medie, uscita dopo 40 giorni: 24 su 26 battono il caso, 16 su 26 in guadagno, +8,7% l'anno (mercato −16,7%), drawdown 83% (93%) |
| Cambi incrociati | 67 su 100 | CMO di Chande 28, uscita dopo 20 giorni: 15 su 21 in guadagno, +0,3% l'anno, drawdown 8% |
| Indici, metalli, materie prime, cambi principali, obbligazioni | da 28 a 49 su 100 | nessuna |

- Scegliere l'indicatore migliore del passato su **un mercato solo** non funziona: dopo ha battuto il caso 46 volte su 86.
- Sulle azioni le vendite allo scoperto cancellano il vantaggio: con i soli acquisti le stesse 28 regole passano dal 44% all'85% di titoli in guadagno, il drawdown tipico da 62% a 41%.
- Sulle crypto oscillatori, divergenze e figure di candele fanno peggio del caso.
- La stagionalità come filtro aiuta sui cambi principali (9 famiglie su 10) e sulle materie prime (9 su 10), non sulle crypto (3 su 10).

## Limiti da ricordare
- Le azioni sono quelle quotate oggi: chi è uscito dalla borsa manca, quindi i risultati veri sono un po' più bassi.
- Aperture non vere alla fonte su argento a pronti, S&P 500, Nasdaq, Dow, STOXX 50 e FTSE: si usano SLV, SPY, QQQ, DIA oppure l'ingresso alla chiusura del giorno dopo (`storie.js`, `ingresso`). Con le aperture finte la tendenza sull'argento sembrava rendere +0,6 di rapporto l'anno: era falso.
- Volumi: solo 2 anni di storia sui titoli, quindi fuori dallo studio.
