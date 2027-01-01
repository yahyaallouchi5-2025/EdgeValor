// v9.744 "SPIEGALO PIU' SEMPLICE" (foto di Ya, 31/12/2026: "e' un voto..." e un esempio che finiva con i due punti). Per ogni voce con la versione semplice:
//  1) almeno una frase completa, professionale: niente parole da bambini;  2) nessun paragrafo finisce con i due punti;  3) la forza mostra i titoli. Uso: node tests/agente_semplice.js [-v]
const fs=require("fs"),path=require("path"),R=path.join(__dirname,".."),V=process.argv.includes("-v"),errori=[];let n=0;const ok=(c,t)=>{n++;if(!c)errori.push(t);};
const F=JSON.parse(fs.readFileSync(path.join(__dirname,"dati_agente.json"),"utf8")),NATO=Date.parse("2026-12-30T10:00:00Z"),Vera=Date;global.Date=class extends Vera{constructor(...a){a.length?super(...a):super(NATO);}static now(){return NATO;}};
global.window=global;global.D=F.D;global.EB_PREMIUM=true;global.EB_LANG="it";global.location={hash:""};const RIP={};global.localStorage={getItem:k=>k in RIP?RIP[k]:null,setItem:(k,v)=>{RIP[k]=String(v);},removeItem:k=>{delete RIP[k];}};
global.fetch=async u=>{const j=/agente_quadro/.test(u)?F.quadro:/indice\.json/.test(u)?F.indice:/miliardari/.test(u)?F.miliardari:null;return {ok:!!j,status:j?200:404,json:async()=>j};};
global.ebElencoAz=async()=>F.indice;console.info=()=>{};const log=console.log;console.log=()=>{};console.warn=()=>{};
global.EB_LAB=require(path.join(R,"web/js/13e_laboratorio.js"));global.EB_IND=require(path.join(R,"web/js/13d_indicatori.js"));global.EB_BIB_NO=require(path.join(R,"web/js/13f_biblioteca.js")).no;
for(const f of fs.readFileSync(path.join(R,"cot_radar/agente.py"),"utf8").match(/CODICE = \(([^)]*)\)/)[1].match(/\w+(?=\.js)/g).filter(x=>!/^[56]_/.test(x)))require(path.join(R,"web","agente",f+".js"));
const A=global.EB_AGENTE,J=f=>JSON.parse(fs.readFileSync(path.join(R,"web","agente",f),"utf8"));A.conoscenza(J("sapere.json"));A.carica(J("rete.json"));const E=global.EB_FRASI;
(async()=>{const EA=global.ebAgente,S=EA.sa,K=J("sapere.json").concetti,piano=x=>String(x).replace(/<[^>]+>/g,"").replace(/&amp;/g,"&").trim(),tutto=[];
 const NO=/\b(?:voto|scommess\w*|soldi veri|la gente|nervos\w*|pezzett\w*|agitat\w*|voglia|hai di pi[uù]|va male|va bene|you gain more|bets?\b|nervous|small piece|goes badly)\b/i;
 for(const c of K.filter(c=>c.fi)){for(const [k,l] of [["fi","it"],["fe","en"]]){const t=c[k];ok(!NO.test(t),c.id+" "+l+": tono da bambini: "+t);ok(/[.]$/.test(t)&&t.length>=70&&t.length<=390,c.id+" "+l+": lunghezza "+t.length);}
  EA.azzera&&EA.azzera();await EA.chiedi(c.qi);const r=await EA.chiedi("Spiegalo più semplice"),P=(r.p||[]).map(piano);tutto.push([c.id,P]);
  ok(P.length>=1&&(P[0]==c.fi||c.id=="halving"/* v9.786: "quando e' il prossimo halving?" ha la sua misura (3z9l_allora.js) */),c.id+": prima frase «"+P[0]+"»");P.forEach(p=>ok(!/:$/.test(p),c.id+": frase troncata «"+p+"»"));ok(!P.some(p=>/undefined|null|NaN/.test(p)),c.id+": dato vuoto "+P.join(" | "));}
 const f=tutto.find(x=>x[0]=="forza")[1];ok(f.length>1&&/: [^:]+\d%?, [^:]+ e [^:]+\d%?\.$/.test(f[1]),"forza: i titoli nella frase: "+f[1]);
 // dopo una classifica o un conteggio: riprende quella risposta, mai l'elenco di cio' che l'agente sa fare
 for(const [q,id] of [["quali sono i titoli più forti?",null],["quale mercato si muove di più in una settimana?","vol"],["qual è il settore più forte dell'anno?","rendimento"],["su quali mercati i fondi sono più rialzisti?","cot"],["copiare warren buffett conviene?",null],["quanti mercati sono sopra la media a 200 giorni?","trend"]]){
  EA.azzera&&EA.azzera();const a=await EA.chiedi(q),r=await EA.chiedi("Spiegalo più semplice"),P=(r.p||[]).map(piano);tutto.push([q,P]);
  ok(!/Posso fare|sei cose/.test(P.join(" "))&&P.length>=2,"dopo «"+q+"»: "+P.join(" | ").slice(0,300));P.forEach(p=>ok(!/:$|undefined|NaN/.test(p),"dopo «"+q+"»: "+p));}
 // v9.745: la stessa cosa dentro una conversazione SOLA, senza azzerare: comanda l'ultima risposta, mai l'argomento o il mercato di due domande prima
 EA.azzera&&EA.azzera();for(const [q,re] of [["copiare warren buffett conviene?",/Warren Buffett/],["quali sono i titoli più forti?",/salite di più/],["come sta l'oro?",/sull'oro.*media a 200 giorni.*Oscillazione tipica/],["quanti mercati sono sopra la media a 200 giorni?",/^In breve \d+ mercati su/],["come sta l'oro?",/sull'oro/],["cos'è il cot?",/^Mostra da che parte stanno i grandi fondi/],["come sta apple?",/^Apple da inizio anno/],["quale mercato si muove di più in una settimana?",/^In breve Il più mosso/],["how is gold doing?",/200-day average.*Typical one-week swing/]]){
  await EA.chiedi(q);const r=await EA.chiedi(/^how/.test(q)?"Explain it more simply":"Spiegalo più semplice"),P=(r.p||[]).map(piano),t=P.join(" ");tutto.push(["(di seguito) "+q,P]);ok(re.test(t),"di seguito, dopo «"+q+"»: "+t.slice(0,300));ok(!NO.test(t)&&!/\bstrada\b|the road|undefined|NaN/.test(t),"di seguito, tono: "+t.slice(0,300));}
 console.log=log;if(V)tutto.forEach(([i,P])=>log("\n"+i+"\n  "+P.join("\n  ")));
 if(errori.length){errori.slice(0,40).forEach(e=>log("ERRORE",e));log(errori.length+" errori su "+n);process.exit(1);}log("OK "+n+" su "+n);process.exit(0);
})();
