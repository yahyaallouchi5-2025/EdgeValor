/* ==========================================================================
   01_base.js - PRIMO dei file della pagina (web/js/, uniti in ordine di nome da pagina.py in un solo script)
   --------------------------------------------------------------------------
   Qui: aiuti comuni, protezione anti-crollo, etichette (i). Ogni altro file disegna UNA scheda:
     02_stato  03_navigazione  04_dashboard  05_forex  06_strumenti  07_macro  09_correlazioni
     10_stagionalita  11_guida  12_grafico  13_verifica  14_registro  20_manutenzione  21_portafogli
     22_azioni  23_vetrina_top5  24_pattern  (+ consenso legale e feedback: vedi i file 25_ e 26_)
   Un errore in una scheda resta chiuso nel suo try/catch: le altre schede continuano a funzionare.
   I dati arrivano da Python nella costante D (vedi index.html):
     D.meta      impostazioni e ora di aggiornamento      D.sources   stato di ogni fonte
     D.assets    ogni strumento (punteggi, COT, mercato)   D.pairs     coppie di valute
     D.market    driver di mercato                         D.corr_px   correlazioni dei prezzi
     D.fed       liquidita' Fed                            D.corr      matrice delle correlazioni
   Ogni sezione qui sotto riempie un pezzo di pagina (gli id corrispondono a quelli di index.html).
   Si usano "template literal" `...${valore}...` per costruire l'HTML.
   DEBUG: F12 -> Console. Scrivi D per vedere i dati, D.assets.EUR per un singolo strumento.
          Un errore in rosso nella Console indica file e riga del problema.
   ========================================================================== */
// v7.59 NOME DEL SITO AUTOMATICO: sul sito vero e' la prima cartella dell'indirizzo (utente.github.io/<nome>/...),
//   cosi' rinominare il repository non rompe i dati in tempo reale. In locale (prove) si usa il nome attuale.
// v7.82 DOMINIO PROPRIO: con edgevalor.com l'indirizzo non contiene piu' il nome del repository,
//   quindi fuori da github.io si usa il nome fisso del repository "EdgeValor" (dati live) e la home del dominio.
const EB_GH=(()=>{try{return location.hostname.endsWith("github.io");}catch(e){return false;}})();
const EB_REPO=(()=>{try{return EB_GH&&location.pathname.split("/")[1]||"EdgeValor";}catch(e){return "EdgeValor";}})();
const EB_RAW="https://raw.githubusercontent.com/yahyaallouchi5-2025/"+EB_REPO+"/";   // file dei rami live e pattern
/* v9.634 COPIA DI RISERVA DEI DATI (Ya, 26/12/2026: grafico su TradingView, Stagionalita' vuota, "sempre le stesse anomalie").
   CAUSA DI FONDO, letta nel Registro anomalie del server: il servizio che ospita i file dei rami (raw.githubusercontent.com)
   ogni tanto non risponde per decine di secondi ("Candele giornaliere di SPY.US non lette", "Indice della stagionalita'
   oraria non leggibile": il 26/12 alle 12:13 e alle 13:13, anche dopo i 2 nuovi tentativi della sorveglianza). Chi apriva
   una scheda in quel momento restava senza dati.
   RIMEDIO IN UN PUNTO SOLO, per tutte le schede: ogni LETTURA dei rami "orari", "azioni" e "storico" che non riesce (rete,
   errore del server o file non trovato) viene rifatta sulla seconda rete che distribuisce gli stessi file (jsDelivr).
   La copia puo' essere indietro di qualche ora: per candele giornaliere, stagionalita' e bilanci va bene; il ramo "live"
   (prezzi di adesso) NON la usa mai, perche' un prezzo vecchio mostrato come attuale sarebbe sbagliato.
   Ogni uso della riserva lascia una riga nel Registro anomalie (una per sessione e per ramo): si vede quanto spesso serve. */
// v9.641 matchMedia SEMPRE UTILIZZABILE (Registro anomalie, 26/12/2026: "null is not an object (evaluating
//   'matchMedia("(max-width:640px)").matches')" nella Stagionalita'): in alcuni browser, con la pagina non ancora visibile,
//   matchMedia restituisce null e la scheda si fermava. Qui, una volta per tutte le schede: se non risponde vale "no".
(function(){if(typeof window=="undefined"||window.__ebMM)return;window.__ebMM=true;const vera=window.matchMedia&&window.matchMedia.bind(window);
 window.matchMedia=function(q){let m=null;try{m=vera?vera(q):null;}catch(e){}
  return m||{matches:false,media:q,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}};};})();
const EB_RISERVA="https://cdn.jsdelivr.net/gh/yahyaallouchi5-2025/"+EB_REPO+"@";
(function(){if(typeof window=="undefined"||!window.fetch||window.__ebRiserva)return;window.__ebRiserva=true;
 const vera=window.fetch.bind(window),detto={};
 window.fetch=function(u,o){const s=typeof u=="string"?u:(u&&u.url)||"";
  if(!s.startsWith(EB_RAW)||(o&&o.method&&o.method!="GET"))return vera(u,o);
  const resto=s.slice(EB_RAW.length),ramo=resto.split("/")[0];
  // v9.800 (quarta ispezione, punto 13) "troppe richieste" (HTTP 429) sui rami senza copia di riserva (prezzi e notizie di adesso): una sola
  //   seconda lettura dopo 4 secondi. Se e' ancora occupato la scheda tiene l'ultimo dato e riprova al suo giro, come prima
  if(/^(live|anomalie)$/.test(ramo))return vera(u,o).then(r=>r.status!=429?r:new Promise(f=>setTimeout(f,4000)).then(()=>vera(u,o)));
  if(!/^(orari|azioni|storico|pattern)$/.test(ramo))return vera(u,o);   // v9.635 anche "pattern" (calcolato una volta al giorno)
  const riserva=mot=>{const f=resto.split("?")[0];console.warn("[EdgeValor] dati: lettura mancata ("+mot+"), provo la copia di riserva:",f);
   if(!detto[ramo]&&mot!="HTTP 404"){detto[ramo]=1;try{window.ebErrore&&ebErrore("Dati: usata la copia di riserva",ramo+" - "+mot+" - "+f);}catch(_){}}
   // la riserva dice al browser di tenere il file 7 giorni: con l'ora nel nome ogni ora e' una lettura nuova (mai un file di giorni fa)
   return vera(EB_RISERVA+resto+(resto.indexOf("?")<0?"?":"&")+"r="+Math.floor(Date.now()/36e5),o);};
  return vera(u,o).then(r=>r.ok?r:riserva("HTTP "+r.status).then(r2=>r2.ok?r2:r,()=>r),e=>riserva("rete").catch(()=>{throw e;}));};})();
/* v9.568 LETTORE UNICO DEI FILE CONDIVISI. Prima lo stesso file era chiesto da piu' punti, ognuno col suo orologio
   (live.json da 4 punti, elenco aziende da 4, top.json da 2). Ora: una richiesta sola per volta e una copia tenuta per
   il tempo giusto del dato. TEMPI in un posto solo:
     vivo   55 s   prezzi del giro live (il giro di lettura e' ogni 60 s, quindi ogni giro prende il file nuovo)
     elenco 10 min elenco aziende e vetrina (cambiano una volta al giorno)
   Ogni lettore riceve una copia sua (JSON.parse dal testo): nessuno puo' sporcare i dati dell'altro.
   DEBUG (F12): ebLeggi.stato() = richieste fatte e risparmiate per file. */
const EB_TEMPI={vivo:55e3,elenco:6e5};
const ebLeggi=(()=>{const M={},C={};
 const f=(url,ttl)=>{const m=M[url],c=C[url]||(C[url]={chieste:0,risparmiate:0});
  if(m&&Date.now()-m.t<ttl){c.risparmiate++;return m.p.then(JSON.parse);}
  c.chieste++;const vivo=ttl<=EB_TEMPI.vivo;
  const p=fetch(vivo?url+"?t="+Date.now():url,{cache:vivo?"no-store":"no-cache"}).then(r=>{if(!r.ok)throw new Error("HTTP "+r.status);return r.text();});
  M[url]={t:Date.now(),p};p.catch(()=>{if(M[url]&&M[url].p===p)delete M[url];});            // errore: la prossima richiesta riprova
  return p.then(JSON.parse);};
 f.stato=()=>JSON.parse(JSON.stringify(C));return f;})();
const ebVivo=()=>ebLeggi(EB_RAW+"live/live.json",EB_TEMPI.vivo),ebElencoAz=()=>ebLeggi("../azioni/indice.json",EB_TEMPI.elenco);
// v9.800 che cosa fa ogni azienda, in una o due frasi ({ticker: testo}, cot_radar/chi_sono.py): aperto a tutti, lo legge l'Agente (3z9t_identita.js)
// v9.801 chiusure con cedole e dividendi compresi (cot_radar/rettificate.py): {data:[...], chiusura:[...]} oppure null. Ticker come SPY, TLT, EEM
// v9.831 la cartella sta accanto alla pagina (terminale/rett/): con "../rett/" il sito rispondeva 404 e si tornava in silenzio ai prezzi senza cedole. Un file che manca ora finisce nel Registro anomalie
const ebRettNo=(t,e)=>{console.warn("[EdgeValor] chiusure con cedole non lette:",t,e||"");try{window.ebErrore&&ebErrore("Chiusure con cedole e dividendi: "+t,e instanceof Error?e:new Error("file rett/"+t+".json non letto"));}catch(_){}return null;};
// v9.832 debito non dichiarato non vuol dire zero debiti (Ford, GM, banche): nei file gia' scritti il debito netto era solo la cassa col meno. Stessa regola di fondamentali.debito_netto
window.ebBilOk=b=>{((b&&b.anni)||[]).forEach(y=>{if(y&&y.debito==null&&y.dn!=null&&!(y.attivo!=null&&y.pn!=null&&y.cassa!=null&&y.attivo-y.pn<=y.cassa))y.dn=null;});return window.ebRicaviOk?ebRicaviOk(b):b;};
// v9.836 (ispezione del 02/01/2027) RICAVI CHE NON TORNANO: negativi o sotto l'utile dello stesso periodo (banche lette dalla sola voce
//   commissioni, assicurazioni e holding con le variazioni di valore dentro). Quel periodo resta senza ricavi e la crescita non si
//   calcola: margine e crescita su quei numeri sarebbero inventati. Il motore fa lo stesso controllo (fondamentali.py, torna()).
window.ebRicaviOk=b=>{if(!b)return b;let no=0;for(const y of ((b.anni||[]).concat(b.trim||[])))if(y&&y.ricavi!=null&&(!(y.ricavi>0)||y.utile!=null&&y.utile>y.ricavi)){y.ricavi=null;no++;}
 if((b.anni||[]).slice(-5).some(y=>y&&y.ricavi==null))b.crescita=null;if(no)console.info("[EdgeValor] bilancio: ricavi non coerenti in",no,"periodi",b.t||"");return b;};
window.ebRett=t=>ebLeggi("rett/"+t+".json",EB_TEMPI.elenco).then(j=>{if(!j||!j.p||!j.p.length)return ebRettNo(t);if(!j._r){let g=Date.parse(j.d0+"T00:00:00Z");j._r={data:j.g.map(x=>{g+=x*864e5;return new Date(g).toISOString().slice(0,10);}),chiusura:j.p};}return j._r;}).catch(e=>ebRettNo(t,e));
window.ebChiSono=(l,che)=>ebLeggi("../azioni/chi_sono_"+(che=="soldi"?"soldi_":"")+(l=="en"?"en":"it")+".json",EB_TEMPI.elenco);   // che="soldi": da dove arrivano gli incassi
/* v9.568 RISULTATO DEL MESE: UN SOLO CALCOLO. La Dashboard mostrava l'ultima chiusura (+0,9%), Portafogli ci sommava la
   giornata di oggi (+0,7%). Ora entrambe chiamano questa funzione. p = profilo di D.port; rende null se il mese non e'
   partito, altrimenti {v: risultato del mese in %, oggi: variazione di oggi o null, t: ora dell'ultimo prezzo}.
   Oggi = somma di peso x variazione dalla chiusura di ieri (prezzi Xetra in euro, liquidita' = 0); si aggiunge solo se la
   seduta non e' gia' nella chiusura e se i prezzi coprono almeno meta' del portafoglio. */
window.ebMeseOra=p=>{const c=p&&p.corrente,L=window.ebLive;if(!c||c.attesa||typeof c.r!="number")return null;
 const base={v:c.r,oggi:null,t:0};if(!L||!L.ue||!Array.isArray(p.composizione))return base;
 let r=0,w=0,t=0;p.composizione.forEach(x=>{const v=L.ue[x.k]||(x.k=="AZ"&&L.ue.SP500);if(x.k=="CASH")w+=x.peso;
  else if(v&&v.p&&v.prev){r+=x.peso/100*(v.p/v.prev-1)*100;w+=x.peso;t=Math.max(t,v.t||0);}});
 const g=t?new Date(t*1000).toISOString().slice(0,10):null;if(!g||g<=c.al||w<50)return base;
 return {v:((1+c.r/100)*(1+r/100)-1)*100,oggi:r,t};};
const EB_SITO=EB_GH?"https://yahyaallouchi5-2025.github.io/"+EB_REPO+"/":"https://edgevalor.com/";   // pagina di presentazione
const EB_TRUSTPILOT="https://www.trustpilot.com/evaluate/edgevalor.com";   // v8.29 pagina per scrivere una recensione
// v7.63 ORA DI ROMA per tutto il sito: data, mese, giorno della settimana e ora di Roma, qualunque sia il fuso del
// dispositivo (un utente all'estero vede comunque il "mese corrente" italiano). L'ora legale e' gestita da Intl.
// Restituisce {a: anno, m: mese 0-11, g: giorno, wd: giorno della settimana 0=lunedi', h: ora 0-23}.
function oggiRoma(d){const p={};new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Rome",year:"numeric",month:"2-digit",day:"2-digit",
  weekday:"short",hour:"2-digit",hourCycle:"h23"}).formatToParts(d||new Date()).forEach(x=>p[x.type]=x.value);
 return {a:+p.year,m:+p.month-1,g:+p.day,wd:["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].indexOf(p.weekday),h:+p.hour};}

const M=D.meta;            // impostazioni (pesi, soglie, ora di aggiornamento)

const COL={"STRONG BUY":"var(--sb)","BUY":"var(--b)","NEUTRO":"var(--n)","SELL":"var(--s)","STRONG SELL":"var(--ss)"};
const fmt=n=>{if(n==null||isNaN(n))return"n/d";const r=Math.round(n);return(r>0?"+":"")+(r==0?0:r).toLocaleString(EB_LOC,{useGrouping:"always"});};
// v9.579 numero scritto da una persona -> valore, in tutte e due le lingue ("1,1286" "1.1286" "4.550" "4,550.5" "12.345,6").
//   Con due separatori decide l'ultimo; con uno solo seguito da 3 cifre puo' essere migliaia o decimali: "rif" (il prezzo di
//   adesso) sceglie il valore piu' vicino, senza rif vale l'uso della lingua. Prima in inglese 1.1286 diventava 11286.
//   DEBUG: F12 -> Console -> ebNumero("1.128",1.12)
function ebNumero(t,rif){let s=String(t==null?"":t).replace(/[\s\u00a0'’]/g,"");if(!/^[+-]?[\d.,]+$/.test(s))return null;
 const p=s.lastIndexOf("."),c=s.lastIndexOf(","),n=x=>{const v=parseFloat(x);return isFinite(v)?v:null;};
 if(p>=0&&c>=0){const mig=p>c?/,/g:/\./g;return n(s.replace(mig,"").replace(",","."));}
 if(p<0&&c<0)return n(s);const k=p>=0?".":",",pz=s.split(k);
 if(pz.length>2)return n(pz.join(""));const dec=n(pz.join(".")),mig=n(pz.join(""));if(pz[1].length!=3||/^[+-]?0?$/.test(pz[0]))return dec;
 if(rif>0&&dec>0&&mig>0)return Math.abs(Math.log(dec/rif))<=Math.abs(Math.log(mig/rif))?dec:mig;
 return k==(EB_LOC=="en-US"?",":".")?mig:dec;}
// v9.607 (Ya, 25/12/2026: "Neutra -0,0%") valore che arrotondato a d decimali vale zero -> 0 esatto: niente "-0,0%" o "+0,0%",
//   ne' verde o rosso su uno zero. Da usare in ogni funzione che scrive un numero con il segno.
const ebZ=(n,d=2)=>n==null||isNaN(n)?n:+Math.abs(n).toFixed(d)===0?0:n;
const fx=(n,d=2)=>n==null||isNaN(n)?"n/d":ebZ(n,d).toLocaleString(EB_LOC,{minimumFractionDigits:d,maximumFractionDigits:d,useGrouping:"always"});
const sg=(n,d=2)=>{n=ebZ(n,d);return n==null||isNaN(n)?"n/d":(n>0?"+":"")+fx(n,d);};
/* v9.82 MAI "n/d" IN PAGINA (Ya, 28/11/2026: "non voglio piu' vederlo in nessun dato, nessuna scheda: al massimo mi
   arriva l'anomalia"). Un solo punto per tutto il terminale: ogni "n/d" scritto da qualunque scheda (anche dai dati del
   server) diventa un trattino discreto "‒" (U+2012, usato SOLO per i dati mancanti). Il controllo visivo automatico
   (cot_radar/controllo_visivo.py) cerca proprio questo segno e manda l'anomalia al fondatore con il nome della card.
   DEBUG: F12 -> Console -> document.body.innerText.includes("‒") */
(function(){const RE=/(^|[^A-Za-z])n\/d(?![A-Za-z])/g,ND="$1‒";
 const fix=t=>{if(t.nodeValue&&t.nodeValue.indexOf("n/d")>=0)t.nodeValue=t.nodeValue.replace(RE,ND);};
 const giro=r=>{if(!r)return;if(r.nodeType==3)return fix(r);if(r.nodeType!=1||r.closest&&r.closest("script,style,textarea"))return;
  const w=document.createTreeWalker(r,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode())fix(n);};
 const via=()=>{giro(document.body);new MutationObserver(ms=>{for(const m of ms){if(m.type=="characterData")fix(m.target);else m.addedNodes.forEach(giro);}})
  .observe(document.body,{childList:true,subtree:true,characterData:true});};
 if(document.body)via();else document.addEventListener("DOMContentLoaded",via);})();
const c2=v=>{const t=v.toFixed(2);return t=="-0.00"?"0.00":t;};const c1=v=>{const t=v.toFixed(1);return t=="-0.0"?"0.0":t;};
const verb=s=>s>=20?["COMPRANO","up","▲"]:s<=-20?["VENDONO","down","▼"]:["neutri","flat","■"];
// v7.42 ETICHETTE DI POSIZIONAMENTO: nei dati restano BUY/SELL (cosi' regole e registro non cambiano), in pagina si
//   legge il POSIZIONAMENTO degli speculatori. Motivo (scheda Verifica): dal 1987 questi segnali non hanno mostrato
//   un vantaggio misurabile (48% di esiti giusti a 4 settimane), quindi sono contesto e non un'indicazione operativa.
const ETI={"STRONG BUY":"PRESSIONE AL RIALZO","BUY":"RIALZO","NEUTRO":"NEUTRO","SELL":"RIBASSO","STRONG SELL":"PRESSIONE AL RIBASSO"};
const eti=l=>ETI[l]||l;
const ETI_NOTA="Etichetta dal punteggio finale (COT e mercato), da −100 a +100";
// v7.43 AVVISO EDUCATIVO: una riga breve nelle schede con importi, quote o selezioni (Portafogli, Azionario, test del
//   profilo). v8.00: tolto su richiesta (resta a fondo pagina e nelle condizioni d'uso accettate all'accesso).
const avvisoEdu=()=>"";const _avvisoEduVecchio=()=>`<p class="avedu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.01"/></svg><span><b>Solo a scopo educativo</b>, non &egrave; consulenza finanziaria. Puoi perdere il capitale, anche comprando a contanti senza leva.</span><a href="../legale/#rischi" target="_blank" rel="noopener">Rischi</a></p>`;
// v9.107b (Ya, 30/11/2026: "Affollato" non si capiva, "Posizioni estreme" troppo generico) posizione degli speculatori al
//   record degli ultimi 3 anni (COT Index >=95 comprando o <=5 vendendo, cot_radar/config.py CROWD_HI/LO): l'etichetta dice
//   QUALE record. idx = COT Index del mercato (0-100). DEBUG: recordCOT(95) -> "Acquisti record (3 anni)"
const recordCOT=idx=>idx!=null&&idx<50?"Vendite record (3 anni)":"Acquisti record (3 anni)";
const RECORD_NOTA="COT Index a 95 o più (acquisti) o a 5 o meno (vendite): posizione più estrema degli ultimi 3 anni. Rischio di inversione più alto.";
const badge=l=>`<span class="badge" style="--bc:${COL[l]}" title="${ETI_NOTA}">${eti(l)}</span>`;   // pillola: bordo e testo nel colore del segnale
const pos=s=>Math.max(0,Math.min(100,(s+100)/2));
// v9.562 nomi italiani con gli accenti veri: i dati li portano con l'apostrofo ("Caffe'" -> "Caffè"). Si corregge qui una
//   volta sola, cosi' ogni scheda che legge a.it mostra il nome giusto. DEBUG: D.assets.COFFEE.it -> "Caffè"
try{let n=0;Object.values(D.assets||{}).forEach(a=>{if(!a.it)return;const v=String(a.it).replace(/([aeiou])'(?=\)|$)/g,(m,c)=>({a:"à",e:"è",i:"ì",o:"ò",u:"ù"}[c]));if(v!=a.it){a.it=v;n++;}});
 if(n)console.log("[EdgeValor] nomi dei mercati: accenti corretti su "+n+" nomi");}catch(e){console.warn("[EdgeValor] nomi dei mercati: accenti non corretti",e);}
// nome di un mercato dalla sigla, nella lingua del terminale. DEBUG: nm("GOLD") -> "Oro" (in inglese "Gold")
const nm=k=>{const a=D.assets[k]||{};return (typeof EB_LANG!="undefined"&&EB_LANG=="en")?(a.name||k):(a.it||a.name||k);};
const esc=t=>String(t).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;"}[c]));   // v9.700 anche le virgolette: esc si usa pure dentro gli attributi
const lab=s=>Math.abs(s)>=M.strong?(s>0?"STRONG BUY":"STRONG SELL"):Math.abs(s)>=M.normal?(s>0?"BUY":"SELL"):"NEUTRO";
const $=id=>document.getElementById(id);


/* ---------- aiuti comuni a piu' sezioni ---------- */
const SEC=D.sectors,byS={};Object.values(D.assets).forEach(a=>{if(a.key!="USD")(byS[a.group]=byS[a.group]||[]).push(a);});
const NOTE={"Tassi USA":"Futures sui titoli di Stato: COMPRARE = scommettere su tassi in calo.","VIX":"Sul VIX comprare = aspettarsi piu' volatilita'."};
/* v7.28 SCALA UNICA 0-100 della forza (punteggio dell'Azionario, vetrina, PDF): stesse soglie e stessi colori ovunque.
   Forte da 65 in su, Debole sotto 35, Neutro in mezzo (soglie simmetriche attorno a 50 = titolo nella media).
   Restituisce [classe CSS, etichetta] oppure null se il dato manca. DEBUG: forzaLiv(70) -> ["f","Forte"] */
const FORZA_SOGLIE=[65,35];
const forzaLiv=v=>v==null||isNaN(v)?null:v>=FORZA_SOGLIE[0]?["f","Forte"]:v>=FORZA_SOGLIE[1]?["n","Neutro"]:["d","Debole"];
/* ANELLO del punteggio: il numero e' l'intensita' (0-100, senza segno), il colore la direzione
   (verde = acquisto, rosso = vendita, grigio = neutro). L'arco pieno = punteggio 100. */
const anello=s=>{const v=Math.min(100,Math.abs(Math.round(s||0))),r=24,c=2*Math.PI*r,
 col=s>=M.normal?"var(--b)":s<=-M.normal?"var(--s)":"var(--n)";
 return `<div class="anello" title="Punteggio finale ${fmt(s)} (intensita' ${v}/100)"><svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="${r}" class="fondo"/>`+
  `<circle cx="30" cy="30" r="${r}" class="arco" style="stroke:${col}" stroke-dasharray="${(c*v/100).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 30 30)"/></svg><b>${v}</b><small>/100</small></div>`;};
const meter=s=>`<div class="meter"><i style="left:${pos(s)}%"></i></div><div class="scale"><span>-100 vendi</span><span>finale <b style="color:var(--ink)">${fmt(s)}</b></span><span>compra +100</span></div>`;
function fd(s){if(!s)return"";const m=["gen","feb","mar","apr","mag","giu","lug","ago","set","ott","nov","dic"];if(s.length==7)return m[+s.slice(5,7)-1]+" "+s.slice(0,4);return s.slice(8,10)+"/"+s.slice(5,7)+"/"+s.slice(0,4);}

/* ---------- PROTEZIONE ANTI-CROLLO ----------
   Ogni sezione qui sotto e' racchiusa in try { ... } catch: se una sezione ha un errore (bug o dati strani)
   al suo posto compare un riquadro "Sezione non disponibile" e TUTTE le altre continuano a funzionare.
   Gli errori imprevisti (anche dentro i clic) mostrano un avviso rosso in alto invece di una pagina bianca.
   DEBUG: F12 -> Console: ogni errore e' stampato con il nome della sezione. window.__errori li elenca tutti. */
window.__errori=[];
/* v9.56 ERRORI DEL TERMINALE NEL REGISTRO ANOMALIE (Ya: "collega sempre al log di anomalie"): quando una sezione si
   rompe per un visitatore, la pagina lo segnala al database (public.segnala_errore: solo nome della sezione e testo
   dell'errore, niente dati personali). La sorveglianza oraria lo legge e, se si ripete, apre l'anomalia (email a Ya).
   Al massimo 5 segnalazioni per pagina e mai due uguali; mai dalla pagina aperta in locale. */
window.ebErrore=(function(){let n=0;const visti=new Set();
 return function(sezione,e){try{
  if(location.protocol=="file:"||!/(^|\.)edgevalor\.com$|github\.io$/.test(location.hostname))return;
  const msg=String(e&&e.message||e||"").replace(/\s+/g," ").slice(0,300),k=sezione+"|"+msg;
  if(visti.has(k)||++n>5)return;visti.add(k);
  fetch("https://cwwmqujccwzmqougtedh.supabase.co/rest/v1/rpc/segnala_errore",{method:"POST",keepalive:true,
   headers:{apikey:"sb_publishable_dACPf8QgDBCygllXsPKOHw_phFdDH-X","Content-Type":"application/json"},
   body:JSON.stringify({p_sezione:String(sezione||"").slice(0,60),p_messaggio:msg})}).catch(()=>{});
 }catch(_){}};})();
function fail(sezione,contenitore,e){
 window.__errori.push({sezione,errore:String(e&&e.stack||e)});
 try{window.ebErrore(sezione,e);}catch(_){}
 try{window.ebStat&&ebStat.ev("errore",{sezione:sezione});}catch(_){}   // statistiche: quali sezioni si rompono ai visitatori
 console.error("[EdgeValor] sezione '"+sezione+"' non disponibile:",e);
 const box=`<div class="alert red"><b>Sezione "${sezione}" non disponibile.</b> Errore: ${esc(e&&e.message||e)}. Le altre sezioni funzionano normalmente.</div>`;
 const el=contenitore&&document.getElementById(contenitore);
 if(el)el.insertAdjacentHTML("afterbegin",box);else{const a=document.getElementById("alerts");if(a)a.insertAdjacentHTML("beforeend",box);}
}
function bannerErrore(msg){const a=document.getElementById("alerts");if(a&&!a.querySelector(".js-err"))a.insertAdjacentHTML("afterbegin",`<div class="alert red js-err"><b>Errore imprevisto nella pagina:</b> ${esc(msg)}. Ricarica la pagina.</div>`);}
/* "ResizeObserver loop..." e' un avviso innocuo del browser (zoom, rotazione dello schermo): non e' un errore della pagina */
window.addEventListener("error",ev=>{if(/ResizeObserver loop/i.test(ev.message||""))return;
 window.__errori.push({sezione:"pagina",errore:String(ev.message)});bannerErrore(ev.message);});
/* ---------- ETICHETTE INFORMATIVE (i) ----------
   Le spiegazioni lunghe (<p class="sub"> subito dopo un titolo <h2>, e le note tra parentesi dei sottotitoli
   <h3 class="vft"> della Verifica) restano nascoste: accanto al titolo compare
   un pulsante "i" che le apre e chiude. La pagina resta pulita e i comandi si notano subito.
   Vale per tutte le schede, anche per quelle ridisegnate dopo un clic (MutationObserver). Una spiegazione aperta
   resta aperta quando la sua sezione si ridisegna (es. cambio di strumento): la ricordiamo per titolo in infoAperte.
   DEBUG: se un titolo non ha la "i", controlla che il paragrafo abbia class="sub" e venga SUBITO dopo l'<h2>. */
const infoAperte=new Set();
function etichetteInfo(root){
 // sottotitoli delle schede di Verifica: "Titolo <span class=small>(spiegazione)</span>" -> titolo pulito + paragrafo
 root.querySelectorAll("h3.vft>span.small").forEach(sp=>{const h=sp.parentNode,t=sp.textContent.trim().replace(/^\(|\)$/g,"");
  // v9.253 (Ya, 05/12/2026: "una i che mostra 65 titoli e' inutile"): un conteggio o un'etichetta breve resta accanto
  // al titolo, in grigio; la (i) solo per una spiegazione vera (frase con piu' di 32 caratteri)
  if((t.length<=32||/^[\d.]+ titoli/.test(t))&&!/[:=]/.test(t)){sp.className="vftn";sp.textContent=t;return;}
  sp.remove();const p=document.createElement("p");p.className="sub";p.textContent=t.charAt(0).toUpperCase()+t.slice(1)+".";
  h.after(p);});
 root.querySelectorAll("p.sub:not(.infotesto)").forEach(p=>{const h=p.previousElementSibling;
  if(!h||!(h.tagName=="H2"||h.matches("h3.vft")))return;
  const k=h.textContent.trim(),ap=infoAperte.has(k);
  p.classList.add("infotesto");p.classList.toggle("aperta",ap);
  const b=document.createElement("button");
  Object.assign(b,{type:"button",className:"info",textContent:"i",title:"Spiegazione"});
  b.dataset.k=k;b.setAttribute("aria-label","Mostra o nascondi la spiegazione");b.setAttribute("aria-expanded",ap);
  h.appendChild(b);});}
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("button.info");if(!b)return;
 const p=b.dataset.apri?document.getElementById(b.dataset.apri):b.closest("h2,h3")&&b.closest("h2,h3").nextElementSibling;if(!p||!p.classList.contains("infotesto"))return;
 const ap=p.classList.toggle("aperta");b.setAttribute("aria-expanded",ap);
 if(ap)infoAperte.add(b.dataset.k);else infoAperte.delete(b.dataset.k);});
(()=>{const w=document.querySelector(".wrap");if(!w)return;etichetteInfo(w);
 new MutationObserver(()=>etichetteInfo(w)).observe(w,{childList:true,subtree:true});})();
/* v7.94 AGGIORNAMENTO AUTOMATICO E SILENZIOSO (prima: banner "E' disponibile una versione piu' recente" + "Aggiorna").
   Ogni 10 minuti si legge stato.json "fresco": se il sito ha dati piu' recenti di questa pagina, si ricarica DA SOLO
   nel momento giusto, senza disturbare:
     - subito, se la pagina non e' in vista (altra scheda del browser, telefono bloccato);
     - altrimenti appena l'utente e' fermo da 2 minuti (nessun tocco, tasto o scorrimento) e non ha nulla di aperto
       (finestre, campi in cui sta scrivendo).
   Dopo la ricarica si torna nella STESSA scheda e alla STESSA altezza (sessionStorage "ebRitorno").
   Solo sul sito (http/https), non sul file aperto dal PC. DEBUG: F12 -> Console: window.__nuovaVersione */
let fermoDa=Date.now();
["pointerdown","keydown","scroll","touchstart"].forEach(e=>addEventListener(e,()=>{fermoDa=Date.now();},{passive:true}));
function occupato(){const a=document.activeElement,ag=document.getElementById("ag");
 // v9.794 (ispezione 1/1/2027) l'Agente: mentre prepara una risposta non si ricarica mai, nemmeno a pagina nascosta. Con la chat aperta si aspetta che sia ferma da 15 minuti
 if(ag&&(ag.classList.contains("pensa")||!ag.hidden&&Date.now()-fermoDa<9e5))return true;
 // v9.423 (Ya: "se sto analizzando un asset e il refresh mi porta alla Dashboard perdo l'analisi") anche il grafico aperto
 //   (finestra o schermo intero) e il grafico on-chain a schermo intero contano come "sta lavorando"
 return !!(document.querySelector(".cmodal.on,.fbmodal,#porta:not([hidden]),.azdett.on,#tvmodal:not([hidden])")||
  document.documentElement.classList.contains("vfcaperto")||document.documentElement.classList.contains("ocnoscroll")||(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)));}
function ricarica(){if(!window.__nuovaVersione)return;
 // v9.423 con un'analisi aperta non si ricarica MAI, nemmeno se la pagina e' nascosta (es. si passa al broker e si torna):
 //   la versione nuova arriva quando l'analisi e' chiusa e l'utente e' fermo da 2 minuti (o la pagina e' nascosta)
 if(occupato())return;
 if(!document.hidden&&Date.now()-fermoDa<120000)return;          // l'utente sta usando la pagina: si aspetta
 try{const b=document.querySelector("#nav button.on");sessionStorage.setItem("ebRitorno",JSON.stringify({t:b&&b.dataset.t,y:scrollY}));}catch(e){}
 location.reload();}
// v9.633 (Ya, 26/12/2026: "dall'app non vedo gli aggiornamenti; forzare l'aggiornamento o almeno avvisare, con un clic")
//   L'aggiornamento resta automatico e silenzioso (v7.94), ma mentre l'utente sta USANDO la pagina la ricarica aspetta:
//   in quel caso compare una pillola in basso "Nuova versione disponibile · Aggiorna". Un clic e la pagina si rinnova
//   subito, tornando nella stessa scheda e alla stessa altezza. La X la nasconde fino alla prossima versione.
function avvisoVersione(){if(!window.__nuovaVersione||document.getElementById("ebnv"))return;
 const d=document.createElement("div");d.id="ebnv";d.className="ebnv";d.setAttribute("role","status");
 d.innerHTML=`<span>${T("Nuova versione disponibile")}</span><button type="button" class="ebnv-si">${T("Aggiorna")}</button><button type="button" class="ebnv-no" aria-label="${T("Chiudi")}">&times;</button>`;
 d.querySelector(".ebnv-si").onclick=()=>{console.log("[EdgeValor] versione nuova: aggiornamento chiesto dall'utente");
  try{const b=document.querySelector("#nav button.on");sessionStorage.setItem("ebRitorno",JSON.stringify({t:b&&b.dataset.t,y:scrollY}));}catch(e){}location.reload();};
 d.querySelector(".ebnv-no").onclick=()=>{d.hidden=true;};      // resta nel documento (nascosta): non ricompare per questa versione
 document.body.appendChild(d);console.log("[EdgeValor] versione nuova disponibile: pillola mostrata (l'utente sta usando la pagina)");}
function controllaVersione(){if(!/^https?:/.test(location.protocol)||!D.stato||!D.stato.creato)return;
 // v7.64 dal terminale (/terminale/) stato.json sta una cartella sopra
 fetch((/\/terminale\//.test(location.pathname)?"../":"")+"stato.json?v="+Date.now(),{cache:"no-store"}).then(r=>r.ok?r.json():null).then(s=>{
  if(!s||!s.creato||s.creato<=D.stato.creato||s.esito=="scartato")return;
  window.__nuovaVersione=true;ricarica();avvisoVersione();}).catch(()=>{});}   // senza rete: nessun errore
// v9.244 (Ya, 05/12/2026: "senza doverla aggiornare a mano, da Android, iPhone o PC") anche le modifiche al terminale
//   (design, spiegazioni, Novita') e non solo i dati: si confronta l'impronta (ETag) della pagina stessa. E al RITORNO
//   nell'app (telefono sbloccato, app riaperta dalla Home, scheda di nuovo in vista dopo 20 secondi) il controllo e'
//   immediato: se c'e' una versione nuova la pagina si rinnova subito, prima che l'utente tocchi qualcosa.
let impronta0=null,nascostaDa=0,rientro=0;
function controllaPagina(){if(!/^https?:/.test(location.protocol))return Promise.resolve();
 return fetch(location.pathname+"?v="+Date.now(),{method:"HEAD",cache:"no-store"}).then(r=>{if(!r.ok)return;
  const k=r.headers.get("etag")||r.headers.get("last-modified");if(!k)return;
  if(impronta0==null){impronta0=k;return;}if(k!==impronta0){window.__nuovaVersione=true;ricarica();avvisoVersione();}}).catch(()=>{});}
const ricaricaBase=ricarica;
ricarica=function(){if(window.__nuovaVersione&&rientro&&Date.now()-rientro<10000&&fermoDa<rientro&&!occupato()){
  try{const b=document.querySelector("#nav button.on");sessionStorage.setItem("ebRitorno",JSON.stringify({t:b&&b.dataset.t,y:scrollY}));}catch(e){}
  location.reload();return;}ricaricaBase();};
controllaVersione();controllaPagina();setInterval(()=>{controllaVersione();controllaPagina();},5*60*1000);
let ultimoCtl=Date.now();document.addEventListener("click",e=>{if(Date.now()-ultimoCtl<60000||!(e.target.closest&&e.target.closest("#nav button,.tabs button,[data-t]")))return;ultimoCtl=Date.now();controllaPagina();},true);   // v9.633
setInterval(()=>ricarica(),30000);   // v9.794 questa riga era finita dentro il commento qui sopra: il controllo ogni 30 secondi era spento
document.addEventListener("visibilitychange",()=>{if(document.hidden){nascostaDa=Date.now();ricarica();return;}
 if(nascostaDa&&Date.now()-nascostaDa>20000){rientro=Date.now();controllaVersione();controllaPagina();}});
// ritorno dopo la ricarica automatica: stessa scheda e stessa altezza (dopo che le schede sono pronte)
addEventListener("load",()=>{try{const r=JSON.parse(sessionStorage.getItem("ebRitorno")||"null");sessionStorage.removeItem("ebRitorno");
 if(r){setTimeout(()=>{if(r.t&&typeof go=="function")go(r.t);setTimeout(()=>scrollTo(0,r.y||0),120);},60);}}catch(e){}});
window.addEventListener("unhandledrejection",ev=>{window.__errori.push({sezione:"pagina",errore:String(ev.reason)});bannerErrore(ev.reason);});


/* v7.30 FUMETTI (i) SUL TELEFONO: posizione corretta anche a pagina scorsa.
   PROBLEMA: sul telefono molti fumetti usano "position:fixed" (larghi quanto lo schermo, regole @media in stile.css)
   ma senza "top": il browser li mette dove starebbero nel flusso della pagina SENZA tenere conto dello scorrimento,
   quindi, piu' in basso si e' scesi, piu' il fumetto finisce fuori dallo schermo (es. "Il mio conto" nei Portafogli:
   tocchi la (i) e non compare niente).
   SOLUZIONE: quando una (i) si apre e il suo fumetto e' "fixed", lo mettiamo noi sotto la (i) (o sopra, se sotto non
   c'e' spazio), sempre dentro lo schermo
   (se il testo e' lungo scorre dentro il fumetto); mentre si scorre lo segue, e se la (i) esce dallo schermo si chiude.
   I fumetti "absolute" (PC) non vengono toccati. DEBUG: F12 -> Console -> document.querySelectorAll("details.info[open]") */
/* v9.215 (Ya, 05/12/2026: "le (i) al click devono apparire nello schermo, non per meta', allineate nella card stessa")
   UNA SOLA REGOLA PER TUTTI I FUMETTI, telefono e PC: all'apertura il fumetto diventa "fixed" e lo piazziamo noi:
   - largo al massimo 420 px e mai piu' della card che lo contiene (o dello schermo, se la card e' stretta);
   - allineato dentro la card: parte dalla (i) e, se uscirebbe a destra, rientra fino al bordo della card;
   - sotto la (i) se c'e' spazio, altrimenti sopra; mai fuori dallo schermo (testo lungo: scorre dentro il fumetto);
   - "fixed" non viene tagliato dalle card con i bordi arrotondati (overflow nascosto);
   - se un antenato sposta il riferimento dei "fixed" (transform, filtri), si misura lo scarto e si corregge;
   - segue lo scorrimento (anche dentro finestre e pannelli); se la (i) esce dallo schermo il fumetto si chiude.
   Le vecchie regole di posizione in stile.css restano ma non contano piu' (qui si usano stili in linea con priorita'). */
(function(){
 const M=8,PROP=["position","left","right","top","bottom","width","max-width","max-height","overflow-y","margin","z-index","transform","overscroll-behavior","-webkit-overflow-scrolling","touch-action"];
 const metti=(b,k,v)=>b.style.setProperty(k,v,"important");
 function pulisci(box){PROP.forEach(k=>box.style.removeProperty(k));}
 // la card (o il riquadro) che contiene la (i): primo antenato "a forma di card" largo almeno 240 px
 function cardDi(d,min=240){let e=d.parentElement;
  for(let n=0;e&&e!==document.body&&n<12;n++,e=e.parentElement){const cs=getComputedStyle(e),r=e.getBoundingClientRect();
   if(r.width>=min&&(parseFloat(cs.borderTopLeftRadius)>=8||/(^|\s)(card|pcard|sk-sez|ptest|tvcot|gpannello)(\s|$)/.test(e.className||"")||e.tagName=="SECTION"||e.tagName=="DIALOG"))return r;}
  return null;}
 function piazza(d){const box=d.querySelector(":scope>div"),s=d.querySelector(":scope>summary");if(!box||!s)return;
  // v9.291 (Ya, 07/12/2026: "non riesco a scorrere verso il basso della (i)", da telefono): a ogni scorrimento il fumetto
  //   veniva rimisurato togliendo overflow, e iOS lo riportava in cima. Ora si misura senza toglierlo e la posizione si conserva
  const st=box.scrollTop;
  const r=s.getBoundingClientRect(),W=document.documentElement.clientWidth,H=window.innerHeight;
  if(!r.width&&!r.height){return;}                                            // (i) nascosta
  if(r.bottom<0||r.top>H||r.right<0||r.left>W){d.open=false;pulisci(box);return;}   // la (i) e' uscita dallo schermo: chiudi
  // v9.400 (Ya, 14/12/2026: "le (i) di sentiment e halving si vedono male") card piccola (es. i riquadri della scheda
  //   Crypto, larghi ~250 px): invece di tutto lo schermo si usa la card piu' grande che la contiene, cosi' il fumetto
  //   resta dentro la colonna dei contenuti e non sborda a destra
  let c=cardDi(d);if(c&&c.right-c.left-20<240)c=cardDi(d,c.right-c.left+40)||c;
  const cl=c?Math.max(M,c.left+10):M,cr=c?Math.min(W-M,c.right-10):W-M;
  let a=cl,b=cr;if(b-a<240){a=M;b=W-M;}                                       // card troppo stretta: si usa lo schermo
  const w=Math.min(420,b-a);
  metti(box,"position","fixed");metti(box,"right","auto");metti(box,"bottom","auto");metti(box,"margin","0");metti(box,"transform","none");
  metti(box,"width",w+"px");metti(box,"max-width",w+"px");metti(box,"z-index","1000");
  const left=Math.round(Math.max(a,Math.min(r.left,b-w)));
  // altezza piena del testo senza togliere lo scorrimento (scrollHeight + bordi): togliere overflow azzerava la posizione
  const h=box.scrollHeight+(box.offsetHeight-box.clientHeight),sotto=H-r.bottom-2*M,sopra=r.top-2*M,giu=h<=sotto||sotto>=sopra,spazio=Math.max(80,giu?sotto:sopra);
  if(h<=spazio){["max-height","overflow-y","overscroll-behavior","-webkit-overflow-scrolling","touch-action"].forEach(k=>box.style.removeProperty(k));}
  else{metti(box,"max-height",spazio+"px");metti(box,"overflow-y","auto");
   // telefono (iOS): il dito scorre il testo del fumetto, non la pagina sotto
   metti(box,"overscroll-behavior","contain");metti(box,"-webkit-overflow-scrolling","touch");metti(box,"touch-action","pan-y");}
  const top=Math.round(giu?r.bottom+M:r.top-M-Math.min(h,spazio));
  metti(box,"left",left+"px");metti(box,"top",top+"px");
  // antenato che fa da riferimento ai "fixed" (transform, filter...): si corregge lo scarto misurato
  const q=box.getBoundingClientRect(),dx=left-q.left,dy=top-q.top;
  if(Math.abs(dx)>1||Math.abs(dy)>1){metti(box,"left",Math.round(left+dx)+"px");metti(box,"top",Math.round(top+dy)+"px");}
  // v9.343 (Ya, 10/12/2026: "occhio che sfarfalla nello scorrimento") misure salvate: mentre si scorre la pagina il
  //   fumetto si SPOSTA soltanto (sposta), senza ricalcolare altezza e scorrimento a ogni fotogramma
  box._eb={giu,dx:Math.abs(dx)>1?dx:0,dy:Math.abs(dy)>1?dy:0};
  if(st)box.scrollTop=st;}
 // solo posizione (scorrimento della pagina): stessa larghezza, stessa altezza, stesso lato della (i)
 function sposta(d){const box=d.querySelector(":scope>div"),s=d.querySelector(":scope>summary");if(!box||!s)return;
  if(!box._eb||box.style.position!="fixed")return piazza(d);
  const r=s.getBoundingClientRect(),W=document.documentElement.clientWidth,H=window.innerHeight;
  if(r.bottom<0||r.top>H||r.right<0||r.left>W){d.open=false;pulisci(box);box._eb=null;return;}
  const e=box._eb,top=Math.round((e.giu?r.bottom+M:r.top-M-box.offsetHeight)+e.dy);
  metti(box,"top",top+"px");}
 document.addEventListener("toggle",ev=>{const d=ev.target;                // "toggle" non risale: si ascolta in cattura
  if(!d||!d.matches||!d.matches("details.info"))return;
  if(d.open){
   // una (i) alla volta: aprendone una si chiudono le altre (tranne quelle che la contengono)
   document.querySelectorAll("details.info[open]").forEach(x=>{if(x!==d&&!x.contains(d))x.open=false;});
   piazza(d);requestAnimationFrame(()=>{if(d.open)piazza(d);});}
  else{const box=d.querySelector(":scope>div");if(box){pulisci(box);box._eb=null;}}},true);
 const tutti=()=>document.querySelectorAll("details.info[open]").forEach(sposta);
 // lo scorrimento DENTRO un fumetto non lo ripiazza (prima lo riportava in cima a ogni tocco)
 let raf=0;const dopo=e=>{const t=e&&e.target;if(t&&t.nodeType==1&&t.closest&&t.closest("details.info>div"))return;
  if(!raf)raf=requestAnimationFrame(()=>{raf=0;tutti();});};
 window.addEventListener("scroll",dopo,{passive:true,capture:true});
 window.addEventListener("resize",()=>document.querySelectorAll("details.info[open]").forEach(piazza));   // ridimensionamento: misure nuove
 // fumetti gia' aperti quando la scheda viene disegnata (o riaperti dal codice senza evento): si piazzano lo stesso
 let oss=0;new MutationObserver(()=>{if(oss)return;oss=requestAnimationFrame(()=>{oss=0;
  document.querySelectorAll("details.info[open]").forEach(d=>{const b=d.querySelector(":scope>div");if(b&&b.style.position!="fixed")piazza(d);});});})
  .observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:["open"]});
 // tocco o clic fuori da una (i) aperta: si chiude; Esc: si chiude
 document.addEventListener("pointerdown",e=>{document.querySelectorAll("details.info[open]").forEach(d=>{if(!d.contains(e.target))d.open=false;});},true);
 document.addEventListener("keydown",e=>{if(e.key=="Escape")document.querySelectorAll("details.info[open]").forEach(d=>{d.open=false;});});
})();
/* ---------- v7.93 LUCCHETTO PREMIUM (uno solo per tutte le schede) ----------
   EB_PREMIUM = i dati Premium ci sono (prova, abbonamento, riservati, o pagina del PC): vedi caricatore in index.html.
   ebBlocco(titolo, testo, {velo:true, righe:n}) = riquadro "Disponibile con Premium"; con velo mostra sotto delle righe
   finte sfocate (la forma del contenuto, mai i dati veri). Il pulsante apre la richiesta Premium (26_feedback.js). */
const EB_PREMIUM=!!D.premium;
const LUCCHETTO='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V7.8a3.5 3.5 0 0 1 7 0v2.7"/><circle cx="12" cy="15.5" r="1.4"/></svg>';
/* v9.82 SAGOMA DI CARICAMENTO comune (Ya, 28/11/2026: "alcune schede non hanno l'effetto skeleton, doveva essere la
   base del precaricamento"). ebSk(righe, altezza riga, con titolo) -> HTML di barre grigie che scorrono (classe .sk),
   da mettere al posto di "Caricamento…" in ogni riquadro che aspetta dati da un file. */
function ebSk(righe=4,h=44,tit=true){return `<div class="eb-sk" aria-busy="true" aria-label="Caricamento">${tit?'<i class="sk" style="width:38%;height:18px;margin-bottom:14px"></i>':""}${Array.from({length:righe},(_,i)=>`<i class="sk" style="width:${100-(i%3)*9}%;height:${h}px;margin-bottom:10px"></i>`).join("")}</div>`;}
function ebBlocco(tit,txt,o){o=o||{};
 const fondo=o.velo?`<div class="plk-fondo" aria-hidden="true">${Array(o.righe||5).fill(0).map((_,i)=>`<i style="width:${[92,78,86,70,82,74,88][i%7]}%"></i>`).join("")}</div>`:"";
 return `<div class="card plk${o.velo?" plk-velo":""}${o.cls?" "+o.cls:""}">${fondo}<div class="plk-in"><span class="plk-ico">${LUCCHETTO}</span>
  <div class="plk-t"><small>Premium</small>${tit?`<b>${tit}</b>`:""}${txt?`<span>${txt}</span>`:""}${o.voci?`<ul class="plk-v">${o.voci.map(v=>`<li>${v}</li>`).join("")}</ul>`:""}</div>
  <button type="button" class="plk-b" data-premium>Passa a Premium</button></div></div>`;}
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-premium]");if(!b)return;
 e.preventDefault();
 // v8.11 se l'area abbonamento e' accesa (per ora solo admin) si apre il pagamento PayPal, altrimenti il modulo Assistenza
 // v9.15 durante la campagna Black Friday prima la finestra con il prezzo di oggi (47_blackfriday.js)
 if(window.ebBlackFriday&&ebBlackFriday.intercetta())return;
 if(window.ebAbbonamento&&ebAbbonamento.attivo())ebAbbonamento.apri();else if(window.ebFeedback)ebFeedback({premium:true});});
// v7.93 file JSON delle azioni con parte Premium ({"__p":...}): aperti con la chiave, altrimenti parte Basic
const premJ=j=>j&&window.ebPrem?ebPrem.apri(j):j;
