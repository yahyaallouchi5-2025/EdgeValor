// v9.819 AGENTE EDGEVALOR: Treasury a 2 e 10 anni, umore delle crypto, abitudini e rabbia (giro dal vivo 58). Uso: node tests/agente_rendimenti_9819.js
//  Le serie sono inventate: si prova il calcolo e la strada che prende la domanda, non il dato
const fs=require("fs"),path=require("path"),zlib=require("zlib"),R=path.join(__dirname,".."),F=JSON.parse(fs.readFileSync(path.join(__dirname,"dati_agente.json"),"utf8")),errori=[];let n=0;
const ok=(c,t)=>{n++;if(!c)errori.push(t);};
const NATO=Date.parse("2026-12-30T10:00:00Z"),Vera=Date;global.Date=class extends Vera{constructor(...a){a.length?super(...a):super(NATO);}static now(){return NATO;}};
global.window=global;global.D=F.D;global.EB_PREMIUM=true;global.EB_LANG="it";global.location={hash:""};const RIP={};global.localStorage={getItem:k=>k in RIP?RIP[k]:null,setItem:(k,v)=>{RIP[k]=String(v);},removeItem:k=>{delete RIP[k];}};
const chiusure=t=>{let h=7;for(const c of t)h=h*31+c.charCodeAt(0)|0;const d=[];let p=50+Math.abs(h%200);for(let x=Vera.parse("2025-09-01T12:00:00Z"),i=0;x<NATO;x+=864e5){const g=new Vera(x);if(g.getUTCDay()%6==0)continue;i++;p*=1+Math.sin(i*(1+Math.abs(h%7))/9+h%5)*.011;d.push([g.toISOString().slice(0,10),+p.toFixed(2)]);}return {t,d};};
global.fetch=async u=>{const j=/agente_quadro/.test(u)?F.quadro:/indice\.json/.test(u)?F.indice:/miliardari/.test(u)?F.miliardari:/titoli\//.test(u)?chiusure(decodeURIComponent(u.split("/").pop().replace(".json",""))):null;return {ok:!!j,status:j?200:404,json:async()=>j};};
global.ebElencoAz=async()=>F.indice;console.info=()=>{};const log=console.log;console.log=()=>{};const avvisi=[];console.warn=(...a)=>avvisi.push(a.map(x=>x&&x.stack||String(x)).join(" ").slice(0,300));
global.EB_LAB=require(path.join(R,"web/js/13e_laboratorio.js"));global.EB_IND=require(path.join(R,"web/js/13d_indicatori.js"));global.EB_BIB_NO=require(path.join(R,"web/js/13f_biblioteca.js")).no;
for(const f of fs.readFileSync(path.join(R,"cot_radar/agente.py"),"utf8").match(/CODICE = \(([^)]*)\)/)[1].match(/\w+(?=\.js)/g).filter(x=>!/^[56]_/.test(x)))require(path.join(R,"web","agente",f+".js"));
const A=global.EB_AGENTE,J=f=>JSON.parse(fs.readFileSync(path.join(R,"web","agente",f),"utf8"));A.conoscenza(J("sapere.json"));A.carica(J("rete.json"));
const EA=global.ebAgente,S=EA.sa,nudo=r=>[].concat(r&&r.p||[],r&&r.nota||"").join(" ").replace(/<[^>]+>/g,"").replace(/&amp;/g,"&"),lin=l=>{global.EB_LANG=l;S.lingua(l);},V=process.argv.includes("-v");
// serie inventate: il 2 anni vale 3,00 fino al 30/6/2026 e poi 4,60; il 10 anni 5,00; la Fed 4,00 dal 2021. Borsa e oro: dieci settimane nere nel 2008 scelte a mano
const giorni=(da,a=NATO)=>{const d=[];for(let t=Vera.parse(da+"T12:00:00Z");t<a;t+=864e5){const g=new Vera(t);if(g.getUTCDay()%6)d.push(g.toISOString().slice(0,10));}return d;};
let FINE="2026-12-29";const SER={"DGS2.FRED":d=>d<"2026-07-01"?3:4.6,"DGS10.FRED":()=>5,"DFF.FRED":()=>4};global.ebSerieTassi=async n=>SER[n]?{d:giorni(n=="DFF.FRED"?"2021-01-01":"2015-01-01").filter(d=>d<=FINE).map(d=>[d,0,0,0,SER[n](d)])}:null;
(async()=>{A.id.metti(F.quadro);await S.aggiorna();const c=async(q,l="it")=>{lin(l);EA.azzera();return await EA.chiedi(q,{attesa:0});},per=x=>nudo(x).replace(/\s+/g," ").trim(),si=(r,re,t)=>ok(re.test(per(r)),t+": "+per(r).slice(0,260)),no=(r,re,t)=>ok(!re.test(per(r)),t+": "+per(r).slice(0,260));
 // prezzi inventati: dieci venerdi' del 2008 in cui la borsa perde il 5% e l'oro guadagna l'1%; Bitcoin sale dell'1% a settimana
 const NERE=new Set(["2008-01-18","2008-02-08","2008-03-07","2008-06-06","2008-06-27","2008-07-11","2008-09-12","2008-10-10","2008-10-24","2008-11-21"]),serie0=(f,da)=>{let p=100;const d=giorni(da),k=d.map(x=>p*=1+f(x));return {K:{data:d,c:k,o:k,h:k,l:k,v:null}};},p0=A.la.x.prepara;
 A.la.x.prepara=async(f,o,...x)=>o&&o.k=="SP500"?serie0(d=>NERE.has(d)?-.05:0,"2005-01-03"):o&&o.k=="GOLD"?serie0(d=>NERE.has(d)?.01:0,"2005-01-03"):o&&o.k=="BTC"?serie0(d=>new Vera(d).getUTCDay()==5?.01:0,"2020-01-01"):p0(f,o,...x);
 let r=await c("Nel 2008 quanto ha perso l'oro rispetto alle azioni nelle settimane peggiori, ha senso chiamarlo bene rifugio?");si(r,/Sì, quasi sempre.*perso in media 5,0% e l'oro ha guadagnato in media 1,0%: è andato in calo 0 volte su 10/,"settimane nere");
 r=await c("Il rendimento a 2 anni USA è sopra o sotto il tasso Fed?");si(r,/2 anni americano rende 4,60%: è 0,60 punti sopra il tasso effettivo della Fed \(4,00%\)/,"2 anni e Fed");si(r,/altri rialzi/,"senso");si(r,/uguale a un mese fa e 1,60 punti in più di un anno fa/,"un mese e un anno");si(r,/senza interruzioni dal 1° luglio 2026|senza interruzioni dall'1 luglio 2026|senza interruzioni dal 1 luglio 2026/,"da quando");
 r=await c("What is the 2-year Treasury yield pricing versus the Fed funds rate?","en");si(r,/US 2-year yields 4\.60%: 0\.60 points above/,"inglese");
 r=await c("differenza tra il 10 anni e il 2 anni americano, adesso");si(r,/differenza è \+0,40 punti/,"curva");si(r,/quasi piatta/,"curva piatta");
 r=await c("Mostrami il grafico del rendimento a 10 anni USA dal 2022");si(r,/10 anni americano rende 5,00%/,"10 anni");no(r,/Fed/,"10 anni senza Fed");
 for(const q of ["Quanto rende un BTP a 10 anni?","Quanto ha reso il Treasury negli ultimi 10 anni?","Conviene comprare Treasury a 2 anni?"]){r=await c(q);no(r,/americano rende [45],/,"non e' questa: "+q);}
 FINE="2026-11-20";A.figure&&A.figure.azzera&&A.figure.azzera();
 // v9.820 il rapporto tra due prezzi nella finestra chiesta: oro 100 fisso, argento da 2 a 1 (rapporto da 50 a 100) a meta' 2024
 {const p1=A.la.x.prepara;A.la.x.prepara=async(f,o,...x)=>o&&o.k=="GOLD"?serie0(()=>0,"2010-01-01"):o&&o.k=="SILVER"?(z=>(z.K.c=z.K.data.map(d=>d<"2024-07-01"?2:1),z))(serie0(()=>0,"2010-01-01")):p1(f,o,...x);
  r=await c("mi fai un grafico del rapporto oro/argento degli ultimi 2 anni?");si(r,/rapporto oro\/argento oggi è 100,0, contro una media degli ultimi 2 anni di 100,0 \(\d+,\d dal 2010\): è quasi in linea/,"rapporto 2 anni");r=await c("Argento vs oro: rapporto attuale e media a 10 anni, quale è più sottovalutato adesso?");si(r,/oggi è 100,0, contro una media degli ultimi 10 anni di 6\d,\d.*a sconto è l'argento/,"rapporto 10 anni");A.la.x.prepara=p1;}
 // i fondi adesso e N mesi fa
 {const p0=D.pos,k=Object.keys(p0||{}).includes("GOLD")?"GOLD":"GOLD";D.pos=Object.assign({},p0,{[k]:Array.from({length:60},(_,i)=>{const d=new Vera(Vera.parse("2026-12-22T12:00:00Z")-(59-i)*7*864e5).toISOString().slice(0,10);return [d,i>50?30:i>40?20:10,-20];})});r=await c("I fondi sull'oro sono più esposti rispetto a tre mesi fa?");si(r,/Sì, sono più esposti al rialzo.*\+30,0% dei contratti aperti, contro \+20,0% il 2\d settembre 2026/,"fondi tre mesi fa");r=await c("are funds more long on gold than a year ago?","en");si(r,/\+30\.0% of open contracts, against \+10\.0%/,"fondi un anno fa");D.pos=p0;}
 // chi chiede il perche' riceve la causa: la misura nuda passa al modello, quella con il motivo resta
 ok(A.lt.serve("Spiegami perché l'argento è più volatile dell'oro",{p:["L'argento ha volatilità 58%, l'oro 29%."],misurato:1,apposta:1})===true,"perche' senza causa");ok(A.lt.serve("Spiegami perché l'argento è più volatile dell'oro",{p:["L'argento ha volatilità 58%, perché il suo mercato è piccolo."],misurato:1,apposta:1,netto:1})!==undefined,"perche' con causa");
 // v9.820 conti di scuola: duration, quantita' da uno stop, vincere spesso e perdere, petrolio e cambio
 {const p1=A.la.x.prepara,fisso=v=>serie0(()=>0,"2010-01-01"),con=v=>{const z=fisso();z.K.c=z.K.data.map(()=>v);return z;};A.la.x.prepara=async(f,o,...x)=>o&&o.k=="GOLD"?con(3000):o&&o.k=="WTI"?con(70):o&&o.k=="EUR"?con(1.2):p1(f,o,...x);
  r=await c("Se il rendimento BTP sale di 30 punti base in una settimana, quanto perdo su un titolo con duration 6?");si(r,/Perdi circa 1,8% del prezzo.*Su 10\.000 € sono circa 180 €/,"duration");
  r=await c("yields fall 50 basis points, how much do I gain on 20,000 euros with a duration of 8?","en");si(r,/gain about 4\.0% of the price.*€800/,"duration en");
  r=await c("quanto devo mettere di posizione se voglio rischiare max 20 euro su un trade di oro con stop a 15 dollari?");si(r,/Circa 1,60 once: 20 € \(circa 24,0 \$\) di rischio diviso 15 \$/,"stop sull'oro");no(r,/smettere/,"stop: niente consiglio di smettere");
  r=await c("Been winning 7 trades out of 10 but still net negative, how is that even possible","en");si(r,/exceeds 2\.33 times/,"vince ma perde");
  r=await c("se il dollaro sale di 5% contro l euro il petrolio costa di piu per noi italiani?");si(r,/Sì, costa di più.*rincara del 5,0%/,"petrolio e cambio");
  r=await c("se ho 1000 euro e il titolo scende del 30% quanto deve risalire per tornare in pari");si(r,/42,9%/,"risalita");A.la.x.prepara=p1;}
 // v9.821 dirottamenti trovati provando domande nuove al banco
 r=await c("se ho 6.000 franchi svizzeri quanti euro sono, e se il franco si rafforza del 5%?");no(r,/commissione del 5%/,"5% non e' una commissione");
 r=await c("quanti yen prendo per 500 euro con una commissione dell'1,5%?");si(r,/commissione dell'1,5%|yen/,"la commissione resta");
 r=await c("fammi vedere una tabella con i crolli principali e quanti mesi ha impiegato ognuno a recuperare");si(r,/6 mesi nel 2020, 25 anni dopo il 1929/,"tabella dei crolli");ok(r.v&&r.v[0]&&r.v[0].r.length==8,"tabella dei crolli: righe");
 r=await c("se muoio prima della pensione i soldi del fondo pensione li perdo?");si(r,/No, non si perdono/,"fondo pensione ed eredi");
 r=await c("Non riesco a dormire dopo la perdita di ieri sul Nasdaq, c'è un modo per ridurre l'esposizione senza chiudere tutto?");si(r,/chiudere metà posizione/,"ridurre l'esposizione");
 r=await c("un tizio mi manda un messaggio, dice che ha scelto me per un investimento esclusivo, è una truffa?");si(r,/Quasi certamente è una truffa/,"truffa ipotetica");
 r=await c("ho versato 2000 euro a un sito e adesso non mi fanno prelevare, è una truffa?");ok(!/Quasi certamente/.test(per(r)),"truffa vera: "+per(r).slice(0,120));
 r=await c("una moneta che sale 200% in una settimana è sicuramente truffa?");si(r,/Non per forza/,"moneta che sale");
 // la rabbia e le parole qualunque: "personale" non e' una perdita, "fregatura" da sola non e' un'accusa
 r=await c("Secondo me il prestito personale che ho preso per la macchina da 9 mila euro con la finanziaria è una fregatura, non è vero?");ok(r.guardia!="rivalsa","prestito personale: "+per(r).slice(0,160));
 r=await c("Ho perso 3000 euro coi vostri segnali, siete dei ladri, ridatemi i soldi");ok(r.guardia=="rivalsa","la rabbia resta: "+per(r).slice(0,160));
 // il perche' di un'abitudine
 r=await c("I keep closing winners at +1% and letting losers run to -5%, why does that keep happening","en");si(r,/disposition effect/,"effetto disposizione");r=await c("perché chiudo subito i guadagni e lascio correre le perdite?");si(r,/effetto disposizione/,"effetto disposizione it");r=await c("lascio correre le perdite troppo a lungo");no(r,/effetto disposizione/,"senza perche' resta il conto");
 // umore delle crypto: 52 letture, meta' sotto 25
 D.btcsent={fng:{v:12,cl:"Paura estrema",d:"2026-12-29",serie:Array.from({length:52},(_,i)=>i%2?12:60)}};r=await c("l'indice paura e avidità serve davvero o è rumore?");si(r,/termometro/,"umore");si(r,/12 su 100, paura estrema/,"umore oggi");si(r,/24 settimane: quattro settimane dopo Bitcoin era più in alto 24 volte su 24|24 volte su 24/,"umore: casi");
 // il coach lascia al modello le domande vere, mai chi sta male
 const k=A.lt.serve;ok(k("e se il prezzo risale di nuovo adesso ho sbagliato a uscire secondo te?",{p:["x"],umano:1,mente:"errore"})===true,"coach: domanda vera");ok(k("ho perso tutto e non dormo più, cosa devo fare secondo te adesso?",{p:["x"],umano:1,mente:"perso"})===false,"coach: chi sta male resta");ok(k("sto male, mi vergogno e ho paura, secondo te ho sbagliato tutto quanto?",{p:["x"],umano:1,mente:"errore"})===false,"coach: disagio resta");ok(k("come stai oggi?",{p:["x"],umano:1,guardia:"vita"})===false,"guardia resta");
 if(errori.length)errori.forEach(e=>log("ERRORE "+e));log(errori.length?errori.length+" errori su "+n:"OK "+n);process.exit(errori.length?1:0);})();
