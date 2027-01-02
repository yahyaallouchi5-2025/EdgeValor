// v9.827 AGENTE EDGEVALOR: P/E, valore in borsa e multipli con il rapporto dei titoli americani e il cambio giusto; debito contro l'anno prima. Uso: node tests/agente_multipli_9827.js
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
(async()=>{A.id.metti(F.quadro);await S.aggiorna();const c=async(q,l="it")=>{lin(l);EA.azzera();return await EA.chiedi(q,{attesa:0});},per=x=>nudo(x).replace(/\s+/g," ").trim(),si=(r,re,t)=>ok(re.test(per(r)),t+": "+per(r).slice(0,300)),no=(r,re,t)=>ok(!re.test(per(r)),t+": "+per(r).slice(0,300));
 let r=await c("qual è il P/E di Taiwan Semiconductor Manufacturing?");si(r,/costa 30,0 volte gli utili del 2025/,"P/E: un titolo di New York vale 5 azioni, conti in dollari di Taiwan");
 r=await c("P/E di Tencent");si(r,/costa 22,1 volte gli utili del 2025/,"P/E: prezzo in dollari di Hong Kong, conti in yuan");
 r=await c("quanto vale Taiwan Semiconductor Manufacturing in borsa?");si(r,/vale circa 1,50 mila miliardi.*5,00 miliardi di azioni/,"valore in borsa con il rapporto giusto");
 r=await c("Dammi il multiplo EV/EBITDA di Taiwan Semiconductor Manufacturing rispetto alla media dei 5 anni e dimmi se è caro");si(r,/valore d'impresa \/ cassa libera è 43,5.*L'EBITDA di questa azienda non è tra i nostri dati.*1,50 mila miliardi \$ e ha 50,0 miliardi \$ di liquidità netta/,"EV su cassa");
 r=await c("what's the price to sales of Tencent?","en");si(r,/price \/ sales ratio is 6\.3/,"prezzo su ricavi in inglese");
 r=await c("prezzo su patrimonio di Tencent");si(r,/prezzo \/ patrimonio è 4,4/,"prezzo su patrimonio");r=await EA.chiedi("e il P/E?",{attesa:0});si(r,/Tencent costa 22,1 volte/,"seguito: il P/E della stessa azienda");
 r=await c("P/E di Eni");si(r,/2025 in perdita/,"P/E con una perdita");no(r,/con i dati che ho/,"non e' un dato mancante");
 r=await c("Eni, debito netto su EBITDA: quanto è cambiato rispetto all'anno scorso?");si(r,/posizione peggiorata di 4,0 miliardi €.*fine del 2025 aveva 16,0 miliardi € di debito netto, un anno prima 12,0.*ha consumato cassa \(2,0 miliardi €\)/,"debito contro l'anno prima");
 {const e0=D.economie.cambi;D.economie.cambi={};const S2=await S.conti("TSM");ok(S.peDi(S2,S.titolo("TSM"),"TSM")===null,"senza il cambio non si da' nessun P/E");D.economie.cambi=e0;}
 lin("it");for(const [f,g] of [["Il spreco è di 30 euro, un spread alto pesa sul zucchero.","Lo spreco è di 30 euro, uno spread alto pesa sullo zucchero."],["Il sale e il saldo del SP500","Il sale e il saldo del SP500"],["nel settore","nel settore"]])ok(A.articoli(f)===g,"articolo: "+A.articoli(f));
 r=await c("Dopo la perdita sulle cripto, qual è il modo corretto di rientrare senza rivendicare subito la perdita?");si(r,/Con calma e con meno soldi/,"rientro dopo una perdita, non una domanda sulle tasse");
 // v9.829 EBITDA e reddito operativo: due aziende, una con il dato e una senza
 CO["AAPL"]={t:"AAPL",val:"USD",anni:[{a:2024,fine:"2024-09-28",utile:9e10,ricavi:3.9e11,pn:6e10,debito:1.1e11,cassa:3e10,fcf:1e11,az:15e9,op:1.2e11,ebitda:1.33e11},{a:2025,fine:"2025-09-27",utile:1e11,ricavi:4e11,pn:7e10,debito:1e11,cassa:4e10,fcf:1e11,az:15e9,op:1.3e11,ebitda:1.45e11}]};
 r=await c("qual è l'EBITDA di Apple?");si(r,/EBITDA 2025 145,0 miliardi \$, \+9% sull'anno prima. È il 36,3% dei ricavi, 2,1 punti in più/,"EBITDA");
 r=await c("margine operativo di Apple");si(r,/utile operativo 2025 130,0 miliardi.*32,5% dei ricavi/,"margine operativo");
 r=await c("EV/EBITDA di Apple");si(r,/valore d'impresa \/ EBITDA è/,"EV su EBITDA vero");no(r,/non è tra i nostri dati/,"EBITDA presente");
 r=await c("Apple, debito netto su EBITDA rispetto all'anno scorso?");si(r,/0,4 volte l'EBITDA del 2025, contro 0,6 dell'anno prima/,"debito su EBITDA");
 r=await c("EBITDA di Eni");si(r,/EBITDA di Eni non è tra i nostri dati. L'utile netto del 2025/,"EBITDA mancante: lo si dice");
 r=await c("cos'è l'EBITDA?");no(r,/non è tra i nostri dati/,"la definizione resta la definizione");
 // v9.828 giro 61
 r=await c("Ho un BTP con cedola del 3% che scade tra sei anni: se i tassi salgono di un punto, il prezzo scende molto?");si(r,/Scende di circa il 5,2%.*524 €.*mancano 6 anni/,"titolo con cedola e scadenza");
 r=await c("I own a 10-year bond with a 4% coupon, if rates fall by 2 points how much do I gain?","en");si(r,/rises by about 18\.0%/,"titolo inglese, tassi in discesa");
 r=await c("Se i tassi salgono di un punto per i prossimi tre anni, quanto arriverebbe a pesare la mia rata su un reddito netto di 2.200 euro?");si(r,/Dipende da quanto ti resta da pagare.*100\.000 € di debito a 20 anni.*un punto l'anno per 3 anni/,"rata sul reddito senza il debito");
 r=await c("Mi serve una tabella: le 5 crisi più profonde dell'S&P 500 dal 1970 con durata peak-to-trough.");si(r,/Le 5 discese più profonde dell'S&P 500 dal 1970 vanno dal 34% al 57%.*31 mesi/,"ribassi dal 1970");ok(r.v[0].r.length==5&&/1973/.test(r.v[0].r.map(x=>x[0]).join()),"tabella dei ribassi");
 r=await c("Un finanziamento a zero interessi con rata fissa è davvero gratis o dove si nasconde il costo?");si(r,/TAEG/,"tasso zero");
 r=await c("Ho perso tanto ma non voglio sentire consigli generici: qual è il motivo concreto per cui il mio titolo non risale?");si(r,/quattro cause/,"titolo che non risale");no(r,/Mi dispiace/,"niente consolazione generica");
 r=await c("Ho perso tutto e non dormo più, non so cosa fare");no(r,/quattro cause/,"chi sta male riceve ancora la risposta umana");
 for(const [q,t,es] of [["quanto pesa la mia rata su 2200 euro?","Con un punto in più la rata da 150.000 euro in 20 anni sale.",true],["voglio mettere 50 euro al mese per 5 anni","Su 3.000 € versati hai 560 €.",false],["ho 10 mila euro","Su 10.000 € perdi 500 €.",false],["conto sicuro?","Il fondo garantisce fino a 100.000 € per persona.",false],["e quindi?","Per esempio, su 10.000 € perdi 500 €.",false]]){lin("it");ok(/è un esempio: scrivimi la tua/.test(A.esempi(q,[t])[0])===es,"cifra d'esempio: "+A.esempi(q,[t])[0]);}
 if(V)log(avvisi.join("\n"));log(errori.length?errori.length+" problemi su "+n+"\n"+errori.join("\n"):"OK "+n);process.exit(errori.length?1:0);})();
