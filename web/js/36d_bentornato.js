/* ---------- v9.527 BENTORNATO DOPO LA PROVA (Ya, 20/12/2026: "chi ritorna dopo una scadenza gli esce un messaggio
   pop-up Investi in te stesso... che non diventi un disturbo") ----------
   A chi entra con un account la cui prova Premium e' FINITA (profili.prova_fino passato) e non ha Premium pagato ne' a vita:
   finestra "Bentornato · Investi in te stesso" con la data di fine prova, 3 righe scelte da Ya (Azionario con il numero vero
   di titoli da copertura.json, Portafogli, Grafico),
   il prezzo al giorno del piano annuale, "Continua con Premium" (apre la finestra di abbonamento) e "Più tardi".
   Caso dispositivo: se la prova e' stata chiusa perche' questo dispositivo l'aveva gia' data a un altro account
   (36_account.js -> profilo._dispositivo), al posto della data dice che la prova e' gia' stata usata qui. Nessun tono d'accusa.
   NON DISTURBA (Ya: "ad ogni accesso oppure ogni tot?"): al massimo 3 volte per fine prova, al primo ritorno, poi dopo
   almeno 7 giorni, poi dopo almeno altri 14; poi mai piu' (restano i lucchetti "Passa a Premium"). Memoria locale
   ebBentornato = {k: prova_fino, n: volte, t: ultima}. Mai sopra altre finestre
   (abbonamento, offerte, consenso, ultimo giorno), mai nei primi 10 minuti dopo la fine (chi e' dentro in quel momento
   ha gia' visto l'avviso dell'ultimo giorno). Testi onesti: nessuna promessa sul prezzo o sul tipo di acquisto.
   DEBUG (F12): ebBentornato.anteprima() / ebBentornato.anteprima(true) caso dispositivo (solo admin). */
(function(){try{
 const K="ebBentornato",EN=typeof EB_LANG!="undefined"&&EB_LANG=="en",L=(it,en)=>EN?en:it;
 const DATA=t=>new Date(t).toLocaleDateString(EN?"en-GB":"it-IT",{day:"numeric",month:"long",timeZone:"Europe/Rome"});
 const PAUSE=[0,7,14],GIORNO=864e5;   /* giorni di attesa prima della 1a, 2a e 3a volta */
 const leggi=k=>{try{const m=JSON.parse(localStorage.getItem(K)||"null");return m&&m.k===k?m:{k,n:0,t:0};}catch(e){return {k,n:0,t:0};}};
 // true se per questa fine prova la finestra non va mostrata adesso (gia' 3 volte, o pausa non ancora passata)
 const vista=k=>{const m=leggi(k);if(m.n>=PAUSE.length)return true;return Date.now()-m.t<PAUSE[m.n]*GIORNO;};
 const segna=k=>{const m=leggi(k);try{localStorage.setItem(K,JSON.stringify({k,n:m.n+1,t:Date.now()}));}catch(e){}
  console.log("[EdgeValor] bentornato: mostrata",m.n+1,"di",PAUSE.length);};
 // prezzo al giorno del piano annuale del listino di oggi ("99,00 €" -> "0,27 €")
 function alGiorno(){try{const p=EB_PREZZI.listino().annuale.prezzo,n=parseFloat(p.replace(/[^\d,]/g,"").replace(",","."));
  return n>0?(n/365).toFixed(2).replace(".",EN?".":",")+" €":"";}catch(e){return "";}}
 // v9.527 (Ya: "dargli impatto che stiamo crescendo") 3 righe fisse, niente duplicati. Il numero dei titoli e' quello vero
 //   del file di copertura scritto dal giro Azionario (cot_radar/azioni.py -> pubblico/copertura.json); senza file, riga senza numero
 const COP=(typeof EB_RAW!="undefined"?EB_RAW:"")+"azioni/pubblico/copertura.json";
 async function titoli(){try{const r=await fetch(COP,{cache:"no-store"});const j=await r.json();return j&&j.titoli>100?j.titoli:0;}
  catch(e){console.warn("[EdgeValor] bentornato: copertura non letta",e);return 0;}}
 function righe(n){const N=n?String(n).replace(/\B(?=(\d{3})+(?!\d))/g,EN?",":"."):"";   /* 1941 -> "1.941" (in italiano toLocaleString non separa le migliaia sotto 10.000) */
  return [n?L(`Azionario in crescita: ${N} aziende ed ETF`,`Stocks keep growing: ${N} companies and ETFs`):L("Azionario in crescita: aziende ed ETF con la loro scheda","Stocks keep growing: companies and ETFs, each with its profile"),
          L("Portafogli modello: a inizio mese ti dice cosa cambia","Model portfolios: at the start of each month it tells you what changes"),
          L("Grafico EdgeValor: nuovi indicatori e strumenti di disegno","EdgeValor chart: new indicators and drawing tools")];}
 // fine della prova se e' finita e non c'e' Premium; 0 altrimenti
 function finita(){const st=window.ebAccount&&ebAccount.stato();const p=st&&st.sessione&&st.profilo;if(!p||p.sempre_premium||!p.prova_fino)return null;
  const f=Date.parse(p.prova_fino),ora=Date.now();if(!(f<ora))return null;
  if(p.premium_fino&&Date.parse(p.premium_fino)>ora)return null;
  if(!p._dispositivo&&ora-f<10*6e4)return null;
  return {f,disp:!!p._dispositivo,chiave:p.prova_fino};}
 const ICO='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
 async function apri(x,prova){if(document.querySelector(".cmodal,.ugw,.alw"))return false;
  const nv=righe(await titoli()),g=alGiorno();
  if(document.querySelector(".cmodal,.ugw,.alw"))return false;
  const w=document.createElement("div");w.className="ugw btw";
  w.innerHTML=`<div class="ugbox" role="dialog" aria-modal="true" aria-labelledby="btt">
   <button type="button" class="ugx" aria-label="${L("Chiudi","Close")}">&#x2715;</button>
   <span class="btet">${L("Bentornato","Welcome back")}</span>
   <h3 id="btt">${L("Investi in te stesso.","Invest in yourself.")}</h3>
   <p>${x.disp?L("Su questo dispositivo la prova Premium è già stata usata. Il terminale resta aperto in Basic.","The Premium trial has already been used on this device. The terminal stays open on Basic.")
              :L(`La tua prova Premium è terminata il ${DATA(x.f)}. Il terminale resta aperto in Basic.`,`Your Premium trial ended on ${DATA(x.f)}. The terminal stays open on Basic.`)}</p>
   <small class="btsu">${L("Le ultime novità","Latest updates")}</small>
   <ul class="uglst">${nv.map(t=>`<li>${ICO}${t}</li>`).join("")}</ul>
   <p class="btfr">${L("Il metodo resta lo stesso, i dati crescono ogni giorno. Cresciamo insieme.","Same method, more data every day. Let's grow together.")}</p>
   <button type="button" class="ugcta">${L("Continua con Premium","Continue with Premium")}</button>
   ${g?`<small class="btpr">${L(`Piano annuale: ${g} al giorno · disdici quando vuoi`,`Yearly plan: ${g} a day · cancel anytime`)}</small>`:""}
   <button type="button" class="ugdopo">${L("Più tardi","Later")}</button></div>`;
  document.body.appendChild(w);requestAnimationFrame(()=>w.classList.add("on"));
  const chiudi=()=>{document.removeEventListener("keydown",esc);w.classList.remove("on");setTimeout(()=>w.remove(),200);};
  const esc=e=>{if(e.key=="Escape")chiudi();};document.addEventListener("keydown",esc);
  w.querySelector(".ugx").onclick=chiudi;w.querySelector(".ugdopo").onclick=chiudi;w.onclick=e=>{if(e.target==w)chiudi();};
  w.querySelector(".ugcta").onclick=()=>{chiudi();if(window.ebAbbonamento&&ebAbbonamento.apri)ebAbbonamento.apri();};
  if(!prova)segna(x.chiave);
  console.log("[EdgeValor] bentornato: finestra aperta",x.disp?"(dispositivo)":"(prova finita)");
  return true;}
 let aperta=false;   /* evita due finestre se il giro riparte mentre si legge la copertura */
 function giro(){const x=finita();if(aperta||!x||vista(x.chiave))return;aperta=true;apri(x,false).finally(()=>{aperta=false;});}
 // v9.527 APERTO=true: approvato da Ya il 20/12/2026 per tutti (false = solo il fondatore)
 const APERTO=true,ok=()=>APERTO||document.documentElement.classList.contains("eb-admin");
 setTimeout(()=>{if(ok())giro();},6e3);setInterval(()=>{if(ok())giro();},2e4);
 window.ebBentornato={anteprima:disp=>{if(!document.documentElement.classList.contains("eb-admin"))return "solo admin";
   return apri({f:Date.now()-16*864e5,disp:!!disp,chiave:"anteprima"},true);},finita};
}catch(e){console.warn("[EdgeValor] bentornato",e);}})();
