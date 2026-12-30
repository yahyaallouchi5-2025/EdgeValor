// AGENTE EDGEVALOR - 3) trasforma le frasi in "tracce" con lo STESSO codice della pagina (web/agente/1_capire.js).
// Uso: node tracce.js lavoro/frasi.tsv lavoro/frasi   ->  frasi.bin (caselle), frasi.idx (inizi), frasi.json (etichette),
//      frasi.tok (per ogni frase 20 coppie: posizione della parola nel dizionario dei significati, casella della parola)
const fs=require("fs"),path=require("path"),{A,K}=require("./prova_motore.js"),[,,ing,usc]=process.argv,G=20;
const par=JSON.parse(fs.readFileSync(path.join(__dirname,"lavoro","significati.json"),"utf8")).parole;A.dizionario(par);
const righe=fs.readFileSync(ing,"utf8").split("\n").filter(Boolean),F=[],I=new Uint32Array(righe.length+1),TK=new Uint16Array(righe.length*G*2).fill(65535);
const atti=[...new Set(righe.map(r=>r.split("\t")[1]))].sort(),arg=["-",...K.concetti.map(c=>c.id)],a=[],t=[],l=[],v=[];let n=0,co=0,tot=0;
righe.forEach((r,i)=>{const [q,at,te,lg,nv]=r.split("\t"),tok=A.oggetti(q).tok,x=A.tracce(tok),g=A.gettoni(tok);F.push(Uint16Array.from(x));n+=x.length;I[i+1]=n;a.push(atti.indexOf(at));t.push(arg.indexOf(te));l.push(+lg);v.push(+(nv||-1));
 g.forEach(([s,w],j)=>{TK[(i*G+j)*2]=s<0?65534:s;TK[(i*G+j)*2+1]=w;tot++;if(s>=0)co++;});});
const B=new Uint16Array(n);let p=0;for(const x of F){B.set(x,p);p+=x.length;}
fs.writeFileSync(usc+".bin",Buffer.from(B.buffer));fs.writeFileSync(usc+".idx",Buffer.from(I.buffer));fs.writeFileSync(usc+".tok",Buffer.from(TK.buffer));
fs.writeFileSync(usc+".json",JSON.stringify({atti,argomenti:arg,a,t,l,v}));console.log("frasi",righe.length,"tracce",n,"media",(n/righe.length).toFixed(1),"atti",atti.length,"argomenti",arg.length,"parole con significato",(100*co/tot).toFixed(1)+"%");
