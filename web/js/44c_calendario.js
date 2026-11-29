/* ---------- 44c_calendario.js - v9.101 SCHEDA "CALENDARIO" (Mercati > Calendario) ----------
   Ya, 29/11/2026: in una vista sola gli eventi che muovono i prezzi nelle prossime settimane.
   DATI: ../calendario/eventi.json (cot_radar/calendario_unico.py, a ogni giro del Sito) =
     macro: [{utc, valuta, nome, nomeL, periodo, stima, prec, unita}]   dati ad alto impatto (calendario EODHD)
     utili: [{t, n, d, quando ("prima"/"dopo"/""), st}]                   conti dei titoli dell'Azionario
     ipo:   [{n, t, borsa, d, da, a, px, stato}]                          nuove quotazioni (solo con il prezzo indicato)
     split: [{t, n, d, vecchie, nuove, nostro}]                           frazionamenti (solo titoli dell'Azionario)
   PEZZI: filtri per tipo (con il numero di eventi; un tipo senza eventi non compare), periodo (7 giorni / 5 settimane),
   elenco per giorno. Ogni riga: ora o momento, etichetta del tipo, nome, a destra stima e precedente.
   Un clic sui conti apre la scheda del titolo. Orari sempre in ora di Roma.
   DEBUG: ebCalendario.stato (dati letti e filtri) */
(function(){try{
 const el=$("calend");if(!el)return;
 const S={tipo:"tutti",giorni:7,D:null};
 window.ebCalendario={stato:S};
 const TIPI=[["tutti","Tutti"],["macro","Macro"],["utili","Conti"],["ipo","IPO"],["split","Split"]];
 const GG=["dom","lun","mar","mer","gio","ven","sab"];
 // giorno e ora di Roma da un istante UTC ("2026-12-01T15:00Z") -> ["2026-12-01","16:00"]
 const roma=u=>{const p={};new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Rome",hourCycle:"h23",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit"})
   .formatToParts(new Date(u.replace("Z",":00Z"))).forEach(x=>{p[x.type]=x.value;});return [`${p.year}-${p.month}-${p.day}`,`${p.hour}:${p.minute}`];};
 const num=(v,u)=>v==null?"":Number(v).toLocaleString(EB_LOC,{maximumFractionDigits:2})+(u=="K"?(EB_LANG=="en"?"K":" mila"):esc(u||""));
 // eventi di tutti i tipi in una lista sola: {g giorno, o ordinamento, ora, tipo, et etichetta, nome, sotto, dx, vai}
 function eventi(D){const out=[];
  (D.macro||[]).forEach(e=>{const [g,h]=roma(e.utc);out.push({g,o:h,ora:h,tipo:"macro",et:e.valuta,nome:e.nomeL||e.nome,sotto:e.periodo||"",
   dx:[e.stima!=null?`Stima <b>${num(e.stima,e.unita)}</b>`:"",e.prec!=null?`Prec. ${num(e.prec,e.unita)}`:""].filter(Boolean).join(" &middot; ")});});
  (D.utili||[]).forEach(e=>out.push({g:e.d,o:e.quando=="prima"?"00:00":e.quando=="dopo"?"23:58":"23:59",ora:e.quando=="prima"?"Prima":e.quando=="dopo"?"Dopo":"&ndash;",
   tipo:"utili",et:"Conti",nome:e.n,sotto:e.t,   // "prima"/"dopo" sono gia' nella colonna dell'ora: niente doppione
   dx:e.st!=null?`Stima utile <b>${fx(e.st,2)}</b>`:"",vai:e.t}));
  (D.ipo||[]).filter(e=>(e.px||0)>0||(e.a||0)>0).forEach(e=>out.push({g:e.d,o:"23:57",ora:"&ndash;",tipo:"ipo",et:"IPO",nome:e.n,sotto:[e.t,e.borsa].filter(Boolean).join(" &middot; "),
   dx:e.px>0?`Prezzo <b>${fx(e.px,2)}</b>`:`Prezzo <b>${fx(e.da,2)}&ndash;${fx(e.a,2)}</b>`}));
  (D.split||[]).filter(e=>e.nostro).forEach(e=>out.push({g:e.d,o:"23:56",ora:"&ndash;",tipo:"split",et:"Split",nome:e.n,sotto:e.t,
   dx:`<b>${fx(e.vecchie,0)} &rarr; ${fx(e.nuove,0)}</b> azioni`,vai:e.t}));
  return out.sort((a,b)=>a.g<b.g?-1:a.g>b.g?1:a.o<b.o?-1:a.o>b.o?1:0);}
 const info=`<details class="info"><summary title="Come si legge" aria-label="Informazioni">i</summary><div><b>Macro</b>: i dati economici che muovono di pi&ugrave; valute e indici, con la <b>stima</b> degli analisti e il dato <b>precedente</b>. <b>Conti</b>: la data dei risultati trimestrali dei titoli dell'Azionario, prima dell'apertura o dopo la chiusura della borsa, con la stima dell'utile per azione. <b>IPO</b>: nuove quotazioni con il prezzo indicato. <b>Split</b>: frazionamenti delle azioni (es. 1 &rarr; 10: ogni azione diventa 10, il prezzo si divide per 10, il valore non cambia). Orari in ora italiana.</div></details>`;
 function disegna(){const D=S.D;if(!D){el.innerHTML=`<h2>Calendario</h2><p class="sub">Caricamento&hellip;</p>`;return;}
  const oggi=oggiRoma(),og=`${oggi.a}-${String(oggi.m+1).padStart(2,"0")}-${String(oggi.g).padStart(2,"0")}`;
  const fino=new Date(Date.UTC(oggi.a,oggi.m,oggi.g+S.giorni)).toISOString().slice(0,10);
  const tutti=eventi(D).filter(e=>e.g>=og&&e.g<fino),conta=t=>t=="tutti"?tutti.length:tutti.filter(e=>e.tipo==t).length;
  const vis=S.tipo=="tutti"?tutti:tutti.filter(e=>e.tipo==S.tipo);
  const giorni=[];vis.forEach(e=>{let g=giorni[giorni.length-1];if(!g||g.g!=e.g)giorni.push(g={g:e.g,ev:[]});g.ev.push(e);});
  const domani=new Date(Date.UTC(oggi.a,oggi.m,oggi.g+1)).toISOString().slice(0,10);
  const testa=g=>{const d=new Date(g+"T12:00:00Z");return `${GG[d.getUTCDay()]} ${g.slice(8,10)}/${g.slice(5,7)}${g==og?` <em>oggi</em>`:g==domani?` <em>domani</em>`:""}`;};
  const riga=e=>`<${e.vai?"button type=\"button\"":"div"} class="clr clr-${e.tipo}"${e.vai?` data-vai="${esc(e.vai)}" title="Apri la scheda del titolo"`:""}>
    <span class="clo">${e.ora}</span><span class="clt">${esc(e.et)}</span>
    <span class="cln"><b>${esc(e.nome)}</b><small>${e.sotto}</small></span><span class="cld">${e.dx}</span></${e.vai?"button":"div"}>`;
  el.innerHTML=`<div class="clh"><h2>Calendario ${info}</h2></div>
   <div class="clf"><div class="vfswitch" role="tablist">${TIPI.filter(([t])=>t=="tutti"||conta(t)).map(([t,n])=>`<button data-tipo="${t}" class="${S.tipo==t?"on":""}" role="tab">${n} <small>${conta(t)}</small></button>`).join("")}</div>
    <div class="vfswitch" role="tablist">${[[7,"7 giorni"],[35,"5 settimane"]].map(([g,n])=>`<button data-gg="${g}" class="${S.giorni==g?"on":""}" role="tab">${n}</button>`).join("")}</div></div>
   ${giorni.length?giorni.map(g=>`<div class="clg"><h4 class="clgh">${testa(g.g)}</h4><div class="card cll">${g.ev.map(riga).join("")}</div></div>`).join("")
    :`<div class="card cll"><p class="small">Nessun evento in questo periodo.</p></div>`}`;
  el.querySelectorAll("[data-tipo]").forEach(b=>b.onclick=()=>{S.tipo=b.dataset.tipo;disegna();});
  el.querySelectorAll("[data-gg]").forEach(b=>b.onclick=()=>{S.giorni=+b.dataset.gg;disegna();});
  el.querySelectorAll(".clr[data-vai]").forEach(b=>b.onclick=()=>{if(window.ebApriTitolo)ebApriTitolo(b.dataset.vai);});}
 // si carica alla prima apertura della scheda (non rallenta la Dashboard)
 let letto=false;
 function carica(){if(letto)return;letto=true;disegna();
  fetch("../calendario/eventi.json",{cache:"no-cache"}).then(r=>r.ok?r.json():null).catch(()=>null).then(d=>{S.D=d||{};disegna();});}
 const bt=document.querySelector('#nav button[data-t="calend"]');
 if(bt)bt.addEventListener("click",carica);
 if(location.hash=="#calend"||el.classList.contains("on"))carica();
 new MutationObserver(()=>{if(el.classList.contains("on"))carica();}).observe(el,{attributes:true,attributeFilter:["class"]});
}catch(e){console.error("calendario",e);}})();
