// carica il motore con conoscenza (e modello, se c'e'): usato da tracce.js e valuta.js
const fs=require("fs"),path=require("path"),A=require("../../web/agente/1_capire.js"),L=path.join(__dirname,"lavoro");
const K=JSON.parse(fs.readFileSync(path.join(L,"conoscenza.json"),"utf8"));
A.preparaOggetti(K.entita);A.vocabolario(K.vocabolario);A.preparaNomi(K.concetti);
const ind=process.env.INDICE||"/home/claude/ai/indice.json";if(fs.existsSync(ind))A.preparaTitoli(JSON.parse(fs.readFileSync(ind,"utf8")).titoli,K.ambigue);
const m=path.join(L,"modello.json");if(fs.existsSync(m))A.carica(JSON.parse(fs.readFileSync(m,"utf8")));
module.exports={A,K};
