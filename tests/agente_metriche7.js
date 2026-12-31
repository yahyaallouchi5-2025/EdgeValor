// v9.747 LE METRICHE DELLE MAGNIFICHE 7 (foto di Ya, 31/12/2026): chi chiede le metriche riceve i numeri, non la definizione; niente "Oggi nell'ultimo mese"; le proposte restano sul tema.
//   Uso: node tests/agente_metriche7.js
const fs=require("fs"),path=require("path"),R=path.join(__dirname,".."),V=process.argv.includes("-v"),errori=[];let n=0;const ok=(c,t)=>{n++;if(!c)errori.push(t);};
const F=JSON.parse(fs.readFileSync(path.join(__dirname,"dati_agente.json"),"utf8")),NATO=Date.parse("2026-12-30T10:00:00Z"),Vera=Date;global.Date=class extends Vera{constructor(...a){a.length?super(...a):super(NATO);}static now(){return NATO;}};
global.window=global;global.D=F.D;global.EB_PREMIUM=true;global.EB_LANG="it";global.location={hash:""};const RIP={};global.localStorage={getItem:k=>k in RIP?RIP[k]:null,setItem:(k,v)=>{RIP[k]=String(v);},removeItem:k=>{delete RIP[k];}};
global.fetch=async u=>{const j=/agente_quadro/.test(u)?F.quadro:/indice\.json/.test(u)?F.indice:/miliardari/.test(u)?F.miliardari:null;return {ok:!!j,status:j?200:404,json:async()=>j};};
global.ebElencoAz=async()=>F.indice;console.info=()=>{};const log=console.log;console.log=()=>{};console.warn=()=>{};
global.EB_LAB=require(path.join(R,"web/js/13e_laboratorio.js"));global.EB_IND=require(path.join(R,"web/js/13d_indicatori.js"));global.EB_BIB_NO=require(path.join(R,"web/js/13f_biblioteca.js")).no;
for(const f of fs.readFileSync(path.join(R,"cot_radar/agente.py"),"utf8").match(/CODICE = \(([^)]*)\)/)[1].match(/\w+(?=\.js)/g).filter(x=>!/^[56]_/.test(x)))require(path.join(R,"web","agente",f+".js"));
const A=global.EB_AGENTE,J=f=>JSON.parse(fs.readFileSync(path.join(R,"web","agente",f),"utf8"));A.conoscenza(J("sapere.json"));A.carica(J("rete.json"));
(async()=>{const EA=global.ebAgente,nudo=x=>String(x).replace(/<[^>]+>/g,"").replace(/&amp;/g,"&").trim(),f0=global.fetch,j7=JSON.parse(fs.readFileSync(path.join(__dirname,"dati_mag7.json"),"utf8"));
 global.fetch=async u=>/mag7/.test(u)?{ok:true,status:200,json:async()=>j7}:f0(u);const chiedi=async q=>{EA.azzera&&EA.azzera();return EA.chiedi(q);},testo=r=>(r.p||[]).map(nudo).join(" ");
 for(const q of ["Mi spieghi le metriche delle 7 magnifiche ?","explain the metrics of the magnificent 7"]){const r=await chiedi(q),v=r.v||[],t=v.find(x=>x.k=="tab"),l=v.find(x=>x.k=="lista");ok(/62[.,]5%/.test(testo(r))&&/476/.test(testo(r)),q+": "+testo(r));ok(t&&t.r.length==7&&t.h.length==6,q+": tabella "+JSON.stringify(t));ok(l&&l.r.length==5,q+": cosa misura ogni voce");ok(!(r.s||[]).some(x=>/borse\?|markets doing/.test(x)),q+": proposte "+r.s);}
 {const r=await chiedi("P/E delle Magnifiche 7"),t=(r.v||[]).find(x=>x.k=="tab");ok(t&&t.h.length==2&&t.r[0][0]=="Tesla","P/E: "+JSON.stringify(t));}
 {const r=await chiedi("Cosa sono le Magnifiche 7?");ok(/un terzo/.test(testo(r)),"definizione: "+testo(r));ok(!/Oggi nell'ultimo/.test(testo(r)),"doppio tempo: "+testo(r));}
 {const r=await chiedi("mi spieghi le metriche della volatilità?");ok((r.v||[]).some(x=>x.k=="passi"&&x.r.length>2),"metriche di una scheda");}
 // piano Basic: nessun numero Premium
 global.EB_PREMIUM=false;{const r=await chiedi("Mi spieghi le metriche delle 7 magnifiche?");ok(!/62[.,]5/.test(JSON.stringify(r))&&/Premium/.test(testo(r)),"Basic: "+testo(r));}global.EB_PREMIUM=true;
 // nessuna voce, in tutta la conoscenza, propone "Come vanno le borse?" fuori tema
 for(const c of J("sapere.json").concetti)if(!["borse_orari","azionario","novita"].includes(c.id))ok(!c.r.slice(0,2).includes("azionario"),"proposta fuori tema: "+c.id);
 console.log=log;if(errori.length){errori.forEach(e=>log("ERRORE",e));log(errori.length+" errori su "+n);process.exit(1);}log("OK "+n+" su "+n);process.exit(0);
})();
