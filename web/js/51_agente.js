/* ---------- 51_agente.js - v9.700 AGENTE EDGEVALOR: il pulsante, la bolla e il caricamento ----------
   Nella pagina c'e' SOLO questo file: il resto (conversazione, conoscenza, rete neurale) sta in file separati che si
   scaricano quando servono (cot_radar/agente.py), cosi' il terminale si apre veloce come prima.
     1) a pagina pronta e ferma: conversazione + conoscenza (circa 250 KB compressi; la rete neurale, piu' pesante, si scarica alla prima domanda) -> l'agente puo' dare la sua nota;
     2) alla prima apertura: la rete neurale che capisce le domande.
   DOVE SI APRE: computer = pulsante "Agente" accanto alla ricerca, e la voce "Chiedi all'Agente" sotto i risultati della
   ricerca; telefono = bolla in basso a destra, che si nasconde mentre si scorre verso il basso e torna scorrendo verso l'alto.
   Sul telefono la bolla prende il posto della stellina delle Novita' (il numero resta sulla bolla; le Novita' sono nel menu).
   DEBUG (F12): ebAgenteApri("com'è messo l'oro?") */
try{(function(){
 const tag=document.getElementById("ebapp"),V=tag&&tag.getAttribute("data-agente");if(!V)return;         // versione senza i file dell'agente (PC, prove)
 const h=document.documentElement,EN=EB_LANG=="en",L=(i,e)=>EN?e:i,pc=matchMedia("(min-width:901px)");
 const EV='<span class="agv" aria-hidden="true"><svg viewBox="0 0 40 40"><g style="stroke:url(#agvg)"><circle class="agr" cx="20" cy="20" r="18.2"/><path d="M11 13.2h8M11 20h6.6M11 26.8h8M11 13.2v13.6M20.6 13.2l5.2 13.6 5-13.6"/></g></svg></span>';
 // la sfumatura del marchio sta in un disegno sempre presente: dentro un elemento nascosto il browser non la userebbe
 document.body.insertAdjacentHTML("beforeend",'<svg style="position:absolute;width:0;height:0" aria-hidden="true"><defs><linearGradient id="agvg" gradientUnits="userSpaceOnUse" x1="2" y1="2" x2="38" y2="38"><stop offset="0" stop-color="#35e0c8"/><stop offset="1" stop-color="#5b8cff"/></linearGradient></defs></svg>');
 const u=n=>n+"?v="+V;
 let base=null,rete=null;
 let cod=null,sti=null,ko=0;const script=src=>cod||(cod=new Promise((si,no)=>{const s=document.createElement("script");s.src=src;s.async=true;s.onload=()=>{if(window.ebAgente&&ebAgente.apri)return si();cod=null;s.remove();no(new Error("agente.js non letto da questo browser"));};s.onerror=()=>{cod=null;s.remove();no(new Error("file non scaricato: "+src));};document.head.appendChild(s);}));
 const stile=()=>sti||(sti=new Promise((si,no)=>{const l=document.createElement("link");l.rel="stylesheet";l.href=u("agente.css");l.onload=si;l.onerror=()=>{sti=null;l.remove();no(new Error("stile non scaricato"));};document.head.appendChild(l);}));
 const json=n=>fetch(u(n)).then(r=>{if(!r.ok)throw new Error(n+" "+r.status);return r.json();});
 // conversazione e conoscenza; in caso di errore si riprova alla richiesta dopo
 function prepara(){return base||(base=Promise.all([json("agente_sapere.json"),stile(),script(u("agente.js"))]).then(([k])=>{EB_AGENTE.conoscenza(k);lezioni();return true;}).catch(e=>{base=null;ko++;throw e;}));}
 // le lezioni confermate dal fondatore (Registro, riquadro "Agente"): una lettura al giorno, tenuta su questo dispositivo
 function lezioni(){const K="ebAgenteLezTutti",g=new Date().toLocaleDateString("en-CA");let v=null;try{v=JSON.parse(localStorage.getItem(K));}catch(e){}if(v&&Array.isArray(v.L))EB_AGENTE.co.impara(v.L);
  if(v&&v.g==g||!window.ebAccount||!ebAccount.rpc)return;ebAccount.rpc("agente_lezioni").then(L=>{if(!Array.isArray(L))return;EB_AGENTE.co.impara(L);try{localStorage.setItem(K,JSON.stringify({g,L}));}catch(e){}}).catch(e=>console.info("[EdgeValor] agente: lezioni non lette",e.message));}
 function capire(){return rete||(rete=prepara().then(()=>json("agente_rete.json")).then(m=>{EB_AGENTE.carica(m);return true;}).catch(e=>{rete=null;throw e;}));}
 async function apri(q){[btn,bolla].forEach(b=>b&&b.classList.add("pensa"));try{await prepara();ebAgente.apri(typeof q=="string"?q:undefined);capire().catch(e=>console.info("[EdgeValor] agente: rete neurale alla prossima domanda",e.message));}
  catch(e){console.error("[EdgeValor] agente non caricato:",e);try{window.ebErrore&&ebErrore("Agente non caricato",e);}catch(_){}
   avviso(L("L'Agente non si è caricato: controlla la connessione e riprova","The Agent did not load: check your connection and try again"));}
  finally{[btn,bolla].forEach(b=>b&&b.classList.remove("pensa"));}}
 window.ebAgenteApri=apri;window.ebAgenteCapire=capire;
 // messaggio breve in basso (non esiste un avviso comune a tutto il terminale)
 function avviso(t){const d=document.createElement("div");d.setAttribute("role","status");d.className="agmsg";d.textContent=t;d.style.cssText="position:fixed;left:50%;bottom:84px;transform:translateX(-50%);z-index:1400;max-width:88vw;padding:11px 16px;border-radius:12px;background:#1b202a;color:#fff;font-size:14px;box-shadow:0 12px 34px rgba(0,0,0,.5)";document.body.appendChild(d);setTimeout(()=>d.remove(),6000);}
 // --- computer: pulsante accanto alla ricerca
 let btn=null;const ce=document.querySelector(".hdcerca");
 if(ce){btn=document.createElement("button");btn.type="button";btn.className="agapri";btn.innerHTML=EV+`<span>${L("Agente","Agent")}</span>`;btn.title=L("Chiedi all'Agente EdgeValor","Ask the EdgeValor Agent");
  btn.onclick=()=>window.ebAgente&&ebAgente.aperto&&ebAgente.aperto()?ebAgente.chiudi():apri();ce.appendChild(btn);ce.classList.add("conag");
  // la ricerca risponde anche alle domande: ultima riga sotto i risultati
  const q=document.getElementById("hdq"),ris=document.getElementById("hdris");
  if(q&&ris){const voce=()=>{const t=q.value.trim();let b=ris.querySelector(".hdag");if(t.length<3||ris.hidden){if(b)b.remove();return;}if(!b){b=document.createElement("button");b.type="button";b.className="hdag";b.onmousedown=e=>e.preventDefault();b.onclick=()=>{const x=q.value.trim();q.value="";ris.hidden=true;q.blur();apri(x);};ris.appendChild(b);}
    const w=EV+`<span>${L("Chiedi all'Agente","Ask the Agent")}: <b></b></span>`;if(b.dataset.t!=t){b.dataset.t=t;b.innerHTML=w;b.querySelector("b").textContent=t;}};
   new MutationObserver(voce).observe(ris,{childList:true,attributes:true,attributeFilter:["hidden"]});}}
 // --- telefono: la bolla, con il numero delle novita'; scorrendo verso il basso si toglie di mezzo
 const bolla=document.createElement("button");bolla.type="button";bolla.className="agbolla";bolla.innerHTML=EV+"<em hidden></em>";bolla.setAttribute("aria-label",L("Apri l'Agente EdgeValor","Open the EdgeValor Agent"));bolla.onclick=()=>apri();document.body.appendChild(bolla);h.classList.add("conagente");
 let y=scrollY,su=0;addEventListener("scroll",()=>{const d=scrollY-y;y=scrollY;if(pc.matches)return;if(d>0){su=0;if(scrollY>160)bolla.classList.add("giu");}else{su-=d;if(su>36||scrollY<120)bolla.classList.remove("giu");}},{passive:true});
 const conta=()=>{const n=document.querySelector(".nvfab .nvnum"),e=bolla.querySelector("em");e.hidden=!n||n.hidden;e.textContent=n?n.textContent:"";};conta();{const n=document.querySelector(".nvfab .nvnum");if(n)new MutationObserver(conta).observe(n,{childList:true,attributes:true});}
 // --- VOTI ALLE RISPOSTE (Ya, 30/12/2026: "quello negativo e le segnalazioni mi arrivano"): partono solo quando l'utente preme il pollice.
 //     Si inviano domanda e risposta, mai i dati dell'account: il server riconosce la sessione e ne tiene un'impronta che cambia ogni
 //     giorno (supabase/sql/2026-12-30_agente_voti.sql). Senza rete restano in coda su questo dispositivo e ripartono alla prossima apertura.
 const CODA="ebAgenteVoti",coda=v=>{try{if(v){localStorage.setItem(CODA,JSON.stringify(v.slice(-20)));return v;}const L0=JSON.parse(localStorage.getItem(CODA)||"[]");return Array.isArray(L0)?L0.filter(x=>x&&x.domanda):[];}catch(e){return [];}};
 const spedisci=d=>window.ebAccount&&ebAccount.rpc?ebAccount.rpc("agente_voto",{p_dati:d}):Promise.reject(new Error("senza account"));
 addEventListener("eb-agente-voto",e=>{const x=e.detail,d={};for(const k in x)if(x[k]!=null)d[k]=String(x[k]);d.versione=V;d.premium=String(!!EB_PREMIUM);
  spedisci(d).then(r=>console.info("[EdgeValor] agente: voto",d.voto,r&&r.ok?"arrivato":r)).catch(err=>{console.warn("[EdgeValor] agente: voto in coda",err.message);coda(coda().concat(d));});});
 setTimeout(async()=>{const n0=coda().length;if(!n0)return;const resto=[];for(let k=0;k<n0;k++){const L0=coda(),d=L0.shift();if(!d)break;coda(L0);await spedisci(d).catch(e=>{if(!/HTTP 4(00|09|22)/.test(e.message))resto.push(d);});}if(resto.length)coda(resto.concat(coda()));console.info("[EdgeValor] agente: voti in coda",n0,"rimasti",resto.length);},15000);
 // --- la nota del padrone di casa: a pagina ferma, poi a ogni cambio di scheda
 const ferma=f=>("requestIdleCallback" in window?requestIdleCallback(f,{timeout:4000}):setTimeout(f,1200));
 const muto=()=>{try{return !!(JSON.parse(localStorage.getItem("ebAgente"))||{}).muto;}catch(e){return false;}};
 let att=0;const parla=(ms)=>{clearTimeout(att);if(muto())return;att=setTimeout(()=>ferma(()=>{if(document.hidden||ko>=3||document.documentElement.classList.contains("senzaccesso"))return;prepara().then(()=>window.ebAgente&&ebAgente.scheda&&ebAgente.scheda()).catch(e=>console.info("[EdgeValor] agente: nota non pronta",e.message));}),ms);};
 parla(5000);const nav=document.querySelector(".wrap")||document.body;
 new MutationObserver(M=>{if(M.some(m=>m.target.tagName=="SECTION"&&m.target.parentElement==nav))parla(2500);}).observe(nav,{attributes:true,attributeFilter:["class"],subtree:true});
})();}catch(e){console.warn("[EdgeValor] agente:",e);}
