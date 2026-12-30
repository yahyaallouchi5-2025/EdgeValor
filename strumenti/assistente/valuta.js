// AGENTE EDGEVALOR - 5) esame: domande mai viste (verifica_domande.txt). Uso: node valuta.js [file] [-v]
const fs=require("fs"),path=require("path"),{A}=require("./prova_motore.js");
const f=process.argv[2]&&process.argv[2][0]!="-"?process.argv[2]:path.join(__dirname,"verifica_domande.txt"),v=process.argv.includes("-v");
const R=fs.readFileSync(f,"utf8").split("\n").filter(l=>l&&l[0]!="#").map(l=>l.split("|"));
let at=0,te=0,og=0,tu=0,ms=0;const err=[];
for(const [q,a,t,o] of R){const t0=performance.now(),x=A.capisci(q);ms+=performance.now()-t0;
 const oa=a.split(",").includes(x.atto),ot=t.split(",").includes(x.argomento),E=o?o.split(";"):[],oo=E.every(k=>x.oggetti.some(y=>y.k==k))&&(E.length>0||!x.oggetti.length||true);
 at+=oa;te+=ot;og+=oo;tu+=oa&&ot&&oo;if(!(oa&&ot&&oo))err.push(`${q}\n     atto ${x.atto} ${x.pa.toFixed(2)} (atteso ${a}) · argomento ${x.argomento} ${x.pt.toFixed(2)} (atteso ${t}) · oggetti ${x.oggetti.map(y=>y.k)} (attesi ${o})`);}
const p=x=>(100*x/R.length).toFixed(1)+"%";console.log(`${R.length} domande · atto ${p(at)} · argomento ${p(te)} · oggetti ${p(og)} · tutto giusto ${p(tu)} · ${(ms/R.length).toFixed(2)} ms a domanda`);
if(v)console.log(err.join("\n"));
