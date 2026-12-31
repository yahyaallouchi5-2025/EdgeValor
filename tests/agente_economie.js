// v9.747 le economie che riceve l'analista: quelle del mercato chiesto. Uso: node tests/agente_economie.js
const fs=require("fs"),path=require("path"),R=path.join(__dirname,".."),V=process.argv.includes("-v"),errori=[];let n=0;const ok=(c,t)=>{n++;if(!c)errori.push(t);};
const F=JSON.parse(fs.readFileSync(path.join(__dirname,"dati_agente.json"),"utf8")),NATO=Date.parse("2026-12-30T10:00:00Z"),Vera=Date;global.Date=class extends Vera{constructor(...a){a.length?super(...a):super(NATO);}static now(){return NATO;}};
global.window=global;global.D=F.D;global.EB_PREMIUM=true;global.EB_LANG="it";global.location={hash:""};const RIP={};global.localStorage={getItem:k=>k in RIP?RIP[k]:null,setItem:(k,v)=>{RIP[k]=String(v);},removeItem:k=>{delete RIP[k];}};
global.fetch=async u=>{const j=/agente_quadro/.test(u)?F.quadro:/indice\.json/.test(u)?F.indice:/miliardari/.test(u)?F.miliardari:null;return {ok:!!j,status:j?200:404,json:async()=>j};};
global.ebElencoAz=async()=>F.indice;console.info=()=>{};const log=console.log;console.log=()=>{};console.warn=()=>{};
global.EB_LAB=require(path.join(R,"web/js/13e_laboratorio.js"));global.EB_IND=require(path.join(R,"web/js/13d_indicatori.js"));global.EB_BIB_NO=require(path.join(R,"web/js/13f_biblioteca.js")).no;
for(const f of fs.readFileSync(path.join(R,"cot_radar/agente.py"),"utf8").match(/CODICE = \(([^)]*)\)/)[1].match(/\w+(?=\.js)/g).filter(x=>!/^[56]_/.test(x)))require(path.join(R,"web","agente",f+".js"));
const A=global.EB_AGENTE,J=f=>JSON.parse(fs.readFileSync(path.join(R,"web","agente",f),"utf8"));A.conoscenza(J("sapere.json"));A.carica(J("rete.json"));
(async()=>{const c=(o,at)=>{const r=A.ds.economie(o,null).id.join(",");ok(r==at,JSON.stringify(o)+": "+r+" invece di "+at);};
 c([{t:"f",k:"GBPJPY"}],"gbr,jpn");c([{t:"f",k:"EURUSD"}],"eur,usa");c([{t:"f",k:"AUDCAD"}],"aus,can");c([{t:"f",k:"USDCHF"}],"usa");c([{t:"m",k:"GBP"}],"gbr,usa");c([{t:"m",k:"GOLD"}],"usa,eur");c([],"usa,eur");c([{t:"m",k:"NIKKEI"}],"jpn,usa");c([{t:"m",k:"SP500"}],"usa,eur");
 // il testo vero che parte: niente Eurozona e niente BCE su sterlina e yen
 let T="";try{T=(await A.ds.dossier([{t:"f",k:"GBPJPY"}],"analizza gbp/jpy")).testo;}catch(e){errori.push("dossier: "+e.message);}
 ok(/Regno Unito: fase/.test(T)&&/Giappone: fase/.test(T),"mancano Regno Unito e Giappone: "+T.slice(0,500));ok(!/Eurozona: fase|BCE \d|Fed \d/.test(T),"c'e' l'Eurozona: "+T.slice(0,500));ok(/GBP\/JPY, tassi a 3 mesi: GBP 3,20%, JPY 0,10%, differenza 3,10 punti a favore di GBP/.test(T),"tassi a 3 mesi: "+T.slice(0,600));
 let U="";try{U=(await A.ds.dossier([{t:"m",k:"GOLD"}],"analizza l'oro")).testo;}catch(e){errori.push("dossier oro: "+e.message);}ok(/USA: fase/.test(U)&&/Eurozona: fase/.test(U),"oro: "+U.slice(0,300));
 console.log=log;if(V)log(T.slice(0,1500));if(errori.length){errori.forEach(e=>log("ERRORE",e));process.exit(1);}log("OK "+n+" su "+n);process.exit(0);
})();
