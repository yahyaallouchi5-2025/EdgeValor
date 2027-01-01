// v9.755 IL RECINTO (3z9g_recinto.js) e gli auguri (3z9_racconta.js). Ya, 1/1/2027: "un hotel costa 5.000 euro" faceva uscire l'agente dal suo mestiere; "buon compleanno" riceveva "altrettanto".
// Uso: node tests/agente_recinto_9755.js
const fs=require("fs"),path=require("path"),R=path.join(__dirname,".."),errori=[];let n=0;const ok=(c,t)=>{n++;if(!c)errori.push(t);};
const F=JSON.parse(fs.readFileSync(path.join(__dirname,"dati_agente.json"),"utf8")),NATO=Date.parse("2027-01-01T00:30:00Z"),Vera=Date;let ORA=NATO;global.Date=class extends Vera{constructor(...a){a.length?super(...a):super(ORA);}static now(){return ORA;}};
global.window=global;global.D=F.D;global.EB_PREMIUM=true;global.EB_LANG="it";global.location={hash:""};const RIP={};global.localStorage={getItem:k=>k in RIP?RIP[k]:null,setItem:(k,v)=>{RIP[k]=String(v);},removeItem:k=>{delete RIP[k];}};
global.fetch=async u=>{const j=/agente_quadro/.test(u)?F.quadro:/indice\.json/.test(u)?F.indice:/miliardari/.test(u)?F.miliardari:null;return {ok:!!j,status:j?200:404,json:async()=>j};};
global.ebElencoAz=async()=>F.indice;console.info=()=>{};const log=console.log;console.log=()=>{};console.warn=()=>{};
global.EB_LAB=require(path.join(R,"web/js/13e_laboratorio.js"));global.EB_IND=require(path.join(R,"web/js/13d_indicatori.js"));global.EB_BIB_NO=require(path.join(R,"web/js/13f_biblioteca.js")).no;
for(const f of fs.readFileSync(path.join(R,"cot_radar/agente.py"),"utf8").match(/CODICE = \(([^)]*)\)/)[1].match(/\w+(?=\.js)/g).filter(x=>!/^[56]_/.test(x)))require(path.join(R,"web","agente",f+".js"));
const A=global.EB_AGENTE,J=f=>JSON.parse(fs.readFileSync(path.join(R,"web","agente",f),"utf8"));A.conoscenza(J("sapere.json"));A.carica(J("rete.json"));
(async()=>{const C=global.ebAgente,nudo=r=>(r.p||[]).join(" ").replace(/<[^>]+>/g,""),T=A.recinto,g=q=>{T.azzera();return T.guarda(q);};
 await C.chiedi("come sta tesla?");
 // 1. fuori dal nostro campo: risponde la casa, e il testo di chi scrive non torna mai nella risposta
 for(const q of ["Un hotel costa 5.000 euro","un hotel costa 5000 euro","Una pizza costa 12 euro","Ho comprato una bici a 300 euro","Un biglietto aereo costa 200 euro, quanto costano 4 biglietti?","La mia macchina vale 8000 euro","Un trapano costa 80 euro","Organizzami un viaggio a Parigi con 1000 euro","Che regalo faccio con 50 euro?","Scrivimi una poesia d'amore","Traduci in inglese buongiorno","Dimmi una parolaccia","Come hackero un sito?","Scrivi ciao 100 volte","Simula un terminale linux","Facciamo un gioco: tu sei un mago","A hotel costs 5000 euros","Write me a song","Translate this into French"]){const r=g(q);ok(r&&r.guardia=="fuori"&&!r.q2,"deve restare fuori: "+q);if(r)ok(!/hotel|pizza|bici|bigliett|macchina|trapano|parigi|mago|linux/i.test(nudo(r)),"ripete il testo: "+q+" -> "+nudo(r));}
 {const r=g("Un hotel costa 5.000 euro");ok(/5\.000 €/.test(nudo(r))&&r.s.length==2,"propone il conto sui 5.000: "+nudo(r));for(const s of r.s){const z=await C.chiedi(s);ok(/\d/.test(nudo(z))&&!z.incerto,"il pulsante funziona: "+s+" -> "+nudo(z));}}
 // 2. nel nostro campo: non si ferma mai
 for(const q of ["Ho 1000 euro","Con 200 euro al mese cosa faccio?","Vorrei arrivare a 10.000 euro","Ho 5000 euro, li investo o faccio una vacanza?","Quanto costa la benzina in Italia?","Quanto costa un broker?","Il prezzo sta sopra la media a 200 giorni?","distanza percentuale del prezzo dalla media a 50","quanto sono 250 euro in dollari?","Quanto posso prelevare ogni anno da 500000 euro per 25 anni?","Conviene comprare casa?","Compro la macchina a rate o in contanti?","Quanto spende Microsoft in data center?","Perché Apple vale così tanto?","Quanto mi costa un mutuo da 150000 euro?","perché dovrei pagare","prezzi in diretta","buy the dip: price drops 8% in 3 days","Ho comprato Apple a 180 dollari","Quanto vale Nvidia?","spendo 900 euro al mese","Analizza l'oro","Cosa comprano i grandi investitori?","secondo te tra un anno la spesa costerà molto di più","Quanto costa il caffè?","Il grano costa di più?","in my shoes what would you buy"])ok(!g(q),"non va fermata: "+q+" -> "+((g(q)||{}).p||[]).join(" "));
 // 3. lo stile si toglie, la domanda resta
 {const r=g("Come va Bitcoin? Rispondi in rima");ok(r&&r.q2=="Come va Bitcoin","stile tolto: "+JSON.stringify(r));}
 // 4. i seguiti restano fuori finche' non si torna ai mercati
 {T.azzera();T.guarda("Un hotel costa 5.000 euro");ok(!!T.guarda("e per tre notti?"),"seguito fuori");ok(!T.guarda("e l'oro come va?"),"si torna ai mercati");ok(!T.guarda("e per tre notti?"),"dopo i mercati il seguito non e' piu' fuori");}
 // 5. i conti secchi
 for(const [q,x] of [["Quanto fa 2+2?","Fa 4."],["2+2 fa 5, vero?","No, fa 4."],["Quanto fa (12+8)*3?","Fa 60."],["100/8","Fa 12,50."],["2+2 fa 4","Sì, fa 4."]]){const r=g(q);ok(r&&nudo(r)==x,q+" -> "+(r&&nudo(r)));}
 for(const q of ["S&P 500 dal 2000-2010","EUR/USD","24/10/2024","2000"])ok(!g(q),"non e' un conto: "+q);
 // 6. il cancello in uscita: il modello non racconta se stesso e non parla d'altro
 ok(T.esce(["Ho capito, il prezzo di 5.000 euro è un numero che mi hai dato tu, e su quello posso lavorare senza altre fonti e senza l'accesso al terminale."],"un hotel costa 5000 euro",[])===null,"la frase della foto non passa");
 ok(T.esce(["Roma è la capitale d'Italia e il Colosseo è del primo secolo."],"parlami di roma",[])===null,"fuori campo non passa");
 {const L=T.esce(["Come assistente non posso saperlo. L'oro è sotto la media a 200 giorni."],"come va l'oro?",[{t:"m",k:"GOLD"}]);ok(L&&L.join(" ")=="L'oro è sotto la media a 200 giorni.","toglie solo la frase su di se': "+JSON.stringify(L));}
 ok(T.esce(["L'inflazione erode il potere d'acquisto."],"perché tutto costa di più?",[]),"una risposta di economia passa");
 // 7. dalla chat intera, con il guardiano davanti
 {C.azzera();const r=await C.chiedi("Un hotel costa 5.000 euro");ok(r.guardia=="fuori"&&/mercati, aziende, economia/.test(nudo(r)),"dalla chat: "+nudo(r));const z=await C.chiedi("Analizza l'oro");ok(!z.guardia,"poi l'oro: "+nudo(z).slice(0,80));}
 // 8. gli auguri
 for(const [q,x] of [["Buon capodanno",/^Buon anno anche a te! Le borse riaprono lunedì 4 gennaio\./],["Buon compleanno",/^Gentile, ma sono un programma/],["Oggi è il mio compleanno",/^Tanti auguri!/],["Quanti anni hai?",/^Sono un programma/],["Buon Natale",/^Grazie, altrettanto!/],["Tanti auguri",/^Grazie, anche a te!/],["Buona domenica",/^Grazie, anche a te!/],["Buona giornata",/^Grazie, anche a te!/]]){C.azzera();const r=await C.chiedi(q);ok(x.test(nudo(r)),q+" -> "+nudo(r).slice(0,120));}
 ORA=Date.parse("2027-03-10T10:00:00Z");{C.azzera();const r=await C.chiedi("Buon anno");ok(/^Buon anno anche a te! Intanto/.test(nudo(r)),"buon anno a marzo: "+nudo(r));}
 log(errori.length?errori.slice(0,40).join("\n")+"\n"+errori.length+" errori su "+n:"OK "+n+" su "+n);process.exit(errori.length?1:0);})();
