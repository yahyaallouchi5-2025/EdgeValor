/* v9.266 AUTO-ADATTAMENTO ALLO SCHERMO (Ya, 06/12/2026: "su iPhone la scheda si apriva rimpicciolita; integra un
   controllo che misura la larghezza e adatta la pagina allo schermo").
   COME FUNZIONA
   - All'apertura, alla rotazione/ridimensionamento e dopo ogni ridisegno della pagina (cambio di scheda, filtri...)
     si confronta la larghezza del contenuto con quella dello schermo (scrollWidth contro clientWidth).
   - Se qualcosa esce, si cerca l'elemento COLPEVOLE: quello che sporge oltre il bordo destro mentre il suo contenitore
     sta dentro lo schermo. Non si toccano: elementi fissi, nascosti, dentro un contenitore che scorre di lato per
     scelta (tabelle .tablewrap, linguette che scorrono) o tagliato da un contenitore con overflow nascosto.
   - Al colpevole si aggiunge la classe "ev-adatta" (stile.css): puo' restringersi e andare a capo. Fino a 3 passaggi.
   - Se dopo 3 passaggi la pagina e' ancora piu' larga dello schermo, ultima difesa: "ev-taglia" su <html> taglia la
     parte in eccesso (overflow-x: clip, non rompe gli elementi sticky) cosi' il telefono non rimpicciolisce la pagina.
   - Ogni correzione e' annotata in window.__adatta (e nella console) per sistemarla poi alla radice nel CSS.
   DEBUG: F12 -> Console -> window.__adatta (elenco delle correzioni); window.ebAdatta() rilancia il controllo. */
window.__adatta=[];
(function(){try{
 const SCORRE=".tablewrap,.hscroll,[data-scorre],.vfswitch,.pvista,.nav,#nav,.tvwrap,#tvmodal";
 const W=()=>document.documentElement.clientWidth;
 const largo=()=>document.documentElement.scrollWidth>W()+1;
 // descrizione breve dell'elemento per il registro (tag, classi, inizio del testo)
 const descr=e=>e.tagName.toLowerCase()+(e.id?"#"+e.id:"")+(typeof e.className=="string"&&e.className.trim()?"."+e.className.trim().split(/\s+/).slice(0,3).join("."):"")+
  " ["+(e.textContent||"").trim().slice(0,30)+"]";
 // vero se un antenato taglia il contenuto (overflow non visibile) e sta dentro lo schermo: l'elemento non allarga la pagina
 function tagliato(e,w){for(let a=e.parentElement;a&&a!==document.body;a=a.parentElement){const cs=getComputedStyle(a);
   if(cs.overflowX!="visible"&&a.getBoundingClientRect().right<=w+1)return true;}return false;}
 function colpevoli(){const w=W(),out=[];
  for(const e of document.body.querySelectorAll("*")){
   if(e.closest("svg")&&e.tagName.toLowerCase()!="svg")continue;        // dentro un grafico: si guarda solo l'svg
   const r=e.getBoundingClientRect();if(!r.width||r.right<=w+1)continue;
   if(e.closest(SCORRE)&&!e.matches(SCORRE))continue;                    // tabelle e linguette che scorrono per scelta
   const cs=getComputedStyle(e);if(cs.position=="fixed"||cs.visibility=="hidden"||cs.display=="none")continue;
   if(e.closest("[hidden],[aria-hidden=true]"))continue;
   const d=e.closest("details:not([open])");if(d&&!e.closest("summary")&&e!==d)continue;   // testo di un (i) chiuso
   const p=e.parentElement,pr=p&&p.getBoundingClientRect();
   if(p&&p!==document.body&&pr.right>w+1)continue;                       // sporge anche il contenitore: si corregge lui
   if(tagliato(e,w))continue;
   out.push(e);}
  return out;}
 let passi=0,timer=null;
 function controlla(){timer=null;if(!largo()){passi=0;return;}
  const c=colpevoli();
  c.forEach(e=>{if(e.classList.contains("ev-adatta"))return;e.classList.add("ev-adatta");
   const v={quando:new Date().toISOString().slice(0,19),schermo:W(),elemento:descr(e)};window.__adatta.push(v);
   console.info("[EdgeValor] adattato allo schermo:",v.elemento);});
  if(largo()&&++passi<3){timer=setTimeout(controlla,60);return;}
  if(largo()&&!document.documentElement.classList.contains("ev-taglia")){
   document.documentElement.classList.add("ev-taglia");
   window.__adatta.push({quando:new Date().toISOString().slice(0,19),schermo:W(),elemento:"pagina: taglio di sicurezza"});}
  passi=0;}
 const pianifica=()=>{if(!timer)timer=setTimeout(controlla,350);};
 window.ebAdatta=()=>{passi=0;controlla();return window.__adatta;};
 addEventListener("load",pianifica);addEventListener("resize",pianifica);addEventListener("orientationchange",pianifica);
 document.addEventListener("DOMContentLoaded",()=>{pianifica();
  // ridisegni della pagina (cambio di scheda, filtri): un controllo leggero dopo che il DOM si e' fermato
  new MutationObserver(pianifica).observe(document.body,{childList:true,subtree:true});});
}catch(e){console.warn("[EdgeValor] adatta",e);}})();
