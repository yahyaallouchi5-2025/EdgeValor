// v9.838 AGENTE EDGEVALOR: il ragionamento dietro i portafogli (3z9zh_difese.js). Uso: node tests/agente_difese_9838.js   Numeri inventati: si prova la strada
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
(async()=>{A.id.metti(F.quadro);await S.aggiorna();
 const Q=(q,n,l="it")=>{lin(l);const o=A.oggetti(q);ok(A.an.quale(q,o.O)==n,q+" -> "+A.an.quale(q,o.O)+" invece di "+n);};
 D.port.tasso_bce=2.75;for(const [id,sp,tr,li] of [["conservativo",25,22.5,32.5],["moderato",45,15,20],["aggressivo",70,5,0]])Object.assign(D.port.profili.find(p=>p.id==id),{base:[{k:"SP500",peso:sp},{k:"GOLD",peso:15},{k:"US10Y",peso:tr},{k:"WTI",peso:2.5},{k:"COPPER",peso:2.5},{k:"CASH",peso:li}]});
 // le domande vere di Ya (02/01/2027)
 Q("È vero che tu metti l'oro come assicurazione nell'asset allocation? Quest'anno è stato sempre ribassista, o no?","oro_difesa");Q("È vero che tu metti l'oro come assicurazione nell'asset allocation? L'oro non ha funzionato come assicurazione quest'anno, perché è stato sempre ribassista, o no?","oro_difesa");Q("L'oro non ha funzionato come assicurazione nel 2026, perché è stato sempre ribassista, o no?","oro_difesa");Q("L'oro copre le azioni quando scendono?","oro_difesa");Q("Is gold a good hedge when stocks fall?","oro_difesa","en");
 Q("Ma come hai fatto il calcolo sul ribilanciamento preciso? Quanto comprare di oro rispetto alle azioni?","come_pesi");Q("Mancherebbero, come un'altra diversificazione, il petrolio o magari anche le obbligazioni?","come_pesi");Q("Perché tieni il 15% di oro e solo il 2,5% di petrolio?","come_pesi");Q("How did you choose the weights of the model portfolios?","come_pesi","en");
 Q("È corretto tenere la liquidità sull'Xtrackers o è uno svantaggio?","liquidita_dove");Q("Quando conviene tenerla lì e quando sul conto corrente?","liquidita_dove");Q("Dove metto la liquidità per 6 mesi?","liquidita_dove");
 Q("L'argento segue davvero l'oro o si muove in modo indipendente?","segue_mercato");
 const dai=async(q,l="it")=>{lin(l);EA.azzera();return nudo(await EA.chiedi(q,{attesa:0})).replace(/\s+/g," ");};let r=await dai("Perché tieni il 15% di oro e solo il 2,5% di petrolio?");
 ok(/L'oro è al 15% in tutti i profili, le azioni al 25%, 45%, 70%/.test(r),"pesi: "+r.slice(0,400));
 r=await dai("Ho 30.000 euro di liquidità: meglio XEON o il conto corrente?");ok(/Oggi conviene il fondo monetario/.test(r)&&/su 30.000 € per un anno/i.test(r)&&/circa 536 €/.test(r),"liquidita': "+r.slice(0,400));
 D.port.tasso_bce=-.5;r=await dai("Ho 30.000 euro di liquidità: meglio XEON o il conto corrente?");ok(/Oggi conviene il conto/.test(r),"con il tasso negativo vince il conto: "+r.slice(0,300));D.port.tasso_bce=2.75;
 for(const [q,n] of [["Nel 2008 quanto ha perso l'oro rispetto alle azioni nelle settimane peggiori, ha senso chiamarlo bene rifugio?","oro_difesa"],["L'oro protegge dall'inflazione?","oro_difesa"],["Come posso ribilanciare il mio portafoglio?","come_pesi"],["Perché Nvidia pesa tanto nell'S&P 500?","come_pesi"],["Com'è la liquidità della Fed?","liquidita_dove"],["Quanta liquidità ha Apple?","liquidita_dove"],["Perché l'81% in liquidità?","come_pesi"]])ok(A.an.quale(q,A.oggetti(q).O)!=n,q+" non deve finire su "+n);
 ok(!avvisi.length,"avvisi: "+avvisi.slice(0,2).join(" / "));
 // v9.838 conti con unita' mescolate e risultati impossibili
 const N=[58.742,60.5,58742].map(v=>({v,d:2,o:String(v)}));ok(A.ds.risolvi("58.742/60.5",N)===null,"unita' mescolate");ok(A.ds.risolvi("10000/12",[{v:10000,d:0,o:"10.000"}])!=null,"conto normale");
 log(errori.length?"ERRORI "+errori.length+" su "+n+"\n"+errori.join("\n"):"OK "+n);process.exit(errori.length?1:0);})().catch(e=>{log("ERRORE "+(e&&e.stack||e));process.exit(1);});
