/* ---------- LA MIA LISTA (watchlist) v7.71 ----------
   L'utente salva con la STELLINA le aziende (scheda Azionario) e i paesi emergenti (Dashboard) che vuole seguire.
   "La mia lista" nella barra laterale si APRE SOTTO LA VOCE STESSA (v7.74: prima era un pannello separato a destra):
   campo di ricerca, risultati e voci salvate restano dentro la barra. Un tocco su una voce porta al suo dettaglio.
   I numeri sono quelli che il terminale calcola gia' (nessun dato nuovo da scaricare).

   v7.72 RICERCA UNIVERSALE in cima al pannello: si scrive un nome e si aggiunge alla lista direttamente da li'.
   Cerca in tutto il terminale: aziende, paesi emergenti, coppie forex e mercati (crypto, indici, materie prime...).

   DOVE SI SALVA: nel browser (localStorage "ebLista" = {az:[ticker], pa:[iso], fx:[coppia], me:[mercato]}). Funziona senza account;
   quando arrivera' il login la lista si spostera' sul profilo, cosi' segue l'utente su telefono e PC.

   COME SI USA DAGLI ALTRI FILE:
     ebLista.stella("az","AAPL")   -> HTML del pulsante stellina (22_azioni.js, 31_paesi.js lo mettono nelle righe)
     ebLista.ha("az","AAPL")       -> true/false
   Il clic sulle stelline e' gestito qui una volta sola per tutta la pagina (non serve collegarlo riga per riga).
   Questo file si carica presto (02c) perche' le tabelle disegnate dopo chiamano ebLista.stella(). */
try{(function(){
 const K="ebLista",MAX=60;                                      // tetto di sicurezza: 60 voci per tipo
 const TIPI=["az","pa","fx","me"];                             // aziende, paesi emergenti, forex, mercati
 let L={az:[],pa:[],fx:[],me:[]};
 try{const v=JSON.parse(localStorage.getItem(K)||"{}");TIPI.forEach(t=>{if(Array.isArray(v[t]))L[t]=v[t];});}catch(e){}
 const salva=()=>{try{localStorage.setItem(K,JSON.stringify(L));}catch(e){}};
 const ha=(tp,id)=>(L[tp]||[]).includes(id);
 const SVG='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/></svg>';
 const stella=(tp,id)=>{const on=ha(tp,id);
  return `<button type="button" class="stl${on?" on":""}" data-stl="${tp}:${esc(id)}" aria-pressed="${on}" title="${on?"Togli dalla mia lista":"Aggiungi alla mia lista"}" aria-label="${on?"Togli dalla mia lista":"Aggiungi alla mia lista"}">${SVG}</button>`;};
 function conta(){const n=TIPI.reduce((s,t)=>s+L[t].length,0),b=$("lnum");if(b){b.hidden=!n;b.textContent=n;}}
 // v9.305 (Ya, 09/12/2026: "se clicca di aggiungere un'azione terza ... pop-up: devi passare al Premium") il Basic
 //   segue fino a 2 azioni (sono quelle con l'alert "conti usciti"); la terza apre la finestra Premium. Chi ne aveva gia'
 //   di piu' le tiene: il limite vale solo per le aggiunte. Paesi, forex e mercati restano senza limite.
 const BASIC_AZ=2;
 const basic=()=>typeof EB_PREMIUM!="undefined"&&!EB_PREMIUM;
 function cambia(tp,id){const a=L[tp],i=a.indexOf(id);
  if(i<0&&tp=="az"&&basic()&&a.length>=BASIC_AZ)return "premium";
  if(i>=0)a.splice(i,1);else{if(a.length>=MAX)return false;a.push(id);}
  salva();conta();
  try{document.dispatchEvent(new Event("eblista"));}catch(e){}          // 36_account.js salva la lista sul profilo
  // tutte le stelline della stessa voce (tabella, scheda, pannello) cambiano insieme
  document.querySelectorAll(".stl").forEach(b=>{if(b.dataset.stl!=tp+":"+id)return;const on=i<0;
   b.classList.toggle("on",on);b.setAttribute("aria-pressed",on);b.title=on?"Togli dalla mia lista":"Aggiungi alla mia lista";b.setAttribute("aria-label",b.title);});
  try{window.ebStat&&ebStat.ev("lista",{azione:i<0?"aggiungi":"togli",tipo:tp});}catch(e){}
  if(!pan.hidden){disegna();if(cerca.value.trim())risultati();}
  return true;}
 // un solo ascolto per tutta la pagina, in "cattura": il clic sulla stellina non apre la riga che la contiene
 document.addEventListener("click",ev=>{const b=ev.target.closest&&ev.target.closest(".stl");if(!b)return;
  ev.preventDefault();ev.stopPropagation();const [tp,...r]=b.dataset.stl.split(":");
  const esito=cambia(tp,r.join(":"));
  if(esito=="premium")limitePremium();else if(!esito)avviso("La lista è piena: togli una voce per aggiungerne un'altra.");},true);
 // finestra Premium (stesso riquadro del grafico a candele Basic: 12_grafico.js)
 function limitePremium(){if(document.querySelector(".tvlock"))return;
  const box=document.createElement("div");box.className="cmodal tvlock";
  box.innerHTML=`<div class="cmodal-box tvlock-b" role="dialog" aria-modal="true" aria-label="Premium"><button type="button" class="fbx tvlock-x" aria-label="Chiudi">&#x2715;</button>
   ${ebBlocco(T("Hai già 2 azioni nella watchlist"),T("Con Premium la watchlist è senza limiti, con alert sugli acquisti degli insider e sui conti appena escono."))}</div>`;
  document.body.appendChild(box);requestAnimationFrame(()=>box.classList.add("on"));
  const via=()=>{box.classList.remove("on");setTimeout(()=>box.remove(),220);document.removeEventListener("keydown",tasto);};
  const tasto=e=>{if(e.key=="Escape")via();};document.addEventListener("keydown",tasto);
  box.addEventListener("click",e=>{if(e.target==box||e.target.closest(".tvlock-x")||e.target.closest("[data-premium]"))via();});
  try{window.ebStat&&ebStat.ev("lista",{azione:"limite_basic",tipo:"az"});}catch(e){}}
 // v9.305 posizione nella lista: per il Basic l'alert dei conti vale per le prime 2 azioni
 const conAlert=(tp,id)=>{const i=(L[tp]||[]).indexOf(id);return i>=0&&(!basic()||tp!="az"||i<BASIC_AZ);};
 document.addEventListener("keydown",ev=>{if((ev.key=="Enter"||ev.key==" ")&&ev.target.classList&&ev.target.classList.contains("stl"))ev.stopPropagation();},true);

 /* ----- riquadro dentro la barra laterale, sotto la voce "La mia lista" (#lbox in index.html) ----- */
 const pan=$("lbox"),btn=$("lapri");
 // v9.105d (Ya, 30/11/2026: due ricerche una sopra l'altra nella barra laterale del telefono) la ricerca della watchlist e'
 //   nascosta: resta solo quella in alto ("Cerca titoli, paesi, valute"), che ha gia' la stellina per aggiungere.
 //   Il campo resta nel codice (hidden) perche' le funzioni qui sotto lo usano.
 pan.innerHTML=`<label class="lcerca" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input id="lq" type="search" placeholder="Cerca e aggiungi…" aria-label="Cerca azienda, paese, valuta o crypto e aggiungila alla lista" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
  <div class="lscorri"><div id="lris" class="lris" hidden></div><div id="lcorpo" class="lcorpo"></div></div>`;
 const corpo=pan.querySelector("#lcorpo"),cerca=pan.querySelector("#lq"),ris=pan.querySelector("#lris");
 let titoli=null,attesa=null;                                   // elenco delle aziende (azioni/indice.json), letto una volta
 function caricaTitoli(){if(titoli||attesa)return attesa||Promise.resolve();
  return attesa=fetch("../azioni/indice.json",{cache:"no-cache"}).then(r=>r.ok?r.json():Promise.reject(r.status)).then(premJ)
   .then(d=>{titoli=d.titoli||[];}).catch(e=>{console.warn("[EdgeValor] lista: elenco aziende non letto",e);titoli=[];}).finally(()=>{attesa=null;});}
 const pct=v=>v==null?"n/d":(v>0?"+":"")+fx(v,1)+"%",cl=v=>v>0?"up":v<0?"down":"flat";
 function avviso(t){const a=document.createElement("div");a.className="lavv";a.textContent=t;document.body.appendChild(a);setTimeout(()=>a.remove(),3200);}
 function rigaAz(tk){const t=(titoli||[]).find(x=>x.t==tk);
  if(!t)return `<div class="lrig" data-az="${esc(tk)}"><div class="ln"><b>${esc(tk)}</b><span>${titoli?"Non più in elenco":'<i class="sk" style="display:inline-block;width:110px;height:11px;border-radius:6px" aria-label="Caricamento"></i>'}</span></div>${stella("az",tk)}</div>`;
  const f=typeof forzaLiv=="function"?forzaLiv(t.pt):null,fc=f?({f:"up",d:"down",n:"flat"})[f[0]]:"flat";
  // v7.93 Basic: la Forza e' Premium, al suo posto la variazione di oggi
  const lv=t.pt==null&&!EB_PREMIUM?`<small>Oggi</small><b class="${cl(t.v1g)}">${pct(t.v1g)}</b>`:`<small>Forza</small><b class="${fc}">${t.pt==null?"n/d":t.pt}</b>`;
  return `<div class="lrig clic" data-az="${esc(tk)}" tabindex="0" role="button"><div class="ln"><b>${esc(t.n)}</b><span>${esc(tk)}</span></div>
   <div class="lv">${lv}</div>${stella("az",tk)}</div>`;}
 function rigaPa(iso){const r=((D.paesi||{}).paesi||[]).find(x=>x.iso==iso);
  if(!r)return `<div class="lrig" data-pa="${esc(iso)}"><div class="ln"><b>${esc(iso)}</b><span>Non più in elenco</span></div>${stella("pa",iso)}</div>`;
  const b=r.b||{};
  return `<div class="lrig clic" data-pa="${esc(iso)}" tabindex="0" role="button"><div class="ln"><b>${esc(r.nome)}</b><span>${esc(r.area||"")}</span></div>
   <div class="lv"><small>12 mesi</small><b class="${cl(b.a1)}">${pct(b.a1)}</b></div>${stella("pa",iso)}</div>`;}
 const cop=p=>p.slice(0,3)+"/"+p.slice(3);
 const pt=v=>v==null?"n/d":(v>0?"+":"")+fx(v,0);
 function rigaFx(c){const p=(D.pairs||[]).find(x=>x.pair==c);
  if(!p)return `<div class="lrig" data-fx="${esc(c)}"><div class="ln"><b>${esc(cop(c))}</b><span>Non più in elenco</span></div>${stella("fx",c)}</div>`;
  return `<div class="lrig clic" data-fx="${esc(c)}" tabindex="0" role="button"><div class="ln"><b>${esc(cop(c))}</b><span>${metallo(c)?metallo(c):"Forex"}</span></div>
   <div class="lv"><small>Punti</small><b class="${cl(p.score)}">${pt(p.score)}</b></div>${stella("fx",c)}</div>`;}
 function rigaMe(k){const a=(D.assets||{})[k];
  if(!a)return `<div class="lrig" data-me="${esc(k)}"><div class="ln"><b>${esc(k)}</b><span>Non più in elenco</span></div>${stella("me",k)}</div>`;
  return `<div class="lrig clic" data-me="${esc(k)}" tabindex="0" role="button"><div class="ln"><b>${esc(a.it||a.name||k)}</b><span>${esc(a.group||"")}</span></div>
   <div class="lv"><small>Punti</small><b class="${cl(a.score)}">${pt(a.score)}</b></div>${stella("me",k)}</div>`;}

 /* ----- ricerca universale: [tipo, id, nome, dettaglio, testo in cui cercare] ----- */
 const ETI={az:"Azienda",pa:"Paese",fx:"Forex",me:"Mercato",cr:"Cripto"};
 const metallo=c=>/^XAU/.test(c)?"Oro spot":/^XAG/.test(c)?"Argento spot":null;   // v9.135
 function universo(){const u=[];
  ((D.paesi||{}).paesi||[]).forEach(r=>u.push(["pa",r.iso,r.nome,(r.gr?r.gr+" · ":"")+(r.area||"Paese"),(r.nome+" "+r.iso+" "+(r.etf||"")).toLowerCase()]));
  // v9.135 (Ya, 01/12/2026: "categoria forex???") XAU/USD e XAG/USD sono metalli, non valute
  (D.pairs||[]).forEach(p=>{const m=metallo(p.pair);u.push(["fx",p.pair,cop(p.pair),m||"Forex",(p.pair+" "+cop(p.pair)+" "+(m?m+(p.pair[2]=="U"?" oro gold":" argento silver"):"forex")).toLowerCase(),m?"Metalli":null]);});
  // v9.280 (Ya: ricerca globale) SIGLE COMUNI dei mercati: "xau" trova l'oro, "spx" l'S&P 500, "ndx" il Nasdaq...
  const SIG={GOLD:"xau xauusd",SILVER:"xag xagusd",BTC:"xbt btcusd",ETH:"ethereum ethusd",WTI:"crude cl greggio",BRENT:"crude greggio",
   SP500:"spx spy es sp500 s&p500",NASDAQ:"ndx qqq nq",DOW:"dji dia ym",RUSSELL:"rut iwm",VIX:"volatilità",EUR:"eurusd",GBP:"gbpusd pound",
   JPY:"usdjpy",DXY:"dollar index dx",NATGAS:"ng metano",COPPER:"hg",NIKKEI:"nky"};
  Object.entries(D.assets||{}).forEach(([k,a])=>u.push(["me",k,a.it||a.name||k,a.group||"Mercato",(k+" "+(a.it||"")+" "+(a.name||"")+" "+(a.group||"")+" "+(SIG[k]||"")).toLowerCase()]));
  // v9.552 sotto il nome: sigla, borsa e valuta. Due quotazioni della stessa azienda (RACE.MI e RACE) non sono piu' uguali.
  const BRS={MI:"Milano",DE:"Xetra",PA:"Parigi",AS:"Amsterdam",MC:"Madrid",BR:"Bruxelles",HE:"Helsinki",T:"Tokyo",HK:"Hong Kong",SS:"Shanghai",SZ:"Shenzhen",NS:"India",L:"Londra",TO:"Toronto",AX:"Sydney"};
  const dove=t=>{const m=/\.([A-Z]+)$/.exec(t.t);return t.t+" · "+(m?(BRS[m[1]]||"Borsa estera"):"USA")+(t.val?" · "+t.val:"");};
  (titoli||[]).forEach(t=>u.push(["az",t.t,t.n,dove(t),(t.n+" "+t.t).toLowerCase()]));
  // v9.202 (Ya: "ho cercato Near Protocol e non esce") MONETE CRIPTO della scheda Crypto: si aprono nel grafico a candele.
  //   Bitcoin ed Ether ci sono gia' come mercati del COT (D.assets): niente doppioni.
  ((D.crypto||{}).monete||[]).filter(m=>!(D.assets||{})[m.s]).forEach(m=>u.push(["cr",m.s,m.n,(m.cat||"Cripto")+" · "+m.s,(m.n+" "+m.s+" crypto cripto "+(m.cat||"")).toLowerCase()]));
  return u;}
 let U=null;
 function risultati(){const q=cerca.value.trim().toLowerCase();
  if(q.length<2){ris.hidden=true;ris.innerHTML="";corpo.hidden=false;return;}
  if(!U||(!U.az&&titoli)){U=universo();U.az=!!titoli;}
  const par=q.split(/\s+/);
  // prima chi INIZIA con il testo cercato, poi chi lo contiene; al massimo 12 risultati
  const tro=U.filter(x=>x[0]!="cr"&&par.every(w=>x[4].includes(w))).sort((a,b)=>(a[2].toLowerCase().startsWith(q)?0:1)-(b[2].toLowerCase().startsWith(q)?0:1)||a[2].length-b[2].length).slice(0,12);
  corpo.hidden=true;ris.hidden=false;
  ris.innerHTML=tro.length?tro.map(x=>`<div class="lres${ha(x[0],x[1])?" on":""}" data-add="${x[0]}:${esc(x[1])}" tabindex="0" role="button"><em class="le le-${x[5]?"me":x[0]}">${x[5]||ETI[x[0]]}</em><div class="ln"><b>${esc(x[2])}</b><span>${esc(x[3])}</span></div>${stella(x[0],x[1])}</div>`).join("")
    
   :`<div class="lvuota"><b>Nessun risultato</b><span>${titoli?"Prova con il nome o con la sigla.":"Sto caricando l'elenco delle aziende…"}</span></div>`;}
 cerca.addEventListener("input",risultati);
 cerca.addEventListener("focus",()=>{if(!titoli)caricaTitoli().then(()=>{U=null;if(cerca.value.trim())risultati();});});
 ris.addEventListener("click",ev=>{const r=ev.target.closest(".lres");if(!r||ev.target.closest(".stl"))return;
  const [tp,...id]=r.dataset.add.split(":");if(!cambia(tp,id.join(":")))avviso("La lista è piena: togli una voce per aggiungerne un'altra.");});
 ris.addEventListener("keydown",ev=>{if(ev.key=="Enter"&&ev.target.classList.contains("lres"))ev.target.click();});

 function disegna(){
  if(!TIPI.some(t=>L[t].length)){corpo.innerHTML=`<div class="lvuota">${SVG}<b>La lista è vuota</b><span>Tocca la stellina accanto a un titolo, nella ricerca in alto o nelle tabelle.</span></div>`;return;}
  corpo.innerHTML=(L.az.length?`<h3 class="lt">Aziende <small>${L.az.length}</small></h3><div class="lgr">${L.az.map(rigaAz).join("")}</div>`:"")
   +(L.pa.length?`<h3 class="lt">Paesi <small>${L.pa.length}</small></h3><div class="lgr">${L.pa.map(rigaPa).join("")}</div>`:"")
   +(L.fx.length?`<h3 class="lt">Forex <small>${L.fx.length}</small></h3><div class="lgr">${L.fx.map(rigaFx).join("")}</div>`:"")
   +(L.me.length?`<h3 class="lt">Mercati <small>${L.me.length}</small></h3><div class="lgr">${L.me.map(rigaMe).join("")}</div>`:"");}               // v8.05: tolta la nota "Salvata in questo browser" (la lista si salva anche sull'account)
 function vaiPaese(iso){try{go("paesi");}catch(e){}   // v9.289 Paesi nella sua scheda
  setTimeout(()=>{let r=document.querySelector(`.per[data-iso="${iso}"]`);
   if(!r){const t=document.querySelector('#pefiltri button[data-f="Tutti"]');if(t)t.click();const p=$("pepiu");if(p&&/Mostra tutti/.test(p.textContent))p.click();r=document.querySelector(`.per[data-iso="${iso}"]`);}
   const dove=r||$("peblocco");if(!dove)return;dove.scrollIntoView({behavior:"smooth",block:"center"});
   if(r){r.classList.add("levid");setTimeout(()=>r.classList.remove("levid"),2200);}},120);}
 // forex e mercati: si va alla scheda e si apre il grafico della riga, se in quel momento e' visibile in tabella
 // v9.105 scheda Forex nascosta: una coppia cercata apre subito il suo grafico (prima apriva la riga nella tabella Forex)
 //   Aperto dopo un attimo: lo stesso clic, arrivando al documento, chiuderebbe subito il grafico ("clic fuori").
 function vaiFx(id){if(typeof apriGrafico=="function")setTimeout(()=>apriGrafico("p:"+id),60);else vaiRiga("pairs","p:"+id);}
 // v9.280 (Ya, 07/12/2026: "se cerco Bitcoin mi deve portare al grafico Bitcoin") mercati del terminale (crypto, indici,
 //   materie prime, valute, tassi): si apre SUBITO il grafico, dalla pagina in cui si e' (prima si passava dal Report COT)
 function vaiMe(id){if(typeof apriGrafico=="function")setTimeout(()=>apriGrafico("a:"+id),60);else vaiRiga("assets","a:"+id);}
 function vaiRiga(scheda,tv){try{go(scheda);}catch(e){}
  setTimeout(()=>{const r=[...document.querySelectorAll(`[data-tv="${tv}"]`)].find(x=>x.offsetParent);if(r){r.scrollIntoView({block:"center"});r.click();}},150);}
 corpo.addEventListener("click",ev=>{const r=ev.target.closest(".lrig.clic");if(!r)return;chiudi();
  if(r.dataset.az){if(window.ebApriTitolo)ebApriTitolo(r.dataset.az);}
  else if(r.dataset.pa)vaiPaese(r.dataset.pa);
  else if(r.dataset.fx)vaiFx(r.dataset.fx);
  else vaiMe(r.dataset.me);});
 corpo.addEventListener("keydown",ev=>{if(ev.key=="Enter"&&ev.target.classList.contains("lrig"))ev.target.click();});
 /* APRE / CHIUDE il riquadro sotto la voce. La scelta resta nel browser (localStorage "ebListaAperta").
    Su PC con la barra ridotta a icone: prima la riallarga, poi apre. */
 const mob=()=>matchMedia("(max-width:900px)").matches;
 function mostra(si,daUtente){pan.hidden=!si;btn.setAttribute("aria-expanded",si?"true":"false");
  if(daUtente){try{localStorage.setItem("ebListaAperta",si?"1":"0");}catch(e){}}
  if(!si)return;
  cerca.value="";risultati();disegna();
  if(L.az.length&&!titoli)caricaTitoli().then(()=>{if(!pan.hidden)disegna();});
  if(daUtente&&!mob())setTimeout(()=>cerca.focus(),60);                 // su telefono niente tastiera che salta fuori da sola
  try{daUtente&&window.ebStat&&ebStat.ev("lista",{azione:"apri"});}catch(e){}}
 function apri(){const h=document.documentElement;
  if(!mob()&&h.classList.contains("ridotta")){h.classList.remove("ridotta");try{localStorage.setItem("ebSide","aperta");}catch(e){}}
  mostra(true,true);}
 // dopo il tocco su una voce: su telefono si chiude il menu (la pagina sotto deve vedersi), su PC la lista resta aperta
 function chiudi(){if(!mob())return;document.documentElement.classList.remove("sideon");const o=$("sombra");if(o)o.hidden=true;}
 if(btn)btn.onclick=()=>pan.hidden||document.documentElement.classList.contains("ridotta")&&!mob()?apri():mostra(false,true);
 let aperta=false;try{aperta=localStorage.getItem("ebListaAperta")=="1";}catch(e){}
 mostra(aperta,false);
 conta();
 /* v7.76 per l'ACCOUNT (36_account.js): esporta() = copia della lista; importa(o) = la sostituisce con quella del profilo
    e ridisegna stelline, contatore e riquadro (senza rilanciare l'evento "eblista": arriva gia' dal profilo). */
 const esporta=()=>({az:[...L.az],pa:[...L.pa],fx:[...L.fx],me:[...L.me]});
 function importa(o){TIPI.forEach(t=>{if(Array.isArray(o&&o[t]))L[t]=o[t].slice(0,MAX);});salva();conta();
  document.querySelectorAll(".stl").forEach(b=>{const [tp,...r]=b.dataset.stl.split(":"),on=ha(tp,r.join(":"));
   b.classList.toggle("on",on);b.setAttribute("aria-pressed",on);b.title=on?"Togli dalla mia lista":"Aggiungi alla mia lista";b.setAttribute("aria-label",b.title);});
  if(!pan.hidden){disegna();if(L.az.length&&!titoli)caricaTitoli().then(()=>{if(!pan.hidden)disegna();});}}
 /* v9.79 RICERCA DELLA TESTATA (PC) - Ya, 28/11/2026: "clicco sopra e mi porta sotto". Prima il campo in alto era solo un
    pulsante che apriva la ricerca della watchlist nella barra laterale (e il clic su un risultato lo AGGIUNGEVA alla
    lista). Ora il campo in alto e' vero: i risultati si aprono SOTTO il campo, il clic porta alla scheda del titolo,
    del paese, della coppia o del mercato; la stellina a destra lo aggiunge alla watchlist. Stesso elenco della ricerca
    della watchlist (universo()). Frecce su/giu' per scegliere, Invio per aprire, Esc per chiudere.
    USO: ebLista.cercaQui(input, riquadroRisultati)  (03d_testata.js) */
 function vai(tp,id){if(tp=="az"){if(window.ebApriTitolo)ebApriTitolo(id);}else if(tp=="pa")vaiPaese(id);
  else if(tp=="fx")vaiFx(id);
  else if(tp=="cr"){if(typeof apriGrafico=="function")setTimeout(()=>apriGrafico("c:"+id),60);}   // v9.202 cripto: grafico a candele
  else vaiMe(id);
  try{window.ebStat&&ebStat.ev("cerca",{tipo:tp});}catch(e){}}
 function cercaQui(inp,box){let sel=-1;
  const chiudiR=()=>{box.hidden=true;box.innerHTML="";sel=-1;inp.setAttribute("aria-expanded","false");};
  const evid=()=>box.querySelectorAll(".hdr-r").forEach((r,i)=>{r.classList.toggle("sel",i==sel);if(i==sel)r.scrollIntoView({block:"nearest"});});
  function mostraR(){const q=inp.value.trim().toLowerCase();if(q.length<2)return chiudiR();
   // v9.97 l'elenco delle aziende si carica anche scrivendo, non solo al "focus": se il campo riceve il focus senza
   // l'evento (pagina non attiva, focus da script, controllo visivo automatico) la ricerca trovava solo i paesi
   if(!titoli)caricaTitoli().then(()=>{U=null;if(inp.value.trim().length>=2)mostraR();});
   if(!U||(!U.az&&titoli)){U=universo();U.az=!!titoli;}
   const par=q.split(/\s+/);
   const tro=U.filter(x=>par.every(w=>x[4].includes(w))).sort((a,b)=>(a[2].toLowerCase().startsWith(q)?0:1)-(b[2].toLowerCase().startsWith(q)?0:1)||a[2].length-b[2].length).slice(0,10);
   box.innerHTML=tro.length?tro.map(x=>`<div class="hdr-r" data-vai="${x[0]}:${esc(x[1])}" role="option"><em class="le le-${x[5]?"me":x[0]}">${x[5]||ETI[x[0]]}</em><div class="ln"><b>${esc(x[2])}</b><span>${esc(x[3])}</span></div>${x[0]=="cr"?"":stella(x[0],x[1])}</div>`).join("")
    :`<div class="lvuota"><b>${T("Nessun risultato")}</b><span>${titoli?T("Prova con il nome o con la sigla."):T("Sto caricando l'elenco delle aziende…")}</span></div>`;
   box.hidden=false;sel=tro.length?0:-1;evid();inp.setAttribute("aria-expanded","true");}
  inp.addEventListener("input",mostraR);
  inp.addEventListener("focus",()=>{if(!titoli)caricaTitoli().then(()=>{U=null;if(inp.value.trim())mostraR();});else if(inp.value.trim())mostraR();});
  inp.addEventListener("keydown",ev=>{const n=box.querySelectorAll(".hdr-r").length;
   if(ev.key=="Escape"){chiudiR();inp.blur();return;}
   if(!n)return;if(ev.key=="ArrowDown"){ev.preventDefault();sel=(sel+1)%n;evid();}
   else if(ev.key=="ArrowUp"){ev.preventDefault();sel=(sel-1+n)%n;evid();}
   else if(ev.key=="Enter"&&sel>=0){ev.preventDefault();box.querySelectorAll(".hdr-r")[sel].click();}});
  box.addEventListener("mousedown",ev=>ev.preventDefault());              // il clic non toglie il fuoco al campo prima di arrivare
  box.addEventListener("click",ev=>{const r=ev.target.closest(".hdr-r");if(!r||ev.target.closest(".stl"))return;
   const [tp,...id]=r.dataset.vai.split(":");inp.value="";chiudiR();inp.blur();chiudi();vai(tp,id.join(":"));});   // v9.105d chiudi(): sul telefono si chiude la barra laterale
  document.addEventListener("click",ev=>{if(!box.hidden&&!ev.target.closest(".hdcerca,.sqwrap"))chiudiR();});}
 /* v9.280 RICERCA GLOBALE ANCHE NELL'AZIONARIO (Ya, 07/12/2026): cercaAltro(testo, quanti) = risultati del terminale che
    NON sono aziende (mercati, crypto, paesi, forex), con lo stesso ordine della ricerca in alto; vai(tipo, id) li apre.
    Usato da 22_azioni.js sotto i titoli trovati ("Altri mercati del terminale"). */
 function cercaAltro(q,max){q=String(q||"").trim().toLowerCase();if(q.length<2)return [];
  if(!U||(!U.az&&titoli)){U=universo();U.az=!!titoli;}
  const par=q.split(/\s+/);
  return U.filter(x=>x[0]!="az"&&par.every(w=>x[4].includes(w))).sort((a,b)=>(a[2].toLowerCase().startsWith(q)?0:1)-(b[2].toLowerCase().startsWith(q)?0:1)||a[2].length-b[2].length)
   .slice(0,max||4).map(x=>({tp:x[0],id:x[1],nome:x[2],det:x[3],eti:x[5]||ETI[x[0]],cl:x[5]?"me":x[0]}));}
 window.ebLista={ha,conAlert,stella,cambia,apri,esporta,importa,cercaQui,cercaAltro,vai};
})();}catch(e){console.error("[EdgeValor] la mia lista:",e);window.ebLista=window.ebLista||{ha:()=>false,stella:()=>"",cambia:()=>false,apri:()=>{}};}
