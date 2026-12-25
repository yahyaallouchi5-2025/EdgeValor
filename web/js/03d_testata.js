/* ---------- v9.64 TESTATA GLOBALE (Ya, 27/11/2026: riferimento "terminale finanziario professionale") ----------
   Solo PC (larghezza > 900px). Una barra fissa in alto, indipendente dalla barra laterale:
     sinistra  logo EdgeValor (il pulsante che stringe/allarga la barra sta in cima alla barra laterale, v9.65)
     centro    ricerca globale (titoli, paesi, valute: la stessa ricerca della watchlist, tasto "/")
     destra    Novita' (con il numero delle non lette) · Guida · Assistenza · lingua IT/EN · account (iniziali + piano)
   La barra laterale resta SOLO per la navigazione: PRINCIPALE, IL MIO SPAZIO, Telegram, stato dei dati.
   UNA COSA SOLA PER FUNZIONE (niente doppioni): logo, ricerca e pulsante della barra vengono SPOSTATI qui dalla barra
   laterale (non copiati) e tornano al loro posto sul telefono; la stellina delle Novita' in basso a destra sul PC
   sparisce perche' c'e' la voce in testata (stesso pannello); Profilo in fondo alla barra sparisce perche' c'e' l'account.
   I pulsanti "cliccano" quelli di sempre (#gapri, #fbapri, lingua, .nvfab): nessuna logica copiata.
   Il menu dell'account e' il riquadro #pfbox (36_account.js) che 03c_sidebar.js apre sotto l'avatar (.pfpop).
   DEBUG: document.documentElement.classList.contains("tst") ; ebAccount.mostra(true) apre il menu dell'account. */
try{(function(){
 const h=document.documentElement,side=$("side"),box=$("pfbox"),pf=$("pfapri");
 if(!side||!h.classList.contains("sidev2")||!box||!pf)return;
 const pc=matchMedia("(min-width:901px)");
 // v9.191 (Ya: profilo + campanella come nel riferimento) "Novita'" = campanella, Guida e Assistenza solo icone (nome nel title)
 const ICO={nov:'<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  gui:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',ass:'<path d="M4 5h16v11H8l-4 4z"/><path d="M8 9h8M8 12h5"/>',giu:'<path d="M6 9l6 6 6-6"/>',app:'<path d="M12 4v11M8 11l4 4 4-4"/><path d="M5 19h14"/>'};
 const svg=k=>`<svg viewBox="0 0 24 24" aria-hidden="true">${ICO[k]}</svg>`;
 const bar=document.createElement("header");bar.id="hdr";bar.className="hdr";
 bar.innerHTML=`<div class="hdsx"></div><div class="hdcerca"></div>
  <div class="hddx">
   <button type="button" class="hdbtn hdapp" data-k="appapri" title="${T("Su iPhone, Android, Mac e Windows")}">${svg("app")}<span>${T("Installa l'app")}</span></button>
   <button type="button" class="hdbtn" data-k="nov" title="${T("Novità")}" aria-label="${T("Novità")}">${svg("nov")}<span>${T("Novità")}</span><em class="hdnum" hidden></em></button>
   <button type="button" class="hdbtn" data-k="gapri" title="${T("Guida")}" aria-label="${T("Guida")}">${svg("gui")}<span>${T("Guida")}</span></button>
   <button type="button" class="hdbtn" data-k="fbapri" title="${T("Assistenza")}" aria-label="${T("Assistenza")}">${svg("ass")}<span>${T("Assistenza")}</span></button>
   <div class="vfseg hdlang" role="group" aria-label="${T("Lingua")}"><button type="button" data-l="it">IT</button><button type="button" data-l="en">EN</button></div>
   <button type="button" id="hdav" class="hdav" aria-haspopup="true" aria-expanded="false" aria-controls="pfbox" title="${T("Il tuo profilo")}">
    <span class="hdini" aria-hidden="true"></span><span class="hdnome">${T("Accedi")}</span><small class="hdeti" hidden></small>${svg("giu")}</button></div>`;
 document.body.prepend(bar);
 const sx=bar.querySelector(".hdsx"),ce=bar.querySelector(".hdcerca"),av=$("hdav"),ini=av.querySelector(".hdini"),nome=av.querySelector(".hdnome"),eti=av.querySelector(".hdeti"),num=bar.querySelector(".hdnum");
 // --- logo, pulsante della barra e ricerca: spostati qui sul PC, di nuovo nella barra laterale sul telefono
 // v9.65 (Ya): il pulsante che stringe/allarga la barra NON sta in testata: resta in cima alla barra laterale
 // v9.79 la ricerca in alto e' un campo vero con i risultati sotto (02c_lista.js, ebLista.cercaQui): non si sposta piu'
 //   il pulsante della barra laterale (che apriva la ricerca della watchlist laggiu')
 ce.innerHTML=`<button type="button" class="hdind" disabled title="${T("Indietro")}" aria-label="${T("Indietro")}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><label class="scerca hdq"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>
  <input id="hdq" type="search" placeholder="${T("Cerca in tutto il terminale")}" aria-label="${T("Cerca in tutto il terminale")}" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="false" aria-controls="hdris"><kbd>/</kbd></label>
  <div id="hdris" class="hdris" role="listbox" hidden></div>`;
 ce.querySelector(".hdind").onclick=()=>history.back();if(typeof segnaIndietro=="function")segnaIndietro();
 try{window.ebLista&&ebLista.cercaQui&&ebLista.cercaQui($("hdq"),$("hdris"));}catch(e){console.warn("[EdgeValor] ricerca in alto:",e);}
 const mossi=[[side.querySelector(".blogo"),sx]].filter(x=>x[0])
  .map(([el,dove])=>{const casa=document.createComment("testata");el.before(casa);return {el,dove,casa};});
 function sposta(){const su=pc.matches;h.classList.toggle("tst",su);
  mossi.forEach(m=>{if(su){if(!m.dove.contains(m.el))m.dove.append(m.el);}else if(m.dove.contains(m.el))m.casa.after(m.el);});
  copia();if(su)setTimeout(ancora,0);}
 // --- pulsanti: usano quelli di sempre
 const fab=()=>document.querySelector(".nvfab");
 bar.querySelectorAll("[data-k]").forEach(b=>b.onclick=()=>{const o=b.dataset.k=="nov"?fab():$(b.dataset.k);if(o)o.click();});
 bar.querySelectorAll(".hdlang button").forEach(b=>{b.classList.toggle("on",b.dataset.l==(typeof EB_LANG!="undefined"?EB_LANG:"it"));
  b.onclick=()=>{const o=box.querySelector(`.pflingua [data-lang="${b.dataset.l}"]`);if(o)o.click();};});
 av.onclick=()=>{if(window.ebAccount&&ebAccount.mostra)ebAccount.mostra(box.hidden);else pf.click();copia();};
 // --- stato copiato dagli originali: iniziali, piano, pallino rosso (dati in ritardo o anomalie), numero delle novita'
 function copia(){const st=window.ebAccount&&ebAccount.stato&&ebAccount.stato(),em=st&&st.utente&&st.utente.email;
  ini.textContent=em?(em.split("@")[0].replace(/[^a-z0-9]/gi,"").slice(0,2).toUpperCase()||"?"):"";
  av.classList.toggle("conav",!!em);nome.hidden=!!em;
  const pe=$("pfeti");eti.hidden=!pe||pe.hidden||!pe.textContent.trim();
  if(!eti.hidden){eti.textContent=pe.textContent;eti.className="hdeti "+[...pe.classList].filter(c=>c!="pfeti").join(" ");}
  av.classList.toggle("hdrit",pf.classList.contains("pfrit")||pf.classList.contains("pfanom"));
  av.setAttribute("aria-expanded",box.hidden?"false":"true");
  const n=fab()&&fab().querySelector(".nvnum");num.hidden=!n||n.hidden;if(n)num.textContent=n.textContent;}
 new MutationObserver(copia).observe(pf,{attributes:true,subtree:true,childList:true,characterData:true});
 new MutationObserver(copia).observe(box,{attributes:true,attributeFilter:["hidden"]});
 let n=0;const t=setInterval(()=>{copia();const f=fab();if(f&&!f._hd){f._hd=1;new MutationObserver(copia).observe(f,{subtree:true,childList:true,attributes:true,characterData:true});}
  if(++n>40)clearInterval(t);},1500);
 // la stellina resta nel codice ma, invisibile, si mette sotto la voce "Novita'": il pannello si apre da li'
 const nb=bar.querySelector('[data-k="nov"]');
 function ancora(){if(!pc.matches)return;const r=nb.getBoundingClientRect();h.style.setProperty("--hdx",Math.round(r.left+r.width/2-24)+"px");h.style.setProperty("--hdy",Math.round(r.top-4)+"px");}
 addEventListener("resize",ancora);setTimeout(ancora,0);setTimeout(ancora,1200);
 // v9.290 (Ya, 07/12/2026: "c'e' modo di trovare un allineamento?") la RICERCA parte esattamente dove parte il contenuto
 //   (bordo sinistro delle card): la larghezza della zona del logo si ricalcola con la barra laterale aperta, stretta o
 //   allargata a mano, e a ogni cambio di finestra. Mai piu' stretta del logo.
 const wrap=document.querySelector(".wrap");let rq=0;
 function allinea(){rq=0;if(!pc.matches||!wrap){sx.style.width="";return;}
  const cs=getComputedStyle(wrap),x=wrap.getBoundingClientRect().left+parseFloat(cs.paddingLeft||0);
  const gap=parseFloat(getComputedStyle(bar).columnGap||getComputedStyle(bar).gap)||20,logo=sx.scrollWidth&&sx.firstElementChild?sx.firstElementChild.offsetWidth:0;
  const w=Math.round(x-sx.getBoundingClientRect().left-gap);if(w>0)sx.style.width=Math.max(w,logo)+"px";}
 const chiedi=()=>{if(!rq)rq=requestAnimationFrame(allinea);};
 addEventListener("resize",chiedi);side.addEventListener("transitionend",chiedi);new MutationObserver(chiedi).observe(h,{attributes:true,attributeFilter:["class","style"]});
 if(window.ResizeObserver)new ResizeObserver(chiedi).observe(wrap||document.body);
 sposta();(pc.addEventListener?pc.addEventListener("change",sposta):pc.addListener(sposta));chiedi();setTimeout(chiedi,600);
 if(window.ebSidebar&&ebSidebar.fascia)ebSidebar.fascia();
})();}catch(e){console.warn("[EdgeValor] testata",e);}
