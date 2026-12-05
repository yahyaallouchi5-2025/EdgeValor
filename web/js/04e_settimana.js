/* ---------- 04e_settimana.js - v9.156 LA SETTIMANA PER FAMIGLIA nella Dashboard (Ya, 02/12/2026) ----------
   Un riquadro con 4 linguette: Forex, Oro, Indici, Crypto. Per ognuna, in tre righe:
     1. SPECULATORI: dove sono oggi e da dove venivano la settimana prima (report COT), per lo strumento guida
        (Forex: le valute che hanno cambiato di piu'; Oro; S&P 500; Bitcoin);
     2. NOTIZIE DELLA SETTIMANA: le uscite dei prossimi 7 giorni che su quel mercato valgono almeno 2 volte un'ora
        normale (registro della scheda Notizie), con data, ora di Roma e "quante volte";
     3. MOVIMENTO NORMALE: quanto si muove in una settimana normale (ATR giornaliero a 14 giorni x radice di 5),
        cioe' l'ampiezza da mettere in conto per stop e dimensione. E' rischio, non direzione.
   DATI: D.assets (punteggio e punteggio della settimana prima), D.annunci_pros, ramo "orari" (impatto e candele d1).
   Nessuna indicazione operativa: solo il quadro della settimana.
   v9.156 PRIMA SOLO PER IL FONDATORE (html.eb-admin). DEBUG: ebSettimana.stato */
try{(function(){
 const sig=document.getElementById("sig"),kp=document.getElementById("kpis");if(!sig||!kp)return;
 const BASE_I=EB_RAW+"orari/pubblico/impatto/",BASE_D=EB_RAW+"orari/pubblico/d1/";
 const cache={},leggi=u=>cache[u]||(cache[u]=fetch(u).then(r=>r.ok?r.json():null).catch(()=>null));
 // famiglia: [nome, chiave COT guida, simbolo delle candele, simbolo del registro notizie]
 const FAM=[["Forex",null,"EURUSD.FOREX","EURUSD.FOREX"],["Oro","GOLD","XAUUSD.FOREX","GLD.US"],["Indici","SP500","GSPC.INDX","SPY.US"],["Crypto","BTC","BTC-USD.CC","BTC-USD.CC"]];
 const NOMI={"NFP USA":"Occupazione USA (NFP)","CPI USA":"Inflazione USA (CPI)","Vendite USA":"Vendite al dettaglio USA","PPI USA":"Prezzi alla produzione USA",
  "PCE USA":"Inflazione PCE USA","JOLTS USA":"Offerte di lavoro USA"};
 const liv=s=>s==null?null:s>=40?"pressione in acquisto":s>=15?"comprano":s>-15?"neutri":s>-40?"vendono":"pressione in vendita";
 const LOC=typeof EB_LOC!="undefined"?EB_LOC:"it-IT";
 const GG=new Intl.DateTimeFormat(LOC,{timeZone:"Europe/Rome",weekday:"short",day:"2-digit",month:"2-digit"}),HH=new Intl.DateTimeFormat(LOC,{timeZone:"Europe/Rome",hour:"2-digit",minute:"2-digit"});
 const num=(v,c=1)=>v.toLocaleString(LOC,{minimumFractionDigits:c,maximumFractionDigits:c});
 const S={f:0};
 const el=document.createElement("div");el.className="card setw";el.id="settimana";   // div: le section sono le schede (nascoste se non attive)
 kp.insertAdjacentElement("afterend",el);
 function atrPct(d){if(!d||d.length<20)return null;let a=null;
  for(let i=1;i<d.length;i++){const h=d[i][2],l=d[i][3],pc=d[i-1][4],tr=Math.max(h-l,Math.abs(h-pc),Math.abs(l-pc));a=a==null?tr:i<=14?(a*(i-1)+tr)/i:(a*13+tr)/14;}
  const c=d[d.length-1][4];return c>0?a/c*100:null;}
 // riga speculatori
 function speculatori(f){const A=D.assets||{};
  if(f[1]){const a=A[f[1]];if(!a||a.score==null)return null;const ora=liv(a.score),prima=liv(a.prev);
   return `<b>${esc(a.it||a.name)}</b>: speculatori ${ora}${prima&&prima!=ora?` <small>(la settimana prima: ${prima})</small>`:" <small>(come la settimana prima)</small>"}`;}
  // forex: le 3 valute con il cambio di punteggio piu' grande (dollaro compreso), con il verso
  const V=Object.values(A).filter(a=>a.group=="Valute"&&a.key!="DXY"&&a.score!=null&&a.prev!=null)
   .map(a=>[a,a.score-a.prev]).sort((x,y)=>Math.abs(y[1])-Math.abs(x[1])).slice(0,3);
  if(!V.length)return null;
  return V.map(([a,dv])=>`<b>${esc(a.key)}</b> ${dv>0?"&#9650;":"&#9660;"} ${liv(a.score)}`).join(" · ")+` <small>(i cambi più grandi della settimana)</small>`;}
 async function disegna(){const f=FAM[S.f];
  el.innerHTML=`<div class="setw-h"><h2>Novità settimanale</h2><details class="info"><summary title="Come si legge" aria-label="Informazioni">i</summary><div><b>Speculatori</b>: posizione dei grandi speculatori dal report COT della CFTC (dati del martedì, pubblicati il venerdì), letta dal punteggio COT: da +40 pressione in acquisto, da +15 a +40 comprano, tra &minus;15 e +15 neutri, da &minus;15 a &minus;40 vendono, oltre &minus;40 pressione in vendita. <b>Notizie</b>: dati macro dei prossimi 7 giorni con moltiplicatore di almeno 2&times;. Moltiplicatore = variazione del prezzo nell'ora dell'annuncio divisa per la variazione mediana della stessa ora nei 30 giorni precedenti, mediana su tutte le uscite registrate. Orari italiani. <b>Ampiezza media</b>: ATR a 14 giorni (escursione media giornaliera, salti di apertura compresi) in % del prezzo; settimana = ATR &times; &radic;5. Misura l'ampiezza, non la direzione.</div></details>
    <div class="setw-tab" role="tablist">${FAM.map((x,i)=>`<button type="button" role="tab" data-f="${i}" class="${i==S.f?"on":""}" aria-selected="${i==S.f}">${x[0]}</button>`).join("")}</div></div>
   <div class="setw-c"><div class="setw-r"><span>Speculatori</span><p>${speculatori(f)||"–"}</p></div>
    <div class="setw-r"><span>Notizie</span><p class="setw-n"><i class="sk" style="width:60%;height:14px"></i></p></div>
    <div class="setw-r"><span>Ampiezza media</span><p class="setw-m"><i class="sk" style="width:40%;height:14px"></i></p></div></div>`;
  el.querySelectorAll(".setw-tab button").forEach(b=>b.onclick=()=>{S.f=+b.dataset.f;disegna();});
  const [imp,d1]=await Promise.all([leggi(BASE_I+f[3]+".json"),leggi(BASE_D+f[2]+".json")]);
  if(FAM[S.f]!==f)return;                                      // l'utente ha gia' cambiato linguetta
  const P=D.annunci_pros||{},ora=Date.now();
  const nn=((imp&&imp.st)||[]).filter(n=>n.x>=2&&P[n.n]&&Date.parse(P[n.n])>ora&&Date.parse(P[n.n])-ora<7*864e5).sort((a,b)=>Date.parse(P[a.n])-Date.parse(P[b.n]));
  el.querySelector(".setw-n").innerHTML=nn.length?nn.map(n=>{const t=Date.parse(P[n.n]);return `<span class="setw-nn">${esc(NOMI[n.n]||n.n)} <small>${GG.format(t)} ${HH.format(t)}</small> <b>${num(n.x)}×</b></span>`;}).join("")
   :"Nessun dato macro con moltiplicatore di almeno 2× nei prossimi 7 giorni.";
  const a=atrPct(d1&&d1.d);
  el.querySelector(".setw-m").innerHTML=a?`<b>±${num(a*Math.sqrt(5))}%</b> a settimana <small>(±${num(a)}% al giorno, ATR 14)</small>`:"–";}
 disegna();
 window.ebSettimana={stato:S,disegna};
})();}catch(e){console.warn("[EdgeValor] settimana",e);}
