/* ---------- 39_novita.js - v7.94 NOVITA' DELLA PIATTAFORMA (voce "Novita'" nel Profilo) ----------
   Elenco delle novita' scritto a mano qui sotto (NOVITA): la piu' recente PRIMA. Ogni voce = {d: data, t: titolo,
   x: una riga di spiegazione, s: scheda da aprire (facoltativa), p: true se e' Premium}.
   - un PALLINO sulla voce "Novita'" e sul pulsante "Profilo" quando c'e' qualcosa che l'utente non ha ancora visto
     (si ricorda nel browser la data dell'ultima novita' vista: localStorage "ebNovita");
   - toccando la voce si apre una finestra con le ultime 5 novita'; "Vai" apre la scheda giusta.
   Niente dati da server: le novita' escono con la versione del sito che le contiene.
   DEBUG: F12 -> Console -> localStorage.removeItem("ebNovita") fa ricomparire il pallino. */
(function(){try{
 const NOVITA=[
  // v8.64 regola di Ya (21/11/2026): ogni scheda lavorata va nelle novita' con un messaggio semplice "Aggiornamento scheda X"
  // v8.73 d con l'ora ("AAAA-MM-GGTHH"): una seconda novita' nello stesso giorno risulta nuova anche per chi ha visto la prima
  {d:"2026-12-07T01",t:"Portafogli: tutto in euro",x:"Ultimi 12 mesi, mese in corso e risultati delle rotazioni ora usano la stessa misura dei numeri principali: euro, costi inclusi, confronto con l'S&P 500 in euro.",s:"port"},
  {d:"2026-12-07T00",t:"Dashboard: portafogli in un grafico",x:"Un solo grafico con l'andamento dei tre portafogli e la tabella delle metriche: tocca una riga per aprire il portafoglio.",s:"sig",q:"#pdash"},
  {d:"2026-12-06T23",t:"Confronto dei 3 profili per anno",x:"Mesi da gennaio a dicembre, totale dell'anno che si aggiorna a ogni mese chiuso e test fuori campione dal 2016. Tocca un mese negativo per vedere il perché.",s:"port",q:"#port .pcfa"},
  {d:"2026-12-06T22",t:"Novità dalla campanella in ogni scheda",x:"La campanella in alto apre e chiude le novità anche da Portafogli, Azionario e Mercati."},
  {d:"2026-12-06T21",t:"Dashboard: portafogli visibili a tutti",x:"I tre portafogli con l'andamento dal registro e il drawdown si vedono anche con Basic.",s:"sig",q:"#pdash"},
  {d:"2026-12-06T20",t:"Azioni scelte a pagine",x:"Nel portafoglio le azioni scelte si sfogliano 5 alla volta (1–5, 6–10…) senza allungare la scheda.",s:"port",q:"#port .paz-sw"},
  {d:"2026-12-06T19",t:"Portafogli: colonne allineate",x:"Da comprare e resta sul conto in fondo alla lista; a destra rischio e andamento del mese; sotto come comprare e costi del broker.",s:"port",q:"#port .pesec-in"},
  {d:"2026-12-06T18",t:"Grafico: il tuo profilo si apre da solo",x:"Il grafico carica l'ultimo profilo salvato, anche su un altro dispositivo. Il nome è accanto al dischetto: toccalo per cambiare profilo.",s:"sig",fn:"ebNovProfili"},
  {d:"2026-12-07T12",t:"Quadro economico: curva dei titoli di Stato per 6 economie",x:"Nel dettaglio di ogni economia: rendimento a 10 anni meno tasso a 3 mesi, 1 anno fa, grafico a 5 anni e ultima inversione.",s:"sig",q:"#quadro"},
  {d:"2026-12-07T11",t:"PDF del portafoglio come la pagina",x:"In alto il tuo capitale e il valore di oggi, il grafico in euro con il riferimento (periodo scelto nella pagina), i 4 numeri con l'S&P 500, gli ultimi 12 mesi e il mese in corso.",s:"port",q:"#port .phero .pdfbtn"},
  {d:"2026-12-07T10",t:"Liquidità: XEON o conto del broker",x:"Nella (i) della Liquidità: quanto rende oggi (tasso BCE sui depositi) e quando conviene lasciarla sul conto.",s:"port",q:"#port .prow .pmot"},
  {d:"2026-12-07T08",t:"Rotazioni: dettaglio del mese per categoria",x:"Per ogni mese chiuso: rendimento di azionario, obbligazionario, materie prime, crypto e liquidità, con i mercati che c'erano e il loro rendimento.",s:"port",q:"#port .pdet"},
  {d:"2026-12-06T23",t:"Magnifiche 7 allineate",x:"Su PC la riga dei pesi è alla stessa altezza di «Le 7 spiegano…»; i selettori indice e periodo hanno la stessa larghezza.",s:"azioni",q:"#azioni .m7leg"},
  {d:"2026-12-06T22",t:"Magnifiche 7 sul telefono",x:"La più forte delle 7 (classifica a 1 mese e 12 mesi) è in prima riga, larga: nessuno spazio vuoto.",s:"azioni",q:"#azioni .m7grid"},
  {d:"2026-12-06T17",t:"Alert solo nel grafico",x:"Avvisi arrivati, alert attivi e storico si aprono dal pulsante Alert del grafico, con il numero dei non letti. La campanella in alto mostra le Novità.",s:"sig",fn:"ebNovAlert"},
  {d:"2026-12-06T16",t:"Azionario: colonna Forza intera sul telefono",x:"La classifica mostra per intero numero, titolo e Forza; il numero dei titoli sta accanto al nome del settore.",s:"azioni",q:"#azioni .azclt"},
  {d:"2026-12-06T15",t:"Portafogli: Esecuzione del mese",x:"Ordini del mese ed esposizione al dollaro in una card a destra della composizione, sotto il rischio.",s:"port",q:"#port .pesec"},
  {d:"2026-12-06T14",t:"Rotazioni: grafico in ogni mese",x:"Ogni rotazione mostra accanto il grafico del portafoglio contro l'S&P 500 in quel periodo. Tocca il grafico per ingrandirlo.",s:"port",q:"#port .pmcr-cg"},
  {d:"2026-12-06T13",t:"Portafogli: il tuo capitale nella testata",x:"Tocca la cifra di partenza in alto e scrivi il tuo capitale: valore finale, grafico e importi si ricalcolano.",s:"port",q:"#port .phcap"},
  {d:"2026-12-06T12",t:"Portafogli: nuova testata",x:"In alto il valore di 10.000 € dal 2006 con il grafico (1 anno, 5 anni, dal 2016, tutto) confrontato con il riferimento del profilo, i numeri chiave accanto all'S&P 500, gli ultimi 12 mesi e il mese in corso in una riga.",s:"port",q:"#port .phbig"},
  {d:"2026-12-06T11",t:"Grafico: cambia mercato senza uscire",x:"Tocca il nome dello strumento in alto nel grafico (o inizia a scrivere sulla tastiera): cerchi per nome o sigla, ad esempio «eu» per le coppie in euro. Ogni riga dice se il grafico è EdgeValor o TradingView.",s:"sig",fn:"ebNovSelettore"},
  {d:"2026-12-06T10",t:"Grafico: linee del report COT e salvataggio visibile",x:"Le linee tratteggiate bianche del report COT compaiono anche nel giornaliero (nel settimanale e nel mensile solo l'ultimo report). Il pulsante del profilo mostra «Salvataggio…» e poi «Salvato»; un clic salva subito.",s:"sig",fn:"ebNovProfili"},
  {d:"2026-12-06T08",t:"Report COT: Comprano e Vendono",x:"In alto due card: quanti mercati hanno punteggio COT da +15 in su (verde) e da −15 in giù (rosso), con i 5 più forti di ciascun lato.",s:"assets",q:"#ctesta .chdue"},
  {d:"2026-12-06T07",t:"Spiegazioni (i) con i criteri di calcolo",x:"Ogni (i) dice con quale dato, su quale periodo e con quale soglia è calcolato il numero. Esempio: Notizie, moltiplicatore sull'ora dell'annuncio contro la mediana dei 30 giorni prima.",s:"sig",q:"#settimana .info"},
  {d:"2026-12-06T06",t:"Tutorial al primo accesso",x:"Tre passi: installa l'app, accendi le notifiche, trova gli alert di mercato..",s:"sig",fn:"ebNovApp"},
  {d:"2026-12-06T05",t:"Alert di mercato sul telefono",x:"Nel Profilo, voce «Alert di mercato»: cambio di fase dell'economia, VIX sopra 25 e sotto 20, novità sugli strumenti della tua watchlist (segnali COT, Forza delle azioni, insider), rotazione dei portafogli. Ognuno si accende e si spegne.",s:"sig",fn:"ebNovMercato"},
  {d:"2026-12-06T04",t:"Installa EdgeValor sul telefono",x:"Passi per iPhone e Android: si apre come un'app e ricevi gli alert.",s:"sig",fn:"ebNovApp"},
  {d:"2026-12-06T03",t:"Volatilità e rischio",x:"Rendimento composto, costo della volatilità e drawdown massimo degli ultimi anni su 6 mercati, più il movimento atteso dal VIX.",s:"volat",q:"#vlrischio"},
  {d:"2026-12-06T02",t:"Paesi: filtri più compatti",x:"Da telefono gruppi, filtri e ordinamento stanno su righe singole che scorrono col dito.",s:"sig",q:"#pefiltri"},
  {d:"2026-12-06T01",t:"Azionario: acquisti di gruppo degli insider",x:"Titoli USA dove almeno 2 dirigenti o consiglieri hanno comprato azioni con soldi propri negli ultimi 90 giorni, con il prezzo rispetto al primo acquisto.",s:"azioni",q:"[data-ig] .ig"},
  {d:"2026-12-06T09",t:"Dashboard: prossimi dati ad alto impatto",x:"Tutti i dati ad alto impatto dei prossimi 7 giorni in una sola card, in ordine di data: valuta, categoria (Politica monetaria, Inflazione, Lavoro, Crescita), conto alla rovescia, stima e precedente. Frecce o scorrimento col dito per passare da uno all'altro.",s:"sig",q:"#kpis .kz4"},
  {d:"2026-12-06T00",t:"Dashboard: card più chiare",x:"Concentrazione delle posizioni con nome intero e lato (long o short estremo). Clima del mercato: solo la lancetta.",s:"sig",q:"#kpis .kz1"},
  {d:"2026-12-05T23",t:"Grafico: fuso orario a scelta",x:"Tocca l'orologio in basso a destra per scegliere il fuso (Roma, Casablanca, Dubai, New York e altri). Cambiano gli orari, le candele restano quelle del mercato.",s:"sig",fn:"ebNovOrologio"},
  {d:"2026-12-05T22",t:"Grafico: profilo sempre salvato",x:"Il pulsante Profilo in alto salva e carica disegni, indicatori e impostazioni. Il profilo attivo si aggiorna da solo a ogni modifica.",s:"sig",fn:"ebNovProfili"},
  {d:"2026-12-05T22",t:"Forex: candele a 4 ore come TradingView",x:"Le candele a 4 ore di valute e metalli partono dalla sessione delle 17:00 di New York, come su TradingView.",s:"sig",fn:"ebNovOrologio"},
  {d:"2026-12-05T21",t:"Grafico: disegni salvati nel tuo account",x:"I disegni di ogni strumento si ritrovano su telefono e PC. Un profilo con nome salva anche i disegni dello strumento aperto.",s:"sig",fn:"ebNovDisegno"},
  {d:"2026-12-05T20",t:"Grafico a schermo intero: prezzo in diretta e alert",x:"A schermo intero il prezzo resta in diretta e il «+» sul prezzo aggiunge alert e linee.",s:"sig",fn:"ebNovNome"},
  {d:"2026-12-05T19",t:"Grafico: nome dello strumento a schermo intero",x:"A schermo intero il nome dello strumento resta in alto a sinistra, prima della legenda.",s:"sig",fn:"ebNovNome"},
  {d:"2026-12-05T18",t:"Grafico: orologio con fuso e prezzo sempre aggiornato",x:"In basso a destra l'ora del tuo dispositivo con i secondi e il fuso (UTC). Gli orari delle candele seguono il tuo fuso. Il prezzo della candela in corso resta aggiornato anche nel fine settimana sulle crypto.",s:"sig",fn:"ebNovOrologio"},
  {d:"2026-12-05T17",t:"Barra del disegno spostabile",x:"Nel grafico la barra degli strumenti di disegno galleggia sopra le candele, su PC e telefono: trascinala dai sei puntini, un tocco sui puntini la chiude o la riapre.",s:"sig",fn:"ebNovDisegno"},
  {d:"2026-12-05T16",t:"Assistenza più semplice",x:"La finestra Assistenza è più ordinata: scegli il tipo di richiesta, tocca una voce e scrivi. Ti rispondiamo all'email del tuo account.",q:"#fbapri"},
  {d:"2026-12-05T15",t:"Grafico a schermo intero sul telefono",x:"A schermo intero il grafico usa tutto lo schermo. La barra degli strumenti di disegno si sposta trascinando i sei puntini; un tocco sui puntini la chiude o la riapre.",s:"sig",fn:"ebNovDisegno"},
  {d:"2026-12-05T14",t:"Alert in primo piano",x:"Quando un alert scatta compare un riquadro in alto, in qualsiasi scheda, e resta finché lo chiudi. Da lì apri il grafico con un tocco. Il controllo usa il prezzo in tempo reale.",s:"sig",fn:"ebNovAlert",p:true},
  {d:"2026-12-05T13",t:"Spiegazioni (i) sempre dentro lo schermo",x:"Ogni (i) si apre intera, allineata alla sua card, su telefono e PC. In Macro ogni indicatore ha la sua spiegazione in parole semplici.",s:"mkt",q:".mdrv"},
  {d:"2026-12-05T11",s:"sig",fn:"ebNovProfili",t:"Grafico: profili salvati, alert dal mirino, barra regolabile",x:"Il grafico si apre pulito: scegli indicatori e colori e salvali come profilo con un nome (ingranaggio). Tocca un prezzo e poi + per creare un alert su quel livello. Da PC trascina il bordo della barra laterale per allargarla.",p:true},
  {d:"2026-12-04T23:10",t:"Alert di prezzo e notifiche",x:"Nel grafico di un mercato tocca Alert: scegli il livello e ricevi l'avviso nella campanella, per email e sul telefono. Ricevi anche i dati macro in arrivo e le mosse dei grandi investitori sui titoli della tua lista.",s:"sig",fn:"ebNovAlert",p:true},
  {d:"2026-12-04T23",t:"Tutte le criptovalute nel grafico",x:"Cerca una moneta (es. NEAR, Solana) dalla ricerca in alto: si apre il grafico a candele con il profilo, chi c'è dietro e i massimi e minimi storici.",s:"btc",pre:"ebApriRicerca",q:".sqwrap .scerca,.hdcerca .scerca"},
  {d:"2026-12-04T19",t:"Bussola macro di Bitcoin più chiara",x:"La stagionalità del mese affianca i tre fattori macro. Sotto, cosa ha fatto Bitcoin il mese dopo quando il quadro era come oggi.",s:"btc",q:".bmsez"},
  {d:"2026-12-04T18",t:"Grandi investitori più leggibili",x:"Barre in verde per le posizioni comprate, in rosso per quelle ridotte, in blu per quelle invariate. Ogni riquadro indica il periodo a cui si riferisce.",s:"azioni",q:".gi-tit"},
  {d:"2026-12-04T17",t:"Nuove card in Dashboard",x:"Concentrazione delle posizioni: i mercati con il posizionamento agli estremi dei 3 anni. Prossimo dato ad alto impatto con conto alla rovescia e reazione storica. Il conto alla rovescia del COT è nella scheda Report COT.",s:"sig",q:"#kpis .kz1"},
 {d:"2026-12-04T16",t:"I portafogli in Dashboard",x:"In cima alla Dashboard i tre portafogli giorno per giorno dal registro, in euro con i costi, e il drawdown massimo. In alto la campanella delle novità.",s:"port",q:"#pdash"},
 {d:"2026-12-04T13",t:"Grandi investitori",x:"Nella scheda Azionario i portafogli di Buffett, Ackman, Dalio e altri 10 grandi investitori, dai moduli ufficiali SEC: posizioni, cosa hanno comprato e venduto nel trimestre e le mosse degli ultimi giorni.",s:"azioni",q:"[data-gi]"},
 {d:"2026-12-04T00",t:"Grafico e Lettura di oggi rinnovati",x:"Timeframe mensile, settimanale e orario, scala e zoom come le piattaforme professionali, frecce della legenda cliccabili, posizioni sul grafico, livelli 55 giorni e Dollaro. Nuovi mercati: VIX, DXY, Treasury, platino e palladio. Lettura di oggi con le ciambelle.",s:"sig"},
 {d:"2026-12-03T23",t:"Nuovi prezzi Premium",x:"Premium a 12,90 € al mese o 99 € l'anno (8,25 € al mese). Chi è già abbonato mantiene il suo prezzo.",s:""},
  {d:"2026-12-03T22",t:"Etichette più professionali",x:"Al posto di «forte» ora si legge «Pressione al rialzo», «Pressione al ribasso», «Pressione in acquisto» e «Pressione in vendita». Pillole dei segnali allineate.",s:"sig",q:"#scr"},
  {d:"2026-12-03T19",t:"Grafico più pulito",x:"Tolto l'indicatore Svolta confermata. Per gli abbonati Premium le candele H1 e H4 arrivano fino all'ora in corso.",s:"sig"},
  {d:"2026-12-03T17",t:"Treasury coperti dal cambio",x:"Da gennaio i Treasury 10 anni del modello passano alla classe EUR Hedged: meno oscillazioni dovute al dollaro. Chi ha già l'ETF attuale lo tiene.",s:"port"},
  {d:"2026-12-03T16",t:"Prezzi in tempo reale",x:"Per gli abbonati Premium i prezzi di grafici e Segnali attivi si muovono in diretta. Fuori orario compare «Mercato chiuso»; le crypto restano sempre aperte.",s:"sig",q:"#scr"},
  {d:"2026-12-03T10",t:"Portafogli senza doppioni",x:"Tolti il Simulatore e la colonna S&P dei mesi live: il confronto con l'S&P 500 resta in alto e nel grafico.",s:"port"},
  {d:"2026-12-02T20",t:"Portafogli più snelli",x:"Tolta la tabella dei risultati per periodo: rendimento e drawdown di ogni fase restano nel grafico.",s:"port"},
  {d:"2026-12-02T18",t:"La settimana, rischio a leva e novità della lista",x:"In Dashboard il riepilogo della settimana per Forex, Oro, Indici e Crypto; nel grafico il calcolo di stop, leva e controvalore; nella tua lista cosa è cambiato dall'ultima visita.",s:"sig"},
  {d:"2026-12-02T14",t:"Tema nero grafite e Report COT a gruppi",x:"Colori più scuri e riposanti; nel Report COT gli strumenti sono raccolti per settore; sul telefono la Dashboard è più compatta.",s:"assets",q:"#alist"},
  {d:"2026-12-02T13",t:"Report COT, Crypto e Paesi per tutti",x:"Il report COT, la tabella delle criptovalute e quella completa dei Paesi sono aperti anche nel piano Basic.",s:"assets",q:"#pegrid"},
  {d:"2026-12-02T00",t:"Capitale minimo 10.000 € e questionario più chiaro",x:"Il questionario parte da 10.000 €, l'orizzonte ha 4 fasce con la quota di periodi in perdita e accanto al rendimento medio c'è quello fuori campione.",s:"port",q:".ptest-apri"},
  {d:"2026-12-02T00",t:"Acquisto diretto nel Portafoglio del mese",x:"Le quote da comprare sono sulla riga di ogni mercato; istruzioni e costi del broker in fondo, richiudibili.",s:"port",q:".pcomp"},
  {d:"2026-12-02T12",t:"Correzione Portafogli",x:"Il giorno della rotazione, dalle 09:00 il mese risulta in corso e il conto alla rovescia punta alla rotazione successiva.",s:"port"},
  {d:"2026-12-02T10",t:"Notizie essenziali",x:"Per ogni mercato le notizie che lo muovono di più, con il moltiplicatore sull'ora dell'annuncio e la prossima uscita.",s:"notizie",p:true},
  {d:"2026-12-02T09",t:"Mercati più snello",x:"Tolta la scheda Calendario: i dati macro della settimana restano nella Dashboard, la data dei conti nella scheda del titolo.",s:"mercati"},
  {d:"2026-12-02T08",t:"Linguaggio dei segnali",x:"Nella scheda Live si parla di segnali COT, non di trade; Commercials e speculatori puntano al rialzo o al ribasso.",s:"verifica"},
  {d:"2026-12-02T07",t:"Live: segnali COT, non guadagni",x:"La scheda mostra quanti segnali COT sono stati registrati e quanto il prezzo si è mosso verso la direzione degli speculatori e contro.",s:"verifica"},
  {d:"2026-12-02T06",t:"Grafici completi da sinistra a destra",x:"Candele, posizione degli speculatori, COT Index e correlazioni partono tutti dalla stessa candela.",s:"sig",fn:"ebNovIndicatori"},
  {d:"2026-12-02T05",t:"Ricerca più precisa",x:"Nella ricerca XAU/USD e XAG/USD compaiono tra i Metalli, non più tra le valute."},
  {d:"2026-12-02T04",t:"Portafogli più snelli",x:"Tolte le sezioni «Quanto resta dopo le tasse» e «Rischio e costi a confronto».",s:"port"},
  {d:"2026-12-02T03",t:"Oro e argento spot",x:"XAU/USD e XAG/USD hanno il grafico EdgeValor con candele giornaliere, fasce degli speculatori e indicatori.",s:"sig",fn:"ebNovIndicatori"},
  {d:"2026-12-02T02",t:"Pannello del grafico più chiaro",x:"Commercials con il loro COT Index, storico con gli anni dei segnali e flussi di 26 settimane più grandi, con data e variazione al passaggio sulle barre.",s:"sig",fn:"ebNovIndicatori"},
  {d:"2026-12-02T01",t:"Screener nell'Azionario",x:"Il pulsante Filtri sopra la classifica seleziona i titoli per trend, forza, dividendo, distanza dal massimo e rendimento a 1 anno.",s:"azioni",p:true,q:".azfb"},
  {d:"2026-12-02T00",t:"ATR dei titoli più preciso",x:"L'ATR nella scheda del titolo ora usa massimo e minimo di ogni giorno: stesso calcolo di TradingView.",s:"azioni"},
  {d:"2026-12-01T23",t:"Impostazioni del grafico personalizzabili",x:"Con l'ingranaggio accanto a Indicatori scegli tipo di grafico, colori delle candele, sfondo, griglia e mirino, come su TradingView.",s:"sig",fn:"ebNovIndicatori"},
  {d:"2026-12-01T21",t:"Svolta confermata e grafico a 4 ore",x:"Sul grafico giornaliero ▼ e ▲ segnano le svolte confermate: COT all'estremo e prezzo oltre la media a 10 settimane. Nuovo timeframe a 4 ore.",s:"sig",fn:"ebNovIndicatori"},
  {d:"2026-12-01T19",t:"Portafogli più ordinati",x:"La scelta del portafoglio è in cima alla pagina; tolto il riquadro della rotazione, già indicata dal conto alla rovescia.",s:"port",q:".pseg"},
  {d:"2026-12-01T18",t:"Grafico del Live",x:"Nello Storico, la vista Live mostra il portafoglio e l'S&P 500 giorno per giorno dall'avvio, sopra la tabella dei mesi.",s:"port",q:".pper"},
  {d:"2026-12-01T16",t:"Conto alla rovescia sempre attivo",x:"Nel giorno di rotazione, dalle 09:00 il conto alla rovescia passa subito alla rotazione successiva.",s:"port",q:".pcount"},
  {d:"2026-12-01T14",t:"Fascia e rettangolo più chiari",x:"Il prezzo alto compare in alto e quello basso in basso; la % segue il verso del disegno: verso il basso è negativa.",s:"sig",fn:"ebNovDisegno"},
  {d:"2026-12-01T12",t:"Menu Indicatori",x:"Un solo pulsante Indicatori apre l'elenco da accendere o spegnere e i filtri delle notizie: il grafico ha più spazio.",s:"sig",fn:"ebNovIndicatori"},
  {d:"2026-12-01T06",t:"Disegna sul grafico",fn:"ebNovDisegno",x:"Linee orizzontali e verticali, tendenza, fascia di prezzo, rettangolo, Fibonacci e misura, con colori a scelta. Da telefono a schermo intero.",s:"sig"},
  {d:"2026-12-01T05",t:"Segnali attivi più ordinati",x:"Su PC le colonne della tabella sono distribuite su tutta la larghezza, con le intestazioni allineate ai valori.",s:"sig",q:"#scr"},
  {d:"2026-12-01T04",t:"Borsa di Milano in tempo reale",x:"Nell'Azionario i 40 titoli di Milano e il FTSE MIB si aggiornano a borsa aperta, con circa 15 minuti di ritardo.",s:"azioni",q:".azidx"},
  {d:"2026-12-01T03",t:"Spiegazioni brevi ovunque",x:"Anche Azionario, Crypto, Grafico, Stagionalità, Notizie e Report COT: testi in pagina di una riga, spiegazioni in 1-2 righe nelle (i).",s:"sig",q:"#scr .scrh .info"},
  {d:"2026-12-01T02",t:"Notizie sul grafico più chiare",fn:"ebNovIndicatori",x:"Sigle con il paese (es. Disoc. US, CPI CH), le notizie in arrivo con la data, e i filtri accesi con il pallino pieno.",s:"sig"},
  {d:"2026-12-01T01",t:"Indici in tempo reale",x:"Nell'Azionario le card di S&P 500, Nasdaq-100, FTSE MIB, DAX 40 ed Euro Stoxx 50 si aggiornano a borsa aperta, con circa 15 minuti di ritardo.",s:"azioni",q:".azidx"},
  {d:"2026-12-01T00",t:"Registro live",x:"Nello Storico di ogni portafoglio, la vista Live mostra i mesi seguiti dal vivo: risultato, drawdown e S&P 500.",s:"port",p:true,q:".pper"},
  {d:"2026-11-30T23",t:"Spiegazioni più brevi",x:"Le (i) di Dashboard, Portafogli, Macro, Calendario e Volatilità ora dicono in 1-2 righe cos'è il dato e come si legge.",s:"sig"},
  {d:"2026-11-30T22",t:"Dashboard più corta",x:"La tabella Paesi mostra i primi 5: gli altri con Mostra tutti.",s:"sig",q:"#peblocco"},
  {d:"2026-11-30T21",t:"Acquisti e vendite record",x:"Il bollino Affollato diventa Acquisti record o Vendite record (3 anni): COT Index a 95 o più, o a 5 o meno.",s:"assets",q:"#ctesta"},
  {d:"2026-11-30T20",t:"Quadro economico in parole semplici",x:"Dentro ogni fase una riga semplice (es. Economia in crescita, prezzi calmi) e lo stato dei prezzi senza termini tecnici.",s:"sig",q:"#quadro"},
  {d:"2026-11-30T19",t:"Report COT più pulito",x:"In cima resta solo la frase su dove scommettono i grandi investitori: le due liste ripetevano le card qui sotto.",s:"assets",q:"#ctesta"},
  {d:"2026-11-30T18",t:"Dashboard: screener dei segnali",x:"Tutti i segnali attivi in una sola tabella, dal più forte, con i filtri per famiglia. Tocca una riga per il grafico.",s:"sig",q:"#scr"},
  {d:"2026-11-30T17",t:"Una sola ricerca",x:"Nel menu del telefono resta un solo campo di ricerca. La stellina accanto a ogni risultato lo aggiunge alla watchlist.",s:"sig",pre:"ebApriRicerca",q:".sqwrap .scerca,.hdcerca .scerca"},
  {d:"2026-11-30T16",t:"Grafici più chiari",x:"Tolto il pulsante Future: le notizie in arrivo restano sempre sul grafico, con la linea tratteggiata.",s:""},
  {d:"2026-11-30T15",t:"Dashboard più snella",x:"Tolto il riquadro Prossima rotazione: il conto alla rovescia resta nella scheda Portafogli.",s:"sig",q:"#kpis"},
  {d:"2026-11-30T14",t:"Menu più semplice",x:"Tolta la scheda Forex. Ogni coppia di valute si apre dalla ricerca in alto e dalla Dashboard.",s:"sig",q:"#nav .nghub"},
  {d:"2026-11-30T13",t:"Versione inglese completata",x:"Tradotti i testi del Quadro economico, della curva dei titoli di Stato, degli eventi macro e degli avvisi COT.",s:"sig",q:"#quadro"},
  {d:"2026-11-30T12",t:"Fase economica più precisa",x:"L'inflazione cambia direzione solo se si muove di oltre 0,3 punti in 6 mesi. Se resta sopra il 3% conta come ancora alta.",s:"sig",q:"#quadro"},
  {d:"2026-11-30T10",t:"Aggiornamento tabella Paesi",x:"Egitto: la borsa ora c'è, con l'indice EGX30 (in lire egiziane).",s:"sig",q:"#peblocco"},
  {d:"2026-11-30T09",t:"Correzioni",x:"COT Index completo dall'inizio del grafico e inflazione di Taiwan (stima FMI dell'anno) nella tabella Paesi.",s:""},
  {d:"2026-11-30T08",t:"Nuova scheda Calendario",x:"In Mercati → Calendario, giorno per giorno, i dati macro con stima e precedente e i conti dei titoli dell'Azionario.",s:""},
  {d:"2026-11-29T23:55",t:"Aggiornamento scheda Dashboard",x:"Quadro economico riordinato: le schede degli indicatori e dei titoli di Stato riempiono tutto lo spazio, senza vuoti.",s:"sig",q:"#quadro"},
  {d:"2026-11-29T23:45",t:"Aggiornamento scheda Dashboard",x:"Quadro economico: nel dettaglio di ogni economia la curva dei titoli di Stato, con lo spread BTP-Bund per l'Eurozona.",s:"sig",q:"#quadro"},
  {d:"2026-11-29T23:30",t:"Aggiornamento scheda Azionario",x:"Insider: per ogni operazione la parte della quota venduta o comprata, il confronto con le vendite abituali e il link al modulo SEC.",s:"azioni"},
  {d:"2026-11-29T23",t:"Aggiornamento scheda Dashboard",x:"Nel nastro dei prossimi eventi arrivano ISM, inflazione e PIL di Eurozona, Svizzera, Canada e Australia e l'occupazione del Canada. Nel fumetto c'è la stima degli analisti accanto al dato precedente.",s:"sig",q:"#prossimi"},
  {d:"2026-11-29T22",t:"Aggiornamento scheda Azionario",x:"Nella scheda dei titoli arrivano Utili e attese (utile sopra o sotto le stime degli analisti, con la data dei prossimi conti) e il Tono delle notizie degli ultimi 45 giorni.",s:"azioni"},
  {d:"2026-11-29T21",t:"Aggiornamento scheda Azionario",x:"Insider: i ruoli sono ora tradotti in modo preciso (vicepresidente, responsabile legale, CFO…).",s:"azioni"},
  {d:"2026-11-29T20",t:"Aggiornamento grafici",x:"Nuovo COT Index al posto dell'ATR: mostra dove sono gli speculatori nel loro range degli ultimi 3 anni. Sopra 80 ipercomprato, sotto 20 ipervenduto.",s:""},
  {d:"2026-11-29T19",t:"Aggiornamento scheda Mercati",x:"VIX, differenziale USA-Europa e rendimento reale hanno la loro spiegazione semplice nella (i), come lo spread.",s:"mkt"},
  {d:"2026-11-29T18",t:"Aggiornamento scheda Azionario",x:"Nella scheda di ogni titolo USA arrivano gli Insider: acquisti e vendite di dirigenti e consiglieri negli ultimi 90 giorni, con le ultime operazioni.",s:"azioni"},
  {d:"2026-11-29T15",t:"Aggiornamento grafici",x:"La lettura della candela ora compare in un fumetto accanto al mirino: il grafico resta sempre della stessa misura mentre ti sposti.",s:""},
  {d:"2026-11-29T13",t:"Speculatori sulle candele",x:"Il pulsante COT disegna la posizione degli speculatori direttamente sul grafico del prezzo: sopra lo zero comprano, sotto vendono. Cambia il giorno in cui esce il report. Anche nel grafico orario le medie mobili coprono tutto il grafico.",s:""},
  {d:"2026-11-29T12",t:"Notizie sul grafico",x:"Ogni dato macro è una linea con la sua sigla: previsto, uscito e precedente al tocco, con ▲ se è uscito sopra le attese e ▼ se sotto. Ci sono anche le notizie in arrivo, e i pulsanti accendono le famiglie: tassi, inflazione, lavoro, crescita.",s:""},
  {d:"2026-11-29T07",t:"Aggiornamento grafici",x:"Medie mobili, RSI e ATR presenti su tutto il grafico giornaliero, dalla prima candela. Da telefono la (i) degli indicatori è accanto ai pulsanti in alto, e zoom e spostamenti non si bloccano più.",s:""},
  {d:"2026-11-29T06",t:"Caricamento più pulito",x:"Mentre arrivano i dati, Stagionalità, Notizie, Magnifiche 7 e grafici mostrano la sagoma della scheda. Un dato non ancora arrivato si vede come un trattino.",s:"",q:"[data-m7]"},
  {d:"2026-11-29T05",t:"Aggiornamento grafici",x:"Speculatori sempre completi nel grafico: fasce verticali e posizione degli ultimi anni, anche quando i dati arrivano dopo l'apertura.",s:""},
  {d:"2026-11-29T04",t:"Aggiornamento scheda Dashboard",x:"La Selezione di oggi ora è tradotta anche in inglese.",s:"sig",q:"#topaz"},
  {d:"2026-11-29T03",t:"Nuova ricerca in alto",x:"Scrivi un titolo, un paese o una valuta: i risultati compaiono sotto il campo e un clic apre la scheda. La stellina lo aggiunge alla watchlist.",s:"",q:"#hdq,#side"},
  {d:"2026-11-29T01",t:"Aggiornamento grafici",x:"Su PC il grafico si apre a tutto schermo. Le spiegazioni (i) della colonna di destra si aprono sotto il titolo.",s:""},
  {d:"2026-11-29T00",t:"Aggiornamento scheda Portafogli",x:"Simulatore più chiaro: cosa vuol dire seguire il portafoglio, quanto costa il prestito con la leva e cosa è già tolto dal risultato.",s:"port",p:true},
  {d:"2026-11-28T23",t:"Aggiornamento scheda Portafogli",x:"«Quanto resta dopo le tasse»: due righe sole, il portafoglio scelto e l'S&P 500 come confronto.",s:"port",p:true},
  {d:"2026-11-28T21",t:"Aggiornamento scheda Portafogli",x:"Rischio del mese più pulito: tolti i numeri che comparivano già in Andamento e in alto.",s:"port",p:true},
  {d:"2026-11-28T18",t:"Aggiornamento Novità e grafici",x:"Nell'elenco Mercati arriva anche la rotazione mensile dei portafogli. Nel grafico delle coppie: da quando i tassi favoriscono una valuta e cosa dicevano prima.",s:"port"},
  {d:"2026-11-28T16",t:"Aggiornamento Quadro economico",x:"Eurozona con la disoccupazione e l'allarme. Accanto a ogni dato c'è il mese a cui si riferisce: è l'ultimo pubblicato dalla fonte.",s:"sig",q:"#quadro"},
  {d:"2026-11-28T14",t:"Aggiornamento Quadro economico",x:"Inflazione USA di nuovo in scheda (3,9%) e fase corretta: Espansione. Mancava il mese di confronto, ottobre 2025, mai pubblicato.",s:"sig",q:"#quadro"},
  {d:"2026-11-28T12",t:"Aggiornamento Quadro economico",x:"La fase «Recessione» ora si chiama «Rallentamento»: crescita e inflazione in calo, non una recessione del PIL. La crescita cambia direzione solo oltre una soglia minima.",s:"sig",q:"#quadro"},
  {d:"2026-11-28T10",t:"Novità in due elenchi",x:"Mercati: i cambi di stato confermati (ciclo economico, clima, allarme recessione), con lo stato di prima. Piattaforma: gli aggiornamenti del terminale.",s:""},
  {d:"2026-11-27T23",t:"Nuova testata",x:"Su PC logo, ricerca, Novità, Guida, Assistenza, lingua e account sono in una barra in alto. La barra laterale resta per le schede e la tua watchlist.",s:"",q:"#hdq,#side"},
  {d:"2026-11-27T22",t:"Aggiornamento scheda grafico",x:"La posizione degli speculatori sotto il grafico copre ora 3 anni, con il dato reale di ogni settimana. Le candele giornaliere arrivano a 3 anni: la media a 200 giorni copre tutto il grafico.",s:""},
  {d:"2026-11-27T20",t:"Nuovo pannello Invita amici",x:"Il tuo link personale, quanti amici si sono iscritti e quanti si sono abbonati, e i mesi di Premium che hai guadagnato. Chi si iscrive con il tuo link prova Premium per 14 giorni.",s:"",q:"#invita"},
  {d:"2026-11-27T18",t:"Aggiornamento scheda grafico",x:"Nuovi indicatori sul grafico: profilo del prezzo, posizione degli speculatori nel tempo, volatilità (ATR) con calma o agitazione, correlazione con dollaro e S&P 500. Si accendono dai pulsanti sopra il grafico. In alto sul grafico ora è scritto il timeframe (giornaliero o orario).",s:""},
  {d:"2026-11-27T16",t:"Aggiornamento scheda grafico",x:"Il grafico di ogni strumento ora è nostro: fasce degli speculatori, uscite del COT, notizie, medie mobili e RSI. Da telefono si legge tutto in verticale.",s:""},
  {d:"2026-11-27T00",t:"Nuova barra laterale",x:"Schede, ricerca e watchlist ora sono tutte nella barra a sinistra. Su telefono si apre dal menu in alto.",s:"",q:"#side"},
  {d:"2026-11-26T23",t:"Aggiornamento scheda Dashboard",x:"Gli avvisi in giallo (festività, dati rinviati) ora si chiudono con la X e compaiono solo nella Dashboard. Al prossimo accesso te li ricordiamo.",s:"sig",q:"#avvisi"},
  {d:"2026-11-26T22",t:"Aggiornamento scheda Dashboard",x:"Settori e Forex ridisegnati: una barra per settore che sale o scende, e tutte le coppie Forex in un solo riquadro.",s:"sig",q:"#sectors"},
  {d:"2026-11-26T18",t:"Aggiornamento scheda COT",x:"Nuovo mercato: Nikkei 225, l'indice della Borsa di Tokyo. Posizioni degli speculatori, grafico e segnali anche nella scheda Live.",s:"assets"},
  {d:"2026-11-26T08",t:"Novità spostabili",x:"Tieni premuta la stellina delle Novità e spostala dove ti è più comoda, da PC o da telefono. Resta dove la lasci.",s:"",q:"#novapri"},
  {d:"2026-11-25T10",t:"Aggiornamento scheda Profilo",x:"Nuova voce «Email con le offerte»: scegli tu se ricevere le email con le offerte stagionali. Le email sul tuo account arrivano sempre.",s:""},
  {d:"2026-11-24T26",t:"Aggiornamento scheda Macro",x:"Quanto è già scontato, a colpo d'occhio: anello del punteggio, dove doveva arrivare il prezzo e dove è arrivato, affidabilità a tacche.",s:"mkt",p:true},
  {d:"2026-11-24T25",t:"Aggiornamento scheda Macro",x:"Clima di mercato più chiaro: una barra da sfavorevole a favorevole, il cerchio tratteggiato della settimana prima e quanto pesa ogni indicatore.",s:"mkt",p:true},
  {d:"2026-11-24T24",t:"Aggiornamento scheda Macro",x:"Quanto è già scontato: passa il mouse o tocca una card per sapere cosa significa il numero. I nomi degli strumenti tornano visibili nei pulsanti.",s:"mkt"},
  {d:"2026-11-24T23",t:"Aggiornamento scheda COT",x:"Il pallino della barra ha il colore del segnale: verde chiaro forte, verde, nero neutro, rosso, rosso acceso forte. Si posiziona nella fascia del segnale.",s:"assets"},
  {d:"2026-11-24T22",t:"Aggiornamento scheda Azionario",x:"Magnifiche 7: nella barra del peso ogni azienda ha il suo nome, anche le più piccole. Classifica: i numeri del mese allineati in colonna.",s:"azioni",q:"[data-m7]"},
  {d:"2026-11-24T21",t:"Aggiornamento scheda Abbonamento",x:"Black Friday: abbonati entro lunedì 30 novembre e mantieni la tariffa attuale finché resti abbonato. Dal 1° dicembre Premium passa a 39,99 € al mese.",s:""},
  {d:"2026-11-24T20",t:"Aggiornamento scheda Dashboard",x:"Il nastro dei prossimi eventi è di nuovo visibile e ora include gli ordini di beni durevoli e i sussidi di disoccupazione USA. Il comunicato PCE si chiama ora «Redditi, spese e PCE USA».",s:"sig",q:"#prossimi"},
  {d:"2026-11-24T19",t:"Inglese in tutto il terminale",x:"Ora è in inglese anche la schermata di accesso (dove scegli la lingua prima di entrare), l'assistenza, l'abbonamento e i PDF scaricati.",s:""},
  {d:"2026-11-24T18",t:"Aggiornamento scheda Azionario",x:"Nuovo riquadro Magnifiche 7: quanto pesano Apple, Microsoft, Nvidia, Amazon, Alphabet, Meta e Tesla nell'S&P 500 e nel Nasdaq-100, chi ha spinto l'indice e una card per azienda da girare.",s:"azioni",q:"[data-m7]"},
  {d:"2026-11-24T17",t:"Aggiornamento scheda Crypto",x:"Nel profilo di Bitcoin il ciclo dell'halving: a che punto siamo del ciclo e il confronto con i cicli passati allo stesso giorno.",s:"btc"},
  {d:"2026-11-24T16",t:"Aggiornamento scheda Paesi",x:"Su telefono il nome del paese si legge per intero e Tendenza e Regime hanno la loro etichetta, senza sovrapposizioni.",s:"sig",q:"#peblocco"},
  {d:"2026-11-24T15",t:"Inglese per tutti",x:"Nel Profilo puoi scegliere la lingua del terminale: italiano o inglese.",s:"",q:".pflingua"},
  {d:"2026-11-24T12",t:"Aggiornamento scheda COT",x:"I posizionamenti cambiano solo quando esce il report COT (il venerdì alle 21:30, il lunedì nelle settimane di festa USA): fra un report e l'altro restano fermi.",s:"assets",h:"mercati"},
  {d:"2026-11-24T10",t:"Aggiornamento scheda Portafogli",x:"Grafico del capitale rifatto: in alto le tre fasi (backtest, verifica e live) con rendimento e drawdown di ognuna; nel grafico il drawdown peggiore di ogni fase è segnato dal picco al minimo. Il live ora è in ambra.",s:"port"},
  {d:"2026-11-24T09",t:"Aggiornamento scheda Bitcoin",x:"Il prezzo di oggi ora si legge a destra del grafico, sulla colonna dei prezzi.",s:"btc"},
  {d:"2026-11-24T08",t:"Aggiornamento scheda Paesi",x:"Nuova colonna Inflazione: l'ultimo dato mensile di ogni paese, con la freccia se sale o scende. Anche con la stessa banca centrale, come la BCE, ogni paese ha la sua.",s:"sig",q:"#peblocco"},
  {d:"2026-11-23T23",t:"Aggiornamento scheda Mercati",x:"Metti le schede nell'ordine che preferisci: tieni premuta una card finché non traballa, trascinala dove vuoi e tocca Fine. L'ordine resta nel tuo profilo, anche su telefono e tablet.",s:"mercati"},
  {d:"2026-11-23T22",t:"Aggiornamento scheda COT",x:"Più semplice: in alto dove comprano e vendono i grandi investitori, poi una card per strumento con una parola e una freccia. Tocca la card per girarla e vedere i numeri e il grafico.",s:"assets",h:"mercati",p:true},
  {d:"2026-11-23T21",t:"Aggiornamento scheda Notizie",x:"Più semplice: per ogni mercato le notizie che lo muovono, con una frase e una freccia («scende 90 volte su 100»). Tocca la card per i numeri; sotto, la mappa di 20 mercati per notizia.",s:"notizie",h:"mercati",p:true},
  {d:"2026-11-23T20",t:"Aggiornamento scheda Notizie",x:"Cos'è ogni notizia: passa il mouse su NFP, CPI, Fed e le altre (da telefono sceglila) e leggi in due righe cosa misura e cosa muove.",s:"notizie",h:"mercati",p:true},
  {d:"2026-11-23T19",t:"Aggiornamento scheda Notizie",x:"Grafico più preciso da telefono e da PC: scala dei prezzi come TradingView, mirino tenendo fermo il dito, zoom anche trascinando la scala del tempo. Vale anche per il grafico della Live.",s:"notizie",h:"mercati",p:true},
  {d:"2026-11-23T17",t:"Nuova scheda Notizie",x:"NFP, CPI, Fed, vendite, PIL e banche centrali: come reagiscono cambi, oro, indici e crypto quando il dollaro esce forte o debole. Grafico orario con la traccia di ogni notizia.",s:"notizie",h:"mercati",p:true},
  {d:"2026-11-23T15",t:"Aggiornamento scheda Live",x:"Nuovo grafico del segnale: Giornaliero con 2 anni di storia e Orario, con COT e notizie. Si sposta, si ingrandisce e va a schermo intero.",s:"verifica",h:"mercati",p:true,fn:"ebLiveMostra",lab:"Grafico"},
  {d:"2026-11-23T12",t:"Aggiornamento scheda Azionario",x:"Nelle aziende USA: spia di bolla (Euforia) e sconto con o senza cassa, con il rischio storico in una barra.",s:"azioni"},
  {d:"2026-11-23T10",t:"Aggiornamento scheda Live",x:"Candele orarie più facili da trovare: sotto ogni segnale, anche quelli in corso.",s:"verifica",h:"mercati",p:true,fn:"ebLiveMostra",lab:"Candele orarie"},
  {d:"2026-11-22T23",t:"Aggiornamento scheda Live",x:"Tocca un segnale: ora vedi anche le sue candele orarie, con la spinta degli speculatori e gli annunci all'ora esatta.",s:"verifica",h:"mercati",p:true,fn:"ebLiveMostra",lab:"Candele orarie"},
  {d:"2026-11-22T22",t:"Aggiornamento scheda Live",x:"Tocca un segnale: vedi gli annunci usciti durante il trade (Fed, BCE e le altre banche centrali) e il giorno peggiore.",s:"verifica",h:"mercati",p:true,fn:"ebLiveMostra",lab:"Annunci del segnale"},
  {d:"2026-11-22T21",t:"Aggiornamento scheda Live",x:"Nuova vista Comportamento COT: strumento per strumento, cosa fa il prezzo quando gli speculatori iniziano a spingere.",s:"verifica",h:"mercati",p:true},
  {d:"2026-11-22",t:"Aggiornamento scheda Paesi",x:"60 paesi in tre gruppi: sviluppati, emergenti e di frontiera. Stessa tabella, dati del Fondo Monetario aggiornati.",s:"sig",q:"#peblocco"},
  {d:"2026-11-22",t:"Aggiornamento scheda Live",x:"Scegli lo strumento e vedi solo i suoi dati: numeri, grafico giorno per giorno e sezioni da aprire.",s:"verifica",h:"mercati",p:true},
  {d:"2026-11-22",t:"Aggiornamento scheda Macro",x:"Scegli lo strumento e leggi quanto i driver macro hanno già spinto il suo prezzo.",s:"mkt",h:"mercati",p:true},
  {d:"2026-11-22",t:"Aggiornamento scheda Dashboard",x:"In fondo a ogni famiglia i posizionamenti tornati neutri negli ultimi 7 giorni, con il perché.",s:"sig",p:true},
  {d:"2026-11-22",t:"Aggiornamento scheda Dashboard",x:"Nuovi dati COT e le prime 2 aziende della Selezione di oggi visibili in tutti i piani.",s:"sig",q:"#kpis"},
  {d:"2026-11-21",t:"Aggiornamento scheda Mercati",x:"Schede in un nuovo ordine: Macro, COT, Stagionalità, Volatilità, Correlazioni, Forex, Crypto, Live.",s:"mercati"},
  {d:"2026-11-21",t:"Aggiornamento scheda Macro",x:"Lo spread high yield ora dice se si allarga, è stabile o si restringe.",s:"mkt",h:"mercati",p:true},
  {d:"2026-11-21",t:"Aggiornamento scheda Dashboard",x:"Avviso più chiaro quando una festività USA sposta il report COT.",s:"sig",q:"#avvisi"},
  {d:"2026-11-21",t:"Aggiornamento scheda Portafogli",x:"Confronto con un riferimento per ogni profilo e sezioni da aprire solo quando servono.",s:"port",p:true},
  {d:"2026-11-21",t:"Aggiornamento Guida",x:"Nuova sezione Registro del metodo: ogni modifica alle regole, con la data.",s:"",q:"#gapri"},
  {d:"2026-11-18",t:"Scheda Crypto",x:"Bitcoin e le principali altcoin: prezzi, volumi, drawdown dal massimo e profilo di ogni moneta.",s:"btc",q:"#btc .cysez",h:"mercati"},
  {d:"2026-11-17",t:"Nuova scheda Bitcoin",x:"Bussola macro (Premium) e termometro del sentiment: cosa muove Bitcoin, con grafici.",s:"btc",h:"mercati"},
  {d:"2026-11-17",t:"Assistenza",x:"Abbonamento, segnalazioni e call live con il team, con il numero della richiesta.",s:"",q:"#fbapri"},
];
 // v9.67 CAMBI DI STATO DEI MERCATI (Ya, 28/11/2026): arrivano dal REGISTRO UNICO del backend (cot_radar/stati.py -> D.stati.cambi),
 //   gia' confermati e con la data del giorno della conferma. Qui si scrive solo il testo. Le regole stanno nel registro:
 //   prima erano ricalcolate qui nel browser (blocco v8.40/v8.44, tolto) e la data era quella del mese del dato.
 //   "Mostrami" apre la Dashboard e illumina l'elemento. cambio:1 = voce dell'elenco "Mercati" (39b_novita_chat.js).
 try{const QE=id=>`#quadro .qe-card[data-id="${id}"]:not(.on)`;
  const COME={ciclo:c=>({x:"Fase confermata per 2 mesi di fila.",q:".qe-mappa",apri:QE(c.k.split(":")[1])}),
   allarme:c=>({x:"Regola di Sahm: disoccupazione salita di 0,5 punti dal minimo dell'ultimo anno.",q:".qe-det",apri:QE(c.k.split(":")[1])}),
   modalita:()=>({x:"Confermata dopo 7 giorni di borsa di fila.",q:".mm-fasi",apri:QE("usa")}),
   debito:()=>({x:"Fase confermata per 2 trimestri di fila.",q:".cd-fasi:not(.mm-fasi)",apri:QE("usa")}),
   clima:()=>({x:"Confermato dopo 3 giorni di fila.",q:".kz2"}),
   // v9.73 rotazione mensile dei portafogli: quanti mercati entrano ed escono per profilo (i nomi sono nella scheda)
   rotazione:c=>({t:`Rotazione di ${c.dopo.toLowerCase()}`,x:c.nota||"Composizione del mese aggiornata.",s:"port"})};
  ((D.stati&&D.stati.cambi)||[]).forEach(c=>{const f=COME[c.gruppo];if(!f)return;const m=f(c);
   NOVITA.push({d:c.d,t:m.t||`${c.nome}: ${c.prima} → ${c.dopo}`,x:m.x,s:m.s||"sig",q:m.q,h:m.h,lab:c.nome,apri:m.apri,cambio:1});});
  NOVITA.sort((a,b)=>a.d<b.d?1:a.d>b.d?-1:(b.cambio||0)-(a.cambio||0));}catch(e){}   // a parita' di data prima i mercati
 // v9.67 DUE ELENCHI, ognuno con il suo limite: 10 voci "Mercati" e 10 "Piattaforma". Prima il limite era unico (10)
 //   e i nostri aggiornamenti spingevano fuori i cambi dei mercati (v8.67).
 const MAX_NOVITA=10;{const m=NOVITA.filter(n=>n.cambio).slice(0,MAX_NOVITA),p=NOVITA.filter(n=>!n.cambio).slice(0,MAX_NOVITA);
  NOVITA.length=0;NOVITA.push(...m,...p);NOVITA.sort((a,b)=>a.d<b.d?1:a.d>b.d?-1:(b.cambio||0)-(a.cambio||0));}
 window.EB_NOVITA=NOVITA;                 // v8.06: la usa anche la chat delle novita' (39b_novita_chat.js)
 const btn=document.getElementById("novapri");if(!btn)return;
 const punto=btn.querySelector(".novpunto"),pf=document.getElementById("pfapri");
 const ultima=NOVITA[0].d;let vista="";try{vista=localStorage.getItem("ebNovita")||"";}catch(e){}
 const gg=d=>d.slice(8,10)+"/"+d.slice(5,7)+"/"+d.slice(0,4);
 function segna(){const nuove=vista<ultima;punto.hidden=!nuove;if(pf)pf.classList.toggle("connov",nuove);}
 function apri(){const box=document.createElement("div");box.className="cmodal novmodal";
  box.innerHTML=`<div class="cmodal-box novbox" role="dialog" aria-modal="true" aria-labelledby="novt">
   <div class="cmodal-testa"><span class="cmodal-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3l2.2 5.3L20 9l-4.4 3.8L17 18.5 12 15.6 7 18.5l1.4-5.7L4 9l5.8-.7z"/></svg></span>
    <div><h3 id="novt">Novità</h3><p>Novità e aggiornamenti in EdgeValor.</p></div><button type="button" class="fbx" aria-label="Chiudi">&#x2715;</button></div>
   <ol class="novlista">${NOVITA.slice(0,MAX_NOVITA).map((n,i)=>`<li class="${n.d>vista?"nuova":""}"><div class="novtesta"><b>${esc(n.t)}</b>${n.p?'<em class="novp">Premium</em>':""}${n.d>vista?'<em class="novn">Nuovo</em>':""}<time>${gg(n.d)}</time></div>
    <p>${esc(n.x)}</p>${n.s?`<button type="button" class="novvai" data-s="${n.s}" data-i="${i}">Vai</button>`:""}</li>`).join("")}</ol></div>`;
  document.body.appendChild(box);requestAnimationFrame(()=>box.classList.add("on"));
  const chiudi=()=>{box.classList.remove("on");setTimeout(()=>box.remove(),220);document.removeEventListener("keydown",tasto);};
  const tasto=e=>{if(e.key=="Escape")chiudi();};document.addEventListener("keydown",tasto);
  box.addEventListener("mousedown",e=>{if(e.target==box)chiudi();});box.querySelector(".fbx").onclick=chiudi;
  // v9.218 (Ya: "clicco su Novita' e mi porta ai Portafogli") "Vai" porta al punto preciso della novita' (con il faro),
  //   non solo alla scheda; se il faro non c'e' si apre la scheda
  box.querySelectorAll(".novvai").forEach(b=>b.onclick=()=>{chiudi();const n=NOVITA[+b.dataset.i];
   if(typeof window.ebNovitaVoce=="function"&&(n.q||n.fn))window.ebNovitaVoce(n);else if(typeof go=="function")go(b.dataset.s);});
  vista=ultima;try{localStorage.setItem("ebNovita",ultima);}catch(e){}segna();}
 btn.onclick=apri;segna();
}catch(e){console.error("[EdgeValor] novita:",e);}})();
