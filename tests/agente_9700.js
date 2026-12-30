// v9.700 AGENTE EDGEVALOR in Node: tutte le risposte possibili con dati veri ridotti (tests/dati_agente.json), senza browser.
// Controlla che nessun testo contenga buchi (undefined, NaN, null, graffe), articoli doppi o parole vietate da Ya, in IT e in EN,
// per il Premium e per il Basic; che le idee abbiano sempre conferma e smentita; che il voto non parta da solo.
const fs=require("fs"),path=require("path"),R=path.join(__dirname,".."),F=JSON.parse(fs.readFileSync(path.join(__dirname,"dati_agente.json"),"utf8"));
const NATO=Date.parse("2026-12-30T10:00:00Z"),Vera=Date;global.Date=class extends Vera{constructor(...a){a.length?super(...a):super(NATO);}static now(){return NATO;}};
global.window=global;global.D=F.D;global.EB_PREMIUM=true;global.EB_LANG="it";global.location={hash:""};
global.fetch=async u=>{const j=/agente_quadro/.test(u)?F.quadro:/indice\.json/.test(u)?F.indice:null;return {ok:!!j,status:j?200:404,json:async()=>j};};
global.ebElencoAz=async()=>F.indice;console.info=()=>{};const avvisi=[];const w0=console.warn;console.warn=(...a)=>avvisi.push(a.map(String).join(" ").slice(0,200));
for(const f of ["1_capire","2_sapere","3_ragiona","3b_legami","3c_idee","4_dialogo"])require(path.join(R,"web","agente",f+".js"));
const A=global.EB_AGENTE;A.conoscenza(JSON.parse(fs.readFileSync(path.join(R,"web","agente","sapere.json"),"utf8")));A.carica(JSON.parse(fs.readFileSync(path.join(R,"web","agente","rete.json"),"utf8")));
const EA=global.ebAgente,S=EA.sa,K=JSON.parse(fs.readFileSync(path.join(R,"web","agente","sapere.json"),"utf8")),errori=[];let n=0;
const BUCHI=/undefined|\bNaN\b|\bnull\b|\[object|\$\{|Infinity|\{|\}|(^|\s)(il l'|la l'|del il|dell' |l' |di il |a il |in il |su il |sull' )|  /,VIETATE=/\bcaduta\b|surriscaldament|comprano forte|vendono forte|non è un consiglio finanziario\b(?!.)/i;
const testi=r=>[...(r.p||[]),...(r.s||[]),r.invito||"",r.nota||"",r.avviso||"",...(r.b||[]).map(b=>b.n),...(r.idea?[r.idea.t,...r.idea.s]:[]),...(r.v||[]).flatMap(v=>v.k=="idee"?v.r.flatMap(x=>[x.t,x.n,x.q]):v.k=="bivio"?[v.a.t,v.b.t,...v.a.r.map(x=>x.t+" "+(x.n||"")),...v.b.r.map(x=>x.t+" "+(x.n||""))]:v.k=="tab"||v.k=="barre"||v.k=="quadro"?v.r.flat().filter(x=>typeof x=="string"):[])];
async function prova(q,dove){n++;let r;try{r=await EA.chiedi(q);}catch(e){errori.push(dove+" | "+q+" | ERRORE "+e.message);return null;}
 if(!r||!r.p||!r.p.length){errori.push(dove+" | "+q+" | risposta vuota");return r;}
 for(const t of testi(r)){const s=String(t).replace(/<[^>]+>/g,"");if(BUCHI.test(s))errori.push(dove+" | "+q+" | BUCO: "+s.slice(0,160));if(VIETATE.test(s))errori.push(dove+" | "+q+" | PAROLA: "+s.slice(0,160));}
 if(r.s.length>3)errori.push(dove+" | "+q+" | troppe proposte");if(new Set(r.s).size!=r.s.length)errori.push(dove+" | "+q+" | proposte doppie");
 for(const v of r.v||[])if(v.k=="bivio"&&(!v.a.r.length||!v.b.r.length))errori.push(dove+" | "+q+" | bivio senza conferma o smentita");return r;}
(async()=>{
 for(const premium of [true,false])for(const l of ["it","en"]){global.EB_PREMIUM=premium;global.EB_LANG=l;EA.azzera();A.id.metti(premium?F.quadro:Object.assign({},F.quadro,{m:Object.fromEntries(["EURUSD.FOREX","GSPC.INDX","NDX.INDX","BTC-USD.CC","ETH-USD.CC"].map(k=>[k,F.quadro.m[k]])),c:[]}));const dove=(premium?"Premium ":"Basic ")+l;
  for(const c of K.concetti){const q=l=="it"?c.qi:c.qe;if(q)await prova(q,dove);}
  const Q=l=="it"?["parlami dell'oro","analizza l'S&P 500","come sta l'euro dollaro?","Bitcoin","Italia","Apple","dammi un'idea","mappa dei mercati","quali altri spunti vedi oggi?","idee sul forex","confronta Italia e Francia","compro oro?","cosa succede all'oro se la Fed alza i tassi?","ciao","grazie","sei inutile","10000 euro rischio 1% stop 2%","leva 20 sull'oro","asdf qwer","e l'argento?"]:["tell me about gold","analyse the S&P 500","how is euro dollar doing?","Bitcoin","Italy","Apple","give me an idea","market map","what other ideas do you see today?","ideas on forex","compare Italy and France","should I buy gold?","what happens to gold if the Fed raises rates?","hello","thanks","you are useless","10000 euro 1% risk 2% stop","leverage 20 on gold","asdf qwer","and silver?"];
  for(const q of Q)await prova(q,dove);
  S.lingua(l);for(const i of A.id.tutte()){const r=await prova(i.dom,dove+" idea");if(r&&!r.avviso)errori.push(dove+" | "+i.dom+" | idea senza avvertenza");if(r&&!(r.v||[]).some(v=>["bivio","barre"].includes(v.k)))errori.push(dove+" | "+i.dom+" | idea senza bivio");}
  // consigli e previsioni: sempre con l'avvertenza
  for(const q of l=="it"?["compro bitcoin adesso?","dove investo 5000 euro?","l'oro salirà?"]:["should I buy bitcoin now?","where should I invest 5000 euro?","will gold go up?"]){const r=await prova(q,dove);if(r&&!r.avviso)errori.push(dove+" | "+q+" | consiglio senza avvertenza");if(r&&/\b(compra|vendi)\b(?!t)/i.test(r.p.join(" ").replace(/<[^>]+>/g,""))&&l=="it"&&/^(compra|vendi)/i.test(r.p[0]))errori.push(dove+" | "+q+" | ordine diretto");}
 }
 const rotti=avvisi.filter(a=>/TypeError|ReferenceError|is not a function/.test(a));if(rotti.length)errori.push("avvisi in console: "+[...new Set(rotti)].slice(0,6).join(" || "));
 console.log(n+" domande, "+errori.length+" problemi");errori.slice(0,60).forEach(e=>console.log(" - "+e));process.exit(errori.length?1:0);
})();
