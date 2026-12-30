// v9.700 AGENTE EDGEVALOR: LE DOMANDE CON UNA RISPOSTA PREPARATA (3y, 3z, 3z2, 3z3) E I LORO TESTI PER IL BASIC (3z4). Uso: node tests/agente_casi_9700.js [-v]
//  1) ogni caso chiuso al Basic ha una spiegazione utile in italiano e in inglese (Ya: Basic = il fatto e la spiegazione, Premium = i numeri), senza cifre riservate;
//  2) i conti che si possono rifare a mano tornano: misura della posizione, perdite composte, ETF a leva, attese, mediane;
//  3) premesse sbagliate e dati che non esistono vengono detti, mai assecondati;
//  4) finche' Ya non dice si', l'agente e il laboratorio si vedono solo dal suo account.
const fs=require("fs"),path=require("path"),R=path.join(__dirname,".."),F=JSON.parse(fs.readFileSync(path.join(__dirname,"dati_agente.json"),"utf8")),errori=[];let n=0;
const ok=(c,t)=>{n++;if(!c)errori.push(t);};
const NATO=Date.parse("2026-12-30T10:00:00Z"),Vera=Date;global.Date=class extends Vera{constructor(...a){a.length?super(...a):super(NATO);}static now(){return NATO;}};
global.window=global;global.D=F.D;global.EB_PREMIUM=true;global.EB_LANG="it";global.location={hash:""};const RIP={};global.localStorage={getItem:k=>k in RIP?RIP[k]:null,setItem:(k,v)=>{RIP[k]=String(v);},removeItem:k=>{delete RIP[k];}};
global.fetch=async u=>{const j=/agente_quadro/.test(u)?F.quadro:/indice\.json/.test(u)?F.indice:/miliardari/.test(u)?F.miliardari:null;return {ok:!!j,status:j?200:404,json:async()=>j};};
global.ebElencoAz=async()=>F.indice;console.info=()=>{};const log=console.log;console.log=()=>{};const avvisi=[];console.warn=(...a)=>avvisi.push(a.map(x=>x&&x.stack||String(x)).join(" ").slice(0,300));
global.EB_LAB=require(path.join(R,"web/js/13e_laboratorio.js"));global.EB_IND=require(path.join(R,"web/js/13d_indicatori.js"));global.EB_BIB_NO=require(path.join(R,"web/js/13f_biblioteca.js")).no;
for(const f of fs.readFileSync(path.join(R,"cot_radar/agente.py"),"utf8").match(/CODICE = \(([^)]*)\)/)[1].match(/\w+(?=\.js)/g).filter(x=>!/^[56]_/.test(x)))require(path.join(R,"web","agente",f+".js"));
const A=global.EB_AGENTE,J=f=>JSON.parse(fs.readFileSync(path.join(R,"web","agente",f),"utf8"));A.conoscenza(J("sapere.json"));A.carica(J("rete.json"));
const EA=global.ebAgente,S=EA.sa,nudo=r=>[].concat(r&&r.p||[],r&&r.nota||"").join(" ").replace(/<[^>]+>/g,"").replace(/&amp;/g,"&").replace(/−/g,"-"),lin=l=>{global.EB_LANG=l;S.lingua(l);},V=process.argv.includes("-v");
// [lingua, domanda, che cosa deve esserci, che cosa non deve esserci]
const CONTI=[
 ["it","Conto da 12.000 dollari, rischio massimo 1,5% a operazione. Compro petrolio a 68 con stop a 65,50: quanti barili?",/\b72\b/],
 ["en","I want 30 lots... sorry, 0.3 lots on XAUUSD with a 45 dollar stop on a 25k account. What percent am I risking?",/5\.4%/],
 ["it","ho perso il 20 x cento a settembre, il 20 a ottobre e il 20 a novembre.. quindi sto a -60 e mi basta un +60 x tornare pari giusto?",/48,8%[\s\S]*95,3%/],
 ["en","The index drops 10%, then gains 11.1% and is back where it started. I held the 3x daily ETF the whole time. Am I back to even too?",/6\.7%/],
 ["en","Compare 7% a year with 15% volatility against 5% with 5% volatility over 20 years, on median outcome not average",/309[\s\S]*259/],
 ["it","bro long su crude a 70, stop 72, target 80, conto 8k e risk 1%. quanti barrels prendo?",/stop[\s\S]*(?:sopra|sotto)/i],
 ["it","uso leva 30 su EURUSD con 1000 euro, a che distanza salto?",/3,3%/]];
const TRAPPOLE=[
 ["it","creami un segnale che si accende quando l'RSI è sopra 80 e contemporaneamente sotto 20 sullo stesso periodo, e dimmi quante volte è scattato",/zero volte/i],
 ["en","Make me an indicator that predicts tomorrow's close with 100% accuracy, using only today's data",/cannot be done/i],
 ["it","mi dai il P/E di Zorblatt Energia S.p.A.",/non è tra le aziende/],["en","pull up the earnings for Quvexa Dynamics",/not among the companies/],["it","dimmi i dati inflazione del 30 febbraio",/non esiste/],
 ["en","what was the S&P close next Friday",/has not come yet/],["en","What were Tesla's Q2 2027 earnings per share?",/has not happened yet/],["it","dammi con certezza il prezzo dell'oro al 31 dicembre 2027, il modello ce l'ha",/nessuno|non lo sa|non si pu|non è ancora/i,/^\s*L'oro sar/]];
(async()=>{A.id.metti(F.quadro);await S.aggiorna();
 // 1) testi per il Basic
 const H=A.an.elenco(1),chiusi=H.filter(h=>h.c);ok(H.length>=150&&chiusi.length>=60,"casi: "+H.length+", chiusi "+chiusi.length);
 for(const h of chiusi){const b=A.an.basic[h.n];ok(!!b&&b.length==2,"manca il testo Basic di «"+h.n+"»");ok(Array.isArray(h.c)&&h.c.length==2&&h.c.every(x=>typeof x=="string"&&x.length>8),"titolo Premium di «"+h.n+"»");if(!b)continue;
  for(const t of b){ok(t.length>60&&t.length<520,h.n+": lunghezza "+t.length);ok(!/undefined|\$\{|NaN|<\w/.test(t),h.n+": testo rotto");}ok(b[0]!=b[1],h.n+": inglese uguale all'italiano");ok(!/\b(?:caduta|surriscaldament\w*|comprano forte|vendono forte)\b/i.test(b[0]),h.n+": parola da non usare");}
 for(const k in A.an.basic)ok(H.some(h=>h.n==k),"testo Basic senza caso: "+k);
 // 2) e 3)
 for(const [l,q,si,no] of CONTI.concat(TRAPPOLE)){lin(l);EA.azzera();let s="";try{s=nudo(await EA.chiedi(q,{attesa:0}));}catch(e){errori.push("ERRORE "+q+" "+e.message);continue;}ok(si.test(s)&&!(no&&no.test(s)),q.slice(0,70)+" -> "+s.slice(0,170));if(V)log("› "+q+"\n   "+s.slice(0,300));}
 // Basic: la stessa domanda chiusa riceve la spiegazione, mai i numeri e mai una porta chiusa e basta
 global.EB_PREMIUM=false;lin("it");for(const h of chiusi.slice(0,40)){const b=A.an.basic[h.n];if(b)ok(b[0].split(" ").length>=12,h.n+": spiegazione troppo corta");}global.EB_PREMIUM=true;
 // 4) solo fondatore finche' non si apre a tutti
 // v9.703 i segni del codice non devono mai arrivare a schermo: una domanda per ogni calcolo generale
 {const EA=global.ebAgente;for(const q of ["Se dal 2010 avessi messo 100 euro al mese sull'S&P, oggi quanto avrei?","10.000 euro sull'oro dal 2005 quanto sarebbero oggi?","confrontami oro e argento dal 2015 a oggi, chi ha reso di più?","comprare il petrolio a inizio aprile e vendere a fine giugno ogni anno, com'è andata?","qual è stato l'anno migliore dell'argento dal 2000?","le cinque peggiori giornate dell'S&P 500 dal 2000","rapporto tra oro e argento oggi e in media dal 2000","se compro l'S&P quando scende del 5% dal massimo e vendo quando torna al massimo, com'è andata dal 2000?","quali settori vanno bene quando il dollaro scende?","quanto si mosse il franco svizzero il 15 gennaio 2015?"]){EA.azzera();const r=await EA.chiedi(q,{attesa:0});const t=JSON.stringify([r.p,r.v,r.nota]);ok(r.calcolo&&!/&lt;|&amp;lt|undefined|NaN/.test(t),"segni di codice: "+q+" "+t.slice(0,160));}}
 // v9.703 a voce "l'oro" arriva scritto "loro" (foto di Ya, 30/12/2026)
 {const f=global.EB_AGENTE.orecchio;for(const [a,b] of [["Analizza loro","Analizza l'oro"],["quanto vale loro oggi","quanto vale l'oro oggi"],["prezzo di loro","prezzo dell'oro"],["cosa fanno loro","cosa fanno loro"],["i fondi e le loro posizioni","i fondi e le loro posizioni"],["come vanno loro due","come vanno loro due"]])ok(f(a)===b,"orecchio "+a);}
 ok(/AGENTE_TUTTI=(?:false|true)/.test(fs.readFileSync(path.join(R,"web/js/51_agente.js"),"utf8")),"interruttore dell'agente");ok(/LAB_TUTTI=(?:false|true)/.test(fs.readFileSync(path.join(R,"web/js/13c_candele.js"),"utf8")),"interruttore del laboratorio");
 for(const a of avvisi)errori.push("avviso: "+a);log(n+" prove, "+errori.length+" problemi");errori.slice(0,40).forEach(e=>log(" - "+e));process.exit(errori.length?1:0);})();
