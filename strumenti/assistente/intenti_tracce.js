// AGENTE EDGEVALOR - LA BUSSOLA (1): dalle frasi alle tracce, con lo stesso codice che gira nel browser (web/agente/1_capire.js).
// node intenti_tracce.js <elenco.json: [[intenzione, lingua, frase, gruppo], ...]> <uscita>
//   uscita.json  = etichette, frasi, indici delle parole con significato noto
//   uscita.den   = numeri densi per frase (strada "in ordine" + strada "a colpo d'occhio" della rete)
//   uscita.idx / uscita.bin = caselle delle tracce (parole, coppie, pezzi di parola) ridotte a 8.192
const fs=require("fs"),R=__dirname+"/../..";global.window=global;global.localStorage={getItem(){return null},setItem(){}};
(0,eval)(fs.readFileSync(R+"/web/agente/1_capire.js","utf8"));const A=EB_AGENTE;
A.carica(JSON.parse(fs.readFileSync(R+"/web/agente/rete.json","utf8")));const K=JSON.parse(fs.readFileSync(R+"/web/agente/sapere.json","utf8"));
A.preparaOggetti(K.entita);A.noti(K.noti,K.assenti);A.vocabolario(K.vocabolario);A.preparaNomi(K.concetti);
try{const az=JSON.parse(fs.readFileSync(process.env.INDICE||"/home/claude/ai/indice.json","utf8"));A.preparaTitoli(az.titoli,K.ambigue);}catch(e){console.log("senza titoli:",e.message);}
const L=JSON.parse(fs.readFileSync(process.argv[2],"utf8")),U=process.argv[3],den=[],idx=[0],bin=[],righe=[];
for(const r of L){const z=A.bussolaTracce(r[2]);den.push(...z.x);for(const f of z.f)bin.push(f);idx.push(bin.length);righe.push([r[0],r[1],r[2],r[3]||"",z.s]);}
fs.writeFileSync(U+".den",Buffer.from(Float32Array.from(den).buffer));fs.writeFileSync(U+".idx",Buffer.from(Uint32Array.from(idx).buffer));fs.writeFileSync(U+".bin",Buffer.from(Uint16Array.from(bin).buffer));
fs.writeFileSync(U+".json",JSON.stringify({dim:den.length/L.length,righe}));console.log("frasi",L.length,"numeri densi",den.length/L.length,"tracce medie",(bin.length/L.length).toFixed(1));
