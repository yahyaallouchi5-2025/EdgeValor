/* ---------- 44d_idee.js - v9.475 COMMUNITY DELLE IDEE (Ya, 19/12/2026: "come il social interno di TradingView") ----------
   COSA FA
     1) PUBBLICA DAL GRAFICO: il pulsante "Pubblica" del grafico (13c_candele.js, [data-pub]) passa qui l'immagine del
        grafico com'e' in quel momento; si apre la finestra con titolo, direzione (Long / Short / Neutro) e analisi.
        L'immagine va nello spazio "istantanee" (come "Copia link dell'immagine"), l'idea nella tabella idee.
     2) SCHEDA COMMUNITY (#idee): griglia delle idee con miniatura, strumento, timeframe, direzione, autore, voti e
        commenti. In alto: In evidenza / Piu' recenti / Seguiti / Le mie idee; filtri per mercato e direzione.
     3) IDEA APERTA: grafico grande, analisi, mi piace / non mi piace, commenti, Segui, Copia link, Segnala (con motivo),
        "Apri sul grafico dal vivo".
     4) PROFILO: soprannome, descrizione, idee, follower, seguiti, mi piace ricevuti e tutte le sue idee.
   REGOLE (fatte dal server, funzioni idee_* di Supabase): solo registrati, Basic compresi (il grafico pero' e' Premium); niente link;
     5 idee e 40 commenti al giorno; alla 3a segnalazione l'idea o il commento si nasconde e parte un'email al fondatore.
   ACCENSIONE: interruttore privato.interruttori 'idee_tutti' (spento = solo il fondatore). idee_stato() dice se e' accesa:
     allora la pagina prende la classe "eb-idee" (pulsante Pubblica visibile) e window.ebIdeeOn = true (03_navigazione.js:
     la voce Paesi porta alla Community, selettore a tre voci Community / Paesi / Potere d'acquisto).
   COLLEGAMENTI: ebAccount (rpc, file, db, pubblico), apriGrafico, go, chiudiGrafico. Se qualcosa manca la scheda resta
     vuota e il resto del terminale non cambia.
   DEBUG (F12 -> Console): ebIdee.stato(), ebIdee.apri(id), ebIdee.profilo("Nick"); log con "[EdgeValor] community". */
(function(){try{
 const EN=()=>typeof EB_LANG!="undefined"&&EB_LANG=="en";
 const L=(it,en)=>EN()?en:it;
 const H=document.documentElement;
 const sez=()=>document.getElementById("idee");
 const ex=t=>String(t==null?"":t).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const A=()=>window.ebAccount;
 const loggato=()=>{try{return !!(A()&&A().stato().sessione);}catch(_){return false;}};
 const rpc=(n,b)=>A()&&A().rpc?A().rpc(n,b):Promise.reject(new Error("account non pronto"));
 const img=id=>A()&&A().pubblico?A().pubblico("istantanee/x/"+encodeURIComponent(id)+".png"):"";
 // stato della scheda: vista aperta, filtri, permessi letti dal server
 const S={on:false,admin:false,pubblica:false,nick:null,scrittura:null,fino:null,cm:0,grazie:new Set(),vista:"feed",tab:"evidenza",mercato:null,dir:null,idea:null,profilo:null,lista:null,carica:0};
 const MERCATI=["Forex","Indici","Materie prime","Crypto","Azioni"];
 const MERC_EN={"Forex":"Forex","Indici":"Indices","Materie prime":"Commodities","Crypto":"Crypto","Azioni":"Stocks","Altro":"Other"};
 const TF=()=>({h:L("1 ora","1 hour"),"4h":L("4 ore","4 hours"),d:L("Giornaliero","Daily"),w:L("Settimanale","Weekly"),m:L("Mensile","Monthly")});
 // v9.494 (Ya: "Giornaliero non l'ho capita") sigla del timeframe come su TradingView: 1H, 4H, 1D, 1W, 1M
 const TFC={h:"1H","4h":"4H",d:"1D",w:"1W",m:"1M"};
 // data della testata dell'idea, una volta sola: "19 dic 2026 · 19:31"
 const dataLunga=t=>{const x=new Date(t);return x.toLocaleDateString(EN()?"en-GB":"it-IT",{day:"numeric",month:"short",year:"numeric"})+" · "+x.toLocaleTimeString(EN()?"en-GB":"it-IT",{hour:"2-digit",minute:"2-digit"});};
 const ERR=()=>({accesso:L("Accedi per partecipare.","Sign in to take part."),premium:L("Pubblicare un'idea è riservato a Premium.","Publishing an idea is for Premium."),
  bloccato:L("Il tuo account non può più scrivere nella Community.","Your account can no longer write in the Community."),
  congelato:L("Non puoi scrivere nella Community fino al ","You cannot write in the Community until ")+giorno(S.fino)+".",
  titolo:L("Il titolo deve avere da 8 a 80 caratteri.","The title must be 8 to 80 characters."),
  testo:L("L'analisi deve avere da 30 a 2.000 caratteri.","The analysis must be 30 to 2,000 characters."),
  link:L("Link e contatti non sono ammessi.","Links and contacts are not allowed."),
  limite:L("Hai raggiunto il limite di oggi.","You reached today's limit."),
  lunghezza:L("Il testo è troppo corto o troppo lungo.","The text is too short or too long."),
  attendi:L("Aspetta qualche secondo prima di scrivere ancora.","Wait a few seconds before writing again."),
  tuo:L("Non puoi farlo su un contenuto tuo.","You cannot do this on your own content."),
  assente:L("Contenuto non più disponibile.","Content no longer available."),
  nick:L("Il nome utente deve avere da 3 a 20 caratteri: lettere, numeri, punto, trattino.","The username must be 3 to 20 characters: letters, numbers, dot, hyphen."),
  nick_preso:L("Questo nome utente non è disponibile.","This username is not available."),
  immagine:L("Immagine non salvata, riprova.","Image not saved, try again."),doppia:L("Questa idea è già pubblicata.","This idea is already published.")});
 const giorno=t=>{try{return t?new Date(t).toLocaleDateString(EN()?"en-GB":"it-IT",{day:"numeric",month:"short"}):"?";}catch(_){return "?";}};
 const errore=k=>ERR()[k]||L("Non riuscito, riprova.","It did not work, try again.");
 // v9.541 risposta del server con errore: se e' "congelato" ricorda fino a quando, poi il testo
 const erroreR=k=>{if(k&&k.errore=="congelato"&&k.fino){S.scrittura="congelato";S.fino=k.fino;}return errore(k&&k.errore);};
 const ICO={su:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11v9H4v-9zM7 11l4-8a2 2 0 0 1 3 2l-1 5h6a2 2 0 0 1 2 2l-2 7a2 2 0 0 1-2 1H7"/></svg>',
  giu:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 13V4h3v9zM17 13l-4 8a2 2 0 0 1-3-2l1-5H5a2 2 0 0 1-2-2l2-7a2 2 0 0 1 2-1h10"/></svg>',
  com:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>',
  pub:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M5 20h14"/></svg>',
  link:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/></svg>',
  band:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg>',
  salva:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h12v17l-6-4.5L6 21z"/></svg>',
  x:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  pt:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="19" r="1.6"/></svg>',
  mat:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/></svg>',
  cest:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
  gel:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M9 4l3 2 3-2M9 20l3-2 3 2"/></svg>',
  stop:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/></svg>',
  lucc:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>'};   // v9.490 idea privata
 // colore dell'avatar dal soprannome (sempre lo stesso per la stessa persona)
 const COL=["#2ec4b6","#e9b44c","#8fb4ff","#f2a0c0","#9be29b","#ffb27a","#c3a6ff","#7fd6e8"];
 const av=(nick,cl)=>{const n=String(nick||"?");let h=0;for(const c of n)h=(h*31+c.charCodeAt(0))>>>0;
  return `<span class="ida ${cl||""}" style="background:${COL[h%COL.length]}" aria-hidden="true">${ex(n[0].toUpperCase())}</span>`;};
 const dirHtml=(d,cl)=>d>0?`<span class="idd l ${cl||""}">▲ Long</span>`:d<0?`<span class="idd s ${cl||""}">▼ Short</span>`:`<span class="idd n ${cl||""}">→ ${L("Neutro","Neutral")}</span>`;
 // "2 h fa", "ieri", "3 g fa", poi la data
 const fa=t=>{const s=(Date.now()-Date.parse(t))/1000;if(!(s>=0))return "";
  if(s<90)return L("adesso","now");if(s<3600)return Math.round(s/60)+L(" min fa"," min ago");if(s<86400)return Math.round(s/3600)+L(" h fa"," h ago");
  if(s<172800)return L("ieri","yesterday");if(s<864000)return Math.floor(s/86400)+L(" g fa"," d ago");
  const x=new Date(t),p=n=>String(n).padStart(2,"0");return p(x.getDate())+"/"+p(x.getMonth()+1)+"/"+x.getFullYear();};
 const dataOra=t=>{const x=new Date(t),p=n=>String(n).padStart(2,"0");return p(x.getDate())+"/"+p(x.getMonth()+1)+"/"+x.getFullYear()+" "+L("alle","at")+" "+p(x.getHours())+":"+p(x.getMinutes());};
 const num=n=>{try{return Number(n||0).toLocaleString(EN()?"en-GB":"it-IT");}catch(_){return String(n||0);}};
 // messaggio breve in basso (stesso stile dei messaggi del grafico)
 function avviso(t){let el=document.querySelector(".idtoast");if(!el){el=document.createElement("div");el.className="vfc-toast idtoast";el.setAttribute("role","status");document.body.appendChild(el);}
  el.textContent=t;el.classList.add("on");clearTimeout(el._t);el._t=setTimeout(()=>el.classList.remove("on"),3200);}

 /* ---------- ACCENSIONE: il server dice se la Community delle idee e' attiva per questo account ---------- */
 function accendi(si){S.on=!!si;window.ebIdeeOn=S.on;H.classList.toggle("eb-idee",S.on);
  try{localStorage.setItem("ebIdee",S.on?"1":"0");}catch(_){}
  // v9.595 Community ha la sua voce nella barra laterale e nella riga dei Mercati (prima prendeva il posto di "Paesi")
  document.querySelectorAll('.ssv[data-vai="idee"]').forEach(x=>{x.hidden=!S.on;});
  try{const on=document.querySelector("#nav button[data-t].on");if(on)schedeMercati(on.dataset.t);if(window.ebSidebar)ebSidebar.segna();}catch(_){}
  try{if(window.ebHub&&$("mercati").classList.contains("on"))ebHub.disegna();}catch(_){}}   // v9.593 la card Community compare o sparisce
 function leggiStato(){if(!loggato())return Promise.resolve(false);
  return rpc("idee_stato",{}).then(r=>{S.admin=!!(r&&r.admin);S.pubblica=!!(r&&r.pubblica);S.nick=(r&&r.nick)||null;S.scrittura=(r&&r.scrittura)||null;S.fino=(r&&r.fino)||null;accendi(!!(r&&r.attiva));
   console.log("[EdgeValor] community idee:",S.on?"accesa":"spenta",S.admin?"(fondatore)":"",S.pubblica?"· può pubblicare":"");
   if(S.on){dopoAccensione();notifiche();}return S.on;}).catch(e=>{console.warn("[EdgeValor] community: stato non letto",e);return false;});}
 // dopo l'accensione: se la scheda aperta e' Paesi o Community si ridisegna il selettore; link diretto ?idea=<id>
 function dopoAccensione(){try{const on=document.querySelector("#nav button[data-t].on");
   if(on&&on.dataset.t=="idee")disegna();
   else if(on&&(on.dataset.t=="paesi"||on.dataset.t=="costo")&&typeof fusione=="function")fusione(on.dataset.t);
   // v9.490 l'idea del link resta ricordata (24 ore) anche se prima bisogna registrarsi e confermare l'email
   let id=+new URLSearchParams(location.search).get("idea")||0;S.cm=+new URLSearchParams(location.search).get("cm")||0;
   if(!id){try{const k=JSON.parse(localStorage.getItem("ebIdeaLink")||"null");if(k&&k.id&&Date.now()-k.t<864e5)id=+k.id;}catch(_){}}
   if(id&&!S._link){S._link=1;try{localStorage.removeItem("ebIdeaLink");}catch(_){}console.log("[EdgeValor] community: idea dal link",id);if(typeof go=="function")go("idee");apri(id);}}catch(e){console.warn("[EdgeValor] community:",e);}}
 try{const q=+new URLSearchParams(location.search).get("idea")||0;if(q)localStorage.setItem("ebIdeaLink",JSON.stringify({id:q,t:Date.now()}));}catch(_){}   // v9.490 prima dell'accesso
 // ultimo stato ricordato: la pagina parte gia' con la Community accesa, poi il server conferma
 try{if(localStorage.getItem("ebIdee")=="1")accendi(true);}catch(_){}
 // l'account si legge dopo l'avvio: si riprova per qualche secondo, poi a ogni ritorno sulla pagina
 {let n=0;const prova=()=>{if(loggato()){leggiStato();return;}if(++n<40)setTimeout(prova,500);else if(S.on)accendi(false);};setTimeout(prova,400);}

 /* ---------- NOTIFICHE IN APP (v9.476): like, dislike, commento, nuovo follower ----------
    Il server (idee_notifiche) da' gli avvisi non ancora letti di chi e' collegato. Ogni avviso e' un riquadro in alto
    a destra (su telefono in alto, largo quanto lo schermo): resta finche' non lo si tocca. Un clic sul riquadro apre
    l'idea (o il profilo di chi ti segue), la X lo chiude soltanto: in tutti e due i casi il server lo segna come letto
    (idee_notifiche_lette) e non torna piu'. Se ne vedono al massimo 3 insieme, gli altri entrano quando si libera posto.
    Si rilegge ogni 90 secondi a pagina visibile e a ogni ritorno sulla pagina. DEBUG: ebIdee.notifiche(). */
 const NT={coda:[],viste:new Set(),max:3};
 const ntTesto=x=>({su:L("ha messo like alla tua idea","liked your idea"),giu:L("ha messo dislike alla tua idea","disliked your idea"),
  commento:L("ha commentato la tua idea","commented on your idea"),
  piace:L("ha messo Mi piace al tuo commento","liked your comment"),
  segui:x.idea?L("ha pubblicato una nuova idea","published a new idea"):L("ha iniziato a seguirti","started following you")}[x.tipo]||"");
 const ntIco=t=>t=="su"||t=="piace"?ICO.su:t=="giu"?ICO.giu:t=="commento"?ICO.com:"";
 function ntBox(){let b=document.querySelector(".idnt");if(!b){b=document.createElement("div");b.className="idnt";b.setAttribute("role","status");b.setAttribute("aria-live","polite");document.body.appendChild(b);
   b.addEventListener("click",e=>{const c=e.target.closest(".idnc");if(!c)return;const id=+c.dataset.nt,apriLa=!e.target.closest("[data-nt-x]");
    rpc("idee_notifiche_lette",{p_ids:[id]}).catch(er=>console.warn("[EdgeValor] community: notifica non segnata",er));
    c.classList.add("via");setTimeout(()=>{c.remove();ntAvanti();},180);
    if(apriLa){try{if(+c.dataset.idea)window.ebIdee.apri(+c.dataset.idea);else if(c.dataset.nick)window.ebIdee.profilo(c.dataset.nick);}catch(er){console.warn("[EdgeValor] community:",er);}}});}
  return b;}
 function ntAvanti(){const b=ntBox();
  while(NT.coda.length&&b.querySelectorAll(".idnc:not(.via)").length<NT.max){const x=NT.coda.shift();
   const c=document.createElement("div");c.className="idnc t-"+x.tipo;c.dataset.nt=x.id;c.dataset.idea=x.idea||"";c.dataset.nick=x.nick||"";c.tabIndex=0;c.setAttribute("role","button");
   c.innerHTML=`${av(x.nick)}<div class="idnb"><p><b>${ex(x.nick)}</b> ${ex(ntTesto(x))}</p>${x.titolo?`<span>${ex(x.titolo)}</span>`:""}</div><i class="idni">${ntIco(x.tipo)}</i><button type="button" class="idx" data-nt-x aria-label="${L("Chiudi","Close")}">${ICO.x}</button>`;
   c.addEventListener("keydown",e=>{if(e.key=="Enter"&&e.target==c)c.click();});
   b.appendChild(c);}}
 function notifiche(){if(!S.on||!loggato()||document.hidden)return Promise.resolve(0);
  return rpc("idee_notifiche",{}).then(r=>{const R=(r&&r.ok&&r.righe)||[];let n=0;
   R.forEach(x=>{if(!NT.viste.has(x.id)){NT.viste.add(x.id);NT.coda.push(x);n++;}});
   if(n)console.log("[EdgeValor] community: notifiche nuove",n,"· da leggere",R.length);
   ntAvanti();return n;}).catch(e=>{console.warn("[EdgeValor] community: notifiche non lette",e);return 0;});}
 setInterval(notifiche,90000);
 document.addEventListener("visibilitychange",()=>{if(!document.hidden)notifiche();});

 /* ---------- ELENCO DELLE IDEE ---------- */
 const carta=x=>`<article class="idc" data-idea="${x.id}" tabindex="0" role="link" aria-label="${ex(x.titolo)}">
   <div class="idth"><img loading="lazy" src="${img(x.img)}" alt="">${dirHtml(x.dir)}${x.pubblica===false?`<span class="idpriv t">${ICO.lucc}${L("Privata","Private")}</span>`:""}</div>
   <div class="idbd"><div class="idsy"><b>${ex(x.nome)}</b>${ex(TFC[x.tf]||x.tf)}</div><h3>${ex(x.titolo)}</h3><p>${ex(x.testo)}</p>
    <div class="idpie"><button type="button" class="idaut" data-nick="${ex(x.nick)}">${av(x.nick)}<b>${ex(x.nick)}</b></button><span>· ${fa(x.creata)}</span><i></i>
     <span class="idn${x.voto>0?" on":""}">${ICO.su}${num(x.su)}</span><span class="idn">${ICO.com}${num(x.commenti)}</span></div></div></article>`;
 const scheletro=()=>`<div class="idgr">${Array(6).fill('<div class="idc idsk"><div class="idth"></div><div class="idbd"><i></i><i></i><i></i></div></div>').join("")}</div>`;
 function testa(){const tabs=[["evidenza",L("In evidenza","Featured")],["recenti",L("Più recenti","Latest")],["seguiti",L("Seguiti","Following")],["salvate",L("Salvate","Saved")],["mie",L("Le mie idee","My ideas")]];
  return `<div class="idtop"><h2>Community <details class="info"><summary title="${L("Come funziona","How it works")}" aria-label="${L("Informazioni","Information")}">i</summary><div>${L(
    "Le idee sono analisi personali di chi le pubblica, fatte sul grafico di EdgeValor. Per pubblicare apri un grafico e premi <b>Pubblica</b>. Vota, commenta e segui gli autori. Vendita di segnali, pubblicità e link non sono ammessi: usa <b>Segnala</b> nel menu ⋮, alla terza segnalazione il contenuto si nasconde. <a href=\"../legale/#community\" target=\"_blank\" rel=\"noopener\">Regole della Community</a>",
    "Ideas are personal analyses by the people who publish them, made on the EdgeValor chart. To publish, open a chart and press <b>Publish</b>. Vote, comment and follow the authors. Selling signals, advertising and links are not allowed: use <b>Report</b> in the ⋮ menu, at the third report the content is hidden. <a href=\"../legale/#community\" target=\"_blank\" rel=\"noopener\">Community rules</a>")}</div></details></h2>
    <button type="button" class="idbtn p" data-nuova>${ICO.pub}${L("Pubblica un'idea","Publish an idea")}</button></div>
   ${/* v9.606 (Ya, 25/12/2026: "riordinerei la view") una riga sola: a sinistra quali idee, a destra i filtri (mercato a tendina, direzione) */""}<div class="idbar">
    <div class="idtabs" role="tablist">${tabs.map(([k,t])=>`<button type="button" role="tab" data-tab="${k}" class="${S.tab==k?"on":""}" aria-selected="${S.tab==k}">${t}</button>`).join("")}</div>
    <div class="idfl"><label class="idsel${S.mercato?" on":""}"><select data-mercato aria-label="${L("Mercato","Market")}"><option value="">${L("Tutti i mercati","All markets")}</option>${MERCATI.map(m=>`<option value="${m}"${S.mercato==m?" selected":""}>${EN()?MERC_EN[m]:m}</option>`).join("")}</select></label>
     <div class="idvers" role="group" aria-label="${L("Direzione","Direction")}"><button type="button" data-dir="1" class="l${S.dir==1?" on":""}" aria-pressed="${S.dir==1}">▲ Long</button><button type="button" data-dir="-1" class="s${S.dir==-1?" on":""}" aria-pressed="${S.dir==-1}">▼ Short</button></div></div></div>`;}
 function vuoto(){const t={evidenza:L("Ancora nessuna idea. Apri un grafico e pubblica la prima.","No ideas yet. Open a chart and publish the first one."),
   recenti:L("Ancora nessuna idea. Apri un grafico e pubblica la prima.","No ideas yet. Open a chart and publish the first one."),
   seguiti:L("Qui trovi le idee degli autori che segui.","Here you find the ideas of the authors you follow."),
   salvate:L("Qui trovi le idee che hai salvato con il pulsante Salva.","Here you find the ideas you saved with the Save button."),
   mie:L("Non hai ancora pubblicato idee. Apri un grafico e premi Pubblica.","You have not published any ideas yet. Open a chart and press Publish.")}[S.tab];
  return `<p class="idvuoto">${S.mercato||S.dir?L("Nessuna idea con questi filtri.","No ideas with these filters."):t}</p>`;}
 function feed(){const el=sez();if(!el)return;S.vista="feed";
  el.innerHTML=testa()+`<div class="idcorpo">${scheletro()}</div>`+(S.admin?'<div class="idmod"></div>':"");
  const giro=++S.carica;
  rpc("idee_lista",{p_tab:S.tab,p_mercato:S.mercato,p_dir:S.dir,p_nick:null,p_limite:30}).then(r=>{if(giro!=S.carica||S.vista!="feed")return;const c=el.querySelector(".idcorpo");if(!c)return;
   if(!r||!r.ok){c.innerHTML=`<p class="idvuoto">${errore(r&&r.errore)}</p>`;return;}
   S.lista=r.idee||[];console.log("[EdgeValor] community: elenco",S.tab,S.mercato||"tutti",S.lista.length);
   c.innerHTML=S.lista.length?`<div class="idgr${S.lista.length<3?" n"+S.lista.length:""}">${S.lista.map(carta).join("")}</div>`:vuoto();})
  .catch(e=>{console.warn("[EdgeValor] community: elenco non letto",e);const c=el.querySelector(".idcorpo");if(c)c.innerHTML=`<p class="idvuoto">${L("Community non disponibile ora, riprova tra poco.","Community not available now, try again shortly.")}</p>`;});
  if(S.admin)moderazione();}

 /* ---------- IDEA APERTA ---------- */
 const paragrafi=t=>String(t||"").split(/\n+/).map(x=>x.trim()).filter(Boolean).map(x=>`<p>${ex(x)}</p>`).join("");
 // v9.677 (Ya, 28/12/2026) MI PIACE SUL COMMENTO: un tocco per dire "letto, mi piace" senza rispondere; un altro tocco lo
 //   toglie. Solo il Mi piace con il numero (niente voto negativo sui commenti: il dissenso si scrive, l'abuso si segnala).
 //   Vale anche sul proprio commento. Dati: c.piace (quanti) e c.mio_piace, dalla funzione idee_apri; il tocco chiama
 //   idee_commento_piace e aggiorna solo quel tasto. DEBUG: console "[EdgeValor] community: mi piace al commento".
 const piaceCm=c=>`<button type="button" class="idmipiace${c.mio_piace?" on":""}" data-cmpiace="${c.id}" aria-pressed="${!!c.mio_piace}" title="${L("Mi piace","Like")}" aria-label="${L("Mi piace","Like")}">${ICO.su}<span>${c.piace?num(c.piace):""}</span></button>`;
 const votiHtml=x=>`<button type="button" class="idbtn${x.voto>0?" on":""}" data-voto="1" aria-pressed="${x.voto>0}" title="${L("Mi piace","Like")}">${ICO.su}<span>${num(x.su)}</span></button>
   <button type="button" class="idbtn giu${x.voto<0?" on":""}" data-voto="-1" aria-pressed="${x.voto<0}" title="${L("Non mi piace","Dislike")}">${ICO.giu}<span>${num(x.giu)}</span></button>`;
 const salvaHtml=x=>`<button type="button" class="idbtn sal${x.salvata?" on":""}" data-salva aria-pressed="${!!x.salvata}">${ICO.salva}<span>${x.salvata?L("Salvata","Saved"):L("Salva","Save")}</span></button>`;
 /* v9.541 COMMENTO con menu "⋮" (al posto della X): Segnala per i commenti degli altri, Modifica ed Elimina per i propri,
    per il fondatore anche Congela e Blocca (valgono in tutta la Community). "modificato" accanto all'ora dopo una modifica. */
 const commento=c=>{const voci=[];
  if(c.mio&&!S.scrittura)voci.push(`<button type="button" role="menuitem" data-cmmod="${c.id}">${ICO.mat}${L("Modifica","Edit")}</button>`);
  if(c.mio||S.admin)voci.push(`<button type="button" role="menuitem" class="rosso" data-cmdel="${c.id}">${ICO.cest}${L("Elimina","Delete")}</button>`);
  if(!c.mio&&!S.admin)voci.push(c.segnalato?`<button type="button" role="menuitem" disabled>${ICO.band}${L("Segnalato","Reported")}</button>`:`<button type="button" role="menuitem" class="giallo" data-segnala-cm="${c.id}">${ICO.band}${L("Segnala","Report")}</button>`);
  if(S.admin&&!c.mio)voci.push(`<hr><button type="button" role="menuitem" class="giallo" data-cong="7" data-chi="${ex(c.nick)}">${ICO.gel}${L("Congela utente 7 giorni","Freeze user 7 days")}</button>`,
   `<button type="button" role="menuitem" class="giallo" data-cong="30" data-chi="${ex(c.nick)}">${ICO.gel}${L("Congela utente 30 giorni","Freeze user 30 days")}</button>`,
   `<button type="button" role="menuitem" class="rosso" data-blocca="${ex(c.nick)}">${ICO.stop}${L("Blocca utente","Block user")}</button>`,
   `<button type="button" role="menuitem" data-cong="0" data-chi="${ex(c.nick)}">${L("Sblocca utente","Unblock user")}</button>`);
  return `<div class="idcm${S.cm==c.id?" luce":""}" data-cm="${c.id}">${av(c.nick)}<div><button type="button" class="idaut" data-nick="${ex(c.nick)}"><b>${ex(c.nick)}</b></button><small>${fa(c.creato)}${c.modificato?" · "+L("modificato","edited"):""}${S.admin&&c.segnalazioni?` · <span class="idsg">${c.segnalazioni} ${c.segnalazioni==1?L("segnalazione","report"):L("segnalazioni","reports")}</span>`:""}</small><p>${ex(c.testo)}</p>${piaceCm(c)}
   ${S.grazie.has(c.id)?`<div class="idgrz"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>${L("Grazie. Analizzeremo la segnalazione entro 48 ore.","Thank you. We will review the report within 48 hours.")}</div>`:""}</div>
   <div class="idcmw"><button type="button" class="idcmx" data-cmpiu="${c.id}" aria-haspopup="menu" aria-expanded="false" aria-label="${L("Altre azioni","More actions")}" title="${L("Altre azioni","More actions")}">${ICO.pt}</button>
    <div class="idcmm" role="menu" hidden>${voci.join("")}</div></div></div>`;};
 /* v9.491 COM'E' ANDATA (web/js/44e_rivedi.js): immagine dell'idea, schermo intero, candele dopo la pubblicazione con
    Play e mirino data/prezzo. Il simbolo delle candele si ricava dallo strumento (stessa regola del grafico dal vivo);
    se manca nel database e l'idea e' dell'utente, si registra (idee_serie) per la pagina pubblica /idea/. */
 function serieDi(x){try{const sp=String(x.simbolo||"");if(sp[0]=="z"||typeof chiaveCandele!="function")return x.serie||null;
   const c=chiaveCandele(sp);if(!c)return x.serie||null;if(c.sym)return c.sym;const k=window.ebCandele&&ebCandele.simbolo&&ebCandele.simbolo(c.k);return k&&k[0]||x.serie||null;}
  catch(e){console.warn("[EdgeValor] community: simbolo delle candele non trovato",e);return x.serie||null;}}
 /* v9.532 (Ya, 20/12/2026: "quando ci clicco non vedo piu' la mia analisi: deve far vedere tutto insieme, la mia analisi
    piu' il dopo, con la linea tratteggiata verticale e lo zoom") VISTA DELL'IDEA:
    - idee pubblicate da questa versione (il file istantanee/x/<img>.json ha "st", lo stato del grafico dell'autore):
      il grafico vero del terminale in sola lettura (ebCandele con opz.idea) con disegni e indicatori dell'autore, le
      candele fino a oggi e la linea verticale tratteggiata sulla pubblicazione; sopra la riga dei numeri dal momento
      della pubblicazione (ebRivedi.numeri);
    - idee senza stato (pubblicate prima) o grafico non disponibile: 44e_rivedi.js mostra l'immagine dell'analisi e, sotto,
      le candele dopo la pubblicazione (prima l'immagine restava nascosta). L'autore puo' dare lo stato a una sua idea
      vecchia con "Aggiorna immagine" dal menu ···.
    DEBUG: console "[EdgeValor] idea: ..." */
 const ICO_PLAY='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',ICO_RIV='<svg viewBox="0 0 24 24" aria-hidden="true" class="riv"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v5h5"/></svg>';
 function graficoIdea(box,x,st){try{const sp=String(x.simbolo||"");if(sp[0]=="z"||typeof chiaveCandele!="function")return false;
   const ck=chiaveCandele(sp);if(!ck||!window.ebCandele)return false;
   const t=Date.parse(x.creata),se=serieDi(x),en=typeof EB_LANG!="undefined"&&EB_LANG=="en";
   /* v9.535 (Ya, 21/12/2026: "un'unica anteprima con un play: cliccando mi mostra il dopo della mia analisi") UN SOLO
      GRAFICO: si apre fermo alla pubblicazione, come lo vedeva l'autore; il pulsante Play fa comparire le candele
      arrivate dopo e i numeri dalla pubblicazione; lo stesso pulsante riporta all'analisi. Senza candele dopo la
      pubblicazione il pulsante non compare. */
   box.innerHTML=`<div class="idgw"><div class="idgv"></div><button type="button" class="idplay" hidden>${ICO_PLAY}<span></span></button></div><div class="idnum" aria-live="polite" hidden></div>`;
   const g=box.querySelector(".idgv"),bp=box.querySelector(".idplay"),nu=box.querySelector(".idnum");let API=null,stato="prima";
   const etic=()=>{const t=stato=="prima"?L("Com'è andata","How it went"):stato=="gira"?"":L("Analisi","Analysis");bp.querySelector("span").textContent=t;bp.dataset.s=stato;
    bp.setAttribute("aria-label",stato=="prima"?L("Mostra le candele dopo la pubblicazione","Show the candles after publication"):L("Torna all'analisi","Back to the analysis"));
    bp.firstElementChild.outerHTML=stato=="dopo"?ICO_RIV:ICO_PLAY;nu.hidden=stato!="dopo"||!nu.innerHTML;};
   bp.onclick=e=>{e.stopPropagation();if(!API||stato=="gira")return;
    if(stato=="prima"){stato="gira";etic();API.avvia(()=>{stato="dopo";etic();console.log("[EdgeValor] idea: play finito",x.id);});}
    else{API.prima();stato="prima";etic();}};
   ebCandele(g,{id:"idea",strumento:ck.k,generato:new Date().toISOString(),
    opz:{scheda:true,pop:sp,sym:ck.sym,inv:ck.inv,valute:ck.valute,cot:typeof livelliCOT=="function"?livelliCOT(sp):null,cotc:typeof storicoComm=="function"?storicoComm(sp):null,storia:window.ebStoriaCot?()=>ebStoriaCot(sp).then(ok=>ok?{cot:livelliCOT(sp),cotc:storicoComm(sp)}:null):null,
     idea:{st,t,tf:x.tf,play:api=>{API=api;if(api.dopo>0){bp.hidden=false;etic();}}},manca:()=>{console.warn("[EdgeValor] idea: candele non disponibili, torno all'immagine",sp);box.innerHTML="";rivediImmagine(box,x);}}});
   if(se&&window.ebRivedi&&ebRivedi.numeri)ebRivedi.numeri({serie:se,tf:x.tf,t,prezzo:+x.prezzo||0,en}).then(h=>{if(nu.isConnected&&h){nu.innerHTML=h;nu.hidden=stato!="dopo";}});
   console.log("[EdgeValor] idea: grafico dell'autore",x.id,sp,x.tf);return true;}
  catch(e){console.warn("[EdgeValor] idea: grafico dell'autore non aperto",e);return false;}}
 function rivediImmagine(box,x){const se=serieDi(x);
  if(typeof window.ebRivedi!="function"){box.innerHTML=`<img src="${img(x.img)}" alt="${ex(x.titolo)}" style="display:block;width:100%">`;return;}
  ebRivedi(box,{serie:se,tf:x.tf,t:Date.parse(x.creata),prezzo:+x.prezzo||0,img:img(x.img),titolo:x.titolo,en:typeof EB_LANG!="undefined"&&EB_LANG=="en"});}
 const datiImg=id=>A()&&A().pubblico?fetch(A().pubblico("istantanee/x/"+encodeURIComponent(id)+".json"),{cache:"force-cache"}).then(r=>r.ok?r.json():null).catch(()=>null):Promise.resolve(null);
 function rivedi(box,x){if(!box)return;const se=serieDi(x);
  datiImg(x.img).then(m=>{if(!box.isConnected)return;
   const st=(m&&m.st)||(window.ebRivedi&&ebRivedi.vecchie&&ebRivedi.vecchie[x.img])||null;
   if(st&&graficoIdea(box,x,st))return;
   rivediImmagine(box,x);});
  if(se&&x.mia&&x.serie!=se)rpc("idee_serie",{p_id:x.id,p_serie:se}).then(k=>{if(k&&k.ok){x.serie=se;console.log("[EdgeValor] community: simbolo delle candele registrato",x.id,se);}}).catch(()=>{});}
 function apri(id){const el=sez();if(!el||!id)return;S.vista="idea";S.idea=null;
  el.innerHTML=`<div class="idtop"><button type="button" class="idbtn s" data-indietro>← Community</button></div><div class="idcorpo"><p class="idvuoto">${L("Carico…","Loading…")}</p></div>`;
  try{window.scrollTo({top:0});}catch(_){}
  rpc("idee_apri",{p_id:id}).then(r=>{if(S.vista!="idea")return;const c=el.querySelector(".idcorpo");if(!c)return;
   if(!r||!r.ok){c.innerHTML=`<p class="idvuoto">${errore(r&&r.errore)}</p>`;return;}
   S.idea=r;const x=r.idea,a=r.autore||{},cm=r.commenti||[];console.log("[EdgeValor] community: idea",x.id,x.nome,x.tf);
   /* v9.494 (Ya, 19/12/2026: "come TradingView, da PC e da telefono", "niente duplicati", "conferma o annulla") PAGINA DELL'IDEA:
      testata (mercato, Long/Short, data UNA volta, titolo) -> riquadro a tutta larghezza (immagine centrata, Play tondo,
      schermo intero) -> sotto due colonne: a sinistra azioni, analisi e commenti; a destra autore e scheda del mercato
      ("BITCOIN 1D ›" apre il grafico dal vivo). Pubblica/privata e Togli l'idea stanno nel menu "···", sempre con conferma.
      Telefono: una colonna (autore e mercato prima dell'analisi). */
   c.innerHTML=`<article class="idv2">
     <header class="idhd"><div class="idhm"><span class="idsym"><i class="idsi">${ex(String(x.nome||"?").slice(0,1))}</i>${ex(x.nome)}</span>${dirHtml(x.dir,"in")}${x.pubblica===false?`<span class="idpriv">${ICO.lucc}${L("Privata","Private")}</span>`:""}<span class="iddt">${dataLunga(x.creata)}</span></div>
      <h1>${ex(x.titolo)}</h1></header>
     <div class="idgra"><div class="idrv"></div></div>
     <div class="idcols">
      <div class="idmain">
       <div class="idaz"><span class="idvoti">${votiHtml(x)}</span><button type="button" class="idbtn" data-vaicm title="${L("Commenti","Comments")}">${ICO.com}<span>${cm.length}</span></button><span class="idsalva">${salvaHtml(x)}</span>${x.pubblica===false?"":`<button type="button" class="idbtn" data-copia>${ICO.link}<span class="idlab">${L("Condividi","Share")}</span></button>`}<i></i>
        <div class="idpiu"><button type="button" class="idbtn ico" data-piu aria-haspopup="menu" aria-expanded="false" title="${L("Altre azioni","More actions")}" aria-label="${L("Altre azioni","More actions")}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg></button>
         <div class="idmenu" role="menu" hidden>
          ${x.mia?`<button type="button" role="menuitem" data-vis="${x.pubblica===false?1:0}">${ICO.lucc}${x.pubblica===false?L("Rendi pubblica","Make public"):L("Rendi privata","Make private")}</button>`:""}
          ${x.mia?`<button type="button" role="menuitem" data-nuovaimg><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 16l5-5 4 4 3-3 6 6"/></svg>${L("Aggiorna immagine","Update image")}</button>`:""}
          ${x.mia||S.admin?`<button type="button" role="menuitem" class="rosso" data-togli>${ICO.x}${L("Togli l'idea","Remove the idea")}</button>`:""}
          ${x.mia?"":`<button type="button" role="menuitem" data-segnala>${ICO.band}${L("Segnala","Report")}</button>`}</div></div></div>
       <div class="idtxt">${paragrafi(x.testo)}</div>
       <div class="idcom"><h2><span data-ncm>${cm.length}</span> ${cm.length==1?L("commento","comment"):L("commenti","comments")}</h2>
        ${S.scrittura?`<p class="idnota idblocc">${errore(S.scrittura)}</p>`:""}<form class="idinp"${S.scrittura?" hidden":""}><textarea maxlength="500" rows="2" placeholder="${L("Scrivi un commento…","Write a comment…")}" aria-label="${L("Scrivi un commento","Write a comment")}"></textarea><button type="submit" class="idbtn p s">${L("Pubblica","Publish")}</button></form><p class="iderr" hidden></p>
        <div class="idcml">${cm.length?cm.map(commento).join(""):`<p class="idvuoto s">${L("Ancora nessun commento: scrivi il primo.","No comments yet: write the first one.")}</p>`}</div></div></div>
      <aside class="idside">
       <div class="idau">${av(a.nick,"m")}<button type="button" class="idaut g" data-nick="${ex(a.nick)}"><b>${ex(a.nick)}</b><small>${num(a.idee)} ${a.idee==1?L("idea","idea"):L("idee","ideas")} · <span data-fol>${num(a.follower)}</span> follower</small></button>
        ${a.io?"":`<button type="button" class="idbtn s${a.seguo?" on":""}" data-segui="${ex(a.nick)}">${a.seguo?L("Segui già","Following"):"+ "+L("Segui","Follow")}</button>`}</div>
       <button type="button" class="idmerc" data-vivo title="${L("Apri sul grafico dal vivo","Open on the live chart")}"><i class="idsi g">${ex(String(x.nome||"?").slice(0,1))}</i><span><b>${ex(String(x.nome||"").toUpperCase())} <em>${ex(TFC[x.tf]||x.tf)}</em></b><small>${L("Apri sul grafico dal vivo","Open on the live chart")}</small></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button></aside>
     </div></article>`;
   rivedi(c.querySelector(".idrv"),x);
   if(S.cm){const k=c.querySelector(`.idcm[data-cm="${S.cm}"]`);console.log("[EdgeValor] community: commento dal link",S.cm,k?"trovato":"non piu' visibile");
    if(k)setTimeout(()=>k.scrollIntoView({behavior:"smooth",block:"center"}),600);setTimeout(()=>{S.cm=0;},8000);}})
  .catch(e=>{console.warn("[EdgeValor] community: idea non letta",e);const c=el.querySelector(".idcorpo");if(c)c.innerHTML=`<p class="idvuoto">${L("Idea non disponibile ora.","Idea not available now.")}</p>`;});}

 /* ---------- PROFILO ---------- */
 function profilo(nick){const el=sez();if(!el)return;S.vista="profilo";S.profilo=null;
  el.innerHTML=`<div class="idtop"><button type="button" class="idbtn s" data-indietro>← Community</button></div><div class="idcorpo"><p class="idvuoto">${L("Carico…","Loading…")}</p></div>`;
  try{window.scrollTo({top:0});}catch(_){}
  Promise.all([rpc("idee_profilo",{p_nick:nick||null}),rpc("idee_lista",{p_tab:"recenti",p_mercato:null,p_dir:null,p_nick:nick||S.nick||"",p_limite:60})]).then(([p,l])=>{
   if(S.vista!="profilo")return;const c=el.querySelector(".idcorpo");if(!c)return;
   if(!p||!p.ok){c.innerHTML=`<p class="idvuoto">${errore(p&&p.errore)}</p>`;return;}
   const a=p.autore;S.profilo=a;const idee=(l&&l.ok&&l.idee)||[];console.log("[EdgeValor] community: profilo",a.nick,idee.length,"idee");
   const dal=new Date(a.dal),mesi=EN()?["January","February","March","April","May","June","July","August","September","October","November","December"]:["gennaio","febbraio","marzo","aprile","maggio","giugno","luglio","agosto","settembre","ottobre","novembre","dicembre"];
   c.innerHTML=`<div class="idpro">${av(a.nick,"g")}<div class="idpn"><h1>${ex(a.nick)}${a.premium?' <span class="idpr">PREMIUM</span>':""}</h1>
      <p data-bio>${a.bio?ex(a.bio):(a.io?L("Aggiungi una breve descrizione di come operi.","Add a short description of how you trade."):"")}</p>
      <small>${L("Su EdgeValor da","On EdgeValor since")} ${mesi[dal.getMonth()]} ${dal.getFullYear()}</small></div>
     <div class="idst"><div><b>${num(a.idee)}</b><small>${L("Idee","Ideas")}</small></div><div><b data-fol>${num(a.follower)}</b><small>Follower</small></div><div><b>${num(a.seguiti)}</b><small>${L("Seguiti","Following")}</small></div><div><b>${num(a.piace)}</b><small>${L("Mi piace","Likes")}</small></div></div>
     ${a.io?`<button type="button" class="idbtn" data-bioedit>${L("Modifica profilo","Edit profile")}</button>`:`<button type="button" class="idbtn p${a.seguo?" on":""}" data-segui="${ex(a.nick)}">${a.seguo?L("Segui già","Following"):"+ "+L("Segui","Follow")}</button>`}
     ${S.admin&&!a.io?`<button type="button" class="idbtn mute" data-blocca="${ex(a.nick)}">${L("Blocca","Block")}</button>`:""}</div>
    ${idee.length?`<div class="idgr">${idee.map(carta).join("")}</div>`:`<p class="idvuoto">${L("Ancora nessuna idea pubblicata.","No ideas published yet.")}</p>`}`;})
  .catch(e=>{console.warn("[EdgeValor] community: profilo non letto",e);const c=el.querySelector(".idcorpo");if(c)c.innerHTML=`<p class="idvuoto">${L("Profilo non disponibile ora.","Profile not available now.")}</p>`;});}

 /* ---------- MODERAZIONE (solo fondatore): una riga in fondo, solo se ci sono segnalazioni ---------- */
 function moderazione(){rpc("idee_admin_lista",{}).then(r=>{const m=sez()&&sez().querySelector(".idmod");if(!m||!r||!r.ok)return;const R=r.righe||[];
   if(!R.length){m.innerHTML="";return;}
   const MOT={segnali:L("vende segnali","sells signals"),spam:"spam",offese:L("offese","insults"),altro:L("altro","other")};
   m.innerHTML=`<h3>${L("Moderazione","Moderation")} · ${R.length}</h3>`+R.map(x=>`<div class="idmr"><span><b>${ex(x.nick||"?")}</b> · ${x.commento?L("commento","comment"):L("idea","idea")} · ${x.n} ${L("segnalazioni","reports")} (${ex(String(x.motivi||"").split(", ").map(k=>MOT[k]||k).join(", "))})${x.nascosta?" · "+L("nascosta","hidden"):""}<small>${ex(x.commento?x.testo:x.titolo)}</small></span>
     <button type="button" class="idbtn s" data-idea="${x.idea}">${L("Apri","Open")}</button><button type="button" class="idbtn s" data-mod="${x.idea}" data-modc="${x.commento||""}" data-rimetti="${x.nascosta?1:0}">${x.nascosta?L("Rimetti","Restore"):L("Nascondi","Hide")}</button></div>`).join("");})
  .catch(e=>console.warn("[EdgeValor] community: moderazione",e));}

 /* ---------- FINESTRE: segnalazione, conferma, descrizione, pubblicazione ---------- */
 function finestra(html,cl){const m=document.createElement("div");m.className="idov "+(cl||"");m.setAttribute("role","dialog");m.setAttribute("aria-modal","true");
  m.innerHTML=`<div class="iddlg">${html}</div>`;
  (document.fullscreenElement||document.webkitFullscreenElement||document.body).appendChild(m);
  const chiudi=()=>{m.remove();removeEventListener("keydown",tasto,true);},tasto=e=>{if(e.key=="Escape"){e.stopImmediatePropagation();chiudi();}};
  addEventListener("keydown",tasto,true);m.addEventListener("pointerdown",e=>{if(e.target==m)chiudi();});
  m.addEventListener("click",e=>{if(e.target.closest("[data-chiudi]"))chiudi();});
  // i tasti scritti nei campi non devono arrivare al grafico sotto (scorciatoie)
  m.addEventListener("keydown",e=>{if(e.key!="Escape")e.stopPropagation();});
  return {m,chiudi};}
 function segnala(idea,commentoId){const f=finestra(`<h2>${L("Segnala","Report")}<button type="button" class="idx" data-chiudi aria-label="${L("Chiudi","Close")}">${ICO.x}</button></h2>
   <p class="idnota">${commentoId?L("Perché segnali questo commento?","Why are you reporting this comment?"):L("Perché segnali questo contenuto?","Why are you reporting this content?")}</p>
   <div class="idmot">${[["segnali",L("Consiglia investimenti o vende segnali","Gives investment advice or sells signals")],["spam",L("Spam o pubblicità","Spam or advertising")],["offese",L("Offensivo o irrispettoso","Offensive or disrespectful")],["altro",L("Altro","Other")]].map(([k,t])=>`<button type="button" data-mot="${k}">${t}</button>`).join("")}</div>`,"st");
  f.m.addEventListener("click",e=>{const b=e.target.closest("[data-mot]");if(!b)return;
   rpc("idee_segnala",{p_idea:idea,p_commento:commentoId||null,p_motivo:b.dataset.mot}).then(r=>{f.chiudi();
    console.log("[EdgeValor] community: segnalazione",idea,commentoId||"",b.dataset.mot,r&&r.ok);if(r&&r.ok&&commentoId){S.grazie.add(commentoId);apri(idea);return;}
    avviso(r&&r.ok?L("Grazie. Analizzeremo la segnalazione entro 48 ore.","Thank you. We will review the report within 48 hours."):errore(r&&r.errore));})
   .catch(()=>{f.chiudi();avviso(errore());});});}
 function conferma(testo,si,fn,corpo,tipo){const f=finestra(`<h2>${testo}</h2>${corpo?`<p class="idnota">${corpo}</p>`:""}<div class="idfi"><button type="button" class="idbtn" data-chiudi>${L("Annulla","Cancel")}</button><button type="button" class="idbtn p${tipo=="rosso"?" rosso":""}" data-ok>${si}</button></div>`,"st");
  f.m.querySelector("[data-ok]").onclick=()=>{f.chiudi();fn();};}
 // "Modifica profilo": nome utente (quello che vedono gli altri, mai l'email) e descrizione. Il nome si salva solo se cambia.
 function bioModifica(){const a=S.profilo||{};const f=finestra(`<h2>${L("Il tuo profilo","Your profile")}<button type="button" class="idx" data-chiudi aria-label="${L("Chiudi","Close")}">${ICO.x}</button></h2>
   <label for="idnome">${L("Nome utente","Username")}</label>
   <input id="idnome" class="idcmp" type="text" maxlength="20" autocomplete="off" spellcheck="false" value="${ex(a.nick||"")}">
   <label for="idbio">${L("Descrizione","Description")}</label>
   <textarea id="idbio" class="idcmp" maxlength="160" rows="3" placeholder="${L("Es. Swing su forex e oro, giornaliero e 4 ore.","E.g. Swing on forex and gold, daily and 4 hours.")}">${ex(a.bio||"")}</textarea>
   <p class="idnota">${L("Gli altri vedono solo il nome utente e la sua iniziale. Descrizione: massimo 160 caratteri, senza link né contatti.","Others only see the username and its initial. Description: 160 characters at most, no links or contacts.")}</p><p class="iderr" hidden></p>
   <div class="idfi"><button type="button" class="idbtn" data-chiudi>${L("Annulla","Cancel")}</button><button type="button" class="idbtn p" data-ok>${L("Salva","Save")}</button></div>`,"st");
  const er=f.m.querySelector(".iderr"),ko=k=>{er.textContent=errore(k);er.hidden=false;};
  f.m.addEventListener("input",()=>{er.hidden=true;});
  f.m.querySelector("[data-ok]").onclick=()=>{const n=f.m.querySelector("#idnome").value.trim(),t=f.m.querySelector("#idbio").value;
   const nome=n&&n!=a.nick?rpc("idee_nome_salva",{p_nick:n}):Promise.resolve({ok:true,nick:a.nick});
   nome.then(r=>{if(!r||!r.ok){ko(r&&r.errore);return;}
    if(r.nick&&r.nick!=a.nick){S.nick=r.nick;console.log("[EdgeValor] community: nome utente cambiato");}
    return rpc("idee_bio_salva",{p_bio:t}).then(b=>{if(b&&b.ok){f.chiudi();profilo(r.nick||a.nick);}else ko(b&&b.errore);});}).catch(()=>avviso(errore()));};}
 // mercato dell'idea dallo strumento del grafico (coppia, cripto, mercato del COT, azione)
 function mercatoDi(spec){const t=String(spec||"")[0],k=String(spec||"").slice(2);
  if(t=="p")return "Forex";if(t=="c")return "Crypto";if(t=="z")return "Azioni";
  if(t=="a"){const g=((typeof D!="undefined"&&D.assets&&D.assets[k])||{}).group||"";
   return g=="Valute"?"Forex":/Indici/.test(g)?"Indici":g=="Crypto"?"Crypto":/Tassi/.test(g)?"Altro":g?"Materie prime":"Altro";}
  return "Altro";}
 /* PUBBLICA: o = {blob, nome, spec, sym, tf, prezzo} dal grafico (13c_candele.js). Passi: 1) immagine nello spazio
    "istantanee" con il suo file di dati (come "Copia link dell'immagine"), 2) riga nella galleria istantanee,
    3) idee_pubblica sul server (controlli e limiti). Se un passo fallisce si resta nella finestra con il motivo. */
 // v9.490 link pubblico dell'idea: pagina leggera edgevalor.com/idea/?id=<n>, si apre anche senza account
 // v9.495 (Ya: "il link condiviso come TradingView") /idea/<id>/ ha l'anteprima con grafico, titolo e testo: si usa solo per
 //   le idee che hanno gia' la pagina (idea/elenco.json, rigenerato a ogni aggiornamento del sito); le altre usano
 //   /idea/?id= (si apre uguale, anteprima generica) finche' la pagina non c'e'.
 const BELLE=new Set();
 try{fetch("/idea/elenco.json?t="+Math.floor(Date.now()/6e5),{cache:"no-cache"}).then(r=>r.ok?r.json():null).then(j=>{if(j&&Array.isArray(j.id))j.id.forEach(i=>BELLE.add(+i));
  console.log("[EdgeValor] community: idee con anteprima del link",BELLE.size);}).catch(()=>{});}catch(_){}
 const linkPubblico=id=>BELLE.has(+id)?"https://edgevalor.com/idea/"+id+"/":"https://edgevalor.com/idea/?id="+id;
 function copiaLink(u){try{navigator.clipboard.writeText(u).then(()=>avviso(L("Link copiato","Link copied")),()=>avviso(u));}catch(_){avviso(u);}}
 /* v9.508 sostituzione dell'immagine di un'idea propria: stessa strada di una pubblicazione (file png + dati nello spazio
    "istantanee", riga nella galleria), poi idee_immagine sul server (solo l'autore, solo una sua istantanea).
    DEBUG: console "[EdgeValor] community: immagine dell'idea ..." */
 function sostituisci(o,spec,nome,url){const q=S.sost,te=ex(q.titolo||"");
  conferma(L("Aggiornare l'immagine dell'idea?","Update the idea's image?"),L("Aggiorna","Update"),()=>{S.sost=null;
    const AB="ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789",id=[...crypto.getRandomValues(new Uint8Array(10))].map(x=>AB[x%AB.length]).join("");
    const meta={v:1,s:o.spec||"",sym:o.sym,nome,tf:o.tf,p:o.prezzo,t:new Date().toISOString(),lang:EN()?"en":"it"};if(o.st)meta.st=o.st;   /* v9.532 stato del grafico per la vista dell'idea */
    avviso(L("Aggiorno l'immagine…","Updating the image…"));
    A().file("istantanee/x/"+id+".png",o.blob,"image/png")
     .then(()=>A().file("istantanee/x/"+id+".json",JSON.stringify(meta),"application/json"))
     .then(()=>A().db("istantanee",{method:"POST",h:{Prefer:"return=minimal"},body:JSON.stringify({id,simbolo:o.spec||"",nome,tf:o.tf,prezzo:o.prezzo})}))
     .then(()=>rpc("idee_immagine",{p_id:q.id,p_img:id}))
     .then(r=>{try{URL.revokeObjectURL(url);}catch(_){}
      if(!r||!r.ok){console.warn("[EdgeValor] community: immagine dell'idea non aggiornata",r&&r.errore);avviso(errore(r&&r.errore));return;}
      console.log("[EdgeValor] community: immagine dell'idea aggiornata",q.id,id);avviso(L("Immagine aggiornata","Image updated"));
      try{if(typeof chiudiGrafico=="function"&&!document.getElementById("tvmodal").hidden)chiudiGrafico();}catch(_){}
      if(typeof go=="function")go("idee");apri(q.id);})
     .catch(e=>{console.warn("[EdgeValor] community: immagine dell'idea non aggiornata",e);avviso(L("Aggiornamento non riuscito, riprova.","Update failed, try again."));});},
   `<img src="${url}" alt="" style="display:block;width:100%;border-radius:10px;border:1px solid rgba(255,255,255,.08);margin:0 0 10px">${L("Questa immagine prende il posto di quella attuale in","This image replaces the current one in")} <b>${te}</b>. ${L("Titolo, analisi, voti e commenti restano.","Title, analysis, votes and comments stay.")}`);}
 function pubblica(o){if(!o||!o.blob)return;
  if(!S.on||!loggato()){avviso(L("Accedi per pubblicare.","Sign in to publish."));return;}
  const spec=o.spec||("z:"+String(o.sym||"")),nome=(o.nome||String(o.sym||"").replace(/\.[A-Z]+$/,""))||"?",url=URL.createObjectURL(o.blob);let dir=0,occupato=false;
  if(S.sost&&Date.now()-S.sost.t<12e5&&S.sost.simbolo==spec){sostituisci(o,spec,nome,url);return;}
  S.sost=null;
  const f=finestra(`<h2>${L("Pubblica un'idea","Publish an idea")}<button type="button" class="idx" data-chiudi aria-label="${L("Chiudi","Close")}">${ICO.x}</button></h2>
   <div class="idrg"><div><label>${L("Il tuo grafico, com'è adesso","Your chart, as it is now")}</label><img src="${url}" alt=""><p class="idnota"><b>${ex(nome)}</b> · ${ex(TF()[o.tf]||o.tf)}<br>${L("Disegni, indicatori e posizioni compresi.","Drawings, indicators and positions included.")}</p></div>
    <div><label for="idtit">${L("Titolo","Title")}</label><input id="idtit" class="idcmp" type="text" maxlength="80" autocomplete="off" placeholder="${L("Es. EUR/USD: massimi in calo","E.g. EUR/USD: lower highs")}">
     <label>${L("Direzione","Direction")}</label><div class="idseg" role="group"><button type="button" data-d="1">▲ Long</button><button type="button" data-d="-1">▼ Short</button><button type="button" data-d="0" class="on">→ ${L("Neutro","Neutral")}</button></div>
     <label for="idtes">${L("La tua analisi","Your analysis")}</label><textarea id="idtes" class="idcmp" maxlength="2000" rows="5" placeholder="${L("Cosa vedi sul grafico e perché.","What you see on the chart and why.")}"></textarea>
     <label>${L("Chi la vede","Who sees it")}</label><div class="idseg idvis" role="group"><button type="button" data-v="1" class="on">${L("Pubblica","Public")}</button><button type="button" data-v="0">${ICO.lucc}${L("Privata","Private")}</button></div>
     <p class="idnota idvisn">${L("Pubblica: la vede chiunque abbia il link, anche chi non è iscritto. Privata: solo tu.","Public: anyone with the link can see it, even without an account. Private: only you.")}</p>
     <p class="idnota idregn">${L("L'idea compare nella Community e nel tuo profilo. Niente vendita di segnali, pubblicità o link. Puoi toglierla quando vuoi.","The idea appears in the Community and on your profile. No selling of signals, advertising or links. You can remove it whenever you want.")}</p>
     <p class="iderr" hidden></p>
     <div class="idfi"><button type="button" class="idbtn" data-chiudi>${L("Annulla","Cancel")}</button><button type="button" class="idbtn p" data-ok>${L("Pubblica","Publish")}</button></div></div></div>`,"pub");
  const m=f.m,er=m.querySelector(".iderr"),ok=m.querySelector("[data-ok]"),mostraErr=t=>{er.textContent=t;er.hidden=!t;};
  let pub=true;   // v9.490 visibilita' scelta (pubblica di serie)
  m.querySelector(".idvis").onclick=e=>{const b=e.target.closest("[data-v]");if(!b)return;pub=b.dataset.v=="1";m.querySelectorAll(".idvis button").forEach(x=>x.classList.toggle("on",x==b));
   m.querySelector(".idregn").textContent=pub?L("L'idea compare nella Community e nel tuo profilo. Niente vendita di segnali, pubblicità o link. Puoi toglierla quando vuoi.","The idea appears in the Community and on your profile. No selling of signals, advertising or links. You can remove it whenever you want."):L("Niente vendita di segnali, pubblicità o link. Puoi toglierla quando vuoi.","No selling of signals, advertising or links. You can remove it whenever you want.");
   if(!occupato)ok.textContent=pub?L("Pubblica","Publish"):L("Salva","Save");
   m.querySelector(".idvisn").textContent=pub?L("Pubblica: la vede chiunque abbia il link, anche chi non è iscritto. Privata: solo tu.","Public: anyone with the link can see it, even without an account. Private: only you."):L("Privata: la vedi solo tu, nel tuo profilo. Puoi renderla pubblica quando vuoi.","Private: only you see it, on your profile. You can make it public whenever you want.");};
  m.querySelector(".idseg").onclick=e=>{const b=e.target.closest("[data-d]");if(!b)return;dir=+b.dataset.d;m.querySelectorAll(".idseg button").forEach(x=>{x.className=x==b?"on "+(dir>0?"l":dir<0?"s":""):"";});};
  setTimeout(()=>{try{m.querySelector("#idtit").focus();}catch(_){}},60);
  m.addEventListener("input",()=>{if(!er.hidden)mostraErr("");});
  ok.onclick=()=>{if(occupato)return;const ti=m.querySelector("#idtit").value.trim(),te=m.querySelector("#idtes").value.trim();
   if(ti.length<8){mostraErr(errore("titolo"));return;}if(te.length<30){mostraErr(errore("testo"));return;}
   occupato=true;ok.disabled=true;ok.textContent=L("Pubblico…","Publishing…");mostraErr("");
   const AB="ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789",id=[...crypto.getRandomValues(new Uint8Array(10))].map(x=>AB[x%AB.length]).join("");
   const meta={v:1,s:o.spec||"",sym:o.sym,nome,tf:o.tf,p:o.prezzo,t:new Date().toISOString(),lang:EN()?"en":"it"};if(o.st)meta.st=o.st;   /* v9.532 stato del grafico per la vista dell'idea */
   const ripristina=t=>{occupato=false;ok.disabled=false;ok.textContent=pub?L("Pubblica","Publish"):L("Salva","Save");mostraErr(t);};
   A().file("istantanee/x/"+id+".png",o.blob,"image/png")
    .then(()=>A().file("istantanee/x/"+id+".json",JSON.stringify(meta),"application/json"))
    .then(()=>A().db("istantanee",{method:"POST",h:{Prefer:"return=minimal"},body:JSON.stringify({id,simbolo:o.spec||"",nome,tf:o.tf,prezzo:o.prezzo})}))
    .then(()=>rpc("idee_pubblica2",{p_img:id,p_simbolo:spec,p_nome:nome,p_mercato:mercatoDi(spec),p_tf:o.tf,p_dir:dir,p_titolo:ti,p_testo:te,p_pubblica:pub}))
    .then(r=>{if(!r||!r.ok){console.warn("[EdgeValor] community: idea rifiutata",r&&r.errore);ripristina(errore(r&&r.errore));return;}
     console.log("[EdgeValor] community: idea pubblicata",r.id,nome,o.tf);
     {const se=serieDi({simbolo:spec});if(se)rpc("idee_serie",{p_id:r.id,p_serie:se}).then(k=>console.log("[EdgeValor] community: simbolo delle candele",r.id,se,k&&k.ok)).catch(()=>{});}try{URL.revokeObjectURL(url);}catch(_){}
     console.log("[EdgeValor] community: visibilita'",pub?"pubblica":"privata");
     m.querySelector(".iddlg").innerHTML=`<h2>${pub?L("Idea pubblicata","Idea published"):L("Idea salvata come privata","Idea saved as private")}</h2><p class="idnota">${pub?L("La trovi nella Community e nel tuo profilo. Condividi il link: si apre anche senza account.","You find it in the Community and on your profile. Share the link: it opens even without an account."):L("La vedi solo tu, nel tuo profilo.","Only you see it, on your profile.")}</p>
      <div class="idfi">${pub?`<button type="button" class="idbtn" data-condividi>${ICO.link}${L("Copia il link","Copy the link")}</button>`:""}<button type="button" class="idbtn" data-chiudi>${L("Resta sul grafico","Stay on the chart")}</button><button type="button" class="idbtn p" data-vedi>${L("Vai alla Community","Go to the Community")}</button></div>`;
     const cd=m.querySelector("[data-condividi]");if(cd)cd.onclick=()=>copiaLink(linkPubblico(r.id));
     m.querySelector("[data-vedi]").onclick=()=>{f.chiudi();
      // v9.747 dalla finestra separata del grafico si torna al terminale sull'idea appena pubblicata; da schermo intero prima si chiude il grafico (restava davanti alla Community)
      if(window.EB_FIN){location.href=location.pathname+"?idea="+(+r.id);return;}
      try{document.querySelectorAll(".vfc-w.vfc-full").forEach(w=>w._chiudiPieno&&w._chiudiPieno());if(typeof chiudiGrafico=="function"&&!document.getElementById("tvmodal").hidden)chiudiGrafico();}catch(_){}
      S.tab="recenti";if(typeof go=="function")go("idee");apri(r.id);};})
    .catch(e=>{console.warn("[EdgeValor] community: pubblicazione non riuscita",e);ripristina(L("Pubblicazione non riuscita, riprova.","Publishing failed, try again."));});};}

 /* ---------- CLIC NELLA SCHEDA (un solo ascoltatore sulla sezione: resta anche quando si ridisegna) ---------- */
 function apriVivo(x){try{const sp=String(x.simbolo||"");
   if(sp[0]=="z"){const tk=sp.slice(2).replace(/\.[A-Z]+$/,"");if(window.ebApriTitolo)ebApriTitolo(tk);return;}
   if(typeof apriGrafico!="function")return;apriGrafico(sp);console.log("[EdgeValor] community: grafico dal vivo",sp,x.tf);
   setTimeout(()=>{const b=document.querySelector(`.vfc-w [data-tf="${x.tf}"]`);if(b&&!b.classList.contains("on"))b.click();},1800);}catch(e){console.warn("[EdgeValor] community: grafico non aperto",e);}}
 function chiudiCm(){document.querySelectorAll(".idcmm:not([hidden])").forEach(m=>{m.hidden=true;const b=m.previousElementSibling;if(b)b.setAttribute("aria-expanded","false");});}
 document.addEventListener("pointerdown",e=>{if(!e.target.closest||!e.target.closest(".idcmw"))chiudiCm();},true);
 addEventListener("keydown",e=>{if(e.key=="Escape")chiudiCm();});
 function chiudiMenu(){const el=sez(),m=el&&el.querySelector(".idmenu");if(m&&!m.hidden){m.hidden=true;const b=el.querySelector("[data-piu]");if(b)b.setAttribute("aria-expanded","false");}}
 document.addEventListener("pointerdown",e=>{if(!e.target.closest||!e.target.closest(".idpiu"))chiudiMenu();},true);
 addEventListener("keydown",e=>{if(e.key=="Escape")chiudiMenu();});
 function clic(e){const t=e.target,el=sez();if(!el)return;
  const q=s=>t.closest(s);let b;
  if(t.closest("details.info"))return;
  if((b=q("[data-nick]"))){e.stopPropagation();profilo(b.dataset.nick);return;}
  if((b=q("[data-mod]"))){rpc("idee_nascondi",{p_idea:b.dataset.modc?null:+b.dataset.mod,p_commento:b.dataset.modc?+b.dataset.modc:null,p_rimetti:b.dataset.rimetti=="1"}).then(()=>moderazione()).catch(()=>avviso(errore()));return;}
  if((b=q("[data-idea]"))){apri(+b.dataset.idea);return;}
  if(q("[data-indietro]")){feed();return;}
  if((b=q("[data-tab]"))){S.tab=b.dataset.tab;feed();return;}
  if((b=q("[data-dir]"))){const d=+b.dataset.dir;S.dir=S.dir==d?null:d;feed();return;}
  if(q("[data-nuova]")){
   // "Pubblica un'idea" dalla Community: si apre un grafico e si illumina il pulsante Pubblica
   // (per un account Basic apriGrafico mostra il riquadro "Grafico Premium": per analizzare sul grafico serve Premium)
   let sp="p:EURUSD";try{sp=(window.TV&&TV.spec)||sp;}catch(_){}
   try{apriGrafico(sp);}catch(_){}
   setTimeout(()=>{const p=document.querySelector(".vfc-w [data-pub]");if(p){p.classList.add("idluce");setTimeout(()=>p.classList.remove("idluce"),6000);}
    avviso(L("Prepara il grafico e premi Pubblica, in alto a destra.","Prepare the chart and press Publish, top right."));},1500);return;}
  const r=S.idea,x=r&&r.idea;
  if(S.vista=="idea"&&x){
   if((b=q("[data-voto]"))){const v=+b.dataset.voto,nuovo=x.voto==v?0:v;
    rpc("idee_vota",{p_id:x.id,p_voto:nuovo}).then(k=>{if(!k||!k.ok){avviso(errore(k&&k.errore));return;}Object.assign(x,k.idea);const w=el.querySelector(".idvoti");if(w)w.innerHTML=votiHtml(x);
     console.log("[EdgeValor] community: voto",x.id,nuovo);}).catch(()=>avviso(errore()));return;}
   if(q("[data-vivo]")){apriVivo(x);return;}
   if(q("[data-salva]")){rpc("idee_salva_tocca",{p_id:x.id}).then(k=>{if(!k||!k.ok){avviso(errore(k&&k.errore));return;}x.salvata=!!k.salvata;
     const w=el.querySelector(".idsalva");if(w)w.innerHTML=salvaHtml(x);avviso(x.salvata?L("Idea salvata: la trovi in Salvate","Idea saved: you find it in Saved"):L("Tolta dalle salvate","Removed from saved"));
     console.log("[EdgeValor] community: idea",x.id,x.salvata?"salvata":"tolta dalle salvate");}).catch(()=>avviso(errore()));return;}
   if(q("[data-copia]")){copiaLink(x.pubblica===false?"https://edgevalor.com/terminale/?idea="+x.id+"#idee":linkPubblico(x.id));return;}
   // v9.494 menu "···" (Ya: "una barra che porta l'utente a selezionare") e conferma prima di cambiare la visibilita'
   if(q("[data-piu]")){const m=el.querySelector(".idmenu"),bt=el.querySelector("[data-piu]");if(m){m.hidden=!m.hidden;bt.setAttribute("aria-expanded",!m.hidden);}return;}
   if(q("[data-vaicm]")){const t=el.querySelector(".idcom");if(t){t.scrollIntoView({behavior:"smooth",block:"start"});setTimeout(()=>{const a=t.querySelector("textarea");if(a)a.focus({preventScroll:true});},400);}return;}
   if((b=q("[data-vis]"))){const v=b.dataset.vis=="1";chiudiMenu();
    conferma(v?L("Rendere pubblica questa idea?","Make this idea public?"):L("Rendere privata questa idea?","Make this idea private?"),
     v?L("Rendi pubblica","Make public"):L("Rendi privata","Make private"),
     ()=>rpc("idee_visibilita",{p_id:x.id,p_pubblica:v}).then(k=>{if(!k||!k.ok){avviso(errore(k&&k.errore));return;}
      console.log("[EdgeValor] community: idea",x.id,v?"pubblica":"privata");avviso(v?L("Ora è pubblica","Now public"):L("Ora è privata","Now private"));apri(x.id);}).catch(()=>avviso(errore())),
     v?L("La vedrà chiunque abbia il link, e comparirà nella Community e nel tuo profilo.","Anyone with the link will see it, and it will appear in the Community and on your profile.")
      :L("La vedrai solo tu. Sparisce dalla Community, dal tuo profilo e dal link condiviso.","Only you will see it. It disappears from the Community, your profile and the shared link."));return;}
   if(q("[data-segnala]")){chiudiMenu();segnala(x.id,null);return;}
   /* v9.508 (Ya, 20/12/2026: immagine verticale "schiacciata" nel riquadro largo) AGGIORNA IMMAGINE: l'autore riapre il
      grafico dal vivo, lo sistema e preme Pubblica; la nuova istantanea (sempre 16:9) prende il posto della vecchia.
      Titolo, analisi, voti, commenti e link restano. La richiesta vale 20 minuti (S.sost). */
   if(q("[data-nuovaimg]")){chiudiMenu();S.sost={id:x.id,simbolo:String(x.simbolo||""),titolo:x.titolo,t:Date.now()};
    console.log("[EdgeValor] community: aggiorna immagine, idea",x.id,x.simbolo);apriVivo(x);
    setTimeout(()=>avviso(L("Sistema il grafico e premi Pubblica: aggiorna l'immagine dell'idea.","Set up the chart and press Publish: it updates the idea's image.")),700);return;}
   if(q("[data-togli]")){chiudiMenu();conferma(L("Togliere questa idea dalla Community?","Remove this idea from the Community?"),L("Togli","Remove"),()=>rpc("idee_nascondi",{p_idea:x.id,p_commento:null,p_rimetti:false}).then(k=>{if(k&&k.ok){avviso(L("Idea tolta","Idea removed"));feed();}else avviso(errore(k&&k.errore));}).catch(()=>avviso(errore())),
     L("Sparisce per tutti: Community, profilo e link condiviso.","It disappears for everyone: Community, profile and shared link."));return;}
   // v9.541 menu "⋮" dei commenti
   if((b=q("[data-cmpiace]"))){const id=+b.dataset.cmpiace,c=((S.idea||{}).commenti||[]).find(k=>k.id==id);if(!c||b.disabled)return;b.disabled=true;
    rpc("idee_commento_piace",{p_id:id}).then(k=>{b.disabled=false;if(!k||!k.ok){avviso(errore(k&&k.errore));return;}c.mio_piace=!!k.piace;c.piace=+k.n||0;
      console.log("[EdgeValor] community: mi piace al commento",id,c.mio_piace,c.piace);b.outerHTML=piaceCm(c);})
     .catch(e=>{b.disabled=false;console.warn("[EdgeValor] community: mi piace al commento",e);try{window.ebErrore&&ebErrore("Community: mi piace al commento",e);}catch(_){}avviso(errore());});return;}
   if((b=q("[data-cmpiu]"))){const m=b.nextElementSibling,ap=m&&m.hidden;chiudiCm();if(m&&ap){m.hidden=false;b.setAttribute("aria-expanded","true");}return;}
   if((b=q("[data-segnala-cm]"))){chiudiCm();segnala(x.id,+b.dataset.segnalaCm);return;}
   if((b=q("[data-cmdel]"))){chiudiCm();const idc=+b.dataset.cmdel,cm=(r.commenti||[]).find(k=>k.id==idc)||{};
    conferma(L("Eliminare il commento?","Delete the comment?"),L("Elimina","Delete"),()=>rpc("idee_nascondi",{p_idea:null,p_commento:idc,p_rimetti:false}).then(k=>{
      console.log("[EdgeValor] community: commento eliminato",idc,cm.mio?"dall'autore":"dal fondatore",k&&k.ok);if(k&&k.ok){avviso(L("Commento eliminato","Comment deleted"));apri(x.id);}else avviso(erroreR(k));}).catch(()=>avviso(errore())),
     cm.mio?L("Sei sicuro di voler eliminare il tuo commento? Non si può recuperare.","Are you sure you want to delete your comment? It cannot be recovered."):L("Il commento sparisce per tutti.","The comment disappears for everyone."),"rosso");return;}
   if((b=q("[data-cmmod]"))){chiudiCm();const idc=+b.dataset.cmmod,cm=(r.commenti||[]).find(k=>k.id==idc),box=el.querySelector(`.idcm[data-cm="${idc}"]>div`);if(!cm||!box)return;
    const p=box.querySelector("p");if(!p||box.querySelector(".idcmed"))return;
    p.insertAdjacentHTML("afterend",`<form class="idcmed"><textarea maxlength="500" rows="3" aria-label="${L("Modifica il commento","Edit the comment")}">${ex(cm.testo)}</textarea><p class="iderr" hidden></p><div class="idfi"><button type="button" class="idbtn s" data-cmann>${L("Annulla","Cancel")}</button><button type="submit" class="idbtn p s">${L("Applica","Apply")}</button></div></form>`);
    p.hidden=true;const a=box.querySelector(".idcmed textarea");a.focus();a.setSelectionRange(a.value.length,a.value.length);return;}
   if((b=q("[data-cmann]"))){const f=b.closest(".idcmed"),p=f&&f.previousElementSibling;if(p)p.hidden=false;if(f)f.remove();return;}
   if((b=q("[data-cong]"))){chiudiCm();const g=+b.dataset.cong,nk=b.dataset.chi;
    if(!g){rpc("idee_admin_congela",{p_nick:nk,p_giorni:0}).then(()=>rpc("idee_admin_blocca",{p_nick:nk,p_blocca:false})).then(()=>{console.log("[EdgeValor] community: sbloccato",nk);avviso(L("Ora può scrivere di nuovo","They can write again"));}).catch(()=>avviso(errore()));return;}
    const fino=giorno(Date.now()+g*864e5);
    conferma(L(`Congelare ${nk} per ${g} giorni?`,`Freeze ${nk} for ${g} days?`),L("Congela","Freeze"),()=>rpc("idee_admin_congela",{p_nick:nk,p_giorni:g}).then(k=>{
      console.log("[EdgeValor] community: congelato",nk,g,"giorni",k);avviso(k&&k.ok?L(`Congelato fino al ${giorno(k.fino)}`,`Frozen until ${giorno(k.fino)}`):errore(k&&k.errore));}).catch(()=>avviso(errore())),
     L(`Fino al ${fino} non potrà pubblicare idee né commentare in tutta la Community. Poi si sblocca da solo.`,`Until ${fino} they cannot publish ideas or comment anywhere in the Community. Then it unlocks by itself.`));return;}}
  if((b=q("[data-segui]"))){rpc("idee_segui_tocca",{p_nick:b.dataset.segui}).then(k=>{if(!k||!k.ok){avviso(errore(k&&k.errore));return;}
    b.classList.toggle("on",!!k.seguo);b.textContent=k.seguo?L("Segui già","Following"):"+ "+L("Segui","Follow");el.querySelectorAll("[data-fol]").forEach(n=>{n.textContent=num(k.follower);});
    console.log("[EdgeValor] community: segui",b.dataset.segui,k.seguo);}).catch(()=>avviso(errore()));return;}
  if(q("[data-bioedit]")){bioModifica();return;}
  if((b=q("[data-blocca]"))){const nk=b.dataset.blocca;conferma(L("Bloccare questo utente? Non potrà più pubblicare né commentare.","Block this user? They will no longer be able to publish or comment."),L("Blocca","Block"),()=>rpc("idee_admin_blocca",{p_nick:nk,p_blocca:true}).then(()=>avviso(L("Utente bloccato","User blocked"))).catch(()=>avviso(errore())));return;}}
 function invia(e){const fm=e.target.closest(".idcmed");
  if(fm){e.preventDefault();const idc=+fm.closest(".idcm").dataset.cm,a=fm.querySelector("textarea"),er=fm.querySelector(".iderr"),t=a.value.trim(),x=S.idea&&S.idea.idea;
   if(t.length<2){er.textContent=errore("lunghezza");er.hidden=false;return;}a.disabled=true;
   rpc("idee_commento_modifica",{p_commento:idc,p_testo:t}).then(k=>{a.disabled=false;console.log("[EdgeValor] community: commento modificato",idc,k);
    if(!k||!k.ok){er.textContent=erroreR(k);er.hidden=false;return;}if(x)apri(x.id);}).catch(()=>{a.disabled=false;er.textContent=errore();er.hidden=false;});return;}
  const f=e.target.closest(".idinp");if(!f)return;e.preventDefault();const x=S.idea&&S.idea.idea,i=f.querySelector("textarea,input"),er=sez().querySelector(".idcom .iderr"),t=i.value.trim();
  if(!x||t.length<2)return;i.disabled=true;
  rpc("idee_commenta",{p_id:x.id,p_testo:t}).then(k=>{i.disabled=false;if(!k||!k.ok){er.textContent=erroreR(k);er.hidden=false;return;}
   console.log("[EdgeValor] community: commento",x.id,k.id);apri(x.id);}).catch(()=>{i.disabled=false;er.textContent=errore();er.hidden=false;});}
 function disegna(){const el=sez();if(!el)return;
  if(!el.dataset.pronta){el.dataset.pronta="1";el.addEventListener("click",clic);el.addEventListener("change",e=>{const m=e.target.closest("[data-mercato]");if(m){S.mercato=m.value||null;feed();}});el.addEventListener("submit",invia);
   el.addEventListener("keydown",e=>{if(e.key=="Enter"&&e.target.classList&&e.target.classList.contains("idc"))apri(+e.target.dataset.idea);
    if(e.key=="Enter"&&(e.ctrlKey||e.metaKey)&&e.target.closest&&e.target.closest(".idinp")){const f=e.target.closest(".idinp");if(f.requestSubmit)f.requestSubmit();}});}
  if(!S.on){el.innerHTML="";return;}
  if(S.vista=="idea"&&S.idea&&S.idea.idea)apri(S.idea.idea.id);else if(S.vista=="profilo"&&S.profilo)profilo(S.profilo.nick);else feed();}
 // la scheda si disegna quando la si apre (clic sul bottone nascosto "idee" del menu: lo fa go("idee"))
 {const b=document.querySelector('#nav button[data-t="idee"]');if(b)b.addEventListener("click",()=>{S.vista="feed";disegna();});}
 // v9.542 finestre condivise con 44b_comunita.js: motivo della segnalazione e conferma
 function motivo(fn){const f=finestra(`<h2>${L("Segnala","Report")}<button type="button" class="idx" data-chiudi aria-label="${L("Chiudi","Close")}">${ICO.x}</button></h2>
   <p class="idnota">${L("Perché segnali questo commento?","Why are you reporting this comment?")}</p>
   <div class="idmot">${[["segnali",L("Consiglia investimenti o vende segnali","Gives investment advice or sells signals")],["spam",L("Spam o pubblicità","Spam or advertising")],["offese",L("Offensivo o irrispettoso","Offensive or disrespectful")],["altro",L("Altro","Other")]].map(([k,t])=>`<button type="button" data-mot="${k}">${t}</button>`).join("")}</div>`,"st");
  f.m.addEventListener("click",e=>{const b=e.target.closest("[data-mot]");if(!b)return;f.chiudi();fn(b.dataset.mot);});}
 window.ebIdee={pubblica,motivo,conferma,ico:ICO,giorno:t=>giorno(t),apri:id=>{if(typeof go=="function")go("idee");apri(id);},profilo:n=>{if(typeof go=="function")go("idee");profilo(n);},stato:()=>Object.assign({},S,{lista:(S.lista||[]).length}),aggiorna:leggiStato,notifiche};
 Object.assign(window.ebIdee,{fa,avatar:n=>av(n),   // v9.593 ultime idee pubbliche per la card della pagina Mercati
  ultime:n=>rpc("idee_lista",{p_tab:"recenti",p_mercato:null,p_dir:null,p_nick:null,p_limite:n||12}).then(r=>{if(!r||!r.ok)throw new Error("idee_lista: "+(r&&r.errore));return (r.idee||[]).filter(x=>x.pubblica!==false);})});
}catch(e){console.error("[EdgeValor] community idee:",e);try{window.ebErrore&&ebErrore("Community idee",e);}catch(_){}}})();
