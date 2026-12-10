/* ---------- 00t_lingua.js - v8.05 TRADUTTORE DEL TERMINALE (italiano -> inglese) ----------
   Ultimo dei file 00_: parte dopo che 00a, 00b e i dizionari 00c..00s hanno riempito EB_EN ed EB_RX.
   Per ogni testo della pagina (e title, aria-label, placeholder) prova in quest'ordine:
     1) EB_EN["testo esatto"]
     2) SCHEMA CON I NUMERI: ogni numero diventa "#" ("Mediana delle prossime 4 settimane: +3.96%" ->
        "Mediana delle prossime # settimane: #%"); se lo schema e' nel dizionario i numeri si rimettono in ordine
     3) regole EB_RX (testi con nomi variabili, es. "in totale). Oggi: EUR")
     4) testi composti: si divide su " · ", " / ", ": ", " → " e si traduce ogni pezzo (es. "Rame · Metalli")
   Se nulla funziona il testo resta in italiano e finisce in ebLingua.mancanti() per il debug.
   NUMERI: stessa regola nel dizionario e qui (NUM): segno + o − facoltativo, cifre, punti, virgole, barre, due punti. */
EB_RX.unshift(
 [/^in totale\)\. Oggi: (.+)$/,"in total). Today: $1"],
 [/^le prossime quattro\. Barra e numero = anni in cui (.+) è salito su quelli osservati(.*)$/,(m,a,b)=>": the next four. Bar and number = years in which "+a+" rose out of those observed"+(b?"; next to it the typical change.":".")],
 [/^: le prossime quattro\. Barra e numero = anni in cui (.+) è salito su quelli osservati(.*)$/,(m,a,b)=>": the next four. Bar and number = years in which "+a+" rose out of those observed"+(b?"; next to it the typical change.":".")],
 [/^nelle ultime (\d+) settimane: (.+)$/,(m,n,r)=>"in the last "+n+" weeks: "+ebFrasi(r)],
 [/^\(produttori e banche che si coprono\): (.+)$/,(m,r)=>"(producers and banks hedging): "+ebFrasi(r)],
 [/^\(report TFF, informativo\): (.+)$/,(m,r)=>"(TFF report, informative): "+ebFrasi(r)],
 [/^\(([^)]*)\) · tassi negli ultimi (\d+) mesi: (.+)$/,(m,a,n,r)=>"("+a.replace("ª","th")+") · rates over the last "+n+" months: "+ebFrasi(r)],
 [/^(.+) forte \/ (.+) (forte|debole)$/,(m,a,b,c)=>a+" strong / "+b+" "+(c=="forte"?"strong":"weak")],
 [/^(.+) debole \/ (.+) (forte|debole)$/,(m,a,b,c)=>a+" weak / "+b+" "+(c=="forte"?"strong":"weak")],
 [/^(\S+) debole$/,"$1 weak"],[/^(\S+) forte$/,"$1 strong"],
 [/^· Notizia: (.+) →$/,(m,a)=>"· News: "+(EB_EN[a]||a)+" →"],
 [/^comprano (\S+)$/,"buying $1"],[/^vendono (\S+)$/,"selling $1"],[/^neutri su (\S+)$/,"neutral on $1"],
 [/^(.+): (NEUTRO|RIALZO|RIBASSO|PRESSIONE AL RIALZO|PRESSIONE AL RIBASSO)$/,(m,a,b)=>(EB_EN[a]||a)+": "+EB_EN[b]]
);
// frasi ricorrenti dentro testi con nomi variabili (si sostituiscono dentro il testo, dalla piu' lunga)
const EB_FR=[
 ["molto in acquisto su ","heavily buying "],["molto in vendita su ","heavily selling "],
 ["nella norma, nessuna indicazione.","normal, no indication."],["posizioni nella norma.","normal positions."],
 ["banche al minimo di ","banks at a low of "],["banche al massimo di ","banks at a high of "],
 ["hedge fund al minimo di ","hedge funds at a low of "],["hedge fund al massimo di ","hedge funds at a high of "],
 [" anni"," years"],
 ["(chiusura di short: spinta piu' debole)","(short covering: weaker push)"],
 ["(liquidazione di long: spinta piu' debole)","(long liquidation: weaker push)"],
 ["(nuovi short: trend ribassista sano)","(new shorts: healthy downtrend)"],
 ["(nuovi long: trend sano)","(new longs: healthy trend)"],
 ["(open interest stabile: nessuna conferma)","(stable open interest: no confirmation)"],
 [" punti (ferma)"," points (on hold)"],[" punti (rialzo)"," points (hiking)"],[" punti (taglio)"," points (cutting)"],
 [" (ferma)"," (on hold)"],[" (rialzo)"," (hiking)"],[" (taglio)"," (cutting)"],[" punti"," points"]
];
function ebFrasi(s){for(const [a,b] of EB_FR)s=s.split(a).join(b);return s;}
(function(){try{
 // selettore nel Profilo: IT / EN (si ricarica la pagina: ogni scheda si ridisegna nella lingua scelta)
 document.querySelectorAll("[data-lang]").forEach(b=>{b.classList.toggle("on",b.dataset.lang==EB_LANG);b.setAttribute("aria-pressed",b.dataset.lang==EB_LANG);
  b.onclick=()=>{if(b.dataset.lang==EB_LANG)return;try{localStorage.setItem("ebLang",b.dataset.lang);}catch(e){}location.reload();};});
 window.ebTr=s=>s;                                     // v9.10 testi fuori dalla pagina (PDF, avvisi): in italiano restano come sono
 if(EB_LANG!="en"){window.ebLingua={lang:EB_LANG};return;}
 const SALTA=/^(SCRIPT|STYLE|TEXTAREA|CODE)$/,ATTR=["title","aria-label","placeholder"],manca=new Set();
 const NUM=/[+\-−]?\d[\d.,/:]*/g,SEP=[" · "," / ",": "," → "];
 // traduce un testo gia' normalizzato; null = nessuna traduzione
 function cerca(k,prof){
  if(!k)return null;
  let o=EB_EN[k];if(o!=null)return o;
  const nn=k.match(NUM);
  if(nn){const sc=k.replace(NUM,"#"),v=EB_EN[sc];if(v!=null){let i=0;return v.replace(/#/g,()=>nn[i++]??"");}}
  for(const [r,s] of EB_RX){if(r.test(k))return k.replace(r,s);}
  if(prof<3)for(const sp of SEP){if(k.includes(sp)){const p=k.split(sp);let cambia=false;
    const t=p.map(x=>{const y=cerca(x.trim(),prof+1);if(y!=null&&y!=x.trim()){cambia=true;return x.replace(x.trim(),y);}return x;});
    if(cambia)return t.join(sp);}}
  return null;}
 function tr(v){const k=v.replace(/\s+/g," ").trim();if(!k||!/[A-Za-zÀ-ù]/.test(k))return null;
  const o=cerca(k,0);
  if(o==null){if(/[àèéìòù]|\b(il|la|di|che|per|non|con|dal|della|del)\b/i.test(k))manca.add(k);return null;}
  if(o==k)return null;
  return v.match(/^\s*/)[0]+o+v.match(/\s*$/)[0];}
 function elem(e){for(const a of ATTR){const v=e.getAttribute&&e.getAttribute(a);if(v){const o=tr(v);if(o!=null)e.setAttribute(a,o.trim());}}}
 function giro(r){
  if(r.nodeType==3){const p=r.parentElement;if(p&&!SALTA.test(p.tagName)&&!p.closest("[data-noi18n]")){const o=tr(r.nodeValue);if(o!=null)r.nodeValue=o;}return;}
  if(r.nodeType!=1||(r.closest&&r.closest("[data-noi18n]")))return;
  if(SALTA.test(r.tagName)){elem(r);return;}               // v9.10 caselle di testo: si traduce il placeholder, non quello che scrive l'utente
  elem(r);
  const w=document.createTreeWalker(r,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT,{acceptNode:n=>n.nodeType==1&&(n.hasAttribute("data-noi18n")||(SALTA.test(n.tagName)&&(elem(n),true)))?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});
  let n;while(n=w.nextNode()){if(n.nodeType==3){const o=tr(n.nodeValue);if(o!=null)n.nodeValue=o;}else elem(n);}}
 // v9.10 stesso traduttore per i testi che non passano dalla pagina: PDF (01b_pdf.js) e finestre di avviso
 window.ebTr=s=>{if(s==null||typeof s!="string")return s;const o=tr(s);return o==null?s:o;};
 giro(document.body);document.title=document.title.replace("Terminale di analisi dei mercati","Market analysis terminal");
 // ogni cosa disegnata dopo (schede, popup, tabelle) passa dal traduttore prima di essere mostrata
 new MutationObserver(ms=>{for(const m of ms){if(m.type=="childList")m.addedNodes.forEach(giro);
  else if(m.type=="characterData")giro(m.target);else if(m.type=="attributes")elem(m.target);}})
  .observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:ATTR});
 window.ebLingua={lang:EB_LANG,mancanti:()=>[...manca]};
}catch(e){console.error("[EdgeValor] lingua:",e);}})();
Object.assign(EB_EN,{"Hai già 2 azioni nella watchlist": "You already have 2 stocks in your watchlist", "Con Premium la watchlist è senza limiti, con alert sugli acquisti degli insider e sui conti appena escono.": "With Premium your watchlist has no limits, with alerts on insider purchases and on earnings as soon as they are released.", "Segnali COT di valute e mercati; azioni: Forza, insider, grossi investitori, conti usciti": "COT signals on currencies and markets; stocks: Strength, insiders, big investors, earnings released", "Alert sui conti e sui grossi investitori": "Alerts on earnings and big investors", "Quando un'azione della tua watchlist pubblica i conti ricevi subito una notifica, appena esce il comunicato ufficiale. Con Premium anche le mosse dei grossi investitori sulle azioni che segui. Il piano Basic segue fino a 2 azioni.": "When a stock in your watchlist releases earnings you get a notification right away, as soon as the official release is out. With Premium also the moves of big investors on the stocks you follow. The Basic plan follows up to 2 stocks."});
Object.assign(EB_EN,{"Carburanti in Europa": "Fuel prices in Europe", "settimana del": "week of", "# più cara su #": "# most expensive of #", "Media UE": "EU average", "media UE": "EU average", "Tasse": "Taxes", "4 sett.": "4 wks", "Prezzo medio alla pompa della settimana in ogni paese dell'Unione europea, in euro al litro, tasse incluse. Tasse = accise e IVA sul prezzo. Colori: rosso = sopra la media UE o in aumento, verde = sotto la media o in calo.": "Average pump price of the week in each European Union country, in euro per litre, taxes included. Taxes = excise duties and VAT on the price. Colours: red = above the EU average or rising, green = below the average or falling.", "Aggiornamento scheda Potere d'acquisto": "Purchasing power tab update", "Nuova card Carburanti in Europa: benzina e gasolio nei 27 paesi UE, con la media europea, la quota di tasse e le variazioni a 4 settimane e a 1 anno. Il paese scelto in alto è evidenziato.": "New Fuel prices in Europe card: petrol and diesel in the 27 EU countries, with the European average, the tax share and the 4-week and 1-year changes. The country chosen at the top is highlighted."});
Object.assign(EB_EN,{"investiti il #": "invested on #", "investiti nel #": "invested in #", "seguendo il portafoglio, ribilanciato ogni mese": "following the portfolio, rebalanced every month", "in # anni": "in # years", "in # anno": "in # year", "dal #": "since #", "media in # anni": "average over # years", "media in # anno": "average over # year", "media dal #": "average since #", "su # mesi": "over # months", "Aggiornamento scheda Portafogli": "Portfolios tab update", "La testata del portafoglio segue il periodo scelto in alto: valore finale, percentuale, rendimento annuo, drawdown, volatilità e mesi positivi sono tutti dello stesso periodo.": "The portfolio header follows the period chosen at the top: final value, percentage, annual return, drawdown, volatility and positive months all refer to the same period."});
Object.assign(EB_EN,{"dato di": "data for", "in corso": "now", "tra # g # h": "in # d # h", "Paura da confermare": "Fear to be confirmed", "Fiducia da confermare": "Confidence to be confirmed", "Neutro da confermare": "Neutral to be confirmed"});
Object.assign(EB_EN,{"Prossimi dati in elenco": "Upcoming data as a list", "Tolta la card dei prossimi dati: gli eventi della settimana sono nell'Agenda, con il conto alla rovescia accanto all'evento chiave.": "Removed the upcoming data card: this week's events are in the Agenda, with the countdown next to the key event."});
Object.assign(EB_EN,{"Quando escono questa settimana": "When they come out this week", "e altri # nell'Agenda": "and # more in the Agenda", "Vai all'Agenda della settimana": "Go to this week's Agenda", "I prossimi dati ad alto impatto sono un elenco semplice di date e orari; l'analisi dell'evento chiave è nell'Agenda, con il conto alla rovescia.": "Upcoming high-impact data are a simple list of dates and times; the key event analysis is in the Agenda, with the countdown."});
Object.assign(EB_EN,{"e # altro nell'Agenda": "and # more in the Agenda", "Oggi": "Today", "Domani": "Tomorrow"});
Object.assign(EB_EN,{"Grazie per aver segnalato questo commento: il nostro team farà una revisione entro 24 ore.": "Thank you for reporting this comment: our team will review it within 24 hours."});
Object.assign(EB_EN,{"Community: 👍 e 👎 colorati e una bandierina gialla per segnalare un commento. Il nostro team rivede ogni segnalazione entro 24 ore.": "Community: coloured 👍 and 👎 and a yellow flag to report a comment. Our team reviews every report within 24 hours."});
Object.assign(EB_EN,{"Mercati: copertine rinnovate": "Markets: new covers", "Paesi e Notizie hanno ora un disegno proprio: la classifica dei paesi e le uscite dei dati con la reazione del prezzo.": "Countries and News now have their own design: the country ranking and data releases with the price reaction."});
Object.assign(EB_EN,{"Vedi tutti":"See all"});
Object.assign(EB_EN,{"20-64 anni":"aged 20-64"});
Object.assign(EB_EN,{"Pagine più pulite":"Cleaner pages","Meno scritte di spiegazione (restano nella (i)), nomi interi senza puntini e la barra di cosa compone un litro di carburante di nuovo visibile.":"Fewer explanatory captions (they stay in the (i)), full names without ellipses, and the bar showing what makes up a litre of fuel is visible again."});
Object.assign(EB_EN,{"Community: ora puoi mettere 👍 o 👎 anche sul tuo commento.":"Community: you can now give 👍 or 👎 to your own comment too."});
Object.assign(EB_EN,{"Uscito": "Released", "Il dato": "The figure", "prima": "before", "Tassi alzati": "Rates raised", "Tassi tagliati": "Rates cut", "tasso ufficiale": "official rate", "Tassi invariati": "Rates unchanged", "In arrivo domani": "Due tomorrow", "Tasso ufficiale dal giorno dopo": "Official rate from the next day", "In arrivo": "Coming", "Valore ufficiale": "Official value", "Decisione sui tassi": "Rate decision", "Reazione dei tassi": "Rate reaction", "Tasso USA a 2 anni": "US 2-year yield", "Tasso euro a 2 anni": "Euro 2-year yield", "una giornata normale": "a normal day", "Tasso USA a 2 anni a fine giornata": "US 2-year yield at day's end", "Tasso euro a 2 anni a fine giornata": "Euro 2-year yield at day's end", "Il mercato vede tassi più alti": "Market sees higher rates", "Il mercato vede tassi più bassi": "Market sees lower rates", "Nella norma": "Within normal range", "Prima ora": "First hour", "nell'ora dopo l'annuncio": "in the hour after the release", "il normale": "normal", "Decisione della Fed": "Fed decision", "Decisione della BCE": "ECB decision", "Decisione della Banca d'Inghilterra": "Bank of England decision", "Decisione della Banca del Giappone": "Bank of Japan decision", "Decisione della Banca nazionale svizzera": "Swiss National Bank decision", "Decisione della Banca del Canada": "Bank of Canada decision", "Decisione della Banca d'Australia": "Reserve Bank of Australia decision", "Decisione della Banca della Nuova Zelanda": "Reserve Bank of New Zealand decision", "Uscita l'inflazione USA": "US inflation released", "Uscita l'inflazione PCE USA": "US PCE inflation released", "Usciti i prezzi alla produzione USA": "US producer prices released", "Usciti i nuovi posti di lavoro USA": "US payrolls released", "Uscite le vendite al dettaglio USA": "US retail sales released", "Uscite le offerte di lavoro USA": "US job openings released", "Uscito il PIL USA": "US GDP released", "Esito: dopo l'uscita la notizia chiave dell'Agenda mostra il dato, la reazione del tasso a 2 anni e la mossa della prima ora.": "Outcome: after the release the Agenda's key event shows the figure, the 2-year yield reaction and the first-hour move.", "Aggiornamento scheda Dashboard": "Dashboard update", "Dollaro più forte": "Dollar stronger", "Dollaro più debole": "Dollar weaker", "Dollaro nella norma": "Dollar within normal range", "Euro più forte": "Euro stronger", "Euro più debole": "Euro weaker", "Euro nella norma": "Euro within normal range", "Sterlina più forte": "Pound stronger", "Sterlina più debole": "Pound weaker", "Sterlina nella norma": "Pound within normal range", "Yen più forte": "Yen stronger", "Yen più debole": "Yen weaker", "Yen nella norma": "Yen within normal range", "Dollaro canadese più forte": "Canadian dollar stronger", "Dollaro canadese più debole": "Canadian dollar weaker", "Dollaro canadese nella norma": "Canadian dollar within normal range", "Dollaro australiano più forte": "Australian dollar stronger", "Dollaro australiano più debole": "Australian dollar weaker", "Dollaro australiano nella norma": "Australian dollar within normal range", "Dollaro neozelandese più forte": "New Zealand dollar stronger", "Dollaro neozelandese più debole": "New Zealand dollar weaker", "Dollaro neozelandese nella norma": "New Zealand dollar within normal range", "Franco svizzero più forte": "Swiss franc stronger", "Franco svizzero più debole": "Swiss franc weaker", "Franco svizzero nella norma": "Swiss franc within normal range", "gennaio #": "January #", "febbraio #": "February #", "marzo #": "March #", "aprile #": "April #", "maggio #": "May #", "giugno #": "June #", "luglio #": "July #", "agosto #": "August #", "settembre #": "September #", "ottobre #": "October #", "novembre #": "November #", "dicembre #": "December #"});
Object.assign(EB_EN,{"Fed e BCE: la decisione sui tassi compare nell'Agenda pochi minuti dopo l'annuncio, letta dal comunicato ufficiale.":"Fed and ECB: the rate decision appears in the Agenda a few minutes after the announcement, read from the official statement."});
Object.assign(EB_EN,{"In arrivo stasera":"Coming tonight"});
Object.assign(EB_EN,{"Esito in arrivo":"Outcome coming"});
Object.assign(EB_EN,{"Sito in inglese":"Website in English","La pagina di presentazione ora è anche in inglese: edgevalor.com/en, da condividere con chi non parla italiano.":"The presentation page is now also in English: edgevalor.com/en, to share with people who don't speak Italian."});
Object.assign(EB_EN,{"Nuovo logo":"New logo","Nuovo logo EdgeValor: l'icona EV a tratto unico, su sito, terminale e icona del browser.":"New EdgeValor logo: the single-stroke EV icon, on the website, the terminal and the browser icon."});
Object.assign(EB_EN,{"Precedente":"Previous","Attuale":"Current","Periodo":"Period","Momentum":"Momentum","Variazione":"Change","Volatilità vs giornata normale":"Volatility vs a normal day","Volatilità vs ora normale":"Volatility vs a normal hour","USA a 2 anni":"US 2-year","euro a 2 anni":"Euro 2-year"});
Object.assign(EB_EN,{"volatilità":"volatility","vs il solito":"vs usual"});
Object.assign(EB_EN,{"Agenda: l'esito delle notizie ora si legge in righe tecniche: precedente e attuale, momentum e volatilità in %.":"Agenda: news outcomes now read as technical rows: previous and current, momentum and volatility in %."});
Object.assign(EB_EN,{"▲ RIMBALZO IN CORSO":"▲ REBOUND IN PROGRESS","CONCLUSA":"CLOSED","Uscita":"Exit","dal":"since","giorno":"day","giorni":"days","domani la card sparisce":"the card disappears tomorrow","Uscita verificata alla chiusura":"Exit confirmed at the close","Rimbalzi in corso":"Rebounds in progress","Conclusi ieri":"Closed yesterday","1) Copia l'ISIN e cercalo nel tuo broker. 2) Soglia di entrata: la condizione si verifica alla chiusura della borsa USA, nella finestra indicata (lancetta in fondo). 3) In corso: la soglia di uscita si aggiorna ogni sera. 4) Soglia di uscita: la prima chiusura oltre la soglia conclude il rimbalzo.":"1) Copy the ISIN and search it in your broker. 2) Entry threshold: the condition is checked at the US close, in the window shown (gauge at the end). 3) In progress: the exit threshold updates every evening. 4) Exit threshold: the first close beyond the threshold ends the rebound."});
Object.assign(EB_EN,{"Avvisi.":"Alerts.","Automatici per ogni Premium: campanella, telefono e Telegram, a ogni cambio di stato della card.":"Automatic for every Premium user: bell, phone and Telegram, at every change of the card status."});
Object.assign(EB_EN,{"Indici ETF: anche i rimbalzi in corso mostrano la soglia di uscita e una sola riga di stato; i passi sono nella (i).":"ETF indices: rebounds in progress also show the exit threshold and a single status line; the steps are in the (i)."});
