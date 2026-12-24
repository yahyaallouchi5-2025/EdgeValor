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
 addEventListener("beforeinstallprompt",e=>{e.preventDefault();invito=e;if(PC)disegnaPc();});
 addEventListener("appinstalled",()=>{invito=null;segnaPc();chiudiPc();});
 const app=()=>matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
 const android=()=>/Android/i.test(navigator.userAgent);
 const S=d=>`<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
 const ICO={cond:S('<path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 11v9h14v-9"/>'),piu:S('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/>'),
  tel:S('<rect x="6" y="3" width="12" height="18" rx="3"/><path d="M10 18h4"/>'),camp:S('<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>'),
  menu:S('<circle cx="12" cy="5.5" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="12" cy="18.5" r="1.3"/>'),
  scar:S('<path d="M12 4v11M8 11l4 4 4-4"/><path d="M5 19h14"/>'),ing:S('<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/>')};
 const PASSI={
  ios:[[ICO.cond,"Tocca Condividi","In basso in Safari"],[ICO.piu,"Aggiungi alla schermata Home","Scorri l'elenco e tocca la voce"],
       [ICO.tel,"Apri EdgeValor dalla Home","Poi attiva le notifiche negli alert"],[ICO.camp,"Impostazioni › Notifiche › EdgeValor","Attiva queste tre voci:"]],
  android:[[ICO.menu,"Tocca il menu ⋮","In alto a destra in Chrome"],[ICO.scar,"Installa app","Oppure «Aggiungi a schermata Home»"],
       [ICO.tel,"Apri EdgeValor dalla Home","Poi attiva le notifiche negli alert"],[ICO.ing,"Impostazioni › App › EdgeValor › Notifiche","Attiva le notifiche e consenti i popup"]]};
 const IOS3=["Schermata di blocco","Centro notifiche","Banner"];
 let W=null;
 // ---------- v9.603 APP SUL COMPUTER (Ya, 25/12/2026: "un pop-up che con un clic la rende un'app su Mac, senza farla lunga")
 //   Riquadro in basso a destra, non copre il terminale. Tre casi:
 //     1) Chrome ed Edge: pulsante "Installa", un clic (evento beforeinstallprompt);
 //     2) Safari su Mac: Apple non permette il clic unico, quindi due passi con il disegno (File › Aggiungi al Dock);
 //     3) altri casi (invito non arrivato): dove trovare la voce nel browser.
 //   Compare da solo una volta per dispositivo (chiave ebAppPc); si riapre da "Installa l'app". DEBUG (F12): ebApp.pc()
 const KP="ebAppPc";let PC=null;
 const UA=navigator.userAgent,mac=()=>/Macintosh/.test(UA)&&!(navigator.maxTouchPoints>1);   // l'iPad si presenta come Mac
 const computer=()=>mac()||/Windows NT|CrOS|X11; Linux/.test(UA);
 const safari=()=>mac()&&/Safari\//.test(UA)&&!/Chrome|Chromium|Edg\//.test(UA);
 const vistoPc=()=>{try{return localStorage.getItem(KP)==="1";}catch(e){return true;}};
 const segnaPc=()=>{try{localStorage.setItem(KP,"1");}catch(e){}};
 const DOCK=`<svg class="appc-ill" viewBox="0 0 300 96" aria-hidden="true"><rect class="pc-barra" x="8" y="6" width="284" height="16" rx="5"/>
  <text x="20" y="17.5" class="pc-t f">Safari</text><g class="pc-file"><rect x="56" y="7.5" width="30" height="13" rx="4"/></g><text x="62" y="17.5" class="pc-t">File</text><text x="96" y="17.5" class="pc-t">${T_("Modifica")}</text>
  <g class="pc-menu"><rect x="56" y="24" width="118" height="38" rx="6"/><rect class="pc-riga" x="64" y="31" width="60" height="4" rx="2"/><rect class="pc-voce" x="60" y="41" width="110" height="16" rx="4"/><text x="66" y="52.5" class="pc-t">${T_("Aggiungi al Dock")}…</text></g>
  <rect class="pc-dock" x="90" y="70" width="120" height="22" rx="8"/>${[98,120,142].map(x=>`<rect class="pc-ic" x="${x}" y="74" width="14" height="14" rx="4"/>`).join("")}
  <g class="pc-ev"><rect x="184" y="73" width="16" height="16" rx="4.5"/><text x="192" y="84.5">EV</text></g></svg>`;
 function disegnaPc(){if(!PC)return;const n=mac()?T_("EdgeValor sul tuo Mac"):T_("EdgeValor sul tuo computer"),dove=mac()?T_("Si apre dal Dock, in una finestra tutta sua."):T_("Si apre come un programma, in una finestra tutta sua.");
  const passo=(i,t)=>`<li><i>${i}</i><span>${t}</span></li>`;
  const corpo=invito?`<button type="button" class="apora appc-si">${T_("Installa")}</button>`
   :safari()?`${DOCK}<ol class="appc-p">${passo(1,T_("In alto apri il menu <b>File</b>"))}${passo(2,T_("Scegli <b>Aggiungi al Dock</b> e conferma"))}</ol>`
   :`<ol class="appc-p">${passo(1,T_("Apri il menu <b>⋮</b> del browser, in alto a destra"))}${passo(2,T_("Cerca <b>Installa EdgeValor</b> e conferma"))}</ol>`;
  PC.innerHTML=`<button type="button" class="apx" aria-label="${T_("Chiudi")}">&#x2715;</button>
   <div class="appc-t"><img src="/icona-192.png" width="46" height="46" alt=""><div><h3>${n}</h3><p>${dove}</p></div></div>${corpo}`;
  PC.querySelector(".apx").onclick=()=>{segnaPc();chiudiPc();};
  const b=PC.querySelector(".appc-si");if(b)b.onclick=async()=>{const x=invito;invito=null;if(!x)return;let ok=false;
   try{x.prompt();ok=(await x.userChoice).outcome=="accepted";}catch(e){console.warn("[EdgeValor] app sul computer:",e);}
   console.log("[EdgeValor] app sul computer:",ok?"installata":"rimandata");segnaPc();chiudiPc();};}
 function apriPc(){if(PC||W||app())return false;PC=document.createElement("div");PC.className="appc";PC.setAttribute("role","dialog");PC.setAttribute("aria-label",T_("Installa l'app"));
  disegnaPc();document.body.appendChild(PC);requestAnimationFrame(()=>PC&&PC.classList.add("on"));console.log("[EdgeValor] app sul computer: riquadro",invito?"un clic":safari()?"Safari":"menu del browser");return true;}
 function chiudiPc(){if(!PC)return;const p=PC;PC=null;p.classList.remove("on");setTimeout(()=>p.remove(),220);}
 function apri(quale){if(!quale&&computer()){apriPc();return;}if(W)return;const q=quale||(android()?"android":"ios");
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
 // ---------- v9.241 TUTORIAL A PASSI (Ya, 05/12/2026: "tutti gli utenti, compresi me, almeno una volta lo devono vedere")
 //   Finestra con 3 passi e i pallini di avanzamento: 1) installa l'app (saltato se EdgeValor e' gia' aperto come app),
 //   2) attiva le notifiche, 3) dove sono gli alert di mercato (solo Premium: la campanella in alto viene evidenziata).
 //   Si apre da sola UNA volta per dispositivo a chi ha fatto l'accesso (chiave locale ebTourApp), mai sopra altre finestre.
 const KT="ebTourApp",premium=()=>!!(window.ebAccount&&ebAccount.premium&&ebAccount.premium());
 const visto=()=>{try{return localStorage.getItem(KT)==="1";}catch(e){return true;}};
 const segna=()=>{try{localStorage.setItem(KT,"1");}catch(e){}};
 // la campanella: in alto sul PC, bolla in basso a destra sul telefono (quella visibile)
 const campanella=()=>[document.querySelector('.hdbtn[data-k="nov"]'),document.querySelector(".nvfab")].find(x=>x&&x.getClientRects().length);
// v9.241 DISEGNI ANIMATI dei passi (Ya: "un disegno leggero di qualche secondo... dove cliccare"): SVG con animazioni CSS
 //   (stile.css .apill), ciclo di 4 secondi; il dito (.aptap) mostra dove toccare. Con "riduci movimento" restano fermi.
 const ILL={
  app:`<svg class="apill" viewBox="0 0 280 120" aria-hidden="true"><rect class="ap-tel" x="98" y="6" width="84" height="108" rx="14"/>
   <rect class="ap-sch" x="104" y="16" width="72" height="80" rx="6"/><rect class="ap-bar" x="104" y="98" width="72" height="10" rx="3"/>
   <path class="ap-cond" d="M140 99.5v6M137 102l3-3 3 3"/>
   <g class="ap-foglio"><rect x="108" y="46" width="64" height="44" rx="6"/><rect class="ap-voce" x="113" y="66" width="54" height="10" rx="3"/><text x="140" y="73.5">Aggiungi a Home</text></g>
   <g class="ap-icona"><rect x="128" y="24" width="24" height="24" rx="6"/><text x="140" y="40">EV</text></g>
   <circle class="aptap" cx="140" cy="103" r="9"/></svg>`,
  notifiche:`<svg class="apill" viewBox="0 0 280 120" aria-hidden="true"><rect class="ap-tel" x="98" y="6" width="84" height="108" rx="14"/>
   <rect class="ap-sch" x="104" y="16" width="72" height="88" rx="6"/>
   <g class="ap-banner"><rect x="108" y="22" width="64" height="24" rx="6"/><rect class="ap-ev" x="112" y="27" width="14" height="14" rx="4"/><rect class="ap-riga" x="130" y="28" width="36" height="4" rx="2"/><rect class="ap-riga c" x="130" y="36" width="26" height="4" rx="2"/></g>
   <g class="ap-sw"><rect x="116" y="62" width="48" height="12" rx="6"/><circle cx="122" cy="68" r="4.5"/></g>
   <g class="ap-sw b"><rect x="116" y="80" width="48" height="12" rx="6"/><circle cx="122" cy="86" r="4.5"/></g>
   <path class="ap-onda" d="M190 30a14 14 0 0 1 0 20M198 24a24 24 0 0 1 0 32"/><circle class="aptap" cx="158" cy="68" r="9"/></svg>`,
  mercato:`<svg class="apill" viewBox="0 0 280 120" aria-hidden="true"><g class="ap-camp"><path d="M126 70V58a14 14 0 0 1 28 0v12l5 5h-38z"/><path d="M135 80a5 5 0 0 0 10 0"/></g>
   <circle class="ap-pallino" cx="153" cy="49" r="6"/>
   ${[30,50,70].map((y,i)=>`<g class="ap-riga2"><rect x="178" y="${y+3}" width="34" height="5" rx="2.5"/></g><g class="ap-sw ap-sw${i}"><rect x="220" y="${y}" width="24" height="12" rx="6"/><circle cx="226" cy="${y+6}" r="4.5"/></g>`).join("")}
   <path class="ap-linea" d="M30 84l18-10 14 6 18-22 16 8"/><circle class="aptap" cx="140" cy="62" r="9"/></svg>`};
 function tour(){if(W||document.querySelector(".cmodal,.ugw,.alw,.apw"))return false;
  const P=[];if(!app())P.push("app");P.push("notifiche");if(premium())P.push("mercato");
  let i=0,os=android()?"android":"ios";
  W=document.createElement("div");W.className="apw aptour";
  W.innerHTML=`<i class="apluce" hidden></i><div class="apbox" role="dialog" aria-modal="true" aria-labelledby="apt">
   <button type="button" class="apx" aria-label="${T_("Chiudi")}">&#x2715;</button><div class="apc"></div>
   <div class="apfoot"><div class="apdots">${P.map(()=>"<i></i>").join("")}</div>
    <button type="button" class="apind">${T_("Indietro")}</button><button type="button" class="apav"></button></div></div>`;
  document.body.appendChild(W);requestAnimationFrame(()=>W&&W.classList.add("on"));
  const C=W.querySelector(".apc"),luce=W.querySelector(".apluce");
  const passi=s=>PASSI[s].slice(0,3).map(([ic,t,d])=>`<div class="appa"><span class="apn">${ic}</span><span><b>${T_(t)}</b><small>${T_(d)}</small></span></div>`).join("");
  function disegna(){const k=P[i];luce.hidden=true;
   W.querySelectorAll(".apdots i").forEach((x,j)=>x.classList.toggle("on",j==i));
   W.querySelector(".apind").style.visibility=i?"visible":"hidden";
   W.querySelector(".apav").textContent=i==P.length-1?T_("Fatto"):T_("Avanti");
   const passo=`<span class="apstep">${T_("Passo")} ${i+1} ${T_("di")} ${P.length}</span>`;
   if(k=="app"){C.innerHTML=`${passo}<h3 id="apt">${T_("Installa EdgeValor sul telefono")}</h3><p class="apsub">${T_("Si apre come un'app e ricevi gli alert.")}</p>${ILL.app}
     <div class="apseg" role="tablist"><button type="button" role="tab" data-s="ios">iPhone</button><button type="button" role="tab" data-s="android">Android</button></div><div class="appas"></div>`;
    const m=s=>{os=s;W.querySelectorAll(".apseg button").forEach(b=>{const on=b.dataset.s==s;b.classList.toggle("on",on);b.setAttribute("aria-selected",on);});
     C.querySelector(".appas").innerHTML=passi(s)+   // il 4° passo (impostazioni) e' nel passo 2
      (s=="android"&&invito?`<button type="button" class="apora">${T_("Installa ora")}</button>`:"");
     const b=C.querySelector(".apora");if(b)b.onclick=async()=>{try{invito.prompt();await invito.userChoice;}catch(e){}invito=null;};};
    C.querySelectorAll(".apseg button").forEach(b=>b.onclick=()=>m(b.dataset.s));m(os);}
   else if(k=="notifiche"){const ios=os=="ios"&&!android();
    C.innerHTML=`${passo}<h3 id="apt">${T_("Attiva le notifiche")}</h3><p class="apsub">${T_("Gli alert arrivano sul telefono anche a terminale chiuso.")}</p>${ILL.notifiche}
     <button type="button" class="apora apatt">${T_("Attiva su questo dispositivo")}</button><p class="apesito" aria-live="polite"></p>
     ${ios?`<div class="appa"><span class="apn">${ICO.camp}</span><span><b>${T_("Impostazioni › Notifiche › EdgeValor")}</b><small>${T_("Attiva queste tre voci:")}</small></span></div>
     <div class="apios">${IOS3.map(x=>`<div>${T_(x)}<i aria-hidden="true"></i></div>`).join("")}</div>`
     :`<div class="appa"><span class="apn">${ICO.ing}</span><span><b>${T_("Impostazioni › App › EdgeValor › Notifiche")}</b><small>${T_("Attiva le notifiche e consenti i popup")}</small></span></div>`}`;
    const b=C.querySelector(".apatt"),es=C.querySelector(".apesito");
    b.onclick=async()=>{if(/iP(hone|ad|od)/.test(navigator.userAgent)&&!app()){es.textContent=T_("Su iPhone prima aggiungi EdgeValor alla schermata Home (passo 1), poi aprilo da lì.");return;}
     if(!window.ebAllerte||!ebAllerte.iscrivi){es.textContent=T_("Notifiche disponibili dopo l'accesso.");return;}
     b.disabled=true;const ok=await ebAllerte.iscrivi().catch(()=>false);b.disabled=false;
     es.textContent=ok?T_("Notifiche attive su questo dispositivo."):T_("Non attivate: consenti le notifiche nelle impostazioni del browser.");es.classList.toggle("ok",!!ok);};}
   else{C.innerHTML=`${passo}<h3 id="apt">${T_("Alert di mercato")}</h3><p class="apsub">${matchMedia("(max-width:900px)").matches?T_("Sono nel Profilo: tocca il menu ☰ in alto a sinistra, poi Profilo."):T_("Sono nel Profilo, in fondo alla barra a sinistra.")}</p>${ILL.mercato}
     <ul class="aplst"><li>${T_("Cambio di fase dell'economia")}</li><li>${T_("Paura sui mercati (VIX)")}</li><li>${T_("Novità sulla tua watchlist")}</li><li>${T_("Rotazione dei portafogli")}</li></ul>
     <button type="button" class="apora apmk">${T_("Apri gli alert di mercato")}</button>`;
    C.querySelector(".apmk").onclick=()=>{chiudi();setTimeout(()=>window.ebNovMercato&&ebNovMercato(),250);};
    const c=[document.getElementById("pfapri"),document.getElementById("smenu")].find(x=>x&&x.getClientRects().length&&x.getBoundingClientRect().width>0),r=c&&c.getClientRects().length?c.getBoundingClientRect():null;
    // anello sopra il velo, con la campanella disegnata dentro (il pulsante vero resta sotto la sfocatura)
    if(r){luce.hidden=false;luce.innerHTML="";Object.assign(luce.style,{left:(r.left-6)+"px",top:(r.top-6)+"px",width:(r.width+12)+"px",height:(r.height+12)+"px",
     borderRadius:"14px"});}}}
  W.querySelector(".apav").onclick=()=>{if(i<P.length-1){i++;disegna();}else chiudi();};
  W.querySelector(".apind").onclick=()=>{if(i>0){i--;disegna();}};
  const esc=e=>{if(e.key=="Escape")chiudi();};document.addEventListener("keydown",esc);
  function chiudi(){if(!W)return;segna();const w=W;W=null;document.removeEventListener("keydown",esc);w.classList.remove("on");setTimeout(()=>w.remove(),200);}
  W.querySelector(".apx").onclick=chiudi;W.onclick=e=>{if(e.target==W)chiudi();};
  disegna();return true;}
 // apertura automatica, una volta: a chi ha fatto l'accesso, dopo il consenso e senza altre finestre aperte
 let giri=0;const prova=setInterval(()=>{if(visto()||++giri>40){clearInterval(prova);return;}
  const st=window.ebAccount&&ebAccount.stato&&ebAccount.stato();if(!st||!st.sessione||!st.profilo)return;
  if(document.querySelector(".cmodal,.ugw,.alw,.apw,.cons,#consenso:not([hidden])"))return;
  if(tour())clearInterval(prova);},15e3);
 // v9.603 sul computer: una volta, dopo il tutorial e senza altre finestre aperte
 let giriPc=0;const provaPc=setInterval(()=>{if(!computer()||app()||vistoPc()||++giriPc>40){clearInterval(provaPc);return;}
  const st=window.ebAccount&&ebAccount.stato&&ebAccount.stato();if(!st||!st.sessione||!st.profilo||!visto())return;
  if(document.querySelector(".cmodal,.ugw,.alw,.apw,.vfc-full,.cons,#consenso:not([hidden])"))return;
  if(apriPc())clearInterval(provaPc);},12e3);
 window.ebApp={apri,app,android,tour,pc:apriPc};
 window.ebNovApp=()=>{if(!tour())apri();return document.querySelector(".apbox");};   // Novita'
 // link diretto: edgevalor.com/terminale/?app=1 apre il tutorial
 if(/[?&]app=1\b/.test(location.search))setTimeout(()=>apri(),1200);
}catch(e){console.warn("[EdgeValor] installa app",e);}})();
