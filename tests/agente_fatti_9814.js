// v9.814 I FATTI LARGHI (web/agente/7d3f_fatti_larghi.js): la domanda scritta con parole qualunque trova il fatto che le risponde. Uso: node tests/agente_fatti_9814.js
//   Si prova solo la ricerca: che ogni riga sia leggibile, che le domande vere trovino la loro, che una domanda di prezzo non ne trovi nessuna.
const fs=require("fs"),vm=require("vm"),path=require("path"),D=path.join(__dirname,"..","web","agente");let n=0;const errori=[],ok=(x,m)=>{n++;if(!x)errori.push(m);};
// basta il lettore delle parole e il manuale: qui non servono ne' i dati ne' la pagina
const norma=s=>String(s||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[’‘`´]/g,"'");
const fin={EB_AGENTE:{sa:{lingua:()=>fin.L,tx:(a,b)=>fin.L=="en"?b:a},norma,MANUALE:[["prova",[/x/],null,["Una voce qualunque del manuale sul mutuo."],["Any voice."],[],1]],fatti:()=>["FATTO ESATTO"]},L:"it",console};fin.globalThis=fin;fin.window=fin;
const sorgente=fs.readFileSync(path.join(D,"7d3f_fatti_larghi.js"),"utf8");vm.runInNewContext(sorgente,fin);const A=fin.EB_AGENTE,cerca=(q,k=3)=>A.fattiLarghi.cerca(q,k).map(x=>x[3]).join(" | ");
ok(A.fattiLarghi.quanti()[0]>=119,"fatti: "+A.fattiLarghi.quanti());
for(const [q,re] of [["quanto pesa il grano nel prezzo del pane al supermercato?",/chilo di pane/],["ho un prestito, c'è una penale se lo estinguo prima?",/Prestito personale chiuso/],["i salari hanno recuperato il potere d'acquisto del 2019?",/Salari in Italia/],["fisso o variabile: cosa dice la storia dell'Euribor?",/Euribor a 3 mesi|tasso fisso contiene/],
 ["ho ereditato dei titoli da mia zia, che imposta pago?",/Eredità in Italia/],["why are treasury yields rising?",/misura il PREZZO/],["a che età vado in pensione nel 2027?",/Pensione di vecchiaia/],["quanto si paga di tobin tax sulle azioni italiane?",/Tobin tax/],["quali settori reggono meglio in un crollo?",/Dal dopoguerra/],["my stop was hunted by the broker, 3 pips",/Uno stop preso/],["la cina rallenta: quali mercati guardare?",/rallentamento cinese/]])ok(re.test(cerca(q)),q+" -> "+cerca(q).slice(0,160));
for(const q of ["come va l'oro oggi?","prezzo di Apple","ciao"])ok(!cerca(q),"nessun fatto per: "+q+" -> "+cerca(q).slice(0,90));
// i fatti scelti dalle parole esatte restano i primi, e non si supera mai il numero chiesto
{const R=A.fatti("quanto pesa il grano nel prezzo del pane al supermercato?",4);ok(R[0]=="FATTO ESATTO"&&R.length>=2&&R.length<=4,"prima gli esatti: "+R.length);}
// regole di scrittura: niente parole vietate, niente prezzi di oggi, lunghezza contenuta
for(const m of sorgente.matchAll(/^ \["([^"]+)","((?:[^"\\]|\\.)+)"\]/gm)){ok(m[2].length<=720,"troppo lungo: "+m[1].slice(0,40)+" "+m[2].length);ok(!/\bcaduta\b|comprano forte|vendono forte|surriscald|non è un consiglio/i.test(m[2]),"parola vietata: "+m[1].slice(0,40));}
errori.forEach(e=>console.log("ERRORE "+e));console.log(errori.length?errori.length+" errori su "+n:"OK "+n);process.exit(errori.length?1:0);
