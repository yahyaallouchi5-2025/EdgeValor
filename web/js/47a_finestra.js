/* v9.435 FINESTRA SEPARATA DEL GRAFICO (Ya, 16/12/2026: "per chi ha due o tre schermi o lo schermo curvo: analizzare sul
   grafico e intanto sbirciare sul terminale"). Il pulsante "Apri in una finestra" del grafico (13c_candele.js, data-pop)
   apre questo stesso terminale con ?finestra=<grafico>&tf=<timeframe>:
     - finestra = "a:GOLD", "p:EURUSD"... (grafici dei mercati, 12_grafico.js apriGrafico) oppure "az:AAPL" (azioni)
     - si apre SOLO il grafico, a tutta pagina, con una barra in alto (nome, stato del collegamento)
   SICUREZZA (Ya: "la connessione di quel grafico resta viva finche' non sei uscito o non e' scaduto"):
     - stesso account del terminale (stessa sessione nel browser): senza Premium all'apertura il grafico non parte
     - ogni 60 secondi si rilegge il profilo dal database (ebAccount.ricarica): Premium scaduto -> grafico in pausa
     - uscita dal terminale in un'altra scheda (la sessione "ebSess" sparisce dal browser) -> pausa subito
     - in pausa il grafico e' coperto e fermo; "Accedi di nuovo" riapre il terminale in questa finestra
   DEBUG (F12 nella finestra): window.EB_FIN (grafico aperto) · ebFinestra.stato() · ebFinestra.controlla() */
(function(){try{
 const q=new URLSearchParams(location.search),F=q.get("finestra");if(!F)return;
 if(!/^(a|p|az):[A-Za-z0-9._^=-]{1,24}$/.test(F)){console.warn("[EdgeValor] finestra: grafico non valido",F);return;}
 window.EB_FIN=F;const TF=q.get("tf")||"";
 const H=document.documentElement;H.classList.add("eb-fin");
 const EN=typeof EB_LANG!="undefined"&&EB_LANG=="en";
 const PC_IN_CHIARO=(document.getElementById("ebprem")||{}).textContent?.trim()=="null";   // pagina del PC: dati in chiaro, niente account
 // barra in alto + copertura di caricamento e di pausa
 const bar=document.createElement("div");bar.className="ebfin-bar";
 bar.innerHTML=`<span class="ebfin-tit"><i class="ebfin-led"></i><b>EdgeValor</b><span class="ebfin-nome"></span></span><span class="ebfin-st"></span>`;
 const vel=document.createElement("div");vel.className="ebfin-vel";
 document.body.appendChild(bar);document.body.appendChild(vel);
 const st=(ok,testo)=>{bar.classList.toggle("off",!ok);bar.querySelector(".ebfin-st").textContent=testo;};
 let pausa=false,timer=0;
 function carica(t){vel.hidden=false;vel.className="ebfin-vel car";vel.innerHTML=`<span class="ebfin-sp"></span><span>${t}</span>`;}
 function ferma(motivo){if(pausa)return;pausa=true;clearInterval(timer);console.warn("[EdgeValor] finestra: grafico in pausa ("+motivo+")");
  st(false,EN?"Not connected":"Non collegato");vel.hidden=false;vel.className="ebfin-vel blocco";
  vel.innerHTML=`<div class="ebfin-box"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V7.8a3.5 3.5 0 0 1 7 0v2.7"/></svg>
   <b>${EN?"Chart paused":"Grafico in pausa"}</b><span>${EN?"You signed out of the terminal or Premium is not active. Sign in again to resume.":"Sei uscito dal terminale o il Premium non è attivo. Accedi di nuovo per riprendere."}</span>
   <a class="ebfin-btn" href="${location.pathname}">${EN?"Back to the terminal":"Torna al terminale"}</a></div>`;
  // il grafico sotto si toglie: niente dati Premium visibili ne' aggiornati dietro la copertura
  document.querySelectorAll(".vfc-w").forEach(w=>{try{w._chiudiPieno&&w._chiudiPieno();}catch(_){}w.remove();});}
 // controllo dell'account: sessione presente e profilo Premium (o prova). Rete giu' = si riprova, mai pausa per sbaglio.
 function controlla(){if(PC_IN_CHIARO||pausa)return Promise.resolve(true);const A=window.ebAccount;if(!A)return Promise.resolve(true);
  let sess=false;try{sess=!!localStorage.getItem("ebSess");}catch(_){sess=true;}
  if(!sess){ferma("nessuna sessione");return Promise.resolve(false);}
  return A.ricarica().then(()=>{const s=A.stato();if(!s.sessione){ferma("sessione chiusa");return false;}
   if(s.profilo&&!A.premium()){ferma("Premium non attivo");return false;}st(true,EN?"Premium · same account":"Premium attivo · stesso account");return true;})
   .catch(e=>{console.warn("[EdgeValor] finestra: profilo non riletto (si riprova tra un minuto)",e);return true;});}
 addEventListener("storage",e=>{if(e.key=="ebSess"&&!e.newValue)ferma("uscita dal terminale in un'altra scheda");});
 window.ebFinestra={stato:()=>({grafico:F,tf:TF,pausa}),controlla};
 // apertura del grafico: aspetta che il riquadro del grafico esista, poi tutta pagina e timeframe chiesto
 function aspetta(sel,ms){return new Promise(r=>{const t0=Date.now(),g=()=>{const e=document.querySelector(sel);if(e&&e.offsetParent!==null)return r(e);if(Date.now()-t0>ms)return r(null);setTimeout(g,200);};g();});}
 function apri(){carica(EN?"Opening the chart…":"Apertura del grafico…");
  if(!PC_IN_CHIARO&&(typeof EB_PREMIUM=="undefined"||!EB_PREMIUM)){ferma("Premium assente all'apertura");return;}
  const az=F.startsWith("az:"),dove=az?".azdett":"#tvmodal";
  try{az?ebApriTitolo(F.slice(3)):apriGrafico(F);}catch(e){console.error("[EdgeValor] finestra: grafico non aperto",e);}
  aspetta(dove+" .vfc-w .vfc-btn",25000).then(bb=>{if(pausa)return;const bf=bb&&bb.querySelector("[data-f]");   // il pulsante e' nascosto (CSS): si cerca la sua riga
   if(!bf){vel.innerHTML=`<span>${EN?"Chart not available.":"Grafico non disponibile."}</span>`;console.warn("[EdgeValor] finestra: grafico non trovato",F);return;}
   bf.click();                                      // tutta pagina (in questa finestra non si esce: 13c_candele.js esci)
   const w=document.querySelector(".vfc-w.vfc-full");
   const tb=TF&&w&&w.querySelector('[data-tf="'+TF+'"]');if(tb&&!tb.hidden)tb.click();
   let nome="";try{nome=az?(document.querySelector(".azdett h3")||{}).textContent||"":(typeof tvInfo=="function"&&tvInfo(F).nome)||"";}catch(_){}nome=(nome||F.split(":")[1]).split("\n")[0];
   bar.querySelector(".ebfin-nome").textContent=" · "+nome.trim().slice(0,40)+" · "+(EN?"window linked to the terminal":"finestra collegata al terminale");
   document.title=nome.trim().slice(0,40)+" · EdgeValor";
   // v9.747 se il grafico si ridisegna (profilo riletto, mercato cambiato) torna da solo a tutta pagina: prima restava la scheda normale dentro la finestra
   setInterval(()=>{if(pausa||document.querySelector(".vfc-w.vfc-full"))return;const x=document.querySelector(dove+" .vfc-w .vfc-btn [data-f]");if(x){console.log("[EdgeValor] finestra: di nuovo a tutta pagina");x.click();}},1200);
   vel.hidden=true;console.log("[EdgeValor] finestra: grafico aperto",F,TF||"(timeframe iniziale)");
   controlla();timer=setInterval(controlla,60000);});}
 st(true,"");
 if(document.readyState=="complete")setTimeout(apri,300);else addEventListener("load",()=>setTimeout(apri,300));
}catch(e){console.error("[EdgeValor] finestra separata:",e);}})();
