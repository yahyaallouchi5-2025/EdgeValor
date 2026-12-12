/* ---------- v9.361 SEI OFFLINE (Ya, 12/12/2026: "senza connessione la piattaforma dovrebbe offuscarsi e segnalare
   all'utente che e' offline, cosi' sa che non e' piu' connesso") ----------
   Quando il dispositivo perde la connessione (evento "offline" del browser) il terminale si offusca e al centro compare
   l'avviso: prezzi e alert a schermo non sono piu' aggiornati, quindi non si lascia operare su dati fermi.
   Quando la connessione torna (evento "online") l'avviso sparisce da solo e una conferma verde resta 2,5 secondi.
   Attesa di 1,2 secondi prima di mostrare l'avviso: i salti di rete brevissimi non fanno lampeggiare lo schermo.
   DEBUG (F12 -> Console): ebOffline.prova(true) lo mostra, ebOffline.prova(false) lo toglie; log "[EdgeValor] rete". */
(function(){
 let velo=null,attesa=0;
 function mostra(){if(velo)return;console.log("[EdgeValor] rete: offline");
  velo=document.createElement("div");velo.className="eboff";velo.setAttribute("role","alertdialog");velo.setAttribute("aria-live","assertive");
  velo.innerHTML=`<div class="eboff-c"><div class="eboff-i" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M2 8.5a15 15 0 0 1 20 0M5.2 12a10.3 10.3 0 0 1 13.6 0M8.5 15.5a5.5 5.5 0 0 1 7 0"/><circle cx="12" cy="19" r="1.2"/><path class="x" d="M3.5 3.5l17 17"/></svg></div>
   <b>${T("Sei offline")}</b><p>${T("Prezzi e alert non si aggiornano senza connessione. Il terminale riprende da solo appena torni online.")}</p>
   <span class="eboff-a"><i></i>${T("In attesa della connessione")}</span></div>`;
  document.body.appendChild(velo);document.documentElement.classList.add("eb-offline");}
 function togli(){clearTimeout(attesa);if(!velo)return;console.log("[EdgeValor] rete: di nuovo online");
  velo.remove();velo=null;document.documentElement.classList.remove("eb-offline");
  const ok=document.createElement("div");ok.className="eboff-ok";ok.setAttribute("role","status");ok.innerHTML=`<i aria-hidden="true">&#10003;</i> ${T("Di nuovo online")}`;
  document.body.appendChild(ok);setTimeout(()=>ok.remove(),2500);}
 addEventListener("offline",()=>{clearTimeout(attesa);attesa=setTimeout(()=>{if(!navigator.onLine)mostra();},1200);});
 addEventListener("online",togli);
 if(navigator.onLine===false)mostra();
 window.ebOffline={prova:v=>v?mostra():togli()};
})();
