/* ---------- AGENTE EDGEVALOR · 1. CAPIRE LA DOMANDA (v9.700) ----------
   COSA FA: prende quello che l'utente scrive (italiano o inglese, anche con errori) e restituisce
     { atto, argomento, oggetti, numeri, lingua, sicurezza }.
   COME: 1) si puliscono le parole (accenti, apostrofi, maiuscole);
         2) si riconoscono gli OGGETTI: mercati, coppie, crypto, titoli, paesi, profili (elenchi + correzione degli errori);
         3) un piccolo MODELLO NEURALE addestrato da noi (strumenti/assistente/addestra.py) decide che cosa vuole l'utente
            ("atto": definizione, valore, confronto, apri...) e di quale argomento parla (uno dei 179 della conoscenza);
         4) se nel testo c'e' proprio il nome di un argomento, quel nome conta di piu' del modello.
   CAPIRE avviene tutto nel browser. Il testo esce solo per le risposte avanzate (7_lettore.js), come scritto nelle Note legali.
   RISERVATEZZA: qui arriva solo il testo della domanda, mai email, pagamenti o dati dell'account.
   USATO ANCHE DALL'ADDESTRAMENTO (Node): le caratteristiche ("tracce") delle frasi si calcolano con QUESTO file, cosi'
   il modello impara esattamente quello che vedra' qui. Se si cambia tracce() o norma() bisogna riaddestrare.
   DEBUG (F12): ebAgente.capisci("com'è messo l'oro?") */
(function(radice){
 const A=radice.EB_AGENTE=radice.EB_AGENTE||{};
 const NB=1<<15;                                              // caselle delle tracce (deve essere uguale in addestra.py)
 // --- parole ---
 const MILA={due:2,tre:3,quattro:4,cinque:5,sei:6,sette:7,otto:8,dieci:10,venti:20,trenta:30,cinquanta:50,cento:100};
 // v9.703 L'ORECCHIO (Ya, 30/12/2026: a voce "analizza l'oro" arrivava scritto "analizza loro"): il riconoscimento vocale scrive il pronome al posto del metallo.
 // Si corregge solo dove il pronome non avrebbe senso: dopo un verbo o una preposizione da mercato e senza un verbo al plurale dopo ("cosa fanno loro" resta).
 const LORO=/(^|[\s,.;:!?])(analizz\w*|analisi|prezz\w*|quota\w*|vale|valore|valgono|compr\w*|vend\w*|investi\w*|invest\w*|mett\w*|mess[oi]|su|sul|sull|nel|nell|del|dell|dall|va|sta|andra|andrà|andato|sale|salira|salirà|salito|scende|scendera|scenderà|sceso|grafico|mostra\w*|mostrami|apri|parlami|dimmi|quanto|come|cosa fa|cosa farà|perche|perché|e|o|oppure|tra|fra|oggi|adesso|confronta|meglio|argento|dollaro|bitcoin|euro) loro(?=$|[\s,.;:!?])(?! (?:due|tre|quattro|stess\w*|sono|hanno|fanno|dicono|stanno|vanno|che|clienti|soldi|conti|dati|volta|parte|posizion\w*|portafogl\w*|azion\w*|titol\w*))/gi,
  LORO2=/(^|\s)(di|con|per|contro) loro(?=$|[\s,.;:!?])/gi,TEMA=/\b(?:prezz\w*|grafico|quotazion\w*|stagional\w*|posizion\w*|analisi|prevision\w*|drawdown|storia|andamento|rendiment\w*|mes[ei] miglior\w*|volatil\w*|correlazion\w*)\b/i;
 // v9.711 (Ya, 30/12/2026: a voce "sì, sempre l'oro, sempre l'oro" -> "Sì sempre loro sempre loro"): una frase fatta solo di riempitivi e "loro" parla del metallo
 const SOLO_LORO=/^[\s,.!?]*(?:(?:s[iì]|no|ok|okay|va bene|allora|dai|beh|ma|e|poi|anche|ancora|sempre|solo|proprio|intendo|intendevo|dico|dicevo|parlo|parlavo di|parlo di|voglio|vorrei|di|su|quello|esatto|giusto|adesso|ora|oggi|invece|loro)[\s,.!?]*){2,12}$/i;
 const orecchio=q=>{let s=String(q==null?"":q).replace(/(?:^|\s)(?:ehi|hey|ei|ok|okay)[,\s]+(?:google|siri|alexa|gemini)\b[\s,.!?]*/gi," ").trim()||String(q||"");if(!/\bloro\b/i.test(s)||/l'oro/i.test(s))return s;if(SOLO_LORO.test(s))return s.replace(/\bloro\b/gi,"l'oro");const x=s.replace(LORO,(m,a,b)=>`${a}${b} l'oro`);if(x!=s)return x;if(/^\s*loro\s*[?!.]*\s*$/i.test(s)||/^\s*loro (?:oggi|adesso|ora|sale|scende|quanto|come|in |va |sta |vale|costa|perch[eé]|crolla|vola)/i.test(s))return s.replace(/loro/i,"l'oro");return TEMA.test(s)?s.replace(LORO2,(m,a,b)=>a+({di:"dell'oro",con:"con l'oro",per:"per l'oro",contro:"contro l'oro"})[b.toLowerCase()]):s;};A.orecchio=orecchio;
 const MILE={due:2,tre:3,quattro:4,cinque:5,sei:6,sette:7,otto:8,nove:9,dieci:10,dodici:12,quindici:15,venti:20,venticinque:25,trenta:30,quaranta:40,cinquanta:50,sessanta:60,settanta:70,ottanta:80,novanta:90,cento:100,duecento:200,trecento:300,cinquecento:500},CENTI={mille:1000,cento:100,duecento:200,trecento:300,quattrocento:400,cinquecento:500,seicento:600,settecento:700,ottocento:800,novecento:900};
 // v9.814 (giro 57: "centoventi euro al mese" non si leggeva e il conto diventava 1.000 € al mese): i numeri composti scritti in lettere. Quelli semplici ("venti", "cento", "mille") restano alle regole qui sotto
 const UNI9={uno:1,un:1,due:2,tre:3,quattro:4,cinque:5,sei:6,sette:7,otto:8,nove:9},DIX={dieci:10,undici:11,dodici:12,tredici:13,quattordici:14,quindici:15,sedici:16,diciassette:17,diciotto:18,diciannove:19},DEC={vent:20,trent:30,quarant:40,cinquant:50,sessant:60,settant:70,ottant:80,novant:90};
 function letto(w){if(!w)return 0;if(UNI9[w])return UNI9[w];if(DIX[w])return DIX[w];let m=/^(.*?)mila(.*)$/.exec(w);if(m&&m[1]){const a=letto(m[1]),b=letto(m[2]);return a&&b!=null&&(b||!m[2])?a*1000+b:null;}if(/^mille/.test(w)){const b=letto(w.slice(5));return b!=null&&(b||w.length==5)?1000+b:null;}
  for(const re of [/^(due|tre|quattro|cinque|sei|sette|otto|nove)?cento(.*)$/,/^(due|tre|quattro|cinque|sei|sette|otto|nove)?cent(o.+)$/]){m=re.exec(w);if(!m)continue;const b=letto(m[2]);if(b!=null&&(b||!m[2]))return (m[1]?UNI9[m[1]]:1)*100+b;}m=/^(vent|trent|quarant|cinquant|sessant|settant|ottant|novant)(?:[ia])?(uno|un|due|tre|quattro|cinque|sei|sette|otto|nove)?$/.exec(w);return m?DEC[m[1]]+(m[2]?UNI9[m[2]]:0):null;}
 const COMP=/\b(?:(?:due|tre|quattro|cinque|sei|sette|otto|nove)?cento?|mille|(?:[a-z]+?)mila|(?:vent|trent|quarant|cinquant|sessant|settant|ottant|novant)[ia]?)(?:cento?|vent|trent|quarant|cinquant|sessant|settant|ottant|novant|dieci|undici|dodici|tredici|quattordici|quindici|sedici|dicia|diciotto|due|tre|quattro|cinque|sei|sette|otto|nove|uno?\b)[a-z]*/g;
 const cifra=w=>{const v=letto(w);return v>20&&v<1e6?String(v):w;};A.cifre=s=>s.replace(COMP,cifra).replace(/\b(mille|cento|duecento|trecento|quattrocento|cinquecento|seicento|settecento|ottocento|novecento)(?=\s*(?:€|euro\b|dollari\b))/g,(m,n)=>CENTI[n]);
 const norma=s=>String(s||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[’‘`´]/g,"'").replace(/×/g,"x").replace(COMP,cifra)
  // v9.805 "10mila euro", "5k euro", "sessantamila euro" sono una somma, non il cambio EUR/USD (giro dal vivo 50): la cifra va scritta per esteso prima di leggere la valuta
  .replace(/(\d+)\s*(?:k|mila|thousand)(?=\s*(?:€|eur\b|euro\b|dollari\b|dollars?\b|\$|usd\b))/g,"$1000").replace(/\b(due|tre|quattro|cinque|sei|sette|otto|nove|dieci|dodici|quindici|venti|venticinque|trenta|quaranta|cinquanta|sessanta|settanta|ottanta|novanta|cento|duecento|trecento|cinquecento)mila(?=\s*(?:€|euro\b|dollari\b))/g,(m,n)=>MILE[n]+"000").replace(/\b(mille|cento|duecento|trecento|quattrocento|cinquecento|seicento|settecento|ottocento|novecento)(?=\s*(?:€|euro\b|dollari\b))/g,(m,n)=>CENTI[n])
  .replace(/(\d)\s*(?:€|eur\b|euro\b|dollari\b|dollars?\b|\$|usd\b)/g,"$1 xsx ").replace(/(?:€|\$)\s*(\d[\d.,]*)/g,"$1 xsx ").replace(/€/g," euro ").replace(/(\d)[ .](?=\d{3}\b)/g,"$1").replace(/(\d),(\d)/g,"$1.$2").replace(/(\d+)\s*(?:k|mila|thousand)\b/g,"$1000")
  .replace(/\b(due|tre|quattro|cinque|sei|sette|otto|dieci|venti|trenta|cinquanta|cento)mila\b/g,(m,n)=>MILA[n]+"000").replace(/\b(?:mille|a thousand|one thousand)\b/g,"1000");
 const parole=s=>(norma(s).match(/[a-z0-9&%$]+(?:[.\/][a-z0-9]+)*/g)||[]);
 // --- distanza tra due parole (lettere sbagliate, mancanti, scambiate), al massimo mx ---
 function distanza(a,b,mx){const n=a.length,m=b.length;if(Math.abs(n-m)>mx)return mx+1;
  let p2=null,p=Array.from({length:m+1},(_,i)=>i);
  for(let i=1;i<=n;i++){const c=[i];let mn=i;
   for(let j=1;j<=m;j++){const k=a[i-1]==b[j-1]?0:1;let v=Math.min(p[j]+1,c[j-1]+1,p[j-1]+k);
    if(p2&&i>1&&j>1&&a[i-1]==b[j-2]&&a[i-2]==b[j-1])v=Math.min(v,p2[j-2]+1);c[j]=v;if(v<mn)mn=v;}
   if(mn>mx)return mx+1;p2=p;p=c;}
  return p[m];}
 // --- elenco degli oggetti: "nome normalizzato" -> [{t:tipo,k:codice}] ---
 const VALUTE=["EUR","GBP","AUD","NZD","USD","CAD","CHF","JPY","MXN","BRL","ZAR"];   // ordine di mercato: la prima e' la base
 let DZ=new Map(),PAROLE=new Set(),MAXN=5,TITOLI=null,COMUNI=new Map(),TICK=null;
 const chiave=s=>parole(s).join(" ");
 function aggiungi(nome,o){const k=chiave(nome);if(!k)return;const L=DZ.get(k)||[];if(!L.some(x=>x.t==o.t&&x.k==o.k))L.push(o);DZ.set(k,L);}
 function preparaOggetti(E){DZ=new Map();
  E.forEach(([t,k,it,en])=>[...it,...en].forEach(n=>aggiungi(n,{t,k})));
  // coppie di valute scritte attaccate o con la barra: EURUSD, eur/usd
  VALUTE.forEach((a,i)=>VALUTE.slice(i+1).forEach(b=>{const o={t:"f",k:a+b};[a+b,a+"/"+b,a+" "+b].forEach(n=>aggiungi(n,o));}));
  [["eurodollaro","EURUSD"],["euro dollaro","EURUSD"],["euro/dollaro","EURUSD"],["euro dollar","EURUSD"],["dollaro yen","USDJPY"],["cable","GBPUSD"]].forEach(([n,k])=>aggiungi(n,{t:"f",k}));}
 // titoli: dal file dell'Azionario (indice.json). Il nome intero sempre; la prima parola solo se non e' una parola comune (AMB)
 const CODE=/\b(inc|corp|corporation|company|co|plc|spa|s\.p\.a|sa|s\.a|ag|nv|n\.v|ltd|limited|group|gruppo|holdings|holding|the|se|ab|asa|oyj|class|cl|a|b|c|kgaa|s\.a\.b|de|cv|adr|trust|reit|incorporated|international|technologies|technology)\b\.?/g;
 const FAMOSI={google:"GOOGL",alphabet:"GOOGL",facebook:"META",meta:"META","meta platforms":"META",apple:"AAPL",amazon:"AMZN",tesla:"TSLA",nvidia:"NVDA",microsoft:"MSFT",netflix:"NFLX",
  "coca cola":"KO","mc donald":"MCD",mcdonald:"MCD",mcdonalds:"MCD","jp morgan":"JPM",jpmorgan:"JPM",berkshire:"BRK-B","berkshire hathaway":"BRK-B",eni:"ENI.MI",enel:"ENEL.MI",intesa:"ISP.MI",
  "intesa sanpaolo":"ISP.MI",unicredit:"UCG.MI",ferrari:"RACE.MI",stellantis:"STLAM.MI",generali:"G.MI",leonardo:"LDO.MI","poste italiane":"PST.MI",moncler:"MONC.MI",lvmh:"MC.PA",asml:"ASML.AS",
  sap:"SAP.DE",volkswagen:"VOW3.DE",bmw:"BMW.DE",mercedes:"MBG.DE",toyota:"7203.T",intel:"INTC",amd:"AMD",disney:"DIS",nike:"NKE",visa:"V",mastercard:"MA",paypal:"PYPL",boeing:"BA",exxon:"XOM",
  chevron:"CVX",pfizer:"PFE","johnson & johnson":"JNJ","eli lilly":"LLY",lilly:"LLY",palantir:"PLTR",coinbase:"COIN",uber:"UBER",airbnb:"ABNB",shopify:"SHOP",oracle:"ORCL",salesforce:"CRM",adobe:"ADBE",
  saipem:"SPM.MI",terna:"TRN.MI",snam:"SRG.MI",campari:"CPR.MI","monte dei paschi":"BMPS.MI",mps:"BMPS.MI","telecom italia":"TIT.MI",tim:"TIT.MI",broadcom:"AVGO",walmart:"WMT",costco:"COST",starbucks:"SBUX"};
 // NOTI (strumenti/assistente/titoli_noti.txt): "ford", "siemens", "banco bpm" -> codice; ASSENTI: aziende famose che il terminale non segue
 let NOTI={},ASSENTI=[];const noti=(n,a)=>{NOTI=n||{};ASSENTI=Object.keys(a||{}).map(k=>[" "+chiave(k)+" ",a[k]]);},assente=q=>{const s=" "+parole(q).join(" ")+" ",z=ASSENTI.find(x=>s.includes(x[0]));return z?z[1]:null;};
 // nomi di aziende che sono anche parole comuni: il contesto dice quando NON sono l'azienda ("pagare con visa", "meta' del capitale", "condizioni generali")
 const AZI=/\b(?:azion\w*|titol\w*|stocks?|shares?|ticker|societ\w*|aziend\w*|compan\w*)\b/,NONE={paypal:/\b(?:pag\w*|cart[ae]|accett\w*|abbon\w*|pay\b|paying|cards?|accept\w*|subscri\w*|premium|transazion\w*|blocc\w*|conto|account|bancomat|bonific\w*)\b/,google:/\b(?:access\w*|acced\w*|entr(?:are|o|a)\b|login|log in|sign (?:in|up)|registr\w*|account|password|play|store|drive|calendar|chrome|traduttore|translate)\b/,apple:/\b(?:acced\w*|accesso|login|log in|sign (?:in|up)|registr\w*|apple pay|app store|id)\b/,gas:/\b(?:luce|bollett\w*|pag\w*|pay|paying|europe\w*|ttf|settiman\w*|elettric\w*|casa|riscald\w*|cucin\w*|consum\w*|famigli\w*|metro cubo|electricity|household|bills?|heating|carburant\w*|benzina)\b/,visa:/\b(?:pag\w*|cart[ae]|accett\w*|abbon\w*|pay\w*|cards?|accept\w*|subscri\w*)\b/,meta:/\bmeta (?:di|del|dei|della|delle|dell|degli|dello|e meta|prezzo|anno|mese|capitale|strada)\b|\b(?:a|la|alla|per|una|circa|quasi|oltre|della|dalla) meta\b/,generali:/\b(?:condizion\w*|regol\w*|spese|cost\w*|informazion\w*|termini|linee|dati|elezion\w*|consigli) generali\b/,telecom:/\b(?:settore|sector|aziende|titoli) telecom\b/,square:/\bsquare (?:root|meters?|feet)\b/,ups:/\bups and downs\b/,intesa:/\b(?:d|buona|di|una|un) intesa\b(?! sanpaolo)/,poste:/\b(?:vengono|sono|state) poste\b/,hp:/\bhp (?:motor|cavalli)\b/};
 NONE.mastercard=NONE.paypal=NONE.amex=NONE["american express"]=NONE.visa;
 const falso=(k,t,q)=>k=="msci"&&/\bmsci (?:world|mondo|emerging|em\b|europe|usa|acwi|all|china|italy|asia|japan|india|small|value|quality|momentum|min\w*)/.test(t)||k=="meta"&&/met[àá]/i.test(q)||k=="dell"&&(/dell\s?['’‘`´]/i.test(q)||linguaParole(q)!="en"&&/\bdell (?!(?:e|o|con|vs|contro|and|or|technologies|inc|stock)\b)[a-z0-9]/.test(t))||NONE[k]&&NONE[k].test(t)&&!AZI.test(t);   // "dell'oro" non e' Dell
 function preparaTitoli(L,AMB){TITOLI=new Map();TICK=new Map();const amb=new Set(AMB||[]),una={};
  (L||[]).forEach(x=>{TICK.set(x.t.toUpperCase(),x.t);const b=x.t.split(".")[0].toUpperCase();if(!TICK.has(b))TICK.set(b,x.t);
   const pieno=chiave(norma(x.n).replace(/[.,]/g," ").replace(CODE," "));if(!pieno)return;const p=pieno.split(" ")[0];
   if(amb.has(pieno)){if(!COMUNI.has(pieno))COMUNI.set(pieno,x.t);}else if(!TITOLI.has(pieno))TITOLI.set(pieno,x.t);
   if(p.length>=4)una[p]=una[p]===undefined?x.t:null;});
  Object.keys(una).forEach(p=>{if(una[p]&&!amb.has(p)&&!DZ.has(p)&&!TITOLI.has(p))TITOLI.set(p,una[p]);});
  const c=new Set((L||[]).map(x=>x.t));Object.keys(FAMOSI).forEach(n=>{if(c.has(FAMOSI[n]))TITOLI.set(chiave(n),FAMOSI[n]);});Object.keys(NOTI).forEach(n=>{if(c.has(NOTI[n]))TITOLI.set(chiave(n),NOTI[n]);});ASSENTI.forEach(x=>TITOLI.delete(x[0].trim()));}
 const SIGLE=new Set("COT VIX ETF ETC PIL GDP CPI NFP PCE PPI ISM PMI RSI ATR SMA EMA USD EUR GBP JPY CHF CAD AUD NZD FED BCE ECB IT EN OK AI IA TV PC PDF API IPO ROE FCF EPS PE PAC BTP SI NO SU GIU AL IL LA LO UN DI DA IN CON PER TRA FRA SE MA HO HA E O A I MI TI CI VI ON OR IS AM PM DD MACD QE QT USA UK UE EU H1 H4 D1 W1 TP SL BUY SELL LONG SHORT NOW ALL ANY ARE CAN SO GO HI BE BY DO WE ME MY HE IT'S KEY BIG LOW".split(" "));
 // --- trova gli oggetti nel testo: prima i nomi piu' lunghi, poi le parole con un errore di battitura ---
 // v9.820 "rapporto oro/argento": con la barra attaccata nessuno dei due nomi era riconosciuto. I cambi (EUR/USD) restano interi: si stacca solo se una delle due parole ha almeno cinque lettere
 const STACCA=q=>String(q||"").replace(/([A-Za-z\u00C0-\u00FF]{3,})\/([A-Za-z\u00C0-\u00FF]{3,})/g,(m,a,b)=>a.length>4||b.length>4?a+" / "+b:m);
 function oggetti(q){q=STACCA(q);const P=parole(q),grezze=(String(q||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").match(/[A-Za-z0-9&%$]+(?:[.\/\-][A-Za-z0-9]+)*/g)||[]);
  const tutteMaiuscole=!/[a-z]/.test(q),fuori=[],T=[],num=[];let i=0;
  const testo=P.join(" "),cerca=k=>DZ.get(k)||(TITOLI&&TITOLI.has(k)&&!falso(k,testo,q)?[{t:"t",k:TITOLI.get(k)}]:null);
  while(i<P.length){let preso=null;
   for(let n=Math.min(MAXN,P.length-i);n>0&&!preso;n--){const k=P.slice(i,i+n).join(" ");let r=cerca(k);
    if(!r&&n==1&&/s$/.test(k)&&k.length>4&&TITOLI&&TITOLI.has(k.slice(0,-1)))r=[{t:"t",k:TITOLI.get(k.slice(0,-1))}];   // "apple s", "nvidias"
    if(r&&/^franc(?:o|hi)$/.test(k)&&/\b(?:parer[ei]|giudizi[oi]|opinion[ei]|rispost[ae]|sii|sia|siate|esser[ei]?|parl\w*|dimmi|detto|molto|piu) franc(?:o|hi)\b|\bfranco (?:parere|giudizio|e (?:diretto|sincero|onesto|chiaro))\b|\bporto franco\b/.test(testo))r=null;   // v9.799 "mi dica un parere franco" non parla del franco svizzero
    if(r&&k=="peso"&&!/\b(?:messic\w*|mexic\w*|mxn|valut\w*|currenc\w*|forex|cambio|(?:usd|dollar\w*|euro|eur) (?:contro |vs |e |and )?peso|peso (?:contro|vs|e dollaro|dollaro))\b/.test(testo))r=null;   // "peso" da solo e' quanto pesa qualcosa, non la valuta del Messico
    if(r&&i&&/^(?:euro|euros|dollari|dollars)$/.test(k)&&P[i-1]=="in"&&(r[0]||{}).t=="m"&&!/^(?:investir\w*|credere|fiducia)$/.test(P[i-2]||""))r=null;   // v9.799 "quanto aumenta la spesa in euro?": e' l'unita' di misura, non il mercato (giro 44: rispondeva con l'analisi del cambio)
    if(r&&k=="meta"&&(/met\u00e0/i.test(q)||!/\bMeta\b|\bMETA\b/.test(q)&&/\b(?:la|di|a|una|prima|seconda|oltre|circa|quasi|per|ogni) meta\b|\bmeta (?:de[il]|dell\w*|di|anno|prezzo|strada|mese|capitale|posizione|perdita)\b/.test(testo)))r=null;   // v9.821 "perdere la meta' dei ricavi" non parla di Meta
    if(r&&k=="e on"&&!/\be\.\s?on\b/i.test(q))r=null;
    if(r)preso={r,n};}
   if(!preso&&COMUNI.has(P[i])&&!falso(P[i],testo,q)&&i&&/^(azion|titol|stock|share|ticker|societ|aziend|compan)/.test(P[i-1]))preso={r:[{t:"t",k:COMUNI.get(P[i])}],n:1};
   if(!preso&&TICK){const g=grezze.find(x=>x.toLowerCase()==P[i]);                                             // sigla del titolo: AAPL, ENI.MI
    if(g){const G=g.toUpperCase();if(TICK.has(G)&&!/^\d+$/.test(G)&&!SIGLE.has(G)&&((g==G&&!tutteMaiuscole&&G.length>1)||(G.length>=4&&!PAROLE.has(P[i]))))preso={r:[{t:"t",k:TICK.get(G)}],n:1};}}
   if(!preso&&P[i].length>=5&&!PAROLE.has(P[i])){let best=null;const mx=P[i].length>=9?2:1;                      // errore di battitura
    for(const [k,r] of DZ){if(k.includes(" ")||k.length<5)continue;const d=distanza(P[i],k,mx);if(d<=mx&&(!best||d<best.d))best={d,r};}
    if(best)preso={r:best.r,n:1};}
   if(preso){const o=preso.r.slice().sort((a,b)=>"cmfitpo".indexOf(a.t)-"cmfitpo".indexOf(b.t))[0];
    T.push({o:{t:o.t,k:o.k},da:i,a:i+preso.n});fuori.push("x"+o.t+"x");i+=preso.n;}
   else{if(/^\d+(\.\d+)?%?$/.test(P[i])){num.push({v:parseFloat(P[i]),p:/%$/.test(P[i])||P[i+1]=="%",s:P[i+1]=="xsx"});fuori.push("xnx");}
    else if(P[i]!="xsx"&&P[i]!="%")fuori.push(P[i]);i++;}}
  // due valute vicine ("euro sterlina", "dollaro yen") = una coppia
  const val=x=>x.o.t=="m"&&VALUTE.includes(x.o.k);const O=[];
  for(let j=0;j<T.length;j++){const a=T[j],b=T[j+1];
   if(b&&val(a)&&val(b)&&a.o.k!=b.o.k&&b.da==a.a){const s=[a.o.k,b.o.k].sort((p,q)=>VALUTE.indexOf(p)-VALUTE.indexOf(q)).join("");
    O.push({t:"f",k:s});const z=fuori.indexOf("xmx");if(z>=0)fuori.splice(z,2,"xfx");j++;}
   else O.push(a.o);}
  O.forEach(o=>{if(o.t=="m"&&o.k=="USD")o.k="DXY";});                       // il dollaro da solo = l'indice del dollaro, quello che si vede nel Report COT
  for(let j=O.length-1;j>0;j--)if(O.slice(0,j).some(o=>o.t==O[j].t&&o.k==O[j].k))O.splice(j,1);
  return {O,tok:fuori,num,T:T.map(z=>({t:z.o.t,k:z.o.k,w:P.slice(z.da,z.a).join(" ")}))};}                 // T = con quali parole e' stato nominato (3l_seguito.js)
 // --- tracce: parole, coppie di parole e pezzi di parola, trasformati in numeri di casella ---
 const imp=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return (h>>>0)%NB;};
 function tracce(tok){const F=[],n=tok.length;
  for(let i=0;i<n;i++){const w=tok[i],a=i?tok[i-1]:"^",b=i<n-1?tok[i+1]:"$";
   F.push(imp("w"+w),imp("b"+a+"_"+w));if(i==n-1)F.push(imp("b"+w+"_"+b));
   if(i<n-2)F.push(imp("s"+w+"_"+tok[i+2]));
   if(w.length>=4&&!/^x.x$/.test(w)){const z="<"+w+">";for(let k=3;k<=5;k++)for(let j=0;j+k<=z.length;j++)F.push(imp("c"+z.substr(j,k)));}}
  if(n<=2)F.push(imp("corta"+n));return F;}
 // --- SIGNIFICATO DELLE PAROLE: tabella travasata da un modello molto piu' grande (strumenti/assistente/significati.py).
 //     "quattrini", "soldi" e "money" hanno valori vicini: l'agente capisce anche parole che non ha mai visto in addestramento
 let SIGN=null;const imp32=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;};
 const dizionario=L=>{SIGN=new Map();L.forEach((w,i)=>SIGN.set(typeof w=="string"?imp32(w):w,i));};
 const MAXG=20,gettoni=(tok,n=MAXG)=>tok.slice(0,n).map(w=>{const i=SIGN&&SIGN.get(imp32(w));return [i===undefined||i===null?-1:i,imp("t"+w)&4095];});
 // --- LA RETE (pesi a 8 bit, addestra.py). Due strade che si uniscono:
 //     1) "a colpo d'occhio": somma delle tracce (parole, coppie, pezzi di parola) -> regge gli errori di battitura;
 //     2) "in ordine": due strati di attenzione sulle parole in fila, con il loro significato -> capisce la frase, non solo le parole.
 //     Dalla loro unione escono tre risposte: intenzione (atto), argomento, lingua.
 let MO=null;
 function b64(s){const bin=typeof atob=="function"?atob(s):Buffer.from(s,"base64").toString("binary"),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u;}
 function carica(m){const i8=k=>new Int8Array(b64(m[k].d).buffer),f=k=>{const q=i8(k),o=new Float32Array(q.length),s=m[k].s;
   if(Array.isArray(s)){const c=q.length/s.length;for(let i=0;i<q.length;i++)o[i]=q[i]*s[(i/c)|0];}else for(let i=0;i<q.length;i++)o[i]=q[i]*s;return o;};
  const rig=new Int32Array(NB).fill(-1),bit=b64(m.righe);let r=0;for(let i=0;i<NB;i++)if(bit[i>>3]>>(i&7)&1)rig[i]=r++;
  MO={d:m.d,h:m.h,rig,E:f("E"),W:f("W"),wb:f("wb"),A:f("A"),ab:f("ab"),T:f("T"),tb:f("tb"),L:f("L"),lb:f("lb"),atti:m.atti,arg:m.argomenti};
  if(m.dm){const S=m.sign,v=b64(S.v),n=v.length*2,V=new Float32Array(n);for(let i=0;i<v.length;i++){V[2*i]=((v[i]>>4)-8)*S.scala;V[2*i+1]=((v[i]&15)-8)*S.scala;}
   if(S.h)dizionario(Array.from(new Uint32Array(b64(S.h).buffer)));
   MO.dm=m.dm;MO.te=m.te;MO.ds=S.d;MO.S=V;["Ps","Ew","Po","g3","b3"].forEach(k=>MO[k]=f(k));MO.bl=[];
   for(let j=0;j<m.strati;j++){const o={};["Wq","Wk","Wv","Wo","F1","f1","F2","f2","g1","b1","g2","b2"].forEach(k=>o[k]=f(k+j));MO.bl.push(o);}}BU=caricaBussola(m.bussola)||BU;GU=caricaBussola(m.guardia)||GU;CA=caricaBussola(m.calcoli)||CA;if(m.porta)PO=m.porta;}
 const morbido=(v,t=1)=>{let mx=-1e9;for(const x of v)if(x>mx)mx=x;let s=0;const o=v.map(x=>{const e=Math.exp((x-mx)/t);s+=e;return e;});return o.map(x=>x/s);};
 const norm_=(x,g,b)=>{const n=x.length;let m=0,v=0;for(let i=0;i<n;i++)m+=x[i];m/=n;for(let i=0;i<n;i++)v+=(x[i]-m)*(x[i]-m);const k=1/Math.sqrt(v/n+1e-5),o=new Float32Array(n);for(let i=0;i<n;i++)o[i]=(x[i]-m)*k*g[i]+b[i];return o;};
 const per=(x,M,c,b)=>{const r=x.length,o=new Float32Array(c);if(b)o.set(b);for(let i=0;i<r;i++){const v=x[i];if(!v)continue;const k=i*c;for(let j=0;j<c;j++)o[j]+=v*M[k+j];}return o;};
 // la strada "in ordine": attenzione sulle parole, poi la media
 function ordine(G){const D=MO.dm,te=MO.te,dt=D/te,n=G.length;let H=G.map(([s,w],i)=>{const o=new Float32Array(D);if(s>=0){const x=MO.S.subarray(s*MO.ds,(s+1)*MO.ds);o.set(per(x,MO.Ps,D));}for(let j=0;j<D;j++)o[j]+=MO.Ew[w*D+j]+MO.Po[i*D+j];return o;});
  for(const B of MO.bl){const a=H.map(h=>norm_(h,B.g1,B.b1)),q=a.map(x=>per(x,B.Wq,D)),k=a.map(x=>per(x,B.Wk,D)),v=a.map(x=>per(x,B.Wv,D));
   H=H.map((h,i)=>{const o=new Float32Array(D);for(let t=0;t<te;t++){const s=[];for(let j=0;j<n;j++){let z=0;for(let c=t*dt;c<(t+1)*dt;c++)z+=q[i][c]*k[j][c];s.push(z/Math.sqrt(dt));}const p=morbido(s);for(let j=0;j<n;j++)for(let c=t*dt;c<(t+1)*dt;c++)o[c]+=p[j]*v[j][c];}
     const u=per(o,B.Wo,D),r=new Float32Array(D);for(let j=0;j<D;j++)r[j]=h[j]+u[j];const f=per(norm_(r,B.g2,B.b2),B.F1,B.f1.length,B.f1);for(let j=0;j<f.length;j++)if(f[j]<0)f[j]=0;const g=per(f,B.F2,D,B.f2);for(let j=0;j<D;j++)r[j]+=g[j];return r;});}
  const m=new Float32Array(D);H.forEach(h=>{const x=norm_(h,MO.g3,MO.b3);for(let j=0;j<D;j++)m[j]+=x[j]/n;});return m;}
 function rete(F,G){const {d,h}=MO,x=new Float32Array(d+(MO.dm||0));let n=0;
  for(const f of F){const r=MO.rig[f];if(r<0)continue;n++;for(let i=0;i<d;i++)x[i]+=MO.E[r*d+i];}
  const k=1/Math.sqrt(Math.max(1,n));for(let i=0;i<d;i++)x[i]*=k;if(MO.dm&&G&&G.length)x.set(ordine(G),d);
  const y=per(x,MO.W,h,MO.wb);for(let j=0;j<h;j++)if(y[j]<0)y[j]=0;
  return {a:[...per(y,MO.A,MO.atti.length,MO.ab)],t:[...per(y,MO.T,MO.arg.length,MO.tb)],l:[...per(y,MO.L,2,MO.lb)]};}
 // --- LA BUSSOLA: che cosa vuole DAVVERO chi scrive (strategia, costi, guida per chi comincia... oppure: ha appena perso, ha paura, e' arrabbiato).
 //     Una seconda rete, piccola, addestrata su circa 5 mila messaggi scritti come li scrive la gente e su un maestro molto piu' grande che resta
 //     fuori dal browser (strumenti/assistente/intenti_tracce.js e intenti_addestra.py). Usa la stessa tabella dei significati della rete principale.
 //     Risposta: {k: intenzione, p: quanto e' sicura fra le intenzioni, alt/pa: la seconda, no: probabilita' che sia una domanda normale, L: tutte, dalla piu' probabile}
 const NBU=8192;let BU=null;
 function bussolaTracce(q){const {tok}=oggetti(q);return {x:[],f:tracce(tok).map(f=>f&(NBU-1)),s:[]};}
 function bussola(q,N=BU){if(!N||!MO||!MO.S)return null;const {tok}=oggetti(q),D=N.dm,te=N.te,dt=D/te,ds=MO.ds,G=gettoni(tok,48),n=G.length;if(!n)return null;
  const f=tracce(tok).slice(0,220),e=new Float32Array(N.d);for(const y of f){const r=(y&(NBU-1))*N.d;for(let i=0;i<N.d;i++)e[i]+=N.E[r+i];}const ke=1/Math.sqrt(Math.max(1,f.length));for(let i=0;i<N.d;i++)e[i]*=ke;
  let H=G.map(([s,w],i)=>{const o=per(N.Ew.subarray(w*N.dw,(w+1)*N.dw),N.Pw,D);if(s>=0){const x=per(MO.S.subarray(s*ds,(s+1)*ds),N.Ps,D);for(let j=0;j<D;j++)o[j]+=x[j];}for(let j=0;j<D;j++)o[j]+=N.Po[i*D+j];return o;});
  for(const Z of N.bl){const a=H.map(h=>norm_(h,Z.g1,Z.b1)),qq=a.map(x=>per(x,Z.Wq,D)),kk=a.map(x=>per(x,Z.Wk,D)),vv=a.map(x=>per(x,Z.Wv,D));
   H=H.map((h,i)=>{const o=new Float32Array(D);for(let t=0;t<te;t++){const s=[];for(let j=0;j<n;j++){let z=0;for(let c=t*dt;c<(t+1)*dt;c++)z+=qq[i][c]*kk[j][c];s.push(z/Math.sqrt(dt));}const p=morbido(s);for(let j=0;j<n;j++)for(let c=t*dt;c<(t+1)*dt;c++)o[c]+=p[j]*vv[j][c];}
    const u=per(o,Z.Wo,D),r=new Float32Array(D);for(let j=0;j<D;j++)r[j]=h[j]+u[j];const g=per(norm_(r,Z.g2,Z.b2),Z.F1,Z.f1.length,Z.f1);for(let j=0;j<g.length;j++)if(g[j]<0)g[j]=0;const m=per(g,Z.F2,D,Z.f2);for(let j=0;j<D;j++)r[j]+=m[j];return r;});}
  const m=new Float32Array(D);H.forEach(h=>{const x=norm_(h,N.gf,N.bf);for(let j=0;j<D;j++)m[j]+=x[j]/n;});const z=per(m,N.Uz,N.dz,N.bz),z2=per(e,N.Pe,N.dz);for(let j=0;j<N.dz;j++)z[j]+=z2[j];
  const p=morbido([...per(z,N.V,N.classi.length,N.vb)]),i0=N.classi.indexOf("no"),L=p.map((x,i)=>[x,N.classi[i]]).filter((_,i)=>i!=i0).sort((a,b)=>b[0]-a[0]),r=Math.max(1e-9,1-p[i0]);
  return {k:L[0][1],p:L[0][0]/r,alt:L[1][1],pa:L[1][0]/r,no:p[i0],L:L.map(x=>[x[1],x[0]])};}
 // la stessa rete, con altri pesi, serve al Guardiano (3x_guardiano.js): riconosce i messaggi delicati scritti in modo indiretto
 let GU=null;const guardia=q=>GU?bussola(q,GU):null;
 let CA=null;const calcoli=q=>CA?bussola(q,CA):null;                    // quale calcolo generale viene chiesto (3y5_vita.js), v9.703
 function caricaBussola(m){let N=null;if(!m||m.v!=2)return N;const f=k=>{const q=new Int8Array(b64(m[k].d).buffer),o=new Float32Array(q.length),s=m[k].s;for(let i=0;i<q.length;i++)o[i]=q[i]*s;return o;};
  N={dm:m.dm,te:m.te,dw:m.dw,d:m.d,dz:m.dz,classi:m.classi,bl:[]};["Ps","Ew","Pw","Po","E","Pe","gf","bf","Uz","bz","V","vb"].forEach(k=>N[k]=f(k));for(let j=0;j<m.strati;j++){const o={};["Wq","Wk","Wv","Wo","F1","f1","F2","f2","g1","b1","g2","b2"].forEach(k=>o[k]=f(k+j));N.bl.push(o);}return N;}
 // --- LA PORTA: chi scrive si sta sfogando, chiede un metodo o fa una domanda normale? Decide mettendo insieme la bussola, la sicurezza della
 //     rete principale e pochi segni scritti (prima persona, perdita, emozione, richiesta di un sistema, terza persona). I pesi stanno in
 //     rete.json, chiave "porta" (strumenti/assistente/porta_addestra.py): stessi segni qui e in addestramento, perche' li calcola questa funzione.
 //     Risposta: {n,m,c: probabilita' delle tre famiglie, M,C: [[stato o richiesta, quota dentro la famiglia]] dalla piu' probabile, no}
 const FAM={m:new Set("vivere rincorsa caldo aperta errore ripete insulto rientro serie euforia fomo incasso schermo colpa causa leva nascosta recupero stop impulso".split(" ")),c:new Set("azionario strategia costi lavoro inizio prop componi tattico adatto".split(" "))};
 const RP={io:/\b(?:io|mi|me|mio|mia|miei|mie|ho|abbiamo|avevo|sto|sono|ero|faccio|voglio|vorrei|devo|posso|riesco|i|i'?m|i'?ve|i'?d|my|we|our|im|ive)\b/,
  dol:/\b(?:pers[oiea]|perd\w*|perdit\w*|bruciat\w*|sotto|rosso|lost|los[ei]\w*|loss\w*|blew|blown|down|gone|stop\w*|margin call|azzerat\w*|fuso|saltat\w*|buttat\w*|mangiat\w*)\b/,
  ter:/\b(?:fondi|hedge funds?|speculator\w*|commercial\w*|istituzional\w*|buffett|soros|dalio|burry|ackman|tesi|tesina|thesis|essay|gli investitori|investors|i trader|la gente|people|cot|report)\b/,
  emo:/\b(?:rabbia|arrabbiat\w*|incazzat\w*|paura|ansia|vergogn\w*|stupid\w*|idiota|fallit\w*|schifo|piang\w*|dorm\w*|sonno|dispera\w*|nervos\w*|tremo|cazz\w*|merda|angry|furious|scared|afraid|ashamed|idiot|failure|sick|cry\w*|sleep|panic\w*|wtf|fuck\w*|shit|hate|odio|colpa|fault|rigged|truccat\w*)\b/,
  chi:/\b(?:strateg\w*|sistem\w*|system|setup|metodo|method|indicator\w*|indicatore|regol[ae]|rules?|piano|plan|segnale|signal|criterio|tecnica|technique|semaforo|oscillat\w*|approccio|approach|broker|spread|commission\w*|swap|costa|cost[is]?|cheap\w*|fees?|prop|challenge|valutazione|funded|studiare|imparare|learn|begin\w*|start|comincia\w*|inizi\w*|investire|invest\w*)\b/,
  dom:/^(?:e |ma |ok |senti |scusa |ciao |hey |hi |so )*(?:come|cosa|che|chi|quale|quali|quant\w*|quando|dove|perche|what|which|who|when|where|why|how|is|are|do|does|did|can|could|should|would|mi (?:dici|spieghi|mostri|fai)|spiegami|dimmi|fammi|dammi|mostrami|tell|show|give|explain)\b/};
 let PO=null,UP=null;
 function segni(q,x,reg={}){const b=bussola(q);if(!b)return null;const t=norma(q),n=t.split(/\s+/).filter(Boolean).length,e=1e-3,g=re=>re.test(t)?1:0,v=x.argomento=="-"?1:0,M=[],Z=[];let m=0,c=0;
  for(const [k,p] of b.L){if(FAM.m.has(k)){m+=p;M.push([k,p]);}else if(FAM.c.has(k)){c+=p;Z.push([k,p]);}}
  return {no:b.no,m,c,M:M.map(z=>[z[0],z[1]/Math.max(m,1e-9)]),C:Z.map(z=>[z[0],z[1]/Math.max(c,1e-9)]),
   f:[Math.log(m+e),Math.log(c+e),Math.log(b.no+e),M.length?M[0][1]/Math.max(m,e):0,Z.length?Z[0][1]/Math.max(c,e):0,g(RP.io),g(RP.dol),g(RP.ter),g(RP.emo),g(RP.chi),g(RP.dom),Math.min(n,40)/10,n<=3?1:0,reg.c?1:0,x.pt*(1-v),x.pt*v,x.pt>=.8&&!v?1:0,Math.min(Object.keys(x.nomi).length,3)/3,x.oggetti.length?1:0,reg.m?1:0]};}
 function porta(q,x,reg={}){const u=q+"|"+(reg.c||"")+"|"+(reg.m||"");if(UP&&UP.u==u)return UP.r;if(!BU||!PO)return null;const s=segni(q,x||capisci(q),reg);if(!s)return null;
  const p=morbido(PO.w.map((w,i)=>w.reduce((a,v,j)=>a+v*(s.f[j]-PO.mu[j])/PO.sd[j],PO.b[i]))),z={n:p[0],m:p[1],c:p[2],M:s.M,C:s.C,no:s.no};UP={u,r:z};return z;}
 // --- nomi degli argomenti trovati nel testo (il piu' lungo vince) ---
 let NOMI=[];
 // w = quanto il nome e' affidabile (0-9, strumenti/assistente/pesa_nomi.js): "prezzo" in una frase quasi mai vuol dire abbonamento, "euribor" sempre
 function preparaNomi(C){NOMI=[];C.forEach(c=>[...c.it,...c.en].forEach((n,i)=>{const p=parole(n);if(p.length)NOMI.push({id:c.id,p,s:p.join(" "),w:c.w?+c.w[i]/10:.2});}));}
 function cercaNomi(P){const s=" "+P.join(" ")+" ",R={},V={};                       // R = nomi sicuri (decidono da soli), V = spinta alla rete
  NOMI.forEach(n=>{if(!s.includes(" "+n.s+" "))return;const solo=s==" "+n.s+" ",w=solo?1:n.w,v=(n.p.length+n.s.length/14)*w;if(!w)return;if(!(V[n.id]>=v))V[n.id]=v;if(w>=.3&&!(R[n.id]>=v))R[n.id]=v;});
  R.__V=V;if(!Object.keys(V).length)P.forEach(w=>{if(w.length<6||PAROLE.has(w))return;const mx=w.length>=9?2:1;                 // nome scritto male ("volatilta")
   NOMI.forEach(n=>{if(n.p.length==1&&n.s.length>=6&&n.w>=.3&&distanza(w,n.s,mx)<=mx){R[n.id]=Math.max(R[n.id]||0,1);V[n.id]=1;}});});
  return R;}
 // --- LINGUA: prima le paroline che esistono in una lingua sola ("sul", "che" / "the", "what"); se non bastano decide la rete, e se
 //     anche la rete e' incerta (un nome da solo, "Apple") resta la lingua della conversazione o del terminale (lingua = null) ---
 const L_IT=new Set("il lo gli un una uno del dello della dell dei degli delle dal dalla dall dai nel nella nell nei nelle sul sulla sull sui sulle al alla all ai alle col che chi cosa cos come quando quanto quanta quanti quante quale quali perche dove con per tra non sono mi ti ci si se mio mia miei oggi adesso ora vuol dire fammi dammi dimmi spiegami mostrami apri portami piu meno questo questa quello e' ed oppure anche senza dopo prima meglio peggio sta stanno va vanno ha hanno devo posso conviene significa funziona provami prova provala provalo creami costruisci costruiscimi vorrei voglio sempre volte su anni mese mesi settimana giorno ancora anzi pero quindi allora ho di da ne fatto messo bene caro giusto".split(" ")),
  L_EN=new Set("the an is are was were what how when which who why where of on at for with from to do does did can my your you it this that today now mean means show tell explain open give take more less should would will if and or than about buy sell work works better worse best worst have has i'm got get lost lose losing scam scammed been had not there they we some any please help need want into out much many make up down same week weeks month months year years every because then instead really just only took day days trades revenge time high fee when goes something anything another surprise amaze bored joke laugh night goodnight bye goodbye hello hi hey thanks thank happy sorry market markets stock stocks".split(" ")),
  DOPPIE=new Set(["all","per","come"]);                                     // v9.735 parole che esistono in tutte e due: valgono mezzo voto
 function linguaDi(P,l){let i=0,e=0;P.filter((w,k)=>!(w=="on"&&P[k+1]=="chain"||w=="chain"&&P[k-1]=="on")).forEach(w=>{if(L_IT.has(w))i+=DOPPIE.has(w)?.5:1;if(L_EN.has(w))e++;});if(i!=e)return i>e?"it":"en";const d=l[1]-l[0];return Math.abs(d)>2.5&&P.length>1?(d>0?"en":"it"):null;}
 A.paroleDi={it:L_IT,en:L_EN};   // v9.797 le usa 3z9p_lingue.js
 const linguaParole=q=>{let i=0,e=0;parole(q).forEach(w=>{if(L_IT.has(w))i+=DOPPIE.has(w)?.5:1;if(L_EN.has(w))e++;});return i==e||i==.5&&!e?(/[àèìòùé]/i.test(String(q||""))?"it":null):i>e?"it":"en";};   // "Nvidia è sopravvalutata?": nessuna parola comune, ma l'accento e' italiano
 // i numeri come li scrive chi chiede: 10,000 · 1,500.50 · 4.125% (inglese) e 10.000 · 1.500,50 · 4,125% (italiano) -> formato italiano, quello che norma() legge
 const ACC=/^\s*(?:€|\$|£|euros?\b|eur\b|usd\b|dollar[io]?s?\b)(?!\s*(?:al|a|per|\/)\s*l(?:itr|iter|\b))/i,DAV=/(?:€|\$|£|\beur|\busd)\s*$/i;
 // numeri detti a parole (chi detta a voce): "l'uno per cento", "twenty thousand", "quindicimila", "cinquecento euro", "s and p five hundred"
 const NIT={cento:100,duecento:200,trecento:300,quattrocento:400,cinquecento:500,seicento:600,settecento:700,ottocento:800,novecento:900,duemila:2e3,tremila:3e3,quattromila:4e3,cinquemila:5e3,seimila:6e3,settemila:7e3,ottomila:8e3,novemila:9e3,diecimila:1e4,trentamila:3e4,cinquantamila:5e4,dodicimila:12e3,quindicimila:15e3,ventimila:2e4,venticinquemila:25e3,quarantamila:4e4,sessantamila:6e4,settantamila:7e4,ottantamila:8e4,novantamila:9e4,centomila:1e5,duecentomila:2e5,trecentomila:3e5,cinquecentomila:5e5},
  NEN={two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,twelve:12,fifteen:15,twenty:20,"twenty five":25,"twenty-five":25,thirty:30,forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90,"a hundred":100,"one hundred":100,"two hundred":200,"five hundred":500},
  reIT=new RegExp("\\b("+Object.keys(NIT).filter(k=>/mila$/.test(k)).join("|")+")\\b","gi"),reITc=new RegExp("\\b("+Object.keys(NIT).filter(k=>/cento$/.test(k)).join("|")+")(?= (?:euro|dollari|sterline|al mese|€))","gi"),reEN=new RegExp("\\b("+Object.keys(NEN).sort((a,b)=>b.length-a.length).join("|")+") thousand\\b","gi"),PIC={un:1,uno:1,una:1,one:1,due:2,two:2,tre:3,three:3,quattro:4,four:4,cinque:5,five:5,sei:6,six:6,sette:7,seven:7,otto:8,eight:8,nove:9,nine:9,dieci:10,ten:10,quindici:15,fifteen:15,venti:20,twenty:20,trenta:30,thirty:30,quaranta:40,forty:40,cinquanta:50,fifty:50},rePIC=new RegExp("\\b("+Object.keys(PIC).join("|")+") per ?cento?\\b","gi"),reENh=new RegExp("\\b(two|three|four|five|six|seven|eight|nine) hundred(?= (?:euros?|dollars?|pounds?|bucks|a month|€))","gi");
 const GRANDI={k:1e3,mila:1e3,thousand:1e3,m:1e6,mln:1e6,mio:1e6,milion:1e6,million:1e6,bn:1e9,mld:1e9,miliard:1e9,billion:1e9},grande=(a,u)=>{const k=GRANDI[u.toLowerCase().replace(/(milion|miliard)[eio]$/,"$1").replace(/s$/,"")]||1,v=parseFloat(a.replace(/[.,](?=\d{3}(?!\d))/g,"").replace(",","."))*k;return String(Math.round(v*100)/100);};
 const aParole=q=>q.replace(/\b(?:mezzo milione|half (?:a )?million)\b(?: (?:di|of)(?= (?:euro|dollar|sterlin|pound)))?/gi,"500000").replace(/\b(?:un|a|one) (milione|million)\b(?: (?:di|of)(?= (?:euro|dollar|sterlin|pound)))?/gi,"1000000").replace(/\b(?:un|a|one) (miliardo|billion)\b(?: (?:di|of)(?= (?:euro|dollar|sterlin|pound)))?/gi,"1000000000")
  .replace(/(\d[\d.,]*)\s*(milion[ei]|millions?|mln|miliard[oi]|billions?|bn|mld|thousand|mila|k)\b(?: (?:di|of)(?= (?:euro|dollar|sterlin|pound)))?/gi,(m,a,u)=>grande(a,u)).replace(/((?:€|\$|£)\s*\d[\d.,]*)\s*(m)\b/gi,(m,a,u)=>a.replace(/\d[\d.,]*/,z=>grande(z,u)))
  .replace(/\beuros\b/gi,"euro").replace(/\bmille(?= euro)/gi,"1000").replace(rePIC,(m,n)=>PIC[n.toLowerCase()]+"%").replace(/\bmezzo (?:punto )?per ?cento\b|\bhalf (?:a |of a |of one )?per ?cent\b/gi,"0.5%").replace(/(\d+(?:[.,]\d+)?)\s*per ?cento?\b/gi,"$1%").replace(reEN,(m,n)=>NEN[n.toLowerCase()]*1000).replace(reENh,(m,n)=>NEN[n.toLowerCase()]*100).replace(reIT,(m,n)=>NIT[n.toLowerCase()]).replace(reITc,(m,n)=>NIT[n.toLowerCase()])
  .replace(/\b(my|your|the|with|on|of|for|have|got) thousand(?= (?:euro|dollars?|pounds?|bucks|quid))/gi,"$1 1000").replace(/\b(s ?(?:and|&|e|n) ?p|esse e pi|standard (?:and|&) poor'?s?) (?:five hundred|cinquecento)\b/gi,"s&p 500").replace(/\besse e pi 500\b/gi,"s&p 500");
 const numeri=(q,l)=>{q=aParole(String(q));const prezzi=!/%/.test(q)&&/\bstop\b/i.test(q)&&/\b(?:target|obiettiv\w*|take profit|tp|uscit\w*|exit)\b/i.test(q)&&/\d\.(?:\d{1,2}|\d{4,})(?!\d)/.test(q);
  return q.replace(/\d[\d.,]*\d/g,(n,k)=>{const dopo=q.slice(k+n.length),soldi=ACC.test(dopo)||DAV.test(q.slice(0,k)),perc=/^\s*%/.test(dopo);
   if(/^\d{1,3}(?:\.\d{3})+,\d+$|^\d{1,3}(?:\.\d{3}){2,}$/.test(n))return n;                                            // 1.500,50 · 1.500.000
   if(/^\d{1,3}(?:,\d{3})+\.\d+$|^\d{1,3}(?:,\d{3}){2,}$/.test(n))return n.replace(/,/g,"").replace(".",",");           // 1,500.50 · 1,500,000
   if(/^\d{1,3},\d{3}$/.test(n))return !perc&&n[0]!="0"&&(l=="en"||soldi)?n.replace(",",""):n;                          // 10,000 euro
   if(/^\d{1,3}\.\d{3}$/.test(n))return perc||n[0]=="0"||!soldi&&(l=="en"||prezzi)?n.replace(".",","):n;                // 1.500 euro = mille; 4.125%, 1.085 = decimali
   return /^\d+\.\d+$/.test(n)?n.replace(".",","):n;});};
 function capisci(q){const {O,tok,num,T:nominati}=oggetti(q),P=parole(q),R=rete(tracce(tok),MO.dm?gettoni(tok):null),nomi=cercaNomi(P),V=nomi.__V;delete nomi.__V;
  const T=R.t.slice();MO.arg.forEach((id,i)=>{if(V[id])T[i]+=1.5*V[id];});
  const pa=morbido(R.a),pt=morbido(T),ia=pa.map((v,i)=>[v,MO.atti[i]]).sort((a,b)=>b[0]-a[0]),it=pt.map((v,i)=>[v,MO.arg[i]]).sort((a,b)=>b[0]-a[0]);
  return {q,tok,oggetti:O,nominati,numeri:num,atto:ia[0][1],pa:ia[0][0],atti:ia.slice(0,4),argomento:it[0][1],pt:it[0][0],argomenti:it.slice(0,5),nomi,lingua:linguaDi(O.some(o=>o.t=="t"&&o.k=="DELL")?P.filter(w=>w!="dell"):P,R.l),conosciute:P.filter(w=>PAROLE.has(w)).length/Math.max(1,P.length)};}
 // --- PAROLE SCRITTE MALE ("azinede", "oscila"): la piu' vicina del vocabolario, con una lettera sbagliata, mancante, in piu' o scambiata
 //     (due nelle parole lunghe). Serve solo quando la prima lettura non basta (4_dialogo.js): nomi, sigle, numeri e parole vere restano come sono.
 // imperativi e forme parlate che il correttore scambiava per errori ("trovami" diventava "trovati")
 const IMPER="trovami trovamene trovameli elencami elencameli cercami cercameli dammeli dammene dammela dammelo mostramelo mostrameli fammela fammelo fammeli dimmela dimmelo spiegamelo spiegamela spiegameli confermami confermamelo calcolami calcolamelo simulami provalo provala provali applicalo applicala applicali togline toglila toglilo togli aggiungine invertila invertilo rifallo rifalla ripetilo ripetimelo cambialo cambiala raddoppio raddoppia confrontali confrontameli incrocia incrociami incrociali filtrami filtrali ordinali escludendo escludi escluso escluse esclusi tranne eccetto screen filter exclude excluding".split(" ");
 // v9.748 PAROLE GIUSTE CHE IL CORRETTORE ROVINAVA: "si inverte" diventava "si inverse" e la domanda sulla curva finiva altrove. Misurato su 27.889 parole italiane: 2.202 cambiate.
 //   Due regole al posto di un elenco infinito: 1) se cambia solo la vocale finale e' la stessa parola al plurale o al femminile; 2) se la radice (la parola senza desinenza) e' gia' nel vocabolario,
 //   e' una forma vera del verbo o dell'aggettivo. In piu' le parole di finanza e di casa qui sotto. DEBUG: EB_AGENTE.formaVera("correlata")
 const VERE=new Set("inverte inverta invertono inversa inverse diverge divergono divergente divergenti converge gettito esenti esenzione esenzioni detrazione detrazioni deduzione deduzioni imponibile addizionale addizionali contribuzione contributivo ripartito creditore creditori compresse tendere resistono distrazioni relitto intestato intestata cointestato lascito accreditati affiliato referente notiziari utenze rendiconto inail isee precariato demografia austerity dazio dazi vantaggiosa sfavorevole cauto rincorrere impennata confluenza decrescente decrescita accentuato accentuata austerita passivita trasferte lampante correlata correlati scorrelato scorrelati decorrelato decorrelati simulatore parametri partizione deduce allungamento cedimento cedere eleva spaccatura scontrini serrata sblocco spartito quintali tondo stende detentori detentore periti compendio dipendeva pendenti pendente assise paragonata comparata comparato ritardati ritracciamento ritracciamenti sforzo quarzo vegano malore cattivita elettricista agricoltore baita bayer volvo asus opel puma piaggio campari stimolazione monetario monetaria espansiva restrittiva restrittivo restrittive accomodante stagionalita ciclicita ciclici ciclico ciclica difensivi difensivo difensiva stagflazione disinflazione deflazione svalutazione rivalutazione cedolare capitalizzate capitalizzato nominale nominali seducente impiegano versate versano applicato replicato replicare indicizzato indicizzata duration convessita".split(" ")),DESIN=/(?:erebbero|arebbe|erebbe|iranno|eranno|assero|essero|ando|endo|ante|ente|anti|enti|ammo|emmo|immo|iamo|vano|vamo|vate|asse|esse|isse|ono|ano|ato|ata|ati|ate|uto|uta|uti|ute|ito|ita|iti|ite|ava|eva|iva|avo|evo|ivo|avi|evi|ivi|era|ero|erai|are|ere|ire|arlo|arla|arli|arle|arne|arsi|arci|armi|arti|erlo|erla|erli|erle|erne|ersi|erci|ermi|erti|irlo|irla|irsi|irmi|irti|abile|ibile|abili|ibili|mente|zione|zioni|ivita)$/;let RAD=null;
 // v9.757 (1/1/2027, giro 26): "quanto spendo?" diventava "quanto sapendo?", "comprerei" "compiere", "varranno" "verranno", e i conti rispondevano ad altro. Rimisurato su 23.101 parole italiane comuni e sulle
 //   forme dei verbi del denaro: queste 432 venivano ancora cambiate. Sono parole giuste: non si toccano
 "abbiam abbina abbinamenti abbondano abete accompagnatore agata aida albori alexa alito allineamento aloe alves amalia andres angola animalisti apriva argo armadi armena arno aroma arrigo arrivassi arriverei aspramente aspre assolti astro atenei atlantica attenuare attinenti aurea avec batterista benefiche bile biologo blanc blanco bora bracci bracciali bruto cabine calcolatore calvi cambino campani cappellino carretto cavia celano cesto chiamerei chicca chiedendomi chiedervi christi ciel cobra colma comm comparve complessive comportamentali comprassi comprerei congestione congiunti consensuale consiglierei consta contendenti contingenti contrade contribui controllori convengono copri cora cornetto correte cozze crampi creiamo cricca cruciali cupa darne davo debitamente declinazione decollare decorso definirei dela delia delinea deporre desideroso designa dessero desta detenuta diciamolo dighe dilagante diletta diligenza dille direbbero disparate distese distratta dittatori dolente dotto dovermi duole ecologiche ecologici edimburgo elettroni emana enne erode esaltare esecutore esitazione esorta espediente essendosi estradizione facendole facendoli facendomi falce falda fanciullo faremmo faso fastidiosi fedez fidarti filato finanziatori finocchio fintanto fischi fluida follie folto formo francescani fritta furie fusti gabbiano gaio gancio genetici ghiacci ghiacciai giogo giudichi gong gori gratta gravina guadagnerei hermann idioma immaginaria immane impressa incombe incursione indigena informi inni integro intervenne intestazione introdusse invadente invero investirei investissi iraniana islamiche ital jesi kimi kira lacci lamentando lamentarti lanza laos lardo lasciatelo lascino lattina lavi letame lettino levato liceale lidia lilla lilly linciaggio ling lisci livia liza lodo lois loto lune macho maestria magri maia malese malo mandela marcelo mariani maro masi mater mattutina mattutino melo merano mettendosi mettessi migliorie mika milionari minato miracolosa miracoloso misi morra morse mosto muller mulo mundo municipi murale noiose nuoce olivier omissione oppio orde oretta ospitale pagavo pagg papato parlar patenti patito peccatore pedale pelato penoso pensateci percepisco perderei perdete peri permettete persico pesche pestato piccolina pinna pitti poemi polpa pong pori portandosi portar posare postumi potervi potessimo pozza prender prendervi prendiamoci processioni processori prov provaci provai provvisto prua quan quindicina raggiunte rasa reame recati registratore relazionale restino reyes rifarlo rimandano rimarrai rinvia rinviare risorgere risparmierei ritroso rivolgo romantiche rombo romeno rompo rospo rullo ruppe salgo salina saliranno salirebbe salse salvia sancti savino sbloccato scacciare scaglie scatenata schierata scommesso scontento scorza scuote senna sentii sentiremo sentirete sentirne sentirvi sentore sfoglia sfortunati siae sica signorile silenzi silenziosi simeone similari sitter smentite smettete sorse sostituiscono spal sparizione spegni spenderei spendo spiare sposti sputo squadrone stasi stesa stilistica stringhe subi suggestione suggestioni supposto svenire svolse tarantino tauro tenerle terrei terremo terroristica timor tino tinto tirolo tonino tronto trota truppa ttip tufo ultimatum umanista umbra usarle usera vaghi varranno varrebbe varrebbero vedrei veli venderei venerazione venete verga verifichi vicentino vicere vigne vitae vittoriosa vittorioso voll votera votero".split(" ").forEach(w=>VERE.add(w));
 // le parole del glossario sono parole giuste: "FOMO" non va corretto in "FOMC" (7d3b le aggiunge da solo)
 A.paroleVere=L=>L.forEach(w=>VERE.add(w));
 function formaVera(w,v){if(VERE.has(w))return true;if(v&&v.length==w.length&&v.slice(0,-1)==w.slice(0,-1)&&/[aeiou]$/.test(w)&&/[aeiou]$/.test(v))return true;const m=w.length>=7&&!/zzion|(.)\1\1/.test(w)&&DESIN.exec(w);if(!m)return false;const r=w.slice(0,m.index);if(r.length<4)return false;if(!RAD||RAD.n!=PAROLE.size){RAD=new Set();for(const p of PAROLE)for(let i=4;i<=p.length&&i<=12;i++)RAD.add(p.slice(0,i));RAD.n=PAROLE.size;}return RAD.has(r);}
 const CORR=new Map();
 function vicina(w){if(CORR.has(w))return CORR.get(w);const mx=w.length>=9?2:1;let b=null;
  for(const v of PAROLE){if(v.length<4||Math.abs(v.length-w.length)>mx||!/^[a-z]+$/.test(v))continue;const d=distanza(w,v,mx);if(d>mx||d>1&&v[0]!=w[0])continue;const p=d*10+(v[0]==w[0]?0:4)+(v.length>=w.length?0:1);if(!b||p<b.p)b={v,p};}
  const r=b?b.v:null;if(CORR.size>400)CORR.clear();CORR.set(w,r);return r;}
 function correggi(q){const nomi=new Set(oggetti(q).T.flatMap(z=>z.w.split(" ")));let n=0;
  const t=String(q||"").replace(/[A-Za-z\u00c0-\u024f]{4,}/g,w=>{const k=norma(w);if(PAROLE.has(k)||nomi.has(k)||TITOLI&&TITOLI.has(k)||SIGN&&SIGN.has(imp32(k))||A.la&&A.la.tecnica&&A.la.tecnica(k))return w;let v=vicina(k);
   if(!v&&/^[ld][aeiou]/.test(k)&&k.length>6){const r=k.slice(1),z=PAROLE.has(r)?r:vicina(r);if(z&&z.length>4)v=k[0]+"'"+z;}      // "linflazzione" = l'inflazione
   if(!v||formaVera(k,v))return w;n++;return v;});return n&&n<=4?t:null;}
 Object.assign(A,{nome:(n,o)=>aggiungi(n,o),NB,correggi,formaVera,conosce:w=>PAROLE.has(w),norma,parole,noti,assente,linguaParole,numeri,distanza,oggetti,tracce,gettoni,gettoni48:t=>gettoni(t,48),dizionario,imp32,capisci,bussola:q=>bussola(q),guardia,bussolaTracce,caricaBussola:m=>{BU=caricaBussola(m)||BU;},caricaGuardia:m=>{GU=caricaBussola(m)||GU;},calcoli,caricaCalcoli:m=>{CA=caricaBussola(m)||CA;},porta,segni,caricaPorta:p=>{PO=p;UP=null;},carica,preparaOggetti,preparaTitoli,preparaNomi,vocabolario:v=>{PAROLE=new Set(v.concat(IMPER));},pronto:()=>!!MO,_:{DZ:()=>DZ,TITOLI:()=>TITOLI}});
 if(typeof module!="undefined"&&module.exports)module.exports=A;
})(typeof globalThis!="undefined"?globalThis:window);
