/* ---------- 44b_comunita.js - v9.294 COMMUNITY della scheda "Costo della vita" (v9.304 aperta a tutti gli utenti con l'accesso) ----------
   Ya, 07-08/12/2026: "renderlo social", "like o dislike", poi "troppo incasinata, troppi click": versione SEMPLICE.
   COSA MOSTRA (un solo box sotto le spie)
     - "Community · Settimana N · si chiude domenica" e il tema della settimana scelto dai dati della scheda;
     - un solo bottone "Anche per me" con il numero di persone;
     - campo "Scrivi un commento…" con freccia di invio: nessun passaggio prima. Il soprannome si crea da solo
       dall'inizio dell'email (es. yahyaallouchi5@... -> "Yahyaa"); se e' gia' usato si aggiungono 2 cifre;
     - ultimi 2 commenti (nome + testo, sotto: "2 h fa", 👍, 👎) e "Vedi tutti i N commenti";
     - Segnala: tenendo premuto un commento (telefono) o con il tasto destro (PC), con conferma;
     - Moderazione: solo admin, una riga in fondo al box solo se ci sono commenti segnalati.
   REGOLE (fatte dal server, funzioni cv_* in Supabase): solo registrati, 2-500 caratteri, niente link,
     1 commento al minuto e 20 al giorno, alla 3a segnalazione il commento si nasconde e parte un'email al fondatore.
   DEBUG (F12 -> Console): ebComunita.monta(), ebComunita.stato() */
(function(){try{
 // v9.297 stanza = paese scelto nella scheda (selettore in alto); per ogni paese una community separata
 const PAESE_=()=>(window.ebCosto&&ebCosto.paese&&ebCosto.paese())||"IT";
 let PAESE=PAESE_();
 let SPIA="benzina";                    // "Anche per me" e' uno solo, sul tema: si salva sulla spia del tema (luce, gas, benzina, gasolio)
 const H=document.documentElement;
 let ST=null,carica=null,aperti=false,occupato=false,menu=null,MOD=[];
 // v9.310 (Ya, 09/12/2026) segnalazione VISIBILE accanto ai pollici (bandierina gialla) e ringraziamento a chi segnala;
 //   GRAZIE = commenti segnalati in questa visita (il messaggio resta finche' non si ricarica la pagina)
 const GRAZIE=new Set();
 // v9.542 commento in modifica (id) e menu "⋮" aperto (id)
 let MODIF=0,APERTO=0;
 // v9.310 link dall'email al fondatore: ?cv=<id commento> apre tutti i commenti e illumina quello segnalato
 let CV_LINK=0;try{CV_LINK=+new URLSearchParams(location.search).get("cv")||0;}catch(_){}
 const q=(s,r)=>(r||document).querySelector(s);
 const ex=t=>String(t==null?"":t).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const admin=()=>H.classList.contains("eb-admin");
 const loggato=()=>{try{return !!(window.ebAccount&&ebAccount.stato().sessione);}catch(_){return false;}};
 const rpc=(n,b)=>window.ebAccount&&ebAccount.rpc?ebAccount.rpc(n,b):Promise.reject(new Error("account non pronto"));
 const ERR={eliminato:"Questo commento è stato eliminato dal suo autore: non si può rimettere.",accesso:"Accedi per partecipare.",bloccato:"Il tuo account non può più scrivere nella Community.",
  lunghezza:"Il commento deve avere da 2 a 500 caratteri.",link:"I link non sono ammessi.",attendi:"Puoi scrivere un commento al minuto.",
  limite:"Hai raggiunto i 20 commenti di oggi.",tuo:"Non puoi votare un tuo commento."};
 const ICO={su:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M7 11v9H4v-9zM7 11l4-8a2 2 0 0 1 3 2l-1 5h6a2 2 0 0 1 2 2l-2 7a2 2 0 0 1-2 1H7"/></svg>',
  giu:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M17 13V4h3v9zM17 13l-4 8a2 2 0 0 1-3-2l1-5H5a2 2 0 0 1-2-2l2-7a2 2 0 0 1 2-1h10"/></svg>',
  flag:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg>',
  inv:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'};

 // quanto tempo fa
 function fa(iso){const s=(Date.now()-new Date(iso))/1000;
  if(s<60)return T("ora");if(s<3600)return Math.floor(s/60)+" "+T("min fa");if(s<86400)return Math.floor(s/3600)+" "+T("h fa");
  if(s<172800)return T("ieri");const d=new Date(iso);return d.getDate()+"/"+(d.getMonth()+1);}

 // TEMA DELLA SETTIMANA dai dati della scheda: bolletta se si e' mossa di almeno il 3% nel mese, se no il carburante
 //   con la variazione maggiore in 8 settimane (stessi numeri delle spie)
 // v9.297 tema dai dati del paese scelto: energia se si muove di almeno il 5% in un anno, poi alimentari, poi inflazione.
 //   "Anche per me" si salva sulle chiavi che il server accetta: energia -> "luce", alimentari -> "benzina", inflazione -> "gasolio".
 function tema(){const C=window.ebCosto&&ebCosto.dati(),P=C&&C.paesi&&C.paesi[PAESE];
  if(P&&P.k){const k=P.k,sg=(v,n)=>(v>0?"+":v<0?"−":"")+fx(Math.abs(v),n);
   if(k.NRG&&Math.abs(k.NRG.v)>=5){SPIA="luce";return `${T("Energia")} ${sg(k.NRG.v,0)}% ${T("in un anno: lo vedi anche nelle tue bollette?")}`;}
   if(k.FOOD&&Math.abs(k.FOOD.v)>=3){SPIA="benzina";return `${T("Alimentari")} ${sg(k.FOOD.v,1)}% ${T("in un anno: lo vedi anche nella spesa?")}`;}
   if(k.TOTAL){SPIA="gasolio";return `${T("Inflazione")} ${sg(k.TOTAL.v,1)}%: ${T("cosa noti nei prezzi della tua zona?")}`;}}const base=T("Cosa noti nei prezzi della tua zona questa settimana?");if(!C||!C.carb)return base;
  const sg=(v,n)=>{v=ebZ(v,n);return (v>0?"+":v<0?"−":"")+fx(Math.abs(v),n);},b=C.boll||{};
  const MM=typeof EB_LANG!="undefined"&&EB_LANG=="en"?["January","February","March","April","May","June","July","August","September","October","November","December"]
   :["gennaio","febbraio","marzo","aprile","maggio","giugno","luglio","agosto","settembre","ottobre","novembre","dicembre"];
  const bol=[[T("Bolletta luce"),b.luce,"luce"],[T("Bolletta gas"),b.gas,"gas"]].filter(x=>x[1]&&x[1].m1!=null&&Math.abs(x[1].m1)>=3).sort((x,y)=>Math.abs(y[1].m1)-Math.abs(x[1].m1))[0];
  if(bol){SPIA=bol[2];return `${bol[0]} ${sg(bol[1].m1,1)}% ${T("a")} ${MM[+bol[1].al.slice(5,7)-1]}: ${T("la vedi anche nella tua bolletta?")}`;}
  const car=[[T("Benzina"),C.carb.b,"benzina"],[T("Gasolio"),C.carb.g,"gasolio"]].filter(x=>x[1]&&x[1].d8!=null).sort((x,y)=>Math.abs(y[1].d8)-Math.abs(x[1].d8))[0];
  if(!car)return base;
  SPIA=car[2];
  return `${car[0]} ${sg(Math.round(car[1].d8*1000)/10,1).replace(/,0$/,"")} ${T("cent in 8 settimane: lo vedi anche dal tuo distributore?")}`;}
 const settN=s=>{const m=/W(\d+)/.exec(s||"");return m?+m[1]:"";};

 // soprannome automatico dall'inizio dell'email (solo lettere e numeri, 6 caratteri, iniziale maiuscola)
 function nickDaEmail(extra){const st=window.ebAccount&&ebAccount.stato&&ebAccount.stato(),em=st&&st.utente&&st.utente.email||"";
  let n=em.split("@")[0].replace(/[^A-Za-z0-9]/g,"").slice(0,6);if(n.length<3)n="Utente";
  return n[0].toUpperCase()+n.slice(1)+(extra?String(Math.floor(10+Math.random()*90)):"");}
 async function assicuraProfilo(){if(ST&&ST.profilo)return true;
  for(let i=0;i<4;i++){const r=await rpc("cv_profilo_salva",{p_nick:nickDaEmail(i>0),p_zona:null});if(r&&r.ok)return true;if(!r||r.errore!="nick_preso")return false;}
  return false;}

 // ---------- box
 function box(){const sez=q("#costo");if(!sez)return;const sp=q(".cvspie",sez);if(!sp&&!q(".cvslot",sez))return;
  sez.querySelectorAll(".cvanche").forEach(x=>x.remove());               // versione semplice: niente bottoni sulle spie
  const slot=q(".cvslot",sez);                                            // v9.297 colonna destra della panoramica
  let b=q(".cvcom",sez);if(!b){b=document.createElement("div");b.className="cvcom";}
  // v9.423 (Ya, 16/12/2026: "la scheda si chiama Community, voglio dare luce ai commenti") i commenti vanno IN CIMA,
  //   subito sotto il paese scelto; i dati di prezzi e bollette restano sotto come contesto
  const cima=q(".pa-h",sez);b.classList.add("cvtop");
  if(cima){const dopo=cima.nextElementSibling&&cima.nextElementSibling.classList.contains("infotesto")?cima.nextElementSibling:cima;if(dopo.nextElementSibling!==b)dopo.after(b);}
  else if(!b.isConnected){if(slot)slot.appendChild(b);else sp.insertAdjacentElement("afterend",b);}
  const titolo=tema(),s=ST||{},L=s.commenti||[],vis=aperti?L:L.slice(0,4),n=(s.anche&&s.anche[SPIA])||0,on=(s.mie_anche||[]).includes(SPIA);
  const blocc=s.profilo&&(s.profilo.bloccato||s.profilo.scrittura);
  const W=window.ebIdee||{},IC=W.ico||{},adm=admin();
  // v9.542 menu "⋮" del commento: le stesse voci della Community delle idee
  const voci=c=>{const v=[];
   if(c.mio&&!blocc)v.push(`<button type="button" role="menuitem" data-cvmod>${IC.mat||""}${T("Modifica")}</button>`);
   if(c.mio||adm)v.push(`<button type="button" role="menuitem" class="rosso" data-cvdel>${IC.cest||""}${T("Elimina")}</button>`);
   if(!c.mio&&!adm)v.push(c.segnalato?`<button type="button" role="menuitem" disabled>${IC.band||""}${T("Segnalato")}</button>`:`<button type="button" role="menuitem" class="giallo" data-cvseg>${IC.band||""}${T("Segnala")}</button>`);
   if(adm&&!c.mio)v.push(`<hr><button type="button" role="menuitem" class="giallo" data-cvcong="7">${IC.gel||""}${T("Congela utente 7 giorni")}</button>`,
    `<button type="button" role="menuitem" class="giallo" data-cvcong="30">${IC.gel||""}${T("Congela utente 30 giorni")}</button>`,
    `<button type="button" role="menuitem" class="rosso" data-cvblocca>${IC.stop||""}${T("Blocca utente")}</button>`,
    `<button type="button" role="menuitem" data-cvcong="0">${T("Sblocca utente")}</button>`);
   return v.join("");};
  const msg=c=>`<div class="cvmsg" data-id="${c.id}"><span class="cvav">${ex((c.nick||"?")[0].toUpperCase())}</span><div>
    ${MODIF==c.id?`<p><b>${ex(c.nick)}</b></p><form class="cvmodf idcmed"><textarea maxlength="500" rows="3" aria-label="${T("Modifica il commento")}">${ex(c.testo)}</textarea><p class="cverr2" hidden></p><div class="idfi"><button type="button" class="idbtn s" data-cvann>${T("Annulla")}</button><button type="submit" class="idbtn p s">${T("Applica")}</button></div></form>`:`<p><b>${ex(c.nick)}</b>${ex(c.testo)}</p>`}
    <div class="cvazioni"><small>${fa(c.creato)}${c.modificato?" · "+T("modificato"):""}</small>
     <button type="button" class="su${c.mio_voto==1?" on":""}" data-voto="1" aria-label="${T("D'accordo")}" title="${T("D'accordo")}">${ICO.su}<span>${c.su||0}</span></button>
     <button type="button" class="giu${c.mio_voto==-1?" on":""}" data-voto="-1" aria-label="${T("Non d'accordo")}" title="${T("Non d'accordo")}">${ICO.giu}<span>${c.giu||0}</span></button>
     </div>
    ${GRAZIE.has(c.id)?`<div class="idgrz"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>${T("Grazie. Analizzeremo la segnalazione entro 48 ore.")}</div>`:""}</div>
    <div class="idcmw"><button type="button" class="idcmx" data-cvpiu aria-haspopup="menu" aria-expanded="${APERTO==c.id}" aria-label="${T("Altre azioni")}" title="${T("Altre azioni")}">${IC.pt||"⋮"}</button>
     <div class="idcmm" role="menu"${APERTO==c.id?"":" hidden"}>${voci(c)}</div></div></div>`;
  b.innerHTML=`<div class="cvct">${/* v9.423 "Community" e' gia' nel selettore della scheda */""}<span>${window.ebCosto&&ebCosto.nome?ebCosto.nome(PAESE)+" · ":""}${T("Settimana")} ${settN(s.settimana)}</span>
    <button type="button" class="info" data-apri="cvi9" data-k="cvi9" aria-expanded="false" aria-label="${T("Come si legge")}">i</button></div>
   <p id="cvi9" class="sub infotesto">${T("Una discussione a settimana per paese, sul tema scelto dai dati della scheda: si chiude la domenica alle 23:59. Il nome mostrato è l'inizio della tua email, l'email non compare mai. Massimo 500 caratteri, niente link, un commento al minuto. 👍 D'accordo, 👎 Non d'accordo: i commenti con più 👍 salgono in cima. Per segnalare, modificare o eliminare un commento usa il menu ⋮.")}</p>
   <h4 class="cvtit">${ex(titolo)}</h4>
   <div class="cvbar"><button type="button" class="cvanche1${on?" on":""}" aria-pressed="${on}">${on?"✓ ":""}${T("Anche per me")}</button><small>${n} ${n==1?T("persona"):T("persone")}</small></div>
   ${blocc?`<p class="cvnota">${s.profilo.scrittura=="congelato"&&s.profilo.fino?T("Non puoi scrivere nella Community fino al ")+(W.giorno?W.giorno(s.profilo.fino):"")+".":T(ERR.bloccato)}</p>`:`<form class="cvin"><input name="t" maxlength="500" autocomplete="off" placeholder="${T("Scrivi un commento…")}" aria-label="${T("Scrivi un commento…")}"><button class="cvinv" aria-label="${T("Invia")}">${ICO.inv}</button></form><p class="cverr" hidden></p>`}
   ${L.length?vis.map(msg).join(""):`<p class="cvnota">${T("Ancora nessun commento: scrivi tu il primo.")}</p>`}
   ${!aperti&&L.length>4?`<button type="button" class="cvaltri">${T("Vedi tutti i")} ${L.length} ${T("commenti")}</button>`:""}
   ${admin()&&MOD.length?`<button type="button" class="cvmodl">${T("Moderazione")}: ${etiMod()}</button><div class="cvmodbox" hidden></div>`:""}`;}
 // v9.614 la riga dice cosa c'e' davvero: i segnalati se ce ne sono, altrimenti i nascosti (prima diceva sempre
 //   "segnalato", anche per un commento con 0 segnalazioni)
 function etiMod(){const sg=MOD.filter(c=>c.segnalazioni>0).length,n=sg||MOD.length;
  return n+" "+(sg?(n==1?T("commento segnalato"):T("commenti segnalati")):(n==1?T("commento nascosto"):T("commenti nascosti")));}

 // v9.310 dal link dell'email: scorre al commento (o alla sua riga in Moderazione) e lo illumina per qualche secondo
 function vaiLink(){if(!CV_LINK)return;const id=CV_LINK;CV_LINK=0;
  if(admin()&&MOD.some(c=>c.id==id))mostraMod();
  const el=q(`#costo .cvmsg[data-id="${id}"]`)||q(`#costo .cvmodr[data-id="${id}"]`);if(!el)return;
  el.classList.add("cvlink");el.scrollIntoView({behavior:"smooth",block:"center"});setTimeout(()=>el.classList.remove("cvlink"),6000);}
 // ---------- moderazione (solo admin)
 function leggiMod(){if(!admin())return Promise.resolve();return rpc("cv_admin_lista",{}).then(r=>{MOD=Array.isArray(r)?r:[];}).catch(()=>{MOD=[];});}
 // v9.614 (Ya: "cancello il mio commento e dopo esce segnalato") un commento eliminato dal suo autore (eliminato=true dal
 //   server) non ha "Rimetti": all'autore e' stato detto che non si recupera. Compare qui solo se era stato segnalato.
 function mostraMod(){const d=q("#costo .cvmodbox");if(!d)return;d.hidden=!d.hidden;
  d.innerHTML=MOD.map(c=>`<div class="cvmodr" data-id="${c.id}"><div><b>${ex(c.nick)}</b> · ${c.segnalazioni} ${T("segnalazioni")}${c.eliminato?" · "+T("eliminato dall'autore"):c.nascosto?" · "+T("nascosto"):""}${c.bloccato?" · "+T("bloccato"):""}<p>${ex(c.testo)}</p></div>
   <div class="cvmodb">${c.eliminato?"":c.nascosto?`<button data-az="mostra">${T("Rimetti")}</button>`:`<button data-az="nascondi">${T("Nascondi")}</button>`}${c.bloccato?`<button data-az="sblocca">${T("Sblocca utente")}</button>`:`<button data-az="blocca">${T("Blocca utente")}</button>`}</div></div>`).join("");}

 function errore(cod){const p=q("#costo .cverr");if(!p)return;p.textContent=T(ERR[cod]||"Operazione non riuscita: riprova tra poco.");p.hidden=false;}

 // ---------- lettura dal server e disegno
 function leggi(){return Promise.all([rpc("cv_stanza",{p_paese:PAESE,p_limite:100}),leggiMod()]).then(([r])=>{ST=r||{};if(CV_LINK)aperti=true;box();vaiLink();})
  .catch(e=>{console.warn("[EdgeValor] community: stanza non letta",e);});}
 function monta(){const sez=q("#costo");if(!sez)return;
  const p=PAESE_();if(p!==PAESE){PAESE=p;ST=null;aperti=false;menu=null;}             // cambio paese: altra stanza
  // v9.304 (Ya, 09/12/2026: "community aperta a tutti") per tutti gli utenti con l'accesso (il server accetta solo utenti autenticati)
  if(!loggato()){sez.querySelectorAll(".cvcom,.cvanche").forEach(x=>x.remove());return;}
  if(ST)box();
  if(!carica)carica=leggi().finally(()=>{carica=null;});}
 const esegui=(p,dopo)=>{occupato=true;return p.then(r=>{if(r&&r.ok===false&&r.errore)errore(r.errore);return leggi();}).catch(()=>errore()).finally(()=>{occupato=false;dopo&&dopo();});};

 // ---------- clic, tasto destro e pressione lunga (un solo ascoltatore per tipo)
 document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("#costo .cvcom");if(!b||occupato)return;
  if(e.target.closest(".cvanche1")){esegui(rpc("cv_anche_tocca",{p_paese:PAESE,p_spia:SPIA}));return;}
  const v=e.target.closest(".cvazioni [data-voto]");
  if(v&&!v.disabled){const id=+v.closest(".cvmsg").dataset.id;esegui(rpc("cv_vota",{p_commento:id,p_voto:v.classList.contains("on")?0:+v.dataset.voto}));return;}
  // v9.542 menu "⋮"
  const cm=e.target.closest(".cvmsg"),id=cm?+cm.dataset.id:0,c=id?((ST&&ST.commenti)||[]).find(k=>k.id==id)||{}:{},W=window.ebIdee||{};
  if(e.target.closest("[data-cvpiu]")){APERTO=APERTO==id?0:id;box();return;}
  if(e.target.closest("[data-cvmod]")){APERTO=0;MODIF=id;box();const a=q(`#costo .cvmsg[data-id="${id}"] textarea`);if(a){a.focus();a.setSelectionRange(a.value.length,a.value.length);}return;}
  if(e.target.closest("[data-cvann]")){MODIF=0;box();return;}
  if(e.target.closest("[data-cvdel]")){APERTO=0;box();const fai=()=>esegui(rpc("cv_commento_togli",{p_commento:id}).then(r=>{console.log("[EdgeValor] community costo: commento eliminato",id,r);return r;}));
   if(W.conferma)W.conferma(T("Eliminare il commento?"),T("Elimina"),fai,c.mio?T("Sei sicuro di voler eliminare il tuo commento? Non si può recuperare."):T("Il commento sparisce per tutti."),"rosso");else fai();return;}
  if(e.target.closest("[data-cvseg]")){APERTO=0;box();const fai=m=>{GRAZIE.add(id);esegui(rpc("cv_segnala_motivo",{p_commento:id,p_motivo:m}).then(r=>{console.log("[EdgeValor] community costo: segnalazione",id,m,r);return r;}));};
   if(W.motivo)W.motivo(fai);else fai("altro");return;}
  if(e.target.closest("[data-cvblocca]")){APERTO=0;box();const nk=c.nick;if(W.conferma)W.conferma(T("Bloccare questo utente? Non potrà più pubblicare né commentare."),T("Blocca"),()=>esegui(rpc("idee_admin_blocca",{p_nick:nk,p_blocca:true})),"","rosso");return;}
  const cg=e.target.closest("[data-cvcong]");
  if(cg){APERTO=0;box();const g=+cg.dataset.cvcong,nk=c.nick;
   if(!g){esegui(rpc("idee_admin_congela",{p_nick:nk,p_giorni:0}).then(()=>rpc("idee_admin_blocca",{p_nick:nk,p_blocca:false})));return;}
   const fino=W.giorno?W.giorno(Date.now()+g*864e5):"";
   if(W.conferma)W.conferma(T("Congelare")+" "+nk+" "+T("per")+" "+g+" "+T("giorni")+"?",T("Congela"),()=>esegui(rpc("idee_admin_congela",{p_nick:nk,p_giorni:g}).then(r=>{console.log("[EdgeValor] community costo: congelato",nk,g,r);return r;})),
    T("Fino al")+" "+fino+" "+T("non potrà pubblicare idee né commentare in tutta la Community. Poi si sblocca da solo."));return;}
  if(e.target.closest(".cvaltri")){aperti=true;box();return;}
  if(e.target.closest(".cvmodl")){mostraMod();return;}
  const m=e.target.closest(".cvmodb [data-az]");
  if(m){esegui(rpc("cv_admin_azione",{p_commento:+m.closest(".cvmodr").dataset.id,p_azione:m.dataset.az}));}});
 function chiediSegnala(el){const c=el&&el.closest&&el.closest("#costo .cvmsg");if(!c||MODIF)return false;APERTO=+c.dataset.id;box();return true;}
 // v9.542 il menu "⋮" si chiude con un clic fuori o con Esc
 document.addEventListener("pointerdown",e=>{if(APERTO&&!(e.target.closest&&e.target.closest("#costo .idcmw"))){APERTO=0;box();}},true);
 addEventListener("keydown",e=>{if(e.key=="Escape"&&APERTO){APERTO=0;box();}});
 document.addEventListener("contextmenu",e=>{if(chiediSegnala(e.target))e.preventDefault();});
 let tim=0;
 document.addEventListener("touchstart",e=>{const c=e.target.closest&&e.target.closest("#costo .cvmsg");if(!c||e.target.closest("button"))return;
  clearTimeout(tim);tim=setTimeout(()=>chiediSegnala(c),600);},{passive:true});
 ["touchend","touchmove","touchcancel"].forEach(t=>document.addEventListener(t,()=>clearTimeout(tim),{passive:true}));
 document.addEventListener("submit",async e=>{const f=e.target;if(!f.closest||!f.closest("#costo .cvcom"))return;e.preventDefault();if(occupato)return;
  if(f.classList.contains("cvmodf")){const id=+f.closest(".cvmsg").dataset.id,a=f.querySelector("textarea"),er=f.querySelector(".cverr2"),t=a.value.trim();
   const no=k=>{er.textContent=T(ERR[k]||(k=="congelato"?"Non puoi scrivere nella Community in questo periodo.":"Operazione non riuscita: riprova tra poco."));er.hidden=false;};
   if(t.length<2){no("lunghezza");return;}occupato=true;
   try{const r=await rpc("cv_commento_modifica",{p_commento:id,p_testo:t});console.log("[EdgeValor] community costo: commento modificato",id,r);
    if(r&&r.ok){MODIF=0;await leggi();}else no(r&&r.errore);}catch(_){no();}finally{occupato=false;}return;}
  const t=f.t.value.trim();if(t.length<2){errore("lunghezza");return;}
  occupato=true;const bt=q(".cvinv",f);bt&&(bt.disabled=true);
  try{if(!await assicuraProfilo()){errore();return;}
   const r=await rpc("cv_scrivi",{p_paese:PAESE,p_testo:t});
   if(r&&r.ok){f.t.value="";aperti=false;await leggi();}else errore(r&&r.errore);}
  catch(_){errore();}finally{occupato=false;bt&&(bt.disabled=false);}});

 // l'admin si scopre dopo il login (36_account.js mette html.eb-admin): si rimonta quando cambia
 let eraAdmin=admin();
 new MutationObserver(()=>{const a=admin();if(a!==eraAdmin){eraAdmin=a;monta();}}).observe(H,{attributes:true,attributeFilter:["class"]});
 // v9.304 accesso o uscita dall'account: la community compare o sparisce senza ricaricare la pagina
 let eraDentro=loggato();setInterval(()=>{const d=loggato();if(d!==eraDentro){eraDentro=d;ST=null;monta();}},4000);
 window.ebComunita={monta,stato:()=>ST};
 monta();
}catch(e){console.error("[EdgeValor] community:",e);}})();
