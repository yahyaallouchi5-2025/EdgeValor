/* ---------- v9.239 TUTORIAL "INSTALLA L'APP" (Ya, 05/12/2026: anteprima approvata) ----------
   Finestra con due linguette iPhone / Android: i passi per mettere EdgeValor nella schermata Home e accendere le
   notifiche (su iPhone: Impostazioni › Notifiche › EdgeValor con Schermata di blocco, Centro notifiche, Banner).
   Si apre da: pannello Notifiche ("Installa l'app sul telefono"), interruttore delle notifiche push quando su iPhone
   EdgeValor non e' ancora nella Home, link ?app=1. Su Android, se Chrome lo permette, c'e' anche "Installa ora"
   (evento beforeinstallprompt). Gia' aperto come app (display-mode standalone): il pulsante nel pannello non compare.
   DEBUG (F12): ebApp.apri("android") */
(function(){try{
 const T_=x=>typeof T=="function"?T(x):x;
 let invito=null;                                    // evento beforeinstallprompt di Chrome (Android/PC), se arriva
 addEventListener("beforeinstallprompt",e=>{e.preventDefault();invito=e;});
 addEventListener("appinstalled",()=>{invito=null;});
 const app=()=>matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
 const android=()=>/Android/i.test(navigator.userAgent);
 const S=d=>`<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
 const ICO={cond:S('<path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 11v9h14v-9"/>'),piu:S('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/>'),
  tel:S('<rect x="6" y="3" width="12" height="18" rx="3"/><path d="M10 18h4"/>'),camp:S('<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>'),
  menu:S('<circle cx="12" cy="5.5" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="12" cy="18.5" r="1.3"/>'),
  scar:S('<path d="M12 4v11M8 11l4 4 4-4"/><path d="M5 19h14"/>'),ing:S('<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/>')};
 const PASSI={
  ios:[[ICO.cond,"Tocca Condividi","In basso in Safari"],[ICO.piu,"Aggiungi alla schermata Home","Scorri l'elenco e tocca la voce"],
       [ICO.tel,"Apri EdgeValor dalla Home","Poi accendi le notifiche negli alert"],[ICO.camp,"Impostazioni › Notifiche › EdgeValor","Accendi queste tre voci:"]],
  android:[[ICO.menu,"Tocca il menu ⋮","In alto a destra in Chrome"],[ICO.scar,"Installa app","Oppure «Aggiungi a schermata Home»"],
       [ICO.tel,"Apri EdgeValor dalla Home","Poi accendi le notifiche negli alert"],[ICO.ing,"Impostazioni › App › EdgeValor › Notifiche","Accendi le notifiche e consenti i popup"]]};
 const IOS3=["Schermata di blocco","Centro notifiche","Banner"];
 let W=null;
 function apri(quale){if(W)return;const q=quale||(android()?"android":"ios");
  W=document.createElement("div");W.className="apw";
  W.innerHTML=`<div class="apbox" role="dialog" aria-modal="true" aria-labelledby="apt">
   <button type="button" class="apx" aria-label="${T_("Chiudi")}">&#x2715;</button>
   <h3 id="apt">${T_("Installa EdgeValor sul telefono")}</h3><p class="apsub">${T_("Si apre come un'app e ricevi gli alert.")}</p>
   <div class="apseg" role="tablist"><button type="button" role="tab" data-s="ios">iPhone</button><button type="button" role="tab" data-s="android">Android</button></div>
   <div class="appas"></div></div>`;
  document.body.appendChild(W);requestAnimationFrame(()=>W&&W.classList.add("on"));
  const corpo=W.querySelector(".appas");
  const mostra=s=>{W.querySelectorAll(".apseg button").forEach(b=>{const on=b.dataset.s==s;b.classList.toggle("on",on);b.setAttribute("aria-selected",on);});
   corpo.innerHTML=PASSI[s].map(([i,t,d])=>`<div class="appa"><span class="apn">${i}</span><span><b>${T_(t)}</b><small>${T_(d)}</small></span></div>`).join("")+
    (s=="ios"?`<div class="apios">${IOS3.map(x=>`<div>${T_(x)}<i aria-hidden="true"></i></div>`).join("")}</div>`:"")+
    (s=="android"&&invito?`<button type="button" class="apora">${T_("Installa ora")}</button>`:"");
   const b=corpo.querySelector(".apora");if(b)b.onclick=async()=>{try{invito.prompt();await invito.userChoice;}catch(e){}invito=null;chiudi();};};
  W.querySelectorAll(".apseg button").forEach(b=>b.onclick=()=>mostra(b.dataset.s));mostra(q);
  const esc=e=>{if(e.key=="Escape")chiudi();};document.addEventListener("keydown",esc);
  function chiudi(){if(!W)return;const w=W;W=null;document.removeEventListener("keydown",esc);w.classList.remove("on");setTimeout(()=>w.remove(),200);}
  W.querySelector(".apx").onclick=chiudi;W.onclick=e=>{if(e.target==W)chiudi();};}
 window.ebApp={apri,app,android};
 window.ebNovApp=()=>{apri();return document.querySelector(".apbox");};   // Novita'
 // link diretto: edgevalor.com/terminale/?app=1 apre il tutorial
 if(/[?&]app=1\b/.test(location.search))setTimeout(()=>apri(),1200);
}catch(e){console.warn("[EdgeValor] installa app",e);}})();
