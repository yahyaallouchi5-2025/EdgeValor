// v9.799 L'AGENTE ACCANTO (Ya, 01/01/2027): una cosa breve su quello che l'utente ha davanti. Uso: node tests/agente_accanto_9799.js [-v]
//  Si prova: il contesto si legge dalla pagina, le frasi sono corte e complete, parlano di quello che e' SELEZIONATO, niente ripetizioni, niente domande su cio' che l'utente ha gia' scelto
const fs=require("fs"),path=require("path"),R=path.join(__dirname,".."),F=JSON.parse(fs.readFileSync(path.join(__dirname,"dati_agente.json"),"utf8")),errori=[];let n=0;const ok=(c,t)=>{n++;if(!c)errori.push(t);};
const NATO=Date.parse("2026-12-30T10:00:00Z"),Vera=Date;global.Date=class extends Vera{constructor(...a){a.length?super(...a):super(NATO);}static now(){return NATO;}};
global.window=global;global.D=F.D;global.EB_PREMIUM=true;global.EB_LANG="it";global.location={hash:""};global.localStorage={getItem:()=>null,setItem(){},removeItem(){}};
global.fetch=async u=>{const j=/agente_quadro/.test(u)?F.quadro:/indice\.json/.test(u)?F.indice:null;return {ok:!!j,status:j?200:404,json:async()=>j,text:async()=>JSON.stringify(j)};};global.ebElencoAz=async()=>F.indice;
console.info=()=>{};const log=console.log;console.log=()=>{};console.warn=()=>{};
global.EB_LAB=require(path.join(R,"web/js/13e_laboratorio.js"));global.EB_IND=require(path.join(R,"web/js/13d_indicatori.js"));global.EB_BIB_NO=require(path.join(R,"web/js/13f_biblioteca.js")).no;
for(const f of fs.readFileSync(path.join(R,"cot_radar/agente.py"),"utf8").match(/CODICE = \(([^)]*)\)/)[1].match(/\w+(?=\.js)/g).filter(x=>!/^[56]_/.test(x)))require(path.join(R,"web","agente",f+".js"));
const A=global.EB_AGENTE,J=f=>JSON.parse(fs.readFileSync(path.join(R,"web","agente",f),"utf8"));A.conoscenza(J("sapere.json"));A.carica(J("rete.json"));const S=global.ebAgente.sa,nudo=t=>String(t).replace(/<[^>]+>/g,"").replace(/&amp;/g,"&"),V=process.argv.includes("-v");
// pagina finta: si cambia che cosa risponde querySelector
let P={};global.document={querySelector:q=>P[q]||null,getElementById:i=>P["#"+i]||null,documentElement:{classList:{contains:()=>false}}};const el=(o={})=>Object.assign({dataset:{},hidden:false,getClientRects:()=>[1]},o),sez=id=>({".wrap>section.on":el({id})});
global.ebFeed={carica:async()=>({L:[{id:"1",d:"2026-12-30T08:00Z",f:"yahoo",t:"x",it:"L'oro sale dopo i dati sull'inflazione americana.",en:"Gold rises after US inflation data.",l:"en",m:["GOLD"],a:[],n:5},{id:"2",d:"2026-12-29T08:00Z",f:"bce",t:"x",it:"La BCE conferma i tassi.",en:"The ECB leaves rates unchanged.",l:"en",m:["EUR"],a:[],n:6},{id:"3",d:"2026-12-30T07:00Z",f:"yahoo",t:"x",it:"Apple presenta un nuovo visore.",en:"Apple unveils a new headset.",l:"en",m:["NASDAQ"],a:["AAPL"],n:5}]})};
(async()=>{A.id.metti(F.quadro);await S.aggiorna();const C=()=>A.ac.contesto();
 // una notizia uscita a borsa chiusa non ha mosso la seduta appena finita
 {const G=["2026-12-29","2026-12-30","2026-12-31"],f=(q,o)=>A.primaDellaNotizia(q,G,o);ok(f("2026-12-31T21:36Z",{t:"m",k:"SP500"})==2&&f("2026-12-31T18:00Z",{t:"m",k:"SP500"})==1&&f("2026-12-31T21:36Z",{t:"c",k:"BTC"})==1&&f("2026-12-31T17:30Z",{t:"t",k:"ENI.MI"})==2&&f("2026-12-31",{t:"m",k:"GOLD"})==1,"ora della notizia "+[f("2026-12-31T21:36Z",{t:"m",k:"SP500"}),f("2026-12-31T18:00Z",{t:"m",k:"SP500"}),f("2026-12-31T17:30Z",{t:"t",k:"ENI.MI"})]);}
 P=Object.assign(sez("port"),{"#port .pseg button.on":el({dataset:{p:"aggressivo"}})});ok(C().tipo=="profilo"&&C().id=="aggressivo","contesto: profilo scelto "+JSON.stringify(C()));
 P=Object.assign(sez("sig"),{"#quadro .qe-card.on":el({dataset:{id:"eur"}}),"#quadro":el()});ok(C().k=="e:eur","contesto: economia aperta "+JSON.stringify(C()));
 P["#quadro"]=el({getClientRects:()=>[]});ok(C().k=="x:sig","contesto: economia chiusa "+JSON.stringify(C()));
 P=Object.assign(sez("azioni"),{".azdett.on":el({dataset:{tit:"AAPL"}})});ok(C().k=="t:AAPL","contesto: titolo "+JSON.stringify(C()));
 P={"#tvmodal":el({hidden:false})};global.TV={spec:"p:EURUSD"};ok(C().k=="g:p:EURUSD"&&C().o.t=="f","contesto: grafico "+JSON.stringify(C()));
 P=sez("community");ok(C()===null,"la community resta esclusa");
 const W={aggressivo:[["GOLD",30],["CASH",40],["US10Y",20],["BTC",10]]};if(D.port&&D.port.profili)D.port.profili.forEach(p=>{p.composizione=(W[p.id]||W.aggressivo).map(x=>({k:x[0],nome:x[0],peso:x[1]}));});
 for(const l of ["it","en"]){global.EB_LANG=l;S.lingua(l);const tutte=[];
  for(const c of [{tipo:"economia",id:"eur"},{tipo:"economia",id:"usa"},{tipo:"titolo",t:"AAPL"},{tipo:"profilo",id:"aggressivo"},{tipo:"mercato",o:{t:"m",k:"GOLD"}},{tipo:"mercato",o:{t:"f",k:"EURUSD"}},{tipo:"cot",o:{t:"m",k:"GOLD"}}]){const L=await A.ac.tutte(c);if(V)L.forEach(y=>log(l,JSON.stringify(c),Math.round(y.f),nudo(y.t),"|",y.s));
   ok(new Set(L.map(y=>y.id)).size==L.length,"doppioni "+JSON.stringify(c));
   for(const y of L){const t=nudo(y.t);tutte.push(t);ok(t.length<=235&&/[.!]$/.test(t)&&!/undefined|NaN|null|\[object|\.\.|  | ,| \./.test(t),"frase: "+t);ok(!/\?/.test(t),"una domanda nella frase: "+t);ok(!/\b(?:compra|vendi|ti conviene|buy now|sell now)\b/i.test(t),"consiglio: "+t);ok((y.s||[]).every(q=>q&&!/quale (?:profilo|portafoglio) (?:fa|e adatto)/i.test(q)),"domanda sul profilo: "+y.s);}
   if(c.tipo=="profilo")ok(L.length>=3&&L.every(y=>/aggressiv|aggressive/i.test(nudo(y.t))),"il profilo scelto: "+L.map(y=>nudo(y.t).slice(0,60)));
   if(c.tipo=="titolo")ok(L[0]&&/visore|headset/.test(nudo(L[0].t)),"la notizia del titolo per prima: "+(L[0]&&nudo(L[0].t)));
   const a=await A.ac.racconta(c,[]),b=a&&await A.ac.racconta(c,[a.id]);ok(!L.length||a&&a.id==L[0].id&&(!b||b.id!=a.id),"racconta non si ripete "+JSON.stringify(c));}
  ok(tutte.length>=10,"troppo poche frasi: "+tutte.length);}
 if(errori.length)errori.forEach(e=>log("ERRORE "+e));log(errori.length?errori.length+" errori su "+n:"OK "+n);process.exit(errori.length?1:0);})();
