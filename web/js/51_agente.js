/* ---------- 51_agente.js - v9.700 AGENTE EDGEVALOR: il pulsante, la bolla e il caricamento ----------
   Nella pagina c'e' SOLO questo file: il resto (conversazione, conoscenza, rete neurale) sta in file separati che si
   scaricano quando servono (cot_radar/agente.py), cosi' il terminale si apre veloce come prima.
     1) chi non ha mai aperto l'agente non scarica niente: la nota (una al giorno, al massimo 4 volte) e' scritta qui con un dato gia' nella pagina;
     2) al primo tocco, o quando il dito o il mouse si avvicina: conversazione + conoscenza (circa 330 KB compressi);
     3) subito dopo l'apertura: la rete neurale che capisce le domande (3 MB, poi resta sul dispositivo);
     4) chi l'ha gia' usato trova conversazione e note complete a pagina ferma, dalla copia locale.
   DOVE SI APRE: computer = pulsante "Agente" accanto alla ricerca, e la voce "Chiedi all'Agente" sotto i risultati della
   ricerca; telefono = bolla in basso a destra, che si nasconde mentre si scorre verso il basso e torna scorrendo verso l'alto.
   Sul telefono la bolla prende il posto della stellina delle Novita' (il numero resta sulla bolla; le Novita' sono nel menu).
   CHI LO VEDE: AGENTE_TUTTI=true = tutti, dal 30/12/2026 (Ya, 20:33: "Rendilo pubblico per tutti"); false = solo l'account fondatore (html.eb-admin, 36_account.js), per provarlo dal vivo prima degli altri
   (Ya, 30/12/2026); la classe arriva dopo la lettura dell'account, quindi si aspetta. Per aprirlo a tutti: AGENTE_TUTTI=true.
   DEBUG (F12): ebAgenteApri("com'è messo l'oro?") */
/* ---------- LA SCATOLA NERA DELL'AGENTE (Ya, 30/12/2026: "al primo tentativo ha crashato... mi piacerebbe che i log registrassero queste anomalie") ----------
   Un'app che si pianta di colpo non fa in tempo a scrivere niente. Quindi l'agente annota PRIMA ogni passo su questo dispositivo (localStorage "ebAgenteNero"):
   apro, conoscenza, rete, domanda, voce... Alla riapertura, se l'ultimo passo non si era chiuso bene, parte una segnalazione al Registro anomalie:
     "Agente: app interrotta" = passo, da quanti secondi, ultimi passi, dispositivo.   "Agente: schermo fermo" = la pagina e' rimasta bloccata piu' di 4 secondi.
   MAI il testo delle domande, ne' il nome. Uscire dall'app, cambiare app o chiudere la pagina = chiusura normale (pagehide/visibilitychange): non si segnala.
   DEBUG (F12): ebNero.leggi(); ebNero.prova() simula un'interruzione alla prossima apertura */
window.ebNero=(function(){
 const K="ebAgenteNero",T0=Date.now(),leggi=()=>{try{return JSON.parse(localStorage.getItem(K))||null;}catch(e){return null;}},scrivi=o=>{try{localStorage.setItem(K,JSON.stringify(o));}catch(e){}};
 const disp=()=>{const u=navigator.userAgent,ios=/iPhone|iPad|iPod/.test(u)||/Macintosh/.test(u)&&navigator.maxTouchPoints>1,v=(/(?:OS|Version|Chrome)[ \/](\d+[._]?\d*)/.exec(u)||[])[1]||"";
  return (ios?"iPhone/iPad":/Android/.test(u)?"Android":/Mac/.test(u)?"Mac":/Windows/.test(u)?"Windows":"altro")+" "+v.replace("_",".")+(matchMedia("(display-mode: standalone)").matches||navigator.standalone===true?", app":", browser");};
 let st=null,ult=T0;
 const vecchio=leggi();
 if(vecchio&&vecchio.vivo&&vecchio.p!="fermo"){const s=Math.round(((vecchio.b||vecchio.t)-vecchio.t)/1000),m=`passo "${vecchio.p}" da ${s} s; prima: ${(vecchio.f||[]).join(" > ")||"-"}; ${vecchio.d}; v ${vecchio.v}`;
  console.warn("[EdgeValor] agente: l'ultima volta l'app si e' interrotta -",m);try{window.ebErrore&&ebErrore("Agente: app interrotta",m);}catch(e){}try{const L=JSON.parse(localStorage.getItem(K+"Storia"))||[];L.unshift({q:vecchio.b||vecchio.t,m});localStorage.setItem(K+"Storia",JSON.stringify(L.slice(0,10)));}catch(e){}}
 scrivi(null);
 // il passo in corso; "fermo" = niente in corso
 // schermo bloccato: il conteggio di ogni secondo e' rimasto indietro. Si controlla anche quando il passo cambia, altrimenti il passo colpevole si perde
 const ferma=()=>{const o=Date.now(),g=o-ult;ult=o;if(!st||document.hidden||!st.vivo||st.p=="fermo"||g<4500||g>120000)return;try{window.ebErrore&&ebErrore("Agente: schermo fermo",`${Math.round((g-1000)/1000)} s al passo "${st.p}"; ${st.d}; v ${st.v}`);}catch(e){}};
 const passo=p=>{ferma();const f=(st&&st.f||[]).concat(st?[st.p]:[]).slice(-6);st={vivo:1,p,t:Date.now(),b:Date.now(),f,d:disp(),v:(document.getElementById("ebapp")||{getAttribute(){}}).getAttribute("data-agente")||""};scrivi(st);};
 const pausa=()=>{if(st){st.vivo=0;scrivi(st);}},torna=()=>{ult=Date.now();if(st&&!st.vivo){st.vivo=1;st.b=Date.now();scrivi(st);}};
 addEventListener("pagehide",pausa);document.addEventListener("visibilitychange",()=>document.hidden?pausa():torna());
 setInterval(()=>{ferma();if(st&&st.vivo&&!document.hidden&&st.p!="fermo"){st.b=Date.now();scrivi(st);}},1000);
 return {passo,leggi:()=>({ora:st,storia:(()=>{try{return JSON.parse(localStorage.getItem(K+"Storia"))||[];}catch(e){return [];}})()}),prova:()=>{passo("prova");removeEventListener("pagehide",pausa);st.b=Date.now();scrivi(st);st=null;}};
})();
const AGENTE_TUTTI=true;
try{(function(){
 const h=document.documentElement,tag=document.getElementById("ebapp"),V=tag&&tag.getAttribute("data-agente");if(!V)return;         // versione senza i file dell'agente (PC, prove)
 // 30/12/2026 (Ya: "dopo qualche secondo si trasforma in agente"): il riconoscimento dell'account arriva dopo un paio di secondi e intanto si vedeva la stellina delle Novita'.
 // Il dispositivo ricorda che qui c'e' il fondatore e l'agente appare subito; se entra un altro account, dopo 20 secondi si toglie e si dimentica.
 // (e' solo l'aspetto: i dati li protegge il server, come sempre)
 const RIC="ebAgenteQui",ric=()=>{try{return localStorage.getItem(RIC)=="1";}catch(e){return false;}},segna=v=>{try{v?localStorage.setItem(RIC,"1"):localStorage.removeItem(RIC);}catch(e){}};
 if(AGENTE_TUTTI||h.classList.contains("eb-admin")){if(!AGENTE_TUTTI)segna(1);return parte();}
 if(ric()){parte();setTimeout(()=>{if(h.classList.contains("eb-admin"))return;segna(0);h.classList.remove("conagente");document.querySelectorAll(".agapri,.agbolla,.agnota").forEach(e=>e.remove());document.querySelectorAll(".conag").forEach(e=>e.classList.remove("conag"));console.info("[EdgeValor] agente: account diverso, tolto da questo dispositivo");},20000);return;}
 const oss=new MutationObserver(()=>{if(!h.classList.contains("eb-admin"))return;oss.disconnect();segna(1);console.info("[EdgeValor] agente: acceso per il fondatore");try{parte();}catch(e){console.error("[EdgeValor] agente non avviato:",e);try{window.ebErrore&&ebErrore("Agente non avviato",e);}catch(_){}}});
 oss.observe(h,{attributes:true,attributeFilter:["class"]});
 function parte(){
 const EN=EB_LANG=="en",L=(i,e)=>EN?e:i,pc=matchMedia("(min-width:901px)");
 const EV='<span class="agv" aria-hidden="true"><i class="aglu"><b></b></i><svg viewBox="0 0 32 32"><rect class="agq" x="1" y="1" width="30" height="30" rx="9"/><path d="M14 8.5H7.5V23.5H13M7.5 16H11.5M14 8.5L19 23.5L24.5 8.5"/></svg></span>';
 // la sfumatura del marchio sta in un disegno sempre presente: dentro un elemento nascosto il browser non la userebbe
 document.body.insertAdjacentHTML("beforeend",'<svg style="position:absolute;width:0;height:0" aria-hidden="true"><defs><linearGradient id="agvg" gradientUnits="userSpaceOnUse" x1="6" y1="6" x2="26" y2="26"><stop offset="0" stop-color="#3ee0cf"/><stop offset="1" stop-color="#5b9bff"/></linearGradient></defs></svg>');
 const u=n=>n+"?v="+V;
 let base=null,rete=null;
 let cod=null,sti=null,ko=0;const script=src=>cod||(cod=new Promise((si,no)=>{const s=document.createElement("script");s.src=src;s.async=true;s.onload=()=>{if(window.ebAgente&&ebAgente.apri)return si();cod=null;s.remove();no(new Error("agente.js non letto da questo browser"));};s.onerror=()=>{cod=null;s.remove();no(new Error("file non scaricato: "+src));};document.head.appendChild(s);}));
 const stile=()=>sti||(sti=new Promise((si,no)=>{const l=document.createElement("link");l.rel="stylesheet";l.href=u("agente.css");l.onload=si;l.onerror=()=>{sti=null;l.remove();no(new Error("stile non scaricato"));};document.head.appendChild(l);}));
 const json=n=>fetch(u(n)).then(r=>{if(!r.ok)throw new Error(n+" "+r.status);return r.json();});
 // conversazione e conoscenza; in caso di errore si riprova alla richiesta dopo
 function prepara(){return base||(base=Promise.all([json("agente_sapere.json"),stile(),script(u("agente.js"))]).then(([k])=>{EB_AGENTE.conoscenza(k);lezioni();return true;}).catch(e=>{base=null;ko++;throw e;}));}
 // le lezioni confermate dal fondatore (Registro, riquadro "Agente"): una lettura al giorno, tenuta su questo dispositivo
 function lezioni(){const K="ebAgenteLezTutti",g=new Date().toLocaleDateString("en-CA");let v=null;try{v=JSON.parse(localStorage.getItem(K));}catch(e){}if(v&&Array.isArray(v.L))EB_AGENTE.co.impara(v.L);
  if(v&&v.g==g||!window.ebAccount||!ebAccount.rpc)return;ebAccount.rpc("agente_lezioni").then(L=>{if(!Array.isArray(L))return;EB_AGENTE.co.impara(L);try{localStorage.setItem(K,JSON.stringify({g,L}));}catch(e){}}).catch(e=>console.info("[EdgeValor] agente: lezioni non lette",e.message));}
 function capire(){return rete||(rete=prepara().then(()=>{ebNero.passo("scarico la rete");return json("agente_rete.json");}).then(m=>{ebNero.passo("preparo la rete");EB_AGENTE.carica(m);ebNero.passo("fermo");return true;}).catch(e=>{rete=null;throw e;}));}
 async function apri(q){ebNero.passo("apro");document.querySelectorAll(".agnota").forEach(e=>e.remove());[btn,bolla].forEach(b=>b&&b.classList.add("pensa"));try{await prepara();ebAgente.apri(typeof q=="string"?q:undefined);capire().catch(e=>console.info("[EdgeValor] agente: rete neurale alla prossima domanda",e.message));}
  catch(e){console.error("[EdgeValor] agente non caricato:",e);try{window.ebErrore&&ebErrore("Agente non caricato",e);}catch(_){}
   avviso(L("L'Agente non si è caricato: controlla la connessione e riprova","The Agent did not load: check your connection and try again"));}
  finally{[btn,bolla].forEach(b=>b&&b.classList.remove("pensa"));}}
 window.ebAgenteApri=apri;window.ebAgenteCapire=capire;
 // messaggio breve in basso (non esiste un avviso comune a tutto il terminale)
 function avviso(t){const d=document.createElement("div");d.setAttribute("role","status");d.className="agmsg";d.textContent=t;d.style.cssText="position:fixed;left:50%;bottom:84px;transform:translateX(-50%);z-index:1400;max-width:88vw;padding:11px 16px;border-radius:12px;background:#1b202a;color:#fff;font-size:14px;box-shadow:0 12px 34px rgba(0,0,0,.5)";document.body.appendChild(d);setTimeout(()=>d.remove(),6000);}
 // --- computer: pulsante accanto alla ricerca
 let btn=null;const ce=document.querySelector(".hdcerca");
 if(ce){btn=document.createElement("button");btn.type="button";btn.className="agapri";btn.innerHTML=EV+`<span>${L("Agente","Agent")}</span>`;btn.title=L("Chiedi all'Agente EdgeValor","Ask the EdgeValor Agent");
  btn.onclick=()=>window.ebAgente&&ebAgente.aperto&&ebAgente.aperto()?ebAgente.chiudi():apri();ce.appendChild(btn);ce.classList.add("conag");
  // la ricerca risponde anche alle domande: ultima riga sotto i risultati
  const q=document.getElementById("hdq"),ris=document.getElementById("hdris");
  if(q&&ris){const voce=()=>{const t=q.value.trim();let b=ris.querySelector(".hdag");if(t.length<3||ris.hidden){if(b)b.remove();return;}if(!b){b=document.createElement("button");b.type="button";b.className="hdag";b.onmousedown=e=>e.preventDefault();b.onclick=()=>{const x=q.value.trim();q.value="";ris.hidden=true;q.blur();apri(x);};ris.appendChild(b);}
    const w=EV+`<span>${L("Chiedi all'Agente","Ask the Agent")}: <b></b></span>`;if(b.dataset.t!=t){b.dataset.t=t;b.innerHTML=w;b.querySelector("b").textContent=t;}};
   new MutationObserver(voce).observe(ris,{childList:true,attributes:true,attributeFilter:["hidden"]});
   // tastiera: freccia giu' dopo l'ultimo risultato = "Chiedi all'Agente"; Invio li' sopra, o senza nessun risultato, manda la domanda
   q.addEventListener("keydown",e=>{const b=ris.querySelector(".hdag");if(!b||ris.hidden)return;const R=[...ris.querySelectorAll(".hdr-r")],su=b.classList.contains("sel"),fine=()=>{e.preventDefault();e.stopImmediatePropagation();};
    if(e.key=="Enter"&&(su||!R.length)){fine();b.click();}
    else if(e.key=="ArrowDown"&&!su&&R.length&&R[R.length-1].classList.contains("sel")){fine();b.classList.add("sel");R.forEach(r=>r.classList.remove("sel"));}
    else if(su&&(e.key=="ArrowUp"||e.key=="ArrowDown")){b.classList.remove("sel");if(e.key=="ArrowUp"&&R.length){fine();R[R.length-1].classList.add("sel");}}},true);}}
 // --- telefono: la bolla, con il numero delle novita'; scorrendo verso il basso si toglie di mezzo
 const bolla=document.createElement("button");bolla.type="button";bolla.className="agbolla";bolla.innerHTML=EV+"<em hidden></em>";bolla.setAttribute("aria-label",L("Apri l'Agente EdgeValor","Open the EdgeValor Agent"));bolla.onclick=()=>apri();document.body.appendChild(bolla);h.classList.add("conagente");
 // il dito o il mouse si avvicina: si comincia a scaricare, cosi' al tocco e' pronto
 [btn,bolla].forEach(b=>b&&["pointerenter","pointerdown","focus"].forEach(k=>b.addEventListener(k,()=>prepara().catch(()=>{}),{once:true,passive:true})));
 let y=scrollY,su=0;addEventListener("scroll",()=>{const d=scrollY-y;y=scrollY;if(pc.matches)return;if(d>0){su=0;if(scrollY>160)bolla.classList.add("giu");}else{su-=d;if(su>36||scrollY<120)bolla.classList.remove("giu");}},{passive:true});
 const conta=()=>{const n=document.querySelector(".nvfab .nvnum"),e=bolla.querySelector("em");e.hidden=!n||n.hidden;};conta();{const n=document.querySelector(".nvfab .nvnum");if(n)new MutationObserver(conta).observe(n,{childList:true,attributes:true});}
 // --- VOTI ALLE RISPOSTE (Ya, 30/12/2026: "quello negativo e le segnalazioni mi arrivano"): partono solo quando l'utente preme il pollice.
 //     Si inviano domanda e risposta, mai i dati dell'account: il server riconosce la sessione e ne tiene un'impronta che cambia ogni
 //     giorno (supabase/sql/2026-12-30_agente_voti.sql). Senza rete restano in coda su questo dispositivo e ripartono alla prossima apertura.
 // --- RISPOSTE AVANZATE (Ya, 30/12/2026: "Integra quello piu' economico"). L'agente non vede mai l'accesso dell'utente: passa di qui la domanda e
 //     riceve un programma da eseguire (web/agente/7_lettore.js). Partono SOLO i campi elencati; ogni guasto diventa {no:...}, mai un errore a schermo.
 // v9.784 la storia dei tassi per i grafici dell'agente (web/agente/7d4_figure.js): file pubblici del ramo orari, solo questi due nomi
 // v9.798 anche il prezzo del barile (WTI e Brent, FRED/EIA, giornaliero): lo usa l'agente al posto dell'ETF (3_ragiona.js, barile)
 // v9.790 il tasso della BCE sta nel ramo storico, in CSV (data,valore dal 1999): si porta alla stessa forma della serie della Fed, {d:[[data,..,valore]]}
 // v9.836 titoli e pesi dentro gli ETF (cot_radar/etf_dentro.py, moduli N-PORT della SEC). Un file solo, letto alla prima domanda
 let ETFD=null;window.ebEtfDentro=()=>ETFD||(ETFD=fetch("../azioni/etf_dentro.json",{cache:"no-cache"}).then(r=>r.ok?r.json():null).then(j=>{if(!j||!j.e)ETFD=null;return j&&j.e?j:null;}).catch(()=>{ETFD=null;return null;}));
 window.ebSerieTassi=n=>{const R=typeof EB_RAW!="undefined"?EB_RAW:"https://raw.githubusercontent.com/yahyaallouchi5-2025/EdgeValor/";if(n=="DFF.FRED")return fetch(R+"orari/pubblico/d1/DFF.FRED.json").then(r=>r.ok?r.json():null).catch(()=>null);
  // v9.799 i settori della borsa americana (ETF XLE, XLF, XLK...) e caffe', cacao, cotone, arancia, bestiame, grano duro, gasolio da riscaldamento: contratto piu' vicino, in chiusura, dall'archivio del terminale
  if(/^(?:ECBDFR|DCOILWTICO|DCOILBRENTEU|DGS2|DGS10)\.FRED$|^(?:KC|CC|CT|OJ|LE|GF|HE|KE|HO)=F$|^XL(?:[BCEFIKPUVY]|RE)$/.test(n))return fetch(R+"storico/"+(/=F$|^XL/.test(n)?"yahoo/"+encodeURIComponent(n)+".csv":n.replace(".FRED",".csv"))).then(r=>r.ok?r.text():"").then(t=>{const d=t.trim().split("\n").slice(1).map(x=>x.split(",")).filter(x=>/^\d{4}-\d\d-\d\d$/.test(x[0])&&isFinite(+x[1])).map(x=>[x[0],0,0,0,+x[1]]);return d.length>60?{d}:null;}).catch(()=>null);return Promise.resolve(null);};
 // v9.823 la ricerca su fonti ufficiali quando manca un dato: per ora solo l'account fondatore (il server lo controlla comunque)
 try{Object.defineProperty(window,"ebCerca",{configurable:true,get:()=>document.documentElement.classList.contains("eb-admin")});}catch(e){}
 // v9.822 la tabella delle ore di un mercato, la stessa della scheda Stagionalita' (10b_stag_roma.js): prima dal sito (protetta con la chiave Premium), poi dal ramo dei dati
 //   (solo lo strumento d'assaggio). {ora:{tutti,"0".."6"}, dal, al} oppure null. La chiede web/agente/3z9zd_ore_e_tagli.js. DEBUG: await ebOreMercato("GDAXI.INDX")
 const ORE={};window.ebOreMercato=sym=>{if(!/^[A-Z0-9][A-Z0-9.-]{2,18}$/.test(String(sym)))return Promise.resolve(null);if(ORE[sym])return ORE[sym];const f=encodeURIComponent(sym)+".json",R=typeof EB_RAW!="undefined"?EB_RAW:"https://raw.githubusercontent.com/yahyaallouchi5-2025/EdgeValor/",buona=j=>j&&(j.ora&&j.ora.tutti||j.gsett)?j:null;   // v9.824 gli indici europei hanno solo i giorni (solo_giorni): la tabella vale lo stesso
  
  return ORE[sym]=fetch("../orari/"+f,{cache:"no-cache"}).then(r=>r.ok?r.json():null).then(j=>typeof premJ=="function"?premJ(j):j).then(buona).catch(()=>null).then(j=>j||fetch(R+"orari/pubblico/"+f).then(r=>r.ok?r.json():null).then(buona).catch(()=>null)).then(j=>{if(!j)delete ORE[sym];console.log("[EdgeValor] agente: tabella delle ore",sym,j?"arrivata":"non disponibile");return j;});};
 window.ebAgenteAvanzate=async(c,ms)=>{if(!window.ebAccount||!ebAccount.token)return {no:"accesso"};const st=new AbortController(),t=setTimeout(()=>st.abort(),ms||24000);let x=null;
  try{const tk=await ebAccount.token();if(!tk)return {no:"accesso"};x=c.gettone?{gettone:String(c.gettone),esito:String(c.esito)}:{d:String(c.d||"").slice(0,600),l:c.l=="en"?"en":"it",c:(c.c||[]).slice(-2).map(z=>String(z).slice(0,400)),n:(c.n||[]).slice(0,4).map(z=>({w:String(z.w).slice(0,40),k:String(z.k).slice(0,15)})),solo:c.solo?1:0,nuovo:c.nuovo?1:0};if(c.dossier&&!c.gettone){x.dossier=String(c.dossier).slice(0,16000);x.dialogo=(c.dialogo||[]).slice(-6).map(z=>({u:String(z.u||"").slice(0,300),a:String(z.a||"").slice(0,900)}));if(c.sbaglio)x.sbaglio=String(c.sbaglio).slice(0,600);if(c.svelto)x.svelto=1;if(c.rifai)x.rifai=String(c.rifai).slice(0,200);if(c.cerca)x.cerca=c.cerca==2?2:1;}if(c.giudica&&!c.gettone&&!c.dossier){x.giudica=String(c.giudica).slice(0,2600);if(c.redigi)x.redigi=1;if(c.fatti)x.fatti=String(c.fatti).slice(0,1800);}if(Array.isArray(c.duello)&&!c.gettone&&!c.dossier)x.duello=c.duello.slice(0,2).map(z=>String(z).slice(0,2600));if(c.figura&&!c.gettone&&!c.giudica&&!c.dossier){x.figura=String(c.figura).slice(0,1600);x.m=(c.m||[]).slice(0,8).map(z=>({k:String((z||{}).k||"").slice(0,15),n:String((z||{}).n||"").slice(0,40)}));}if(c.intera&&!c.gettone&&Array.isArray(c.s)){x.intera=1;x.s=c.s.slice(-3).map(z=>({q:String((z||{}).q||"").slice(0,300),r:String((z||{}).r||"").slice(0,360)}));}if(Array.isArray(c.verifica)&&!c.gettone)x.verifica=c.verifica.slice(0,5).map(z=>String(z).slice(0,300));if(Array.isArray(c.traduci)&&!c.gettone)x.traduci=c.traduci.slice(0,8).map(z=>String(z).slice(0,240)),c.domanda===1&&(x.domanda=1);if(c.modello)x.modello=String(c.modello).slice(0,12);if(window.ebAttesa&&!x.gettone&&!x.giudica&&!x.duello&&!x.traduci&&!x.verifica&&!x.intera&&!x.figura&&!x.solo&&ebAttesa.id())x.attesa=ebAttesa.id();   // v9.753: il controllo "risponde alla domanda?"; "modello" vale solo per il fondatore (esame)
      // v9.715: dati di mercato gia' misurati (7c_analista.js)
   const r=await fetch("https://cwwmqujccwzmqougtedh.supabase.co/functions/v1/agente-lettore",{method:"POST",signal:st.signal,headers:{Authorization:"Bearer "+tk,"Content-Type":"application/json"},body:JSON.stringify(x)});
   const j=await r.json().catch(()=>({}));return j&&(j.programma||j.risposta||j.no||j.ok||j.v!=null||Array.isArray(j.t)||typeof j.q=="string"||typeof j.g=="string")?j:{no:"guasto"};}catch(e){
   // v9.760 l'app era in secondo piano e il telefono ha chiuso la connessione: al ritorno si richiede una volta sola, con lo stesso codice (la risposta puo' essere gia' pronta)
   if(x&&x.attesa&&window.ebAttesa&&ebAttesa.uscito()&&!c.ripresa){clearTimeout(t);await ebAttesa.visibile();return ebAgenteAvanzate(Object.assign({},c,{ripresa:1}),60000);}return {no:"rete"};}finally{clearTimeout(t);}};
 // --- IL CORRETTORE DELLE FRASI (Ya, 31/12/2026: "Haiku fa una correzione sulle librerie in autonomia"): l'agente (web/agente/7f_correttore.js) manda qui solo
 //     modelli di frasi scritte da noi, con i valori di mercato. Mai la domanda, mai chi l'ha fatta. Le frasi corrette si leggono una volta al giorno e restano sul dispositivo;
 //     quelle gia' mandate non ripartono. Ogni guasto e' silenzioso: resta la frase di casa.
 window.ebAgenteFrasi=(function(){const K="ebAgenteFrasi",KV="ebAgenteFrasiViste",g=()=>new Date().toLocaleDateString("en-CA"),leggi=(k,x)=>{try{return JSON.parse(localStorage.getItem(k))||x;}catch(e){return x;}},scrivi=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}};
  let M=new Map(),letto="",fermo=0;const metti=L=>{M=new Map((Array.isArray(L)?L:[]).filter(x=>x&&typeof x.k=="string"&&typeof x.t=="string").map(x=>[x.k,x.t]));};
  const corta=s=>{let h=5381;for(let i=0;i<s.length;i++)h=(h*33^s.charCodeAt(i))>>>0;return h.toString(36)+s.length.toString(36);};
  function carica(){const o=g();if(letto==o)return;letto=o;const v=leggi(K,{});if(v.L)metti(v.L);if(v.g==o||!window.ebAccount||!ebAccount.rpc)return;ebAccount.rpc("agente_frasi").then(L=>{if(!Array.isArray(L))return;metti(L);scrivi(K,{g:o,L});}).catch(e=>console.info("[EdgeValor] agente: frasi corrette non lette",e.message));}
  async function controlla(l,F){if(Date.now()<fermo||!window.ebAccount||!ebAccount.token||!window.EB_FRASI)return;let V=leggi(KV,[]);if(!Array.isArray(V))V=[];const N=F.filter(x=>!V.includes(corta(EB_FRASI.firma(x.t,x.v,l)))).slice(0,6);if(!N.length)return;const tk=await ebAccount.token();if(!tk)return;
   const st=new AbortController(),t=setTimeout(()=>st.abort(),40000);try{const r=await fetch("https://cwwmqujccwzmqougtedh.supabase.co/functions/v1/agente-correttore",{method:"POST",signal:st.signal,headers:{Authorization:"Bearer "+tk,"Content-Type":"application/json"},body:JSON.stringify({l:l=="en"?"en":"it",f:N.map(x=>({t:x.t,v:x.v}))})}),j=await r.json().catch(()=>({}));
    if(j.no){fermo=Date.now()+36e5;return;}if(j.ok)scrivi(KV,V.concat(N.map(x=>corta(EB_FRASI.firma(x.t,x.v,l)))).slice(-600));(j.corrette||[]).forEach(x=>{if(x&&typeof x.k=="string"&&typeof x.t=="string")M.set(x.k,x.t);});}catch(e){fermo=Date.now()+6e5;}finally{clearTimeout(t);}}
  return {trova:k=>{carica();return M.get(k)||null;},controlla,quante:()=>M.size};})();
 const CODA="ebAgenteVoti",coda=v=>{try{if(v){localStorage.setItem(CODA,JSON.stringify(v.slice(-20)));return v;}const L0=JSON.parse(localStorage.getItem(CODA)||"[]");return Array.isArray(L0)?L0.filter(x=>x&&x.domanda):[];}catch(e){return [];}};
 const spedisci=d=>window.ebAccount&&ebAccount.rpc?ebAccount.rpc("agente_voto",{p_dati:d}):Promise.reject(new Error("senza account"));
 addEventListener("eb-agente-voto",e=>{const x=e.detail,d={};for(const k in x)if(x[k]!=null)d[k]=String(x[k]);d.versione=V;d.premium=String(!!EB_PREMIUM);
  spedisci(d).then(r=>console.info("[EdgeValor] agente: voto",d.voto,r&&r.ok?"arrivato":r)).catch(err=>{console.warn("[EdgeValor] agente: voto in coda",err.message);coda(coda().concat(d));});});
 setTimeout(async()=>{const n0=coda().length;if(!n0)return;const resto=[];for(let k=0;k<n0;k++){const L0=coda(),d=L0.shift();if(!d)break;coda(L0);await spedisci(d).catch(e=>{if(!/HTTP 4(00|09|22)/.test(e.message))resto.push(d);});}if(resto.length)coda(resto.concat(coda()));console.info("[EdgeValor] agente: voti in coda",n0,"rimasti",resto.length);},15000);
 // --- la nota del padrone di casa: a pagina ferma, poi a ogni cambio di scheda
 const ferma=f=>("requestIdleCallback" in window?requestIdleCallback(f,{timeout:4000}):setTimeout(f,1200));
 const mem=()=>{try{return JSON.parse(localStorage.getItem("ebAgente"))||{};}catch(e){return {};}},ricorda=o=>{try{localStorage.setItem("ebAgente",JSON.stringify(Object.assign(mem(),o)));}catch(e){}};
 // --- LA NOTA LEGGERA per chi non ha mai aperto l'agente. La prima volta si presenta; nei giorni dopo dice chi comprano e chi vendono di piu'
 //     i grandi investitori (D.assets, dato aperto a tutti). Una al giorno, al massimo 4: poi silenzio.
 const oggi=()=>new Date().toLocaleDateString("en-CA"),x5=t=>String(t).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[c]);
 function leggera(){const m=mem();if(m.nd==oggi()||(m.nq||0)>=4||document.querySelector(".cmodal:not([hidden]),.tginv,.ebvoto,.nvchat,.nvguida,.agnota,.ptmod")||h.classList.contains("sideon"))return;
  let t=L("Benvenuto. Sono l'<b>Agente EdgeValor</b>: ti spiego ogni dato e ti porto dove serve.","Welcome. I am the <b>EdgeValor Agent</b>: I explain every figure and take you where you need to go."),S=[L("Da dove inizio?","Where do I start?"),L("Spiegami questa pagina","Explain this page")];
  if(m.nq){const A=Object.values(D.assets||{}).filter(a=>a&&a.score!=null&&!a.composite&&a.key!="USD").sort((a,b)=>b.score-a.score),a=A[0],z=A[A.length-1];if(!a||!z||a.score<15||z.score>-15)return;const nome=k=>x5(typeof nomeS=="function"?nomeS(k):EN?k.name:k.it||k.name),na=nome(a),nz=nome(z);
   t=L(`I grandi investitori comprano soprattutto <b class="su">${na}</b> e vendono <b class="giu">${nz}</b>.`,`Large investors are mostly buying <b class="su">${na}</b> and selling <b class="giu">${nz}</b>.`);S=[L("Cosa comprano i grandi investitori?","What are large investors buying?")];}
  ricorda({nd:oggi(),nq:(m.nq||0)+1});const d=document.createElement("div");d.className="agnota";d.setAttribute("role","status");
  d.innerHTML=`${EV}<div><p>${t}</p><div class="agnb">${S.map(s=>`<button type="button">${x5(s)}</button>`).join("")}</div></div><button type="button" class="agx-b" data-x aria-label="${L("Chiudi","Close")}"><svg class="agi" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`;
  let fine=0;const via=()=>{clearTimeout(fine);d.classList.remove("on");setTimeout(()=>d.remove(),240);},conto=ms=>{clearTimeout(fine);fine=setTimeout(via,ms);};
  d.onclick=e=>{if(e.target.closest("[data-x]")){via();return;}const b=e.target.closest(".agnb button");apri(b?b.textContent:undefined);};d.onpointerenter=()=>{clearTimeout(fine);prepara().catch(()=>{});};d.onpointerleave=()=>conto(6000);
  document.body.appendChild(d);requestAnimationFrame(()=>d.classList.add("on"));conto(14000);console.info("[EdgeValor] agente: nota leggera",(m.nq||0)+1);}
 let att=0;const parla=(ms)=>{clearTimeout(att);if(mem().muto)return;att=setTimeout(()=>ferma(()=>{if(document.hidden||ko>=3||h.classList.contains("senzaccesso")||window.ebAgente&&ebAgente.aperto&&ebAgente.aperto())return;const m=mem();
  if(!m.v&&!m.ap){try{leggera();}catch(e){console.info("[EdgeValor] agente: nota leggera",e.message);}return;}                                                       // mai aperto: nessun file scaricato
  prepara().then(()=>window.ebAgente&&ebAgente.scheda&&ebAgente.scheda()).catch(e=>console.info("[EdgeValor] agente: nota non pronta",e.message));}),ms);};
 // v9.753 aperta la pagina di un'azione, l'agente si prepara da solo: il messaggio sulla notizia recente (web/agente/5_volto.js, suTitolo) compare anche a chi non l'ha ancora usato
 addEventListener("eb-titolo",()=>{if(mem().muto||ko>=3||h.classList.contains("senzaccesso")||window.ebAgente)return;setTimeout(()=>ferma(()=>{if(document.querySelector(".azdett.on"))prepara().catch(e=>console.info("[EdgeValor] agente: titolo, non pronto",e.message));}),1500);});
 parla(5000);const nav=document.querySelector(".wrap")||document.body;
 new MutationObserver(M=>{if(M.some(m=>m.target.tagName=="SECTION"&&m.target.parentElement==nav))parla(2500);}).observe(nav,{attributes:true,attributeFilter:["class"],subtree:true});
 }
})();}catch(e){console.warn("[EdgeValor] agente:",e);}
