// v9.836 AGENTE EDGEVALOR: risposte che leggono i dati di oggi (3z9zg_composizione.js, ispezione del 02/01/2027). Uso: node tests/agente_composizione_9836.js   Numeri inventati: si prova la strada
//  Conti e prezzi sono inventati: si prova il calcolo, non il dato
const fs=require("fs"),path=require("path"),zlib=require("zlib"),R=path.join(__dirname,".."),F=JSON.parse(fs.readFileSync(path.join(__dirname,"dati_agente.json"),"utf8")),errori=[];let n=0;
const ok=(c,t)=>{n++;if(!c)errori.push(t);};
const NATO=Date.parse("2026-12-30T10:00:00Z"),Vera=Date;global.Date=class extends Vera{constructor(...a){a.length?super(...a):super(NATO);}static now(){return NATO;}};
const CO={TSM:{t:"TSM",val:"TWD",anni:[{a:2024,fine:"2024-12-31",utile:1e12,ricavi:2.4e12,pn:4e12,debito:1e12,cassa:2e12,fcf:8e11,az:25e9},{a:2025,fine:"2025-12-31",utile:1.5e12,ricavi:3e12,pn:5e12,debito:1.05e12,cassa:2.55e12,fcf:1e12,az:25e9}]},
 "0700.HK":{t:"0700.HK",val:"CNY",anni:[{a:2025,fine:"2025-12-31",utile:2e11,ricavi:7e11,pn:1e12,debito:3e11,cassa:2e11,fcf:1.8e11,az:9e9}]},
 "ENI.MI":{t:"ENI.MI",val:"EUR",anni:[{a:2024,fine:"2024-12-31",utile:2.6e9,ricavi:88e9,pn:55e9,debito:20e9,cassa:8e9,fcf:4e9,az:3e9},{a:2025,fine:"2025-12-31",utile:-1e9,ricavi:80e9,pn:50e9,debito:24e9,cassa:8e9,fcf:-2e9,az:3e9}]}};
for(const [t,n,p,val,s] of [["TSM","Taiwan Semiconductor Manufacturing",300,"USD","tech"],["0700.HK","Tencent",546,"HKD","com"]])F.indice.titoli.push(Object.assign({},F.indice.titoli.find(x=>x.t=="AAPL"),{t,n,p,val,s,spl:null}));
F.D.economie.cambi={TWD:[30,"2026-12-24"],CNY:[7,"2026-12-24"],HKD:[7.8,"2026-12-24"]};
global.window=global;global.D=F.D;global.EB_PREMIUM=true;global.EB_LANG="it";global.location={hash:""};const RIP={};global.localStorage={getItem:k=>k in RIP?RIP[k]:null,setItem:(k,v)=>{RIP[k]=String(v);},removeItem:k=>{delete RIP[k];}};
const chiusure=t=>{let h=7;for(const c of t)h=h*31+c.charCodeAt(0)|0;const d=[];let p=50+Math.abs(h%200);for(let x=Vera.parse("2025-09-01T12:00:00Z"),i=0;x<NATO;x+=864e5){const g=new Vera(x);if(g.getUTCDay()%6==0)continue;i++;p*=1+Math.sin(i*(1+Math.abs(h%7))/9+h%5)*.011;d.push([g.toISOString().slice(0,10),+p.toFixed(2)]);}return {t,d};};
global.fetch=async u=>{const j=/bilanci_mondo/.test(u)?CO[decodeURIComponent(u.split("/").pop().replace(".json",""))]||null:/agente_quadro/.test(u)?F.quadro:/indice\.json/.test(u)?F.indice:/miliardari/.test(u)?F.miliardari:/titoli\//.test(u)?chiusure(decodeURIComponent(u.split("/").pop().replace(".json",""))):null;return {ok:!!j,status:j?200:404,json:async()=>j};};
global.ebElencoAz=async()=>F.indice;console.info=()=>{};const log=console.log;console.log=()=>{};const avvisi=[];console.warn=(...a)=>avvisi.push(a.map(x=>x&&x.stack||String(x)).join(" ").slice(0,300));
global.EB_LAB=require(path.join(R,"web/js/13e_laboratorio.js"));global.EB_IND=require(path.join(R,"web/js/13d_indicatori.js"));global.EB_BIB_NO=require(path.join(R,"web/js/13f_biblioteca.js")).no;
for(const f of fs.readFileSync(path.join(R,"cot_radar/agente.py"),"utf8").match(/CODICE = \(([^)]*)\)/)[1].match(/\w+(?=\.js)/g).filter(x=>!/^[56]_/.test(x)))require(path.join(R,"web","agente",f+".js"));
if(!D.assets.EM)D.assets.EM=Object.assign({},D.assets.SP500,{key:"EM",name:"Emerging markets",it:"Azioni emergenti"});   // manca nei dati di prova
const A=global.EB_AGENTE,J=f=>JSON.parse(fs.readFileSync(path.join(R,"web","agente",f),"utf8"));A.conoscenza(J("sapere.json"));A.carica(J("rete.json"));
const EA=global.ebAgente,S=EA.sa,nudo=r=>[].concat(r&&r.p||[],r&&r.nota||"").join(" ").replace(/<[^>]+>/g,"").replace(/&amp;/g,"&"),lin=l=>{global.EB_LANG=l;S.lingua(l);},V=process.argv.includes("-v");
const giorni=(da,a=NATO)=>{const d=[];for(let t=Vera.parse(da+"T12:00:00Z");t<a;t+=864e5){const g=new Vera(t);if(g.getUTCDay()%6)d.push(g.toISOString().slice(0,10));}return d;};
(async()=>{A.id.metti(F.quadro);await S.aggiorna();const c=async(q,l="it")=>{lin(l);EA.azzera();return await EA.chiedi(q,{attesa:0});},per=x=>nudo(x).replace(/\s+/g," ").trim(),si=(r,re,t)=>ok(re.test(per(r)),t+": "+per(r).slice(0,400)),no=(r,re,t)=>ok(!re.test(per(r)),t+": "+per(r).slice(0,300));
 const Q=(q,n,l="it")=>{lin(l);const o=A.oggetti(q);ok(A.an.quale(q,o.O)==n,q+" -> "+A.an.quale(q,o.O)+" invece di "+n);};
 const P=id=>D.port.profili.find(p=>p.id==id),metti=(id,oro,tr,liq,vol,es,ba)=>Object.assign(P(id),{composizione:[{k:"GOLD",classe:"metalli",peso:oro},{k:"US10Y",classe:"obbligazioni",peso:tr},{k:"CASH",classe:"liquidita",peso:liq}],rischio_quote:{vol},esclusi:es,base:ba});
 const sp={k:"SP500",base:45,trend:-1.5},btc={k:"BTC",base:4.2,trend:-29.2};D.port.rotazione="2027-01-04";D.port.prossima="2027-01-04";D.port.oos_dal="2016-01-01";
 metti("conservativo",14,19,67,4.2,[{k:"SP500",base:19,trend:-1.5}],[{k:"SP500",peso:19},{k:"CASH",peso:31}]);metti("moderato",14,12,74,3.9,[{k:"SP500",base:37,trend:-1.5}],[{k:"SP500",peso:37},{k:"CASH",peso:18}]);metti("aggressivo",13,6,81,3.6,[sp,btc],[{k:"SP500",peso:45},{k:"BTC",peso:4}]);
 P("conservativo").stat_eur={oos:{dal:"2016-01-04",al:"2026-12-31",totale:79.5,cagr:5.5,maxdd:-7.2},totale:{}};
 let r=await c("Quale portafoglio rischia di più a gennaio?");si(r,/oscilla di più il Conservativo.*4,2%.*ordine è invertito.*nessun profilo ne ha.*liquidità per (?:il |l')81%/,"rischio di gennaio");no(r,/Aggressivo tiene più azioni/,"non inventa le azioni");
 r=await c("Perché l'81% in liquidità?");si(r,/filtro a 200 giorni.*Aggressivo.*81,0%.*45%/,"perché la liquidità");no(r,/non risulta/,"il motivo c'è");
 r=await c("Quanto pesa il Bitcoin adesso?");si(r,/0%.*nessuno dei tre profili.*29,2% sotto la media/,"peso del Bitcoin");
 r=await c("10.000 euro dal 2016 nel Conservativo quanto sarebbero oggi?");si(r,/17\.950 €.*\+79,5%.*Costi inclusi/,"capitale dal 2016");no(r,/senza costi/,"costi inclusi");
 global.D.reg={aperti:[{},{}],chiusi:[1,-2,-3,.5].map((x,i)=>({generato:"2026-10-2"+i+"T16:29Z",m:{A:{fine:{res:x}}}}))};global.ebCaricaVerifica=async()=>true;
 const txt=fs.readFileSync(path.join(R,"web/js/13_verifica.js"),"utf8"),a=txt.indexOf("window.ebTotaleLive="),b=txt.indexOf("/* v9.55 SCARICAMENTO",a);eval(txt.slice(a,b));   // lo stesso conto della scheda Live
 r=await c("I segnali COT dal vivo hanno guadagnato o perso?");si(r,/Finora hanno perso: 4 segnali chiusi, 2 in positivo \(50 su 100\), risultato medio −0,88%.*Altri 2/,"segnali dal vivo");no(r,/nessuna operazione/,"i chiusi ci sono");
 r=await c("20 Apple a 200 dollari, quanto guadagno in euro?");si(r,/(Guadagni|Perdi) [\d.]+ €, cioè .*20 azioni/,"azioni in euro");no(r,/&lt;|class=/,"niente codice");
 Q("20 Nvidia a 200 dollari, quanto guadagno in euro?","guadagno_azioni");Q("Why is 81% in cash?","perche_liquidita","en");Q("Which profile is riskier this month?","rischio_composizione","en");
 for(const [q,n] of [["Quale profilo è adatto a me?","rischio_composizione"],["Perché Buffett tiene tanta liquidità?","perche_liquidita"],["Quanto pesa Apple nell'S&P 500?","peso_adesso"],["20 Nvidia a 200 dollari, e se scende del 10%?","guadagno_azioni"],["I segnali COT dal 2010 hanno funzionato?","segnali_vivi"]])ok(A.an.quale(q,A.oggetti(q).O)!=n,q+" non deve finire su "+n);
 ok(!avvisi.length,"avvisi: "+avvisi.slice(0,2).join(" / "));
 log(errori.length?"ERRORI "+errori.length+" su "+n+"\n"+errori.join("\n"):"OK "+n);process.exit(errori.length?1:0);})().catch(e=>{log("ERRORE "+(e&&e.stack||e));process.exit(1);});
