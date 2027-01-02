/* ---------- 00s_lingua.js - v9.10 INGLESE DEI PDF (Portafogli e Azionario) ----------
   Con il terminale in inglese ogni testo del PDF passa da ebTr (01b_pdf.js -> 00t_lingua.js): qui le frasi che
   compaiono solo nei PDF. I testi con il nome del mese ("novembre") sono nelle regole EB_RX in fondo.
   Stesso formato degli altri dizionari: chiave = testo italiano esatto, numeri = "#".
   DEBUG: confronto dei testi dei PDF in IT e in EN (stessa pagina, due lingue). */
Object.assign(EB_EN,{
// --- PDF Portafogli
"Portafogli modello EdgeValor":"EdgeValor model portfolios",
"Rotazione del # · prossimo ribilanciamento # · importi calcolati su # €":"Rotation of # · next rebalance # · amounts calculated on # €",
"Numeri prudenti: acquisto alla chiusura del giorno di rotazione, costi inclusi, azioni scelte contate come l'S&P # (lo storico usa i titoli di oggi).":"Prudent numbers: buying at the close of the rotation day, costs included, selected stocks counted as the S&P # (the history uses today's stocks).",
"Numeri prudenti: acquisto alla chiusura del giorno di rotazione, costi inclusi, azioni scelte contate come l'S&P # (lo storico usa i titoli di oggi). Con la selezione vera: #% l'anno.":"Prudent numbers: buying at the close of the rotation day, costs included, selected stocks counted as the S&P # (the history uses today's stocks). With the real selection: #% a year.",
"Numeri prudenti: acquisto alla chiusura del giorno di rotazione, costi inclusi, azioni scelte contate come l'S&P # (lo storico usa i titoli di oggi). In dollari: #% l'anno.":"Prudent numbers: buying at the close of the rotation day, costs included, selected stocks counted as the S&P # (the history uses today's stocks). In dollars: #% a year.",
"Numeri prudenti: acquisto alla chiusura del giorno di rotazione, costi inclusi, azioni scelte contate come l'S&P # (lo storico usa i titoli di oggi). Con la selezione vera: #% l'anno. In dollari: #% l'anno.":"Prudent numbers: buying at the close of the rotation day, costs included, selected stocks counted as the S&P # (the history uses today's stocks). With the real selection: #% a year. In dollars: #% a year.",
"# mercati":"# markets","# mercato":"# market",
"importi su # €":"amounts on # €",
"Mercato e strumento da comprare":"Market and instrument to buy",
"Importo":"Amount",
"Prezzo #% sopra la media a # giorni · volatilità #% · COT # (informativo)":"Price #% above the #-day average · volatility #% · COT # (informative)",
"Prezzo #% sopra la media a # giorni · volatilità #% · COT n/d (informativo)":"Price #% above the #-day average · volatility #% · COT n/a (informative)",
"Prezzo #% sotto la media a # giorni · volatilità #% · COT # (informativo)":"Price #% below the #-day average · volatility #% · COT # (informative)",
"Prezzo #% sotto la media a # giorni · volatilità #% · COT n/d (informativo)":"Price #% below the #-day average · volatility #% · COT n/a (informative)",
"prezzo #% sopra la media a # giorni · volatilità #% · COT # (informativo)":"price #% above the #-day average · volatility #% · COT # (informative)",
"prezzo #% sopra la media a # giorni · volatilità #% · COT n/d (informativo)":"price #% above the #-day average · volatility #% · COT n/a (informative)",
"prezzo #% sotto la media a # giorni · volatilità #% · COT # (informativo)":"price #% below the #-day average · volatility #% · COT # (informative)",
"prezzo #% sotto la media a # giorni · volatilità #% · COT n/d (informativo)":"price #% below the #-day average · volatility #% · COT n/a (informative)",
"Filtro di mercato: S&P # #% sopra la media a # giorni":"Market filter: S&P # #% above the #-day average",
"Filtro di mercato: S&P # #% sotto la media a # giorni":"Market filter: S&P # #% below the #-day average",
"Filtro di mercato: S&P # #% sotto la media a # giorni.":"Market filter: S&P # #% below the #-day average.",
"filtro di mercato: S&P # #% sopra la media a # giorni":"market filter: S&P # #% above the #-day average",
"filtro di mercato: S&P # #% sopra la media a # giorni.":"market filter: S&P # #% above the #-day average.",
"filtro di mercato: S&P # #% sotto la media a # giorni":"market filter: S&P # #% below the #-day average",
"filtro di mercato: S&P # #% sotto la media a # giorni.":"market filter: S&P # #% below the #-day average.",
"Fed, decisione sui tassi":"Fed, rate decision","BCE, decisione sui tassi":"ECB, rate decision","Bank of England, decisione sui tassi":"Bank of England, rate decision","Bank of Japan, decisione sui tassi":"Bank of Japan, rate decision","Bank of Canada, decisione sui tassi":"Bank of Canada, rate decision","RBA (Australia), decisione sui tassi":"RBA (Australia), rate decision","RBNZ (Nuova Zelanda), decisione sui tassi":"RBNZ (New Zealand), rate decision","SNB (Svizzera), decisione sui tassi":"SNB (Switzerland), rate decision","Occupazione (NFP) USA":"US jobs report (NFP)","Inflazione (CPI) USA":"US inflation (CPI)","Inflazione (PCE) USA":"US inflation (PCE)","Vendite al dettaglio USA":"US retail sales",
"PayPal non ha ancora confermato il pagamento. Premium si attiva da solo appena lo conferma: controlla la carta o il saldo nel tuo conto PayPal.":"PayPal has not confirmed the payment yet. Premium activates by itself as soon as it does: check the card or the balance in your PayPal account.",
"nel #":"in #","Nel #":"In #",
"Trend #% sopra la media a # giorni · volatilità #% · COT # (informativo)":"Trend #% above the #-day average · volatility #% · COT # (informative)",
"trend #% sopra la media a # giorni · volatilità #% · COT # (informativo)":"trend #% above the #-day average · volatility #% · COT # (informative)",
"Trend #% sopra la media a # giorni · volatilità #% · COT n/d (informativo)":"Trend #% above the #-day average · volatility #% · COT n/a (informative)",
"base # scala logaritmica":"base # log scale",
"dal # · base # scala logaritmica":"since # · base # log scale",
"Risultati per periodo":"Results by period",
"Riferimento #":"Benchmark #",
"Win rate mensile":"Monthly win rate",
"Storico e Verifica sono risultati simulati: il modello applicato ai prezzi reali di quegli anni, con costi e cambi. Live = rotazioni registrate in tempo reale.":"History and Validation are simulated results: the model applied to the real prices of those years, with costs and currency. Live = rotations recorded in real time.",
"Riferimento # = stessa quota di azioni del profilo in azioni mondiali e Treasury # anni. Risultati passati, non indicativi di quelli futuri.":"Benchmark # = the profile's same equity share in world equities and #-year Treasuries. Past results, not indicative of future ones.",
"win rate #%":"win rate #%",
"Max drawdown storico":"Historical max drawdown",
"intero backtest":"whole backtest",
"+ entrati · − usciti · = restano":"+ in · − out · = kept",
"+ entrati · - usciti · = restano":"+ in · - out · = kept",
"Liquidità fissa del profilo + pesi dei mercati in pausa.":"The profile's fixed cash + weights of the markets on pause.",
"Non accetto perdite":"I do not accept losses",
"materie prime":"commodities","azioni singole":"single stocks","mese in corso":"current month",
"dall'avvio":"since launch",
"valore di oggi":"today's value",
"su tutti i mesi":"over all months",
"In euro":"In euro",
"In corso #% · drawdown #%":"In progress #% · drawdown #%",
"Filtro di mercato: S&P # #% sopra la media a # giorni.":"Market filter: S&P # #% above the #-day average.",
"Le azioni (fino a #) si scelgono l'ultimo giorno di borsa del mese, dopo la chiusura, ed entrano con la rotazione del #":"The stocks (up to #) are chosen on the last trading day of the month, after the close, and enter with the rotation of #",
"Oltre il limite di # punti":"Beyond the limit by # points",
"Valute: nessuna posizione diretta. Esposizione al dollaro stimata #% (gli strumenti UCITS in euro seguono comunque il cambio EUR/USD).":"Currencies: no direct position. Estimated dollar exposure #% (UCITS instruments in euro still follow the EUR/USD rate).",
"si esegue all'apertura del #":"executed at the open of #",
"Live · risultato #% · drawdown #%":"Live · result #% · drawdown #%",
"Simulato · risultato #% · drawdown #%":"Simulated · result #% · drawdown #%",
"risultato #%":"result #%",
"oltre la liquidità #% l'anno":"above cash #% a year",
"oltre la liquidità n/d l'anno":"above cash n/a a year",
"recupero # mesi":"recovery # months",
"recupero in corso":"recovery in progress",

"#% degli anni":"#% of years",
"su # anni":"over # years",
"di sempre":"all time",
"# € nel #":"# € in #",
"anni '90":"1990s",
"fino al #":"up to #",
"# tot.":"# total",
"(in euro)":"(in euro)",
// --- PDF Azionario
"Azionario per settore":"Stocks by sector",
"Titoli":"Stocks",
"Ticker":"Ticker",
"Da gen.":"YTD",
"Sopra media #g":"Above #d avg",
"vs #g":"vs #d",
"# titoli":"# stocks",
"Dati al # · # titoli":"Data as of # · # stocks",
"Forza #":"Strength #",
"Forza #/100":"Strength #/100",
"Ultimo anno":"Last year",
"Da gennaio":"Year to date",
"Azioni USA":"US equities",
"Anno":"Year",
"#% anni":"#% years",
"#% al giorno":"#% a day",
"circa # per azione":"about # per share",
"min # · max #":"min # · max #",
"margine #%":"margin #%",
"margine n/d":"margin n/a",
"# anni":"# years",
"#% l'anno":"#% a year",

"es. #":"e.g. #",
"Mostra tutti i # risultati in tabella":"Show all # results in the table",
"Neutro (tra 30 e 70)":"Neutral (between 30 and 70)",
"Semestrale":"Semi-annual","Trimestrale":"Quarterly","Mensile":"Monthly",
"Rendimento 12 mesi":"12-month return",
"Scheda completa dell'azienda":"Full company page",
"Amministratore delegato:":"CEO:",
"Fondata:":"Founded:",
"Drawdown del #% entro # anni":"#% drawdown within # years",
"Un altro −#% entro # anni":"Another −#% within # years",
"Un altro #% entro # anni":"Another #% within # years",
"con cassa: # su #":"with cash: # in #",
"senza cassa: # su #":"without cash: # in #",
"titolo qualsiasi: ## su #":"any stock: ## in #",
"#% oltre l'S&P # in # anni":"#% above the S&P # in # years",
"#% dal massimo dei # anni":"#% from the # year high",
"cassa libera":"free cash",
"# volte l'anno":"# times a year",
"# mld":"# bn","# mln":"# m","# mln $":"# m $","# mld $":"# bn $",
"2ª quot.":"2nd listing",
"Seconda quotazione della stessa società (principale: #)":"Secondary listing of the same company (main: #)",
"Solo aziende USA con bilancio SEC recente; banche e assicurazioni escluse.":"Only US companies with a recent SEC report; banks and insurers excluded.",
"etichetta sopra, valore sotto":"label on top, value below",
"Spia di bolla: si accende quando ci sono tutte e tre le condizioni.":"Bubble warning: it lights up when all three conditions are met."
});
EB_RX.unshift(
 // testi con il nome del mese in italiano (m.mese = "novembre")
 [/^Stagionalità di (\S+) per mercato \(informativa\)$/,(m,a)=>ebMese(a)+" seasonality by market (informative)"],
 [/^questa composizione tenuta in ogni (\S+) dal (\d+) \((\d+) anni\)$/,(m,a,b,n)=>"this allocation held every "+ebMese(a)+" since "+b+" ("+n+" years)"],
 [/^Peggior caso: (\S+) (\d{4})\. Con 10\.000 € il conto sarebbe sceso fino a (.+) durante il mese\.$/,(m,a,y,v)=>"Worst case: "+ebMese(a)+" "+y+". With 10,000 € the account would have fallen to "+v+" during the month."],
 [/^Peggior (\S+)$/,(m,a)=>EB_MESI_IT[a]?"Worst "+ebMese(a):m],
 [/^Rischio di (\S+)$/,(m,a)=>EB_MESI_IT[a]?ebMese(a)+" risk":m],
 [/^(\S+) medio$/,(m,a)=>EB_MESI_IT[a.toLowerCase()]?"Average "+ebMese(a):m],
 [/^Portafoglio (Conservativo|Moderato|Aggressivo)$/,(m,a)=>({Conservativo:"Conservative",Moderato:"Moderate",Aggressivo:"Aggressive"})[a]+" portfolio"],
 [/^Portafoglio di (\S+)$/,(m,a)=>ebMese(a)+" portfolio"],
 // righe delle rotazioni nel PDF: "+ Rame, Petrolio WTI" / "= Azioni emergenti, Oro, ..." / "− Rame"
 [/^([+=\-−]) (.+)$/,(m,s,l)=>{const p=l.split(", ");if(!p.some(x=>EB_EN[x]))return m;return s+" "+p.map(x=>EB_EN[x]||x).join(", ");}],
 [/^Anteprima per (\S+), calcolata il (\S+) con i prezzi di quel giorno: la lista definitiva si fissa l'ultimo giorno di borsa ed entra il (\S+)\.$/,
  (m,a,b,c)=>"Preview for "+ebMese(a)+", calculated on "+b+" with that day's prices: the final list is set on the last trading day and enters on "+c+"."],
 [/^Le azioni \(fino a (\d+)\) si scelgono l'ultimo giorno di borsa del mese, dopo la chiusura, ed entrano con la rotazione del (\S+)\.$/,
  (m,n,d)=>"The stocks (up to "+n+") are chosen on the last trading day of the month, after the close, and enter with the rotation of "+d+"."]
);

// --- v9.12 nastro "Prossimi eventi" della Dashboard e fumetto dello scenario (04_dashboard.js, scenari.py)
Object.assign(EB_EN,{
"Prossimi eventi ad alto impatto":"Upcoming high-impact events",

"Il nastro dei prossimi eventi è di nuovo visibile e ora include gli ordini di beni durevoli e i sussidi di disoccupazione USA. Il comunicato PCE si chiama ora «Redditi, spese e PCE USA».":"The upcoming-events ticker is visible again and now includes US durable goods orders and jobless claims. The PCE release is now called «US income, spending and PCE».","Prossimi eventi":"Upcoming events",
"OGGI":"TODAY","DOMANI":"TOMORROW","IN CORSO":"LIVE","tra # giorni":"in # days",
"Fed (FOMC)":"Fed (FOMC)","NFP USA (occupazione)":"US NFP (jobs)","CPI USA (inflazione)":"US CPI (inflation)",
"Redditi, spese e PCE USA":"US income, spending and PCE","PPI USA (prezzi alla produzione)":"US PPI (producer prices)",
"Beni durevoli USA (ordini)":"US durable goods (orders)","Sussidi di disoccupazione USA":"US jobless claims",
"ISM manifatturiero USA":"US ISM manufacturing","ISM servizi USA":"US ISM services","CPI Eurozona (stima flash)":"Eurozone CPI (flash)",
"Bank of England":"Bank of England","CPI Regno Unito":"UK CPI","Bank of Japan":"Bank of Japan","Bank of Canada":"Bank of Canada",
"CPI Canada":"Canada CPI","RBA (Australia)":"RBA (Australia)","CPI Australia":"Australia CPI","RBNZ (Nuova Zelanda)":"RBNZ (New Zealand)",
"SNB (Svizzera)":"SNB (Switzerland)","NFP USA":"US NFP","CPI USA":"US CPI","PCE USA":"US PCE","PPI USA":"US PPI",
"Beni durevoli USA":"US durable goods","CPI Eurozona":"Eurozone CPI","RBA":"RBA","RBNZ":"RBNZ","SNB":"SNB",
"Nuovi posti di lavoro nel mese":"New jobs in the month","Inflazione dei prezzi al consumo":"Consumer price inflation",
"Inflazione PCE core (senza cibo ed energia), la misura preferita dalla Fed; nello stesso comunicato redditi e spese delle famiglie":"Core PCE inflation (excluding food and energy), the Fed's preferred measure; household income and spending in the same release",
"Ordini di beni durevoli: quanto investono imprese e famiglie":"Durable goods orders: how much businesses and households invest",
"Nuove richieste di sussidio di disoccupazione nella settimana":"New unemployment benefit claims in the week",
"Prezzi alla produzione: anticipano l'inflazione":"Producer prices: they anticipate inflation",
"Crescita dell'economia (PIL)":"Economic growth (GDP)","Spesa dei consumatori nei negozi":"Consumer spending in shops",
"Fiducia delle imprese industriali (sopra 50 = espansione)":"Manufacturing business confidence (above 50 = expansion)",
"Fiducia delle imprese dei servizi (sopra 50 = espansione)":"Services business confidence (above 50 = expansion)",
"Inflazione dell'Eurozona (prima stima)":"Eurozone inflation (first estimate)","Inflazione del Regno Unito":"UK inflation",
"Inflazione del Canada":"Canada inflation","Inflazione dell'Australia":"Australia inflation",
"Decisione sui tassi della Fed":"Fed rate decision","Decisione sui tassi della BCE":"ECB rate decision",
"Decisione sui tassi della Bank of England":"Bank of England rate decision","Decisione sui tassi della Bank of Japan":"Bank of Japan rate decision",
"Decisione sui tassi della Bank of Canada":"Bank of Canada rate decision","Decisione sui tassi della RBA":"RBA rate decision",
"Decisione sui tassi della RBNZ":"RBNZ rate decision","Decisione sui tassi della SNB":"SNB rate decision",
"economia solida, la banca centrale taglia meno i tassi":"solid economy, the central bank cuts rates less",
"economia che rallenta, più tagli dei tassi":"slowing economy, more rate cuts",
"prezzi in salita, la banca centrale tiene i tassi alti":"rising prices, the central bank keeps rates high",
"prezzi in calo, più spazio per tagliare i tassi":"falling prices, more room to cut rates",
"economia più forte, tassi alti più a lungo":"stronger economy, rates high for longer",
"economia più debole, tassi verso il basso":"weaker economy, rates heading lower",
"tassi alzati o tono restrittivo (falco)":"rates raised or a restrictive tone (hawk)",
"tassi tagliati o tono accomodante (colomba)":"rates cut or an accommodative tone (dove)",
"più persone senza lavoro, la banca centrale taglia di più i tassi":"more people out of work, the central bank cuts rates more",
"mercato del lavoro solido, meno tagli dei tassi":"solid labour market, fewer rate cuts",
"Precedente:":"Previous:","Sopra":"Above","Falco":"Hawk","Colomba":"Dove","Reazione tipica":"Typical reaction",
"#% delle ultime # uscite":"#% of the last # releases","ore #":"at #",
"#% sul mese":"#% month on month","#% sull'anno":"#% year on year","# mila":"# thousand","#% annualizzato":"#% annualized",
"▲ Sopra":"▲ Above","▼ Sotto":"▼ Below","▲ Falco":"▲ Hawk","▼ Colomba":"▼ Dove",
"tassi attuali #%":"current rates #%","tasso attuale #%":"current rate #%","settimana al #":"week to #","T# #":"Q# #"
});
EB_RX.unshift(
 [/^\((gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre) (\d{4})\)$/,(m,a,y)=>"("+ebMese(a)+" "+y+")"],
 [/^\((settimana al|T\d) (.+)\)$/,(m,a,b)=>"("+(a=="settimana al"?"week to":a.replace("T","Q"))+" "+b+")"],
 [/^(\S{3}) più forte$/,"$1 stronger"],[/^(\S{3}) più debole$/,"$1 weaker"],
 [/^(gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre) (\d{4})$/,(m,a,y)=>ebMese(a)+" "+y],
 [/^(lun|mar|mer|gio|ven|sab|dom) (\d{2}\/\d{2})$/,(m,g,d)=>(EB_GG_IT[g]||g)+" "+d],
 [/^(lun|mar|mer|gio|ven|sab|dom) (\d{2}\/\d{2}) ore (\d{2}:\d{2})$/,(m,g,d,o)=>(EB_GG_IT[g]||g)+" "+d+" at "+o]
);

// --- v9.13 registro anomalie (14b_anomalie.js, solo fondatore)
Object.assign(EB_EN,{
"Registro anomalie":"Anomaly log","Nessuna anomalia":"No anomalies","1 anomalia":"1 anomaly","anomalie":"anomalies",
"Controllo":"Check","non raggiungibile":"unreachable","carico…":"loading…","in ritardo":"late","errore":"error",
"Registro anomalie non raggiungibile.":"Anomaly log unreachable.","Sorveglianza ferma: ultimo controllo":"Monitoring stopped: last check",
"anomalia aperta":"open anomaly","anomalie aperte":"open anomalies","Tutto regolare dal":"All clear since","Tutto regolare":"All clear",
"Aperte":"Open","adesso, da questa pagina":"now, from this page","Ultime 72 ore":"Last 72 hours",
"Esito dei controlli orari":"Result of hourly checks","Risolte":"Resolved","Ultimo controllo":"Last check","ogni ora":"hourly",
"Controllo ogni ora":"Checked hourly","apri il giro":"open run","Terminale":"Terminal","Sorveglianza":"Monitoring",
"Sito":"Site","Fonti":"Sources","Workflow":"Workflows","Archivio":"Archive",
"Ogni ora la sorveglianza controlla: sito pubblicato e senza errori, fonti COT, FRED e BCE, report COT arrivato dopo l'uscita CFTC, riepilogo COT su Telegram, Azionario, prezzi live a borsa aperta, giri automatici, archivio storico e stagionalità oraria. Due volte al giorno controlla anche l'aspetto del sito su PC e telefono: testi sovrapposti, pagine troppo larghe, animazioni che possono sfarfallare. I guasti passeggeri (prezzi live fermi, giro fallito) si riparano da soli: l'email privata arriva solo se il problema resta anche al controllo dopo. Gli iscritti non ricevono nulla. Visibile solo all'account fondatore.":"Every hour monitoring checks: site published without errors, COT, FRED and ECB sources, COT report arrived after the CFTC release, COT recap on Telegram, Stocks, live prices while markets are open, automatic runs, historical archive and hourly seasonality. Twice a day it also checks how the site looks on desktop and phone: overlapping text, pages wider than the screen, animations that may flicker. Temporary failures (live prices stopped, a failed run) fix themselves: the private email arrives only if the problem is still there at the next check. Subscribers receive nothing. Visible only to the founder account."
});

// --- v9.14 nuovi prezzi, prova di 7 giorni e campagna Black Friday (01c_prezzi.js, 46_abbonamento.js, 47_blackfriday.js)
Object.assign(EB_EN,{
"Niente password: ti mando un link. La prima volta parte la prova Premium di # giorni.":"No password: I'll send you a link. The first time, your #-day Premium trial starts.",
"Tariffa bloccata":"Rate locked","Abbonati entro il 30 novembre: mantieni questa tariffa finché resti abbonato. Dal 1° dicembre il listino passa a 39,99 € al mese.":"Subscribe by 30 November: keep this rate for as long as you stay subscribed. From 1 December the list price moves to €39.99 a month.",
"Ultimo giorno:":"Last day:","blocca il prezzo di oggi, per sempre.":"lock in today's price, forever.","Blocca il prezzo":"Lock in the price","g":"d",
"Ultimo giorno":"Last day","Il prezzo sale il 1° dicembre.":"The price goes up on 1 December.","Aggiornamento scheda Abbonamento":"Subscription tab update","Black Friday: abbonati entro lunedì 30 novembre e mantieni la tariffa attuale finché resti abbonato. Dal 1° dicembre Premium passa a 39,99 € al mese.":"Black Friday: subscribe by Monday 30 November and keep today's price for as long as you stay subscribed. From 1 December Premium costs €39.99 a month.",
"Abbonati entro lunedì 30 novembre: paghi il prezzo di oggi finché resti abbonato.":"Subscribe by Monday 30 November: you pay today's price for as long as you stay subscribed.",
"Il prezzo resta bloccato finché l'abbonamento è attivo, anche negli anni successivi. Se disdici e ti riabboni dal 1° dicembre vale il nuovo listino: 39,99 € al mese oppure 29,99 € al mese con l'annuale. Paghi con PayPal o carta, disdici quando vuoi dal Profilo.":"The price stays locked as long as your subscription is active, in the following years too. If you cancel and subscribe again from 1 December, the new list price applies: €39.99 a month or €29.99 a month with the annual plan. Pay with PayPal or card, cancel anytime from your Profile.",
"Tempo rimasto":"Time left","/mese":"/month","dal 1/12":"from 1/12",
"Annuale":"Annual","all'anno":"a year","Mese per mese":"Month by month","Piano":"Plan"
});

// --- v9.16 campagne stagionali (47_blackfriday.js)
Object.assign(EB_EN,{
"Tariffa attuale bloccata per sempre.":"Current rate locked in forever.","Blocca la tariffa attuale.":"Lock in your current rate.",
"Offerta valida fino al 30 novembre: mantieni questo prezzo finché resti abbonato. Dal 1° dicembre Premium passa a 39,99 € al mese.":"Offer valid until 30 November: keep this price for as long as you stay subscribed. From 1 December Premium moves to €39.99 a month.",
"La tariffa resta bloccata finché l'abbonamento è attivo, anche negli anni successivi. Se disdici e ti riabboni dal 1° dicembre vale il nuovo listino: 39,99 € al mese oppure 29,99 € al mese con l'annuale. Paghi con PayPal o carta, disdici quando vuoi dal Profilo.":"Your rate stays locked as long as your subscription is active, in the following years too. If you cancel and subscribe again from 1 December, the new list price applies: €39.99 a month or €29.99 a month with the annual plan. Pay with PayPal or card, cancel anytime from your Profile.",
"Blocca la tariffa":"Lock in your rate","Aggiornamento scheda Profilo":"Profile update","Riparate da sole":"Fixed automatically","Nuova voce «Email con le offerte»: scegli tu se ricevere le email con le offerte stagionali. Le email sul tuo account arrivano sempre.":"New «Offer emails» option: choose whether to receive seasonal offer emails. Emails about your account always arrive.","Ultimo giorno.":"Last day.","Ultime ore.":"Final hours.","Quanto è già scontato, a colpo d'occhio: anello del punteggio, dove doveva arrivare il prezzo e dove è arrivato, affidabilità a tacche.":"Already priced in, at a glance: score ring, where the price should have gone and where it went, reliability bars.","è sotto di":"it is below by","è sopra di":"it is above by","rispetto al macro":"versus macro","sopra di":"above by","il prezzo è rimasto fermo":"the price stayed flat",": da −100 a +100. Più l'anello è pieno, più spazio resta al prezzo rispetto a quello che chiedono i driver macro. Verde: spazio al rialzo. Rosso: spazio al ribasso. Vicino a 0: già nel prezzo.":": from −100 to +100. The fuller the ring, the more room the price has left versus what the macro drivers call for. Green: room to rise. Red: room to fall. Near 0: already priced in.","Pallino pieno":"Filled dot",": quanto si è mosso davvero il prezzo nelle ultime 4 settimane.":": how much the price actually moved over the last 4 weeks.","Pallino vuoto":"Empty dot",": quanto si sarebbe dovuto muovere seguendo i driver macro (VIX, tassi, dollaro, inflazione attesa).":": how much it should have moved following the macro drivers (VIX, rates, dollar, expected inflation).","Barra colorata":"Coloured bar",": la differenza, cioè lo spazio.":": the difference, i.e. the room left.","SPAZIO AL RIALZO":"ROOM TO RISE","UN PO' DI SPAZIO AL RIALZO":"SOME ROOM TO RISE","GIÀ NEL PREZZO":"ALREADY PRICED IN","UN PO' DI SPAZIO AL RIBASSO":"SOME ROOM TO FALL","SPAZIO AL RIBASSO":"ROOM TO FALL","da −100 a +100":"from −100 to +100","Ultime 4 settimane":"Last 4 weeks","Il prezzo ha fatto":"The price did","quello che chiedeva il macro":"what macro called for","la notizia è già nel prezzo.":"the news is already priced in.","Il macro giustificava":"Macro justified","il prezzo è sceso":"the price fell","il prezzo è salito":"the price rose","è rimasto":"it stayed","sotto di":"below by","è andato":"it went","oltre di":"beyond by","Ha fatto":"Did","Doveva":"Should have","Affidabilità":"Reliability","il prezzo segue poco il macro: dato da prendere con cautela.":"the price barely follows macro: treat with caution.","il prezzo segue in parte il macro.":"the price partly follows macro.","il prezzo segue bene il macro.":"the price closely follows macro.","Punteggio":"Score","Clima di mercato più chiaro: una barra da sfavorevole a favorevole, il cerchio tratteggiato della settimana prima e quanto pesa ogni indicatore.":"Clearer market climate: a bar from unfavourable to favourable, a dashed circle for the previous week and how much each indicator weighs.","MOLTO SFAVOREVOLE":"VERY UNFAVOURABLE","SFAVOREVOLE":"UNFAVOURABLE","NEUTRO":"NEUTRAL","FAVOREVOLE":"FAVOURABLE","MOLTO FAVOREVOLE":"VERY FAVOURABLE","Chi spinge il clima":"What drives the climate","sale: più paura":"rising: more fear","scende: meno paura":"falling: less fear","si allarga":"widening","si restringe":"narrowing","salgono":"rising","scendono":"falling","stabile":"stable","Clima di mercato":"Market climate","Rendimenti reali":"Real yields",": combina VIX, spread delle obbligazioni high yield e rendimenti reali delle ultime 4 settimane, da −100 a +100. Quando salgono, il denaro costa di più e c'è più paura: male per azioni e crypto. Il":": combines the VIX, high yield bond spreads and real yields over the last 4 weeks, from −100 to +100. When they rise, money costs more and fear grows: bad for stocks and crypto. The","cerchio tratteggiato":"dashed circle","è il clima di una settimana fa. Sotto, quanti punti porta ogni indicatore: a sinistra peggiora il clima, a destra lo migliora.":"is the climate one week ago. Below, how many points each indicator adds: to the left it worsens the climate, to the right it improves it.","Quanto è già scontato: passa il mouse o tocca una card per sapere cosa significa il numero. I nomi degli strumenti tornano visibili nei pulsanti.":"Already priced in: hover or tap a card to see what the number means. Instrument names are visible again on the buttons.","Il pallino della barra ha il colore del segnale: verde chiaro forte, verde, nero neutro, rosso, rosso acceso forte. Si posiziona nella fascia del segnale.":"The bar's dot takes the signal's colour: light green strong, green, neutral black, red, bright red strong. It sits in the signal's band.","Aggiornamento scheda Macro":"Macro tab update","Aggiornamento scheda COT":"COT tab update","Sintesi da −100 a +100 di quanto spazio resta al prezzo rispetto ai driver macro. Sopra +25 spazio al rialzo, sotto −25 spazio al ribasso, vicino a 0 già scontato.":"Summary from −100 to +100 of how much room the price has left versus the macro drivers. Above +25 room to rise, below −25 room to fall, near 0 already priced in.","Quanto si sarebbe dovuto muovere il prezzo nelle ultime 4 settimane seguendo i driver macro (VIX, tassi, dollaro, inflazione attesa).":"How much the price should have moved over the last 4 weeks if it had followed the macro drivers (VIX, rates, dollar, expected inflation).","Quanto si è mosso davvero il prezzo nelle ultime 4 settimane.":"How much the price actually moved over the last 4 weeks.","Mossa implicita meno mossa reale. Positiva: il prezzo è rimasto indietro rispetto ai driver; negativa: è andato oltre. R² da 0 a 1 dice quanto il prezzo segue il macro: sotto 0,05 il dato conta poco.":"Implied move minus actual move. Positive: the price lagged the drivers; negative: it went further. R² from 0 to 1 shows how closely the price follows macro: below 0.05 the figure matters little.","Ultime ore":"Final hours",
"Premium annuale −33% il primo anno.":"Annual Premium −33% for the first year.","Premium annuale −33%.":"Annual Premium −33%.",
"il primo anno a 19,99 € al mese invece di 29,99 €.":"your first year at €19.99 a month instead of €29.99.",
"Lo sconto vale per il primo anno del piano annuale: 239,88 € invece di 359,88 €. Dal secondo anno si rinnova a 359,88 €. Il piano mensile resta a 39,99 €. Paghi con PayPal o carta, disdici quando vuoi dal Profilo.":"The discount applies to the first year of the annual plan: €239.88 instead of €359.88. From the second year it renews at €359.88. The monthly plan stays at €39.99. Pay with PayPal or card, cancel anytime from your Profile.",
"Attiva l'offerta":"Get the offer","Attiva":"Get it","il primo anno":"first year","poi":"then",
"Saldi d'inverno":"Winter Sale","Le altre #%":"The others #%","Magnifiche 7: nella barra del peso ogni azienda ha il suo nome, anche le più piccole. Classifica: i numeri del mese allineati in colonna.":"agnificent 7: in the weight bar every company now shows its name, even the smallest ones. Ranking: the month's figures aligned in columns.","Offerta di Pasqua":"Easter Offer","Saldi d'estate":"Summer Sale"
,"Premium annuale a 19,99 € al mese invece di 29,99 € (−33%), blocca subito.":"Annual Premium at €19.99 a month instead of €29.99 (−33%), lock it in now.",
"Fino al 30 novembre: Premium annuale a 19,99 € al mese invece di 29,99 € (−33%), finché resti abbonato.":"Until 30 November: annual Premium at €19.99 a month instead of €29.99 (−33%), for as long as you stay subscribed.",
"sul prezzo dal 1/12":"off the price from 1/12","al mese":"a month"
});
Object.assign(EB_EN,{"Nuovo pannello Invita amici": "New Invite friends panel", "Il tuo link personale, quanti amici si sono iscritti e quanti si sono abbonati, e i mesi di Premium che hai guadagnato. Chi si iscrive con il tuo link prova Premium per 7 giorni.": "Your personal link, how many friends signed up and subscribed, and the Premium months you earned. Anyone who signs up with your link tries Premium for 7 days.", "Il tuo amico prova Premium per 7 giorni. Se si abbona, tu ricevi 1 mese di Premium.": "Your friend tries Premium for 7 days. If they subscribe, you get 1 month of Premium.", "Chi si iscrive con il tuo link prova Premium per 7 giorni. Il tuo mese si aggiunge da solo quando l'amico fa il primo pagamento, ed è segnato qui sotto. La sola iscrizione non basta; se il pagamento viene rimborsato, il mese si toglie. Non c'è un limite di amici. Degli amici vedi solo lo stato, mai nome o email.": "Anyone who signs up with your link tries Premium for 7 days. Your month is added automatically when your friend makes the first payment, and it shows below. Signing up alone is not enough; if the payment is refunded, the month is removed. There is no limit on friends. You only see each friend's status, never name or email.", "Iscritti con il tuo link": "Signed up with your link", "Abbonati": "Subscribed", "Mesi Premium guadagnati": "Premium months earned", "I tuoi amici": "Your friends", "Amico": "Friend", "Abbonato": "Subscribed", "In prova": "On trial", "Iscritto": "Signed up", "Ancora nessun amico iscritto con il tuo link.": "No friends have signed up with your link yet.", "Il tuo link personale": "Your personal link", "Copia": "Copy", "Copiato": "Copied", "Condividi": "Share", "Link condiviso": "Link shared", "Link personale copiato": "Personal link copied", "Copia il link:": "Copy the link:"});   // v9.60 pannello Invita amici
Object.assign(EB_EN,{"Nuova barra in alto":"New top bar","Su PC Novità, Guida, Assistenza, lingua e il tuo profilo sono in alto a destra. Il profilo si apre a tendina, più ordinato.":"On desktop, What's new, Guide, Support, language and your profile are at the top right. The profile opens as a tidier drop-down."});   // v9.61 barra in alto
Object.assign(EB_EN,{"La posizione degli speculatori sotto il grafico copre ora 3 anni, con il dato reale di ogni settimana. Le candele giornaliere arrivano a 3 anni: la media a 200 giorni copre tutto il grafico.":"Speculator positioning under the chart now covers 3 years, with the actual figure for each week. Daily candles now go back 3 years, so the 200-day average covers the whole chart."});   // v9.62
Object.assign(EB_EN,{"Nuova testata":"New header","Su PC logo, ricerca, Novità, Guida, Assistenza, lingua e account sono in una barra in alto. La barra laterale resta per le schede e la tua watchlist.":"On desktop the logo, search, What's new, Guide, Support, language and account sit in a top bar. The sidebar is for the tabs and your watchlist.","Principale":"Main","Il tuo profilo":"Your profile","Accedi":"Sign in",
"Prima disdici l'abbonamento":"Cancel your subscription first","Potrai eliminare il tuo account solo dopo aver terminato l'abbonamento.":"You can delete your account only after your subscription has ended.",
"Puoi disdirlo da «Gestisci abbonamento»: non ci saranno altri addebiti.":"You can cancel it from «Manage subscription»: there will be no further charges.","Ho capito":"Got it"});   // v9.63
Object.assign(EB_EN,{"Novità in due elenchi":"What's new in two lists","Mercati: i cambi di stato confermati (ciclo economico, clima, allarme recessione), con lo stato di prima. Piattaforma: gli aggiornamenti del terminale.":"Markets: confirmed state changes (economic cycle, market mood, recession alert), with the previous state. Platform: terminal updates.",
"Piattaforma":"Platform","Nessun cambio di stato negli ultimi 60 giorni.":"No state changes in the last 60 days.","Fase confermata dal":"Phase confirmed since",
"Fase confermata per 2 mesi di fila. Solo contesto, non un segnale.":"Phase confirmed for 2 months in a row. Context only, not a signal.","Regola sulla disoccupazione (Sahm). Solo contesto, non un segnale.":"Unemployment rule (Sahm). Context only, not a signal.",
"Confermato dopo 3 giorni di fila. Solo contesto, non un segnale.":"Confirmed after 3 days in a row. Context only, not a signal."});   // v9.67
Object.assign(EB_EN,{"Rallentamento":"Slowdown","(Reflation): rallenta, inflazione in calo; non è una recessione del PIL. La crescita cambia direzione solo se l'indicatore OCSE si muove di oltre 0,1 punti in 3 mesi.":"(Reflation): slowing, inflation falling; not a GDP recession. Growth changes direction only when the OECD indicator moves by more than 0.1 points in 3 months.",
"Aggiornamento Quadro economico":"Economic outlook update","La fase «Recessione» ora si chiama «Rallentamento»: crescita e inflazione in calo, non una recessione del PIL. La crescita cambia direzione solo oltre una soglia minima.":"The «Recession» phase is now called «Slowdown»: growth and inflation falling, not a GDP recession. Growth changes direction only beyond a minimum threshold."});   // v9.68
// v9.582 ultimi testi in inglese (qui e non in 00t: i testi scritti in index.html si traducono appena 00t parte); gli elenchi separati da virgola si traducono voce per voce
Object.assign(EB_EN,{"Grandi speculatori: freccia su = i grandi fondi comprano, freccia giù = vendono. Mercato: cosa dicono tassi, dollaro e dati macro (compare solo dove il dato esiste). Stagionalità: percorso mediano del prezzo nelle # settimane successive negli anni passati, trend tolto (grigia se non supera i filtri: almeno # anni e il #% degli anni nello stesso verso). Notizie: «In attesa» quando sta per uscire un dato importante (tocca la riga per vedere quale); sulle valute, dopo l'uscita mostra come ha reagito il mercato. Tocca la scheda per il grafico. Il cerchio è la forza del segnale da # a #": "Large speculators: arrow up = large funds are buying, arrow down = selling. Market: what rates, the dollar and macro data say (shown only where the data exists). Seasonality: median price path over the next # weeks in past years, trend removed (grey if it does not pass the filters: at least # years and #% of years in the same direction). News: “Waiting” when an important release is due (tap the row to see which); for currencies, after the release it shows how the market reacted. Tap the card for the chart. The circle is the signal strength from # to #", ": variazione dei prezzi al consumo in # mesi; freccia rossa = in salita, verde = in calo.": ": change in consumer prices over # months; red arrow = rising, green = falling.", ": da # a # #% COT (COT Index a # anni e flussi di # e # settimane dei grandi speculatori), #% Mercato (scarto tra la mossa indicata da tassi, VIX e spread nelle ultime # settimane e quella reale).": ": from # to # #% COT (#-year COT Index and #- and #-week flows of large speculators), #% Market (gap between the move implied by rates, VIX and spreads over the last # weeks and the actual one).", "Offerte di lavoro USA (JOLTS)": "US job openings (JOLTS)", "Prezzi alla produzione USA (PPI)": "US producer prices (PPI)", "Inflazione USA (CPI)": "US inflation (CPI)"});
EB_RX.push([/^: azioni USA dichiarate alla SEC \(modulo 13F\), ultime al (.+); il modulo esce fino a 45 giorni dopo la fine del trimestre\. I pallini indicano quanti dei (\d+) investitori hanno il titolo\.$/,": US stocks reported to the SEC (form 13F), latest as of $1; the form is published up to 45 days after the quarter ends. The dots show how many of the $2 investors hold the stock."],
 [/^[^,]+(?:, [^,]+)+\.$/,m=>{const p=m.slice(0,-1).split(", ");return p.every(x=>EB_EN[x])?p.map(x=>EB_EN[x]).join(", ")+".":m;}]);
Object.assign(EB_EN,{"Bitcoin: un solo selettore": "Bitcoin: a single selector", "Scegli l'indicatore e il grafico fa il resto: colora il prezzo e lo mostra sotto. Nuovo l'indicatore Trend: quanto il prezzo è lontano dalla tendenza di lungo periodo.": "Pick the indicator and the chart does the rest: it colours the price and shows it below. New: the Trend indicator, showing how far the price is from its long-term trend."});
// v9.586 ambiente di mercato (34_quadro.js)
Object.assign(EB_EN,{"Ambiente di mercato": "Market environment", "Ambiente di mercato USA": "US market environment", "Trend dell'S&P 500": "S&P 500 trend", "media a 50 giorni sopra quella a 200": "50-day average above the 200-day", "media a 50 giorni sotto quella a 200": "50-day average below the 200-day", "Prezzo e tassi a 3 mesi": "Price and 3-month rates", "prezzo sopra la media a 12 mesi, tassi in aumento": "price above the 12-month average, rates rising", "prezzo sopra la media a 12 mesi, tassi stabili": "price above the 12-month average, rates steady", "prezzo sopra la media a 12 mesi, tassi in calo": "price above the 12-month average, rates falling", "prezzo sotto la media a 12 mesi, tassi in aumento": "price below the 12-month average, rates rising", "prezzo sotto la media a 12 mesi, tassi stabili": "price below the 12-month average, rates steady", "prezzo sotto la media a 12 mesi, tassi in calo": "price below the 12-month average, rates falling", "Rendimento delle obbligazioni aziendali": "Corporate bond yield", "#% in # mesi": "#% in # months", "A cosa serve": "What it is for", "#% in un anno": "#% in a year", "Treasury 10 anni": "10-year Treasury", "sotto la sua tendenza": "below its trend", "in linea con la sua tendenza": "in line with its trend", "sopra la sua tendenza": "above its trend", "Titoli finanziari": "Financial stocks", "vicini alla media a 200 giorni": "close to the 200-day average", "Volatilità attesa (VIX)": "Expected volatility (VIX)", "alta rispetto all'ultimo anno": "high compared with the last year", "nella norma dell'ultimo anno": "normal for the last year", "bassa rispetto all'ultimo anno": "low compared with the last year", "Probabilità di un drawdown oltre il 10% nei 3 mesi dopo": "Chance of a drawdown over 10% in the next 3 months", ": sette misure su prezzo, tassi, credito, materie prime e volatilità, sommate in un solo stato. Il trend vale doppio.": ": seven measures of price, rates, credit, commodities and volatility, added up into one state. The trend counts double.", ": dice quanto è probabile un drawdown ampio dell'S&P 500, non dove andrà il prezzo.": ": it tells how likely a large S&P 500 drawdown is, not where the price will go.", ": quante volte, dal 1973, l'S&P 500 ha perso oltre il 10% nei 3 mesi dopo.": ": how often, since 1973, the S&P 500 lost more than 10% in the next 3 months.", "Percentuali": "Percentages", "Limite": "Limit", ": gli shock improvvisi, come marzo 2020, non si vedono in anticipo.": ": sudden shocks, like March 2020, cannot be seen in advance.", "Uno stato nuovo vale dopo 7 giorni di borsa di fila.": "A new state counts after 7 trading days in a row.", "Confermato dopo 7 giorni di borsa di fila.": "Confirmed after 7 trading days in a row.", "Nel Quadro economico, dettaglio USA: sette misure in un solo stato e la probabilità di un drawdown oltre il 10% nei 3 mesi dopo. Prende il posto della Modalità di mercato.": "In the Economic overview, US detail: seven measures in one state and the probability of a drawdown of more than 10% in the next 3 months. It replaces the Market mode.", "· Ambiente di mercato USA: sette misure in un solo stato, al posto della modalità di mercato.": "· US market environment: seven measures in one state, replacing the market mode."});
Object.assign(EB_EN,{"Zoom più fluido con due dita": "Smoother two-finger zoom", "Nel grafico di Bitcoin due dita in orizzontale allargano il tempo, in verticale il prezzo. Un dito sposta il grafico ingrandito, il doppio tocco lo riporta intero.": "On the Bitcoin chart, two fingers sideways stretch time, up and down stretch price. One finger moves the zoomed chart, a double tap shows it all again."});
// v9.588 nuova Dashboard (35_dashboard.js)
Object.assign(EB_EN,{"Regime di mercato": "Market regime", "Prossimi 3 mesi": "Next 3 months", "clima del mercato": "market mood", "rischio di drawdown dell'S&P 500": "S&P 500 drawdown risk", "umore del mercato, da VIX, obbligazioni e tassi.": "market mood, from VIX, bonds and rates.", "sette misure su prezzo, tassi, credito, materie prime e volatilità. La percentuale dice quante volte, dal 1973, l'S&P 500 ha perso oltre il 10% nei 3 mesi dopo uno stato come questo.": "seven measures of price, rates, credit, commodities and volatility. The percentage shows how often, since 1973, the S&P 500 lost more than 10% in the 3 months after a state like this.", "la fase di ogni economia, da crescita e inflazione.": "the phase of each economy, from growth and inflation.", "Tocca un riquadro per il dettaglio.": "Tap a box for the detail.", "Indici USA": "US indices", "nessun segnale": "no signal", "opportunità": "opportunity", "opportunità ": "opportunities", "Conclusa": "Closed", "Rimbalzo in corso": "Rebound in progress", "risultato": "result", "entrata": "entry", "uscita": "exit", "stasera alle": "tonight at", "alla prossima chiusura USA": "at the next US close", "in attesa del prezzo di chiusura": "waiting for the closing price", "distanza dalla media a 200 giorni": "distance from the 200-day average", "Speculatori, vendite estreme": "Speculators, extreme selling", "Speculatori, acquisti estremi": "Speculators, extreme buying", "Speculatori, posizioni estreme": "Speculators, extreme positions", "Nessun mercato agli estremi questa settimana.": "No market at the extremes this week.", "In calendario": "Calendar", "Nessun dato ad alto impatto nei prossimi 7 giorni.": "No high-impact data in the next 7 days.", "Prova la nuova Dashboard": "Try the new Dashboard", "Torna alla Dashboard di prima": "Back to the previous Dashboard"});
Object.assign(EB_EN,{"in linea con le attese": "in line with expectations", "sopra le attese": "above expectations", "sotto le attese": "below expectations", "Entrata possibile": "Possible entry"});
Object.assign(EB_EN,{"Fiducia":"Confidence"});
// v9.589 tasti per rimettere in moto il terminale (14b_anomalie.js)
Object.assign(EB_EN,{"Rimetti in moto": "Get it running again", "Ricarica pulita": "Clean reload", "Se il problema lo vedi solo tu: butta la copia salvata nel browser": "If only you see the problem: drops the copy saved in the browser", "Ricostruisci il terminale": "Rebuild the terminal", "Se un dato è vecchio o una card è vuota: pronto in 10 minuti": "If a figure is old or a card is empty: ready in 10 minutes", "Torna alla versione precedente": "Go back to the previous version", "Se si è rotto dopo un aggiornamento: pronto in 10 minuti": "If it broke after an update: ready in 10 minutes", "Tocca di nuovo per confermare": "Tap again to confirm", "Metriche controllate in questa pagina": "Metrics checked on this page", "atteso": "expected", "mostrato": "shown", "Metrica": "Metric", "Avviato: il terminale nuovo è online entro 10 minuti, poi ricarica": "Started: the new terminal is online within 10 minutes, then reload"});
Object.assign(EB_EN,{"Nuova Dashboard": "New Dashboard", "Tutto in una schermata: il regime di mercato, il tuo portafoglio, gli indici USA, le posizioni estreme e il calendario con gli esiti. Tocca una card per aprire il dettaglio.": "Everything on one screen: the market regime, your portfolio, US indices, extreme positions and the calendar with results. Tap a card to open the details."});
// v9.592 nuova pagina Portafogli (21_portafogli.js)
Object.assign(EB_EN,{"Una rotazione al mese, solo acquisti. Numeri in euro.": "One rotation a month, long only. Figures in euro.", "Costi inclusi": "Costs included", ": 0,10% su ogni acquisto e vendita, già tolto dai risultati. Le commissioni del tuo broker si aggiungono in «Il mio conto».": ": 0.10% on every buy and sell, already deducted from the results. Your broker's fees are added in “My account”.", ": il drawdown massimo previsto per il profilo.": ": the maximum drawdown expected for the profile.", "l'anno, costi inclusi": "a year, costs included", "Dal vivo": "Live", "diventano": "become", "Confronto profili": "Compare profiles", "Preparo il PDF…": "Preparing the PDF…", "Rischio dal cambio": "Currency risk", "Da dove viene il rischio": "Where the risk comes from", "Azioni scelte": "Selected stocks", "Quando scende": "When it falls", "1 = si muovono allo stesso modo, 0 = indipendenti. Calcolata sui mesi dell'anno.": "1 = they move together, 0 = independent. Calculated on the year's months.", "Regole fissate sui dati 2006-2015 (backtest) e verificate dal 2016 a oggi su dati mai usati per sceglierle. Si aggiorna ogni settimana. Dal 02/11/2026 i mesi sono reali.": "Rules set on 2006-2015 data (backtest) and checked from 2016 to today on data never used to choose them. Updated every week. From 02/11/2026 the months are real.", "€ a ordine": "€ per order", "Commissione": "Fee", "VERIFICA": "VALIDATION"});
// frasi con numeri e date della pagina nuova (np-no, np-d, np-pil)
EB_RX.unshift(
 [/^(?:Restano sul conto (.+?), avanzo delle quote intere\. )?Borsa (aperta|chiusa per festività|chiusa)(?:, riapre (.+?))?\.$/,(m,a,s,r)=>(a?a+" stays in the account, left over from whole units. ":"")+(s=="aperta"?"Market open":s=="chiusa"?"Market closed":"Market closed for a holiday")+(r?", reopens "+r:"")+"."],
 [/^(?:(\S+) quote? da (.+?))?(?: · )?(compresa la quota delle azioni scelte)?(?: · )?(?:rende circa il tasso BCE, oggi (\S+)|(\S+) dalla media a 200 giorni)?$/,(m,n,p,c,b,t)=>!m?m:[n?n+" units at "+p:"",c?"includes the selected-stocks share":"",b?"yields about the ECB rate, today "+b:"",t?t+" from the 200-day average":""].filter(Boolean).join(" · ")||m],
 [/^dal (\d{1,2} [A-Za-z]{3})$/,"since $1"]);
// v9.593 pagina Mercati (41_hub_mercati.js)
Object.assign(EB_EN,{"Un dato per ogni scheda, aggiornato: tocca la card per aprirla. Tieni premuta una card per spostarla dove vuoi, poi tocca": "One up-to-date figure for each tab: tap the card to open it. Press and hold a card to move it where you want, then tap", ": l'ordine resta salvato nel tuo profilo.": ": the order stays saved in your profile.", "# in 4 settimane": "# in 4 weeks", "# mercati neutri": "# neutral markets", "anni in rialzo": "years up", "S&P #, oscillazione": "S&P #, daily move", "ultima seduta": "last session", "Economie in crescita": "Growing economies", "Ultima idea": "Latest idea", "Le idee degli utenti": "Users' ideas", "Pubblica la prima": "Publish the first", "Grafico EdgeValor": "EdgeValor chart", "Apri": "Open", "Driver del mercato e liquidità della Fed": "Market drivers and Fed liquidity", "Come si muove ogni mercato, mese per mese": "How each market moves, month by month", "Quanto si muove ogni mercato e con chi": "How much each market moves, and with which others", "Candele, indicatori e disegni": "Candles, indicators and drawings", "Mercati: un dato per ogni card": "Markets: one figure per card", "Fed, grandi investitori, stagionalità, oscillazione, Bitcoin e Paesi a colpo d'occhio. In fondo la Community e il tuo ultimo grafico, a un tocco.": "Fed, large investors, seasonality, daily move, Bitcoin and Countries at a glance. At the bottom, the Community and your latest chart, one tap away.", "Nuova pagina Portafogli": "New Portfolios page", "Il mese, il drawdown e il rendimento in alto, poi l'asset allocation sul tuo capitale. Tutto il resto è in sei pulsanti.": "The month, the drawdown and the return at the top, then the asset allocation on your capital. Everything else is in six buttons."});
EB_RX.unshift([/^S&P 500 a (gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)$/,(m,a)=>"S&P 500 in "+["January","February","March","April","May","June","July","August","September","October","November","December"][["gennaio","febbraio","marzo","aprile","maggio","giugno","luglio","agosto","settembre","ottobre","novembre","dicembre"].indexOf(a)]]);
// v9.594 listino nuovo
Object.assign(EB_EN,{"Nuovo listino Premium":"New Premium pricing","Premium a 19,99 € al mese, oppure 155,88 € l'anno in un solo pagamento: 12,99 € al mese. Si rinnova da solo, disdici quando vuoi.":"Premium at €19.99 a month, or €155.88 a year in a single payment: €12.99 a month. It renews automatically, cancel anytime."});
// v9.596 saldi sul listino nuovo (i numeri diventano "#")
Object.assign(EB_EN,{"Premium annuale #% il primo anno.":"Annual Premium #% for the first year.","Premium annuale #%.":"Annual Premium #%.","invece di":"instead of","Disdici quando vuoi":"Cancel anytime",
 "Lo sconto vale per il primo anno del piano annuale: # € invece di # €. Dal secondo anno si rinnova a # €. Il piano mensile resta a # €. Paghi con PayPal o carta, disdici quando vuoi dal Profilo.":"The discount applies to the first year of the annual plan: €# instead of €#. From the second year it renews at €#. The monthly plan stays at €#. Pay with PayPal or card, cancel anytime from your Profile."});
EB_RX.unshift([/^(?:Fino al |Fino all'|Until )(.+?): il primo anno a (\S+) € al mese, (la metà|meno della metà) del mensile\.$/,(m,d,p,q)=>`Until ${d}: your first year at €${p} a month, ${q=="la metà"?"half":"less than half"} the monthly price.`]);
// v9.597 pagine COT, Macro e Crypto
Object.assign(EB_EN,{"Report COT, Macro e Crypto più semplici":"Simpler COT report, Macro and Crypto","In alto la risposta, sotto poche righe chiare. Tocca un settore, un indicatore o una moneta per aprire i suoi numeri.":"The answer at the top, a few clear rows below. Tap a sector, an indicator or a coin to open its numbers.",
 "Più acquisti":"Most bought","Più vendite":"Most sold","Nessuno questa settimana":"None this week","Prossimo report":"Next report","Mostra tutti":"Show all","neutri":"neutral",
 "Molto sfavorevole":"Very unfavourable","sfavorevole":"unfavourable","favorevole":"favourable","ultime 4 settimane":"last 4 weeks","in 4 settimane":"in 4 weeks","per gli asset di rischio":"for risk assets",
 "Cosa muove i mercati":"What moves markets","variazione in 4 settimane":"4-week change","più paura":"more fear","meno paura":"less fear","meno fiducia nel credito":"less confidence in credit","più fiducia nel credito":"more confidence in credit",
 "pesa su oro e tecnologia":"weighs on gold and tech","sostiene oro e tecnologia":"supports gold and tech","dollaro più sostenuto":"dollar better supported","dollaro meno sostenuto":"dollar less supported","favorisce il dollaro":"favours the dollar","favorisce l'euro":"favours the euro",
 "prezzi attesi in aumento":"prices expected to rise","prezzi attesi più fermi":"prices expected to be steadier","Prezzo e macro a confronto":"Price versus macro","sopra la stima":"above the estimate","sotto la stima":"below the estimate","sotto":"below","sopra":"above",
 "Mostra tutti (#)":"Show all (#)","Mostra tutte (#)":"Show all (#)","Liquidità netta della Fed":"Fed net liquidity","Bilancio della Fed":"Fed balance sheet","Dato del":"Data of","Una settimana fa":"A week ago","Capitalizzazione":"Market cap","in rialzo negli ultimi 7 giorni":"up over the last 7 days","Volume 24 ore":"24-hour volume","Differenziale USA-Europa":"US-Europe differential","Inflazione attesa USA":"US expected inflation","BTC/blocco":"BTC/block","Simulatore: costo degli errori":"Simulator: cost of mistakes","In Le mie operazioni segna quelle fatte fuori piano: vedi quanto ti sono costate e quale sarebbe il risultato senza.":"In My trades, mark the ones made off plan: see what they cost you and what the result would be without them.",
 "Grafico delle idee più fluido":"Smoother idea charts","Sposta il grafico con un dito, allarga prezzi e date dagli assi o con due dita. Doppio tocco per tornare all'inizio.":"Move the chart with one finger, stretch prices and dates from the axes or with two fingers. Double tap to go back to the start.",
 "EdgeValor come app, ovunque":"EdgeValor as an app, everywhere",
 "Su iPhone, Android, Mac e Windows. Dal computer premi «Installa l'app» in alto; dal telefono la trovi nel Profilo.":"On iPhone, Android, Mac and Windows. On a computer press «Install the app» at the top; on a phone you find it in your Profile.",
 
 "Titoli senza ripetizioni in Volatilità e Community e prezzi con il punto delle migliaia: 2.349 si legge al volo.":"No repeated titles in Volatility and Community, and prices with the thousands separator, easy to read at a glance.",
 "Azionario completo":"Full Stocks section",
 "Classifica di # titoli con forza e trend":"Ranking of # stocks with strength and trend",
 "Magnifiche 7: chi muove l'indice":"Magnificent 7: who moves the index",
 "Grandi investitori: titoli più comprati e più venduti":"Big investors: most bought and most sold stocks",
 "Insider: tutti gli acquisti di gruppo":"Insiders: all cluster purchases",
 "Altri # titoli con Premium":"# more stocks with Premium",
 "Community più ordinata":"A tidier Community","Filtri su una riga sola: mercato, long o short e ordine. Nell'app sul computer c'è la freccia per tornare indietro.":"Filters on a single row: market, long or short and sorting. The desktop app now has a back arrow.",
 "Numeri e linee sullo stesso periodo":"Numbers and lines over the same period","Bitcoin e le altre criptovalute mostrano numero e linea sugli stessi giorni, con lo stesso colore. I sussidi USA ora hanno l'esito in calendario.":"Bitcoin and the other cryptocurrencies show number and line over the same days, in the same colour. US jobless claims now have their result in the calendar.",
 "in # giorni":"in # days",
 "Salti di apertura sul grafico":"Opening gaps on the chart",
 "Azionario: tra gli indicatori di tendenza trovi i salti ancora aperti e quante volte su # si richiudono in # sedute.":"Stocks: among the trend indicators you find the gaps still open and how many times in # they close within # sessions.",
 "Potere d'acquisto accanto a Paesi":"Purchasing power next to Countries",
 "Prezzi, lavoro e carburanti di ogni Paese stanno ora nella scheda Paesi. La Community ha la sua pagina.":"Prices, jobs and fuel for each country are now in the Countries tab. The Community has its own page.",
 "Salti di apertura":"Opening gaps",
 "Salti":"Gaps",
 "Salto minimo %":"Minimum gap %",
 "Aperture lontane dalla chiusura del giorno prima e quante volte su # si richiudono":"Opens far from the previous close, and how many times in # they close",
 ") ancora aperto: si chiude a":") still open: it closes at",
 ". In casi simili è successo":". In similar cases it happened",
 "# volte su #":"# times in #",
 "# volta su #":"# time in #",
 "nelle # sedute dopo.":"in the # sessions after.",
 "Oggi nessun salto aperto nelle ultime # sedute.":"No open gap today in the last # sessions.",
 "Su questo titolo · # salti da #% in su":"On this stock · # gaps of #% or more",
 "Chiusi entro # sedute:":"Closed within # sessions:",
 
 "Misurato su # salti di # azioni dal # Più il salto è grande rispetto al movimento normale del titolo, meno spesso si chiude.":"Measured on # gaps in # stocks since # The larger the gap compared with the stock's normal move, the less often it closes.",
 "# BTC/blocco":"# BTC/block",
 // v9.613 card degli indici: mesi brevi e Novita'
 "gen feb mar apr mag giu lug ago set ott nov dic":"Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec",
 "Indici più chiari":"Clearer indices",
 "Azionario: ogni indice mostra il valore in punti e tre variazioni: ultimo giorno di mercato, da gennaio e 1 anno.":"Stocks: each index shows its value in points and three changes: last market day, since January and 1 year.",
 // v9.614 moderazione dei commenti
 "commento nascosto":"hidden comment","commenti nascosti":"hidden comments","eliminato dall'autore":"deleted by the author",
 "Questo commento è stato eliminato dal suo autore: non si può rimettere.":"This comment was deleted by its author: it cannot be restored.",
 // v9.617 Stagionalita' semplice
 "Anni di storia":"Years of history","anni":"years","Vista":"View","Dettaglio":"Detail",
 "Prossimi 12 mesi, in media":"Next 12 months, on average","Come si legge":"How to read it",
 "Come si è mosso in media lo strumento da questa data in avanti, negli anni scelti. Parte da 100 oggi. La fascia colorata è la prossima finestra.":"How the instrument moved on average from this date onwards, in the chosen years. It starts at 100 today. The coloured band is the next window.",
 "Prossima finestra":"Next window","Affidabile":"Reliable","Non affidabile":"Not reliable","Quando è affidabile":"When it is reliable",
 "almeno 10 anni di dati; stesso verso in almeno 7 anni su 10; risultato migliore di un periodo qualsiasi della stessa durata (test t ≥ 2); stesso verso spostando le date di 3 giorni e in entrambe le metà del periodo.":"at least 10 years of data; same direction in at least 7 years out of 10; better than any period of the same length (t-test ≥ 2); same direction when the dates shift by 3 days and in both halves of the period.",
 "storicamente al rialzo":"historically rising","storicamente al ribasso":"historically falling",
 "Anni in rialzo":"Years up","Anni in ribasso":"Years down","Rendimento medio":"Average return",
 "Periodo qualsiasi":"Any period","Rendimento medio di un periodo qualsiasi della stessa durata, negli stessi anni. Serve da confronto: la finestra vale solo se fa meglio.":"Average return of any period of the same length, in the same years. It is the benchmark: the window counts only if it does better.",
 "Anno peggiore":"Worst year","Ultimi 5 anni":"Last 5 years","Apri il grafico":"Open the chart","Anno per anno":"Year by year",
 "Dati insufficienti per questo periodo.":"Not enough data for this period.",
 "Stagionalità più semplice":"Simpler seasonality",
 "Per ogni strumento: i prossimi 12 mesi in media e la prossima finestra, con entrata, uscita e quante volte ha funzionato. Le tabelle restano in Dettaglio.":"For each instrument: the next 12 months on average and the next window, with entry, exit and how often it worked. The tables stay under Detail.",
 // v9.623 installazione su misura del browser
 "L'app si apre con #: se lo disinstalli non parte più.":"The app opens with #: if you uninstall it, the app will not start.",
 "Senza questo legame: apri EdgeValor in Safari e scegli File › Aggiungi al Dock.":"Without this dependency: open EdgeValor in Safari and choose File › Add to Dock.",
 "Apri il menu ··· di questa pagina":"Open this page's ··· menu","In alto o in basso a destra":"Top or bottom right",
 "Scegli «Apri in Safari»":"Choose “Open in Safari”","Scegli «Apri nel browser»":"Choose “Open in browser”","Poi premi di nuovo «Installa l'app»":"Then press “Install the app” again",
 "Nella barra dell'indirizzo di #":"In the # address bar","questo browser":"this browser","Nel menu di #":"In the # menu",
 "Tocca il menu ☰":"Tap the ☰ menu","In basso a destra in Samsung Internet":"Bottom right in Samsung Internet","Aggiungi pagina a › Schermata Home":"Add page to › Home screen","Conferma con «Aggiungi»":"Confirm with “Add”",
 "In alto o in basso a destra in Firefox":"Top or bottom right in Firefox","Installa":"Install",
 "In alto a destra in Safari":"Top right in Safari","Tocca i tre puntini ···":"Tap the three dots ···","Accanto all'indirizzo, in basso a destra":"Next to the address, bottom right","Condividi › Aggiungi alla schermata Home":"Share › Add to Home Screen","Lascia acceso «Apri come app web»":"Leave “Open as Web App” on","Premi l'icona delle app web":"Press the web apps icon","Nella barra dell'indirizzo di Firefox, a destra":"In the Firefox address bar, on the right","Aggiungi alla barra delle applicazioni":"Add to taskbar","EdgeValor si apre in una finestra sua":"EdgeValor opens in its own window","Altri strumenti › App › Installa questo sito come app":"More tools › Apps › Install this site as an app",
  "Firefox non crea app dai siti":"Firefox does not create apps from websites","Apri EdgeValor con #, già presente sul tuo computer":"Open EdgeValor with #, already on your computer",
 "Copia il link e aprilo lì":"Copy the link and open it there","Poi premi «Installa l'app» in alto":"Then press “Install the app” at the top",
 "Apri il menu ···":"Open the ··· menu","In alto a destra in Microsoft Edge":"Top right in Microsoft Edge","App › Installa EdgeValor":"Apps › Install EdgeValor",
 "Apri il menu ⋮":"Open the ⋮ menu","In alto a destra in Chrome":"Top right in Chrome","Trasmetti, salva e condividi › Installa EdgeValor":"Cast, save and share › Install EdgeValor",
 "Copia il link":"Copy the link","Link copiato: incollalo nell'altro browser.":"Link copied: paste it into the other browser.",
 // v9.625 pagina Mercati: dato in arrivo o non disponibile
 "in aggiornamento":"updating","non disponibile ora":"not available right now",
 // v9.626 card Crypto con la valutazione on-chain
 "Sottovalutato":"Undervalued","Molto caro":"Very expensive","sottovalutato":"undervalued","molto caro":"very expensive","Caro":"Expensive","on-chain · da # giorni":"on-chain · for # days","in # g":"in # d",
 // v9.628 fascia del drawdown nel grafico Simulato (novita')
 "Portafogli: il drawdown nel grafico":"Portfolios: drawdown on the chart",
 "Sotto il grafico Simulato una fascia mostra in ogni momento quanto il portafoglio era sotto il suo massimo, a confronto con il riferimento.":"Below the Simulated chart a strip shows at every moment how far the portfolio was below its peak, compared with the benchmark.",
});
EB_RX.unshift([/^Salto del (.+) \($/,(m,a)=>"Gap of "+a+" ("]);
