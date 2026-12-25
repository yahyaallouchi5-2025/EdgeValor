/* ---------- 04i_benvenuto.js - v9.546 DASHBOARD DI BENVENUTO (Ya, 21/12/2026, OK all'anteprima "step 2") ----------
   Dalla prova "da utente nuovo": la landing promette "il portafoglio del mese" e la Dashboard apriva con il COT del
   succo d'arancia. Ora la PRIMA card della Dashboard (subito sopra #kpis, v9.549) e' il portafoglio:
     - nessun profilo scelto (localStorage "ebProfilo" vuoto): "Parte lunedi' 4. Scegli il tuo profilo." con le tre
       scelte e "Non sai quale? Te lo diciamo in 1 minuto" (apre il questionario che c'e' gia' nella scheda Portafogli);
     - profilo scelto: "Il tuo portafoglio: Moderato", risultato del mese, tra quanti giorni c'e' la rotazione,
       "Analizza l'asset allocation" (v9.629, prima "Vedi cosa comprare e quanto") e, piccolo, "Cambia profilo".
   Ordine delle altre card (solo CSS, classe .kzben su #kpis): Clima, Prossimi dati, Concentrazione.
   Le borse chiuse per festivita' non stanno piu' nell'avviso giallo in cima: 04a_avvisi.js le lascia in
   window.ebChiuse e qui diventano una riga nella card "Prossimi dati ad alto impatto".
   DATI: D.port (profili, corrente.r = risultato del mese, prossima = data della rotazione). Nessuna chiamata al server.
   DEBUG (F12 -> Console): ebBenvenuto.stato(), ebBenvenuto.disegna(); localStorage.removeItem("ebProfilo") = primo accesso. */
(function(){try{
 const kp=document.getElementById("kpis"),P=typeof D!="undefined"&&D.port;
 if(!kp||!P||!Array.isArray(P.profili)||!P.profili.length){console.log("[EdgeValor] benvenuto: dati dei portafogli assenti, card non mostrata");return;}
 const esc=t=>String(t==null?"":t).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const EN=()=>typeof EB_LANG!="undefined"&&EB_LANG=="en",L=(it,en)=>EN()?en:it;
 const COL={conservativo:"var(--acc)",moderato:"#5fb2ff",aggressivo:"#b07cff"};
 const MESI=["gennaio","febbraio","marzo","aprile","maggio","giugno","luglio","agosto","settembre","ottobre","novembre","dicembre"];
 const MONTHS=["January","February","March","April","May","June","July","August","September","October","November","December"];
 const maiusc=t=>t.charAt(0).toUpperCase()+t.slice(1);
 // oggi a Roma (AAAA-MM-GG) e giorni che mancano alla rotazione
 const oggiRoma=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Rome"}).format(new Date());
 const utc=ymd=>{const [y,m,d]=ymd.split("-").map(Number);return Date.UTC(y,m-1,d);};
 const mancano=()=>P.prossima?Math.round((utc(P.prossima)-utc(oggiRoma()))/864e5):null;
 const traTxt=n=>n==null?"":n<=0?L("oggi","today"):n==1?L("domani","tomorrow"):L(`tra ${n} giorni`,`in ${n} days`);
 const dataRot=()=>{if(!P.prossima)return "";const d=new Date(P.prossima+"T12:00:00Z");
  return d.toLocaleDateString(EN()?"en-GB":"it-IT",{weekday:"short",day:"2-digit",month:"2-digit",timeZone:"UTC"}).replace(",","")+" · 09:00";};
 const scelto=()=>{try{const s=localStorage.getItem("ebProfilo");return P.profili.find(p=>p.id==s)||null;}catch(e){return null;}};
 const rischio=p=>p.rischio?L("Rischio "+String(p.rischio).toLowerCase(),({basso:"Low",medio:"Medium",alto:"High"}[String(p.rischio).toLowerCase()]||p.rischio)+" risk"):"";
 const sg=(v)=>{v=ebZ(v,1);return (v>0?"+":v<0?"−":"")+Math.abs(v).toFixed(1).replace(".",EN()?".":",")+"%";};
 const FRECCIA='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
 let chiave=null;
 // v9.568 risultato del mese dal calcolo unico (ebMeseOra, 01_base.js): identico a Portafogli, giornata di oggi compresa
 const meseV=p=>{const x=p&&window.ebMeseOra?ebMeseOra(p):null;return x?(Math.abs(x.v)<.05?0:x.v):null;};
 const firma=()=>{const p=scelto(),v=meseV(p);return (p?p.id:"-")+"|"+mancano()+"|"+(EN()?"en":"it")+"|"+(v==null?"":v.toFixed(1));};

 function html(){const p=scelto(),n=mancano();
  if(p){const r=meseV(p),m=new Date().toLocaleDateString("en-CA",{timeZone:"Europe/Rome"}).slice(5,7)-1;
   return `<div class="kzb-k"><i></i>${L("Il tuo portafoglio","Your portfolio")}</div>
    <h3 class="kzb-t">${esc(L(p.nome,({conservativo:"Conservative",moderato:"Moderate",aggressivo:"Aggressive"}[p.id]||p.nome)))}${p.rischio?`<span class="kzb-tag">${esc(rischio(p))}</span>`:""}</h3>
    <div class="kzb-due">${r==null?"":`<div><small>${esc(maiusc(L(MESI[m],MONTHS[m])))}</small><b class="${r>0?"su":r<0?"giu":""}">${sg(r)}</b></div>`}
     ${n==null?"":`<div><small>${L("Prossima rotazione","Next rotation")}</small><b>${esc(traTxt(n))}</b><em>${esc(dataRot())}</em></div>`}</div>
    <button type="button" class="kzb-go" data-ben="vedi">${L("Analizza l'asset allocation","Analyse the asset allocation")}${FRECCIA}</button>
    <div class="kzb-f"><span></span><button type="button" data-ben="cambia">${L("Cambia profilo","Change profile")}</button></div>`;}
  // primo accesso: nessun profilo scelto
  const d=P.prossima?new Date(P.prossima+"T12:00:00Z"):null,vicina=n!=null&&n>=0&&n<=14;
  const gs=d?d.toLocaleDateString(EN()?"en-GB":"it-IT",{weekday:"long",timeZone:"UTC"}):"",mese=d?L(MESI[d.getUTCMonth()],MONTHS[d.getUTCMonth()]):"";
  return `<div class="kzb-k"><i></i>${vicina?L("Il portafoglio di "+mese,"The "+mese+" portfolio"):L("I portafogli modello","The model portfolios")}</div>
   <h3 class="kzb-t">${vicina?L(`Parte ${gs} ${d.getUTCDate()}. Scegli il tuo profilo.`,`It starts on ${gs} ${d.getUTCDate()}. Choose your profile.`):L("Scegli il tuo profilo.","Choose your profile.")}</h3>
   <p class="kzb-s">${L("Poi ti diciamo cosa comprare e quanto, sul tuo capitale.","Then we tell you what to buy and how much, on your capital.")}</p>
   <div class="kzb-pr">${P.profili.map(x=>`<button type="button" data-ben="scegli" data-p="${esc(x.id)}" style="--c:${COL[x.id]||"var(--acc)"}"><i></i><span><b>${esc(L(x.nome,({conservativo:"Conservative",moderato:"Moderate",aggressivo:"Aggressive"}[x.id]||x.nome)))}</b><small>${esc(rischio(x))}</small></span><em aria-hidden="true">&rsaquo;</em></button>`).join("")}</div>
   <button type="button" class="kzb-go" data-ben="test">${L("Non sai quale? Te lo diciamo in 1 minuto","Not sure? We tell you in 1 minute")}${FRECCIA}</button>`;}

 // v9.549 la card sta PRIMA della griglia #kpis (non dentro): dentro, a tutta larghezza, teneva vive le colonne vuote
 //   dell'auto-fit e sugli schermi larghi le altre card restavano strette con il vuoto a destra.
 let c=null;
 function disegna(){
  if(!c){c=document.createElement("div");c.className="kz kzb kzbv";c.addEventListener("click",clic);}
  if(!c.isConnected||c.nextElementSibling!==kp)kp.before(c);     // sempre subito sopra la riga delle card
  kp.classList.add("kzben");                                       // la classe puo' essere tolta da chi ridisegna la riga: si rimette
  const p=scelto();chiave=firma();c.innerHTML=html();c.dataset.stato=p?"scelto":"nuovo";chiuse();}
 // apre la scheda Portafogli sul profilo scelto (ebPortScegli nasce quando la scheda Portafogli e' disegnata)
 function vaiPort(id,poi){try{if(id)localStorage.setItem("ebProfilo",id);}catch(e){}
  try{if(typeof go=="function")go("port");}catch(e){console.warn("[EdgeValor] benvenuto: scheda Portafogli non aperta",e);}
  let k=0;const t=setInterval(()=>{k++;try{if(id&&window.ebPortScegli){ebPortScegli(id);id=null;}if(!id&&(!poi||poi())||k>20)clearInterval(t);}catch(e){clearInterval(t);}},250);}
 const clic=e=>{const b=e.target.closest("[data-ben]");if(!b)return;e.preventDefault();e.stopPropagation();const a=b.dataset.ben;
  if(a=="scegli"){console.log("[EdgeValor] benvenuto: profilo scelto",b.dataset.p);vaiPort(b.dataset.p);disegna();}
  else if(a=="vedi"){const p=scelto();console.log("[EdgeValor] benvenuto: apre il portafoglio",p&&p.id);vaiPort(p&&p.id,()=>{
   // v9.629 (Ya, 25/12/2026: "Vedi cosa comprare e quanto" ripeteva la scelta iniziale) il pulsante dice "Analizza l'asset
   //   allocation" e porta dritto a quella card nella scheda Portafogli (prima apriva solo la scheda, in cima)
   const c=document.querySelector("#port .np-all");if(!c||!c.offsetParent)return false;
   c.scrollIntoView({behavior:"smooth",block:"start"});console.log("[EdgeValor] benvenuto: aperta l'asset allocation");return true;});}
  else if(a=="cambia"){try{localStorage.removeItem("ebProfilo");}catch(_){}console.log("[EdgeValor] benvenuto: cambia profilo");disegna();}
  else if(a=="test"){console.log("[EdgeValor] benvenuto: apre il questionario");vaiPort(null,()=>window.ebPortTest?ebPortTest():false);}};

 // BORSE CHIUSE: una riga in fondo a "Prossimi dati ad alto impatto" (window.ebChiuse arriva da 04a_avvisi.js)
 function chiuse(){const l=kp.querySelector(".kz4 .kzl");if(!l)return;l.querySelectorAll(".kzlch").forEach(x=>x.remove());
  (window.ebChiuse||[]).forEach(f=>{const d=new Date(f.ymd+"T12:00:00Z"),g=maiusc(d.toLocaleDateString(EN()?"en-GB":"it-IT",{weekday:"short",timeZone:"UTC"}).replace(".",""));
   l.insertAdjacentHTML("beforeend",`<div class="kzlr kzlch" title="${esc(f.t)}"><span class="kzld">${esc(g)}<small>${f.ymd.slice(8,10)}/${f.ymd.slice(5,7)}</small></span><span class="kzlh"></span><b>${esc(f.t)}</b></div>`);});}
 window.addEventListener("eb-chiuse",chiuse);
 window.addEventListener("eb-live",()=>{if(c&&firma()!==chiave)disegna();});

 disegna();
 // il profilo puo' cambiare altrove (questionario, scheda Portafogli) e la riga in alto puo' essere ridisegnata: si ricontrolla
 setInterval(()=>{if(document.hidden)return;const k=firma();if(!c||k!==chiave||!c.isConnected||c.nextElementSibling!==kp||!kp.classList.contains("kzben"))disegna();},3000);
 window.ebBenvenuto={disegna,stato:()=>({profilo:(scelto()||{}).id||null,giorni:mancano(),rotazione:P.prossima,chiuse:window.ebChiuse||[]})};
 console.log("[EdgeValor] benvenuto: card pronta,",scelto()?"profilo "+scelto().id:"nessun profilo scelto","· rotazione",P.prossima,"tra",mancano(),"giorni");
}catch(e){console.error("[EdgeValor] benvenuto:",e);}})();
