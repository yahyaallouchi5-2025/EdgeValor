// AGENTE EDGEVALOR - LA BUSSOLA (1): dalle frasi alle tracce, con lo stesso codice che gira nel browser (web/agente/1_capire.js).
// node intenti_tracce.js <elenco.json: [[intenzione, lingua, frase, gruppo], ...]> <uscita>
//   uscita.json  = etichette, frasi, indici delle parole con significato noto
//   uscita.tok   = parole in ordine: quante, poi (significato, casella) per ognuna, fino a 48
//   uscita.idx / uscita.bin = caselle delle tracce (parole, coppie, pezzi di parola) ridotte a 8.192
const fs=require("fs"),R=__dirname+"/../..";global.window=global;global.localStorage={getItem(){return null},setItem(){}};
(0,eval)(fs.readFileSync(R+"/web/agente/1_capire.js","utf8"));const A=EB_AGENTE;
A.carica(JSON.parse(fs.readFileSync(R+"/web/agente/rete.json","utf8")));const K=JSON.parse(fs.readFileSync(R+"/web/agente/sapere.json","utf8"));
A.preparaOggetti(K.entita);A.noti(K.noti,K.assenti);A.vocabolario(K.vocabolario);A.preparaNomi(K.concetti);
try{const az=JSON.parse(fs.readFileSync(process.env.INDICE||"/home/claude/ai/indice.json","utf8"));A.preparaTitoli(az.titoli,K.ambigue);}catch(e){console.log("senza titoli:",e.message);}
const L=JSON.parse(fs.readFileSync(process.argv[2],"utf8")),U=process.argv[3],idx=[0],bin=[],righe=[],tok=[];
for(const r of L){const z=A.bussolaTracce(r[2]);for(const f of z.f)bin.push(f);idx.push(bin.length);righe.push([r[0],r[1],r[2],r[3]||"",z.s]);const T=A.oggetti(r[2]).tok.slice(0,48),g=new Int32Array(97).fill(-1);g[0]=T.length;A.gettoni48(T).forEach(([a,b],i)=>{g[1+2*i]=a;g[2+2*i]=b;});tok.push(...g);}
fs.writeFileSync(U+".tok",Buffer.from(Int32Array.from(tok).buffer));
fs.writeFileSync(U+".idx",Buffer.from(Uint32Array.from(idx).buffer));fs.writeFileSync(U+".bin",Buffer.from(Uint16Array.from(bin).buffer));
fs.writeFileSync(U+".json",JSON.stringify({righe}));console.log("frasi",L.length,"tracce medie",(bin.length/L.length).toFixed(1));
