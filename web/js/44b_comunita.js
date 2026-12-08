/* ---------- 44b_comunita.js - v9.292 COMMUNITY della scheda "Costo della vita" (per ora SOLO ADMIN/fondatore) ----------
   Ya, 07-08/12/2026: "renderlo social: commenti per tema", "like o dislike come sui social", stanza per paese.
   COSA FA
     - "Anche per me" in fondo a ogni spia (benzina, gasolio, luce, gas): un tocco mette, il secondo toglie;
     - box "Community": tema della settimana scelto dai dati della scheda, campo per scrivere, commenti con
       👍 D'accordo / 👎 Non d'accordo e "Segnala"; i commenti con piu' 👍 salgono in cima;
     - moderazione (solo admin): commenti segnalati o nascosti con Rimetti / Nascondi / Blocca utente.
   REGOLE (fatte dal server, funzioni cv_* in Supabase, tabelle senza accesso diretto):
     solo registrati; soprannome 3-20 caratteri; 2-500 caratteri; niente link; 1 commento al minuto e 20 al giorno;
     alla 3a segnalazione il commento si nasconde e parte un'email al fondatore. L'email dell'utente non compare mai.
   STANZE: una per paese e per settimana (ora italiana, si chiude la domenica alle 23:59). Per ora solo IT.
   DEBUG (F12 -> Console): ebComunita.monta(), ebComunita.stato() */
(function(){try{
 const PAESE="IT";
 const H=document.documentElement;
 let ST=null,carica=null,aperti=false,occupato=false;
 const q=(s,r)=>(r||document).querySelector(s);
 // escape completo (anche le virgolette: i testi finiscono anche negli attributi)
 const ex=t=>String(t==null?"":t).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const admin=()=>H.classList.contains("eb-admin");
 const rpc=(n,b)=>window.ebAccount&&ebAccount.rpc?ebAccount.rpc(n,b):Promise.reject(new Error("account non pronto"));
 const ERR={accesso:"Accedi per partecipare.",profilo:"Scegli prima un soprannome.",bloccato:"Il tuo account non può più scrivere nella Community.",
  lunghezza:"Il commento deve avere da 2 a 500 caratteri.",link:"I link non sono ammessi.",attendi:"Puoi scrivere un commento al minuto.",
  limite:"Hai raggiunto i 20 commenti di oggi.",nick:"Soprannome: da 3 a 20 caratteri, solo lettere, numeri, punto, trattino.",
  nick_preso:"Soprannome già usato: scegline un altro.",zona:"Provincia: la sigla di 2 lettere (es. MN).",tuo:"Non puoi votare un tuo commento."};
 const ICO={su:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M7 11v9H4v-9zM7 11l4-8a2 2 0 0 1 3 2l-1 5h6a2 2 0 0 1 2 2l-2 7a2 2 0 0 1-2 1H7"/></svg>',
  giu:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M17 13V4h3v9zM17 13l-4 8a2 2 0 0 1-3-2l1-5H5a2 2 0 0 1-2-2l2-7a2 2 0 0 1 2-1h10"/></svg>',
  fl:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4h11l-1 4 4 4H5"/></svg>'};

 // quanto tempo fa (ora italiana del browser)
 function fa(iso){const s=(Date.now()-new Date(iso))/1000;
  if(s<60)return T("ora");if(s<3600)return Math.floor(s/60)+" "+T("min fa");if(s<86400)return Math.floor(s/3600)+" "+T("h fa");
  if(s<172800)return T("ieri");const d=new Date(iso);return d.getDate()+"/"+(d.getMonth()+1);}

 // TEMA DELLA SETTIMANA dai dati della scheda: bolletta se si e' mossa di almeno il 3% nel mese, se no il carburante
 //   con la variazione maggiore in 8 settimane (stessi numeri delle spie: nessun dato inventato)
 function tema(){const C=window.ebCosto&&ebCosto.dati();if(!C||!C.carb)return T("Cosa noti nei prezzi della tua zona questa settimana?");
  const sg=(v,n)=>(v>0?"+":v<0?"−":"")+fx(Math.abs(v),n),b=C.boll||{};
  const bol=[["luce",T("Bolletta luce"),b.luce],["gas",T("Bolletta gas"),b.gas]].filter(x=>x[2]&&x[2].m1!=null&&Math.abs(x[2].m1)>=3).sort((x,y)=>Math.abs(y[2].m1)-Math.abs(x[2].m1))[0];
  const MM=typeof EB_LANG!="undefined"&&EB_LANG=="en"?["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]:["gen","feb","mar","apr","mag","giu","lug","ago","set","ott","nov","dic"];
  const ms=a=>a?MM[+a.slice(5,7)-1]+" "+a.slice(0,4):"";
  if(bol)return `${bol[1]} ${sg(bol[2].m1,1)}% ${T("a")} ${ms(bol[2].al)}: ${T("la vedi anche nella tua bolletta?")}`;
  const car=[[T("Benzina"),C.carb.b],[T("Gasolio"),C.carb.g]].filter(x=>x[1]&&x[1].d8!=null).sort((x,y)=>Math.abs(y[1].d8)-Math.abs(x[1].d8))[0];
  if(!car)return T("Cosa noti nei prezzi della tua zona questa settimana?");
  const c=Math.round(car[1].d8*1000)/10;
  return `${car[0]} ${sg(c,1).replace(/,0$/,"")} ${T("cent in 8 settimane: lo vedi anche dal tuo distributore?")}`;}

 function settLabel(s){const m=/W(\d+)/.exec(s||"");return m?T("Settimana")+" "+(+m[1]):T("Questa settimana");}

 // ---------- "Anche per me" sulle spie
 function anche(){const sez=q("#costo");if(!sez)return;
  sez.querySelectorAll(".cvspia[data-spia]").forEach(sp=>{const k=sp.dataset.spia;let r=q(".cvanche",sp);
   if(!r){r=document.createElement("div");r.className="cvanche";sp.appendChild(r);}
   const n=(ST&&ST.anche&&ST.anche[k])||0,on=!!(ST&&(ST.mie_anche||[]).includes(k));
   r.innerHTML=`<button type="button" class="${on?"on":""}" aria-pressed="${on}" data-anche="${k}">${on?"✓ ":""}${T("Anche per me")}</button><small>${n} ${n==1?T("persona"):T("persone")}</small>`;});}

 // ---------- box Community
 function box(){const sez=q("#costo");if(!sez)return;const sp=q(".cvspie",sez);if(!sp)return;
  let b=q(".cvcom",sez);if(!b){b=document.createElement("div");b.className="cvbox cvcom";sp.insertAdjacentElement("afterend",b);}
  const s=ST||{},pf=s.profilo,L=s.commenti||[],vis=aperti?L:L.slice(0,3);
  const scrivi=!pf?`<form class="cvnick"><span class="cvav">?</span><div><b>${T("Scegli come comparire nella Community")}</b>
     <div class="cvnrow"><input name="nick" maxlength="20" placeholder="${T("Soprannome")}" autocomplete="off"><input name="zona" maxlength="3" placeholder="${T("Provincia (es. MN)")}" autocomplete="off"><button class="cvpub">${T("Salva")}</button></div>
     <small>${T("La tua email non compare mai.")}</small><p class="cverr" hidden></p></div></form>`
   :pf.bloccato?`<p class="cvnota">${T(ERR.bloccato)}</p>`
   :`<form class="cvscrivi"><span class="cvav">${ex((pf.nick||"?")[0].toUpperCase())}</span><div><textarea name="t" maxlength="500" placeholder="${T("Cosa vedi nella tua zona? Prezzo, distributore, bolletta…")}"></textarea>
     <div class="cvpie"><span>${T("Scrivi come")} <b>${ex(pf.nick)}</b>${pf.zona?" · "+ex(pf.zona):""}</span><span class="cvcont">0/500</span><button class="cvpub">${T("Pubblica")}</button></div><p class="cverr" hidden></p></div></form>`;
  const msg=c=>`<div class="cvmsg" data-id="${c.id}"><span class="cvav">${ex((c.nick||"?")[0].toUpperCase())}</span><div>
    <div class="cvmt"><b>${ex(c.nick)}</b>${c.zona?`<span class="zona">${ex(c.zona)}</span>`:""}<span>${fa(c.creato)}</span></div><p>${ex(c.testo)}</p>
    <div class="cvazioni">
     <button type="button" class="su${c.mio_voto==1?" on":""}" data-voto="1" ${c.mio?"disabled":""} aria-label="${T("D'accordo")}" title="${T("D'accordo")}">${ICO.su}<span>${c.su||0}</span></button>
     <button type="button" class="giu${c.mio_voto==-1?" on":""}" data-voto="-1" ${c.mio?"disabled":""} aria-label="${T("Non d'accordo")}" title="${T("Non d'accordo")}">${ICO.giu}<span>${c.giu||0}</span></button>
     ${c.mio?"":`<button type="button" class="fl${c.segnalato?" on":""}" data-segnala ${c.segnalato?"disabled":""}>${ICO.fl}<span>${c.segnalato?T("Segnalato"):T("Segnala")}</span></button>`}</div></div></div>`;
  const pt=s.partecipanti||0;
  b.innerHTML=`<h4>Community<small>· ${pt} ${pt==1?T("partecipante questa settimana"):T("partecipanti questa settimana")}</small><button type="button" class="info" data-apri="cvi9" data-k="cvi9" aria-expanded="false" aria-label="${T("Come si legge")}">i</button></h4>
   <p id="cvi9" class="sub infotesto">${T("Una discussione a settimana sul tema scelto dai dati della scheda: si chiude la domenica alle 23:59. Solo utenti registrati, con soprannome: l'email non compare mai. Massimo 500 caratteri, niente link, un commento al minuto. 👍 D'accordo e 👎 Non d'accordo: i commenti con più 👍 salgono in cima. Un commento segnalato da 3 persone si nasconde e viene controllato.")}</p>
   <div class="cvtema"><b class="sett">${settLabel(s.settimana)}</b><div>${ex(tema())}<small>${T("Tema scelto dai dati della settimana · si chiude domenica alle 23:59")}</small></div></div>
   ${scrivi}
   ${L.length?vis.map(msg).join(""):`<p class="cvnota">${T("Ancora nessun commento: scrivi tu il primo.")}</p>`}
   ${!aperti&&L.length>3?`<button type="button" class="cvaltri">${L.length==4?T("Mostra l'altro commento"):T("Mostra altri")+" "+(L.length-3)+" "+T("commenti")}</button>`:""}
   ${admin()?`<details class="cvmod"><summary>${T("Moderazione")} <span class="cvmodn"></span></summary><div class="cvmodl"><p class="cvnota">…</p></div></details>`:""}`;
  // ri-applica lo stato aperto/chiuso della (i) (01_base.js la gestisce con infoAperte)
  const ta=q("textarea",b);if(ta){const cn=q(".cvcont",b);ta.addEventListener("input",()=>{cn.textContent=ta.value.length+"/500";});}
  if(admin())moderazione(b);}

 // ---------- moderazione (solo admin)
 function moderazione(b){rpc("cv_admin_lista",{}).then(r=>{r=Array.isArray(r)?r:[];const n=q(".cvmodn",b),l=q(".cvmodl",b);if(!n||!l)return;
   n.textContent=r.length?"("+r.length+")":"";
   l.innerHTML=r.length?r.map(c=>`<div class="cvmodr" data-id="${c.id}"><div><b>${ex(c.nick)}</b> · ${ex(c.paese)} · ${c.segnalazioni} ${T("segnalazioni")}${c.nascosto?" · <em>"+T("nascosto")+"</em>":""}${c.bloccato?" · <em>"+T("bloccato")+"</em>":""}<p>${ex(c.testo)}</p></div>
     <div class="cvmodb">${c.nascosto?`<button data-az="mostra">${T("Rimetti")}</button>`:`<button data-az="nascondi">${T("Nascondi")}</button>`}${c.bloccato?`<button data-az="sblocca">${T("Sblocca utente")}</button>`:`<button data-az="blocca">${T("Blocca utente")}</button>`}</div></div>`).join("")
    :`<p class="cvnota">${T("Nessun commento segnalato.")}</p>`;}).catch(e=>console.warn("[EdgeValor] community: moderazione non letta",e));}

 function errore(form,cod){const p=q(".cverr",form);if(!p)return;p.textContent=T(ERR[cod]||"Operazione non riuscita: riprova tra poco.");p.hidden=false;}

 // ---------- lettura dal server e disegno
 function leggi(){return rpc("cv_stanza",{p_paese:PAESE,p_limite:100}).then(r=>{ST=r||{};anche();box();})
  .catch(e=>{console.warn("[EdgeValor] community: stanza non letta",e);});}
 function monta(){const sez=q("#costo");if(!sez)return;
  if(!admin()){sez.querySelectorAll(".cvcom,.cvanche").forEach(x=>x.remove());return;}     // per ora solo fondatore
  if(ST){anche();box();}                       // ridisegno immediato con l'ultimo stato (cambio lingua, ridisegno scheda)
  if(!carica)carica=leggi().finally(()=>{carica=null;});}

 // ---------- clic (un solo ascoltatore sulla sezione)
 document.addEventListener("click",e=>{const sez=q("#costo");if(!sez||!sez.contains(e.target)||occupato)return;
  const a=e.target.closest("[data-anche]");
  if(a){occupato=true;rpc("cv_anche_tocca",{p_paese:PAESE,p_spia:a.dataset.anche}).then(r=>{if(r&&r.ok)return leggi();}).finally(()=>{occupato=false;});return;}
  const v=e.target.closest(".cvazioni [data-voto]");
  if(v&&!v.disabled){const id=+v.closest(".cvmsg").dataset.id,voto=v.classList.contains("on")?0:+v.dataset.voto;
   occupato=true;rpc("cv_vota",{p_commento:id,p_voto:voto}).then(()=>leggi()).finally(()=>{occupato=false;});return;}
  const f=e.target.closest(".cvazioni [data-segnala]");
  if(f&&!f.disabled){const id=+f.closest(".cvmsg").dataset.id;occupato=true;rpc("cv_segnala",{p_commento:id}).then(()=>leggi()).finally(()=>{occupato=false;});return;}
  if(e.target.closest(".cvaltri")){aperti=true;box();return;}
  const m=e.target.closest(".cvmodb [data-az]");
  if(m){const id=+m.closest(".cvmodr").dataset.id;occupato=true;rpc("cv_admin_azione",{p_commento:id,p_azione:m.dataset.az}).then(()=>leggi()).finally(()=>{occupato=false;});}});
 document.addEventListener("submit",e=>{const f=e.target;if(!f.closest||!f.closest("#costo .cvcom"))return;e.preventDefault();if(occupato)return;
  const bt=q(".cvpub",f);occupato=true;bt&&(bt.disabled=true);
  const fine=()=>{occupato=false;bt&&(bt.disabled=false);};
  if(f.classList.contains("cvnick")){rpc("cv_profilo_salva",{p_nick:f.nick.value,p_zona:f.zona.value}).then(r=>{if(r&&r.ok)return leggi();errore(f,r&&r.errore);}).catch(()=>errore(f)).finally(fine);return;}
  rpc("cv_scrivi",{p_paese:PAESE,p_testo:f.t.value}).then(r=>{if(r&&r.ok){aperti=false;return leggi();}errore(f,r&&r.errore);}).catch(()=>errore(f)).finally(fine);});

 // l'admin si scopre dopo il login (36_account.js mette html.eb-admin): si rimonta quando cambia
 let eraAdmin=admin();
 new MutationObserver(()=>{const a=admin();if(a!==eraAdmin){eraAdmin=a;monta();}}).observe(H,{attributes:true,attributeFilter:["class"]});
 window.ebComunita={monta,stato:()=>ST};
 monta();
}catch(e){console.error("[EdgeValor] community:",e);}})();
