/* ---------- v9.705 TELEFONO IN "SITO DESKTOP" (Ya, 30/12/2026: un collega su Android vedeva il terminale come su un computer, minuscolo) ----------
   Con "Sito desktop" attivo Chrome ignora la larghezza del telefono e disegna la pagina larga come su un computer; l'app installata eredita la scelta.
   Dalla pagina non si puo' spegnere: qui ce ne accorgiamo (schermo da telefono, pagina molto piu' larga, dito) e diciamo dove si toglie.
   I testi crescono in proporzione, altrimenti sarebbero minuscoli come il resto. Una volta chiuso non torna per 7 giorni.
   DEBUG (F12): ebSitoDesktop() lo mostra comunque */
(function(){try{
 const L=(i,e)=>typeof EB_LANG!="undefined"&&EB_LANG=="en"?e:i,K="ebSitoDesktop";
 const telefono=()=>Math.min(screen.width,screen.height)<600&&navigator.maxTouchPoints>0&&innerWidth>innerHeight*.3&&innerWidth>screen.width*1.6&&innerHeight>innerWidth;
 function mostra(){if(document.querySelector(".sdavv"))return;const k=Math.max(1,Math.min(3.2,innerWidth/Math.max(320,Math.min(screen.width,screen.height)))),d=document.createElement("div");d.className="sdavv";d.setAttribute("role","status");d.style.fontSize=(15*k).toFixed(1)+"px";
  d.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/></svg><p><b>${L("Passa alla versione per telefono","Switch to the phone version")}</b><span>${L("In Chrome apri edgevalor.com, tocca il menu ⋮ e togli «Sito desktop». Poi riapri EdgeValor.","In Chrome open edgevalor.com, tap the ⋮ menu and untick “Desktop site”. Then reopen EdgeValor.")}</span></p><button type="button" aria-label="${L("Chiudi","Close")}">&#x2715;</button>`;
  d.querySelector("button").onclick=()=>{d.remove();try{localStorage.setItem(K,Date.now());}catch(e){}};document.body.appendChild(d);console.info("[EdgeValor] telefono in modalita' sito desktop",screen.width,innerWidth);}
 window.ebSitoDesktop=mostra;
 setTimeout(()=>{let v=0;try{v=+localStorage.getItem(K)||0;}catch(e){}if(telefono()&&Date.now()-v>6048e5)mostra();},1500);
}catch(e){console.warn("[EdgeValor] sito desktop:",e);}})();
