/* ============================================================================================================
   7_lettore.js - v9.704 AGENTE EDGEVALOR: LE RISPOSTE AVANZATE

   Ya, 30/12/2026: "Integra quello piu' economico"; "se finiscono i token dovrebbe tornare in switch senza problemi"; "dopo switcha a risposte in casa".
   PERCHE'   sulle domande lunghe e mai viste l'agente interno ne capiva 10 su 80; un modello esterno che legge la domanda e scrive il calcolo ne fa 57 su 80.
   COME      1) l'agente interno risponde per primo, sempre (cosi' c'e' sempre una risposta pronta);
             2) se la domanda e' lunga o non l'ha capita, la domanda va alla funzione "agente-lettore" (Supabase), che restituisce un PROGRAMMA, non una risposta;
             3) il programma gira qui, in una scatola chiusa, sui dati del terminale: i numeri sono sempre i nostri;
             4) se qualcosa non va (crediti finiti, limite, rete, programma rotto) resta la risposta dell'agente interno, senza errori a schermo.
   SCATOLA   un riquadro nascosto senza rete, senza memoria e senza accesso alla pagina (iframe sandbox + regole CSP), con dentro un processo separato che si
             ferma dopo 12 secondi. Riceve le tabelle di mercato e chiede le storie dei prezzi per nome: non vede account, email, pagamenti, conversazioni.
   PARTE     domanda, al massimo le due precedenti, lingua. Mai email, nome o numeri di carta (il Guardiano li ferma prima, e il server li cancella di nuovo).
   LIMITI    decisi dal server: Premium 40 al giorno, Basic 5. Finiti quelli: una riga sola, una volta al giorno.
   DEBUG (F12): EB_AGENTE.lt.stato()   EB_AGENTE.lt.prova('return {p:[ev.mercato("GOLD").nome]}')
   ============================================================================================================ */
(function(radice){
 "use strict";
 const A=radice.EB_AGENTE=radice.EB_AGENTE||{},S=A.sa;if(!S||!A.banco||!A.calcoliPuri)return;
 const {tx,B,es}=S;
 const leggi=()=>{try{return JSON.parse(localStorage.getItem("ebAgenteAvanzate"))||{};}catch(e){return {};}},scrivi=o=>{try{localStorage.setItem("ebAgenteAvanzate",JSON.stringify(Object.assign(leggi(),o)));}catch(e){}},oggi=()=>new Date().toLocaleDateString("en-CA");
 let STORIA=[],ULT=null,fermoFino=0,reteFino=0,SCATOLA=null;
 // ================================================================= 1. LA SCATOLA
 // cio' che gira dentro il processo separato: ricostruisce "ev" con le tabelle ricevute, chiede le storie per nome e restituisce la risposta
 const DENTRO=function(){
  let n=0;const att={};
  onmessage=async m=>{const d=m.data;if(d.k!=null&&att[d.k]){const [si,no]=att[d.k];delete att[d.k];d.e?no(new Error(d.e)):si(d.v);return;}if(!d.programma)return;
   const T=d.T,IT=d.lin!="en",ev={},num=x=>typeof x=="number"&&isFinite(x),chiedi=(f,a)=>new Promise((si,no)=>{const k=++n;att[k]=[si,no];postMessage({k,f,a});});
   const loc=IT?"it-IT":"en-US",nu=(x,c)=>{const s=Math.abs(x).toLocaleString(loc,{minimumFractionDigits:c||0,maximumFractionDigits:c||0,useGrouping:true});return (x<0&&/[1-9]/.test(s)?"\u2212":"")+s;},pc=(x,c)=>{const v=nu(x,c);return (x>0&&/[1-9]/.test(v)?"+":"")+v+"%";};
   const giorno=s=>{try{return new Date(String(s).slice(0,10)+"T12:00:00Z").toLocaleDateString(IT?"it-IT":"en-GB",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"});}catch(e){return String(s);}};
   ev.oggi=T.oggi;for(const k of ["mercati","azioni","economie","paesi","tassi","fasi","calendario","onchain","portafogli","segnali"])ev[k]=()=>T[k];
   ev.mercato=id=>T.mercati.find(x=>x.id==id)||null;ev.azione=id=>T.azioni.find(x=>x.id==id)||null;ev.eventi=t=>t?T.eventi.filter(x=>x.tipo==t):T.eventi;ev.frazionamenti=id=>T.split[id]||[];
   ev.trova=t=>{if(T.trova[t])return T.trova[t];const w=String(t).toLowerCase();return T.mercati.concat(T.azioni).filter(x=>x.nome.toLowerCase().includes(w)||x.id.toLowerCase()==w).slice(0,6).map(x=>({id:x.id,tipo:x.tipo||"azione",nome:x.nome}));};
   ev.nome=(id,f,g)=>{const x=T.nomi[id];if(!x)return String(id);const s=x[f||"n"]||x.n;return g?s.charAt(0).toUpperCase()+s.slice(1):s;};
   for(const f of ["prezzi","cot","bilanci","conti","dirigenti","dividendi","grandi","uscite","tipiUscite","fedStoria"])ev[f]=(...a)=>chiedi(f,a);
   try{(0,eval)("("+d.calcoli+")")(ev,{num,IT,nu,pc,data:giorno,costo:id=>T.costi[id]==null?.1:T.costi[id]});
    const F=Object.getPrototypeOf(async function(){}).constructor,r=await new F("ev",d.programma)(ev);postMessage({fine:JSON.parse(JSON.stringify(r===undefined?null:r))});}
   catch(e){postMessage({guasto:String(e&&e.message||e).slice(0,200)});}};
 };
 const PAGINA=()=>`<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob: data:"><script>
let w=null;const su=x=>parent.postMessage(x,"*");
addEventListener("message",e=>{if(e.source!==parent)return;const d=e.data;if(d.programma){const c="("+d.dentro+")()";try{try{w=new Worker(URL.createObjectURL(new Blob([c],{type:"text/javascript"})));}catch(x){w=new Worker("data:text/javascript;charset=utf-8,"+encodeURIComponent(c));}w.onmessage=m=>su(m.data);w.onerror=x=>su({guasto:"processo: "+(x.message||"").slice(0,120)});w.postMessage(d);}catch(x){su({guasto:"processo non avviato"});}}else if(d.stop){w&&w.terminate();}else w&&w.postMessage(d);});
su({pronta:1});<\/script>`;
 // le tabelle che il programma puo' leggere: dati di mercato, mai dati dell'account
 function tabelle(ev,prog){const T={oggi:ev.oggi,mercati:ev.mercati(),azioni:ev.azioni(),economie:prova(ev.economie,[]),paesi:prova(ev.paesi,[]),tassi:prova(ev.tassi,null),fasi:prova(ev.fasi,[]),calendario:prova(ev.calendario,[]),onchain:/onchain/.test(prog)?prova(ev.onchain,null):null,portafogli:/portafogli/.test(prog)?prova(ev.portafogli,[]):[],segnali:prova(ev.segnali,null),eventi:prova(ev.eventi,[]),split:{},trova:{},costi:{},nomi:{}};
  for(const m of prog.matchAll(/["'`]([\^A-Z0-9][\^A-Z0-9.=-]{0,14})["'`]/g))if(!T.nomi[m[1]]){const x=prova(()=>ev.forme(m[1]),null);if(x)T.nomi[m[1]]=x;}for(const m of T.mercati)if(/ev\.nome\(\s*[^"'`]/.test(prog)&&!T.nomi[m.id]){const x=prova(()=>ev.forme(m.id),null);if(x)T.nomi[m.id]=x;}
  for(const m of prog.matchAll(/ev\.trova\(\s*(["'`])([^"'`$]{1,80})\1/g))T.trova[m[2]]=prova(()=>ev.trova(m[2]),[]);for(const a of T.azioni){const f=ev.frazionamenti(a.id);if(f.length)T.split[a.id]=f;}for(const m of T.mercati)T.costi[m.id]=prova(()=>ev.costo(m.id),.1);return T;}
 const prova=(f,x)=>{try{const v=f();return v===undefined?x:v;}catch(e){return x;}},PUOI=new Set(["prezzi","cot","bilanci","conti","dirigenti","dividendi","grandi","uscite","tipiUscite","fedStoria"]);
 async function esegui(programma,lin){if(typeof document=="undefined")throw new Error("solo nel browser");const az=/ev\.(?:azion|trova)/.test(programma);if(az)await S.aggiorna();await A.ta.carica(az?14000:4000);if(az&&S.prem()&&!S.ST.tav&&typeof premJ=="function")throw new Error("tavola non arrivata");const ev=A.banco(radice.D||(typeof D!="undefined"?D:{}),lin),T=S.prem()?tabelle(ev,programma):pulite(tabelle(ev,programma));
  return await new Promise((si,no)=>{const f=document.createElement("iframe");f.setAttribute("sandbox","allow-scripts");f.setAttribute("aria-hidden","true");f.tabIndex=-1;f.style.cssText="position:absolute;width:0;height:0;border:0;left:-9px;top:-9px";let chiuso=false;
   const via=()=>{if(chiuso)return;chiuso=true;clearTimeout(t);removeEventListener("message",sente);try{f.contentWindow.postMessage({stop:1},"*");}catch(e){}setTimeout(()=>f.remove(),30);},t=setTimeout(()=>{via();no(new Error("tempo scaduto"));},12000);
   const sente=async e=>{if(e.source!==f.contentWindow||chiuso)return;const d=e.data||{};if(d.pronta){try{f.contentWindow.postMessage(JSON.parse(JSON.stringify({programma,lin,T,calcoli:A.calcoliPuri.toString(),dentro:DENTRO.toString()})),"*");}catch(x){via();no(x);}return;}
    if(d.fine!==undefined){via();return si({r:d.fine,usati:ev._usati()});}if(d.guasto){via();return no(new Error(d.guasto));}
    if(d.k!=null&&PUOI.has(d.f)){let v=null,er="";try{v=await ev[d.f](...(d.a||[]).slice(0,2).map(x=>typeof x=="string"?x.slice(0,40):x));}catch(x){er=String(x&&x.message||x).slice(0,120)||"dato non disponibile";}if(!chiuso)f.contentWindow.postMessage(er?{k:d.k,e:er}:{k:d.k,v},"*");}};
   addEventListener("message",sente);f.srcdoc=PAGINA();document.body.appendChild(f);});}
 // ================================================================= 2. DALLA RISPOSTA DEL PROGRAMMA ALLA CHAT
 // nota e domande proposte le ripulisce gia' la chat (5_volto.js): qui restano testo semplice, altrimenti "S&P" diventa "S&amp;P"
 const liscio=(s,n)=>String(s==null?"":s).replace(/\*\*/g,"").replace(/[<>]/g,"").replace(/\s+/g," ").trim().slice(0,n);
 // 2.137.000.000 -> 2,1 miliardi: una cifra cosi' lunga non si legge
 const grandi=t=>t.replace(/(^|[^\d.,])(\d{1,3}(?:([.,])\d{3}){2,3}(?:\3\d{3})?)(?![\d.,]*\d)/g,(m,a,n)=>{const v=+n.replace(/[.,]/g,"");if(!(v>=1e7))return m;const [k,it,en]=v>=1e12?[1e12,"mila miliardi","trillion"]:v>=1e9?[1e9,"miliardi","billion"]:[1e6,"milioni","million"],x=v/k;return a+S.nu(x,x<100?1:0)+" "+tx(it,en);}).replace(/(milioni|miliardi) (?=[$€£])/g,"$1 di ");
 // nessun prezzo sta "sopra dal suo massimo" (foto di Ya, 31/12/2026: S&P 500 "il 6,2% sopra dal suo massimo"): il verso si raddrizza qui, per ogni risposta calcolata
 const testo=(s,n)=>es(grandi(String(s==null?"":s)).replace(/\s+/g," ").trim().slice(0,n||900)).replace(/\bcaduta\b/g,"discesa").replace(/\bCaduta\b/g,"Discesa").replace(/\bcadute\b/g,"discese").replace(/sopra(\*\*)? dal (suo )?massimo/g,"sotto$1 il $2massimo").replace(/sotto(\*\*)? dal (suo )?minimo/g,"sopra$1 il $2minimo").replace(/\b([Dd]e|[Aa]|[Dd]a|[Nn]e|[Ss]u)l (?=(?:8|11) [a-z])/g,"$1ll'").replace(/\b([Ii])l (?=(?:8|11) [a-z])/g,(m,x)=>x=="I"?"L'":"l'").replace(/degli ultimi (\d+) settimane/g,"delle ultime $1 settimane").replace(/\*\*(.+?)\*\*/g,(m,x)=>B(x)).replace(/\*\*/g,"").replace(/\b([Dd]e|[Aa]|[Dd]a|[Nn]e|[Ss]u)l (?=(?:<b>)?(?:1|8|11|8\d|8\d\d)(?:,\d+)?\s?%)/g,"$1ll'"),num=x=>typeof x=="number"&&isFinite(x);
 const GUAI=/undefined|\bNaN\b|\[object|Infinity|\$\{|https?:|\bwww\.|\bt\.me\b|@\w{3}/;
 // IL CONTO TORNA? (31/12/2026: "+223,6% in 17 anni, circa +715,5% all'anno"; "versato 14.400 €, vale 31.753 €, cioe' 121 € in piu'") due controlli che un cliente farebbe a occhio:
 // un rendimento annuo oltre il 100% o piu' grande del totale su piu' anni, e versato + guadagno diverso dal valore. Se non torna la risposta si butta
 const cifra=t=>+String(t).replace(/[.\s]/g,"").replace(",",".").replace("\u2212","-"),NONTORNA=P=>{const t=P.join(" ").replace(/\*\*|<[^>]+>/g,""),it=S.lingua()!="en",N="([+\u2212-]?\\d[\\d.,]*)",leggi1=x=>it?cifra(x):+String(x).replace(/,/g,"").replace("\u2212","-");
  let m=new RegExp(N+"\\s?% (?:all'anno|l'anno|a year|per year)").exec(t);if(m){const a=Math.abs(leggi1(m[1]));if(a>100)return "rendimento annuo";const z=new RegExp(N+"\\s?%[^.%]{0,40}\\bin (\\d[\\d.,]*) (?:anni|years)").exec(t);if(z&&leggi1(z[2])>1.5&&a>Math.abs(leggi1(z[1]))+.5)return "annuo oltre il totale";}
  m=new RegExp("(?:versato|paid in)[^\\d]{0,20}[€$]?\\s?"+N+"[^\\d]{0,80}?"+N+"\\s?[€$]?[^\\d]{0,30}(?:cioè|that is|or)\\s[€$]?\\s?"+N+"\\s?[€$]?\\s?(?:in più|more)").exec(t);if(m){const [a,b,c]=[1,2,3].map(i=>leggi1(m[i]));if(a>0&&b>0&&Math.abs(b-a-c)>Math.max(2,b*.02))return "versato piu' guadagno";}return "";};
 function componi(r){if(!r||typeof r!="object")return null;const p=(Array.isArray(r.p)?r.p:[]).filter(x=>typeof x=="string"&&x.trim()).slice(0,5);if(!p.length||GUAI.test(p.join(" ")))return null;const nt=NONTORNA(p);if(nt){console.warn("[EdgeValor] agente: il conto non torna,",nt);return null;}
  // risposta nella lingua sbagliata: non si mostra
  const L0=S.lingua()=="en"?"en":"it",altra=x=>{const l=A.linguaParole(String(x).replace(/[*\d%.,]+/g," "));return !!l&&l!=L0;};if(altra(p[0]))return null;for(let i=p.length-1;i>0;i--)if(altra(p[i]))p.splice(i,1);const v=[];
  const t=r.tabella;if(t&&Array.isArray(t.r)&&t.r.length&&Array.isArray(t.h)){const n=Math.min(5,t.h.length),R=t.r.filter(Array.isArray).slice(0,16).map(x=>Array.from({length:n},(_,i)=>testo(x[i]==null||x[i]===""?"–":x[i],60)));if(R.length&&!GUAI.test(JSON.stringify(R)))v.push({k:"tab",h:t.h.slice(0,n).map(x=>testo(x,40)),r:R});}
  const g=r.grafico;if(g&&!g.strati&&Array.isArray(g.x)&&Array.isArray(g.serie)&&g.serie.length&&g.x.length>1){const L=g.x.length,passo=Math.max(1,Math.ceil(L/260)),qui=i=>i%passo==0||i==L-1,s=g.serie.slice(0,3).filter(z=>Array.isArray(z.valori)&&z.valori.length==L).map((z,i)=>({n:testo(z.nome,30),v:z.valori.map(x=>num(x)?x:null).filter((_,j)=>qui(j)),c:["p","s","t"][i]}));
   if(s.length){if(g.tipo=="barre"&&s.length==1&&L<=24)v.unshift({k:"barre",r:g.x.map((x,i)=>[testo(x,24),num(g.serie[0].valori[i])?g.serie[0].valori[i]:0,num(g.serie[0].valori[i])?S.nu(g.serie[0].valori[i],Math.abs(g.serie[0].valori[i])<100?1:0):"–"]),et:testo(g.titolo,70)});else v.unshift({k:"linea",x:g.x.filter((_,j)=>qui(j)).map(x=>String(x).slice(0,20)),s,et:testo(g.titolo,70)});}}
  // grafici composti dal programma: descritti a strati, controllati e disegnati da 5b_grafici.js
  if(A.tela){const G=A.tela.prepara([].concat(r.grafico||[],r.grafici||[]).filter(z=>z&&(z.strati||["calore","distribuzione","dispersione","torta"].includes(z.tipo))));if(G.length&&!GUAI.test(G.map(z=>z.et||"").join(" ")))v.unshift(...G);}
  return {p:p.map(x=>testo(x)),v,b:[],s:(Array.isArray(r.s)?r.s:[]).filter(x=>typeof x=="string").slice(0,3).map(x=>liscio(x,110)).filter(x=>x&&!altra(x)),nota:r.limiti&&!altra(r.limiti)?liscio(r.limiti,360):"",solo:1,certo:1,misurato:1,calc:1,lettore:1,onesta:1};}
 // BASIC: 5 risposte avanzate al giorno sui prezzi e sui dati aperti; posizioni dei fondi, segnali, stagionalita', dirigenti e grandi investitori restano Premium
 const RIS=/\.(?:fondi|fondiPrima|indiceCot|segnale|dataCot|stagione|dirigentiCompratori|dirigentiVenditori|grandiCheHanno|grandiCheComprano|grandiCheVendono)\b|\bev\.(?:cot|grandi|segnali|dirigenti)\b/;
 const pulite=T=>{T.mercati.forEach(m=>{m.fondi=m.fondiPrima=m.indiceCot=m.dataCot=m.stagione=null;m.segnale=0;});T.azioni.forEach(a=>{a.dirigentiCompratori=a.dirigentiVenditori=a.grandiCheHanno=a.grandiCheComprano=a.grandiCheVendono=null;});T.segnali=null;return T;};
 // ================================================================= 3. QUANDO CHIEDERE
 // dopo la risposta interna: se la domanda era lunga o l'agente interno non e' sicuro. Mai per messaggi delicati, comandi, conferme
 const spento=()=>leggi().no===1,PRONTO=()=>typeof radice.ebAgenteAvanzate=="function"&&typeof document!="undefined";
 // v9.709 (Ya, 30/12/2026: "Perche' dovrei analizzare l'oro" riceveva l'analisi, non il perche'): chi chiede un perche', un parere, un confronto o un "conviene"
 //   vuole un ragionamento, quindi si chiede; restano in casa le domande secche ("analizza l'oro", "prezzo del petrolio", "cos'e' il drawdown") e i comandi
 const RAGIONE=/\b(?:perche|come mai|dovrei|devo|conviene|convien\w*|ha senso|vale la pena|secondo te|cosa ne pensi|che ne pensi|meglio|peggio|cosa (?:succede|cambia|significa per)|che differenza|quanto (?:rischio|posso|dovrei)|se (?:compro|vendo|metto|investo|sale|scende|avessi)|rischi\w*|strategia|consigli\w*|why|should i|does it make sense|worth|what if|what happens|better|worse|what do you think|advice|risk\w*)\b/,
  // comandi e domande sul servizio: li sa fare solo il terminale
  COMANDI=/^(?:crea|creami|apri|aprimi|mostra|mostrami|portami|metti|mettimi|aggiungi|scarica|imposta|attiva|disattiva|avvisami|avvertimi|spiegami questa|inventa|costruisci|create|open|show me|take me|add|download|set|alert|notify|build)\b|\b(?:abbonament\w*|premium|basic|disdi\w*|rimbors\w*|password|account|assistenza|notific\w*|alert|installa\w*|app|subscription|refund|cancel|support|edgevalor|terminale|scheda|pagina)\b/,
  SECCA=/^(?:cos e|cosa e|cosa sono|che cos e|cosa vuol dire|cosa significa|what is|what are|what does)\b/;
  // "secondo te il Nasdaq e' troppo alto?" chiede un parere, non l'indicatore RSI
 const PARERE=/\b(?:secondo te|cosa ne pensi|che ne pensi|conviene|dovrei|troppo (?:alt[oaie]|bass[oaie]|car[oaie]|tirat[oaie])|do you think|should i|too (?:high|low|expensive|stretched))\b/;
 function serve(q,r){if(!r||r.guardia||r.umano||r.fai||r.aMe||r.conferma&&!r.incerto||r.chiede||r.nascondi||r.lab&&!PARERE.test(A.norma(q))||r.premessa&&r.solo||r.forn||r.lettore)return false;const t=A.norma(q).replace(/[^a-z0-9%]+/g," ").trim(),n=t.split(" ").filter(w=>/[a-z0-9]/.test(w)).length;if(n<3)return false;if(r.incerto||r.prudente||r.parziale)return true;if(A.di&&A.di.vuole(q))return true;if(COMANDI.test(t)&&n<=14)return false;if(n>=9)return true;if(SECCA.test(t)&&n<=7)return false;if(RAGIONE.test(t))return true;if(r.calcolo||r.certo||r.chiuso)return false;return n>=6&&A.capisci(q).pt<.85;}
 // il collegamento lo fa il terminale (web/js/51_agente.js): questo file non vede mai l'accesso dell'utente
 const chiama=async(corpo,ms)=>(await radice.ebAgenteAvanzate(corpo,ms))||{no:"guasto"};
 const esito=(g,e)=>{if(g)chiama({gettone:g,esito:e},8000).catch(()=>{});};
 // una riga sola, una volta al giorno, quando le risposte avanzate sono finite
 function avviso(j){const g=oggi();if(leggi().av==g)return "";scrivi({av:g});return j.premium?tx(`Hai usato le ${j.limite} risposte avanzate di oggi: tornano domani. Intanto continuo io con quelle essenziali.`,`You have used today's ${j.limite} advanced answers: they are back tomorrow. Meanwhile I carry on with the essential ones.`):tx(`Hai usato le ${j.limite} risposte avanzate di oggi: tornano domani. Con Premium sono ${j.altri} al giorno.`,`You have used today's ${j.limite} advanced answers: they are back tomorrow. With Premium you get ${j.altri} a day.`);}
  // "solo risposte interne" / "riattiva le risposte avanzate": si decide parlando, vale per questo dispositivo
 function comando(q){const t=A.norma(q);if(t.split(" ").length>9)return null;const no=/\b(?:solo|usa solo|only|use only)\b.{0,20}\b(?:risposte interne|internal answers)\b|\b(?:spegni|disattiva|togli|niente|turn off|disable|no)\b.{0,14}\b(?:risposte avanzate|advanced answers)\b/.test(t),si=!no&&/\b(?:attiva|riattiva|accendi|turn on|enable)\b.{0,14}\b(?:risposte avanzate|advanced answers)\b/.test(t);if(!no&&!si)return null;scrivi({no:no?1:0});
  return {p:[no?tx("Fatto: da qui in poi rispondo solo con i calcoli del terminale e le tue domande restano su questo dispositivo.","Done: from now on I answer only with the terminal's own calculations and your questions stay on this device."):tx("Fatto: le risposte avanzate sono attive.","Done: advanced answers are on.")],v:[],b:[],s:[no?tx("Riattiva le risposte avanzate","Turn on advanced answers"):tx("Analizza l'oro","Analyse gold")],solo:1,certo:1};}
 // "e adesso conviene?": il mercato e' quello di cui si stava parlando
 const M9=()=>{try{const o=radice.ebAgente.memoria().o;return o&&["m","c","f","i","t"].includes(o.t)?[o]:[];}catch(e){return [];}};
 // i pulsanti portano alla scheda del mercato di cui si parla, non a quella capitata nella risposta di casa
 const tasti=(r,O)=>{const o=(O.length?O:M9())[0];if(o)try{const z=S.oggetto(o);if(z&&z.b&&z.b.length)return z.b.slice(0,2);}catch(e){}return (r.b||[]).slice(0,2);};
 const disegna=async(z,d,l)=>{const G=[];for(const n of z.grafici||[]){const f=A.di&&A.di.script[n];if(!f||!d.O.length)continue;try{const x=await f(d.ev,{O:[d.O[0]],P:null,N:[],fette:[]});if(x&&x.grafici)G.push(...x.grafici);}catch(e){}}return componi({p:z.p,grafici:G,s:z.s});};
 // "e rispetto ad Apple?": il confronto e' con il mercato di cui si stava parlando, quindi servono i dati di tutti e due
 let ULTO=[];const CONFR=/\b(?:rispetto|confront\w*|contro|meglio|peggio|invece|versus|vs|compared?|better|worse|against)\b/;
 async function migliora(q,r,passo=()=>{}){try{if(!S.ST.az&&typeof ebElencoAz=="function")await S.aggiorna();const n0=A.norma(q).trim(),G=A.oggetti(q),OGG=G.O.length==1&&ULTO.length&&ULTO[0].k!=G.O[0].k&&CONFR.test(n0)?[ULTO[0],G.O[0]]:G.O.length?G.O:M9(),
    // le domande prima partono solo se questa da sola non si capisce ("e l'argento?", "e nel 2008?"): meno testo in viaggio, e la libreria serve anche a conversazione avviata
    dipende=n0.split(" ").length<=7||!G.O.length||/^(?:e|ed|ma|ok|allora|poi|anche|invece|and|but|then|so|what about)\b/.test(n0),c=dipende?STORIA.slice(-2):[];STORIA=STORIA.concat(String(q).slice(0,400)).slice(-4);const an=A.ds&&!(r&&(r.guardia||r.umano||r.fai||r.aMe||r.chiede||r.nascondi||r.forn||r.premessa&&r.solo))&&A.ds.vuole(q,OGG);
   // L'ANALISTA DI CASA: stessi fatti, nessun costo. Parla lui quando le risposte avanzate sono finite, spente o irraggiungibili
   const casa=async()=>{if(!an)return r;try{const o=OGG;if(!o.length)return r;const d=await A.ds.dossier(o,q),z=A.ds.casa(d,q.length,/\b(?:analizz\w*|analis[ie]|360|complet\w*|analy[sz]e|analysis|full)\b/.test(n0));if(!z)return r;const w=await disegna(z,d,S.lingua()=="en"?"en":"it");if(!w)return r;A.ds.nota(q,z.p);w.via="casa";ULTO=OGG.slice(0,1);w.b=tasti(r,G.O);w.capito=r.capito;w.lingua=r.lingua;w.fonti=(d.usati||[]).filter(u=>u[1]).slice(0,4).map(u=>es(u[0])+" "+S.data(u[1]));return w;}catch(e){console.info("[EdgeValor] agente: analista di casa,",e.message);return r;}};
   if(an&&(!PRONTO()||spento()||Date.now()<reteFino||Date.now()<fermoFino))return casa();if(!PRONTO()||spento()||Date.now()<reteFino||!an&&!serve(q,r))return r;
   const l=S.lingua()=="en"?"en":"it",fermo=Date.now()<fermoFino,corpo={d:String(q).slice(0,600),l,c,n:G.T.filter(x=>x.w).slice(0,4).map(x=>({w:String(x.w).slice(0,40),k:x.k}))};if(fermo)corpo.solo=1;   // risposte finite o servizio fermo: si guarda solo in libreria
   // la scatola funziona su questo browser? si prova una volta sola, prima di consumare una domanda dell'utente
   if(!await(SCATOLA=SCATOLA||esegui("return {p:['ok']}","it").then(()=>true,e=>{console.warn("[EdgeValor] agente: scatola non disponibile",e.message);try{radice.ebErrore&&ebErrore("Agente, scatola",e);}catch(_){}return false;})))return r;
   // L'ANALISTA (7c_analista.js): legge i numeri gia' misurati e ci ragiona sopra. Se non riesce, si continua con il programma e poi con la risposta di casa
   if(an&&!fermo){const x=await A.ds.rispondi(q,OGG,c,l,chiama,passo);if(x&&x.guardia&&A.gd.per){const g=A.gd.per(x.guardia,q);return g?Object.assign({v:[],b:[],s:[]},g,{capito:r.capito}):r;}
    if(x&&x.r){const w=componi(x.r);if(w){ULT={quando:Date.now(),no:"",analista:1};console.info("[EdgeValor] agente: risposta analista");w.via="analista";ULTO=OGG.slice(0,1);w.b=tasti(r,G.O);if(!leggi().detto){scrivi({detto:1});w.nota=tx("Per le domande più complesse il testo, senza i tuoi dati, è letto da un servizio esterno. Se preferisci, scrivi «solo risposte interne».","For harder questions the text, without your data, is read by an external service. If you prefer, write “only internal answers”.");}w.capito=r.capito;w.lingua=r.lingua;w.fonti=(x.usati||[]).filter(u=>u[1]).slice(0,4).map(u=>es(u[0])+" "+S.data(u[1]));return w;}}
    if(x&&x.no=="limite"){fermoFino=Date.now()+6e5;const a=avviso(x.j);const w=await casa();if(a)w.p=(w.p||[]).concat(a);return w;}if(x&&(x.no=="rete"||x.no=="accesso"))reteFino=Date.now()+6e4;return casa();}
   if(!fermo)passo(tx("Ragiono sulla domanda","Thinking about the question"));let j=await chiama(corpo,fermo?6000:24000);ULT={quando:Date.now(),no:j.no||"",libreria:!!j.libreria,restano:j.restano};
   if(!j.programma){if(fermo)return r;if(j.no=="limite"){fermoFino=Date.now()+6e5;const a=avviso(j);if(a)r.p=(r.p||[]).concat(a);}else if(j.no=="rete"||j.no=="accesso")reteFino=Date.now()+6e4;else if(j.no)fermoFino=Date.now()+(j.no=="guasto"?6e4:6e5);return r;}
   if(!S.prem()&&RIS.test(j.programma)){esito(j.gettone,"riuscito");const c=S.chiuso(null,tx("Per questa domanda servono posizioni degli investitori, segnali o stagionalità.","This question needs investor positions, signals or seasonality."));return r.incerto||r.prudente?Object.assign({v:[],s:r.s||[]},c,{capito:r.capito,lingua:r.lingua}):r;}
   passo(tx("Faccio il calcolo sui dati del terminale","Running the calculation on the terminal's data"));let z=null,w=null;
   // una risposta della libreria adattata a un altro mercato: se qui non torna non e' sbagliata lei, si chiede un calcolo nuovo
   if(j.adattato){try{z=await esegui(j.programma,l);w=componi(z.r);}catch(e){}if(!w){if(fermo)return r;j=await chiama(Object.assign({},corpo,{nuovo:1}),24000);if(!j.programma)return r;z=null;}}
   if(!z)try{z=await esegui(j.programma,l);}catch(e){if(!/tavola non arrivata/.test(e.message))esito(j.gettone,"rotto");console.warn("[EdgeValor] agente: calcolo avanzato",e.message);try{radice.ebErrore&&ebErrore("Agente, calcolo avanzato",new Error(String(e.message).slice(0,80)));}catch(_){}return r;}
   if(z.r&&z.r.guardia&&A.gd.per){const g=A.gd.per(z.r.guardia,q);return g?Object.assign({v:[],b:[],s:[]},g,{capito:r.capito}):r;}
   if(!w)w=componi(z.r);if(!w){esito(j.gettone,"rotto");return r;}if(!j.adattato)esito(j.gettone,"riuscito");w.gettone=j.gettone||null;w.via=j.libreria?"libreria":"avanzata";
   // le parole le scrive l'analista dopo aver visto i numeri; se non riesce restano quelle del calcolo
   if(!fermo&&A.ds&&A.ds.rileggi&&typeof z.r=="object"){passo(tx("Rileggo il risultato","Reading the result"));const k=await A.ds.rileggi(q,l,w,j.programma,chiama).catch(()=>null),y=k&&componi({p:k.p,s:k.s});if(y){w.p=y.p;if(y.s&&y.s.length)w.s=y.s;w.nota="";}}console.info("[EdgeValor] agente: risposta "+w.via);
   // la prima volta su questo dispositivo si dice chi legge la domanda, e come tenerla in casa
   if(!j.libreria&&!leggi().detto){scrivi({detto:1});w.nota=(w.nota?w.nota+" ":"")+tx("Per le domande più complesse il testo, senza i tuoi dati, è letto da un servizio esterno. Se preferisci, scrivi «solo risposte interne».","For harder questions the text, without your data, is read by an external service. If you prefer, write “only internal answers”.");}w.capito=r.capito;w.lingua=r.lingua;w.fonti=(z.usati||[]).filter(u=>u[1]).slice(0,4).map(u=>es(u[0])+" "+S.data(u[1]));return A.co&&A.co.verifica?A.co.verifica(w,null,null):w;
  }catch(e){console.warn("[EdgeValor] agente: risposte avanzate",e);return r;}}
 A.lt={DENTRO,RIS,comando,migliora,serve,esegui,componi,voto:(r,v)=>{if(r&&r.gettone)esito(r.gettone,v>0?"su":"giu");},azzera:()=>{STORIA=[];ULTO=[];if(A.ds)A.ds.azzera();},riparti:()=>{fermoFino=reteFino=0;},accese:x=>{if(x==null)return !spento();scrivi({no:x?0:1});return x;},stato:()=>({accese:!spento(),ultima:ULT,fermoFino}),NONTORNA,prova:(p,l)=>esegui(p,l||"it").then(z=>componi(z.r))};
})(typeof globalThis!="undefined"?globalThis:window);
