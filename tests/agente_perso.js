// v9.746 L'UTENTE PERSO (foto di Ya, 31/12/2026: "e' cosi' limitato?"): chi non sa che cosa chiedere trova sempre una strada, mai "Non sono sicuro di aver capito" o "Qui rispondo solo sui mercati".
//   E ogni esempio scritto in "Cosa sai fare?" deve avere una risposta vera. Uso: node tests/agente_perso.js [-v]
const fs=require("fs"),path=require("path"),R=path.join(__dirname,".."),V=process.argv.includes("-v"),errori=[];let n=0;const ok=(c,t)=>{n++;if(!c)errori.push(t);};
const F=JSON.parse(fs.readFileSync(path.join(__dirname,"dati_agente.json"),"utf8")),NATO=Date.parse("2026-12-30T10:00:00Z"),Vera=Date;global.Date=class extends Vera{constructor(...a){a.length?super(...a):super(NATO);}static now(){return NATO;}};
global.window=global;global.D=F.D;global.EB_PREMIUM=true;global.EB_LANG="it";global.location={hash:""};const RIP={};global.localStorage={getItem:k=>k in RIP?RIP[k]:null,setItem:(k,v)=>{RIP[k]=String(v);},removeItem:k=>{delete RIP[k];}};
global.fetch=async u=>{const j=/agente_quadro/.test(u)?F.quadro:/indice\.json/.test(u)?F.indice:/miliardari/.test(u)?F.miliardari:null;return {ok:!!j,status:j?200:404,json:async()=>j};};
global.ebElencoAz=async()=>F.indice;console.info=()=>{};const log=console.log;console.log=()=>{};console.warn=()=>{};
global.EB_LAB=require(path.join(R,"web/js/13e_laboratorio.js"));global.EB_IND=require(path.join(R,"web/js/13d_indicatori.js"));global.EB_BIB_NO=require(path.join(R,"web/js/13f_biblioteca.js")).no;
for(const f of fs.readFileSync(path.join(R,"cot_radar/agente.py"),"utf8").match(/CODICE = \(([^)]*)\)/)[1].match(/\w+(?=\.js)/g).filter(x=>!/^[56]_/.test(x)))require(path.join(R,"web","agente",f+".js"));
const A=global.EB_AGENTE,J=f=>JSON.parse(fs.readFileSync(path.join(R,"web","agente",f),"utf8"));A.conoscenza(J("sapere.json"));A.carica(J("rete.json"));
(async()=>{const EA=global.ebAgente,nudo=x=>String(x).replace(/<[^>]+>/g,"").replace(/&amp;/g,"&").trim(),MALE=/Non sono sicuro di aver capito|Qui rispondo solo|non posso esserti utile|Posso fare sei cose|I am not sure I understood|Here I only answer|undefined|NaN/;
 const PERSO=[["sono perso",/Portafogli/],["Mi sono persa",/Portafogli/],["boh",/Portafogli/],["come si usa?",/Portafogli/],["non ho mai investito",/Portafogli/],["cosa guardo per prima cosa",/Portafogli/],["qual è la scheda più importante?",/Portafogli/],["non so da dove cominciare",/Portafogli/],
  ["dove trovo i grafici",/candele/],["non trovo il grafico",/candele/],["dove vedo le notizie",/scheda Notizie/],["quale mercato mi conviene guardare oggi",/spunt/],["spiegami la dashboard",/Dashboard/],["cos'è la dashboard",/Dashboard/],["apri la dashboard",/Dashboard/],
  ["non mi funziona niente",/Assistenza/],["e adesso?",/oggi/],["fammi vedere un esempio",/oro|misura|quadro/i],["sai fare un pdf",/download/],["puoi disegnare un grafico",/grafico compare qui/],["puoi farmi un piano personale",/Piano personale/],["piano personale",/browser/],
  ["i'm lost",/Portfolios/],["can you draw a chart",/chart appears here/],["what is the personal plan",/browser/],["open the dashboard",/Dashboard/],["nothing works",/Support/]];
 for(const [q,re] of PERSO){EA.azzera&&EA.azzera();const r=await EA.chiedi(q),t=(r.p||[]).concat((r.v||[]).filter(v=>v.k=="lista").flatMap(v=>v.r)).map(nudo).join(" ");if(V)log("\n"+q+"\n  "+t.slice(0,240));ok(re.test(t),q+": "+t.slice(0,240));ok(!MALE.test(t)&&!r.incerto,q+": non capita: "+t.slice(0,160));}
 // ogni esempio di "Cosa sai fare?" riceve una risposta
 for(const [q,l] of [["Cosa sai fare?","it"],["What can you do?","en"]]){EA.azzera&&EA.azzera();const r=await EA.chiedi(q),L=((r.v||[])[0]||{}).r||[];ok(L.length==10,q+": "+L.length+" temi");
  for(const x of L){const d=(/[«“](.+)[»”]/.exec(nudo(x).replace(/&#39;/g,"'"))||[])[1];ok(!!d,"esempio mancante: "+x);if(!d)continue;EA.azzera&&EA.azzera();const w=await EA.chiedi(d),t=(w.p||[]).map(nudo).join(" ");if(V)log("\n["+l+"] "+d+"\n  "+t.slice(0,200));ok(!MALE.test(t)&&!w.incerto&&t.length>20,"esempio senza risposta: "+d+" -> "+t.slice(0,160));}}
 // dopo un messaggio delicato "sono perso" non e' una domanda sul terminale, e dentro una domanda vera la guida non scatta
 EA.azzera&&EA.azzera();await EA.chiedi("ho perso tutto e non dormo più");ok(!A.guida("sono perso"),"guida dopo un messaggio delicato");
 EA.azzera&&EA.azzera();for(const q of ["sono perso e ho perso tutto","come si usa la leva?","quanto ho perso sull'oro","dove trovo i grafici del dax","piano di accumulo"])ok(!A.guida(q),"guida fuori posto: "+q);
 console.log=log;if(errori.length){errori.slice(0,40).forEach(e=>log("ERRORE",e));log(errori.length+" errori su "+n);process.exit(1);}log("OK "+n+" su "+n);process.exit(0);
})();
