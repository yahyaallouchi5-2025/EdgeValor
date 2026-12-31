// v9.724 PIANO PERSONALE: i conti di web/js/21b_piano.js. Uso: node tests/piano.js
const path=require("path");global.fx=(v,d)=>v.toLocaleString("it-IT",{minimumFractionDigits:d,maximumFractionDigits:d});const P=require(path.join(__dirname,"../web/js/21b_piano.js")),E=[];let n=0;const ok=(c,t)=>{n++;if(!c)E.push(t);};
const B={netto:1700,mens:13,spese:1150,risp:4000,debito:6000,tasso:7.9,rata:180,tfr:9000,ral:27000,mesi:6,anni:20,quota:60},c=x=>P.calcola(Object.assign({},B,x)),vic=(a,b,e=1)=>Math.abs(a-b)<=e;
{const r=c({});ok(vic(r.entrate,1841.67)&&vic(r.resta,511.67),"resta");ok(r.tempi.base===0&&r.tempi.debito==9&&r.tempi.pieno==14&&r.tempi.inizio==14,"ordine dei passi "+JSON.stringify(r.tempi));ok(vic(r.alMese,691.67),"a debito chiuso la rata si investe");ok(r.basso[20]<r.medio[20]&&r.medio[20]<r.alto[20],"fascia");ok(JSON.stringify(r.medio)==JSON.stringify(c({}).medio),"stesso input, stesso risultato");}
{const r=c({debito:0,tasso:0,rata:0,quota:0,risp:20000});ok(r.inv0==13100,"quello che supera il cuscinetto si investe subito");ok(vic(r.medio[20],r.versato[20],5)&&vic(r.alto[20],r.basso[20],1),"senza azioni il deposito copre solo l'inflazione");ok(r.dd===0,"senza azioni nessun drawdown");}
{const r=c({netto:1300,mens:12,spese:1290});ok(r.resta<0&&r.tempi.inizio==null&&r.alMese===0,"chi spende piu' di quanto guadagna non investe");}
{const r=c({tasso:3});ok(!r.caro&&r.tempi.debito>30,"un debito al 3% si paga con la rata normale");}
{const r=c({quota:100});ok(r.dd<-50&&r.dd>-54,"drawdown dell'S&P 500 a fine mese, 2007-2009: "+r.dd);}
{const r=c({ral:0,anni:1});ok(vic(r.tfr,9000*1.0249/1.02,2),"rivalutazione del TFR: "+r.tfr);}
for(const [a,b] of [["1.700",1700],["1,700",1700],["1.700,50",1700.5],["1,700.50",1700.5],["7,9",7.9],["7.9",7.9],["",0],["27000 €",27000]])ok(P.num(a)===b,"numero scritto "+a+" letto "+P.num(a));
if(E.length){E.forEach(e=>console.log("ERRORE",e));process.exit(1);}console.log("OK "+n+" su "+n);
