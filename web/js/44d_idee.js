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
   REGOLE (fatte dal server, funzioni idee_* di Supabase): solo registrati; pubblica chi e' Premium; niente link;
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
 const S={on:false,admin:false,pubblica:false,nick:null,vista:"feed",tab:"evidenza",mercato:null,dir:null,idea:null,profilo:null,lista:null,carica:0};
 const MERCATI=["Forex","Indici","Materie prime","Crypto","Azioni"];
 const MERC_EN={"Forex":"Forex","Indici":"Indices","Materie prime":"Commodities","Crypto":"Crypto","Azioni":"Stocks","Altro":"Other"};
 const TF=()=>({h:L("1 ora","1 hour"),"4h":L("4 ore","4 hours"),d:L("Giornaliero","Daily"),w:L("Settimanale","Weekly"),m:L("Mensile","Monthly")});
 const ERR=()=>({accesso:L("Accedi per partecipare.","Sign in to take part."),premium:L("Pubblicare un'idea è riservato a Premium.","Publishing an idea is for Premium."),
  bloccato:L("Il tuo account non può più scrivere nella Community.","Your account can no longer write in the Community."),
  titolo:L("Il titolo deve avere da 8 a 80 caratteri.","The title must be 8 to 80 characters."),
  testo:L("L'analisi deve avere da 30 a 2.000 caratteri.","The analysis must be 30 to 2,000 characters."),
  link:L("Link e contatti non sono ammessi.","Links and contacts are not allowed."),
  limite:L("Hai raggiunto il limite di oggi.","You reached today's limit."),
  lunghezza:L("Il testo è troppo corto o troppo lungo.","The text is too short or too long."),
  attendi:L("Aspetta qualche secondo prima di scrivere ancora.","Wait a few seconds before writing again."),
  tuo:L("Non puoi farlo su un contenuto tuo.","You cannot do this on your own content."),
  assente:L("Contenuto non più disponibile.","Content no longer available."),
  immagine:L("Immagine non salvata, riprova.","Image not saved, try again."),doppia:L("Questa idea è già pubblicata.","This idea is already published.")});
 const errore=k=>ERR()[k]||L("Non riuscito, riprova.","It did not work, try again.");
 const ICO={su:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11v9H4v-9zM7 11l4-8a2 2 0 0 1 3 2l-1 5h6a2 2 0 0 1 2 2l-2 7a2 2 0 0 1-2 1H7"/></svg>',
  giu:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 13V4h3v9zM17 13l-4 8a2 2 0 0 1-3-2l1-5H5a2 2 0 0 1-2-2l2-7a2 2 0 0 1 2-1h10"/></svg>',
  com:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>',
  pub:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M5 20h14"/></svg>',
  link:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/></svg>',
  band:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg>',
  x:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'};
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
  // la voce "Paesi" (menu, barra laterale, card dei Mercati) prende il nome Community: porta alla scheda delle idee
  // (da spenta torna il nome di prima, salvato sull'elemento: per chi non ha la Community non cambia niente)
  document.querySelectorAll('#nav button[data-t="paesi"],.ssv[data-vai="paesi"],.hbcard[data-vai="paesi"] .hbnome').forEach(x=>{
   if(S.on){if(x.dataset.idNome==null)x.dataset.idNome=x.textContent;x.textContent="Community";}
   else if(x.dataset.idNome!=null){x.textContent=x.dataset.idNome;delete x.dataset.idNome;}});}
 function leggiStato(){if(!loggato())return Promise.resolve(false);
  return rpc("idee_stato",{}).then(r=>{S.admin=!!(r&&r.admin);S.pubblica=!!(r&&r.pubblica);S.nick=(r&&r.nick)||null;accendi(!!(r&&r.attiva));
   console.log("[EdgeValor] community idee:",S.on?"accesa":"spenta",S.admin?"(fondatore)":"",S.pubblica?"· può pubblicare":"");
   if(S.on)dopoAccensione();return S.on;}).catch(e=>{console.warn("[EdgeValor] community: stato non letto",e);return false;});}
 // dopo l'accensione: se la scheda aperta e' Paesi o Community si ridisegna il selettore; link diretto ?idea=<id>
 function dopoAccensione(){try{const on=document.querySelector("#nav button[data-t].on");
   if(on&&on.dataset.t=="idee")disegna();
   else if(on&&(on.dataset.t=="paesi"||on.dataset.t=="costo")&&typeof fusione=="function")fusione(on.dataset.t);
   const id=+new URLSearchParams(location.search).get("idea")||0;
   if(id&&!S._link){S._link=1;if(typeof go=="function")go("idee");apri(id);}}catch(e){console.warn("[EdgeValor] community:",e);}}
 // ultimo stato ricordato: la pagina parte gia' con la Community accesa, poi il server conferma
 try{if(localStorage.getItem("ebIdee")=="1")accendi(true);}catch(_){}
 // l'account si legge dopo l'avvio: si riprova per qualche secondo, poi a ogni ritorno sulla pagina
 {let n=0;const prova=()=>{if(loggato()){leggiStato();return;}if(++n<40)setTimeout(prova,500);else if(S.on)accendi(false);};setTimeout(prova,400);}

 /* ---------- ELENCO DELLE IDEE ---------- */
 const carta=x=>`<article class="idc" data-idea="${x.id}" tabindex="0" role="link" aria-label="${ex(x.titolo)}">
   <div class="idth"><img loading="lazy" src="${img(x.img)}" alt="">${dirHtml(x.dir)}</div>
   <div class="idbd"><div class="idsy"><b>${ex(x.nome)}</b>${ex(TF()[x.tf]||x.tf)}</div><h3>${ex(x.titolo)}</h3><p>${ex(x.testo)}</p>
    <div class="idpie"><button type="button" class="idaut" data-nick="${ex(x.nick)}">${av(x.nick)}<b>${ex(x.nick)}</b></button><span>· ${fa(x.creata)}</span><i></i>
     <span class="idn${x.voto>0?" on":""}">${ICO.su}${num(x.su)}</span><span class="idn">${ICO.com}${num(x.commenti)}</span></div></div></article>`;
 const scheletro=()=>`<div class="idgr">${Array(6).fill('<div class="idc idsk"><div class="idth"></div><div class="idbd"><i></i><i></i><i></i></div></div>').join("")}</div>`;
 function testa(){const tabs=[["evidenza",L("In evidenza","Featured")],["recenti",L("Più recenti","Latest")],["seguiti",L("Seguiti","Following")],["mie",L("Le mie idee","My ideas")]];
  return `<div class="idtop"><h2>Community <details class="info"><summary title="${L("Come funziona","How it works")}" aria-label="${L("Informazioni","Information")}">i</summary><div>${L(
    "Le idee sono analisi personali di chi le pubblica, fatte sul grafico di EdgeValor. Per pubblicare apri un grafico e premi <b>Pubblica</b>. Vota, commenta e segui gli autori. Vendita di segnali, pubblicità e link non sono ammessi: usa <b>Segnala</b>, alla terza segnalazione il contenuto si nasconde.",
    "Ideas are personal analyses by the people who publish them, made on the EdgeValor chart. To publish, open a chart and press <b>Publish</b>. Vote, comment and follow the authors. Selling signals, advertising and links are not allowed: use <b>Report</b>, at the third report the content is hidden.")}</div></details></h2>
    <button type="button" class="idbtn p" data-nuova>${ICO.pub}${L("Pubblica un'idea","Publish an idea")}</button></div>
   <div class="idtabs" role="tablist">${tabs.map(([k,t])=>`<button type="button" role="tab" data-tab="${k}" class="${S.tab==k?"on":""}" aria-selected="${S.tab==k}">${t}</button>`).join("")}</div>
   <div class="idfil"><button type="button" data-mer="" class="${S.mercato?"":"on"}">${L("Tutti i mercati","All markets")}</button>${MERCATI.map(m=>`<button type="button" data-mer="${m}" class="${S.mercato==m?"on":""}">${EN()?MERC_EN[m]:m}</button>`).join("")}
    <button type="button" data-dir="1" class="${S.dir==1?"on":""}">▲ Long</button><button type="button" data-dir="-1" class="${S.dir==-1?"on":""}">▼ Short</button></div>`;}
 function vuoto(){const t={evidenza:L("Ancora nessuna idea. Apri un grafico e pubblica la prima.","No ideas yet. Open a chart and publish the first one."),
   recenti:L("Ancora nessuna idea. Apri un grafico e pubblica la prima.","No ideas yet. Open a chart and publish the first one."),
   seguiti:L("Qui trovi le idee degli autori che segui.","Here you find the ideas of the authors you follow."),
   mie:L("Non hai ancora pubblicato idee. Apri un grafico e premi Pubblica.","You have not published any ideas yet. Open a chart and press Publish.")}[S.tab];
  return `<p class="idvuoto">${S.mercato||S.dir?L("Nessuna idea con questi filtri.","No ideas with these filters."):t}</p>`;}
 function feed(){const el=sez();if(!el)return;S.vista="feed";
  el.innerHTML=testa()+`<div class="idcorpo">${scheletro()}</div>`+(S.admin?'<div class="idmod"></div>':"");
  const giro=++S.carica;
  rpc("idee_lista",{p_tab:S.tab,p_mercato:S.mercato,p_dir:S.dir,p_nick:null,p_limite:30}).then(r=>{if(giro!=S.carica||S.vista!="feed")return;const c=el.querySelector(".idcorpo");if(!c)return;
   if(!r||!r.ok){c.innerHTML=`<p class="idvuoto">${errore(r&&r.errore)}</p>`;return;}
   S.lista=r.idee||[];console.log("[EdgeValor] community: elenco",S.tab,S.mercato||"tutti",S.lista.length);
   c.innerHTML=S.lista.length?`<div class="idgr">${S.lista.map(carta).join("")}</div>`:vuoto();})
  .catch(e=>{console.warn("[EdgeValor] community: elenco non letto",e);const c=el.querySelector(".idcorpo");if(c)c.innerHTML=`<p class="idvuoto">${L("Community non disponibile ora, riprova tra poco.","Community not available now, try again shortly.")}</p>`;});
  if(S.admin)moderazione();}

 /* ---------- IDEA APERTA ---------- */
 const paragrafi=t=>String(t||"").split(/\n+/).map(x=>x.trim()).filter(Boolean).map(x=>`<p>${ex(x)}</p>`).join("");
 const votiHtml=x=>`<button type="button" class="idbtn${x.voto>0?" on":""}" data-voto="1" aria-pressed="${x.voto>0}" title="${L("Mi piace","Like")}">${ICO.su}<span>${num(x.su)}</span></button>
   <button type="button" class="idbtn giu${x.voto<0?" on":""}" data-voto="-1" aria-pressed="${x.voto<0}" title="${L("Non mi piace","Dislike")}">${ICO.giu}<span>${num(x.giu)}</span></button>`;
 const commento=c=>`<div class="idcm" data-cm="${c.id}">${av(c.nick)}<div><button type="button" class="idaut" data-nick="${ex(c.nick)}"><b>${ex(c.nick)}</b></button><small>${fa(c.creato)}</small><p>${ex(c.testo)}</p></div>
   <button type="button" class="idcmx" data-${c.mio||S.admin?"togli":"segnala"}-cm="${c.id}" title="${c.mio||S.admin?L("Togli il commento","Remove the comment"):L("Segnala","Report")}" aria-label="${c.mio||S.admin?L("Togli il commento","Remove the comment"):L("Segnala","Report")}">${c.mio||S.admin?ICO.x:ICO.band}</button></div>`;
 function apri(id){const el=sez();if(!el||!id)return;S.vista="idea";S.idea=null;
  el.innerHTML=`<div class="idtop"><button type="button" class="idbtn s" data-indietro>← Community</button></div><div class="idcorpo"><p class="idvuoto">${L("Carico…","Loading…")}</p></div>`;
  try{window.scrollTo({top:0});}catch(_){}
  rpc("idee_apri",{p_id:id}).then(r=>{if(S.vista!="idea")return;const c=el.querySelector(".idcorpo");if(!c)return;
   if(!r||!r.ok){c.innerHTML=`<p class="idvuoto">${errore(r&&r.errore)}</p>`;return;}
   S.idea=r;const x=r.idea,a=r.autore||{},cm=r.commenti||[];console.log("[EdgeValor] community: idea",x.id,x.nome,x.tf);
   c.innerHTML=`<div class="iddet"><div>
     <div class="idgra"><img src="${img(x.img)}" alt="${ex(x.titolo)}"><div class="idgb"><b>${ex(x.nome)}</b><span>${ex(TF()[x.tf]||x.tf)} · ${L("pubblicata il","published on")} ${dataOra(x.creata)}</span>
      <button type="button" class="idbtn s p" data-vivo>${L("Apri sul grafico dal vivo","Open on the live chart")}</button></div></div>
     <div class="idau">${av(a.nick,"m")}<button type="button" class="idaut g" data-nick="${ex(a.nick)}"><b>${ex(a.nick)}</b><small>${num(a.idee)} ${a.idee==1?L("idea","idea"):L("idee","ideas")} · <span data-fol>${num(a.follower)}</span> follower</small></button>
      ${a.io?"":`<button type="button" class="idbtn s${a.seguo?" on":""}" data-segui="${ex(a.nick)}">${a.seguo?L("Segui già","Following"):"+ "+L("Segui","Follow")}</button>`}<i></i>${dirHtml(x.dir,"in")}</div>
     <h1>${ex(x.titolo)}</h1><div class="idtxt">${paragrafi(x.testo)}</div>
     <div class="idaz"><span class="idvoti">${votiHtml(x)}</span><button type="button" class="idbtn" data-copia>${ICO.link}${L("Copia link","Copy link")}</button><i></i>
      ${x.mia||S.admin?`<button type="button" class="idbtn mute" data-togli>${L("Togli l'idea","Remove the idea")}</button>`:""}
      ${x.mia?"":`<button type="button" class="idbtn mute" data-segnala>${ICO.band}${L("Segnala","Report")}</button>`}</div></div>
    <aside class="idcom"><h2>${L("Commenti","Comments")} · <span data-ncm>${cm.length}</span></h2><div class="idcml">${cm.length?cm.map(commento).join(""):`<p class="idvuoto s">${L("Ancora nessun commento.","No comments yet.")}</p>`}</div>
     <form class="idinp"><input type="text" maxlength="500" placeholder="${L("Scrivi un commento…","Write a comment…")}" aria-label="${L("Scrivi un commento","Write a comment")}" autocomplete="off"><button type="submit" aria-label="${L("Invia","Send")}">➤</button></form><p class="iderr" hidden></p></aside></div>`;})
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
     ${a.io?`<button type="button" class="idbtn" data-bioedit>${L("Modifica descrizione","Edit description")}</button>`:`<button type="button" class="idbtn p${a.seguo?" on":""}" data-segui="${ex(a.nick)}">${a.seguo?L("Segui già","Following"):"+ "+L("Segui","Follow")}</button>`}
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
   <p class="idnota">${L("Perché segnali questo contenuto?","Why are you reporting this content?")}</p>
   <div class="idmot">${[["segnali",L("Consiglia investimenti o vende segnali","Gives investment advice or sells signals")],["spam",L("Spam o pubblicità","Spam or advertising")],["offese",L("Offese o toni aggressivi","Insults or aggressive tone")],["altro",L("Altro","Other")]].map(([k,t])=>`<button type="button" data-mot="${k}">${t}</button>`).join("")}</div>`,"st");
  f.m.addEventListener("click",e=>{const b=e.target.closest("[data-mot]");if(!b)return;
   rpc("idee_segnala",{p_idea:idea,p_commento:commentoId||null,p_motivo:b.dataset.mot}).then(r=>{f.chiudi();
    console.log("[EdgeValor] community: segnalazione",idea,commentoId||"",b.dataset.mot,r&&r.ok);avviso(r&&r.ok?L("Grazie, segnalazione inviata.","Thank you, report sent."):errore(r&&r.errore));})
   .catch(()=>{f.chiudi();avviso(errore());});});}
 function conferma(testo,si,fn){const f=finestra(`<h2>${testo}</h2><div class="idfi"><button type="button" class="idbtn" data-chiudi>${L("Annulla","Cancel")}</button><button type="button" class="idbtn p" data-ok>${si}</button></div>`,"st");
  f.m.querySelector("[data-ok]").onclick=()=>{f.chiudi();fn();};}
 function bioModifica(){const a=S.profilo||{};const f=finestra(`<h2>${L("La tua descrizione","Your description")}<button type="button" class="idx" data-chiudi aria-label="${L("Chiudi","Close")}">${ICO.x}</button></h2>
   <textarea class="idcmp" maxlength="160" rows="3" placeholder="${L("Es. Swing su forex e oro, giornaliero e 4 ore.","E.g. Swing on forex and gold, daily and 4 hours.")}">${ex(a.bio||"")}</textarea>
   <p class="idnota">${L("Massimo 160 caratteri, senza link né contatti.","160 characters at most, no links or contacts.")}</p><p class="iderr" hidden></p>
   <div class="idfi"><button type="button" class="idbtn" data-chiudi>${L("Annulla","Cancel")}</button><button type="button" class="idbtn p" data-ok>${L("Salva","Save")}</button></div>`,"st");
  f.m.querySelector("[data-ok]").onclick=()=>{const t=f.m.querySelector("textarea").value;
   rpc("idee_bio_salva",{p_bio:t}).then(r=>{if(r&&r.ok){f.chiudi();profilo(a.nick);}else{const e=f.m.querySelector(".iderr");e.textContent=errore(r&&r.errore);e.hidden=false;}}).catch(()=>avviso(errore()));};}
 // mercato dell'idea dallo strumento del grafico (coppia, cripto, mercato del COT, azione)
 function mercatoDi(spec){const t=String(spec||"")[0],k=String(spec||"").slice(2);
  if(t=="p")return "Forex";if(t=="c")return "Crypto";if(t=="z")return "Azioni";
  if(t=="a"){const g=((typeof D!="undefined"&&D.assets&&D.assets[k])||{}).group||"";
   return g=="Valute"?"Forex":/Indici/.test(g)?"Indici":g=="Crypto"?"Crypto":/Tassi/.test(g)?"Altro":g?"Materie prime":"Altro";}
  return "Altro";}
 /* PUBBLICA: o = {blob, nome, spec, sym, tf, prezzo} dal grafico (13c_candele.js). Passi: 1) immagine nello spazio
    "istantanee" con il suo file di dati (come "Copia link dell'immagine"), 2) riga nella galleria istantanee,
    3) idee_pubblica sul server (controlli e limiti). Se un passo fallisce si resta nella finestra con il motivo. */
 function pubblica(o){if(!o||!o.blob)return;
  if(!S.on||!loggato()){avviso(L("Accedi per pubblicare.","Sign in to publish."));return;}
  if(!S.pubblica){avviso(errore("premium"));return;}
  const spec=o.spec||("z:"+String(o.sym||"")),nome=(o.nome||String(o.sym||"").replace(/\.[A-Z]+$/,""))||"?",url=URL.createObjectURL(o.blob);let dir=0,occupato=false;
  const f=finestra(`<h2>${L("Pubblica un'idea","Publish an idea")}<button type="button" class="idx" data-chiudi aria-label="${L("Chiudi","Close")}">${ICO.x}</button></h2>
   <div class="idrg"><div><label>${L("Il tuo grafico, com'è adesso","Your chart, as it is now")}</label><img src="${url}" alt=""><p class="idnota"><b>${ex(nome)}</b> · ${ex(TF()[o.tf]||o.tf)}<br>${L("Disegni, indicatori e posizioni compresi.","Drawings, indicators and positions included.")}</p></div>
    <div><label for="idtit">${L("Titolo","Title")}</label><input id="idtit" class="idcmp" type="text" maxlength="80" autocomplete="off" placeholder="${L("Es. EUR/USD: massimi decrescenti da settembre","E.g. EUR/USD: lower highs since September")}">
     <label>${L("Direzione","Direction")}</label><div class="idseg" role="group"><button type="button" data-d="1">▲ Long</button><button type="button" data-d="-1">▼ Short</button><button type="button" data-d="0" class="on">→ ${L("Neutro","Neutral")}</button></div>
     <label for="idtes">${L("La tua analisi","Your analysis")}</label><textarea id="idtes" class="idcmp" maxlength="2000" rows="5" placeholder="${L("Cosa vedi sul grafico e perché.","What you see on the chart and why.")}"></textarea>
     <p class="idnota">${L("L'idea compare nella Community e nel tuo profilo. Niente vendita di segnali, pubblicità o link. Puoi toglierla quando vuoi.","The idea appears in the Community and on your profile. No selling of signals, advertising or links. You can remove it whenever you want.")}</p>
     <p class="iderr" hidden></p>
     <div class="idfi"><button type="button" class="idbtn" data-chiudi>${L("Annulla","Cancel")}</button><button type="button" class="idbtn p" data-ok>${L("Pubblica","Publish")}</button></div></div></div>`,"pub");
  const m=f.m,er=m.querySelector(".iderr"),ok=m.querySelector("[data-ok]"),mostraErr=t=>{er.textContent=t;er.hidden=!t;};
  m.querySelector(".idseg").onclick=e=>{const b=e.target.closest("[data-d]");if(!b)return;dir=+b.dataset.d;m.querySelectorAll(".idseg button").forEach(x=>{x.className=x==b?"on "+(dir>0?"l":dir<0?"s":""):"";});};
  setTimeout(()=>{try{m.querySelector("#idtit").focus();}catch(_){}},60);
  m.addEventListener("input",()=>{if(!er.hidden)mostraErr("");});
  ok.onclick=()=>{if(occupato)return;const ti=m.querySelector("#idtit").value.trim(),te=m.querySelector("#idtes").value.trim();
   if(ti.length<8){mostraErr(errore("titolo"));return;}if(te.length<30){mostraErr(errore("testo"));return;}
   occupato=true;ok.disabled=true;ok.textContent=L("Pubblico…","Publishing…");mostraErr("");
   const AB="ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789",id=[...crypto.getRandomValues(new Uint8Array(10))].map(x=>AB[x%AB.length]).join("");
   const meta={v:1,s:o.spec||"",sym:o.sym,nome,tf:o.tf,p:o.prezzo,t:new Date().toISOString(),lang:EN()?"en":"it"};
   const ripristina=t=>{occupato=false;ok.disabled=false;ok.textContent=L("Pubblica","Publish");mostraErr(t);};
   A().file("istantanee/x/"+id+".png",o.blob,"image/png")
    .then(()=>A().file("istantanee/x/"+id+".json",JSON.stringify(meta),"application/json"))
    .then(()=>A().db("istantanee",{method:"POST",h:{Prefer:"return=minimal"},body:JSON.stringify({id,simbolo:o.spec||"",nome,tf:o.tf,prezzo:o.prezzo})}))
    .then(()=>rpc("idee_pubblica",{p_img:id,p_simbolo:spec,p_nome:nome,p_mercato:mercatoDi(spec),p_tf:o.tf,p_dir:dir,p_titolo:ti,p_testo:te}))
    .then(r=>{if(!r||!r.ok){console.warn("[EdgeValor] community: idea rifiutata",r&&r.errore);ripristina(errore(r&&r.errore));return;}
     console.log("[EdgeValor] community: idea pubblicata",r.id,nome,o.tf);try{URL.revokeObjectURL(url);}catch(_){}
     m.querySelector(".iddlg").innerHTML=`<h2>${L("Idea pubblicata","Idea published")}</h2><p class="idnota">${L("La trovi nella Community e nel tuo profilo.","You find it in the Community and on your profile.")}</p>
      <div class="idfi"><button type="button" class="idbtn" data-chiudi>${L("Resta sul grafico","Stay on the chart")}</button><button type="button" class="idbtn p" data-vedi>${L("Vai alla Community","Go to the Community")}</button></div>`;
     m.querySelector("[data-vedi]").onclick=()=>{f.chiudi();try{if(typeof chiudiGrafico=="function"&&!document.getElementById("tvmodal").hidden)chiudiGrafico();}catch(_){}
      S.tab="recenti";if(typeof go=="function")go("idee");apri(r.id);};})
    .catch(e=>{console.warn("[EdgeValor] community: pubblicazione non riuscita",e);ripristina(L("Pubblicazione non riuscita, riprova.","Publishing failed, try again."));});};}

 /* ---------- CLIC NELLA SCHEDA (un solo ascoltatore sulla sezione: resta anche quando si ridisegna) ---------- */
 function apriVivo(x){try{const sp=String(x.simbolo||"");
   if(sp[0]=="z"){const tk=sp.slice(2).replace(/\.[A-Z]+$/,"");if(window.ebApriTitolo)ebApriTitolo(tk);return;}
   if(typeof apriGrafico!="function")return;apriGrafico(sp);console.log("[EdgeValor] community: grafico dal vivo",sp,x.tf);
   setTimeout(()=>{const b=document.querySelector(`.vfc-w [data-tf="${x.tf}"]`);if(b&&!b.classList.contains("on"))b.click();},1800);}catch(e){console.warn("[EdgeValor] community: grafico non aperto",e);}}
 function clic(e){const t=e.target,el=sez();if(!el)return;
  const q=s=>t.closest(s);let b;
  if(t.closest("details.info"))return;
  if((b=q("[data-nick]"))){e.stopPropagation();profilo(b.dataset.nick);return;}
  if((b=q("[data-mod]"))){rpc("idee_nascondi",{p_idea:b.dataset.modc?null:+b.dataset.mod,p_commento:b.dataset.modc?+b.dataset.modc:null,p_rimetti:b.dataset.rimetti=="1"}).then(()=>moderazione()).catch(()=>avviso(errore()));return;}
  if((b=q("[data-idea]"))){apri(+b.dataset.idea);return;}
  if(q("[data-indietro]")){feed();return;}
  if((b=q("[data-tab]"))){S.tab=b.dataset.tab;feed();return;}
  if((b=q("[data-mer]"))){S.mercato=b.dataset.mer||null;feed();return;}
  if((b=q("[data-dir]"))){const d=+b.dataset.dir;S.dir=S.dir==d?null:d;feed();return;}
  if(q("[data-nuova]")){
   // "Pubblica un'idea" dalla Community: si apre un grafico e si illumina il pulsante Pubblica
   if(!S.pubblica){avviso(errore("premium"));return;}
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
   if(q("[data-copia]")){const u="https://edgevalor.com/terminale/?idea="+x.id+"#idee";try{navigator.clipboard.writeText(u).then(()=>avviso(L("Link copiato","Link copied")),()=>avviso(u));}catch(_){avviso(u);}return;}
   if(q("[data-segnala]")){segnala(x.id,null);return;}
   if(q("[data-togli]")){conferma(L("Togliere questa idea dalla Community?","Remove this idea from the Community?"),L("Togli","Remove"),()=>rpc("idee_nascondi",{p_idea:x.id,p_commento:null,p_rimetti:false}).then(k=>{if(k&&k.ok){avviso(L("Idea tolta","Idea removed"));feed();}else avviso(errore(k&&k.errore));}).catch(()=>avviso(errore())));return;}
   if((b=q("[data-segnala-cm]"))){segnala(x.id,+b.dataset.segnalaCm);return;}
   if((b=q("[data-togli-cm]"))){const idc=+b.dataset.togliCm;rpc("idee_nascondi",{p_idea:null,p_commento:idc,p_rimetti:false}).then(k=>{if(k&&k.ok)apri(x.id);else avviso(errore(k&&k.errore));}).catch(()=>avviso(errore()));return;}}
  if((b=q("[data-segui]"))){rpc("idee_segui_tocca",{p_nick:b.dataset.segui}).then(k=>{if(!k||!k.ok){avviso(errore(k&&k.errore));return;}
    b.classList.toggle("on",!!k.seguo);b.textContent=k.seguo?L("Segui già","Following"):"+ "+L("Segui","Follow");el.querySelectorAll("[data-fol]").forEach(n=>{n.textContent=num(k.follower);});
    console.log("[EdgeValor] community: segui",b.dataset.segui,k.seguo);}).catch(()=>avviso(errore()));return;}
  if(q("[data-bioedit]")){bioModifica();return;}
  if((b=q("[data-blocca]"))){const nk=b.dataset.blocca;conferma(L("Bloccare questo utente? Non potrà più pubblicare né commentare.","Block this user? They will no longer be able to publish or comment."),L("Blocca","Block"),()=>rpc("idee_admin_blocca",{p_nick:nk,p_blocca:true}).then(()=>avviso(L("Utente bloccato","User blocked"))).catch(()=>avviso(errore())));return;}}
 function invia(e){const f=e.target.closest(".idinp");if(!f)return;e.preventDefault();const x=S.idea&&S.idea.idea,i=f.querySelector("input"),er=sez().querySelector(".idcom .iderr"),t=i.value.trim();
  if(!x||t.length<2)return;i.disabled=true;
  rpc("idee_commenta",{p_id:x.id,p_testo:t}).then(k=>{i.disabled=false;if(!k||!k.ok){er.textContent=errore(k&&k.errore);er.hidden=false;return;}
   console.log("[EdgeValor] community: commento",x.id,k.id);apri(x.id);}).catch(()=>{i.disabled=false;er.textContent=errore();er.hidden=false;});}
 function disegna(){const el=sez();if(!el)return;
  if(!el.dataset.pronta){el.dataset.pronta="1";el.addEventListener("click",clic);el.addEventListener("submit",invia);
   el.addEventListener("keydown",e=>{if(e.key=="Enter"&&e.target.classList&&e.target.classList.contains("idc"))apri(+e.target.dataset.idea);});}
  if(!S.on){el.innerHTML="";return;}
  if(S.vista=="idea"&&S.idea&&S.idea.idea)apri(S.idea.idea.id);else if(S.vista=="profilo"&&S.profilo)profilo(S.profilo.nick);else feed();}
 // la scheda si disegna quando la si apre (clic sul bottone nascosto "idee" del menu: lo fa go("idee"))
 {const b=document.querySelector('#nav button[data-t="idee"]');if(b)b.addEventListener("click",()=>{S.vista="feed";disegna();});}
 window.ebIdee={pubblica,apri:id=>{if(typeof go=="function")go("idee");apri(id);},profilo:n=>{if(typeof go=="function")go("idee");profilo(n);},stato:()=>Object.assign({},S,{lista:(S.lista||[]).length}),aggiorna:leggiStato};
}catch(e){console.error("[EdgeValor] community idee:",e);try{window.ebErrore&&ebErrore("Community idee",e);}catch(_){}}})();
