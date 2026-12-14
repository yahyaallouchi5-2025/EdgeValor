/* ---------- 38b_onchain.js - v9.398 CICLO ON-CHAIN DI BITCOIN + HALVING (scheda Crypto, pubblico: anche Basic) ----------
   Dati: D.onchain da cot_radar/onchain.py, ricalcolato a ogni costruzione del sito (nessun numero scritto a mano):
     {al, prezzo, mvrv, zona 0-3, gz (giorni nella zona), pr (prezzo realizzato), nupl, z, mayer, puell,
      stat:{zona, n, su, med, dd, dal} | null (solo se la statistica regge in 2011-2018 e 2019-oggi),
      serie:[[data, prezzo, prezzo realizzato] x 209 settimane],
      halv:{h, pross, manca, bpd, data, premio, dopo, ult, ciclo, emesse, storia}, vecchio (true = ultimo calcolo valido)}
   DISEGNO (anteprima A approvata da Ya il 14/12/2026, con il grafico della B che si apre al tocco):
     1) MVRV grande con lo stato della zona e la frase prezzo / prezzo realizzato;
     2) barra a zone colorate con il segno di oggi;
     3) quattro numeri: prezzo realizzato, NUPL, Mayer Multiple, Puell Multiple;
     4) statistica della zona (episodi, "6 su 7"), solo se robusta;
     5) halving: data stimata, blocchi mancanti, ricompensa, barra del ciclo, nuove monete al giorno;
     6) pulsante "Grafico": prezzo contro prezzo realizzato negli ultimi 4 anni, periodi con MVRV sotto 1 colorati, mirino.
   Sta sotto il "Termometro del sentiment" e sopra la tabella delle criptovalute (42_crypto.js).
   Testi IT/EN qui dentro (L(it,en)): il traduttore della pagina non serve. Spiegazioni solo nelle (i).
   DEBUG: F12 -> Console -> D.onchain  oppure  ebOnchain.disegna() */
try{(function(){const el=$("btc"),O=D.onchain;if(!el)return;
 const EN=EB_LANG=="en",L=(it,en)=>EN?en:it;
 if(!O||O.mvrv==null){console.log("[on-chain] nessun dato: card non mostrata");return;}
 console.log("[on-chain] dati del",O.al,"MVRV",O.mvrv,"zona",O.zona,O.vecchio?"(ultimo calcolo valido)":"");
 const gg=d=>d?d.slice(8,10)+"/"+d.slice(5,7)+"/"+d.slice(0,4):"";
 const dl=d=>new Date(d+"T12:00:00").toLocaleDateString(EB_LOC,{day:"numeric",month:"short",year:"numeric"});
 const meno=v=>(v<0?"&minus;":"")+fx(Math.abs(v),2);                         // -0,07 con il segno tipografico
 const pc=(v,d=1)=>(v>0?"+":v<0?"&minus;":"")+fx(Math.abs(v),d)+"%";
 const usd=v=>fx(v,0)+"&nbsp;$";
 const dec=v=>{let d=0;while(d<8&&Math.abs(v*10**d-Math.round(v*10**d))>1e-9)d++;return d;};   // 3,125 e 1,5625 senza zeri in coda
 // ---------- zone dell'MVRV: nome, colore, posizione sulla barra (larghezze 22/38/20/20 come l'anteprima)
 const ZN=[L("Sottovalutato","Undervalued"),L("Neutro","Neutral"),L("Caro","Expensive"),L("Molto caro","Very expensive")];
 const ZC=["var(--b)","var(--n)","var(--warn)","var(--s)"];
 const posBarra=m=>{const t=[[0,1,0,22],[1,2.4,22,60],[2.4,3.5,60,80],[3.5,5,80,100]];
  for(const [a,b,x0,x1] of t)if(m<b)return x0+(Math.max(m,a)-a)/(b-a)*(x1-x0);return 99;};
 // ---------- colore dei quattro numeri: verde = zona storica bassa, rosso = zona storica alta, altrimenti neutro
 const colK=(v,basso,alto)=>v==null?"":v<basso?"ocu":v>alto?"ocd":"";
 const sotto=(O.prezzo/O.pr-1)*100;
 const frase=O.prezzo<O.pr
  ?L(`Il prezzo (${usd(O.prezzo)}) &egrave; sotto il prezzo medio pagato dalla rete (${usd(O.pr)})`,`The price (${usd(O.prezzo)}) is below the network's average cost (${usd(O.pr)})`)
  :L(`Il prezzo (${usd(O.prezzo)}) &egrave; sopra il prezzo medio pagato dalla rete (${usd(O.pr)})`,`The price (${usd(O.prezzo)}) is above the network's average cost (${usd(O.pr)})`);
 const daG=O.gz>1?L(` &middot; da ${O.gz} giorni`,` &middot; for ${O.gz} days`):"";
 const K=[
  [L("Prezzo realizzato","Realized price"),usd(O.pr),sotto<0?"ocu":"",L(`il prezzo &egrave; ${fx(Math.abs(sotto),1)}% ${sotto<0?"sotto":"sopra"}`,`price is ${fx(Math.abs(sotto),1)}% ${sotto<0?"below":"above"}`)],
  ["NUPL",meno(O.nupl),O.nupl<0?"ocu":O.nupl>0.75?"ocd":O.nupl>0.5?"ocw":"",O.nupl<0?L("la rete &egrave; in perdita","network at a loss"):L("la rete &egrave; in guadagno","network in profit")],
  ["Mayer Multiple",fx(O.mayer,2),colK(O.mayer,0.8,2.4),L("prezzo &divide; media 200 giorni","price &divide; 200-day average")],
  ["Puell Multiple",O.puell==null?"n/d":fx(O.puell,2),colK(O.puell,0.8,2.5),L("ricavi minatori &divide; media 1 anno","miner revenue &divide; 1-year average")]];
 const kpi=K.map(k=>`<div class="ock"><small>${k[0]}</small><b class="${k[2]}">${k[1]}</b><em>${k[3]}</em></div>`).join("");
 // ---------- statistica della zona (solo se l'ha lasciata passare la verifica sui due periodi)
 const S=O.stat;
 const stat=S?`<div class="ocstat" style="--zc:${ZC[S.zona]}"><b>${S.su} ${L("su","of")} ${S.n}</b><span>${L(
   `volte dal ${S.dal}, quando l'MVRV &egrave; entrato in questa zona, dopo 12 mesi il prezzo era pi&ugrave; alto. Variazione mediana ${pc(S.med,0)}. Ribasso massimo nei 12 mesi successivi: fino a ${pc(S.dd,0)}.`,
   `times since ${S.dal}, when MVRV entered this zone, the price was higher 12 months later. Median change ${pc(S.med,0)}. Largest decline within those 12 months: down to ${pc(S.dd,0)}.`)}</span></div>`:"";
 // ---------- halving
 const H=O.halv;
 const halv=H?`<div class="ochv"><div class="ochvt"><span>${L("Prossimo halving","Next halving")} <details class="info"><summary title="${L("Cos'&egrave;","What it is")}" aria-label="${L("Cos'&egrave;","What it is")}">i</summary><div>${L(
   "<b>Halving</b>: ogni 210.000 blocchi (circa 4 anni) la ricompensa che i minatori ricevono per ogni blocco si dimezza. <b>A cosa serve</b>: rallenta l'emissione di nuove monete, cos&igrave; il totale non superer&agrave; mai 21 milioni. <b>Perch&eacute; &egrave; necessario</b>: rende l'offerta di Bitcoin prevedibile e limitata, ed &egrave; scritto nelle regole della rete: avviene in automatico, nessuno pu&ograve; cambiarlo da solo. La data &egrave; stimata dalla velocit&agrave; dei blocchi degli ultimi 30 giorni.",
   "<b>Halving</b>: every 210,000 blocks (about 4 years) the reward miners receive for each block is cut in half. <b>What it does</b>: it slows the issuance of new coins, so the total will never exceed 21 million. <b>Why it is needed</b>: it makes Bitcoin's supply predictable and capped, and it is written into the network's rules: it happens automatically and nobody can change it alone. The date is estimated from the block pace of the last 30 days.")}</div></details></span>
    <b>~${dl(H.data)}</b></div>
   <div class="ochvn"><span><b>${fx(H.manca,0)}</b> ${L("blocchi mancanti","blocks to go")}</span><span>${L("Ricompensa","Reward")} <b>${fx(H.premio,dec(H.premio))}</b> &rarr; <b>${fx(H.dopo,dec(H.dopo))}</b> BTC</span><span>${L("Nuove monete al giorno","New coins per day")} <b>~${fx(Math.round(H.bpd*H.premio),0)}</b> &rarr; <b>~${fx(Math.round(H.bpd*H.dopo),0)}</b></span>${H.emesse?`<span>${L("Gi&agrave; emesse","Already issued")} <b>${fx(H.emesse,1)}%</b> ${L("dei 21 milioni","of 21 million")}</span>`:""}</div>
   <div class="occic"><u style="width:${Math.max(2,Math.min(100,H.ciclo))}%"></u></div>
   <div class="occicl"><span>${L("Halving del","Halving of")} ${gg(H.ult)}</span><span>${L("ciclo al","cycle at")} ${H.ciclo}%</span></div></div>`:"";
 const info=`<details class="info"><summary title="${L("Come si legge","How to read it")}" aria-label="${L("Come si legge","How to read it")}">i</summary><div>${L(
   "<b>MVRV</b>: valore di mercato di Bitcoin diviso per il valore realizzato (ogni moneta contata al prezzo del suo ultimo spostamento). Sotto 1 il prezzo &egrave; sotto il costo medio della rete. <b>NUPL</b>: guadagno o perdita non realizzata della rete, in quota. <b>Mayer</b>: prezzo diviso per la media dei 200 giorni. <b>Puell</b>: ricavi giornalieri dei minatori divisi per la media di un anno. La statistica conta gli episodi dal 2011 e compare solo se regge sia nel 2011-2018 sia dal 2019.",
   "<b>MVRV</b>: Bitcoin's market value divided by its realized value (each coin counted at the price it last moved). Below 1 the price is under the network's average cost. <b>NUPL</b>: the network's unrealized profit or loss, as a share. <b>Mayer</b>: price divided by the 200-day average. <b>Puell</b>: miners' daily revenue divided by its one-year average. The statistic counts episodes since 2011 and is shown only if it holds both in 2011-2018 and since 2019.")}</div></details>`;
 const box=document.createElement("div");box.className="ocsez";
 box.innerHTML=`<h2>${L("Ciclo on-chain di Bitcoin","Bitcoin on-chain cycle")} ${info}</h2>
  <div class="occard">
   <div class="octop"><div><div class="ocmu">MVRV &middot; ${L("valore di mercato &divide; prezzo medio pagato dalla rete","market value &divide; network's average cost")}</div>
     <div class="ocbig">${fx(O.mvrv,2)} <span class="ocpill" style="--zc:${ZC[O.zona]}">&#9679; ${ZN[O.zona]}</span></div>
     <div class="ocmu">${frase}${daG}</div></div>
    <div class="ocmu ocdata">${L("Dati del","Data of")} ${gg(O.al)}</div></div>
   <div class="ocbar"><i style="left:${posBarra(O.mvrv).toFixed(1)}%;--zc:${ZC[O.zona]}"></i></div>
   <div class="oczl"><span style="color:${ZC[0]}">&lt;&nbsp;1</span><span>${L("1&ndash;2,4","1&ndash;2.4")}</span><span style="color:${ZC[2]}">${L("2,4&ndash;3,5","2.4&ndash;3.5")}</span><span style="color:${ZC[3]}">&gt;&nbsp;${L("3,5","3.5")}</span></div>
   <div class="ockp">${kpi}</div>
   ${stat}
   ${halv}
   <button type="button" class="ocbtn" aria-expanded="false">${L("Grafico: prezzo e prezzo realizzato","Chart: price and realized price")}</button>
   <div class="ocgr" hidden><div class="ocleg"><span><i style="background:var(--ink)"></i>${L("Prezzo","Price")}</span><span><i style="background:#f3c75f"></i>${L("Prezzo realizzato","Realized price")}</span><span><i class="ocz"></i>${L("MVRV sotto 1","MVRV below 1")}</span></div>
    <div class="ocsvg"></div><div class="octip" hidden></div></div>
  </div>`;
 // la card va sotto il termometro e sopra la tabella crypto (che 42_crypto.js aggiunge dopo)
 el.appendChild(box);
 // ---------- grafico (si disegna all'apertura e quando cambia la larghezza)
 const gr=box.querySelector(".ocgr"),sv=box.querySelector(".ocsvg"),tip=box.querySelector(".octip"),btn=box.querySelector(".ocbtn");
 const SR=O.serie||[];let G=null;
 function disegna(){if(gr.hidden||SR.length<10)return;const W=Math.max(220,sv.clientWidth||600),Hh=W<500?200:250,Lm=6,R=44,Tm=10,B=22;
  const v=SR.flatMap(x=>[x[1],x[2]]),lo=Math.min(...v)*.9,hi=Math.max(...v)*1.05;
  const X=i=>Lm+i/(SR.length-1)*(W-Lm-R),Y=p=>Tm+(hi-p)/(hi-lo)*(Hh-Tm-B);let g="";
  const passo=hi-lo>150000?40000:20000;
  for(let p=Math.ceil(lo/passo)*passo;p<hi;p+=passo)g+=`<line x1="${Lm}" x2="${W-R}" y1="${Y(p).toFixed(1)}" y2="${Y(p).toFixed(1)}" class="ocgl"/><text x="${W-R+6}" y="${(Y(p)+4).toFixed(1)}" class="octx">${Math.round(p/1000)}k</text>`;
  const bw=(W-Lm-R)/(SR.length-1);
  SR.forEach((x,i)=>{if(x[1]<x[2])g+=`<rect x="${(X(i)-bw/2).toFixed(1)}" y="${Tm}" width="${(bw+.4).toFixed(1)}" height="${Hh-Tm-B}" class="ocsh"/>`;});
  const pa=k=>SR.map((x,i)=>(i?"L":"M")+X(i).toFixed(1)+" "+Y(x[k]).toFixed(1)).join("");
  g+=`<path d="${pa(2)}" class="ocrp"/><path d="${pa(1)}" class="ocpp"/>`;
  [...new Set(SR.map(x=>x[0].slice(0,4)))].forEach(a=>{const i=SR.findIndex(x=>x[0]>=a+"-01-01");if(i>2)g+=`<text x="${X(i).toFixed(1)}" y="${Hh-6}" class="octx" text-anchor="middle">${a}</text>`;});
  g+=`<line class="ocmir" x1="0" x2="0" y1="${Tm}" y2="${Hh-B}" style="display:none"/>`;
  sv.innerHTML=`<svg width="${W}" height="${Hh}" viewBox="0 0 ${W} ${Hh}" aria-hidden="true">${g}</svg>`;
  G={X,Lm,R,W};}
 // mirino: data, prezzo, prezzo realizzato e MVRV della settimana sotto il dito o il mouse
 function mirino(ev){if(!G)return;const r=sv.getBoundingClientRect(),x=(ev.touches?ev.touches[0].clientX:ev.clientX)-r.left;
  const i=Math.max(0,Math.min(SR.length-1,Math.round((x-G.Lm)/(G.W-G.Lm-G.R)*(SR.length-1)))),s=SR[i],m=sv.querySelector(".ocmir");
  m.setAttribute("x1",G.X(i));m.setAttribute("x2",G.X(i));m.style.display="";
  tip.hidden=false;tip.innerHTML=`<b>${dl(s[0])}</b><span>${L("Prezzo","Price")} ${usd(s[1])}</span><span>${L("Realizzato","Realized")} ${usd(s[2])}</span><span>MVRV ${fx(s[1]/s[2],2)}</span>`;
  const tw=tip.offsetWidth,dx=G.X(i)+12+tw>r.width?G.X(i)-tw-12:G.X(i)+12;tip.style.left=Math.max(0,dx)+"px";}
 const via=()=>{tip.hidden=true;const m=sv.querySelector(".ocmir");if(m)m.style.display="none";};
 sv.addEventListener("mousemove",mirino);sv.addEventListener("touchmove",mirino,{passive:true});sv.addEventListener("touchstart",mirino,{passive:true});
 // dopo un tocco il browser simula anche gli eventi del mouse: il mouseleave finto non deve chiudere il mirino
 let tocco=0;sv.addEventListener("touchstart",()=>{tocco=Date.now();},{passive:true});
 sv.addEventListener("mouseleave",()=>{if(Date.now()-tocco>1000)via();});sv.addEventListener("touchend",()=>{tocco=Date.now();setTimeout(()=>{if(Date.now()-tocco>=1500)via();},1600);});
 btn.addEventListener("click",()=>{gr.hidden=!gr.hidden;btn.setAttribute("aria-expanded",String(!gr.hidden));btn.classList.toggle("on",!gr.hidden);
  console.log("[on-chain] grafico",gr.hidden?"chiuso":"aperto");disegna();});
 let lw=0;new ResizeObserver(()=>{const w=box.clientWidth;if(w&&Math.abs(w-lw)>30){lw=w;disegna();}}).observe(box);
 window.ebOnchain={disegna};
})();}catch(e){fail("Ciclo on-chain di Bitcoin","btc",e);}
