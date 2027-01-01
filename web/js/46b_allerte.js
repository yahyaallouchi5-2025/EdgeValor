/* ---------- 46b_allerte.js - v9.203 ALLERTE DI PREZZO E CAMPANELLA DELLE NOTIFICHE (solo Premium) ----------
   Ya, 04/12/2026: "vai con gli alert sulla watchlist ... da browser, iPhone con EdgeValor nella Home ... solo Premium".
   COSA FA
     1) Pulsante "Alert" (campanella) nella testata del grafico di ogni mercato con un prezzo vero: coppie forex,
        oro e argento spot, indici, Bitcoin, Ether e tutte le cripto. Apre la finestra "Nuovo alert":
        Prezzo sopra / Prezzo sotto / Variazione del giorno, livello, canali (campanella sempre, email, notifiche push).
     2) La campanella in alto apre il pannello "Notifiche": linguette Allerte (avvisi arrivati + allerte attive, con
        il cestino) e Novita' (il pannello di prima). Pallino con il numero delle notifiche non lette.
     3) Notifiche push su questo dispositivo: iscrizione con il service worker /terminale/sw.js e la chiave pubblica VAPID
        (public.push_chiave). Su iPhone funziona solo con EdgeValor aggiunto alla schermata Home (iOS 16.4+).
   DATI: public.allerte, public.notifiche, public.notifiche_pref (RLS: ognuno vede solo le sue), RPC push_registra.
   Il controllo dei prezzi lo fa il server ogni 5 minuti (funzione edge "allerte"): il browser non serve acceso.
   PRIMA SOLO IL FONDATORE (html.eb-admin): per aprirlo ai Premium PER_TUTTI = true.
   DEBUG (F12 -> Console): ebAllerte.stato() */
try{(function(){
 const PER_TUTTI=true;                                           // v9.206 aperto a tutti i Premium (ok di Ya, 04/12/2026)
 const ok=()=>PER_TUTTI?!!(window.ebAccount&&ebAccount.premium()):document.documentElement.classList.contains("eb-admin");
 const T_=x=>typeof T=="function"?T(x):x;
 const ST={notifiche:[],allerte:[],tab:"al",caricato:0,live:null,liveT:0};
 const num=(v,d)=>v.toLocaleString(typeof EB_LOC!="undefined"?EB_LOC:"it-IT",{minimumFractionDigits:d,maximumFractionDigits:d});
 const cifre=v=>{const a=Math.abs(v);return a>=10000?0:a>=1000?1:a>=100?2:a>=10?3:a>=1?4:6;};
 const quando=d=>{const t=new Date(d),o=new Date(),g=t.toDateString()==o.toDateString();
  return g?T_("oggi")+" "+t.toLocaleTimeString(EB_LOC,{hour:"2-digit",minute:"2-digit"}):t.toLocaleDateString(EB_LOC,{weekday:"short",day:"2-digit",month:"2-digit"})+" "+t.toLocaleTimeString(EB_LOC,{hour:"2-digit",minute:"2-digit"});};
 const APPICO='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="3" width="12" height="18" rx="3"/><path d="M10 18h4"/></svg>';   // v9.239
 const BELL='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>';

 // ---------- strumento del grafico aperto (spec "p:EURUSD", "a:GOLD", "c:NEAR") -> {chiave, simbolo, nome} o null
 //   Solo prezzi VERI del mercato: niente allerte sul prezzo di un ETF che segue un future (sarebbe un altro numero).
 function strumento(spec){if(!spec)return null;const t=spec[0],k=spec.slice(2);
  const nome=(()=>{try{return tvInfo(spec).nome||k;}catch(e){return k;}})();
  if(t=="p")return {chiave:k,simbolo:k+".FOREX",nome:k.slice(0,3)+"/"+k.slice(3)};
  // v9.214 (Ya, 05/12/2026: "devi farlo per tutti i grafici, non solo per Bitcoin") TUTTI i mercati con il nostro
  //   grafico a candele: l'alert vale sul prezzo che si vede nel grafico (stesso simbolo delle candele), cosi' il livello
  //   scelto con il "+" e' quello controllato dal server. Dove il grafico e' un ETF che segue il mercato (oro = GLD,
  //   petrolio = USO...) il nome lo dice. Prezzi non in tempo reale: controllo sull'ultimo prezzo disponibile.
  const x=window.ebCandele&&ebCandele.simbolo?ebCandele.simbolo(k):null;
  if(!x){   // valute del COT (EUR, JPY...): il grafico e' la coppia contro il dollaro -> alert su quella coppia
   const cc=typeof chiaveCandele=="function"?chiaveCandele(spec):null,c=cc&&cc.sym&&/^[A-Z]{6}\.FOREX$/.test(cc.sym)?cc.sym.slice(0,6):"";
   return c?{chiave:k,simbolo:c+".FOREX",nome:c.slice(0,3)+"/"+c.slice(3)}:null;}
  const etf=/^ETF\s+(\S+)/.exec(x[1]||"");
  return {chiave:k,simbolo:x[0],nome:etf?nome+" (ETF "+etf[1]+")":nome};}
 // prezzo di adesso dal giro live (live.json "graf"), letto al massimo una volta al minuto
 // v9.214 (Ya, 05/12/2026: alert al 3% mostrato con numeri sbagliati; "Prezzo attuale 48.135" con BTC a 44.400)
 //   il giro live si ferma a borse chiuse: il suo prezzo vale SOLO se ha meno di 20 minuti. Altrimenti si chiede il
 //   prezzo di adesso al server (funzione registra-ore ?prezzo=, EODHD). Se nemmeno quello arriva: nessun prezzo
 //   (la finestra lo dice), mai un prezzo vecchio spacciato per attuale.
 const FRESCO=20*60;const PXM={},PREV={};   // PREV = chiusura di ieri per simbolo (linee della variazione del giorno)
 // v9.666 il codice di accesso viaggia nell'intestazione Authorization e non nell'indirizzo: cosi' non resta nei registri
 //   del server (funzione registra-ore, che accetta ancora "?token=" per i terminali aperti con una versione precedente).
 async function prezzo(sym){if(!ST.live||Date.now()-ST.liveT>60000){try{ST.live=(await ebVivo()).graf||{};ST.liveT=Date.now();}catch(e){ST.live=ST.live||{};}}
  const x=ST.live[sym];if(x&&x.p>0&&x.t&&Date.now()/1000-x.t<=FRESCO){if(x.prev>0)PREV[sym]=x.prev;return {p:x.p,prev:x.prev||null};}
  const m=PXM[sym];if(m&&Date.now()-m.t<20000)return m.v;          // stesso prezzo per 20 secondi: niente richieste a raffica
  try{const tk=await ebAccount.token();
   if(tk){const r=await fetch("https://cwwmqujccwzmqougtedh.supabase.co/functions/v1/registra-ore?prezzo="+encodeURIComponent(sym),{headers:{Authorization:"Bearer "+tk}});
    if(r.ok){const j=await r.json();if(j&&j.p>0){const v={p:j.p,prev:j.prev||null,fermo:!(j.t>0&&Date.now()/1000-j.t<=FRESCO)};PXM[sym]={t:Date.now(),v};if(j.prev>0)PREV[sym]=j.prev;return v;}}}}catch(e){}
  return null;}

 // v9.663 (Ya, 27/12/2026: "su XAG/USD l'alert dice prezzo non disponibile, riprova tra poco") A MERCATO CHIUSO il
 //   fornitore non da' il prezzo di oro e argento spot (risposta 502 dal server; le coppie di valute, gli indici e le
 //   azioni danno l'ultimo prezzo). L'alert pero' si deve poter creare lo stesso: come ultima risorsa si usa l'ULTIMA
 //   CHIUSURA DEL GRAFICO APERTO, che e' il prezzo che l'utente ha davanti. Serve solo a decidere se il livello e'
 //   sopra o sotto; il controllo vero lo fa il server alla riapertura.
 // v9.664 il grafico si usa solo se e' DELLO STESSO SIMBOLO dell'alert (ebCandele.candele().sim): prima il controllo era
 //   la distanza del livello dal prezzo (50%), che avrebbe rifiutato un livello lontano ma legittimo.
 function ultimoGrafico(sim){try{const c=window.ebCandele&&ebCandele.candele?ebCandele.candele():null,B=c&&c.B,x=B&&B.length?B[B.length-1]:null;
  if(!x||!(x.c>0)||c.sim!==sim){console.info("[EdgeValor] alert: nessun prezzo dal fornitore e grafico non utilizzabile per",sim,"(grafico:",c&&c.sim,")");return null;}
  console.info("[EdgeValor] alert: prezzo dal fornitore assente, uso l'ultima chiusura del grafico",sim,x.c);return {p:x.c,prev:null,fermo:true};}catch(e){return null;}}

 // ---------- dati dell'utente (allerte attive e ultime notifiche)
 async function carica(){if(!ok())return;try{
  const [n,a]=await Promise.all([// v9.215 (Ya: "un limite, semplice e duraturo") nel pannello solo gli ultimi 8 avvisi degli ultimi 7 giorni
   // v9.288 (Ya, 07/12/2026: "aprendo le notifiche non devo trovarmi un iscritto") mai i "Nuovo iscritto" (solo email
   //   al fondatore) ne' gli avvisi di prova: esclusi gia' nella lettura, per tutti
   ebAccount.db("notifiche?select=id,tipo,titolo,testo,asset,letta,creata,chiave&and=(chiave.not.like.riepilogo-*,chiave.not.like.iscritto-*)&tipo=neq.prova&creata=gte."+new Date(Date.now()-7*864e5).toISOString()+"&order=creata.desc&limit=20"),
   ebAccount.db("allerte?select=id,chiave,simbolo,nome,tipo,livello,attiva,scattata,valore,creata&order=creata.desc&limit=60")]);
  // v9.215 (Ya: "non arriva nessuna notifica nemmeno sul grafico") un avviso NUOVO compare subito a schermo
  //   v9.218 alla prima lettura: gli alert scattati nelle ultime 24 ore e non ancora letti (mentre il terminale era chiuso)
  const nuove=ST.visti?(n||[]).filter(x=>!x.letta&&!ST.visti.has(x.id)):(n||[]).filter(x=>!x.letta&&x.tipo=="allerta"&&Date.now()-Date.parse(x.creata)<864e5);ST.visti=new Set((n||[]).map(x=>x.id));
  // v9.335 (Ya, 10/12/2026: "se attivo un alert lo attivo sul prezzo di uno strumento, come TradingView") nel pannello
  //   Notifiche del grafico SOLO gli alert di prezzo (tipo "allerta"). Opportunita' ETF, dati macro, Fed, fase
  //   dell'economia restano su telefono, browser e Telegram (push lato server, invariati) e nelle card a comparsa a destra.
  ST.tutte=n||[];ST.notifiche=ST.tutte.filter(x=>x.tipo=="allerta").slice(0,8);ST.allerte=a||[];
  console.info("[EdgeValor] notifiche: alert di prezzo",ST.notifiche.length,"altre (fuori dal grafico)",ST.tutte.length-ST.notifiche.length);ST.caricato=Date.now();badge();if(PAN&&!PAN.hidden)disegnaPan();
  // le card a comparsa a destra (con la X) restano per tutti gli avvisi nuovi, come prima (Ya, 10/12/2026: "lasciali cosi'")
  nuove.slice(0,3).reverse().forEach(x=>avvisoForte(x));
  try{dispatchEvent(new Event("eb-allerte"));}catch(_){}
  // alert in %: serve la chiusura di ieri del simbolo per disegnare le due linee
  const senza=[...new Set(ST.allerte.filter(x=>x.attiva&&x.tipo=="var"&&!PREV[x.simbolo]).map(x=>x.simbolo))];
  if(senza.length){await Promise.all(senza.map(sy=>prezzo(sy).catch(()=>null)));try{dispatchEvent(new Event("eb-allerte"));}catch(_){}}}catch(e){console.warn("[EdgeValor] allerte",e);}}
 // pallino rosso con il numero degli avvisi non letti (separato dal numero delle Novita', che resta com'era)
 function badge(){const v=document.querySelector('.hdbtn[data-k="nov"] .alnum');if(v)v.hidden=true;const nb=document.querySelector(".tvhd-al");if(!ok())return;
  // v9.218 stesso numero sull'icona dell'app (schermata Home / app installata); zero = si toglie
  try{const k=ST.notifiche.filter(x=>!x.letta).length;if(navigator.setAppBadge){k?navigator.setAppBadge(k).catch(()=>{}):navigator.clearAppBadge().catch(()=>{});}}catch(_){}
  if(!nb)return;let e=nb.querySelector(".alnum");if(!e){e=document.createElement("em");e.className="alnum";nb.appendChild(e);}
  const n=ST.notifiche.filter(x=>!x.letta).length;e.textContent=n>9?"9+":n;e.hidden=!n;}

 // v9.799 l'Agente apre questa finestra da qualunque scheda (web/agente/3z9s_avvisi.js): senza un grafico aperto e a mercato chiuso il prezzo
 //   di oro e argento spot non arrivava, e l'alert non si poteva salvare. Ultima risorsa: l'ultima chiusura del nostro archivio
 async function ultimaChiusura(sym){try{const r=await fetch(EB_RAW+"orari/pubblico/d1/"+sym+".json"),j=r.ok?await r.json():null,x=((j&&j.d)||[]).slice(-1)[0];return x&&x[4]>0?{p:x[4],prev:null,fermo:true}:null;}catch(e){return null;}}
 const prezzoDi=async sym=>(await prezzo(sym))||ultimoGrafico(sym)||await ultimaChiusura(sym);

 // ---------- finestra "Nuovo alert"
 let FIN=null;
 // v9.210 "liv" (facoltativo): livello scelto dal "+" del mirino sul grafico (sopra o sotto il prezzo di adesso)
 async function apri(S,liv,tipo0){if(!S)return;if(!ok()){avvisoPremium();return;}
  const px=await prezzoDi(S.simbolo),d=px?cifre(px.p):4;
  FIN&&FIN.remove();FIN=document.createElement("div");FIN.className="alw";FIN.setAttribute("role","dialog");FIN.setAttribute("aria-modal","true");
  // v9.215 (Ya, 05/12/2026: "dov'e' l'incrocio? semplifica") due soli tipi, senza righe descrittive:
  //   INCROCIO = il prezzo tocca il livello scelto, da sopra o da sotto (la direzione la decide il prezzo di adesso:
  //   nel database resta "sopra" o "sotto"); VARIAZIONE DEL GIORNO = oltre ±X% dalla chiusura di ieri.
  // v9.218 (Ya, 05/12/2026: "la variazione in percentuale non e' precisa, ogni mercato ha la sua volatilita': elimina
  //   quella sezione. Punto.") resta SOLO l'incrocio: niente scelta del tipo. Gli alert in % gia' creati restano validi.
  const tipi=[];
  FIN.innerHTML=`<div class="alw-c"><div class="alw-h"><div><h3>${T_("Nuovo alert")} · ${esc(S.nome)}</h3><p>${px?T_(px.fermo?"Ultimo prezzo":"Prezzo attuale")+" "+num(px.p,d):T_("Prezzo non disponibile in questo momento")}</p></div>
   <button type="button" class="alw-x" aria-label="${T_("Chiudi")}">×</button></div>
   <span class="alw-l">${T_("Avvisami quando il prezzo incrocia")}</span>
   <div class="alw-liv"><input type="text" inputmode="decimal" autocomplete="off" aria-label="${T_("Livello")}"><small></small></div>
   <div class="alw-pr" hidden></div>
   <span class="alw-l">${T_("Dove ricevere l'avviso")}</span>
   <div class="alw-can"><div><b>${T_("Campanella del terminale")}</b><span>${T_("sempre attiva")}</span></div><i class="alw-sw on fisso"></i></div>
   <div class="alw-can"><div><b>Email</b><span>${T_("all'indirizzo del tuo account")}</span></div><button type="button" class="alw-sw" data-c="email" aria-label="Email"></button></div>
   <div class="alw-can"><div><b>${T_("Notifica sul dispositivo")}</b><span class="alw-pst">${statoPush()}</span></div><button type="button" class="alw-sw" data-c="push" aria-label="Push"></button></div>
   <button type="button" class="alw-ok">${T_("Crea alert")}</button><p class="alw-n">${T_("Controllo continuo. Ogni alert scatta una volta sola.")}</p></div>`;
  document.body.appendChild(FIN);
  const inp=FIN.querySelector(".alw-liv input"),sm=FIN.querySelector(".alw-liv small");let tipo="liv";
  const pref=await ebAccount.db("notifiche_pref?select=email,push").then(r=>(r||[])[0]||{email:true,push:true}).catch(()=>({email:true,push:true}));
  FIN.querySelector('[data-c="email"]').classList.toggle("on",pref.email!==false);
  FIN.querySelector('[data-c="push"]').classList.toggle("on",pref.push!==false&&pushAttivo());
  const val=()=>{const v=ebNumero(inp.value,tipo=="var"?0:px&&px.p);return v>0?v:null;};   // v9.579 vale anche in inglese (1.1286 era letto 11286)
  const imposta=()=>{if(tipo=="var"){inp.value=num(3,1);}else if(liv>0){inp.value=num(liv,d);}else if(px){inp.value=num(px.p*1.01,d);}aggiorna();};
  // v9.579 QUANTE VOLTE IL PREZZO CI ARRIVA (studio del 22/12/2026, probabilita' di tocco): 2*(1-N(distanza/(vol*radice 20)))
  //   con la volatilita' degli ultimi 60 giorni del mercato aperto. Verificata su cambi e materie prime in due periodi. Senza
  //   candele giornaliere la riga non compare.
  const pr=FIN.querySelector(".alw-pr");let vol=null;const FQ=FIN;
  function tocco(v){const q=vol&&px&&v&&tipo!="var"?Math.abs(Math.log(v/px.p))/(vol*Math.sqrt(20)):null;if(q==null||q<.02){pr.hidden=true;return;}
   const t=1/(1+.2316419*q),p=2*Math.exp(-q*q/2)/2.5066283*t*(.31938153+t*(-.356563782+t*(1.781477937+t*(-1.821255978+t*1.330274429)))),n=Math.min(10,Math.round(p*10));
   const era=pr.querySelector("details[open]");pr.hidden=false;if(pr.dataset.n!=String(n)||!pr.firstChild){pr.dataset.n=n;
    pr.innerHTML=`<div><span>${T_("Raggiunto entro 20 sedute")} <details class="info"${era?" open":""}><summary title="${T_("Come si legge")}" aria-label="${T_("Informazioni")}">i</summary><div>${T_("Quante volte, con il movimento degli ultimi 60 giorni, il prezzo tocca questo livello in 20 giorni di borsa. Un numero basso indica un livello lontano per questo mercato.")}</div></details></span><b>${n?T_("# su #").replace("#",n).replace("#",10):T_("meno di 1 su 10")}</b></div><i>${"<u></u>".repeat(n)}${"<s></s>".repeat(10-n)}</i>`;}}
  fetch(EB_RAW+"orari/pubblico/d1/"+S.simbolo+".json").then(r=>r.ok?r.json():null).then(j=>{const c=((j&&j.d)||[]).slice(-61).map(x=>x[4]).filter(x=>x>0);
   if(c.length<40||FIN!==FQ)return;const r=c.slice(1).map((x,i)=>Math.log(x/c[i])),m=r.reduce((a,x)=>a+x,0)/r.length;vol=Math.sqrt(r.reduce((a,x)=>a+(x-m)**2,0)/(r.length-1))||null;
   console.info("[EdgeValor] alert: volatilità 60 giorni",S.simbolo,vol);tocco(val());}).catch(e=>console.warn("[EdgeValor] alert: probabilità non calcolata",S.simbolo,e));
  function aggiorna(){const v=val();tocco(v);
   if(tipo=="var"){sm.textContent=v?"± "+num(v,1)+"% "+T_("dalla chiusura di ieri"):"%";return;}
   sm.textContent=v&&px?(v>=px.p?"+":"−")+num(Math.abs(v/px.p-1)*100,2)+"% "+T_("dal prezzo attuale"):"";}
  FIN.querySelectorAll(".alw-tipi button").forEach(b=>b.onclick=()=>{FIN.querySelectorAll(".alw-tipi button").forEach(x=>x.classList.toggle("on",x==b));tipo=b.dataset.t;imposta();});
  inp.oninput=aggiorna;
  imposta();
  FIN.querySelectorAll(".alw-sw[data-c]").forEach(b=>b.onclick=async()=>{const on=!b.classList.contains("on");
   if(b.dataset.c=="push"&&on&&!(await iscrivi())){b.classList.remove("on");FIN.querySelector(".alw-pst").textContent=statoPush();
    // v9.215 (Ya: "da iPhone non si clicca") si dice perche' non si accende, invece di non fare nulla
    // v9.239 su iPhone senza app nella Home si apre il tutorial "Installa l'app"
    if(!pushSi()&&iOS()&&!home()&&window.ebApp){ebApp.apri("ios");return;}
    avviso(!pushSi()&&iOS()&&!home()?T_("Su iPhone le notifiche funzionano dall'app nella schermata Home: Condividi → Aggiungi alla schermata Home"):statoPush());return;}
   b.classList.toggle("on",on);FIN.querySelector(".alw-pst").textContent=statoPush();});
  const chiudi=()=>{FIN&&FIN.remove();FIN=null;};
  FIN.querySelector(".alw-x").onclick=chiudi;FIN.onclick=e=>{if(e.target==FIN)chiudi();};
  FIN.querySelector(".alw-ok").onclick=async e=>{const v=val(),b=e.currentTarget;
   if(!v){inp.focus();inp.classList.add("err");return;}
   // incrocio: serve il prezzo di adesso per sapere da che parte sta il livello; un livello uguale al prezzo non ha senso
   let tipoDb=tipo;
   if(tipo=="liv"){if(!px){sm.textContent=T_("Prezzo non disponibile: riprova tra poco");inp.classList.add("err");return;}
    if(Math.abs(v/px.p-1)<0.0002){sm.textContent=T_("Il livello coincide con il prezzo attuale");inp.classList.add("err");return;}
    tipoDb=v>px.p?"sopra":"sotto";}
   else if(v>50){sm.textContent=T_("Variazione troppo grande: massimo 50%");inp.classList.add("err");return;}
   // v9.216 niente doppioni: stesso strumento, stesso tipo, stesso livello gia' attivo (Ya ne aveva creati due uguali a 13 secondi)
   if(ST.allerte.some(x=>x.attiva&&x.simbolo==S.simbolo&&x.tipo==tipoDb&&Math.abs(+x.livello-v)<=Math.abs(v)*1e-6)){sm.textContent=T_("Hai già questo alert attivo");inp.classList.add("err");return;}
   b.disabled=true;b.textContent=T_("Salvo…");
   try{const pe=FIN.querySelector('[data-c="email"]').classList.contains("on"),pp=FIN.querySelector('[data-c="push"]').classList.contains("on");
    await ebAccount.db("notifiche_pref?on_conflict=utente",{method:"POST",h:{Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({email:pe,push:pp,agg:new Date().toISOString()})});
    await ebAccount.db("allerte",{method:"POST",h:{Prefer:"return=minimal"},body:JSON.stringify({chiave:S.chiave,simbolo:S.simbolo,nome:S.nome,tipo:tipoDb,livello:v})});
    chiudi();avviso(T_("Alert creato"));carica();
   }catch(err){b.disabled=false;b.textContent=T_("Crea alert");
    // v9.213 il limite si dice solo quando e' vero (prima ogni rifiuto del database sembrava "limite raggiunto")
    const pieno=ST.allerte.filter(x=>x.attiva).length>=20;console.warn("[EdgeValor] alert non creato",err);try{window.ebErrore&&ebErrore("Alert: creazione",err);}catch(_){}
    sm.textContent=pieno?T_("Limite di 20 alert attivi raggiunto"):T_("Alert non salvato: riprova tra poco");}};
  setTimeout(()=>inp.focus(),50);}
 const avviso=t=>{const a=document.createElement("div");a.className="alw-toast";a.textContent=t;document.body.appendChild(a);setTimeout(()=>a.remove(),2600);};
 function avvisoPremium(){avviso(T_("Gli alert sono riservati agli abbonati Premium"));}

 // ---------- notifiche push su questo dispositivo
 const pushSi=()=>"serviceWorker" in navigator&&"PushManager" in window&&"Notification" in window;
 const pushAttivo=()=>pushSi()&&Notification.permission=="granted";
 const iOS=()=>/iP(hone|ad|od)/.test(navigator.userAgent),home=()=>matchMedia("(display-mode: standalone)").matches||navigator.standalone;
 function statoPush(){if(!pushSi())return iOS()&&!home()?T_("su iPhone: aggiungi EdgeValor alla schermata Home"):T_("non disponibile su questo browser");
  if(Notification.permission=="denied")return T_("bloccate nelle impostazioni del browser");return pushAttivo()?T_("attive su questo dispositivo"):T_("tocca per attivarle");}
 const b64u=s=>{const p="=".repeat((4-s.length%4)%4),b=atob((s+p).replace(/-/g,"+").replace(/_/g,"/"));return Uint8Array.from(b,c=>c.charCodeAt(0));};
 async function iscrivi(){try{if(!pushSi())return false;
  const perm=await Notification.requestPermission();if(perm!="granted")return false;
  const reg=await navigator.serviceWorker.register("sw.js",{scope:"./"});await navigator.serviceWorker.ready;
  const chiave=await ebAccount.rpc("push_chiave");if(!chiave)return false;
  let sub=await reg.pushManager.getSubscription();
  if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64u(chiave)});
  const j=sub.toJSON();return !!(await ebAccount.rpc("push_registra",{p_endpoint:j.endpoint,p_p256dh:j.keys.p256dh,p_auth:j.keys.auth}));
 }catch(e){console.warn("[EdgeValor] push",e);return false;}}

 // ---------- v9.213 TELEGRAM (Ya, 05/12/2026: "deve solo aggiungere il suo Telegram per ricevere gli alert")
 //   "Collega Telegram" apre il bot con un codice a tempo; in Telegram basta premere Avvia. La riga compare solo
 //   quando il bot e' configurato (telegram_stato().bot). Dopo l'apertura si ricontrolla lo stato per 2 minuti.
 const TG={bot:null,collegato:false,letto:0,giro:0};
 const TGICO='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21.5 3.5L2.8 10.7c-.9.4-.9 1.6.1 1.9l4.6 1.5 1.8 5.6c.3.8 1.3 1 1.9.4l2.6-2.5 4.7 3.5c.7.5 1.7.1 1.9-.7l3.1-15c.2-1.1-.9-1.9-2-1.4z"/><path d="M8 14l10-7.5"/></svg>';
 async function tgStato(){try{const r=await ebAccount.rpc("telegram_stato");TG.bot=r&&r.bot||null;TG.collegato=!!(r&&r.collegato);TG.letto=Date.now();}catch(e){}
  if(PAN&&!PAN.hidden)disegnaPan();return TG;}
 async function tgCollega(){if(!TG.bot)return;
  // la finestra si apre subito (dentro il tocco: i browser del telefono bloccano le aperture in ritardo), poi riceve l'indirizzo
  const w=window.open("about:blank","_blank");
  try{const c=await ebAccount.rpc("telegram_codice");const u="https://t.me/"+TG.bot+"?start="+c;if(w)w.location.href=u;else location.href=u;}
  catch(e){if(w)w.close();avviso(T_("Non riuscito: riprova tra poco"));return;}
  clearInterval(TG.giro);let n=0;TG.giro=setInterval(async()=>{n++;await tgStato();if(TG.collegato){clearInterval(TG.giro);avviso(T_("Telegram collegato"));}else if(n>=24)clearInterval(TG.giro);},5000);}
 async function tgScollega(){try{await ebAccount.rpc("telegram_scollega");}catch(e){}TG.collegato=false;disegnaPan();avviso(T_("Telegram scollegato"));}

 // ---------- v9.239 ALERT DI MERCATO SUL TELEFONO (funzione edge "allerte-mercato"): quattro interruttori salvati in
 //   notifiche_pref.eventi (fase, vix, cot, rot). Di base accesi i primi tre, spenta la rotazione (anteprima approvata da Ya).
 const MK=[["fase","Cambio di fase dell'economia","Es. Stati Uniti da Espansione a Stagflazione"],
  ["vix","Clima del mercato","Quando il Clima del mercato cambia: Paura, Neutro o Fiducia"],   // v9.464 stesso stato del cruscotto
  ["cot","Novità sulla tua watchlist","Segnali COT di valute e mercati; azioni: Forza, insider, grossi investitori"],
  // v9.427 (Ya, 16/12/2026) interruttore suo per i conti: arriva l'esito (utile contro stima) delle azioni in watchlist
  ["conti","Conti usciti","Esito sulle azioni della watchlist: utile sopra o sotto le attese"],
  ["rot","Rotazione dei portafogli","Il giorno in cui cambiano le azioni"]];
 const mkOn=k=>{const v=(ST.ev||{})[k];return v===undefined||v===null?k!="rot":v===true;};
 // v9.309 copia delle preferenze nel browser ("ebAlertEv"): Novita' (39_novita.js) non ripete il cambio di fase a chi
 //   lo riceve gia' come alert nella campanella (Ya, 09/12/2026: "niente doppioni")
 const mkSalvaLoc=()=>{try{localStorage.setItem("ebAlertEv",JSON.stringify(ST.ev||{}));}catch(_){}};
 async function mkLeggi(){try{const r=await ebAccount.db("notifiche_pref?select=eventi");ST.ev=((r||[])[0]||{}).eventi||{};mkSalvaLoc();}catch(e){ST.ev=ST.ev||{};}
  if(PAN&&!PAN.hidden)disegnaPan();aggiornaPrf();}
 async function mkCambia(k){const prima=Object.assign({},ST.ev||{});ST.ev=Object.assign({},prima,{[k]:!mkOn(k)});mkSalvaLoc();disegnaPan();aggiornaPrf();
  try{await ebAccount.db("notifiche_pref?on_conflict=utente",{method:"POST",h:{Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({eventi:ST.ev,agg:new Date().toISOString()})});
   if(ST.ev[k]&&pushSi()&&!pushAttivo())avviso(T_("Attiva anche le notifiche su questo dispositivo"));}
  catch(e){ST.ev=prima;mkSalvaLoc();disegnaPan();aggiornaPrf();avviso(T_("Non salvato: riprova tra poco"));}}
 // v9.244 (Ya, 05/12/2026: "nel profilo, dove c'e' Gestisci abbonamento, Lascia una recensione, Email con le offerte")
 //   gli interruttori degli alert di mercato stanno nel PROFILO (voce "Alert di mercato" che si apre sul posto).
 //   Nella campanella resta solo il rimando. Niente ridisegno al tocco: si aggiornano classi e attributi (un nodo
 //   sostituito farebbe chiudere il riquadro del profilo, che controlla dove cade il clic).
 let PRF=null,PRFap=false;
 const CHEV='<svg class="sfreccia pfmkf" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
 function prfConta(){return ST.ev===undefined?"":MK.filter(([k])=>mkOn(k)).length+" "+T_("di")+" "+MK.length+" "+T_("attivi");}
 function profilo(el,apri){PRF=el||PRF;if(apri!==undefined)PRFap=!!apri;apri=PRFap;if(!PRF)return;if(!ok()){PRF.hidden=true;PRF.innerHTML="";return;}PRF.hidden=false;
  PRF.innerHTML=`<button type="button" class="sitem pfvoce pfmkb" aria-expanded="${!!apri}">${BELL}<span>${T_("Alert di mercato")} <small class="pfmkn">${prfConta()}</small></span>${CHEV}</button>
   <div class="pfmkc"${apri?"":" hidden"}><p class="pfmks">${T_("Arrivano sul telefono anche senza aprire il terminale.")}</p>
   ${MK.map(([k,t,d])=>`<button type="button" class="alp-mk" data-mk="${k}" role="switch" aria-checked="${mkOn(k)}"><span><b>${T_(t)}</b><small>${T_(d)}</small></span><i class="alp-sw${mkOn(k)?" on":""}" aria-hidden="true"></i></button>`).join("")}
   ${pushSi()&&!pushAttivo()?`<button type="button" class="pfmkp">${T_("Attiva le notifiche su questo dispositivo")}</button>`:""}</div>`;
  PRF.classList.toggle("carica",ST.ev===undefined);
  PRF.onclick=async e=>{const b=e.target.closest(".pfmkb");if(b){const c=PRF.querySelector(".pfmkc"),ap=c.hidden;c.hidden=!ap;PRFap=ap;b.setAttribute("aria-expanded",ap);return;}
   const mk=e.target.closest("[data-mk]");if(mk){if(ST.ev===undefined)return;mkCambia(mk.dataset.mk);return;}
   const p=e.target.closest(".pfmkp");if(p){p.disabled=true;const si=await iscrivi().catch(()=>false);p.disabled=false;if(si)p.hidden=true;else avviso(T_("Consenti le notifiche nelle impostazioni del browser"));}};
  if(ST.ev===undefined)mkLeggi();}
 function aggiornaPrf(){if(!PRF||!PRF.isConnected)return;PRF.classList.toggle("carica",ST.ev===undefined);
  const n=PRF.querySelector(".pfmkn");if(n)n.textContent=prfConta();
  PRF.querySelectorAll("[data-mk]").forEach(b=>{const on=mkOn(b.dataset.mk);b.setAttribute("aria-checked",on);const s=b.querySelector(".alp-sw");if(s)s.classList.toggle("on",on);});}

 // ---------- pannello della campanella: Allerte | Novita'
 let PAN=null;
 function pannello(){if(PAN){PAN.hidden=!PAN.hidden;if(!PAN.hidden){disegnaPan();carica();tgStato();mkLeggi();}return;}
  PAN=document.createElement("div");PAN.className="alp";PAN.setAttribute("role","dialog");document.body.appendChild(PAN);
  PAN.addEventListener("click",async e=>{const t=e.target;
   if(t.closest(".alp-x")){PAN.hidden=true;return;}
   const tb=t.closest(".alp-tabs button");if(tb){if(tb.dataset.t=="nov"){PAN.hidden=true;const f=document.querySelector(".nvfab");if(f){NV_DIRETTO=true;try{f.click();}finally{NV_DIRETTO=false;}}return;}ST.tab=tb.dataset.t;disegnaPan();return;}
   if(t.closest(".alp-tutte")){const ids=ST.notifiche.filter(x=>!x.letta).map(x=>x.id);if(!ids.length)return;
    ST.notifiche.forEach(x=>x.letta=true);badge();disegnaPan();
    ebAccount.db("notifiche?id=in.("+ids.join(",")+")",{method:"PATCH",h:{Prefer:"return=minimal"},body:JSON.stringify({letta:true})}).catch(()=>{});return;}
   const del=t.closest("[data-del]");if(del){const id=+del.dataset.del;ST.allerte=ST.allerte.filter(x=>x.id!=id);disegnaPan();
    ebAccount.db("allerte?id=eq."+id,{method:"DELETE",h:{Prefer:"return=minimal"}}).catch(()=>carica());return;}
   if(t.closest(".alp-tg")){if(TG.collegato)tgScollega();else tgCollega();return;}
   const mk=t.closest("[data-mk]");if(mk){mkCambia(mk.dataset.mk);return;}
   if(t.closest(".alp-vaimk")){PAN.hidden=true;try{const m=$("tvmodal");if(m&&!m.hidden&&typeof chiudiGrafico=="function")chiudiGrafico();}catch(_){}setTimeout(()=>window.ebNovMercato&&ebNovMercato(),120);return;}
   if(t.closest(".alp-app")){if(window.ebApp)ebApp.apri();return;}   // v9.239 tutorial "Installa l'app"
   if(t.closest(".alp-push")&&!pushSi()&&iOS()&&!home()&&window.ebApp){ebApp.apri("ios");return;}
   if(t.closest(".alp-push")){const ok_=await iscrivi();avviso(ok_?T_("Notifiche attive su questo dispositivo"):statoPush());disegnaPan();}});
  // v9.239 un clic su un pulsante che il pannello ha appena ridisegnato (interruttori, cestino) non lo chiude
  document.addEventListener("click",e=>{if(PAN&&!PAN.hidden&&e.target.isConnected&&!e.target.closest(".alp,.hdbtn[data-k=nov],.nvfab,.alw,.tvhd-al"))PAN.hidden=true;});
  disegnaPan();carica();tgStato();mkLeggi();}
 function disegnaPan(){if(!PAN)return;const att=ST.allerte.filter(x=>x.attiva),nl=ST.notifiche.filter(x=>!x.letta).length;
  const TIPO={sopra:"sopra",sotto:"sotto",var:"±"};
  // v9.242 prima del primo caricamento: scheletro, non "Nessun avviso" (sembrerebbe vuoto)
  const notif=!ST.caricato?ebSk(3,44,false):ST.notifiche.length?ST.notifiche.map(n=>`<div class="alp-n${n.letta?"":" nuova"}"><span class="alp-ic ${n.tipo}">${esc((n.asset||(n.tipo=="prova"?"EV":"!")).slice(0,4))}</span>
    <div><b>${esc(n.titolo)}</b>${n.testo?`<p>${esc(n.testo)}</p>`:""}<small>${quando(n.creata)}</small></div></div>`).join("")
   :`<p class="alp-vuoto">${T_("Nessun avviso per ora.")}</p>`;
  const attive=att.length?`<h4>${T_("Alert attivi")} <small>${att.length}/20</small></h4>`+att.map(a=>`<div class="alp-a"><div><b>${esc(a.nome)}</b><span>${a.tipo=="var"?T_("variazione del giorno oltre")+" "+num(+a.livello,1)+"%":T_("incrocio a")+" "+num(+a.livello,cifre(+a.livello))}</span></div>
    <button type="button" data-del="${a.id}" title="${T_("Elimina")}" aria-label="${T_("Elimina")}"><svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg></button></div>`).join(""):"";
  // storico: alert gia' scattati (ultimi 10), con prezzo e ora
  const fatti=ST.allerte.filter(x=>!x.attiva&&x.scattata&&Date.now()-Date.parse(x.scattata)<7*864e5).sort((p,q)=>Date.parse(q.scattata)-Date.parse(p.scattata)).slice(0,5);   // ultimi 5, ultimi 7 giorni
  const storico=fatti.length?`<h4>${T_("Storico")}</h4>`+fatti.map(a=>`<div class="alp-a fatto"><div><b>${esc(a.nome)}</b><span>${a.tipo=="var"?T_("variazione del giorno oltre")+" "+num(+a.livello,1)+"%":T_("incrocio a")+" "+num(+a.livello,cifre(+a.livello))} · ${T_("scattato")} ${quando(a.scattata)}${a.valore?" "+T_("a")+" "+num(+a.valore,cifre(+a.valore)):""}</span></div></div>`).join(""):"";
  // v9.216 (Ya, 05/12/2026: "davanti a un grafico le novita' non mi interessano") col grafico aperto niente linguette:
  //   solo gli alert. Le Novita' restano nella campanella della testata.
  const tvm=$("tvmodal"),suGrafico=!!(tvm&&!tvm.hidden);
  const comeFare=`<p class="alp-come">${T_("Per creare un alert apri un grafico, tocca il prezzo che ti interessa e poi il +.")}</p>`;
  PAN.innerHTML=`<div class="alp-h"><h3>${T_("Notifiche")}</h3>${nl?`<button type="button" class="alp-tutte">${T_("Segna tutte come lette")}</button>`:""}<button type="button" class="alp-x" aria-label="${T_("Chiudi")}">×</button></div>

   <div class="alp-c">${notif}${attive}${storico}${comeFare}${pushSi()&&!pushAttivo()||!pushSi()&&iOS()?`<button type="button" class="alp-push">${BELL}<span><b>${T_("Notifiche su questo dispositivo")}</b><small>${statoPush()}</small></span></button>`:""}${home()?"":`<button type="button" class="alp-push alp-app">${APPICO}<span><b>${T_("Installa l'app")}</b><small>${T_("Su iPhone, Android, Mac e Windows")}</small></span></button>`}${TG.bot?`<button type="button" class="alp-push alp-tg${TG.collegato?" on":""}">${TGICO}<span><b>${TG.collegato?T_("Telegram collegato"):T_("Collega Telegram")}</b><small>${TG.collegato?T_("gli alert arrivano anche su Telegram · tocca per scollegare"):T_("ricevi gli alert anche su Telegram: si apre il bot, premi Avvia")}</small></span></button>`:""}</div>`;}

 // ---------- agganci: campanella in testata (solo per chi ha le allerte) e pulsante nel grafico
 function aggancia(){if(!ok())return;
  // v9.253 (Ya, 05/12/2026: "il duplicato degli alert nella dashboard e nel grafico: elimina quello della dashboard")
  //   la campanella in testata e la bolla del telefono aprono solo le Novita'; gli alert stanno nel pulsante "Alert" del grafico
  // v9.241 (Ya: "non so dov'e'") sul telefono la testata non c'e': la bolla in basso a destra apre lo stesso pannello
  //   (Alert | Novita'). La linguetta Novita' la riapre con NV_DIRETTO, che lascia passare il clic al pannello Novita'.

  if(!ST.caricato)carica();}
 let NV_DIRETTO=false;
 function bottoneGrafico(){const tl=$("tvtitolo");if(!tl||!ok()||!window.TV)return;
  const S=strumento(TV.spec),c=document.querySelector(".tvhd-al");
  if(!S){if(c)c.remove();return;}
  if(c){c.dataset.spec=TV.spec;return;}
  const b=document.createElement("button");b.type="button";b.className="tvbtn tvhd-al";b.dataset.spec=TV.spec;b.title=T_("I tuoi alert e gli avvisi arrivati");b.setAttribute("aria-label",b.title);
  // v9.215 (Ya: "non ha senso un duplicato: li' sopra voglio vedere lo storico") la campanella del grafico apre il
  //   pannello con avvisi, alert attivi e storico; l'alert si crea dal "+" accanto al prezzo sul grafico
  b.innerHTML=BELL+`<span class="lungo">${T_("Alert")}</span>`;b.onclick=e=>{e.stopPropagation();pannello();};
  const full=$("tvfull");if(full&&full.parentNode)full.parentNode.insertBefore(b,full);badge();}
 // il grafico si apre con apriGrafico (12_grafico.js): si osserva il titolo per aggiungere il pulsante
 const tt=$("tvtitolo");if(tt)new MutationObserver(bottoneGrafico).observe(tt,{childList:true,subtree:true});
 new MutationObserver(()=>aggancia()).observe(document.documentElement,{attributes:true,attributeFilter:["class"]});
 // v9.218 tornando sulla pagina (altra scheda del browser, telefono riacceso) si rileggono subito gli avvisi
 document.addEventListener("visibilitychange",()=>{if(document.visibilityState=="visible"&&ok())carica();});
 aggancia();let giriAl=0;setInterval(()=>{if(!ok()||document.visibilityState!="visible")return;giriAl++;
  if(ST.allerte.some(x=>x.attiva)||giriAl%8==0)carica();},15000);   // v9.217 con alert attivi ogni 15 secondi, altrimenti ogni 2 minuti
 if(navigator.serviceWorker)navigator.serviceWorker.addEventListener("message",e=>{if(e.data&&e.data.eb=="notifiche"){carica();if(!PAN||PAN.hidden)pannello();}});
 // v9.218 (Ya, 05/12/2026: "la notifica mi deve raggiungere in qualsiasi scheda, come pop-up: l'importante e' che la
 //   vedo") AVVISO IN PRIMO PIANO: riquadro in alto, sopra qualsiasi scheda e sopra il grafico. Resta finche' non si chiude
 //   (al massimo 3 insieme). Chiudere = segnare letto. "Apri grafico" porta al mercato dell'alert.
 let POP=null;
 function avvisoForte(n){if(!n||!n.titolo)return;
  if(!POP){POP=document.createElement("div");POP.className="alpop";POP.setAttribute("aria-live","assertive");document.body.appendChild(POP);}
  if(n.id!=null&&POP.querySelector(`[data-n="${n.id}"]`))return;
  while(POP.children.length>=3)POP.firstElementChild.remove();
  const k=n.tipo=="allerta"&&n.asset?String(n.asset):"",al=k?ST.allerte.find(y=>"allerta-"+y.id==n.chiave):null,
   spec=k?(al&&al.simbolo==k+".FOREX"&&k.length==6?"p:":"a:")+k:"";   // coppia di cambi oppure mercato
  const a=document.createElement("div");a.setAttribute("role","alert");if(n.id!=null)a.dataset.n=n.id;
  a.innerHTML=BELL+`<div class="alpop-t"><b>${esc(n.titolo)}</b>${n.testo?`<span>${esc(n.testo)}</span>`:""}</div>
   <button type="button" class="alpop-x" aria-label="${T_("Chiudi")}">×</button>
   ${spec?`<button type="button" class="alpop-g">${T_("Apri grafico")}</button>`:""}`;
  const letta=()=>{a.remove();if(n.id==null)return;const x=ST.notifiche.find(y=>y.id==n.id);if(x)x.letta=true;badge();if(PAN&&!PAN.hidden)disegnaPan();
   ebAccount.db("notifiche?id=eq."+n.id,{method:"PATCH",h:{Prefer:"return=minimal"},body:JSON.stringify({letta:true})}).catch(()=>{});};
  a.querySelector(".alpop-x").onclick=letta;
  const g=a.querySelector(".alpop-g");if(g)g.onclick=()=>{letta();try{apriGrafico(spec);}catch(_){}};
  POP.appendChild(a);}
 // v9.215 CONTROLLO SUBITO: quando il prezzo in diretta del grafico tocca un alert, si chiede al server di controllare
 //   adesso (stessa funzione del giro di ogni minuto: decide sempre il server, con il suo prezzo) e si rileggono gli alert.
 let ultimoCtl=0;
 // v9.217 "veloce": il server legge il prezzo dallo stesso flusso in tempo reale del grafico e controlla solo gli alert
 //   di prezzo (risposta in 1-2 secondi); si puo' richiedere ogni 6 secondi finche' il prezzo resta oltre il livello
 async function controlla(){if(Date.now()-ultimoCtl<6000)return;ultimoCtl=Date.now();
  try{await fetch("https://cwwmqujccwzmqougtedh.supabase.co/functions/v1/allerte",{method:"POST",headers:{"Content-Type":"application/json"},body:'{"veloce":true}'});}catch(e){}
  await carica();}
 // v9.210 per il grafico: alert attivi di una chiave. Incrocio = una linea al livello; variazione del giorno = due
 //   linee a chiusura di ieri ± X% (non si trascinano: "fisso").
 const attive=k=>{const out=[];for(const a of ST.allerte){if(!a.attiva||a.chiave!=k)continue;
   if(a.tipo=="sopra"||a.tipo=="sotto")out.push({id:a.id,tipo:a.tipo,livello:+a.livello});
   else if(a.tipo=="var"&&PREV[a.simbolo]>0){const pv=PREV[a.simbolo],x=+a.livello;
    out.push({id:a.id,tipo:"sopra",livello:pv*(1+x/100),fisso:true,pct:x},{id:a.id,tipo:"sotto",livello:pv*(1-x/100),fisso:true,pct:-x});}}
  return out;};
 // v9.213 alert spostato a mano sul grafico: subito a schermo, poi nel database (se non riesce si rilegge lo stato vero)
 async function sposta(id,livello,tipo){const a=ST.allerte.find(x=>x.id==id);if(!a||!(livello>0))return;
  const prima={l:a.livello,t:a.tipo};a.livello=livello;if(tipo=="sopra"||tipo=="sotto")a.tipo=tipo;
  try{dispatchEvent(new Event("eb-allerte"));}catch(_){}
  try{const r=await ebAccount.db("allerte?id=eq."+id+"&attiva=is.true",{method:"PATCH",h:{Prefer:"return=representation"},body:JSON.stringify({livello,tipo:a.tipo})});
   if(!r||!r.length)throw new Error("alert non piu' attivo");
   avviso(T_("Alert spostato a")+" "+num(livello,cifre(livello)));if(PAN&&!PAN.hidden)disegnaPan();}
  catch(e){a.livello=prima.l;a.tipo=prima.t;avviso(T_("Alert non spostato: riprova tra poco"));carica();}}
 // v9.213 alert eliminato dalla X sul grafico (stessa eliminazione del cestino nel pannello)
 async function elimina(id){const c=ST.allerte.slice();ST.allerte=ST.allerte.filter(x=>x.id!=id);try{dispatchEvent(new Event("eb-allerte"));}catch(_){}
  if(PAN&&!PAN.hidden)disegnaPan();
  try{await ebAccount.db("allerte?id=eq."+id,{method:"DELETE",h:{Prefer:"return=minimal"}});avviso(T_("Alert eliminato"));}
  catch(e){ST.allerte=c;avviso(T_("Alert non eliminato: riprova tra poco"));carica();}}
 // v9.239 Novita': aprono il punto giusto e restituiscono l'elemento da evidenziare
 window.ebNovMercato=()=>{if(!ok()||!window.ebAccount)return null;if(window.ebApriRicerca)ebApriRicerca();   // telefono: apre la barra laterale
  ebAccount.mostra(true);const el=document.querySelector("#pfbox .pfmk");if(!el)return null;profilo(el,true);
  setTimeout(()=>{try{el.scrollIntoView({block:"center",behavior:"smooth"});}catch(_){}},80);return el;};
 window.ebAllerte={apri,carica,pannello,iscrivi,profilo,attive,ok,sposta,elimina,controlla,strumentoAttivo:()=>window.TV?strumento(TV.spec):null,strumentoDi:strumento,prezzoDi,stato:()=>({ok:ok(),notifiche:ST.notifiche.length,allerte:ST.allerte.length,push:statoPush()})};
})();}catch(e){console.warn("[EdgeValor] allerte",e);}
