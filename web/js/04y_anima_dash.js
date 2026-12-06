/* ---------- 04y_anima_dash.js - v9.279 EFFETTO DI CARICAMENTO DELLA DASHBOARD (Ya, 06/12/2026) ----------
   "Mi piace quell'effetto di ricaricamento, quel micro movimento: dimostra serieta', trasmette fiducia."
   OGNI VOLTA che la Dashboard (#sig) torna visibile:
     - le card entrano con un piccolo movimento dal basso (opacita' 0 -> 1, 8 px -> 0), una dopo l'altra;
     - le linee dei grafici si disegnano da sinistra a destra (portafogli, quadro economico, minigrafici);
     - le barre (Metriche, quote, percentuali) crescono da zero fino al loro valore.
   Le card sotto lo schermo si animano quando entrano nello schermo scorrendo (una volta per ogni ritorno).
   COME: Web Animations API (el.animate): niente classi lasciate nella pagina, nessun dato toccato; se il browser non la
   supporta o il sistema chiede "riduci movimento", non succede niente. Le linee gia' in animazione (prima apertura del
   grafico dei portafogli) non vengono toccate.
   CARD = elementi della Dashboard con bordo e angoli arrotondati (>= 8 px), alti almeno 50 px, non dentro un'altra card.
   DEBUG (F12 -> Console): ebAnimaDash() rifa' l'effetto a mano. */
try{(function(){
 const sez=document.getElementById("sig");
 if(!sez||!Element.prototype.animate)return;
 const ridotto=()=>window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;
 const EASE="cubic-bezier(.22,.8,.3,1)";
 let io=null;

 // le card di primo livello della Dashboard
 function card(){
  const c=[...sez.querySelectorAll("*")].filter(e=>{if(e.offsetHeight<50||e.offsetWidth<120)return false;
   const s=getComputedStyle(e);return parseFloat(s.borderTopWidth)>0&&parseFloat(s.borderTopLeftRadius)>=8;});
  return c.filter(e=>!c.some(o=>o!==e&&o.contains(e)));}

 // animazioni dentro una card: linee che si disegnano e barre che crescono
 function dentro(el,ritardo){
  el.querySelectorAll("svg polyline, svg path").forEach(p=>{
   if(p.getAnimations&&p.getAnimations().length)return;                     // gia' in animazione (prima apertura)
   const s=getComputedStyle(p);
   let L=0;try{L=p.getTotalLength();}catch(e){}
   // aree sfumate e linee tratteggiate (es. S&P 500): compaiono piano mentre le linee piene si disegnano
   if(s.fill!="none"&&s.fill!="transparent"||s.stroke=="none"||(s.strokeDasharray&&s.strokeDasharray!="none")||L<40){
    if(L>=40||s.fill!="none")p.animate([{opacity:0},{opacity:1}],{duration:700,delay:ritardo+450,easing:"ease-out",fill:"backwards"});
    return;}
   p.animate([{strokeDasharray:`${L} ${L}`,strokeDashoffset:L},{strokeDasharray:`${L} ${L}`,strokeDashoffset:0}],
    {duration:1000,delay:ritardo+120,easing:EASE,fill:"backwards"});});
  // barre: elemento con larghezza in % dentro un binario (non i riquadri bloccati di Basic)
  el.querySelectorAll("[style*='width']").forEach(b=>{
   if(!/%\s*$/.test(b.style.width)||b.closest(".plk")||b.offsetWidth<2)return;
   b.animate([{transform:"scaleX(0)",transformOrigin:"left center"},{transform:"scaleX(1)",transformOrigin:"left center"}],
    {duration:800,delay:ritardo+180,easing:EASE,fill:"backwards"});});}

 function entra(el,i){
  const r=Math.min(i,6)*70;                                                  // una dopo l'altra, al massimo ~0,4 s
  el.animate([{opacity:0,transform:"translateY(8px)"},{opacity:1,transform:"none"}],{duration:520,delay:r,easing:EASE,fill:"backwards"});
  dentro(el,r);}

 function anima(){
  if(ridotto()||!sez.classList.contains("on"))return;
  if(io)io.disconnect();
  const C=card(),H=innerHeight;let k=0;
  const sotto=[];
  C.forEach(el=>{const t=el.getBoundingClientRect().top;if(t<H)entra(el,k++);else sotto.push(el);});
  // quelle sotto lo schermo: quando ci si arriva scorrendo
  if(sotto.length&&window.IntersectionObserver){
   io=new IntersectionObserver(es=>{let j=0;es.forEach(e=>{if(e.isIntersecting){io.unobserve(e.target);entra(e.target,j++);}});},{rootMargin:"0px 0px -40px 0px"});
   sotto.forEach(el=>io.observe(el));}}
 window.ebAnimaDash=anima;

 // ogni volta che la Dashboard torna visibile (classe "on" aggiunta dalla navigazione)
 let era=sez.classList.contains("on");
 new MutationObserver(()=>{const ora=sez.classList.contains("on");if(ora&&!era)requestAnimationFrame(()=>requestAnimationFrame(anima));era=ora;})
  .observe(sez,{attributes:true,attributeFilter:["class"]});
 // prima apertura: quando la pagina ha finito di disegnare le card
 if(era)setTimeout(anima,350);
})();}catch(e){console.warn("[EdgeValor] effetto dashboard",e);}
