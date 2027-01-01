/* ---------- 04g_prezzi_lista.js - v9.165 PREZZO ACCANTO AL NOME nei "Segnali attivi" (Ya, 02/12/2026) ----------
   Ya: "a fianco del Bitcoin il prezzo che fluttua, che si vede il cambio prezzo in tempo reale; stessa cosa per tutti
   gli altri mercati che lo includono".
   COSA SI VEDE accanto al nome di ogni riga dello screener (#scr, 04_dashboard.js):
     - mercati con il prezzo VERO dello strumento (coppie forex, oro e argento spot, Bitcoin, Ether, indici S&P 500 /
       Nasdaq 100 / Dow / Nikkei): prezzo + variazione di oggi;
     - mercati seguiti con un ETF (Russell 2000 = IWM, petrolio = USO, grano = WEAT...): SOLO la variazione di oggi,
       perche' il prezzo dell'ETF e' un altro numero (IWM ~ 1/10 dell'indice) e confonderebbe;
     - mercati senza dati (es. grano rosso duro di Kansas, tassi): niente.
   DA DOVE ARRIVA IL PREZZO
     1) giro live ogni ~15 minuti (live.json "graf", 33_live.js -> evento eb-live): prezzo e chiusura di ieri (prev);
     2) TEMPO REALE dal WebSocket di EODHD attraverso il ponte Supabase prezzi-ws (la chiave non arriva mai nel browser):
        UNA sola connessione con tutti i simboli delle righe mostrate (forex, crypto, ETF USA). A ogni cambio il prezzo
        diventa per un attimo verde (sale) o rosso (scende); "In diretta" o l'ora del giro nel fumetto al passaggio.
   Connessione chiusa con la pagina nascosta o lo screener fuori vista; se cade si riprova (5 s -> 60 s).
   v9.174 (Ya 03/12/2026, OK di EODHD dalla chat assistenza): fondatore + ABBONATI PAGANTI (non la prova). Lo decide il
   server (public.mio_prezzi_live / interruttore privato.interruttori 'prezzi_live_abbonati': spento = solo il fondatore).
   v9.174 MERCATO CHIUSO (Ya: "quando si staccano i mercati, venerdi' sera; BTC lavora anche nel weekend"): fuori orario
   niente connessione e la scritta "Mercato chiuso" al posto di "In diretta". Crypto sempre aperte.
   DEBUG: F12 -> Console -> ebPrezziLista.stato() */
try{(function(){
 const PONTE="wss://cwwmqujccwzmqougtedh.supabase.co/functions/v1/prezzi-ws";
 // v9.667 BIGLIETTO PER I PREZZI IN DIRETTA: il codice di accesso non va piu' nell'indirizzo del WebSocket (restava nei
 //   registri del server). Il browser non permette intestazioni su un WebSocket, quindi si chiede prima al server un
 //   biglietto che vale 30 secondi (richiesta con il codice nell'intestazione) e la connessione si apre con quello.
 //   Risposta: "&b=<biglietto>" da aggiungere all'indirizzo; "" = niente connessione adesso (utente non ammesso o rete
 //   assente: si riprova al giro dopo); se il server risponde male si usa il vecchio "&token=" e lo si scrive nel
 //   Registro anomalie, cosi' i prezzi non si fermano e il guasto si vede. Usato anche dal grafico (13c_candele.js).
 //   DEBUG (F12 -> Console): await ebBiglietto(await ebAccount.token())
 window.ebBiglietto=async function(tk){if(!tk)return "";let r;
  try{r=await fetch("https://cwwmqujccwzmqougtedh.supabase.co/functions/v1/prezzi-ws?biglietto=1",{headers:{Authorization:"Bearer "+tk},cache:"no-store"});}
  catch(e){console.info("[EdgeValor] prezzi in diretta: biglietto non richiesto (rete assente), si riprova");return "";}
  if(r.status==403){console.info("[EdgeValor] prezzi in diretta: accesso non ammesso");return "";}
  try{const j=r.ok?await r.json():null;if(j&&j.b)return "&b="+encodeURIComponent(j.b);throw new Error("risposta "+r.status);}
  catch(e){console.warn("[EdgeValor] prezzi in diretta: biglietto non ottenuto, uso il vecchio accesso",e);try{window.ebErrore&&ebErrore("Prezzi in diretta: biglietto",e);}catch(_){}
   return "&token="+encodeURIComponent(tk);}};
 const ADM=()=>document.documentElement.classList.contains("eb-admin");
 // ---------- v9.174 chi riceve i prezzi in diretta: fondatore subito, abbonati dopo la risposta del server
 let OK=null,chiesto=0;
 // v9.228 un "no" del server non vale per sempre: dopo 5 minuti si richiede (chi passa a Premium o inizia la prova con il
 //   terminale aperto riceve i prezzi in diretta senza dover ricaricare la pagina)
 function chiedi(){if(OK===false&&Date.now()-chiesto>5*60*1000)OK=null;
  if(OK!==null||ADM()||!window.ebAccount||!ebAccount.rpc||Date.now()-chiesto<30000)return;chiesto=Date.now();
  ebAccount.rpc("mio_prezzi_live").then(v=>{if(v===true){OK=true;dispatchEvent(new Event("eb-live-ok"));giro();}else if(v===false)OK=false;}).catch(()=>{});}
 const LOK=()=>ADM()||OK===true;
 window.ebLiveOk=()=>{chiedi();return LOK();};
 window.ebLiveOk.rinnova=()=>{OK=null;chiesto=0;chiedi();};      // dopo l'accesso o un nuovo abbonamento (e per i test)
 // ---------- v9.174 orari dei mercati (ora di New York / Tokyo): crypto sempre aperte
 // v9.759 FESTE: il 1/1/2027 l'euro risultava aperto. Cambi e metalli fermi a Natale e Capodanno (dalle 17:00 di New York del giorno prima); borsa USA: le dieci feste del NYSE, calcolate per qualunque anno
 const parti=(tz,piu=0)=>{const o={};for(const x of new Intl.DateTimeFormat("en-US",{timeZone:tz,weekday:"short",year:"numeric",month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date(Date.now()+piu)))o[x.type]=x.value;
  return {g:["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].indexOf(o.weekday),m:(+o.hour%24)*60+ +o.minute,a:+o.year,me:+o.month,d:+o.day};};
 function festaUSA(a,me,d){const G=(x,y)=>new Date(Date.UTC(a,x-1,y)).getUTCDay(),n=(x,w,k)=>{let y=1+(w-G(x,1)+7)%7;return y+7*(k-1);},
   // festa fissa: di domenica si recupera il lunedi', di sabato si anticipa al venerdi' (il Capodanno di sabato no: la borsa resta aperta il 31 dicembre)
   fissa=(x,y)=>{const g=G(x,y);return me==x&&d==(g==0?y+1:g==6&&x!=1?y-1:y);};
  if(fissa(1,1)||fissa(6,19)||fissa(7,4)||fissa(12,25))return true;
  if(me==1&&d==n(1,1,3)||me==2&&d==n(2,1,3)||me==9&&d==n(9,1,1)||me==11&&d==n(11,4,4))return true;
  if(me==5&&d==31-(G(5,31)+6)%7)return true;
  // Venerdi' Santo: due giorni prima della Pasqua (formula di Gauss)
  const c=a%19,b=Math.floor(a/100),e=a%100,f=Math.floor((b+8)/25),h=(19*c+b-Math.floor(b/4)-Math.floor((b-f+1)/3)+15)%30,l=(32+2*(b%4)+2*Math.floor(e/4)-h-e%4)%7,k=Math.floor((c+11*h+22*l)/451),z=h+l-7*k+114,P=new Date(Date.UTC(a,Math.floor(z/31)-1,z%31+1-2));
  return me==P.getUTCMonth()+1&&d==P.getUTCDate();}
 window.ebMercatoAperto=function(sym){sym=String(sym||"");if(/\.CC$/.test(sym))return true;
  if(/\.FOREX$/.test(sym)||sym=="DXY.INDX"){const t=parti("America/New_York"),s=parti("America/New_York",7*36e5);      // forex e metalli: domenica 17:00 -> venerdi' 17:00 di New York; s = la giornata di scambi, che comincia alle 17:00
   return !(t.g==6||(t.g==5&&t.m>=1020)||(t.g==0&&t.m<1020)||s.me==12&&s.d==25||s.me==1&&s.d==1);}
  if(sym=="N225.INDX"){const t=parti("Asia/Tokyo");return t.g>=1&&t.g<=5&&t.m>=540&&t.m<930&&!(t.me==1&&t.d<=3||t.me==12&&t.d==31);}
  if(/\.(US|INDX)$/.test(sym)){const t=parti("America/New_York");return t.g>=1&&t.g<=5&&t.m>=570&&t.m<960&&!festaUSA(t.a,t.me,t.d);}
  return true;};
 window.ebMercatoAperto.festaUSA=festaUSA;
 const WSOK=s=>/^([A-Z]{6}\.FOREX|[A-Z0-9]{2,10}-USD\.CC|[A-Z]{1,6}\.US)$/.test(s)&&s!="XAUEUR.FOREX";
 const P={};                                       // simbolo -> {p, prev, t, ws}
 const RT={ws:null,lista:"",attesa:5000,stop:false,tm:0};
 // riga dello screener (data-px = "p:EURUSD" / "a:GOLD") -> {s: simbolo dei prezzi, dir: true se e' il prezzo del mercato}
 function mappa(tv){const t=tv.slice(0,1),k=tv.slice(2);
  if(t=="p")return {s:k+".FOREX",dir:true};
  if(k=="GOLD")return {s:"XAUUSD.FOREX",dir:true};             // oro e argento: prezzo spot (quello che si vede sui broker)
  if(k=="SILVER")return {s:"XAGUSD.FOREX",dir:true};
  const x=window.ebCandele&&ebCandele.simbolo?ebCandele.simbolo(k):null;if(!x)return null;
  return {s:x[0],dir:!/^ETF/.test(x[1]||"")};}                  // nota "ETF ..." = prezzo dell'ETF, non del mercato
 const cifre=v=>{const a=Math.abs(v);return a>=10000?0:a>=1000?1:a>=100?2:a>=10?3:a>=1?4:5;};
 const num=(v,d)=>v.toLocaleString(typeof EB_LOC!="undefined"?EB_LOC:"it-IT",{minimumFractionDigits:d,maximumFractionDigits:d,useGrouping:"always"});
 const ora=t=>new Date(t*1000).toLocaleTimeString(typeof EB_LOC!="undefined"?EB_LOC:"it-IT",{timeZone:"Europe/Rome",hour:"2-digit",minute:"2-digit"});
 const T_=x=>typeof T=="function"?T(x):x;
 const righe=()=>[...document.querySelectorAll("#scr .scpx[data-px]")];
 // disegna i prezzi nelle righe mostrate (lampo verde/rosso se il prezzo e' cambiato)
 function disegna(){if(!window.ebLiveOk())return;
  chiusureMancanti();
  for(const el of righe()){const m=mappa(el.dataset.px),x=m&&P[m.s];
   if(!x||!(x.p>0)){el.hidden=true;continue;}
   const v=x.prev>0?(x.p/x.prev-1)*100:null,pc=v==null?"":`<em class="${v>=0?"up":"down"}">${v>0?"+":v<0?"−":""}${num(Math.abs(v),2)}%</em>`;
   if(!m.dir&&!pc){el.hidden=true;continue;}
   const h=(m.dir?num(x.p,cifre(x.p)):"")+pc;
   if(el.innerHTML!==h){const pr=+el.dataset.p||0;el.innerHTML=h;
    if(pr&&x.p!==pr){el.classList.remove("f-su","f-giu");void el.offsetWidth;el.classList.add(x.p>pr?"f-su":"f-giu");
     clearTimeout(el._tf);el._tf=setTimeout(()=>el.classList.remove("f-su","f-giu"),450);}}
   el.dataset.p=x.p;el.hidden=false;
   el.title=(m.dir?"":T_("Variazione di oggi dell'ETF che segue il mercato")+" · ")+(!ebMercatoAperto(m.s)?T_("Mercato chiuso"):x.ws?T_("In diretta"):T_("Prezzo delle")+" "+ora(x.t));}
  rtControlla();}
 // v9.166 CHIUSURA DI IERI dalle candele giornaliere per i simboli che il giro live non ha (oro e argento spot: l'API
 //   EODHD a 15 minuti non li da', il WebSocket si'): senza, il prezzo in diretta non avrebbe la variazione di oggi.
 //   Una lettura sola per simbolo; vale l'ultima candela chiusa PRIMA di oggi (l'ultima del file e' quella in corso).
 const chiesti=new Set();
 function chiusureMancanti(){if(typeof EB_RAW=="undefined")return;
  for(const el of righe()){const m=mappa(el.dataset.px);if(!m||!m.dir||chiesti.has(m.s)||(P[m.s]&&P[m.s].prev>0))continue;
   // v9.221 anche le cripto quando il giro live e' fermo (fine settimana): la chiusura di ieri del giro sarebbe quella
   //   di venerdi'; si prende dalla candela giornaliera di ieri
   const fresco=window.ebLive&&ebLive.graf;if(fresco&&fresco[m.s])continue;
   if(!fresco&&!/\.CC$/.test(m.s)&&!(VECCHIO&&!VECCHIO.graf[m.s]))continue;
   chiesti.add(m.s);
   fetch(EB_RAW+"orari/pubblico/d1/"+m.s+".json").then(r=>r.ok?r.json():null).then(d=>{const oggi=new Date().toISOString().slice(0,10);
    const c=((d&&d.d)||[]).filter(x=>x[0]<oggi).pop();if(!c||!(c[4]>0))return;
    const q=P[m.s]||(P[m.s]={});if(!(q.prev>0)){q.prev=c[4];pianifica();}}).catch(()=>{});}}
 // v9.221 (Ya, sabato 05/12/2026: "come mai sono scomparsi i prezzi?") il giro live si ferma a borse chiuse e dopo 6 ore
 //   33_live.js lo scarta: senza prezzi la lista restava vuota per tutto il fine settimana. Qui si rilegge lo stesso file
 //   accettandolo fino a 4 giorni: i mercati chiusi mostrano l'ultimo prezzo (fumetto "Mercato chiuso"), le cripto il
 //   prezzo in diretta (o quello del giro) con la variazione rispetto alla chiusura di ieri presa dalle candele giornaliere.
 let VECCHIO=null,letto=0;
 function giroVecchio(){if(window.ebLive&&ebLive.graf)return;if(typeof EB_RAW=="undefined"||Date.now()-letto<300000)return;letto=Date.now();
  ebVivo().then(d=>{
   if(!d||!d.graf||!d.quando||Date.now()/1000-d.quando>4*86400||(window.ebLive&&ebLive.graf))return;VECCHIO=d;
   for(const s in d.graf){const x=d.graf[s];if(!x||!(x.p>0))continue;const q=P[s]||(P[s]={});
    if(!/\.CC$/.test(s)&&!(q.prev>0))q.prev=x.prev>0?x.prev:q.prev;               // cripto: chiusura di ieri dalle candele
    if(!(q.ws&&Date.now()/1000-q.t<120)){q.p=x.p;q.t=x.t;q.ws=0;}}
   pianifica();}).catch(()=>{});}
 // giro live (ogni ~15 minuti): prezzo e chiusura di ieri; il prezzo in diretta (se arriva) ha la precedenza
 function giro(){const g=window.ebLive&&ebLive.graf;if(!g){giroVecchio();return;}VECCHIO=null;
  for(const s in g){const x=g[s];if(!x||!(x.p>0))continue;const q=P[s]||(P[s]={});q.prev=x.prev>0?x.prev:q.prev;
   if(!(q.ws&&Date.now()/1000-q.t<120)){q.p=x.p;q.t=x.t;q.ws=0;}}
  disegna();}
 // ---------- tempo reale: una connessione con i simboli delle righe mostrate
 const visibile=()=>{const b=document.getElementById("scr");return !!b&&b.offsetParent!==null&&!document.hidden;};
 function voluti(){return [...new Set(righe().map(el=>{const m=mappa(el.dataset.px);return m&&WSOK(m.s)&&ebMercatoAperto(m.s)?m.s:null;}).filter(Boolean))].slice(0,40).join(",");}
 function rtChiudi(){const w=RT.ws;RT.ws=null;RT.lista="";try{w&&w.close();}catch(_){}
  for(const s in P)if(P[s].ws){P[s].ws=0;}}
 async function rtApri(){if(RT.stop||RT.ws||!LOK()||!visibile()||!window.ebAccount)return;
  const L=voluti();if(!L)return;
  if(Date.now()-(RT.aperto||0)<Math.min(RT.attesa||5000,30000))return;           // v9.222 mai piu' di un tentativo per attesa
  RT.aperto=Date.now();
  const tk=await ebAccount.token().catch(()=>null);if(!tk||RT.ws||!visibile())return;
  const acc=await ebBiglietto(tk);if(!acc||RT.ws||!visibile())return;            // v9.667 biglietto a tempo al posto del codice nell'indirizzo
  const ws=new WebSocket(PONTE+"?s="+encodeURIComponent(L)+acc);RT.ws=ws;RT.lista=L;
  ws.onmessage=e=>{let m;try{m=JSON.parse(e.data);}catch(_){return;}
   if(m.errore){if(/mancante/.test(m.errore))RT.stop=true;else RT.attesa=Math.max(RT.attesa,30000);console.warn("[EdgeValor] prezzi in diretta:",m.errore);return;}   // v9.222 codice scaduto: si riprova
   if(m.s&&m.p>0){RT.attesa=5000;const q=P[m.s]||(P[m.s]={});q.p=m.p;q.t=m.t||Math.floor(Date.now()/1000);q.ws=1;pianifica();}};
  ws.onclose=()=>{if(RT.ws===ws){RT.ws=null;RT.lista="";for(const s in P)P[s].ws=0;pianifica();}
   if(RT.stop||!visibile())return;clearTimeout(RT.tm);RT.tm=setTimeout(rtApri,RT.attesa);RT.attesa=Math.min(60000,RT.attesa*2);};}
 // cambia l'elenco (filtro, "Mostra tutti") -> si riapre con i simboli nuovi; screener nascosto -> si chiude
 function rtControlla(){if(!LOK())return;if(!visibile()){if(RT.ws)rtChiudi();return;}
  const L=voluti();if(RT.ws&&L!==RT.lista){rtChiudi();}if(!RT.ws)rtApri();}
 // al massimo un disegno per fotogramma (molti prezzi in arrivo insieme)
 let raf=0;const pianifica=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;disegna();});};
 addEventListener("eb-live",giro);
 document.addEventListener("visibilitychange",()=>{if(document.hidden)rtChiudi();else rtControlla();});
 setInterval(()=>{chiedi();rtControlla();giroVecchio();},5000);                                  // cambio di scheda / screener tornato in vista
 window.ebPrezziLista=function(){giro();disegna();};             // lo chiama lo screener dopo ogni disegno
 window.ebPrezziLista.stato=()=>({prezzi:P,attivo:!!(RT.ws&&RT.ws.readyState==1),simboli:RT.lista,fermo:RT.stop});
 setTimeout(()=>window.ebPrezziLista(),0);
})();}catch(e){console.warn("[EdgeValor] prezzi della lista",e);}
