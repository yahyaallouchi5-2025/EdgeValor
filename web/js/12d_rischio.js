/* ---------- 12d_rischio.js - v9.155 CALCOLATORE DEL RISCHIO A LEVA nel pannello del grafico (Ya, 02/12/2026) ----------
   Per chi opera a leva: NON dice cosa comprare, dice QUANTO si rischia. Nel pannello a destra del grafico di uno strumento
   (sotto "Lettura di oggi") compare il riquadro "Rischio a leva":
     1. l'utente scrive il capitale e quanta parte e' disposto a perdere sull'operazione (1% di default);
     2. sceglie lo stop: 1,5 o 2 volte il movimento di un giorno normale (ATR a 14 giorni dalle candele giornaliere);
     3. il terminale calcola la distanza dello stop (prezzo e %), il controvalore della posizione e la leva che ne esce
        (per il forex anche i lotti standard da 100.000);
     4. AVVISO NOTIZIE: se nei prossimi 7 giorni esce una notizia che su quello strumento vale 3 volte o piu' un'ora
        normale (registro della scheda Notizie), lo dice con la data: stop da allargare o quantita' da ridurre;
     5. SPECULATORI: sceglie il verso (rialzo / ribasso) e vede se e' con o contro il posizionamento COT di oggi.
   DATI: candele d1 del ramo "orari" (stesso file del grafico), registro impatto delle notizie (pubblico/impatto/<SIM>.json),
   D.annunci_pros (prossime uscite), D.assets / D.pairs (punteggio COT). Nessun dato nuovo da scaricare.
   Il capitale e la % restano nel browser (localStorage "ebRischio"): non escono mai dal dispositivo.
   v9.155 PRIMA SOLO PER IL FONDATORE (classe html.eb-admin): per aprirlo a tutti basta togliere la regola CSS.
   DEBUG: ebRischio("a:GOLD") ridisegna il riquadro; ebRischio.atr(candele) calcola l'ATR. */
try{(function(){
 const K="ebRischio",SOGLIA_NEWS=3;
 const leggiOpz=()=>{try{return Object.assign({cap:10000,pct:1,mult:2,verso:1},JSON.parse(localStorage.getItem(K)||"{}"));}catch(e){return {cap:10000,pct:1,mult:2,verso:1};}};
 const salvaOpz=o=>{try{localStorage.setItem(K,JSON.stringify(o));}catch(e){}};
 const cache={},leggi=u=>cache[u]||(cache[u]=fetch(u).then(r=>r.ok?r.json():null).catch(()=>null));
 const BASE_D=EB_RAW+"orari/pubblico/d1/",BASE_I=EB_RAW+"orari/pubblico/impatto/";
 // ATR di Wilder a n giorni dalle candele [[giorno,o,h,l,c]] -> {atr (prezzo), pct (% dell'ultima chiusura), c (chiusura)}
 function atr(d,n=14){if(!d||d.length<n+2)return null;let a=null;
  for(let i=1;i<d.length;i++){const h=d[i][2],l=d[i][3],pc=d[i-1][4],tr=Math.max(h-l,Math.abs(h-pc),Math.abs(l-pc));
   a=a==null?tr:i<=n?(a*(i-1)+tr)/i:(a*(n-1)+tr)/n;}
  const c=d[d.length-1][4];return c>0?{atr:a,pct:a/c*100,c}:null;}
 const GG=new Intl.DateTimeFormat(typeof EB_LOC!="undefined"?EB_LOC:"it-IT",{timeZone:"Europe/Rome",weekday:"short",day:"2-digit",month:"2-digit"});
 const HH=new Intl.DateTimeFormat(typeof EB_LOC!="undefined"?EB_LOC:"it-IT",{timeZone:"Europe/Rome",hour:"2-digit",minute:"2-digit"});
 const NOMI={"NFP USA":"Occupazione USA (NFP)","CPI USA":"Inflazione USA (CPI)","Vendite USA":"Vendite al dettaglio USA","PPI USA":"Prezzi alla produzione USA",
  "PCE USA":"Inflazione PCE USA","JOLTS USA":"Offerte di lavoro USA"};
 const num=(v,c=2)=>v==null||!isFinite(v)?"–":v.toLocaleString(typeof EB_LOC!="undefined"?EB_LOC:"it-IT",{minimumFractionDigits:c,maximumFractionDigits:c});
 const eur=v=>v==null||!isFinite(v)?"–":Math.round(v).toLocaleString(typeof EB_LOC!="undefined"?EB_LOC:"it-IT")+" €";
 const cifre=c=>c>=1000?0:c>=100?1:c>=10?2:c>=1?4:5;      // decimali del prezzo in base alla sua grandezza

 // simbolo delle candele e punteggio COT dello strumento aperto
 function strumento(spec){const t=spec.slice(0,1),k=spec.slice(2);
  let sym=null;try{const s=window.ebCandele&&ebCandele.simbolo?ebCandele.simbolo(k):null;sym=s?s[0]:null;
   if(!sym&&t=="a"){const tv=(D.tv||{})[k]||{},c=String(tv.s||"").split(":").pop();const sc=c&&c.length==6&&ebCandele.simbolo?ebCandele.simbolo(c):null;if(sc)sym=sc[0];}}catch(e){}
  const score=t=="p"?((D.pairs||[]).find(x=>x.pair==k)||{}).score:((D.assets||{})[k]||{}).score;
  const inv=t=="a"&&typeof invDi=="function"?invDi(k):false;
  return {sym,score:score==null?null:(inv?-score:score),forex:!!sym&&/\.FOREX$/.test(sym)&&!/^X(AU|AG)/.test(sym)};}

 async function disegna(spec){const box=document.getElementById("tvcot");if(!box)return;
  let el=box.querySelector(".rsk");if(el)el.remove();
  const S=strumento(spec);if(!S.sym)return;                       // senza candele nostre (es. TradingView) niente calcolo
  el=document.createElement("div");el.className="sk-sez rsk";el.innerHTML=`<h3>Rischio a leva</h3><p class="small rsk-att">Calcolo…</p>`;box.appendChild(el);
  const [d1,imp]=await Promise.all([leggi(BASE_D+S.sym+".json"),leggi(BASE_I+S.sym+".json")]);
  if(!document.body.contains(el)||(window.TV&&TV.spec!==spec))return;
  const A=atr(d1&&d1.d);if(!A){el.remove();return;}
  // notizie che muovono di piu' (>= 3 volte un'ora normale) con la prossima uscita entro 7 giorni
  const P=(typeof D!="undefined"&&D.annunci_pros)||{},ora=Date.now();
  const forti=((imp&&imp.st)||[]).filter(n=>n.x>=SOGLIA_NEWS&&P[n.n]&&Date.parse(P[n.n])-ora<7*864e5&&Date.parse(P[n.n])>ora)
   .sort((a,b)=>Date.parse(P[a.n])-Date.parse(P[b.n]));
  el._dati={A,S,forti,P};render(el);}

 function render(el){const {A,S,forti,P}=el._dati,o=leggiOpz();
  const stopPct=A.pct*o.mult,stopPrezzo=A.atr*o.mult,rischio=o.cap*o.pct/100,ctrv=stopPct>0?rischio/(stopPct/100):null,leva=ctrv/o.cap;
  const dec=cifre(A.c),lotti=S.forex&&ctrv?ctrv/100000:null;
  const con=S.score==null||Math.abs(S.score)<15?null:Math.sign(S.score)==o.verso;
  el.innerHTML=`<h3>Rischio a leva <details class="info"><summary title="Come si legge" aria-label="Informazioni">i</summary><div><b>Stop</b>: distanza dall'ingresso pari a ${num(o.mult,1)} volte l'ATR a 14 giorni (escursione media giornaliera, salti di apertura compresi). <b>Controvalore</b>: quanto puoi aprire perché, se lo stop viene toccato, perdi solo la cifra scelta. <b>Leva</b>: controvalore diviso capitale. Costi, spread e gap esclusi.</div></details></h3>
   <div class="rsk-in">
    <label><span>Capitale</span><input type="number" inputmode="decimal" min="100" step="100" data-k="cap" value="${o.cap}"><em>€</em></label>
    <label><span>Rischio</span><input type="number" inputmode="decimal" min="0.1" max="10" step="0.1" data-k="pct" value="${o.pct}"><em>%</em></label>
   </div>
   <div class="rsk-sw" role="group" aria-label="Stop"><button type="button" data-m="1.5" class="${o.mult==1.5?"on":""}">Stop 1,5 ATR</button><button type="button" data-m="2" class="${o.mult==2?"on":""}">Stop 2 ATR</button></div>
   <dl class="rsk-out">
    <div><dt>ATR 14 giorni</dt><dd>${num(A.pct,2)}%</dd></div>
    <div><dt>Distanza stop</dt><dd>${num(stopPct,2)}% <small>${num(stopPrezzo,dec)}</small></dd></div>
    <div><dt>Perdita allo stop</dt><dd>${eur(rischio)}</dd></div>
    <div><dt>Leva</dt><dd class="${leva>10?"rsk-alta":""}">${num(leva,1)}×</dd></div>
    <div class="rsk-big"><dt>Controvalore massimo</dt><dd>${eur(ctrv)}${lotti!=null?` <small>${num(lotti,2)} lotti</small>`:""}</dd></div>
   </dl>
   ${forti.length?`<div class="rsk-news"><b>Notizie forti in arrivo</b>${forti.slice(0,3).map(n=>{const t=Date.parse(P[n.n]);
     return `<span>${esc(NOMI[n.n]||n.n)} · ${GG.format(t)} ${HH.format(t)} · <i>${num(n.x,1)}×</i></span>`;}).join("")}
     <small>Moltiplicatore della notizia da 3×: stop da allargare o quantità da ridurre.</small></div>`:""}
   <div class="rsk-sw rsk-verso" role="group" aria-label="Verso"><button type="button" data-v="1" class="${o.verso==1?"on":""}">Al rialzo</button><button type="button" data-v="-1" class="${o.verso==-1?"on":""}">Al ribasso</button></div>
   <p class="rsk-cot ${con==null?"neu":con?"con":"contro"}">${con==null?"Speculatori senza una direzione netta su questo strumento.":con?"Nello stesso verso degli speculatori.":"Contro il verso degli speculatori: drawdown più probabili."}</p>`;
  el.querySelectorAll("input[data-k]").forEach(i=>i.addEventListener("change",()=>{const o=leggiOpz(),v=parseFloat(String(i.value).replace(",","."));
   if(!isFinite(v)||v<=0)return render(el);
   o[i.dataset.k]=i.dataset.k=="pct"?Math.min(10,Math.max(0.1,v)):Math.min(1e9,Math.max(100,v));salvaOpz(o);render(el);}));
  el.querySelectorAll("[data-m]").forEach(b=>b.onclick=()=>{const o=leggiOpz();o.mult=+b.dataset.m;salvaOpz(o);render(el);});
  el.querySelectorAll("[data-v]").forEach(b=>b.onclick=()=>{const o=leggiOpz();o.verso=+b.dataset.v;salvaOpz(o);render(el);});}

 window.ebRischio=function(spec){try{disegna(spec).catch(e=>console.warn("[EdgeValor] rischio",e));}catch(e){console.warn("[EdgeValor] rischio",e);}};
 window.ebRischio.atr=atr;
})();}catch(e){console.warn("[EdgeValor] rischio",e);}
