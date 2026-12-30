// AGENTE EDGEVALOR - 1b) QUANTO CI SI PUO' FIDARE DI UN NOME. Si lancia dopo compila.py e aggiunge a lavoro/conoscenza.json, per ogni argomento, il campo
//   "w": una cifra per nome (prima gli italiani, poi gli inglesi), da 0 (nella frase vera indica quasi sempre altro) a 9 (e' quasi sempre quello).
// PERCHE' (misura del 30/12/2026): "prezzo" era un nome dell'abbonamento, ma su 116 domande vere con quella parola solo 2 parlavano dell'abbonamento;
//   "titoli" 1 su 83, "borsa" 2 su 51. Con tutti i nomi pesati uguali l'agente sbagliava argomento 4 volte in piu' ogni 100 domande mai viste (57,7%
//   contro 62,1% senza nomi) ed era sicuro anche quando sbagliava (79% di risposte giuste sopra 90 di sicurezza, contro 87%).
// COME: precisione = (volte giuste + 1,8) / (volte trovato + 3) sulle domande vere (domande_vive*.txt); cifra = (precisione - 0,5) / 0,5 in decimi.
// Uso: node pesa_nomi.js [file di domande da non usare per la misura]   DEBUG: stampa i nomi piu' ingannevoli
const fs=require("fs"),path=require("path"),A=require("../../web/agente/1_capire.js"),f=path.join(__dirname,"lavoro/conoscenza.json"),K=JSON.parse(fs.readFileSync(f,"utf8")),fuori=new Set();
if(process.argv[2])fs.readFileSync(process.argv[2],"utf8").split("\n").forEach(l=>fuori.add(A.parole(l.split("|")[0]).join(" ")));
const R=[];for(const n of fs.readdirSync(__dirname).filter(n=>/^domande_vive\d*\.txt$/.test(n)))for(const l of fs.readFileSync(path.join(__dirname,n),"utf8").split("\n")){if(!l||l[0]=="#")continue;const z=l.split("|");if(z.length>3)for(const q of (z[2]+";"+z[3]).split(";")){const p=A.parole(q).join(" ");if(p&&!fuori.has(p))R.push([" "+p+" ",z[0]]);}}
const N=[];K.concetti.forEach(c=>{c.w="";[...c.it,...c.en].forEach(n=>N.push({c,s:A.parole(n).join(" "),n:0,h:0}));});
for(const [P,t] of R)for(const x of N)if(x.s&&P.includes(" "+x.s+" ")){x.n++;if(x.c.id==t)x.h++;}
for(const x of N){const p=(x.h+1.8)/(x.n+3);x.c.w+=Math.max(0,Math.min(9,Math.round((p-.5)/.5*10)));}
fs.writeFileSync(f,JSON.stringify(K));
console.log(`domande vere ${R.length}, nomi ${N.length}, da ignorare ${N.filter(x=>(x.h+1.8)/(x.n+3)<.55).length}`);
console.log(N.filter(x=>x.n>=20&&x.h/x.n<.3).sort((a,b)=>(b.n-b.h)-(a.n-a.h)).slice(0,14).map(x=>`${x.s} (${x.c.id}) ${x.h}/${x.n}`).join(" · "));
