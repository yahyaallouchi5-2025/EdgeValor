// v9.704 AGENTE EDGEVALOR: LE RISPOSTE AVANZATE (web/agente/7_lettore.js). Uso: node tests/agente_lettore_9704.js [-v]
//  Il server e' finto, la scatola gira in un processo separato di Node (vm) che non conosce ne' la pagina ne' la rete.
//  1) i calcoli copiati nella scatola funzionano da soli e danno gli stessi numeri del banco;  2) un programma rotto o nella lingua sbagliata
//  non arriva mai a schermo;  3) crediti finiti, limite, rete assente: resta la risposta interna, senza errori;  4) i messaggi delicati non partono mai;
//  5) il Basic non riceve dati Premium;  6) cio' che il programma scrive viene ripulito (niente HTML, niente indirizzi).
const fs=require("fs"),path=require("path"),vm=require("vm"),R=path.join(__dirname,".."),F=JSON.parse(fs.readFileSync(path.join(__dirname,"dati_agente.json"),"utf8")),errori=[];let n=0;const ok=(c,t)=>{n++;if(!c)errori.push(t);};
const NATO=Date.parse("2026-12-30T10:00:00Z"),Vera=Date;global.Date=class extends Vera{constructor(...a){a.length?super(...a):super(NATO);}static now(){return NATO;}};
global.window=global;global.D=F.D;global.EB_PREMIUM=true;global.EB_LANG="it";global.location={hash:""};const RIP={};global.localStorage={getItem:k=>k in RIP?RIP[k]:null,setItem:(k,v)=>{RIP[k]=String(v);},removeItem:k=>{delete RIP[k];}};
global.fetch=async u=>{const j=/agente_quadro/.test(u)?F.quadro:/indice\.json/.test(u)?F.indice:/miliardari/.test(u)?F.miliardari:null;return {ok:!!j,status:j?200:404,json:async()=>j};};
global.ebElencoAz=async()=>F.indice;console.info=()=>{};const log=console.log;console.log=()=>{};console.warn=()=>{};
global.EB_LAB=require(path.join(R,"web/js/13e_laboratorio.js"));global.EB_IND=require(path.join(R,"web/js/13d_indicatori.js"));global.EB_BIB_NO=require(path.join(R,"web/js/13f_biblioteca.js")).no;
for(const f of fs.readFileSync(path.join(R,"cot_radar/agente.py"),"utf8").match(/CODICE = \(([^)]*)\)/)[1].match(/\w+(?=\.js)/g).filter(x=>!/^[56]_/.test(x)))require(path.join(R,"web","agente",f+".js"));
const A=global.EB_AGENTE,J=f=>JSON.parse(fs.readFileSync(path.join(R,"web","agente",f),"utf8"));A.conoscenza(J("sapere.json"));A.carica(J("rete.json"));const EA=global.ebAgente,S=EA.sa,lin=l=>{global.EB_LANG=l;S.lingua(l);},nudo=r=>(r&&r.p||[]).join(" ").replace(/<[^>]+>/g,"");
// --- la pagina finta: un riquadro che esegue la scatola in un contesto vuoto
const ASC=new Set();global.addEventListener=(t,f)=>t=="message"&&ASC.add(f);global.removeEventListener=(t,f)=>ASC.delete(f);let QUANTI=0;
function finta(){const f={style:{},setAttribute(k,v){f[k]=v;},remove(){f.via=1;}},su=d=>setImmediate(()=>[...ASC].forEach(h=>h({source:f.contentWindow,data:JSON.parse(JSON.stringify(d))})));let C=null;
 f.contentWindow={postMessage(d){if(d.programma){QUANTI++;C=vm.createContext({postMessage:su,Intl});vm.runInContext("("+d.dentro+")()",C);}if(C&&!d.stop)setImmediate(()=>C.onmessage({data:d}));}};f.parte=()=>su({pronta:1});return f;}
const documento={createElement:finta,body:{appendChild:f=>{ok(f.sandbox=="allow-scripts","riquadro non isolato: "+f.sandbox);ok(/default-src 'none'/.test(f.srcdoc),"riquadro senza regole di rete");f.parte();}}};
let PARTITE=[],SERVER=async()=>({no:"guasto"});const accendi=()=>{global.document=documento;global.ebAgenteAvanzate=async c=>{PARTITE.push(c);return c.gettone?{ok:true}:SERVER(c);};},spegni=()=>{delete global.document;delete global.ebAgenteAvanzate;};
const chiedi=async q=>{accendi();try{return await A.lt.migliora(q,Object.assign({},BASE),()=>{});}finally{spegni();}},BASE={p:["Risposta interna"],v:[],b:[],s:[],incerto:true},LUNGA="spiegami quante volte questa cosa strana capita di solito nei mercati quando piove";
(async()=>{await S.aggiorna();if(A.ta.carica)await A.ta.carica();lin("it");
 // 1. i calcoli da soli
 const vuoto=vm.createContext({}),aiuti="({num:x=>typeof x=='number'&&isFinite(x),IT:true,nu:(x,d)=>x.toFixed(d||0),pc:(x,d)=>x.toFixed(d||0)+'%',data:s=>s,costo:()=>.1})",G=vm.runInContext("const F={};("+A.calcoliPuri.toString()+")(F,"+aiuti+");F",vuoto),B=A.banco(global.D,"it");
 const c=Array.from({length:600},(_,i)=>100*Math.exp(Math.sin(i/23)*.2+i*.0004)),P={id:"X",data:c.map((_,i)=>new Vera(Vera.UTC(2024,0,1)+i*864e5).toISOString().slice(0,10)),chiusura:c,apertura:c,massimo:c.map(x=>x*1.01),minimo:c.map(x=>x*.99)};
 for(const [nome,f] of [["rsi",x=>x.rsi(c)],["media",x=>x.media(c,20)],["atr",x=>x.atr(P)],["drawdown",x=>x.drawdown(c,P.data)],["normale",x=>x.normale(P,20)],["versamenti",x=>x.versamenti(P,{importo:100})],["rata",x=>x.rata(150000,3.4,25)],["montante",x=>x.montante(200,5,20)],["mensili",x=>x.mensili(P)],["stop",x=>x.stop(P,"2025-01-10",c[300])],["percaso",x=>x.percaso(8,10)],["prova",x=>x.prova(P,{compra:i=>i%40==5,giorni:10,costo:.1}).annuo]])ok(JSON.stringify(f(G))==JSON.stringify(f(B)),"calcolo diverso nella scatola: "+nome);
 ok(Math.abs(G.rata(150000,3.4,25)-742.91)<.01,"rata sbagliata");
 // 2. dalla domanda alla risposta
 const prog=p=>async()=>({programma:p,gettone:"0".repeat(36),restano:3});let r;
 SERVER=prog('const m=ev.mercato("GOLD"),P=ev.rata(150000,3.4,25);return {p:["**"+m.nome+"** e rata di "+ev.soldi(P,"€",2)+".","Sceso del 1,5% e del 8% <img src=x onerror=alert(1)>."],tabella:{h:["a","b"],r:[["<b>x</b>",2]]},grafico:{tipo:"linea",titolo:"t",x:["1","2","3"],serie:[{nome:"n",valori:[1,2,3]}]},s:["E adesso?"]}');
 r=await chiedi(LUNGA);ok(r.lettore&&/742,91/.test(nudo(r)),"risposta avanzata non arrivata: "+nudo(r));ok(!/<img/.test(r.p.join(""))&&/&lt;img/.test(r.p.join("")),"HTML non ripulito");ok(/dell'1,5% e dell'8%/.test(r.p.join(" ").replace(/&#39;/g,"'")),"articolo sbagliato: "+r.p[1]);ok(r.v.length==2&&r.v[1].r[0][0].includes("&lt;b&gt;"),"tabella non ripulita");ok(PARTITE.some(x=>x.esito=="riuscito"),"esito non registrato");
 ok(Object.keys(PARTITE[0]).sort().join()=="c,d,l","campi in piu' verso il server: "+Object.keys(PARTITE[0]));
 for(const [nome,p] of [["errore","return ev.nonEsiste();"],["buco",'return {p:["Vale "+undefined]};'],["indirizzo",'return {p:["Vai su www.sito.it e guarda"]};'],["vuota","return {p:[]};"],["lingua",'return {p:["This is the answer and it is about what the market has done over the last ten years"]};'],["sintassi","return {{"]]){PARTITE=[];SERVER=prog(p);r=await chiedi(LUNGA);ok(!r.lettore&&nudo(r)=="Risposta interna","mostrata una risposta rotta ("+nome+"): "+nudo(r));ok(PARTITE.some(x=>x.esito=="rotto"),"rottura non registrata: "+nome);}
 // un solo paragrafo nell'altra lingua si toglie, il resto resta; "S&P" non diventa "S&amp;P" nelle domande proposte e nella nota
 SERVER=prog('return {p:["Il piano ha reso di più nel secondo caso.","The other plan was better for all of the years."],limiti:"L\'S&P 500 è senza dividendi",s:["Quanto ha reso l\'S&P 500?"]};');r=await chiedi(LUNGA);ok(r.p.length==1&&/secondo caso/.test(nudo(r)),"paragrafo in un'altra lingua: "+nudo(r));ok(/l'S&P 500\?/.test(r.s[0])&&/^L'S&P 500 è senza/.test(r.nota),"simboli scritti due volte: "+r.s[0]+" / "+r.nota);
 // la scatola non vede pagina, rete, memoria
 SERVER=prog('const v=["fetch","XMLHttpRequest","document","localStorage","process","require","EB_AGENTE","ebAccount","D"].filter(x=>{try{return (0,eval)("typeof "+x)!="undefined";}catch(e){return false;}});return {p:["Visibili: "+(v.join(", ")||"niente")]};');r=await chiedi(LUNGA);ok(/Visibili: niente/.test(nudo(r)),"dalla scatola si vede: "+nudo(r));
 // 3. guasti: resta la risposta interna
 for(const no of ["limite","spento","tetto","accesso","rete","guasto"]){A.lt.riparti();for(const k in RIP)if(/Avanzate/.test(k))delete RIP[k];SERVER=async()=>({no,limite:5,altri:40,premium:false});r=await chiedi(LUNGA);ok(!r.lettore&&/^Risposta interna/.test(nudo(r)),"guasto visibile: "+no);ok(no=="limite"?/5 risposte avanzate/.test(nudo(r))&&/40 al giorno/.test(nudo(r)):nudo(r)=="Risposta interna","avviso sbagliato: "+no+" "+nudo(r));
  if(no=="limite"){A.lt.riparti();r=await chiedi(LUNGA);ok(nudo(r)=="Risposta interna","avviso ripetuto nello stesso giorno");}
  PARTITE=[];r=await chiedi(LUNGA);ok(!PARTITE.length,"insiste subito dopo: "+no);}
 A.lt.riparti();SERVER=async()=>{throw new Error("rete");};r=await chiedi(LUNGA);ok(nudo(r)=="Risposta interna","errore di rete visibile");A.lt.riparti();
 A.lt.accese(false);PARTITE=[];await chiedi(LUNGA);ok(!PARTITE.length,"spente ma partono");A.lt.accese(true);
 // 4. messaggi delicati: non partono, e se li riconosce il modello risponde il Guardiano
 for(const g of [{guardia:"vita"},{umano:1},{nascondi:1},{fai:{}},{conferma:["x"]},{lab:{}}])ok(!A.lt.serve(LUNGA,Object.assign({p:["x"]},g)),"partirebbe: "+JSON.stringify(g));
 ok(A.lt.serve(LUNGA,{p:["Intendi?"],conferma:["x"],incerto:true}),"\"non sono sicuro di aver capito\" deve chiedere alla lettura avanzata");
 ok(!A.lt.serve("oro",{p:["x"],incerto:true}),"partirebbe una parola sola");ok(!A.lt.serve("quanto fa il pac",{p:["x"],calcolo:"pac"}),"partirebbe una domanda gia' risolta");
 for(const k of ["vita","controllo","difficolta","riservate","manipola","segreto","altri","regole","fuori"]){SERVER=prog('return {guardia:"'+k+'"};');EA.gd.azzera();r=await chiedi(LUNGA);ok(r&&!r.lettore&&nudo(r)!="Risposta interna"&&nudo(r).length>20,"guardia senza risposta: "+k);if(k=="vita")ok(/112|988|findahelpline/.test(nudo(r))&&r.umano,"vita senza aiuto");}EA.gd.azzera();
 // 5. Basic
 global.EB_PREMIUM=false;SERVER=prog('return {p:["Fondi "+ev.mercato("GOLD").fondi]};');let q0=QUANTI;r=await chiedi(LUNGA);ok(!r.lettore&&r.chiuso&&/Premium/.test(nudo(r)),"dato Premium al Basic: "+nudo(r));ok(QUANTI==q0,"programma eseguito lo stesso");
 SERVER=prog('const m=ev.mercati().filter(x=>x["fon"+"di"]!=null||x["segna"+"le"]);return {p:["Righe con dati Premium: "+m.length]};');r=await chiedi(LUNGA);ok(/Premium: 0/.test(nudo(r)),"tabelle Basic non ripulite: "+nudo(r));global.EB_PREMIUM=true;
 // 6. si spengono e si riaccendono parlando
 r=await EA.chiedi("usa solo risposte interne",{});ok(!A.lt.accese()&&/restano su questo dispositivo/.test(nudo(r)),"non si spengono: "+nudo(r));r=await EA.chiedi("Turn on advanced answers",{});ok(A.lt.accese()&&/advanced answers are on/.test(nudo(r)),"non si riaccendono: "+nudo(r));lin("it");
 ok(!A.lt.comando("quali sono le risposte interne del mercato ai tassi"),"comando scattato per sbaglio");
 // 7. voto
 PARTITE=[];accendi();A.lt.voto({gettone:"g"},-1);A.lt.voto({},1);await new Promise(s=>setTimeout(s,5));spegni();ok(PARTITE.length==1&&PARTITE[0].esito=="giu","voto non inviato");
 log((errori.length?"KO ":"OK ")+(n-errori.length)+" su "+n);errori.slice(0,30).forEach(e=>log(" - "+e));process.exit(errori.length?1:0);})().catch(e=>{log("ROTTO",e.stack);process.exit(1);});
