/* ---------- 13e_selettore.js - v9.247 SELETTORE DEL MERCATO DAL GRAFICO (Ya, 05/12/2026: "come su TradingView:
   clicco su Bitcoin e cambio mercato senza uscire; scrivendo EU esce euro-dollaro") ----------
   - Si apre toccando il NOME dello strumento nella scheda del grafico (#tvtitolo .pair) o, a schermo intero, il nome in
     alto a sinistra (.vfc-nome). Con il grafico aperto basta anche iniziare a scrivere una lettera sulla tastiera.
   - Elenco = tutti i mercati che hanno un grafico nel terminale: strumenti del Report COT (D.assets), coppie Forex
     (D.pairs) e criptovalute (D.crypto.monete, senza doppioni con Bitcoin ed Ether del COT).
   - Ogni riga dice PRIMA del clic con quale grafico si apre: "EdgeValor" (candele nostre: chiaveCandele(spec) le trova)
     oppure "TradingView" (grafico incorporato). Il mercato aperto ora e' segnato "In uso".
   - Ricerca: ogni parola scritta deve comparire nel nome, nella sigla o nella coppia ("eu" -> EUR/USD, EUR/GBP...);
     prima i risultati che iniziano con il testo. Frecce su/giu', Invio per aprire, Esc per chiudere.
   DEBUG: F12 -> Console -> ebSelettore.apri("eu") */
(function(){try{
 const GRUPPI=["Forex","Valute","Indici azionari","Tassi USA","Metalli","Energia","Cereali","Soft","Bestiame","Crypto"];
 // nome della valuta (EUR -> Euro) per la riga delle coppie
 const nv=k=>String(((D.assets||{})[k]||{}).it||k).replace(/\s*\(.*\)$/,"");
 let U=null;
 function universo(){if(U)return U;const L=[],chiavi=new Set();
  Object.values(D.assets||{}).forEach(a=>{if(!a||!a.key||a.key=="USD"||a.composite)return;chiavi.add(a.key);
   L.push({spec:"a:"+a.key,nome:a.it||a.name||a.key,sotto:(a.name&&a.name!=a.it?a.name+" · ":"")+a.key,gruppo:a.group||"Altro"});});
  (D.pairs||[]).forEach(p=>{if(!p||!p.pair)return;const c=p.pair;
   L.push({spec:"p:"+c,nome:c.slice(0,3)+"/"+c.slice(3),sotto:nv(p.base)+" / "+nv(p.quote),gruppo:"Forex"});});
  (((D.crypto||{}).monete)||[]).forEach(m=>{if(!m||!m.s||chiavi.has(m.s))return;
   L.push({spec:"c:"+m.s,nome:m.n||m.s,sotto:m.s+(m.cat?" · "+m.cat:""),gruppo:"Crypto"});});
  L.forEach(x=>{let k=null;try{k=typeof chiaveCandele=="function"?chiaveCandele(x.spec):null;}catch(_){}
   x.nostro=!!k;x.cerca=(x.nome+" "+x.sotto+" "+x.spec.slice(2)+" "+x.nome.replace("/","")).toLowerCase();});
  return U=L;}
 let M=null,sel=0,vis=[];
 function righe(q){const par=q.trim().toLowerCase().split(/\s+/).filter(Boolean),att=window.TV&&TV.spec;
  vis=universo().filter(x=>par.every(w=>x.cerca.includes(w)));
  if(par.length){const q0=par.join("");vis.sort((a,b)=>{const sa=a.nome.toLowerCase().replace("/","").startsWith(q0)||a.spec.slice(2).toLowerCase().startsWith(q0)?0:1,
   sb=b.nome.toLowerCase().replace("/","").startsWith(q0)||b.spec.slice(2).toLowerCase().startsWith(q0)?0:1;return sa-sb||a.nome.length-b.nome.length;});}
  else vis.sort((a,b)=>GRUPPI.indexOf(a.gruppo)-GRUPPI.indexOf(b.gruppo));
  const box=M.querySelector(".msel-l");sel=0;
  if(!vis.length){box.innerHTML=`<div class="msel-v">${T("Nessun mercato trovato")}</div>`;return;}
  let gr="",h="";vis.forEach((x,i)=>{if(!par.length&&x.gruppo!=gr){gr=x.gruppo;h+=`<div class="msel-g">${esc(T(gr))}</div>`;}
   h+=`<button type="button" class="msel-r${i==sel?" sel":""}${x.spec==att?" ora":""}" data-i="${i}" role="option"><span class="msel-n"><b>${esc(x.nome)}</b><small>${esc(x.sotto)}</small></span>
    ${x.spec==att?`<em class="msel-ora">${T("In uso")}</em>`:""}<em class="msel-f ${x.nostro?"fev":"ftv"}">${x.nostro?"EdgeValor":"TradingView"}</em></button>`;});
  box.innerHTML=h;box.scrollTop=0;}
 function evid(){M.querySelectorAll(".msel-r").forEach(r=>{const on=+r.dataset.i==sel;r.classList.toggle("sel",on);if(on)r.scrollIntoView({block:"nearest"});});}
 function scegli(i){const x=vis[i];if(!x)return;chiudi();if(window.TV&&TV.spec==x.spec)return;
  // si chiude il grafico aperto (anche a schermo intero) e si apre il nuovo mercato nella stessa finestra
  try{if(typeof chiudiGrafico=="function")chiudiGrafico();}catch(_){}setTimeout(()=>apriGrafico(x.spec),30);}
 function chiudi(){if(!M)return;const m=M;M=null;m.classList.remove("on");document.removeEventListener("keydown",tasti,true);setTimeout(()=>m.remove(),180);}
 function tasti(e){if(!M)return;const n=vis.length;
  if(e.key=="Escape"){e.preventDefault();e.stopPropagation();chiudi();return;}
  if(e.key=="ArrowDown"&&n){e.preventDefault();sel=(sel+1)%n;evid();}
  else if(e.key=="ArrowUp"&&n){e.preventDefault();sel=(sel-1+n)%n;evid();}
  else if(e.key=="Enter"&&n){e.preventDefault();scegli(sel);}}
 function apri(testo){if(M)return;
  M=document.createElement("div");M.className="msel";
  M.innerHTML=`<div class="msel-box" role="dialog" aria-modal="true" aria-label="${T("Cambia mercato")}">
   <div class="msel-t"><b>${T("Cambia mercato")}</b><button type="button" class="msel-x" aria-label="${T("Chiudi")}">&#x2715;</button></div>
   <label class="msel-c"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>
    <input type="search" placeholder="${T("Cerca: EUR, oro, S&P 500, Ether…")}" autocomplete="off" spellcheck="false" aria-label="${T("Cerca un mercato")}"></label>
   <div class="msel-leg"><span><i class="msel-p pa"></i>EdgeValor: ${T("candele, COT e indicatori del terminale")}</span><span><i class="msel-p pb"></i>TradingView: ${T("grafico incorporato")}</span></div>
   <div class="msel-l" role="listbox"></div></div>`;
  document.body.appendChild(M);requestAnimationFrame(()=>M&&M.classList.add("on"));
  const inp=M.querySelector("input");inp.value=testo||"";righe(inp.value);
  inp.addEventListener("input",()=>righe(inp.value));
  M.addEventListener("click",e=>{if(e.target==M||e.target.closest(".msel-x")){chiudi();return;}
   const r=e.target.closest(".msel-r");if(r)scegli(+r.dataset.i);});
  M.addEventListener("pointermove",e=>{const r=e.target.closest(".msel-r");if(r&&e.pointerType=="mouse"&&+r.dataset.i!=sel){sel=+r.dataset.i;evid();}});
  document.addEventListener("keydown",tasti,true);
  // sul telefono la tastiera si apre solo se si arriva scrivendo; altrimenti si scorre l'elenco
  if(testo||!matchMedia("(pointer:coarse)").matches)setTimeout(()=>{inp.focus();const l=inp.value.length;inp.setSelectionRange(l,l);},40);}
 // aperture: tocco sul nome dello strumento (scheda o schermo intero)
 document.addEventListener("click",e=>{const t=e.target.closest&&e.target.closest("#tvtitolo .pair,.vfc-nome:not(.vfc-nfix)");if(!t)return;
  if(typeof EB_PREMIUM!="undefined"&&!EB_PREMIUM)return;e.preventDefault();e.stopPropagation();apri("");},true);
 // con il grafico aperto, una lettera o un numero scritto (fuori dai campi) apre il selettore con quel testo
 document.addEventListener("keydown",e=>{if(M||e.ctrlKey||e.metaKey||e.altKey||e.key.length!=1||!/[a-z0-9&]/i.test(e.key))return;
  const m=document.getElementById("tvmodal");if(!m||m.hidden)return;const a=e.target;
  if(a&&(a.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)))return;
  if(document.querySelector(".vfc-pop:not([hidden]),.vfc-fz,.cmodal"))return;
  e.preventDefault();apri(e.key);});
 window.ebSelettore={apri,chiudi,universo:()=>{U=null;return universo();}};
}catch(e){console.error("[EdgeValor] selettore del mercato:",e);}})();
