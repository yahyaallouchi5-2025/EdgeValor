/* ---------- AGENTE EDGEVALOR · 6. LA VOCE: parlare invece di scrivere, e la conversazione dal vivo (v9.700) ----------
   PERCHE' (Ya, 30/12/2026): "la possibilita' di registrare audio dal mio microfono, non voglio sempre scrivere", "renderlo LIVE
   mentre parlo e lui sa ascoltare e rispondere".
   DETTATURA (tasto microfono): si parla, il testo compare mentre si parla, la domanda parte da sola alla fine della frase.
   DAL VIVO (tasto con le onde, al posto di Invia quando il campo e' vuoto): ascolta -> ragiona -> risponde a voce -> torna in ascolto.
     A voce dice il succo in una o due frasi; numeri e grafici restano nella conversazione. Un tocco sul cerchio lo interrompe,
     "basta" o la X chiudono. "Si'" accetta la proposta che ha appena fatto.
   COME FUNZIONA: trascrizione e voce sono quelle del browser (Web Speech API: Google su Chrome, Apple su Safari, Microsoft su Edge):
     nessun costo, nessun limite nostro. L'audio NON passa da EdgeValor: qui arriva solo il testo. Dove il browser sa trascrivere sul
     dispositivo si usa quello.
   DOVE NON C'E' (Firefox; app installata su iPhone vecchi): il tasto porta sul campo e ricorda il microfono della tastiera.
   SE E' BLOCCATO (Ya: "trova strategie se lo bloccano da app"): il permesso lo puo' ridare solo l'utente, quindi l'agente gli mostra
     i passi esatti del SUO dispositivo (iPhone, Android, Mac, Windows; app o browser) e il tasto Riprova. Su iPhone e Mac il
     riconoscimento usa la Dettatura di sistema: se e' spenta spiega dove accenderla. In ogni caso resta il microfono della tastiera.
   GUARDIANO: se il microfono non parte entro 3 secondi, o il browser lo rifiuta, si torna alla scrittura con un messaggio chiaro.
   DEBUG (F12): ebAgente.voce.stato(); ebAgente.voce.parlato(ultimaRisposta) = la frase che direbbe */
(function(){
 const EA=window.ebAgente,S=EA.sa,A=window.EB_AGENTE,SR=window.SpeechRecognition||window.webkitSpeechRecognition,TTS=window.speechSynthesis;
 const EN=()=>typeof EB_LANG!="undefined"&&EB_LANG=="en",T=(i,e)=>EN()?e:i,$1=(q,r=document)=>r.querySelector(q),telefono=()=>!matchMedia("(min-width:901px)").matches;
 const UA=navigator.userAgent,IOS=/iPhone|iPad|iPod/.test(UA)||/Macintosh/.test(UA)&&navigator.maxTouchPoints>1,ANDROID=/Android/.test(UA),MAC=!IOS&&/Macintosh/.test(UA),SAFARI=/^((?!chrome|android|crios|edg|firefox).)*safari/i.test(UA),INAPP=matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
 // ================================================================= DAL PARLATO AL TESTO: le parole di finanza che i microfoni sbagliano
 const CORR=[[/\b(edge|edgie|eg|ex|agg?e|edj) ?(valor|valore|valori|value|velor|balor)\b/g,"EdgeValor"],[/\b(report|rapporto|indice|index) (cotto|cote|cot|coat|cod|code|cotte)\b/g,"$1 COT"],[/\b(cotto|cote|coat|cod|cotte|c\.? ?o\.? ?t\.?) (report|index)\b/g,"COT $2"],[/\b(il|del|nel|dal|sul|the) (cotto|cote|coat|cotte|c\.? o\.? t\.?)(?= |$|\?)/g,"$1 COT"],
  [/\b(draw|drone|drow|dro|drau) ?(down|dawn|daun)\b/g,"drawdown"],[/\besse ?(?:e|&|and|end)? ?(?:p|pi)\b(?: ?(?:500|cinquecento|cinque cento))?/g,"S&P 500"],[/\b(?:s|es) ?(?:&|and|e|n|end) ?p\b(?: ?(?:500|five hundred|cinquecento))?/g,"S&P 500"],[/\bnas ?(?:dac|dak|daq|dacche|deck|duck)\b/g,"Nasdaq"],[/\be ?ti ?effe\b|\be\.? t\.? f\.?\b/g,"ETF"],[/\bbit ?co(?:in|ins|i)\b/g,"bitcoin"],[/\b(?:vics|vicks|vix|v i x|vi ics)\b/g,"VIX"],
  [/\b(?:emme vu erre vu|m v r v|em vi ar vi)\b/g,"MVRV"],[/\b(?:pi i elle|p i l|p\.i\.l\.)\b/g,"PIL"],[/\b(?:cherry|cheri|kerry|carri|chery) ?(trade|sulle|delle|sul|del)?\b/g,"carry $1"],[/\bfutur[ei]s?\b/g,"future"],[/\b(\d+) ?(?:per cento|percento|percent)\b/g,"$1%"],[/\b(\d+)[.,]?000 (?:euro|euros)\b/g,"$1000 euro"]];
 const correggi=t=>{let s=" "+String(t||"").trim()+" ";const m=s.toLowerCase();s=m;CORR.forEach(([r,x])=>{s=s.replace(r,x);});if(window.EB_AGENTE&&EB_AGENTE.orecchio)s=EB_AGENTE.orecchio(s);s=s.replace(/\b(dell|sull|all|nell|dall|quell|cos|com|dov|un|l) (?=[aeiouèh]\S)/g,"$1'").replace(/\b(cos|com|dov|c) (?=è)/g,"$1'").replace(/\s+/g," ").trim();return s.charAt(0).toUpperCase()+s.slice(1);};
 // ================================================================= DALLA RISPOSTA ALLA VOCE: una o due frasi, con i simboli detti a parole
 // 30/12/2026 (Ya: "voce rigida, tono da macchina, sembra a velocita' doppia... lenta, bassa, rassicurante, elegante"): prima le voci di qualita' alta scaricate sul dispositivo
 const VOCI={it:[/premium/i,/enhanced|ottimizzata|avanzata|migliorata/i,/natural|neural/i,/siri/i,/isabella|elsa|diego|giuseppe/i,/google/i,/federica|emma|luca|paola/i,/alice/i],en:[/premium/i,/enhanced/i,/natural|neural/i,/siri/i,/aria|jenny|sonia|ryan/i,/google uk/i,/serena|daniel|samantha|kate/i]};
 function dici(t,l){const en=l=="en";let s=" "+String(t).replace(/<[^>]+>/g,"").replace(/\*\*/g,"").replace(/&amp;/g,"&").replace(/&quot;/g,"").replace(/&[a-z]+;/g," ")+" ";
  s=s.replace(/[«»“”"]/g,"").replace(/\bS&P 500\b/g,en?"S and P 500":"S e P 500").replace(/([A-Z]{3})\/([A-Z]{3})/g,(m,a,b)=>valuta(a,en)+" "+valuta(b,en)).replace(/\bCOT\b/g,"cot").replace(/\bETF\b/g,en?"E T F":"e ti effe").replace(/\bMVRV\b/g,en?"M V R V":"emme vu erre vu").replace(/\bGDP\b/g,"G D P").replace(/\bPIL\b/g,"pil").replace(/\bUSA\b/g,en?"U S":"Stati Uniti");
  s=en?s.replace(/(\d),(\d{3})\b/g,"$1$2"):s.replace(/(\d)\.(\d{3})\b/g,"$1$2");                                                  // 4.224 -> 4224
  s=s.replace(/(\d%?)\s?[–-]\s?(?=\d)/g,en?"$1 to ":"$1, ");   // v9.791 "0,1-0,3%", "5-7 anni": un intervallo, non una sottrazione
  s=s.replace(/([−–-])(?=\d)/g,en?" minus ":" meno ").replace(/\+(?=\d)/g,en?" plus ":" più ").replace(/±/g,en?" plus or minus ":" più o meno ").replace(/(\d) ?%/g,en?"$1 percent":"$1 per cento").replace(/\$ ?([\d.,]+)/g,en?"$1 dollars":"$1 dollari").replace(/([\d.,]+) ?\$/g,en?"$1 dollars":"$1 dollari").replace(/([\d.,]+) ?€/g,en?"$1 euros":"$1 euro").replace(/€ ?([\d.,]+)/g,en?"$1 euros":"$1 euro").replace(/(\d)×/g,en?"$1 times":"$1 volte").replace(/[()]/g,", ").replace(/\s*[·|/]\s*/g,", ").replace(/ ,/g,",").replace(/,\s*,/g,",").replace(/,\s*\./g,".");
  return s.replace(/\s+/g," ").trim();}
 const valuta=(k,en)=>({EUR:["euro","euro"],USD:["dollaro","dollar"],GBP:["sterlina","pound"],JPY:["yen","yen"],CHF:["franco svizzero","swiss franc"],CAD:["dollaro canadese","canadian dollar"],AUD:["dollaro australiano","aussie dollar"],NZD:["dollaro neozelandese","kiwi dollar"],MXN:["peso messicano","mexican peso"],BRL:["real","real"],ZAR:["rand","rand"]}[k]||[k,k])[en?1:0];
 // le prime frasi della risposta (al massimo 300 caratteri), la proposta che la segue. L'avvertenza NON si dice a voce (Ya, 30/12/2026): e' scritta nella riga fissa sotto la chat
 function parlato(r){const l=r.lingua||(EN()?"en":"it"),en=l=="en",F=(r.p||[]).map(p=>dici(p,l)).filter(Boolean);let t="";for(const f of F){if(t&&(t+" "+f).length>300)break;t+=(t?" ":"")+f;if(t.length>170)break;}t=t.replace(/:$/,".");
  if(t.length>420)t=t.slice(0,t.lastIndexOf(". ",420)+1)||t.slice(0,400);
  const v=r.v&&r.v[0];if(v&&v.k=="idee")t+=" "+v.r.slice(0,3).map((x,i)=>(en?["First: ","Second: ","Third: "]:["Primo: ","Secondo: ","Terzo: "])[i]+dici(x.n.replace(/: /,", "),l)+".").join(" ");
  const pr=proposta(r);if(pr)t+=" "+dici(invito(pr,en),l);
  return t;}
 // "Spiegami il contrasto sull'oro" -> "Vuoi che ti spieghi il contrasto sull'oro?"
 const INV=[[[/^Spiegami /,"Vuoi che ti spieghi "],[/^Mostrami /,"Vuoi che ti mostri "],[/^Analizza /,"Vuoi che analizzi "],[/^Confronta /,"Vuoi che confronti "],[/^Ultimi dati usciti su /,"Vuoi sentire gli ultimi dati su "],[/^Fammi /,"Vuoi che ti faccia "],[/^(?=(Cos|Com|Quand|Quant|Qual|Perch|Dove|Chi|Che|Con ))/,"Vuoi sapere "]],
  [[/^Explain /,"Shall I explain "],[/^Show me /,"Shall I show you "],[/^Analyse /,"Shall I analyse "],[/^Compare /,"Shall I compare "],[/^Latest data on /,"Would you like the latest data on "],[/^Give me /,"Shall I give you "],[/^(?=(What|How|When|Which|Why|Where|Who))/,"Would you like to know "]]];
 const invito=(q,en)=>{const s=q.replace(/[.?!]+$/,""),x=INV[en?1:0].find(z=>z[0].test(s));if(!x)return (en?"Shall we look at this: ":"Vuoi approfondire: ")+s+"?";const c=s.replace(x[0],"");return x[1]+c.charAt(0).toLowerCase()+c.slice(1).replace(/^([ce]os'e)/i,m=>m)+"?";};
 const proposta=r=>r&&(r.idea&&r.idea.s[0]||(!r.fai&&!r.incerto&&(r.s||[])[0]))||"";
 let voce=null;const scegliVoce=l=>{const V=(TTS&&TTS.getVoices()||[]).filter(v=>v.lang.toLowerCase().replace("_","-").startsWith(l));for(const re of VOCI[l]){const x=V.find(v=>re.test(v.name+" "+v.voiceURI));if(x)return x;}return V.find(v=>v.default)||V[0]||null;};
 if(TTS&&TTS.addEventListener)TTS.addEventListener("voiceschanged",()=>{voce=null;});
 // v9.706 (Ya, 30/12/2026: "velocita' normale", "e' monotona") IL TONO: velocita' normale e un'intonazione per ogni frase, non una sola per tutto.
 //   apertura piu' viva, domanda che sale, cifre appena piu' scandite, chiusura che scende; le frasi in mezzo si alternano. pausa = silenzio dopo la frase (ms).
 function tono(f,i,n,dopo){const chiede=/\?\s*$/.test(f),cifre=(f.match(/\d/g)||[]).length>=2,elenco=/[:;]\s*$/.test(f);
  const [rate,pitch]=chiede?[1.02,1.14]:i==0?[1.03,1.06]:elenco?[1.04,1.08]:cifre?[.98,1]:i==n-1?[.99,.94]:i%2?[1.05,1.03]:[1.02,.97];
  return {rate,pitch,pausa:i>=n-1?0:elenco?130:dopo&&/\?\s*$/.test(dopo)?380:cifre?260:190};}
 function pronuncia(t,l,da=0,segna=()=>{}){return new Promise(fine=>{if(!TTS||!t){fine(false);return;}TTS.cancel();const L=(t.match(/[^.!?;:]+(?:[.!?;:](?=\d)[^.!?;:]*)*[.!?;:]*/g)||[t]).map(x=>x.trim()).filter(Boolean);let i=da,vivo=true,g=0;     // frase per frase: Chrome taglia i testi lunghi
   const chiudi=v=>{if(!vivo)return;vivo=false;clearTimeout(g);zitto=null;fine(v);};zitto=()=>{chiudi(false);TTS.cancel();};
   const vai=()=>{if(!vivo)return;if(i>=L.length){chiudi(true);return;}segna(i);const T0=tono(L[i],i,L.length,L[i+1]),u=new SpeechSynthesisUtterance(L[i++]);u.lang=l=="en"?"en-US":"it-IT";const v=scegliVoce(l);if(v)u.voice=v;u.rate=T0.rate;u.pitch=T0.pitch;u.onend=()=>setTimeout(vai,T0.pausa);u.onerror=e=>{if(e.error=="interrupted"||e.error=="canceled")chiudi(false);else vai();};clearTimeout(g);g=setTimeout(()=>chiudi(false),3500+u.text.length*180);TTS.speak(u);};vai();});}
 let zitto=null;                                                 // interrompe la voce in corso
 // ================================================================= LA RISPOSTA INTERA LETTA AD ALTA VOCE (v9.791, Ya 1/1/2027: "far ripetere la voce... per chi guida o ha poco tempo")
 // FLUSSO   icona dell'altoparlante sotto la risposta (5_volto.js, riga): tocco = legge, tocco = PAUSA, tocco = riprende dalla frase in cui era. Alla fine torna l'altoparlante
 // REGOLE   1) una lettura sola alla volta. 2) lo schermo resta acceso mentre legge (se si spegne, il telefono interrompe la voce). 3) si ferma se si chiude la chat, si fa un'altra domanda o si apre la conversazione a voce
 //          4) tutto sul dispositivo: nessun testo parte e nessun costo. 5) tabelle e grafici non si leggono: se la risposta e' quasi solo un elenco o delle notizie, si leggono le righe
 //          6) la pausa e' nostra (si annulla e si riparte dalla frase): quella del browser su Android chiude la voce e non riprende
 // DEBUG    (F12) ebAgente.voce.testo(document.querySelector(".aga:last-child")._r)   ebAgente.voce.lettura   (stato: "", "legge", "pausa")
 const lettura={acceso:true,puo:!!TTS,letti:0,stato:""};let LEG=null;   // acceso: interruttore, acceso dalla v9.791
 const testo=r=>{const l=r.lingua||(EN()?"en":"it"),P=(r.p||[]).map(x=>dici(x,l)),n=P.join(" ").length,S1=(r.sez||[]).flatMap(z=>[z.t?dici(z.t,l)+".":""].concat((z.p||[]).map(x=>dici(x,l))));
  const righe=n>220?[]:(r.v||[]).flatMap(v=>v.k=="lista"?(v.r||[]).slice(0,6).map(x=>dici(Array.isArray(x)?x.filter(z=>typeof z=="string").join(": "):x,l)+"."):v.k=="notizie"?(v.r||[]).slice(0,6).map(x=>dici(x[2]||x[0],l)+"."):v.k=="idee"?(v.r||[]).slice(0,4).map(x=>dici(x.n.replace(/: /,", "),l)+"."):[]);
  return {l,P:P.map(x=>x.replace(/([^.!?:;])$/,"$1.")),dopo:S1.concat(righe,r.dopo?[dici(r.dopo,l)]:[]).filter(x=>x.replace(/[^\p{L}\d]/gu,"").length>1)};};
 // l'icona dice da sola a che punto siamo: altoparlante, pausa, riprendi
 const tastoL=(d,st)=>{lettura.stato=st;const b=d&&$1('[data-r="leggi"]',d);if(!b)return;const t=st=="legge"?T("Pausa","Pause"):st=="pausa"?T("Riprendi","Resume"):T("Ascolta","Listen");b.classList.toggle("on",!!st);b.classList.toggle("parla",st=="legge");b.innerHTML=EA.icona(st=="legge"?"pausa":st=="pausa"?"riprendi":"voce");b.title=t;b.setAttribute("aria-label",t);};
 const spegni=x=>{if(x.luce)x.luce.then(w=>w&&w.release()).catch(()=>{});x.luce=null;};
 function smetti(){const x=LEG;if(!x)return false;LEG=null;x.vivo=0;if(zitto)zitto();x.d.querySelectorAll(".aglegge").forEach(e=>e.classList.remove("aglegge"));tastoL(x.d,"");spegni(x);return true;}
 async function leggi(d){const r=d&&d._r;if(!TTS||!r)return;
  if(LEG&&LEG.d==d){const x=LEG;if(x.vivo){x.vivo=0;if(zitto)zitto();tastoL(d,"pausa");spegni(x);return;}return corri(x);}
  smetti();if(zitto)zitto();if(LV)chiudi();const X=testo(r),E=[...d.children].filter(e=>e.tagName=="P"&&!e.classList.contains("agnota2"));LEG={d,l:X.l,L:X.P.map((t,i)=>[t,E[i]]).concat(X.dopo.map(t=>[t,null])).filter(z=>z[0]),i:0,f:0,vivo:0};lettura.letti++;console.info("[EdgeValor] agente: lettura ad alta voce,",LEG.L.length,"parti");return corri(LEG);}
 // da dove era rimasta: parte i, frase f. Ogni ripresa ha il suo numero, cosi' una voce vecchia che finisce in ritardo non manda avanti quella nuova
 async function corri(x){const n=x.vivo=(x.n=(x.n||0)+1);tastoL(x.d,"legge");x.luce=navigator.wakeLock?navigator.wakeLock.request("screen").catch(()=>null):null;const mia=()=>LEG==x&&x.vivo==n;
  for(;x.i<x.L.length;x.i++,x.f=0){const [t,e]=x.L[x.i];x.d.querySelectorAll(".aglegge").forEach(z=>z.classList.remove("aglegge"));if(e)e.classList.add("aglegge");await pronuncia(t,x.l,x.f,f=>{if(mia())x.f=f;});if(!mia())return;await new Promise(f=>setTimeout(f,260));if(!mia())return;}
  smetti();}
 addEventListener("pagehide",()=>smetti());
 // ================================================================= ASCOLTARE: una frase -> testo (null = niente detto, oppure errore gia' spiegato)
 let rec=null;
 const TASTIERA=()=>telefono()?T("Qui l'ascolto non è disponibile: tocca il microfono della tastiera e detta la domanda.","Listening is not available here: tap the microphone on your keyboard and dictate the question."):T("Questo browser non sa trascrivere la voce. Funziona con Chrome, Edge e Safari.","This browser cannot transcribe speech. It works in Chrome, Edge and Safari.");
 // i passi per ridare il permesso, sul dispositivo che l'utente ha in mano
 const PASSI={mic:()=>IOS?[T("Apri Impostazioni, App, Safari","Open Settings, Apps, Safari"),T("Tocca Microfono e scegli Consenti","Tap Microphone and choose Allow")]
   :ANDROID?INAPP?[T("Apri Impostazioni, App, EdgeValor","Open Settings, Apps, EdgeValor"),T("Autorizzazioni, Microfono, Consenti","Permissions, Microphone, Allow")]:[T("Tocca l'icona accanto all'indirizzo del sito","Tap the icon next to the site address"),T("Autorizzazioni, Microfono, Consenti","Permissions, Microphone, Allow")]
   :[INAPP?T("Apri il menu dell'app (tre puntini in alto) e scegli le autorizzazioni","Open the app menu (three dots at the top) and choose permissions"):SAFARI?T("Safari, Impostazioni, Siti web, Microfono: scegli Consenti per edgevalor.com","Safari, Settings, Websites, Microphone: choose Allow for edgevalor.com"):T("Fai clic sull'icona a sinistra dell'indirizzo e consenti il microfono","Click the icon to the left of the address and allow the microphone"),MAC?T("Se non basta: Impostazioni di Sistema, Privacy e sicurezza, Microfono, e attiva il browser","If that is not enough: System Settings, Privacy & Security, Microphone, and turn on the browser"):T("Se non basta: Impostazioni di Windows, Privacy, Microfono, e attiva il browser","If that is not enough: Windows Settings, Privacy, Microphone, and turn on the browser")],
  dettatura:()=>IOS?[T("Apri Impostazioni, Generali, Tastiera","Open Settings, General, Keyboard"),T("Accendi Abilita Dettatura","Turn on Enable Dictation")]:MAC&&SAFARI?[T("Apri Impostazioni di Sistema, Tastiera","Open System Settings, Keyboard"),T("Accendi Dettatura","Turn on Dictation")]:null};
 const errore=e=>{const d=PASSI.dettatura();return {"not-allowed":{err:T("Il microfono è bloccato. Lo sblocchi così:","The microphone is blocked. Here is how to unblock it:"),passi:PASSI.mic()},"service-not-allowed":d?{err:T("La Dettatura del dispositivo è spenta. La accendi così:","Dictation is off on this device. Here is how to turn it on:"),passi:d}:{err:TASTIERA()},"audio-capture":{err:T("Non trovo un microfono collegato.","I can't find a connected microphone.")},network:{err:T("La trascrizione non è raggiungibile: controlla la connessione.","Transcription can't be reached: check your connection."),passi:[]},"language-not-supported":{err:TASTIERA()}}[e]||{err:T("L'ascolto si è interrotto.","Listening stopped."),passi:[]};};
 function ascolta(lingua,{parziale=()=>{},partito=()=>{},suono=()=>{}}={}){return new Promise(async fine=>{try{
   if(!SR){fine({err:TASTIERA()});return;}fermaAscolto();let finale="",ultimo="",chiuso=false,sil=0,g=0;const r=rec=new SR();r.lang=lingua=="en"?"en-US":"it-IT";r.interimResults=true;r.continuous=false;r.maxAlternatives=1;
   nero("voce: preparo il microfono");
   // 30/12/2026: su alcuni telefoni SR.available non risponde mai: massimo 700 ms, poi si parte lo stesso. Su iPhone non si chiede (trascrive comunque Apple)
   try{if(SR.available&&!IOS&&await Promise.race([SR.available({langs:[r.lang],processLocally:true}),new Promise(f=>setTimeout(f,700))])=="available")r.processLocally=true;}catch(e){}
   // iPhone: voce e microfono insieme possono piantare l'app. La voce si ferma prima e si aspetta che liberi l'audio
   if(IOS&&TTS&&(TTS.speaking||TTS.pending)){TTS.cancel();await new Promise(f=>setTimeout(f,220));}if(rec!==r){fine({t:"",via:1});return;}            // sul dispositivo, dove il browser lo sa fare
   const chiudi=x=>{if(chiuso)return;chiuso=true;clearTimeout(sil);clearTimeout(g);if(rec==r)rec=null;try{r.onend=r.onresult=r.onerror=null;r.abort();}catch(e){}fine(x);};r._chiudi=chiudi;r._testo=()=>correggi(finale||ultimo);
   r.onstart=()=>{clearTimeout(g);partito();};r.onspeechstart=()=>suono(true);r.onspeechend=()=>suono(false);
   r.onresult=e=>{let f="",p="";for(let i=0;i<e.results.length;i++){const x=e.results[i];if(x.isFinal)f+=x[0].transcript+" ";else p+=x[0].transcript;}finale=f.trim();ultimo=(f+p).trim();parziale(correggi(ultimo));clearTimeout(sil);sil=setTimeout(()=>chiudi({t:correggi(finale||ultimo)}),finale&&!p?700:1700);};
   r.onerror=e=>{console.info("[EdgeValor] agente: ascolto",e.error);if(e.error=="no-speech"||e.error=="aborted")chiudi({t:""});else chiudi(errore(e.error));};r.onend=()=>chiudi({t:correggi(finale||ultimo)});
   g=setTimeout(()=>chiudi({err:TASTIERA()}),IOS||SAFARI?20000:8000);   // il tempo di leggere e accettare la richiesta del microfono
   try{r.start();}catch(e){console.warn("[EdgeValor] agente: microfono",e);chiudi({err:TASTIERA()});}
  }catch(e){console.warn("[EdgeValor] agente: ascolto",e);rec=null;fine({err:TASTIERA()});}});}
 function fermaAscolto(){if(rec&&rec._chiudi)rec._chiudi({t:""});rec=null;}
 // ================================================================= DETTATURA: il tasto microfono dentro il campo
 let detta=false,annulla=false;
 // frase rimasta a meta' ("analizza l'", "confronta oro e"): non parte, resta nel campo da completare
 const tronca=t=>/(?:['’]|\b(?:di|del|dello|della|dell|dei|delle|il|lo|la|i|gli|le|l|un|una|e|o|con|su|sul|sulla|per|tra|the|of|a|an|and|or|with|on|for|to|between))\s*$/i.test(String(t).replace(/[.?!…\s]+$/,""));
 async function dettatura(){smetti();const P=document.getElementById("ag"),F=$1(".agx-f",P),C=$1("textarea",F);if(detta){const t=rec&&rec._testo?rec._testo():"";const r=rec;if(r&&r._chiudi)r._chiudi({t});return;}
  if(!SR){avviso(TASTIERA());C.focus();return;}detta=true;nero("dettatura");F.classList.add("ascolta");const prima=C.value,ph=C.placeholder;C.placeholder=T("Ti ascolto…","Listening…");C.readOnly=true;
  const x=await ascolta(EN()?"en":"it",{parziale:t=>{C.value=(prima?prima+" ":"")+t;P._alta();},suono:v=>F.classList.toggle("sente",v)});detta=false;nero("fermo");F.classList.remove("ascolta","sente");C.placeholder=ph;C.readOnly=false;if(annulla){annulla=false;C.value=prima;P._alta();return;}P._alta();
  if(x.err){avviso(x.err,x.passi,dettatura);if(!x.passi)C.focus();return;}const q=C.value.trim();if(!q){return;}if(prima||tronca(q)){C.focus();return;}EA.manda(q);}
 // messaggio sopra il campo; con i passi resta finche' l'utente non lo chiude o riprova, da solo sparisce dopo 7 secondi
 function avviso(t,passi,riprova){const P=document.getElementById("ag"),v=$1(".agvoce-n",P);if(v)v.remove();const d=document.createElement("div");d.className="agvoce-n";d.setAttribute("role","status");d.innerHTML=`<p>${S.es(t)}</p>${passi&&passi.length?`<ol>${passi.map(x=>`<li>${S.es(x)}</li>`).join("")}</ol>`:""}${passi?`<div><button type="button" class="agb pr" data-riprova>${T("Riprova","Try again")}</button><button type="button" class="agb" data-no>${T("Scrivo io","I'll type")}</button></div>`:""}`;$1(".agx-f",P).before(d);
  d.onclick=e=>{const b=e.target.closest("button");if(!b)return;d.remove();if("riprova" in b.dataset)riprova();else $1(".agx-f textarea",P).focus();};if(!passi)setTimeout(()=>d.remove(),7000);}
 // ================================================================= DAL VIVO
 let LV=null;                                                    // {el, vuoti, prop, primo, l, vivo}
 function barra(){const P=document.getElementById("ag"),d=document.createElement("div");d.className="aglive";d.innerHTML=`<button type="button" class="agl-o" aria-label="${T("Interrompi o parla","Interrupt or speak")}"><i></i><i></i>${EA.VOLTO}</button><div class="agl-t"><b></b><span></span></div><button type="button" class="agx-b agl-x" aria-label="${T("Chiudi la conversazione a voce","End the voice conversation")}" title="${T("Chiudi","Close")}"><svg class="agi" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`;
  $1(".agx-f",P).before(d);P.classList.add("agvivo");$1(".agl-o",d).onclick=()=>{if(!LV)return;if(zitto)zitto();else if(LV.fermo){LV.fermo=false;giro();}};$1(".agl-x",d).onclick=chiudi;return d;}
 const nero=x=>{try{window.ebNero&&ebNero.passo(x);}catch(e){}};
 const mostra=(s,t,x)=>{if(!LV)return;if(LV.el.dataset.s!=s)nero("voce: "+s);LV.el.dataset.s=s;$1("b",LV.el).textContent=t;$1(".agl-t span",LV.el).textContent=x||"";};
 async function avvia(){if(LV){chiudi();return;}smetti();if(!SR){avviso(TASTIERA());const c=$1("#ag .agx-f textarea");if(c)c.focus();return;}
  if(TTS){try{const u=new SpeechSynthesisUtterance(" ");u.volume=0;TTS.speak(u);if(IOS)setTimeout(()=>{try{TTS.cancel();}catch(e){}},60);}catch(e){}}                                                     // iPhone: la voce si sblocca solo dentro un tocco
  LV={el:barra(),vuoti:0,prop:"",l:EN()?"en":"it",fermo:false};console.log("[EdgeValor] agente: conversazione dal vivo");giro();}
 function chiudi(){nero("fermo");smetti();if(detta)annulla=true;if(!LV){fermaAscolto();return;}const e=LV.el;LV=null;if(zitto)zitto();fermaAscolto();e.remove();document.getElementById("ag").classList.remove("agvivo");}
 const SI=/^(s[iì]|certo|ok|okay|vai|va bene|volentieri|perché no|dai|procedi|yes|yeah|sure|go ahead|please|go on|continue)[ .!,]*(grazie|thanks|vai|pure)?[ .!]*$/i,NO=/^(no|no grazie|non ora|no thanks|not now)[ .!]*$/i,BASTA=/^(basta|stop|fermati|chiudi|esci|ciao|a dopo|grazie basta|enough|close|bye|goodbye|quit)[ .!]*$/i;
 async function giro(){while(LV&&!LV.fermo){const v=LV;mostra("ascolto",T("Ti ascolto","Listening"),"");
   const x=await ascolta(v.l,{parziale:t=>LV==v&&mostra("ascolto",T("Ti ascolto","Listening"),t),suono:s=>v.el.classList.toggle("sente",s)});if(LV!=v)return;v.el.classList.remove("sente");
   if(x.err){chiudi();avviso(x.err,x.passi,avvia);return;}
   if(x.t&&tronca(x.t)&&x.t.split(/\s+/).length<7){await parla(T("Non ho sentito la fine: puoi ripetere?","I missed the end: could you say it again?"),v.l);continue;}
   if(!x.t){if(++v.vuoti>=2){v.fermo=true;mostra("fermo",T("Tocca il cerchio per parlare","Tap the circle to speak"),"");return;}continue;}v.vuoti=0;
   if(LV!=v)return;if(BASTA.test(x.t)){await parla(T("A presto.","See you soon."),v.l);chiudi();return;}
   let q=x.t;if(v.prop&&SI.test(q))q=v.prop;else if(NO.test(q)){v.prop="";await parla(T("Va bene. Dimmi pure.","All right. Go ahead."),v.l);continue;}
   mostra("penso",T("Ci penso","Thinking"),q);const r=await EA.manda(q);if(LV!=v)return;if(!r){continue;}if(r.muta){chiudi();return;}v.l=r.lingua||v.l;v.prop=proposta(r);
   await parla(parlato(r),v.l);if(r.dopoVoce&&LV==v)EA.azione(r.fai);}}
 async function parla(t,l){const v=LV;if(!v)return;mostra("parlo",T("Rispondo","Answering"),T("Tocca per interrompere","Tap to interrupt"));await pronuncia(t,l);if(LV==v)await new Promise(f=>setTimeout(f,250));}       // 250 ms: il microfono non sente l'ultima parola
 addEventListener("pagehide",chiudi);document.addEventListener("visibilitychange",()=>{if(document.hidden)chiudi();});
 EA.voce={lettura,leggi,smetti,testo,tono,dettatura,avvia,chiudi,correggi,parlato,dici,ascolta,puo:()=>!!SR,stato:()=>({ascolto:!!rec,vivo:!!LV,trascrizione:!!SR,voce:!!TTS&&(TTS.getVoices()||[]).length})};
})();
