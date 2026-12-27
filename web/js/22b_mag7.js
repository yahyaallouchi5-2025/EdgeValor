/* ---------- 22b_mag7.js - v9.01 LE MAGNIFICHE 7 nella scheda Azionario (Ya, 23/11/2026) ----------
   COSA MOSTRA (dati: ../azioni/mag7.json, calcolato ogni sera da cot_radar/mag7.py):
     1) PESO: quanto pesano Apple, Microsoft, Nvidia, Amazon, Alphabet, Meta e Tesla sull'indice scelto
        (S&P 500 o Nasdaq-100), con una barra divisa per azienda e la variazione del peso in un anno;
     2) CHI HA SPINTO: il movimento dell'indice (1 settimana, 1 mese, 3 mesi) diviso fra le 7 e tutte le altre,
        piu' lo stesso indice "a pesi uguali" (ogni azienda conta uguale);
     3) LE 7 CARD: davanti peso, trend, rendimento a 1 mese e 12 mesi; toccandole si girano e mostrano
        margine, ROE, P/E, flusso di cassa e crescita dei ricavi.
   FONDATORE PRIMA: si vede solo con la classe "eb-admin" (36_account.js). Per aprirlo a tutti: PER_TUTTI=true.
   AGGANCIO: 22_azioni.js mette <div data-m7> sotto le card degli indici e chiama ebMag7.monta(div) a ogni ridisegno;
     scelte (indice, periodo, card girate) restano in memoria, cosi' il ridisegno della tabella non le perde.
   DEBUG (F12 -> Console): ebMag7.dati() = ultimo file letto; gli errori iniziano con "[EdgeValor] mag7". */
(function(){try{
 const PER_TUTTI=true;                                   // v9.09 aperto a tutti (ok di Ya, 24/11/2026)
 const URL="../azioni/mag7.json";
 const COL=["#5b9bff","#2ec4b6","#9b8cff","#f5a524","#4fd6a3","#e879a6","#e9b44c"];   // un colore per azienda (stesso ordine del file)
 const S={idx:"sp500",per:"1m",gira:{},dati:null,prom:null};
 const ok=()=>PER_TUTTI||document.documentElement.classList.contains("eb-admin");
 const num=(v,d=1)=>v==null?"n/d":fx(v,d);
 const seg=v=>v==null?"":(v>0?"+":"");
 const cls=v=>v==null?"flat":v>0?"up":v<0?"down":"flat";
 const pct=(v0,d=1)=>{const v=ebZ(v0,d);return `<b class="${cls(v)}">${v==null?"n/d":seg(v)+fx(v,d)+"%"}</b>`;};
 // freccia: verde su, rossa giu', grigia SEMPRE laterale (regola di Ya)
 const fr=t=>t==1?'<i class="m7fr up" title="Trend rialzista: prezzo sopra la media a 200 giorni, media in salita">&#9650;</i>'
  :t==-1?'<i class="m7fr down" title="Trend ribassista: prezzo sotto la media a 200 giorni, media in discesa">&#9660;</i>'
  :t==0?'<i class="m7fr flat" title="Trend incerto: prezzo e media a 200 giorni non vanno d\'accordo">&#9658;</i>':"";

 // v9.472 (Ya, 18/12/2026: "non vedo piu' le Magnifiche 7") subito dopo una pubblicazione del sito il file puo' arrivare
 //   cifrato con la chiave di un'altra pubblicazione o con la sessione che si sta rinnovando: per i Premium si riprova
 //   2 volte (dopo 4 e 15 secondi, senza cache) e solo se fallisce ancora finisce nel registro anomalie
 const leggi=(n)=>fetch(URL+(n?(URL.includes("?")?"&":"?")+"r="+Date.now():""),{cache:"no-cache"}).then(r=>r.ok?r.json():Promise.reject(r.status)).then(premJ)
  .then(d=>{if(!d||!d.indici||!d.titoli)throw new Error("file vuoto");return d;})
  .catch(e=>{if(n<2&&typeof EB_PREMIUM!="undefined"&&EB_PREMIUM){console.log("[EdgeValor] mag7: riprovo ("+(n+1)+")",String(e&&e.message||e));
   return new Promise(r=>setTimeout(r,n?15000:4000)).then(()=>leggi(n+1));}throw e;});
 function carica(){if(S.prom)return S.prom;
  return S.prom=leggi(0)
   .then(d=>{S.dati=d;return d;})
   .catch(e=>{console.warn("[EdgeValor] mag7: dati non disponibili",e);S.prom=null;
    // v9.196 nel registro anomalie (anomalia solo se si ripete). v9.201 solo per i Premium: per i Basic il file e' cifrato
    //   (premium.py, Magnifiche 7 tutto Premium) e "file vuoto" e' il comportamento previsto, non un guasto
    if(typeof EB_PREMIUM!="undefined"&&EB_PREMIUM)try{window.ebErrore&&ebErrore("Magnifiche 7",e);}catch(_){}
    return null;});}

 // linea del peso nell'ultimo anno (piccola, senza assi: l'andamento conta piu' dei numeri)
 function linea(st){if(!st||st.length<3)return "";const W=120,H=34,v=st.map(x=>x[1]),mi=Math.min(...v),ma=Math.max(...v),r=(ma-mi)||1;
  const p=v.map((y,i)=>`${(i/(v.length-1)*W).toFixed(1)},${(H-3-(y-mi)/r*(H-6)).toFixed(1)}`).join(" ");
  return `<svg class="m7sl" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${p}"/></svg>`;}

 function spark(sp,su){if(!sp||sp.length<3)return "";const W=100,H=26,mi=Math.min(...sp),ma=Math.max(...sp),r=(ma-mi)||1;
  const p=sp.map((y,i)=>`${(i/(sp.length-1)*W).toFixed(1)},${(H-2-(y-mi)/r*(H-4)).toFixed(1)}`).join(" ");
  return `<svg class="m7sp ${su?"su":"giu"}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${p}"/></svg>`;}

 function peso(d,I){const T=d.titoli,altri=I.n-T.filter(t=>I.pesi[t.t]!=null).length,st=I.storia||[],
   prima=st.length?st[0][1]:null,dlt=prima!=null?I.peso7-prima:null;
  const ZOOM=Math.max(1,60/Math.max(I.peso7||60,1));        // v9.16 le 7 occupano almeno il 60% della barra
  const fd=dlt==null?"":Math.abs(dlt)<0.5?`<span class="m7dl flat">&#9658; stabile in un anno</span>`
   :`<span class="m7dl ${dlt>0?"up":"down"}">${dlt>0?"&#9650;":"&#9660;"} <b>${seg(dlt)}${fx(dlt,1)}</b> punti in un anno</span>`;
  // v9.353 (Ya, 11/12/2026: "un'anteprima piu' intuitiva e facile da leggere", approvata) al posto della barra unica con
  //   la legenda sotto: UNA RIGA PER AZIENDA, dalla piu' pesante alla piu' leggera (barra lunga = peso maggiore).
  //   Le barre crescono all'ingresso e poi hanno un micromovimento (classe m7viva, solo quando cambia l'indice).
  const R=T.map((t,i)=>[t,i,I.pesi[t.t]]).filter(x=>x[2]!=null).sort((x,y)=>y[2]-x[2]),mx=Math.max(0.1,...R.map(x=>x[2]));
  return `<div class="m7peso"><div class="m7big"><b>${fx(I.peso7,0)}%</b><span>${S.idx=="ndx"?"del Nasdaq-100":"dell'S&amp;P 500"}</span>${fd}</div></div>
   <div class="m7w7${S.vivaP?" m7viva":""}" role="img" aria-label="Peso delle 7: ${fx(I.peso7,1)}%. Le altre ${altri} aziende: ${fx(100-I.peso7,1)}%">${R.map(([t,i,w],k)=>
    `<div class="m7wr" title="${esc(t.n)} ${fx(w,1)}%"><b>${esc(t.t)}</b><div><i style="width:${(w/mx*100).toFixed(1)}%;background:${COL[i]};--k:${k}"></i></div><u>${fx(w,1)}%</u></div>`).join("")}</div>`;}

 function spinta(I){const c=I.contrib[S.per];if(!c)return "";
  const R=[["Le 7",c.m7,"r7"],["Le altre",c.altri,""],["Indice",c.indice,"tot"],["Pesi uguali",c.pesi_uguali,"eq"]],
   mx=Math.max(0.1,...R.map(r=>Math.abs(r[1]||0)));
  // frase sola: quanto del movimento viene dalle 7 (o se vanno in direzioni opposte)
  let f="";if(c.m7!=null&&c.altri!=null){
   if(Math.abs(c.indice)<0.05)f="Indice quasi fermo.";
   else if(Math.sign(c.m7)!=Math.sign(c.altri)&&Math.abs(c.m7)>0.05&&Math.abs(c.altri)>0.05)f=`Le 7 e il resto vanno in direzioni opposte.`;
   else f=`Le 7 spiegano il <b>${fx(Math.max(0,Math.min(100,c.m7/c.indice*100)),0)}%</b> del movimento.`;}
  // v9.353 il risultato dell'indice in grande + UNA barra divisa tra "Le 7" e "Le altre" (larghezza = punti di
  //   contributo, colore = segno); "pesi uguali" e' una frase sotto. Prima erano quattro barre da confrontare a occhio.
  const nomeI=S.idx=="ndx"?"Nasdaq-100":"S&amp;P 500",pt=v=>(v>0?"+":v<0?"&minus;":"")+fx(Math.abs(v),2);
  const a7=Math.abs(c.m7||0),aa=Math.abs(c.altri||0);
  const barra=c.m7==null||c.altri==null||a7+aa<0.01?"":`<div class="m7dv${S.vivaS?" m7viva":""}" role="img" aria-label="Le 7 ${pt(c.m7)} punti, le altre ${pt(c.altri)} punti">
    <div class="${cls(c.m7)}" style="flex:${Math.max(a7,0.01)} 1 0"><span>Le 7</span>&nbsp;&middot; ${pt(c.m7)}</div><div class="alt ${cls(c.altri)}" style="flex:${Math.max(aa,0.01)} 1 0"><span>Le altre</span>&nbsp;&middot; ${pt(c.altri)}</div></div>`;
  return `<div class="m7ind"><span>${nomeI}</span>${pct(c.indice,2)}</div>${barra}
   <p class="m7frase">${f}${c.pesi_uguali==null?"":`<small>${T("A pesi uguali l'indice avrebbe fatto")} ${pt(c.pesi_uguali)}%.</small>`}</p>`;}

 function card(t,i){const w=S.idx=="sp500"?t.w_sp:t.w_ndx,f=t.f||{},g=!!S.gira[t.t];
  const v=(k,l,val,tit)=>`<div class="m7kv" title="${tit}"><span>${l}</span><b>${val}</b></div>`;
  const top=S.top==t.t;
  return `<div class="m7c${g?" gira":""}${top?" m7top1":""}" data-t="${esc(t.t)}" role="button" tabindex="0" aria-pressed="${g}" aria-label="${esc(t.n)}: tocca per girare">
   <div class="m7in"><div class="m7fa" style="--m7:${COL[i]}">
     <div class="m7h"><b>${esc(t.t)}</b>${fr(t.tr)}<span class="m7pw" title="Peso nell'indice">${w==null?"&ndash;":fx(w,1)+"%"}</span></div>
     <span class="m7n">${esc(t.n)}${top?`<em class="m7best" title="Migliore posizione sommando la classifica a 1 mese e a 12 mesi tra le 7">${T("La più forte")}</em>`:""}</span>${spark(t.sp,(t.r12m||0)>=0)}
     <div class="m7r"><span>1 mese ${pct(t.r1m)}</span><span>12 mesi ${pct(t.r12m,t.r12m!=null&&Math.abs(t.r12m)<10?1:0)}</span></div><i class="m7giro" aria-hidden="true">&#8635;</i></div>
    <div class="m7re" style="--m7:${COL[i]}"><div class="m7h"><b>${esc(t.t)}</b><span class="m7n">${f.anno||""}</span></div>
     ${v("marg","Margine",f.marg==null?"n/d":fx(f.marg,1)+"%","Utile netto su ricavi, ultimi 4 trimestri")}
     ${v("roe","ROE",f.roe==null?"n/d":fx(f.roe,0)+"%","Utile degli ultimi 4 trimestri sul patrimonio netto")}
     ${v("pe","P/E",f.pe==null?"n/d":fx(f.pe,0),"Prezzo su utile: quanti anni di utile costa l'azienda oggi")}
     ${f.fcfy==null?"":v("fcf","Cassa libera",fx(f.fcfy,1)+"%","Flusso di cassa libero annuo sul valore in borsa")}
     ${v("cr","Ricavi",f.cresc==null?"n/d":`<span class="${cls(f.cresc)}">${seg(f.cresc)}${fx(f.cresc,0)}%</span>`,"Crescita dei ricavi degli ultimi 4 trimestri sui 4 precedenti")}
     <i class="m7giro" aria-hidden="true">&#8635;</i></div></div></div>`;}

 // v9.254 (Ya, 05/12/2026: "da telefono vedo il vuoto: allarga la piu' performante e mettila in prima linea")
 //   la piu' forte = somma delle posizioni in classifica a 1 mese e a 12 mesi (a parita' vince i 12 mesi).
 //   Sotto i 1300 px (4 colonne, telefono 2 colonne) occupa 2 caselle ed e' la prima: 7 card riempiono le righe senza buchi.
 function piuForte(L){const ok=L.filter(t=>t.r1m!=null&&t.r12m!=null);if(!ok.length)return null;
  const rk=k=>{const o=[...ok].sort((a,b)=>b[k]-a[k]);return t=>o.indexOf(t);},r1=rk("r1m"),r12=rk("r12m");
  return ok.map(t=>({t,s:r1(t)+r12(t)})).sort((a,b)=>a.s-b.s||b.t.r12m-a.t.r12m)[0].t.t;}
 // v9.665 CONCENTRAZIONE: riga in alto nel riquadro, SOLO quando le 7 (media semplice) battono l'S&P 500 di oltre 10 punti
 //   in 3 mesi (studi/mag7_indici.py: dopo, il drawdown medio dell'indice e' piu' profondo sia fino al 2019 sia dal 2020).
 //   3 mesi = 13 campioni settimanali della serie "sp" di ogni titolo. DEBUG: ebMag7.conc() = punti di distacco o null.
 const CONC_MIN=10;
 function conc(d){try{const R=(d.titoli||[]).map(t=>t.sp&&t.sp.length>13&&t.sp[t.sp.length-14]>0?(t.sp[t.sp.length-1]/t.sp[t.sp.length-14]-1)*100:null),
   c=d.indici.sp500&&d.indici.sp500.contrib&&d.indici.sp500.contrib["3m"];
  if(R.length!=7||R.some(x=>x==null)||!c||c.indice==null)return null;
  const v=R.reduce((a,b)=>a+b,0)/7-c.indice;console.log("[EdgeValor] mag7: le 7 contro S&P 500 a 3 mesi",v.toFixed(1),"punti");return v;}catch(e){console.warn("[EdgeValor] mag7 concentrazione",e);return null;}}
 function concHTML(d){const v=conc(d);return v!=null&&v>CONC_MIN?`<p class="m7conc"><i aria-hidden="true"></i><b>Concentrazione elevata</b><span>le 7 a +${Math.round(v)} punti sull'S&amp;P 500 in 3 mesi</span></p>`:"";}
 function html(d){const I=d.indici[S.idx];if(!I)return "";S.top=piuForte(d.titoli||[]);
  return `<h3 class="vft m7tit">Magnifiche 7 <details class="info"><summary title="Come leggere" aria-label="Informazioni">i</summary><div><b>Peso</b>: valore in borsa delle 7 sul totale dell'indice. <b>Chi ha spinto</b>: quanto del movimento dell'indice viene dalle 7 e quanto dalle altre. <b>Pesi uguali</b>: l'indice se ogni azienda contasse uguale. Tocca una card per i fondamentali.<br><b>Concentrazione elevata</b>: compare quando le 7 battono l'S&amp;P 500 di oltre 10 punti in 3 mesi. Nei 3 mesi successivi il drawdown medio dell'indice &egrave; stato &minus;6,1%, contro &minus;4,4% di un giorno qualsiasi (2013-2025).</div></details></h3>
   <div class="card m7">
    <div class="m7top">${concHTML(d)}<div class="m7seg" role="group" aria-label="Indice">${[["sp500","S&amp;P 500"],["ndx","Nasdaq-100"]].map(x=>`<button type="button" class="${S.idx==x[0]?"on":""}" data-i="${x[0]}">${x[1]}</button>`).join("")}</div></div>
    <div class="m7cols"><div class="m7s"><h4>Peso nell'indice</h4>${peso(d,I)}</div>
     <div class="m7s"><div class="m7h4"><h4>Chi ha spinto</h4><div class="m7per" role="group" aria-label="Periodo">${[["1s","1 sett."],["1m","1 mese"],["3m","3 mesi"]].map(p=>`<button type="button" class="${S.per==p[0]?"on":""}" data-p="${p[0]}">${p[1]}</button>`).join("")}</div></div>${spinta(I)}</div></div>
    <div class="m7grid">${d.titoli.map(card).join("")}</div>
   </div>`;}

 function disegna(box){if(!box||!box.isConnected||!S.dati)return;
  // v9.353 le barre si animano solo quando cambia quello che mostrano (indice o periodo), non a ogni ridisegno della scheda
  S.vivaP=S.visto!=S.idx;S.vivaS=S.vivaP||S.vistoP!=S.per;S.visto=S.idx;S.vistoP=S.per;
  box.innerHTML=html(S.dati);
  box.querySelectorAll("[data-i]").forEach(b=>b.onclick=()=>{S.idx=b.dataset.i;disegna(box);});
  box.querySelectorAll("[data-p]").forEach(b=>b.onclick=()=>{S.per=b.dataset.p;disegna(box);});
  box.querySelectorAll(".m7c").forEach(c=>{const g=()=>{const t=c.dataset.t;S.gira[t]=!S.gira[t];c.classList.toggle("gira",S.gira[t]);c.setAttribute("aria-pressed",S.gira[t]);};
   c.onclick=g;c.onkeydown=e=>{if(e.key=="Enter"||e.key==" "){e.preventDefault();g();}};});}

 let attesa=null;
 function monta(box){if(!box)return;
  if(!ok()){   // l'account si legge dopo la scheda: si riprova quando compare la classe eb-admin
   if(!attesa){attesa=new MutationObserver(()=>{if(ok()){attesa.disconnect();attesa=null;monta(document.querySelector("[data-m7]"));}});
    attesa.observe(document.documentElement,{attributes:true,attributeFilter:["class"]});}
   return;}
  // v9.196 (Ya: "non devono mai andare in anomalia") un errore di disegno non rompe la scheda e finisce nel registro
  const dis=()=>{try{disegna(box);}catch(e){box.innerHTML="";console.warn("[EdgeValor] mag7",e);try{window.ebErrore&&ebErrore("Magnifiche 7",e);}catch(_){}}};
  if(S.dati){dis();return;}
  if(!box.innerHTML.trim())box.innerHTML=ebSk(5,46);        // v9.82 sagoma mentre arrivano i dati
  // v9.201 Basic: al posto del riquadro vuoto il blocco "Passa a Premium" (come le altre sezioni Premium)
  carica().then(d=>{if(d)dis();else box.innerHTML=""; /* v9.602 Basic: la voce sta nel riquadro unico in fondo, 22_azioni.js */ });}

 window.ebMag7={conc:()=>S.dati?conc(S.dati):null,monta,dati:()=>S.dati};
}catch(e){console.warn("[EdgeValor] mag7",e);}})();
