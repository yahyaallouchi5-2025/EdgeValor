/* ---------- v9.213 LARGHEZZA DELLA BARRA LATERALE (Ya, 05/12/2026: "il cursore per allargarla o restringerla come su
   MetaTrader") ----------
   Solo PC (finestra oltre 900 px) e solo a barra aperta (non "ridotta" a icone): una maniglia sottile sul bordo destro
   della barra. Trascina = cambia la larghezza (da 240 a 480 px); doppio clic = torna a quella predefinita (304 px).
   La scelta resta in questo browser ("ebSideW"). La larghezza e' la variabile CSS --sidew su <html> (stile.css).
   Tastiera: con la maniglia a fuoco, frecce sinistra/destra = 16 px. Mai bloccante: se qualcosa manca non fa nulla. */
(function(){try{
 const side=document.getElementById("side");if(!side)return;
 const MIN=240,MAX=480,PRED=304,h=document.documentElement;
 const limiti=w=>Math.max(MIN,Math.min(MAX,Math.min(Math.round(w),Math.round(innerWidth*.45))));
 const applica=w=>{if(w==null||w==PRED)h.style.removeProperty("--sidew");else h.style.setProperty("--sidew",w+"px");man.setAttribute("aria-valuenow",w==null?PRED:w);};
 const man=document.createElement("div");man.className="sresize";man.tabIndex=0;
 man.setAttribute("role","separator");man.setAttribute("aria-orientation","vertical");man.setAttribute("aria-label","Larghezza della barra laterale");
 man.setAttribute("aria-valuemin",MIN);man.setAttribute("aria-valuemax",MAX);man.title="Trascina per allargare o restringere · doppio clic: larghezza predefinita";
 document.body.appendChild(man);
 let W=null;try{const v=parseInt(localStorage.getItem("ebSideW"),10);if(v>=MIN&&v<=MAX)W=v;}catch(_){}
 applica(W==null?null:limiti(W));
 const salva=()=>{try{if(W==null||W==PRED)localStorage.removeItem("ebSideW");else localStorage.setItem("ebSideW",W);}catch(_){}
  dispatchEvent(new Event("resize"));};                       // grafici e tabelle si ridisegnano sulla nuova larghezza
 let giu=false,raf=0;
 man.addEventListener("pointerdown",e=>{if(e.button)return;giu=true;man.setPointerCapture(e.pointerId);h.classList.add("sidrag");e.preventDefault();});
 man.addEventListener("pointermove",e=>{if(!giu)return;W=limiti(e.clientX-side.getBoundingClientRect().left);
  if(!raf)raf=requestAnimationFrame(()=>{raf=0;applica(W);});});
 const fine=()=>{if(!giu)return;giu=false;h.classList.remove("sidrag");applica(W);salva();};
 man.addEventListener("pointerup",fine);man.addEventListener("pointercancel",fine);man.addEventListener("lostpointercapture",fine);
 man.addEventListener("dblclick",()=>{W=null;applica(null);salva();});
 man.addEventListener("keydown",e=>{const d=e.key=="ArrowRight"?16:e.key=="ArrowLeft"?-16:0;if(!d)return;e.preventDefault();
  W=limiti((W==null?PRED:W)+d);applica(W);salva();});
 // finestra ristretta: la barra non supera mai il 45% della finestra
 addEventListener("resize",()=>{if(W!=null&&!giu){const w=limiti(W);if(w!=W){W=w;applica(W);}}});
}catch(e){console.warn("[EdgeValor] larghezza barra",e);}})();
