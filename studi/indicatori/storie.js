/* studi/indicatori/storie.js - v9.700: per ogni mercato del grafico la storia giornaliera vera piu' lunga che il terminale ha gia'.
   FONTE: ramo "orari", le stesse candele del grafico: pubblico/d1x (dal 2000) + pubblico/d1 (ultimi anni, fino a ieri).
     Cambi: dal dicembre 2009 giornaliere ricostruite dalle ORARIE vere (chiusura alle 17 di New York, giornaliere.py), perche' in d1x tra
     il 2012 e il 2019 l'apertura dei cambi non e' quella vera (salta quanto la chiusura). Due pezzi di storia si uniscono riportando il
     piu' vecchio alla scala del piu' recente nel giorno in comune. VIX, Fed Funds e SOFR non ci sono: non si comprano.
   ERRORI DELLA FONTE: una candela tutta staccata sia da quella prima sia da quella dopo (es. EUR/USD 8/1/2008: 1,5625 tra 1,4734 e 1,4715)
     non e' un movimento, e' un dato sbagliato: si toglie e si conta (campo err).
   COME: git archive <ramo orari> pubblico/d1 pubblico/d1x | tar -x -C $STORIE */
const fs=require("fs"),B=process.env.STORIE||"/home/claude/ai/studio_ind/";
const leggi=f=>{try{return JSON.parse(fs.readFileSync(B+f)).d;}catch(_){return null;}};
const unisci=(a,b)=>{if(!a||!a.length)return b;if(!b||!b.length)return a;const g=new Map(a.map(x=>[x[0],x[4]])),z=b.find(x=>g.has(x[0]));if(!z)return b;const q=z[4]/g.get(z[0]);return a.filter(x=>x[0]<z[0]).map(x=>[x[0],x[1]*q,x[2]*q,x[3]*q,x[4]*q]).concat(b.filter(x=>x[0]>=z[0]));};
// giorni interi con la scala sbagliata (AUD/NZD 11-16/3/2010: 25,7 invece di 1,30): lontani dal valore centrale dei 41 giorni intorno
const scala=(d,k)=>d.filter((x,i)=>{const z=d.slice(Math.max(0,i-20),i+21).map(y=>y[4]).sort((a,b)=>a-b),m=z[z.length>>1];return Math.abs(Math.log(x[4]/m))<k;});
const togli=(d,k)=>{const r=[];for(let i=1;i<d.length;i++)r.push(Math.abs(Math.log(d[i][4]/d[i-1][4])));const m=r.sort((a,b)=>a-b)[r.length>>1]*k;let n=0;const o=d.filter((x,i)=>{if(!i||i>=d.length-1)return true;const p=d[i-1],q=d[i+1],su=x[3]>Math.max(p[2],q[2])*(1+m),giu=x[2]<Math.min(p[3],q[3])*(1-m);if(su||giu)n++;return !(su||giu);});return [o,n];};
// massimo e minimo devono contenere apertura e chiusura; i giorni di sabato e domenica fuori dalle crypto sono doppioni della fonte
const pulisci=(d,cr)=>d.filter(x=>x[1]>0&&x[2]>0&&x[3]>0&&x[4]>0&&(cr||![0,6].includes(new Date(x[0]).getUTCDay()))).map(x=>[x[0],x[1],Math.max(x[1],x[2],x[4]),Math.min(x[1],x[3],x[4]),x[4]]);
const COSTO={forex:.02,cross:.03,emergenti:.06,metalli:.04,energia:.06,agricoli:.1,azionario:.03,settori:.05,obbligazioni:.03,dollaro:.03,crypto:.15};   // % andata e ritorno
const MAG=new Set(["EURUSD","GBPUSD","USDJPY","USDCHF","AUDUSD","USDCAD","NZDUSD"]),EMG=new Set(["USDMXN","USDZAR","USDBRL"]);
const gruppo=s=>{if(/\.CC$/.test(s))return "crypto";const k=s.split(".")[0];if(/^(XAU|XAG|XPT|XPD)/.test(s)||["GLD","SLV","CPER"].includes(k))return "metalli";if(/\.FOREX$/.test(s))return MAG.has(k)?"forex":EMG.has(k)?"emergenti":"cross";if(["USO","UNG","UGA","BNO"].includes(k))return "energia";if(["CORN","WEAT","SOYB","CANE","DBA"].includes(k))return "agricoli";if(["SHY","IEI","IEF","TLT","ZROZ","LQD","HYG"].includes(k))return "obbligazioni";if(["DXY","UUP"].includes(k))return "dollaro";if(/^XL/.test(k))return "settori";return "azionario";};
const G={};for(const f of fs.readdirSync(B+"pubblico/d1")){const s=f.slice(0,-5);if(["VIX.INDX","DFF.FRED","SOFR.FRED"].includes(s))continue;const g=gruppo(s),x1=leggi("pubblico/d1x/"+f),d1=leggi("pubblico/d1/"+f);let d=unisci(x1,d1),da=null;
 if(["forex","cross"].includes(g)){if(s!="NZDUSD.FOREX")d=unisci(x1,unisci(scala(leggi("lunghe/"+f)||[],.2),d1));}   // NZD/USD: orarie vere solo dal 2024, ma d1x ha le aperture giuste
 let err;[d,err]=togli(pulisci(d||[],g=="crypto"),g=="crypto"?25:5);if(d.length<1200)continue;G[s]={k:s,g,costo:COSTO[g],nome:s,da,d,err};}
// PREZZO DI INGRESSO (controllo del 30/12/2026): su alcuni mercati l'apertura della fonte non si puo' comprare. Argento a pronti e alcuni cambi:
//   e' presa PRIMA della chiusura di ieri (chi segue la tendenza "compra" un prezzo passato: +0,6 l'anno di guadagno finto, che su SLV non c'e').
//   Indici: spesso e' uguale alla chiusura di ieri. Quindi: mercati aperti 24 ore = chiusura di ieri (stesso istante); aperture ripetute o
//   incollate alla chiusura = si entra alla chiusura del giorno dopo (piu' prudente); altrimenti l'apertura vera.
const ore24=new Set(["forex","cross","emergenti","dollaro","crypto"]);
const ingresso=(d,g,k)=>{if(ore24.has(g)&&!/\.US$/.test(k)||/^X..(USD|EUR)\.FOREX$/.test(k))return d.map((r,i)=>i?d[i-1][4]:r[4]);const n=d.length;let u=0,z=0,a=[],b=[];for(let i=1;i<n;i++){const q=Math.abs(Math.log(d[i][1]/d[i-1][4])),m=Math.abs(Math.log(d[i][4]/d[i][1]));if(q<1e-5)u++;if(m<1e-6)z++;a.push(q);b.push(m);}const M=v=>v.sort((x,y)=>x-y)[v.length>>1];return u/n>.08||z/n>.08||M(a)<.15*M(b)?d.map(r=>r[4]):d.map(r=>r[1]);};
const K=x=>({t:x.d.map(r=>Date.parse(r[0])),o:x.d.map(r=>r[1]),h:x.d.map(r=>r[2]),l:x.d.map(r=>r[3]),c:x.d.map(r=>r[4]),v:x.v||null,ing:ingresso(x.d,x.g,x.k)});
module.exports={G,K,gruppo};
