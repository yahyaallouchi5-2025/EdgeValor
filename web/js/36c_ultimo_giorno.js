/* ---------- v9.239 ULTIMO GIORNO DI PROVA (Ya, 05/12/2026: "pop-up più email") ----------
   Dalle 7:00 (ora italiana) del giorno in cui finisce la prova (profili.prova_fino), o del giorno prima se finisce prima
   delle 9:00 (stessa regola dell'email), a chi non ha Premium pagato ne' a vita:
   finestra con conto alla rovescia (ore e minuti), cosa resta con Premium, "Continua con Premium" e "Più tardi".
   Una volta sola per prova (chiave locale ebUltimoGiorno = data di fine). L'email dello stesso giorno parte dal
   server (funzione email-abbonamento, tipo "ultimo_prova"). Non si apre sopra altre finestre (abbonamento, offerte,
   consenso): riprova ogni 20 secondi. DEBUG (F12): ebUltimoGiorno.anteprima() apre la finestra (solo admin). */
(function(){try{
 const K="ebUltimoGiorno",EN=typeof EB_LANG!="undefined"&&EB_LANG=="en",L=(it,en)=>EN?en:it;
 const ORA=t=>new Date(t).toLocaleTimeString(EN?"en-GB":"it-IT",{hour:"2-digit",minute:"2-digit",timeZone:"Europe/Rome"});
 const GIORNO=t=>new Date(t).toLocaleDateString("en-CA",{timeZone:"Europe/Rome"});
 const vista=f=>{try{return localStorage.getItem(K)===f;}catch(e){return false;}};
 const segna=f=>{try{localStorage.setItem(K,f);}catch(e){}};
 // scarto di Roma dall'UTC (ms) all'istante t, e istante delle 7:00 italiane del giorno che contiene t
 const scR=t=>Date.parse(new Date(t).toLocaleString("sv-SE",{timeZone:"Europe/Rome"}).replace(" ","T")+"Z")-Math.floor(t/1000)*1000;
 const sette=t=>{const g=GIORNO(t),x=Date.parse(g+"T07:00:00Z");return x-scR(x);};
 const oraR=t=>Number(new Date(t).toLocaleString("en-GB",{hour:"2-digit",hourCycle:"h23",timeZone:"Europe/Rome"}));
 const inizio=f=>sette(oraR(f)<9?f-864e5:f);
 // fine della prova se e' gia' il momento dell'avviso e non c'e' Premium pagato
 function fineProva(){const st=window.ebAccount&&ebAccount.stato();const p=st&&st.sessione&&st.profilo;if(!p||p.sempre_premium||!p.prova_fino)return 0;
  const f=Date.parse(p.prova_fino),ora=Date.now();
  if(!(f>ora&&ora>=inizio(f)))return 0;
  if(p.premium_fino&&Date.parse(p.premium_fino)>ora)return 0;
  return f;}
 const ICO={ok:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'};
 function apri(f,prova){if(document.querySelector(".cmodal,.ugw,.alw"))return false;
  const oggi=GIORNO(f)==GIORNO(Date.now()),notte=!oggi&&oraR(f)<6;
  const w=document.createElement("div");w.className="ugw";
  w.innerHTML=`<div class="ugbox" role="dialog" aria-modal="true" aria-labelledby="ugt">
   <button type="button" class="ugx" aria-label="${L("Chiudi","Close")}">&#x2715;</button>
   <span class="ugchip">${L("Prova Premium · ultimo giorno","Premium trial · last day")}</span>
   <h3 id="ugt">${oggi?L("La tua prova finisce oggi alle ","Your trial ends today at "):notte?L("La tua prova finisce stanotte alle ","Your trial ends tonight at "):L("La tua prova finisce domani alle ","Your trial ends tomorrow at ")}${ORA(f)}</h3>
   <p>${L("Poi il terminale passa a Basic. Con Premium tieni tutto quello che hai usato in questi giorni.","Then the terminal switches to Basic. With Premium you keep everything you used these days.")}</p>
   <div class="ugcd" aria-live="polite"><div><b class="ugh">--</b><small>${L("ore","hours")}</small></div><div><b class="ugm">--</b><small>${L("min","min")}</small></div></div>
   <ul class="uglst">
    <li>${ICO.ok}${L("Grafico con prezzo in diretta, disegni e profili","Live price chart, drawings and profiles")}</li>
    <li>${ICO.ok}${L("Alert sul telefono e via email","Alerts on your phone and by email")}</li>
    <li>${ICO.ok}${L("Segnali COT completi, Azionario e portafogli","Full COT signals, Stocks and portfolios")}</li></ul>
   <button type="button" class="ugcta">${L("Continua con Premium","Continue with Premium")}</button>
   <button type="button" class="ugdopo">${L("Più tardi","Later")}</button></div>`;
  document.body.appendChild(w);requestAnimationFrame(()=>w.classList.add("on"));
  const h=w.querySelector(".ugh"),m=w.querySelector(".ugm");
  const conta=()=>{const r=Math.max(0,f-Date.now()),mm=Math.floor(r/6e4);h.textContent=String(Math.floor(mm/60)).padStart(2,"0");m.textContent=String(mm%60).padStart(2,"0");};
  conta();const ti=setInterval(conta,15e3);
  const chiudi=()=>{clearInterval(ti);document.removeEventListener("keydown",esc);w.classList.remove("on");setTimeout(()=>w.remove(),200);};
  const esc=e=>{if(e.key=="Escape")chiudi();};document.addEventListener("keydown",esc);
  w.querySelector(".ugx").onclick=chiudi;w.querySelector(".ugdopo").onclick=chiudi;w.onclick=e=>{if(e.target==w)chiudi();};
  w.querySelector(".ugcta").onclick=()=>{chiudi();if(window.ebAbbonamento&&ebAbbonamento.apri)ebAbbonamento.apri();};
  if(!prova)segna(String(f));
  return true;}
 function giro(){const f=fineProva();if(!f||vista(String(f)))return;apri(f,false);}
 setTimeout(giro,4e3);setInterval(giro,2e4);
 window.ebUltimoGiorno={inizio,anteprima:()=>{if(!document.documentElement.classList.contains("eb-admin"))return "solo admin";
   return apri(Date.now()+5.7*36e5,true);},fine:()=>fineProva()};
}catch(e){console.warn("[EdgeValor] ultimo giorno di prova",e);}})();
