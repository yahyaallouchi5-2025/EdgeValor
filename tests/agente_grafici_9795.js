// v9.795 AGENTE EDGEVALOR: LA RETE CHE SCEGLIE IL GRAFICO (web/agente/7d5_scelta.js + 7d5b_pesi.js). Uso: node tests/agente_grafici_9795.js
//  Domande MAI viste dalla rete (non stanno tra le 5.354 su cui ha studiato). Si prova: che i pesi si leggano, che il grafico sia quello giusto quando decide, che non decida quando non e' sicura
const fs=require("fs"),path=require("path"),zlib=require("zlib"),R=path.join(__dirname,".."),F=JSON.parse(fs.readFileSync(path.join(__dirname,"dati_agente.json"),"utf8")),errori=[];let n=0;
const ok=(c,t)=>{n++;if(!c)errori.push(t);};
const NATO=Date.parse("2026-12-30T10:00:00Z"),Vera=Date;global.Date=class extends Vera{constructor(...a){a.length?super(...a):super(NATO);}static now(){return NATO;}};
global.window=global;global.D=F.D;global.EB_PREMIUM=true;global.EB_LANG="it";global.location={hash:""};const RIP={};global.localStorage={getItem:k=>k in RIP?RIP[k]:null,setItem:(k,v)=>{RIP[k]=String(v);},removeItem:k=>{delete RIP[k];}};
const chiusure=t=>{let h=7;for(const c of t)h=h*31+c.charCodeAt(0)|0;const d=[];let p=50+Math.abs(h%200);for(let x=Vera.parse("2025-09-01T12:00:00Z"),i=0;x<NATO;x+=864e5){const g=new Vera(x);if(g.getUTCDay()%6==0)continue;i++;p*=1+Math.sin(i*(1+Math.abs(h%7))/9+h%5)*.011;d.push([g.toISOString().slice(0,10),+p.toFixed(2)]);}return {t,d};};
global.fetch=async u=>{const j=/agente_quadro/.test(u)?F.quadro:/indice\.json/.test(u)?F.indice:/miliardari/.test(u)?F.miliardari:/titoli\//.test(u)?chiusure(decodeURIComponent(u.split("/").pop().replace(".json",""))):null;return {ok:!!j,status:j?200:404,json:async()=>j};};
global.ebElencoAz=async()=>F.indice;console.info=()=>{};const log=console.log;console.log=()=>{};const avvisi=[];console.warn=(...a)=>avvisi.push(a.map(x=>x&&x.stack||String(x)).join(" ").slice(0,300));
global.EB_LAB=require(path.join(R,"web/js/13e_laboratorio.js"));global.EB_IND=require(path.join(R,"web/js/13d_indicatori.js"));global.EB_BIB_NO=require(path.join(R,"web/js/13f_biblioteca.js")).no;
for(const f of fs.readFileSync(path.join(R,"cot_radar/agente.py"),"utf8").match(/CODICE = \(([^)]*)\)/)[1].match(/\w+(?=\.js)/g).filter(x=>!/^[56]_/.test(x)))require(path.join(R,"web","agente",f+".js"));
const A=global.EB_AGENTE,J=f=>JSON.parse(fs.readFileSync(path.join(R,"web","agente",f),"utf8"));A.conoscenza(J("sapere.json"));A.carica(J("rete.json"));
const EA=global.ebAgente,S=EA.sa,nudo=r=>[].concat(r&&r.p||[],r&&r.nota||"").join(" ").replace(/<[^>]+>/g,"").replace(/&amp;/g,"&"),lin=l=>{global.EB_LANG=l;S.lingua(l);},V=process.argv.includes("-v");

// registro dal vivo inventato: portafoglio -10% e poi -1,7%, indice +2,1%
D.port=D.port||{};D.port.reale_g={dal:"2026-11-02",agg:"2026-12-30",date:["2026-11-02","2026-11-16","2026-12-01","2026-12-30"],profili:{conservativo:{r:[0,-1,-.5,.2]},moderato:{r:[0,-2,-1,.1]},aggressivo:{r:[0,-8.6,-4,-1.7]}},sp:{r:[0,-8.3,-2,2.1]}};

(async()=>{A.id.metti(F.quadro);await S.aggiorna();const P=A.PESI_SCELTA;
 ok(P&&P.g.length>=12&&P.g.every(g=>P.soglie[g]>=.7),"soglie: mai sotto 0,70");ok(A.scelta&&A.scelta.stato().pronta,"pesi letti");ok(A.scelta.tutti===false||A.scelta.tutti===true,"interruttore");
 const pro=(q,t,l="it")=>{lin(l);const M=[];for(const o of A.oggetti(q).O.concat(A.oggetti(t).O,[{t:"m",k:"SP500"}]))if(["m","c","i","f","t"].includes(o.t)&&!M.some(x=>x.k==o.k))M.push(o);return A.scelta.scegli(q,{p:[t]},M);};
 // dove decide, il tipo e' quello giusto
 const C=[["it","quanto bollo pago sul conto corrente?","Sul conto corrente il bollo è di 34,20 € l'anno.","nessuno"],["it","come faccio a capire se un canale di segnali è truffa o no?","Chiedi la cronologia verificata.","nessuno"],["it","Mio cognato dice che il grano a settembre scende sempre, voglio vedere i numeri","A settembre il grano è salito 8 volte su 15, in media −0,9%.","calore"],
  ["it","rame e petrolio si muovono sempre insieme?","La correlazione tra rame e petrolio è −0,03 su 2 anni e −0,19 su 6 mesi.","legame"],["en","coffee vs sugar over the last 6 months, which one did better?","Coffee +12%, sugar −4% over 6 months.","base100"],["it","qual è stato il drawdown più lungo dell'argento?","Dal 1980 al 2011: il drawdown massimo è stato del 92%.","drawdown"],
  ["it","gli speculatori sono ancora short sullo yen?","I grandi speculatori sono in vendita: −83.079 contratti netti.","fondi"]];
 let giuste=0,decise=0;for(const [l,q,t,g] of C){const d=pro(q,t,l);if(!d)continue;decise++;if(d.g==g)giuste++;else errori.push("grafico sbagliato: "+q+" -> "+d.g+" ("+d.p+")");n++;}
 ok(decise>=3,"decide troppo poco: "+decise+" su "+C.length);
 // le barre prendono le cifre dal testo: le sceglie sempre il modello esterno, mai la rete
 for(let i=0;i<40;i++){const d=pro("confronta i rendimenti "+i+" degli ultimi anni","Nel 2024 +12%, nel 2025 +"+i+"%.");ok(!d||d.g!="barre","la rete non decide le barre");}
 // un grafico con due mercati ne ha davvero due
 const d2=pro("oro contro bitcoin negli ultimi 5 anni","L'oro +60%, Bitcoin +210%.");ok(!d2||d2.g!="base100"||d2.o.length>=2,"base 100 con due mercati");
 if(errori.length)errori.forEach(e=>log("ERRORE "+e));log(errori.length?errori.length+" errori su "+n:"OK "+n+", decise "+decise+" su "+C.length);process.exit(errori.length?1:0);})();
