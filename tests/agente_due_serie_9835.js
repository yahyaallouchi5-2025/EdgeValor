// v9.835 AGENTE EDGEVALOR: confronti e livelli (3z9zf_due_serie.js). Uso: node tests/agente_due_serie_9835.js   Prezzi inventati: si prova la strada, non il dato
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
 const Q=(q,n,l="it")=>{lin(l);const o=A.oggetti(q);ok(A.an.quale(q,o.O)==n,q+" -> "+A.an.quale(q,o.O)+" invece di "+n);};
 D.economie.lunghi={m:["2025-11","2025-12","2026-01","2026-02","2026-03","2026-04","2026-05","2026-06","2026-07","2026-08","2026-09","2026-10","2026-11"],IT:[3.46,3.5,3.5,3.6,3.7,3.8,3.9,4,4.1,4.2,4.36,4.68,4.5],DE:[2.66,2.7,2.7,2.8,2.8,2.9,3,3,3.1,3.1,3.2,3.3,3.29]};
 const d=giorni("2000-01-03"),onda=(a,b)=>({data:d,chiusura:d.map((_,i)=>a+b*Math.sin(i/40))});const B0=A.banco;A.banco=(...x)=>{const b=B0(...x);b.prezzi=async o=>onda(o.k=="GOLD"?1500:100,o.k=="GOLD"?60:20);return b;};
 Q("Rame, se la Cina taglia i tassi a marzo, quali sono i target tecnici realistici nei prossimi 3 mesi?","target_tecnici");Q("What is a realistic target for gold in six months?","target_tecnici","en");Q("Confronta l'oro e il petrolio nei 30 giorni dopo l'invasione dell'Ucraina, in percentuale.","evento_confronto");
 Q("Quanto è cambiato il rendimento del BTP a dieci anni nell'ultimo mese, in punti base?","btp_mese");Q("Mi fai un grafico del differenziale tra tasso BCE e Fed negli ultimi cinque anni?","diff_fed_bce");
 for(const [q,n] of [["Quali livelli tecnici ha il rame?","target_tecnici"],["Cosa ha fatto l'oro dopo l'invasione dell'Ucraina?","evento_confronto"],["Quanto vale un punto base?","btp_mese"],["Se la Fed taglia e la BCE no, la differenza dei tassi cosa fa?","diff_fed_bce"],["Ho comprato l'oro, dove metto il target?","evento_confronto"]])ok(A.an.quale(q,A.oggetti(q).O)!=n,q+" non deve finire su "+n);
 let r=await c("Quanto è cambiato il rendimento del BTP a dieci anni nell'ultimo mese, in punti base?");si(r,/−18 punti base.*4,68%.*4,50%/,"BTP un mese");si(r,/In un anno il rendimento è cambiato di \+104/,"BTP un anno");
 r=await c("di quanto è salito il rendimento del bund nell'ultimo anno");si(r,/\+63 punti base/,"Bund un anno");
 r=await c("Confronta l'oro e il petrolio nei 30 giorni dopo l'invasione dell'Ucraina, in percentuale.");si(r,/Nei 30 giorni dopo l'invasione.*l'oro.*petrolio/,"due mercati dopo l'evento");no(r,/&lt;|class=/,"niente codice nel testo");
 r=await c("qual è il target del rame nei prossimi 3 mesi");si(r,/Il rame oggi è a .*8 volte su 10/,"target con ampiezza");
 global.ebSerieTassi=async k=>({d:d.filter(x=>x>="2021-06").map(x=>[x,0,0,0,k=="DFF.FRED"?4.25:2.75])});r=await c("Mi fai un grafico del differenziale tra tasso BCE e Fed negli ultimi cinque anni?");si(r,/1,50 punti.*4,25%.*2,75%/,"Fed meno BCE");
 // v9.836 dentro un ETF
 const TT=["Nvidia","Apple","Microsoft","Amazon","Broadcom","Alphabet A","Tesla","Alphabet C","Meta","Costco"].map((x,i)=>[x,+(9-i*.7).toFixed(2)]);global.ebEtfDentro=async()=>({e:{QQQ:{n:"Nasdaq 100",data:"2026-09-30",quanti:101,t:TT,p5:38,p10:58.5},IVV:{n:"S&P 500",data:"2026-09-30",quanti:503,t:TT,p5:38,p10:38.5}}});
 r=await c("quanto pesano i primi cinque titoli di un etf sul nasdaq");si(r,/primi 5 titoli pesano il 38,0%.*Nvidia 9,0%.*101 titoli.*30 settembre 2026/,"primi cinque del Nasdaq");
 r=await c("What are the top 10 holdings of an S&P 500 ETF?","en");si(r,/top 10 holdings make up/,"top 10 in inglese");
 for(const q of ["Quali sono i 10 titoli migliori del Nasdaq quest'anno?","Quanto pesa l'inflazione sul Nasdaq?","Quanto ha reso l'S&P 500?"])ok(A.an.quale(q,A.oggetti(q).O)!="etf_dentro",q+" non deve finire su etf_dentro");
 ok(!avvisi.length,"avvisi: "+avvisi.slice(0,2).join(" / "));
 log(errori.length?"ERRORI "+errori.length+" su "+n+"\n"+errori.join("\n"):"OK "+n);process.exit(errori.length?1:0);})().catch(e=>{log("ERRORE "+(e&&e.stack||e));process.exit(1);});
