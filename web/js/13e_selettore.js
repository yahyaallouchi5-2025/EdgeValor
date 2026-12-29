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
 // v9.363 UN SOLO SELETTORE PER TUTTO (Ya, 12/12/2026: "il flusso deve essere unico come su TradingView: ogni mercato
 //   che cerco me lo deve permettere, che mi trovi su CFD, Azionario o materie prime"). Nell'elenco entrano anche le
 //   AZIONI dell'Azionario (spec "z:TICKER") e il selettore si apre anche dal nome dell'azione nella sua scheda.
 //   Da un'azione si passa a un mercato (e viceversa) senza uscire: si chiude la scheda aperta e si apre l'altra.
 //   Le azioni sono piu' di mille: senza testo se ne mostrano le prime AZ_SENZA, con il testo al massimo MAX_RIGHE righe.
 const GRUPPI=["Forex","Valute","Indici azionari","Tassi USA","Metalli","Energia","Cereali","Soft","Bestiame","Crypto","Azioni"];
 const AZ_SENZA=12,MAX_RIGHE=120;
 let AZ=null,azChiesto=null;
 // elenco delle azioni: quello gia' caricato dall'Azionario (window.__azioni) oppure l'indice letto qui una volta sola
 function azioni(){if(AZ)return Promise.resolve(AZ);
  const fatto=d=>{AZ=((d&&d.titoli)||[]).filter(t=>t&&t.t&&t.n).map(t=>({spec:"z:"+t.t,nome:t.n,sotto:t.t+(t.s?" · "+t.s:""),gruppo:"Azioni",nostro:true,
    cerca:(t.n+" "+t.t+" "+(t.s||"")).toLowerCase()}));console.log("[EdgeValor] selettore: "+AZ.length+" azioni nell'elenco");U=null;return AZ;};
  if(window.__azioni)return Promise.resolve(fatto(window.__azioni));
  if(!azChiesto)azChiesto=ebElencoAz()
   .then(j=>window.ebPrem&&ebPrem.apri?ebPrem.apri(j):j).then(fatto).catch(e=>{console.warn("[EdgeValor] selettore: elenco azioni non letto",e);azChiesto=null;return [];});
  return azChiesto;}
 const azAperta=()=>{const o=document.querySelector(".azdett.on");return o&&o.dataset.tit?"z:"+o.dataset.tit:null;};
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
  if(AZ)L.push(...AZ);
  return U=L;}
 let M=null,sel=0,vis=[];
 function righe(q){const par=q.trim().toLowerCase().split(/\s+/).filter(Boolean),att=azAperta()||(window.TV&&TV.spec);
  vis=universo().filter(x=>par.every(w=>x.cerca.includes(w)));
  if(par.length){const q0=par.join("");vis.sort((a,b)=>{const sa=a.nome.toLowerCase().replace("/","").startsWith(q0)||a.spec.slice(2).toLowerCase().startsWith(q0)?0:1,
   sb=b.nome.toLowerCase().replace("/","").startsWith(q0)||b.spec.slice(2).toLowerCase().startsWith(q0)?0:1;return sa-sb||a.nome.length-b.nome.length;});}
  else vis.sort((a,b)=>GRUPPI.indexOf(a.gruppo)-GRUPPI.indexOf(b.gruppo));
  // v9.363 azioni: senza testo solo le prime (piu' l'azione aperta), con il testo al massimo MAX_RIGHE righe in tutto
  const nAz=vis.filter(x=>x.gruppo=="Azioni").length;let tagliate=0;
  if(!par.length){let k=0;vis=vis.filter(x=>x.gruppo!="Azioni"||x.spec==att||k++<AZ_SENZA);tagliate=nAz-vis.filter(x=>x.gruppo=="Azioni").length;}
  else if(vis.length>MAX_RIGHE){tagliate=vis.length-MAX_RIGHE;vis=vis.slice(0,MAX_RIGHE);}
  const box=M.querySelector(".msel-l");sel=0;
  if(!vis.length){box.innerHTML=`<div class="msel-v">${T("Nessun mercato trovato")}</div>`;return;}
  let gr="",h="";vis.forEach((x,i)=>{if(!par.length&&x.gruppo!=gr){gr=x.gruppo;h+=`<div class="msel-g">${esc(T(gr))}</div>`;}
   h+=`<button type="button" class="msel-r${i==sel?" sel":""}${x.spec==att?" ora":""}" data-i="${i}" role="option"><span class="msel-n"><b>${esc(x.nome)}</b><small>${esc(x.sotto)}</small></span>
    ${x.spec==att?`<em class="msel-ora">${T("In uso")}</em>`:""}<em class="msel-f ${x.nostro?"fev":"ftv"}">${x.nostro?"EdgeValor":"TradingView"}</em></button>`;});
  if(tagliate>0)h+=`<div class="msel-v msel-altri">${par.length?T("Altri # risultati: scrivi qualche lettera in più").replace("#",tagliate):T("Altre # azioni: scrivi il nome o la sigla").replace("#",tagliate)}</div>`;
  box.innerHTML=h;box.scrollTop=0;}
 function evid(){M.querySelectorAll(".msel-r").forEach(r=>{const on=+r.dataset.i==sel;r.classList.toggle("sel",on);if(on)r.scrollIntoView({block:"nearest"});});}
 function scegli(i){const x=vis[i];if(!x)return;chiudi();const az=azAperta();if((az||(window.TV&&TV.spec))==x.spec)return;
  console.log("[EdgeValor] selettore: da",az||(window.TV&&TV.spec)||"-","a",x.spec);
  // si chiude quello che e' aperto (grafico di un mercato, anche a schermo intero, oppure scheda di un'azione) e si apre il nuovo
  const mod=document.getElementById("tvmodal"),graficoAperto=!!(mod&&!mod.hidden);
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
  // v9.365 SCHERMO INTERO (Ya, 12/12/2026: "esce un grafico sovrapposto a quello precedente"): prima si esce dallo schermo
  //   intero del grafico aperto (torna nella sua scheda e toglie la sua voce dalla cronologia), poi si cambia mercato e,
  //   quando il grafico nuovo e' pronto, si rientra a schermo intero: come su TradingView non si esce dalla vista.
  const pieni=[...document.querySelectorAll("body>.vfc-full")],eraPieno=pieni.length>0;
  pieni.forEach(w=>{try{w._esciPieno?w._esciPieno():w.remove();}catch(_){w.remove();}});
  const dopo=eraPieno?170:0;                           // il tempo che serve alla cronologia per tornare indietro di una voce
  const rientra=dove=>{if(!eraPieno)return;let giri=0;const vecchi=new Set(document.querySelectorAll(".vfc-w"));
   const tic=setInterval(()=>{const w=[...document.querySelectorAll(dove+" .vfc-w")].find(v=>!vecchi.has(v)),b=w&&w.querySelector("[data-f]");
    if(b&&w.querySelector("svg")){clearInterval(tic);if(!document.querySelector("body>.vfc-full"))b.click();}
    else if(++giri>50)clearInterval(tic);},160);};
  if(x.spec[0]=="z"){                                   // verso un'azione
   setTimeout(()=>{try{if(graficoAperto&&typeof chiudiGrafico=="function")chiudiGrafico();}catch(_){}
    setTimeout(()=>{window.ebApriTitolo&&ebApriTitolo(x.spec.slice(2));rientra(".azdett.on");},graficoAperto?60:0);},dopo);return;}
  if(az){setTimeout(()=>{const b=document.querySelector(".azdett.on .azx");if(b)b.click();                 // da un'azione a un mercato
    setTimeout(()=>{apriGrafico(x.spec);rientra("#tvmodal");},220);},dopo);return;}
  setTimeout(()=>{try{if(typeof chiudiGrafico=="function")chiudiGrafico();}catch(_){}setTimeout(()=>{apriGrafico(x.spec);rientra("#tvmodal");},30);},dopo);}
 // v9.680 (Ya, 29/12/2026, iPhone: "devo premere la spunta della tastiera per vedere il risultato in basso") TASTIERA DEL
 //   TELEFONO: la finestra e' ancorata in basso e la tastiera le si apriva SOPRA, coprendo l'elenco (su iPhone la pagina
 //   non si accorcia quando esce la tastiera: si accorcia solo la "parte visibile", window.visualViewport).
 //   Rimedio: il fondo scuro che contiene la finestra prende posizione e altezza della parte visibile; la finestra resta
 //   ancorata al suo bordo basso, cioe' appena sopra la tastiera, e l'elenco scorre nello spazio che rimane.
 //   Si aggiorna a ogni cambio (tastiera che esce o rientra, rotazione). Su computer visualViewport coincide con la
 //   finestra: non cambia nulla. DEBUG (F12): ebSelettore.vista() = {alto, altezza} applicati adesso.
 let VV=null;
 function vista(){const v=window.visualViewport;if(!M||!v)return null;
  M.style.top=Math.max(0,v.offsetTop)+"px";M.style.bottom="auto";M.style.height=v.height+"px";
  return {alto:Math.round(v.offsetTop),altezza:Math.round(v.height)};}
 function ascoltaVista(si){const v=window.visualViewport;if(!v)return;
  if(si&&!VV){VV=()=>{const q=vista();if(q)console.log("[EdgeValor] cambia mercato: parte visibile",q.altezza,"px da",q.alto);};v.addEventListener("resize",VV);v.addEventListener("scroll",VV);}
  else if(!si&&VV){v.removeEventListener("resize",VV);v.removeEventListener("scroll",VV);VV=null;}}
 function chiudi(){if(!M)return;const m=M;M=null;m.classList.remove("on");document.removeEventListener("keydown",tasti,true);ascoltaVista(false);setTimeout(()=>m.remove(),180);}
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
    <input type="search" placeholder="${T("Cerca: EUR, oro, S&P 500, Apple…")}" autocomplete="off" spellcheck="false" aria-label="${T("Cerca un mercato")}"></label>
   <div class="msel-leg"><span><i class="msel-p pa"></i>EdgeValor: ${T("candele, COT e indicatori del terminale")}</span><span><i class="msel-p pb"></i>TradingView: ${T("grafico incorporato")}</span></div>
   <div class="msel-l" role="listbox"></div></div>`;
  document.body.appendChild(M);requestAnimationFrame(()=>M&&M.classList.add("on"));
  vista();ascoltaVista(true);                                        // v9.680 la finestra segue la parte visibile (tastiera del telefono)
  const inp=M.querySelector("input");inp.value=testo||"";righe(inp.value);
  azioni().then(()=>{if(M&&M.contains(inp))righe(inp.value);});      // v9.363 le azioni entrano nell'elenco appena lette
  inp.addEventListener("input",()=>righe(inp.value));
  M.addEventListener("click",e=>{if(e.target==M||e.target.closest(".msel-x")){chiudi();return;}
   const r=e.target.closest(".msel-r");if(r)scegli(+r.dataset.i);});
  M.addEventListener("pointermove",e=>{const r=e.target.closest(".msel-r");if(r&&e.pointerType=="mouse"&&+r.dataset.i!=sel){sel=+r.dataset.i;evid();}});
  document.addEventListener("keydown",tasti,true);
  // sul telefono la tastiera si apre solo se si arriva scrivendo; altrimenti si scorre l'elenco
  if(testo||!matchMedia("(pointer:coarse)").matches)setTimeout(()=>{inp.focus();const l=inp.value.length;inp.setSelectionRange(l,l);},40);}
 // aperture: tocco sul nome dello strumento (scheda o schermo intero)
 document.addEventListener("click",e=>{const t=e.target.closest&&e.target.closest("#tvtitolo .pair,.vfc-nome,.azbt-sel");if(!t)return;
  if(t.closest(".vfc-idea"))return;                                  // v9.542 vista dell'idea: il simbolo dell'autore non si cambia
  if(typeof EB_PREMIUM!="undefined"&&!EB_PREMIUM)return;e.preventDefault();e.stopPropagation();apri("");},true);
 document.addEventListener("keydown",e=>{if((e.key=="Enter"||e.key==" ")&&e.target&&e.target.classList&&e.target.classList.contains("azbt-sel")){e.preventDefault();apri("");}});
 // con il grafico aperto, una lettera o un numero scritto (fuori dai campi) apre il selettore con quel testo
 document.addEventListener("keydown",e=>{if(M||e.ctrlKey||e.metaKey||e.altKey||e.key.length!=1||!/[a-z0-9&]/i.test(e.key))return;
  const m=document.getElementById("tvmodal");if((!m||m.hidden)&&!azAperta())return;const a=e.target;
  if(typeof EB_PREMIUM!="undefined"&&!EB_PREMIUM)return;
  if(a&&(a.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)))return;
  if(document.querySelector(".vfc-pop:not([hidden]),.vfc-fz,.cmodal"))return;
  e.preventDefault();apri(e.key);});
 window.ebSelettore={apri,chiudi,vista,universo:()=>{U=null;return universo();}};
}catch(e){console.error("[EdgeValor] selettore del mercato:",e);}})();
