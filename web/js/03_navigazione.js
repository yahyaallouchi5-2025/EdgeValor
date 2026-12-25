/* ---------- navigazione ----------
   Le schede sono <section>: si mostra solo quella con la classe "on". */
try{
// v6.67 SCHEDE RAGGRUPPATE: Dashboard, Portafogli e Azionario sempre visibili; le altre in tre menu (Mercati, Analisi,
// Ricerca). I bottoni veri delle schede restano dentro la barra (nascosti): link diretti, go(), feedback e statistiche
// funzionano come prima. Il menu che si vede e' una COPIA disegnata in fondo alla pagina (#ngmenu) sotto il bottone
// del gruppo: dentro la barra verrebbe tagliato (la barra scorre di lato sul telefono e ha lo sfondo sfocato).
// Si chiude scegliendo una scheda, cliccando fuori, con Esc o scorrendo la pagina. Il bottone del gruppo si colora
// quando la scheda aperta e' sua e ne mostra il nome.
const NGR=[...document.querySelectorAll("#nav .ngrp")];
const NGM=document.createElement("div");NGM.id="ngmenu";NGM.className="ngmenu";NGM.setAttribute("role","menu");NGM.hidden=true;document.body.appendChild(NGM);
let ngAperto=null;
function chiudiMenu(){ngAperto=null;NGM.hidden=true;NGR.forEach(g=>{g.classList.remove("aperto");g.querySelector(".ngb").setAttribute("aria-expanded","false");});}
function posiziona(){if(!ngAperto)return;const r=ngAperto.querySelector(".ngb").getBoundingClientRect(),w=Math.max(r.width,220);
 NGM.style.minWidth=w+"px";NGM.style.top=(r.bottom+6)+"px";NGM.style.left=Math.min(Math.max(8,r.left),window.innerWidth-NGM.offsetWidth-8)+"px";}
function apriMenu(g){chiudiMenu();ngAperto=g;g.classList.add("aperto");g.querySelector(".ngb").setAttribute("aria-expanded","true");
 // solo le schede visibili (es. "Registro" sparisce se il registro admin non e' pubblicato)
 NGM.innerHTML=[...g.querySelectorAll(".ngm button[data-t]")].filter(b=>b.style.display!="none")
  .map(b=>`<button type="button" role="menuitem" data-ng="${b.dataset.t}" class="${b.classList.contains("on")?"on":""}">${b.innerHTML}</button>`).join("");
 NGM.hidden=false;posiziona();
 NGM.querySelectorAll("[data-ng]").forEach(x=>x.onclick=()=>{const v=document.querySelector(`#nav button[data-t=${x.dataset.ng}]`);if(v)v.click();});}
function segnaGruppi(){NGR.forEach(g=>{const on=g.querySelector(".ngm button.on"),hub=g.querySelector(".ngb[data-hub]");
 g.classList.toggle("att",!!on||!!(hub&&$(hub.dataset.hub)&&$(hub.dataset.hub).classList.contains("on")));
 g.querySelector(".ngsel").textContent=on?on.textContent.trim():"";});}
// v7.95 gruppo con data-hub (Mercati): niente tendina, il pulsante apre la pagina a card della sua scheda
NGR.forEach(g=>{const h=g.querySelector(".ngb");h.onclick=e=>{e.stopPropagation();if(h.dataset.hub){chiudiMenu();go(h.dataset.hub);return;}ngAperto==g?chiudiMenu():apriMenu(g);};});
document.addEventListener("click",e=>{if(ngAperto&&!e.target.closest("#ngmenu"))chiudiMenu();});
document.addEventListener("keydown",e=>{if(e.key=="Escape")chiudiMenu();});
window.addEventListener("scroll",chiudiMenu,{passive:true});window.addEventListener("resize",chiudiMenu);
$("nav").addEventListener("scroll",posiziona,{passive:true});      // la barra che scorre di lato riallinea il menu
document.querySelectorAll("#nav button[data-t]").forEach(b=>b.onclick=()=>{document.querySelectorAll("#nav button[data-t],section").forEach(x=>x.classList.remove("on"));
 b.classList.add("on");const sez=$(b.dataset.t);if(sez)sez.classList.add("on");
 if(b.dataset.t=="volat"){const c=$("corr");if(c)c.classList.add("on");}       // v9.397 sotto la volatilita' le correlazioni
 fusione(b.dataset.t);storia(b.dataset.t);schedeMercati(b.dataset.t);
 chiudiMenu();segnaGruppi();window.scrollTo({top:0});});
// v9.423 SCHEDE UNITE (Ya, 16/12/2026: "Macro con Notizie, Paesi con Potere d'acquisto, COT con Live"): ogni coppia e'
//   una sola card nella pagina Mercati, col nome corto della scheda madre (Macro, COT, Paesi: Ya, "si sottintende"); in cima alle due schede c'e' un selettore a due voci che passa dall'una all'altra.
//   Le sezioni restano quelle di prima (dati, lucchetti Premium e link diretti invariati): il selettore sta FUORI dalle
//   sezioni, cosi' quando una scheda si ridisegna non lo cancella. DEBUG: document.getElementById("fsub")
// v9.475 (Ya, 19/12/2026: "la scheda Paesi e Community si trasformano nella Community delle idee") con la Community delle
//   idee accesa (window.ebIdeeOn, 44d_idee.js) il terzo gruppo e' Community (idee) + Potere d'acquisto.
// v9.595 (Ya, 24/12/2026: "togli questa scheda duplicata") Paesi ha la sua voce e la sua card in Mercati: esce dal gruppo.
function fusione(t){const G=[[["mkt","Macro"],["notizie","Notizie"]],[["assets","COT"],["verifica","Live"]],
  /* v9.609 Potere d'acquisto parla di un Paese (prezzi, lavoro, carburanti): sta accanto a Paesi. La Community delle idee resta sola */
  [["paesi","Paesi"],["costo","Potere d'acquisto"]]],C=G.flat();
 {const p=$("paesi");if(p&&!C.some(c=>c[0]=="paesi"))p.classList.remove("fs-h2");}      // da sola: il suo titolo si rivede
 let f=$("fsub");const g=G.find(x=>x.some(c=>c[0]==t)),sez=$(t);
 if(!g||!sez){if(f)f.hidden=true;return;}
 if(!f){f=document.createElement("div");f.id="fsub";f.className="fsub";f.setAttribute("role","tablist");
  f.addEventListener("click",e=>{const x=e.target.closest("[data-fs]");if(x&&!x.classList.contains("on"))go(x.dataset.fs);});}
 // il titolo della scheda che ripete la voce del selettore (Notizie, Live, Paesi) si nasconde (classe sulla sezione: resta
 //   anche quando la scheda si ridisegna); la sua (i) passa accanto al selettore e apre lo stesso fumetto
 const DUP=["notizie","verifica","paesi","costo","idee"];C.forEach(c=>{const x=$(c[0]);if(x)x.classList.toggle("fs-h2",DUP.includes(c[0]));});
 f.innerHTML=g.map(c=>`<button type="button" role="tab" data-fs="${c[0]}" class="${c[0]==t?"on":""}" aria-selected="${c[0]==t}">${typeof T=="function"?T(c[1]):c[1]}</button>`).join("");
 sez.before(f);f.hidden=false;sez.style.setProperty("--fsh",(f.offsetHeight||46)+"px");console.log("[EdgeValor] scheda unita:",g.map(c=>c[0]).join(" + "),"| aperta",t);}
// v9.500 INDIETRO DEL TELEFONO E DEL BROWSER (Ya, 20/12/2026: "entrare in una scheda, uscire, spostarsi senza difficolta'").
//   Prima cambiare scheda non lasciava traccia nella cronologia: il gesto "indietro" del telefono usciva dal terminale.
//   Ora ogni cambio di scheda aggiunge una voce (#scheda nell'indirizzo, cosi' anche ricaricando si resta li') e
//   "indietro" riporta alla scheda di prima. Le finestre che usano gia' la cronologia (grafico a schermo intero, pagina
//   azienda, pattern) hanno stati loro: qui si guarda solo lo stato {ebT}. DEBUG: console "[EdgeValor] cronologia ..."
let daStoria=false;
// v9.606 FRECCIA INDIETRO NELL'APP DEL COMPUTER (Ya, 25/12/2026: "non e' presente la possibilita' di tornare indietro"):
//   dentro l'app installata il browser non mostra la sua freccia. ebN = quante schede si possono ripercorrere; la freccia
//   (03d_testata.js, visibile solo con la classe eb-app) si spegne quando non c'e' niente prima.
function segnaIndietro(){const b=document.querySelector(".hdind");if(b)b.disabled=!(history.state&&history.state.ebN>0);}
// v9.554 stato di partenza: senza, la PRIMA scheda aperta sostituiva la voce iniziale e "indietro" usciva dal terminale
try{if(!history.state||!history.state.ebT){const on0=document.querySelector("#nav button[data-t].on");history.replaceState(Object.assign({},history.state||{},{ebT:on0?on0.dataset.t:"sig"}),"");}}catch(e){}
function storia(t){if(daStoria||!t)return;try{const st=history.state;
  // v9.612 la voce lasciata da un grafico chiuso (tvGrafico) diventa la voce della scheda nuova: niente "indietro" a vuoto
  if(!st||!st.ebT){const s2=Object.assign({},st||{},{ebT:t});delete s2.tvGrafico;history.replaceState(s2,"",location.pathname+location.search+"#"+t);segnaIndietro();return;}   // prima scheda: nessuna voce in piu'
  if(st.ebT==t)return;history.pushState({ebT:t,ebN:(st.ebN||0)+1},"",location.pathname+location.search+"#"+t);segnaIndietro();}catch(e){console.warn("[EdgeValor] cronologia:",e);}}
addEventListener("popstate",e=>{segnaIndietro();const t=e.state&&e.state.ebT;if(!t)return;const on=document.querySelector("#nav button[data-t].on");
 if(on&&on.dataset.t==t)return;                                     // chiusura di una finestra (grafico, azienda): la scheda resta
 daStoria=true;try{go(t);console.log("[EdgeValor] cronologia: indietro a",t);}finally{daStoria=false;}});
// v9.612 INDIRIZZO CAMBIATO A TERMINALE GIA' APERTO (link di una notifica, di Telegram o delle Novita' con #scheda):
//   prima cambiava solo l'indirizzo e la scheda restava quella di prima. pushState non fa scattare questo evento.
addEventListener("hashchange",()=>{const t=location.hash.slice(1);if(!/^[a-z]+$/.test(t)||!$(t))return;
 const on=document.querySelector("#nav button[data-t].on");if(on&&on.dataset.t==t)return;
 if(document.querySelector(`#nav button[data-t=${t}]`)){console.log("[EdgeValor] indirizzo cambiato: apro",t);go(t);}});
// v9.500 MERCATI A PORTATA DI POLLICE (solo telefono e tablet, dove non c'e' la barra laterale): dentro una scheda dei
//   Mercati una riga fissa con tutti i mercati (Macro, COT, Stagionalita', Volatilita', Crypto, Paesi) per passare
//   dall'uno all'altro senza tornare alla pagina a card. La scheda unita (es. COT e Live) accende la sua madre.
const MERC=[["mkt","Macro"],["assets","COT"],["stag","Stagionalità"],["volat","Volatilità"],["btc","Crypto"],["paesi","Paesi"],["idee","Community"]];   // Community solo se accesa per l'account
const MADRE={notizie:"mkt",verifica:"assets",corr:"volat",costo:"paesi"};
// la scheda madre: con la Community accesa "Potere d'acquisto" sta con lei, altrimenti con i Paesi (usata anche da 03c_sidebar.js)
var ebMadre=t=>MADRE[t]||t;
function schedeMercati(t){let r=$("msub");const m=ebMadre(t),dentro=MERC.some(x=>x[0]==m);
 if(!dentro){if(r)r.hidden=true;return;}
 if(!r){r=document.createElement("div");r.id="msub";r.className="msub";r.setAttribute("role","tablist");r.setAttribute("aria-label","Mercati");
  $("nav").after(r);
  r.addEventListener("click",e=>{const x=e.target.closest("[data-ms]");if(x&&!x.classList.contains("on"))go(x.dataset.ms);});}
 r.innerHTML=MERC.filter(x=>{if(x[0]=="idee")return !!window.ebIdeeOn;const b=document.querySelector(`#nav button[data-t="${x[0]}"]`);return b&&b.style.display!="none";})
  .map(x=>`<button type="button" role="tab" data-ms="${x[0]}" class="${x[0]==m?"on":""}" aria-selected="${x[0]==m}">${(n=>typeof T=="function"?T(n):n)(x[1])}</button>`).join("");   // v9.569 stesso nome della barra del PC
 r.hidden=false;r.style.top=($("nav").offsetHeight||56)+"px";       // si ferma subito sotto le schede in alto
 const on=r.querySelector(".on");if(on)r.scrollLeft=Math.max(0,on.offsetLeft-(r.clientWidth-on.offsetWidth)/2);   // la voce accesa al centro (senza muovere la pagina)
 console.log("[EdgeValor] riga Mercati:",m);}
// v9.397 (Ya: "unisci Volatilita' e Correlazioni") una sola scheda: #corr sta subito dopo #volat e si apre con lei.
//   I vecchi link a #corr (ricerca, novita', Telegram) aprono la scheda unita e scendono alle correlazioni.
{const sv=$("volat"),sc=$("corr");if(sv&&sc&&sv.nextElementSibling!==sc)sv.after(sc);}
// v7.72 se la scheda non esiste non succede niente (prima: errore rosso in pagina, visto il 15/11/2026)
var go=t=>{if(t=="corr"){const ok=go("volat");setTimeout(()=>{const c=$("corr");if(c)c.scrollIntoView({behavior:"smooth",block:"start"});},120);return ok;}
 const b=/^[a-z]+$/.test(t||"")&&document.querySelector(`#nav button[data-t=${t}]`);if(b)b.click();return !!b;};
document.addEventListener("click",ev=>{const a=ev.target.closest("[data-vai]");if(!a)return;ev.preventDefault();
 try{if(!$("tvmodal").hidden)chiudiGrafico();}catch(e){}go(a.dataset.vai);});
// LINK DIRETTO a una scheda (es. .../#registro dai messaggi Telegram): si apre dopo che tutte le schede sono pronte
// (solo schede che esistono davvero: "registro" sparisce quando il registro admin non e' pubblicato)
setTimeout(()=>{const t=location.hash.slice(1);if(/^[a-z]+$/.test(t)&&$(t)&&document.querySelector(`#nav button[data-t=${t}]`))go(t);},0);
// v9.406 "Apri in una nuova scheda" dal tasto destro del grafico: #g=<strumento>&tf=<timeframe> apre quel grafico
//   (quando il terminale ha finito di caricare: si riprova per qualche secondo) e poi pulisce l'indirizzo.
// v9.447 anche dalla pagina di un'immagine condivisa (edgevalor.com/x/): "Apri il grafico" lascia {h:"#g=...",t} in
//   localStorage "ebApri"; chi non ha ancora fatto l'accesso lo ritrova dopo l'accesso (valido 24 ore), poi si cancella.
(function(){let h=location.hash;if(!/^#g=/.test(h)){try{const x=JSON.parse(localStorage.getItem("ebApri")||"null");h=x&&x.h&&Date.now()-x.t<864e5?x.h:"";}catch(_){h="";}}
 const m=h.match(/^#g=([^&]+)(?:&tf=([a-z0-9]+))?/);if(!m)return;const sp=decodeURIComponent(m[1]),tf=m[2];let n=0;
 const prova=()=>{if(typeof apriGrafico!="function"||!document.querySelector("#nav")){if(++n<40)setTimeout(prova,250);return;}
  const ses=window.ebAccount&&ebAccount.stato&&ebAccount.stato().sessione;
  if(!ses){try{localStorage.setItem("ebApri",JSON.stringify({h,t:Date.now()}));}catch(_){}console.log("[EdgeValor] grafico condiviso: dopo l'accesso",sp);return;}
  try{localStorage.removeItem("ebApri");}catch(_){}
  try{apriGrafico(sp);console.log("[EdgeValor] grafico da nuova scheda:",sp,tf||"");
   if(tf)setTimeout(()=>{const b=document.querySelector(`.vfc-w [data-tf="${tf}"]`);if(b&&!b.classList.contains("on"))b.click();},1800);
   history.replaceState(null,"",location.pathname+location.search);}catch(e){console.warn("[EdgeValor] grafico da nuova scheda non aperto",e);}};
 setTimeout(prova,600);})();
}catch(e){fail('Navigazione','nav',e);}

/* ---------- grafici ----------
   spark(): mini linea senza assi.  lineChart(): grafico con assi, griglia e legenda.
   Entrambi producono SVG (grafica vettoriale): nitidi su qualsiasi schermo, nessuna libreria esterna. */
try{
function spark(v,col){v=v.filter(x=>x!=null);if(v.length<2)return"";const mn=Math.min(...v),mx=Math.max(...v),W=300,H=54;
 const p=v.map((y,i)=>`${(i/(v.length-1)*W).toFixed(1)},${(H-4-(y-mn)/((mx-mn)||1)*(H-8)).toFixed(1)}`).join(" ");
 return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><polyline points="${p}" fill="none" stroke="${col}" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>`;}
function lineChart(x,series,unit){const W=760,H=280,L=48,R=16,T=14,B=30;const all=series.flatMap(s=>s.v.filter(v=>v!=null));
 if(!all.length)return"";let mn=Math.min(...all),mx=Math.max(...all);const pad=(mx-mn)*.08||.5;mn-=pad;mx+=pad;
 const X=i=>L+i/(x.length-1)*(W-L-R),Y=v=>T+(1-(v-mn)/(mx-mn))*(H-T-B);
 const ticks=[0,1,2,3,4].map(i=>mn+(mx-mn)*i/4);
 let g=ticks.map(t=>`<line x1="${L}" x2="${W-R}" y1="${Y(t)}" y2="${Y(t)}" stroke="var(--line)"/><text x="${L-8}" y="${Y(t)+4}" text-anchor="end" font-size="11" fill="var(--mute)">${t.toFixed(1)}${unit}</text>`).join("");
 const xi=[0,Math.floor((x.length-1)/2),x.length-1];g+=xi.map(i=>`<text x="${X(i)}" y="${H-8}" text-anchor="${i==0?'start':i==x.length-1?'end':'middle'}" font-size="11" fill="var(--mute)">${x[i]}</text>`).join("");
 series.forEach(s=>{let d="",pen=false;s.v.forEach((v,i)=>{if(v==null){pen=false;return;}d+=(pen?"L":"M")+X(i).toFixed(1)+","+Y(v).toFixed(1);pen=true;});
  g+=`<path d="${d}" fill="none" stroke="${s.c}" stroke-width="${s.w||2.2}" ${s.dash?'stroke-dasharray="5 4"':''} stroke-linejoin="round"/>`;
  const li=s.v.map((v,i)=>[v,i]).filter(p=>p[0]!=null).pop();if(li)g+=`<circle cx="${X(li[1])}" cy="${Y(li[0])}" r="3.5" fill="${s.c}"/>`;});
 return `<div class="legend">${series.map(s=>`<span><i style="background:${s.c}"></i>${s.n}</span>`).join("")}</div><svg class="chart" viewBox="0 0 ${W} ${H}">${g}</svg>`;}
}catch(e){fail('Grafici',null,e);}

