/* ---------- AGENTE EDGEVALOR · 4. CONVERSARE (v9.700) ----------
   Unisce tutto: capisce la domanda (1), ricorda di cosa si parlava, sceglie la risposta (2) o l'analisi (3), adatta il tono.
   MEMORIA della conversazione (solo in pagina, sparisce chiudendo): ultimo oggetto, ultimo argomento, ultima risposta, tono.
     "com'è messo l'oro?" ... "e l'argento?" ... "e a febbraio?" ... "più semplice" ... "mostramelo" ... "perché?"
   TUTELA (richiesta di Ya, 30/12/2026): l'agente non dice mai "compra" o "vendi". A chi chiede un consiglio o una previsione
     risponde con i dati a favore e contro. "Non consulenza finanziaria, la responsabilita' resta tua" sta UNA volta sola, nella
     riga fissa sotto la chat (5_volto.js), sempre in vista: ripeterla in ogni risposta era un doppione (Ya, 30/12/2026).
   PADRONE DI CASA: saluto(scheda) e nota(scheda) parlano per primi, con una riga sui dati di oggi.
   DEBUG (F12): await ebAgente.chiedi("com'è messo l'oro?") */
(function(radice){
 const A=radice.EB_AGENTE=radice.EB_AGENTE||{},S=A.sa,R=A.ra,{tx,B,es,se,pc,nu,con,Con,vb,dq,cSolito,cAnalizza}=S;
 let C={},K=null,M={o:null,t:null,r:null,l:null,tono:"",n:0};
 A.concetto=id=>Object.prototype.hasOwnProperty.call(C,id)?C[id]:undefined;
 let QE=new Map();                                             // domanda proposta dall'agente -> argomento: qui non si sbaglia mai
 A.conoscenza=k=>{K=k;QE=new Map();k.concetti.forEach(c=>[c.qi,c.qe].forEach(q=>QE.set(A.parole(q).join(" "),c.id)));C={};k.concetti.forEach(c=>C[c.id]=c);A.preparaOggetti(k.entita);A.vocabolario(k.vocabolario);A.preparaNomi(k.concetti);if(A.legami)A.legami(k.legami);if(A.re)A.re.metti(k.replica);};
 const tit=c=>S.lingua()=="en"?c.en[0]:c.it[0];
 const min=s=>s.charAt(0).toLowerCase()+s.slice(1);
 // --- domande che continuano il discorso, sull'argomento o sull'oggetto ---
 const seguito=c=>[c.r.map(i=>C[i]).filter(Boolean).slice(0,2).map(x=>dq(x.id)),c.fi?tx("Spiegalo più semplice","Explain it more simply"):null].flat().filter(Boolean);
 const bottone=c=>S.vai(tx("Mostrami dov'è","Show me where it is"),c.s,c.q||null,tit(c));
 // --- spiegazione di un argomento nel tono giusto ---
 function spiega(c,tono,conDato=true){const p=[],en=S.lingua()=="en"?"e":"i";
  if(tono=="facile"&&c["f"+en])p.push(es(c["f"+en]));
  else if(tono=="tecnico"&&c["t"+en])p.push(S.fraseC(c,"d"),`<i>${es(c["t"+en])}</i>`);
  else{p.push(S.fraseC(c,"d"));if(tono!="breve")p.push(S.fraseC(c,"l"));}
  const r={p,v:[],b:[bottone(c)],s:seguito(c)};
  if(conDato&&tono!="breve"&&S.F[c.id]&&!["prezzo_abb","premium","prova","aggiornamento","costo"].includes(c.id)){let d=null;try{d=S.F[c.id](null,c,"",[]);}catch(e){}
   // un solo esempio dal vivo: se c'e' quello della lampadina (3c_idee.js) il dato della scheda non si ripete; una frase che finisce con i
   // due punti presenta una tabella, quindi o compaiono insieme o non compare nessuna delle due
   if(d&&!d.chiuso&&d.p&&d.p.length){const f=(d.v||[])[0],due=/:$/.test(d.p[0].replace(/<[^>]+>/g,"").trim()),es2=tono!="tecnico"&&A.id&&A.id.haEsempio(c.id);if(!es2&&!(due&&!f)){r.p.push(`<span class="agora">${tx("Oggi","Today")}</span> `+d.p[0]);if(f&&(due||f.k!="tab"))r.v=[f];}r.b=(d.b||[]).slice(0,2);if(!r.b.length)r.b=[bottone(c)];}}
  if(c.p&&!S.prem())r.b=[S.bPrem()].concat(r.b.filter(x=>x.f!="premium")).slice(0,2);
  if(c.fi&&!tono)r.ver={tipo:"tema"};return r;}
 // --- toni: "piu' semplice", "tecnicamente", "in breve" ---
 function tonoDi(t){return /\b(semplic|facil|principiant|bambin|parole povere|terra terra|simple|simply|easy|beginner|like i ?m five|plain)/.test(t)?"facile":/\b(tecnic|nel dettaglio|formula|esatt|precis|avanzat|technical|detail|exact|advanced|formula)/.test(t)?"tecnico":/\b(in breve|breve|due parole|veloce|sintesi|riassum|short|brief|quick|nutshell)/.test(t)?"breve":"";}
 const vuoleGrafico=t=>/\b(grafico|andamento|storico|nel tempo|negli anni|curva|chart|graph|over time|history|historical|trend of|evolution)\b/.test(t);
 const vuoleAnalisi=t=>/\b(analizz|analisi|approfond|ragion|valuta(?:zione)?\b|quadro completo|studia|analys|analyz|deep|assess|evaluate|full picture)/.test(t);
 // --- risposta quando l'agente non ha capito: propone, non inventa ---
 function nonCapito(x){const L=x?x.argomenti.filter(a=>a[1]!="-"&&a[0]>.05).slice(0,3).map(a=>C[a[1]]).filter(Boolean):[];
  return {p:[L.length?tx("Non sono sicuro di aver capito. Intendi una di queste?","I'm not sure I understood. Do you mean one of these?"):tx("Questo non è tra i dati del terminale, quindi non te lo invento. Ecco cosa posso fare:","This is not among the terminal's data, so I won't make it up. Here is what I can do:")],v:[],b:[],s:L.length?L.map(c=>dq(c.id)):esempi(),incerto:true};}
 const esempi=()=>[tx("Analizza l'oro","Analyse gold"),tx("Cosa comprano i grandi investitori?","What are large investors buying?"),tx("Confronta S&P 500 e Nasdaq","Compare S&P 500 and Nasdaq"),tx("Quale portafoglio fa per me?","Which portfolio is right for me?")];
 const schedaOra=()=>{try{const m=document.getElementById("tvmodal");if(m&&!m.hidden)return "grafico";const s=document.querySelector(".wrap>section.on");return s?s.id:"sig";}catch(e){return "sig";}};
 // --- punto della giornata: le cose che contano oggi, dai dati ---
 function punto(){const p=[],m=S.F.macro&&S.F.macro(null,C.macro),r=S.F.rischio3m(null,C.rischio3m),c=S.F.cot(null,C.cot),e=S.prossimi(1)[0],b=S.F.crypto(null,C.crypto),ix=S.F.azionario(null,C.azionario);
  if(ix)p.push(ix.p[0]);if(m)p.push(m.p[0]);if(c)p.push(c.p[1]);if(b)p.push(b.p[0]);if(r)p.push(r.p[0]);if(e)p.push(tx(`Prossimo appuntamento: ${B(S.nomeE(e))}, ${S.giornoOra(e.utc)}.`,`Next appointment: ${B(S.nomeE(e))}, ${S.giornoOra(e.utc)}.`));
  return {p:[`<b>${tx("Il punto di oggi","Today's summary")}</b>`],v:[{k:"lista",r:p}].concat(ix&&ix.v?ix.v:[]),b:[S.vai("Dashboard","sig",".nd-regime")],s:[tx("Quali mercati hanno posizioni estreme?","Which markets have extreme positions?"),tx("Che dati escono questa settimana?","What data is out this week?"),tx("Analizza l'S&P 500","Analyse the S&P 500")]};}
 // --- consiglio e previsione: dati a favore e contro, mai un ordine ---
 async function consiglio(x,o,prev,passo){let r;
  if(o&&o.t!="o"&&o.t!="p"&&o.t!="t"){r=await R.analisi(o,passo);}else if(o)r=S.oggetto(o);
  if(r){r.p.unshift(prev?tx(`Nessuno può sapere dove ${vb(o,"andrà","andranno")} ${con(o,0,1)}. Posso dirti cosa mostrano i dati oggi.`,`Nobody can know where ${con(o,0,1)} will go. I can tell you what the data shows today.`):tx(`Se comprare o vendere ${con(o,0,1)} lo decidi tu: io ti mostro i dati a favore e contro.`,`Whether to buy or sell ${con(o,0,1)} is your decision: I show you the data for and against.`));return r;}
  if(prev){const q=S.F.rischio3m(null,C.rischio3m);if(q){q.p.unshift(tx("Nessuno può prevederlo. Si può però misurare quante volte è successo.","Nobody can predict it. But we can measure how often it happened."));return q;}}
  const soldi=x.numeri.find(n=>n.s||n.v>=100);
  return {p:[tx("Non scelgo io al posto tuo, ma posso aiutarti a decidere bene. Tre domande, in ordine:","I don't choose for you, but I can help you decide well. Three questions, in order:")],v:[{k:"lista",r:[tx(`${B("Quanto puoi vedere scendere")} il capitale senza vendere? Da qui dipende il profilo.`,`${B("How far can you see")} your capital fall without selling? The profile depends on this.`),tx(`${B("Per quanto tempo")} non ti servono questi soldi? Sotto i 3 anni il rischio di uscire in perdita è alto.`,`${B("For how long")} will you not need this money? Under 3 years the risk of leaving at a loss is high.`),tx(`${B("Quanto ti costano gli ordini?")} Con capitali piccoli le commissioni pesano più dei mercati.`,`${B("How much do orders cost you?")} With small capital fees weigh more than markets.`)]}],
   b:[{n:tx("Fai il questionario (1 minuto)","Take the questionnaire (1 minute)"),f:"questionario"},S.vai(tx("Guarda i portafogli","Look at the portfolios"),"port",".np-top")],s:[soldi?tx(`${nu(soldi.v)} euro nel portafoglio moderato`,`${nu(soldi.v)} euro in the moderate portfolio`):tx("Con quanto posso iniziare?","How much do I need to start?"),tx("Confronta conservativo e aggressivo","Compare conservative and aggressive"),tx("Cos'è il drawdown?","What is drawdown?")]};}
 // --- comandi: "apri...", "portami..." ---
 function apri(x,o,c){if(o&&(!c||["grafico","alert","cot","stag","finestra","vol","regime_vol"].includes(c.id))){if(c&&/^(stag|finestra)$/.test(c.id))return azione({f:"stag",a:o},tx("Ti apro la Stagionalità ","Opening the seasonality ")+con(o,"di"));if(c&&/vol/.test(c.id)&&(o.t=="m"||o.t=="f"))return azione({f:"volat",a:o.k},tx("Ti apro la Volatilità ","Opening the volatility ")+con(o,"di"));if(c&&c.id=="cot"&&o.t=="m")return azione({f:"cot",a:o.k},tx("Ti apro nel Report COT: ","Opening in the COT report: ")+S.nomeOgg(o));if(c&&c.id=="alert")return azione({f:"alert",a:o},tx("Ti apro l'alert ","Opening the alert ")+con(o,"su"));
    const a=o.t=="t"?{f:"titolo",a:o.k}:o.t=="p"?{f:"paese",a:o.k}:o.t=="o"?{f:"profilo",a:o.k}:o.t=="i"?{f:"vai",a:{s:"azioni",q:".azidx"}}:o.t=="c"&&!/grafico|chart/.test(A.norma(x.q))?{f:"moneta",a:o.k}:{f:"grafico",a:R.spec(o)};return azione(a,tx("Ti apro ","Opening ")+(o.t=="t"||o.t=="o"||o.t=="p"?tx("la pagina ","the page ")+con(o,"di"):o.t=="i"?con(o):tx("il grafico ","the chart ")+con(o,"di")));}
  if(c){const sp={premium:{f:"premium"},prezzo_abb:{f:"premium"},disdetta:{f:"premium"},app:{f:"app"},assistenza:{f:"assistenza"},scelta_profilo:{f:"questionario"},novita:{f:"novita"},account:{f:"profiloUtente"},lista:{f:"profiloUtente"},collabora:{f:"link",a:"../legale/#collabora"},privacy:{f:"link",a:"../legale/#privacy"},grafico:{f:"scegliGrafico"}}[c.id];return azione(sp||{f:"vai",a:{s:c.s,q:c.q||null,lab:tit(c)}},tx("Ecco: ","Here it is: ")+tit(c));}
  return null;}
 const azione=(a,t)=>({p:[es(t)+"."],v:[],b:[Object.assign({n:tx("Aprilo di nuovo","Open it again")},a)],s:[tx("Spiegami questa pagina","Explain this page")],fai:a});
 // --- istruzioni passo per passo per le funzioni del terminale ---
 const PASSI={alert:o=>[[tx("Apri il grafico del mercato","Open the market's chart"),tx("Tocca «Alert» in alto","Tap “Alert” at the top"),tx("Scrivi il livello e scegli campanella, email o telefono","Enter the level and choose bell, email or phone")],o?{f:"alert",a:o}:{f:"scegliGrafico"},o?tx("Crea l'alert","Create the alert"):tx("Scegli il mercato","Choose the market")],
  disdetta:()=>[[tx("Apri il Profilo e «Gestisci abbonamento»","Open your Profile and “Manage subscription”"),tx("Premi «Disdici abbonamento»","Press “Cancel subscription”"),tx("Conferma: Premium resta attivo fino alla scadenza","Confirm: Premium stays active until it expires")],{f:"premium"},tx("Gestisci abbonamento","Manage subscription")],
  app:()=>[[tx("Apri «Installa l'app»","Open “Install the app”"),tx("Scegli iPhone, Android, Mac o Windows","Choose iPhone, Android, Mac or Windows"),tx("Segui i 2 tocchi indicati","Follow the 2 taps shown")],{f:"app"},tx("Installa l'app","Install the app")],
  pdf:()=>[[tx("Apri Portafogli e scegli il profilo","Open Portfolios and choose the profile"),tx("Scorri fino in fondo","Scroll to the bottom"),tx("Tocca «Scarica PDF»","Tap “Download PDF”")],{f:"vai",a:{s:"port",q:".np-al"}},tx("Portami lì","Take me there")],
  mio_conto:()=>[[tx("Apri Portafogli e scegli il profilo","Open Portfolios and choose the profile"),tx("Tocca «Il mio conto»","Tap “My account”"),tx("Scrivi il capitale o le quote che hai","Enter your capital or the shares you own")],{f:"vai",a:{s:"port",q:".np-al"}},tx("Portami lì","Take me there")],
  indicatori:()=>[[tx("Apri il grafico di un mercato","Open a market's chart"),tx("Tocca «Indicatori»","Tap “Indicators”"),tx("Scegli media mobile, RSI, MACD o altri","Choose moving average, RSI, MACD or others")],{f:"scegliGrafico"},tx("Scegli il mercato","Choose the market")],
  lingua:()=>[[tx("Sul computer: IT / EN in alto a destra","On a computer: IT / EN at the top right"),tx("Sul telefono: apri il Profilo e scegli la lingua","On a phone: open the Profile and choose the language")],{f:"lingua"},tx("Switch to English","Passa all'italiano")],
  lista:()=>[[tx("Cerca il titolo, il mercato o il paese","Search the stock, market or country"),tx("Tocca la stellina accanto al nome","Tap the star next to the name"),tx("Lo ritrovi nella tua lista, nella barra laterale","You find it in your list, in the sidebar")],null],
  account:()=>[[tx("Scrivi la tua email nella finestra di accesso","Enter your email in the login window"),tx("Apri il link che ricevi (guarda anche nello spam)","Open the link you receive (check spam too)"),tx("Se non arriva, richiedilo: vale solo l'ultimo","If it does not arrive, request it again: only the latest works")],{f:"assistenza"},tx("Scrivi ad Assistenza","Write to Support")],
  notifiche:()=>[[tx("Apri la campanella in alto","Open the bell at the top"),tx("Accendi le notifiche su questo dispositivo","Turn on notifications on this device"),tx("Su iPhone installa prima l'app nella schermata Home","On iPhone install the app on the Home Screen first")],{f:"novita"},tx("Apri le notifiche","Open notifications")]};
 const passi=(id,o)=>{const f=PASSI[id];if(!f)return null;const [L,a,n]=f(o);return {p:[S.fraseC(C[id],"d")],v:[{k:"passi",r:L}],b:a?[Object.assign({n},a)]:[],s:seguito(C[id])};};
 const inG=(...g)=>i=>i.m&&g.includes(i.m.g),GRUPPI_I=[[/\b(forex|valut\w*|cambi|currenc\w*|fx)\b/,inG("Valute")],[/\b(metall\w*|metals?)\b/,inG("Metalli")],[/\b(energ\w*|petrol\w*|oil)\b/,inG("Energia")],[/\b(agricol\w*|cereali|grains?|farm\w*)\b/,inG("Cereali","Soft","Bestiame")],[/\b(materie prime|commodit\w*)\b/,inG("Metalli","Energia","Cereali","Soft","Bestiame")],[/\b(crypto|cripto\w*|coins?)\b/,i=>i.m&&["BTC","ETH"].includes(i.k)],[/\b(borse?|indic[ei]|azion\w*|stocks?|indices|index|equit\w*)\b/,i=>i.tipo=="settori"||i.m&&i.m.g=="Indici azionari"],[/\b(obbligazion\w*|bond\w*|titoli di stato|treasur\w*)\b/,inG("Tassi USA")]];
 // ================================================================= FRASI CHE NON LASCIANO DUBBI
 // Poche regole, ognuna provata sulle 10.230 domande vere (30/12/2026): giuste da 9 volte su 10 in su. Servono dove nessuna parola nomina l'argomento.
 const soldi=x=>x.numeri.some(n=>n.s||n.v>=100&&!n.p),PERD="in perdita|in rosso|in negativo|sotto|in the red|negative|losing|at a loss",SUBI="subito|appena|immediat\\w*|instantly|immediately|as soon as|right after|right away|straight away|quando apro|when i open",
  reSPR=new RegExp("\\b("+PERD+")\\b[^?]{0,40}\\b("+SUBI+")\\b|\\b("+SUBI+")\\b[^?]{0,40}\\b("+PERD+")\\b"),
  FRASI=[["disdetta","fai",t=>/\b(cancel|stop|end|disdi\w*|annull\w*|interromp\w*|chiud\w*)\b[^?]{0,30}\b(subs?|subscription|abbonament\w*|piano|plan|rinnov\w*|renew\w*|premium)\b/.test(t)&&!/\b(account|profilo|dati|data)\b/.test(t)],
   ["notifiche","fai",t=>/\b(basta|smett\w*|troppe|non voglio|unsubscribe|disattiv\w*|turn off|spegn\w*|stop sending|stop)\b[^?]{0,24}\b(e ?-?mails?|mails?|notific\w*|notifications?|messagg\w*|avvis[io]|push)\b|\b(avvis[io]|notific\w*|notifications?)\b[^?]{0,30}\b(non (?:mi )?arriv\w*|not (?:arriv|com|show|work)\w*|never (?:arriv|com)\w*)\b|\bnon (?:mi )?arriv\w*[^?]{0,20}\b(avvis[io]|notific\w*)\b/.test(t)],
   ["capitale_min","val",(t,x)=>soldi(x)&&/\b(bast\w*|abbastanza|enough|sufficient\w*|posso (?:gia )?(?:iniziare|partire|cominciare)|can i (?:start|begin))\b/.test(t)&&!/\b(stop|leva|leverage|rischi\w*|risk)\b/.test(t)],
   ["long_short","def",(t,x)=>!x.oggetti.length&&/\b(guadagn\w*|profit\w*|make money|earn(?:ing)?)\b[^?]{0,40}\b(scend\w*|ribass\w*|cal[ao]\w*|croll\w*|goes? down|going down|fall\w*|drop\w*)\b/.test(t)],
   ["spread","def",t=>/\b(apro|aperta|aperto|open\w*|entro|enter\w*|compro|buy)\b/.test(t)&&reSPR.test(t)&&!/\b(minus|segno|sign)\b/.test(t)],
   ["pac","def",t=>/\b(ogni mese|al mese|every month|monthly|each month|a month|fiss[oa]|fixed amount)\b/.test(t)&&/\b(tutto (?:subito|insieme|dentro|in una volta)|in one go|lump|all at once|at once|all in one)\b/.test(t)],
   ["vix_mossa","val",t=>/\bvix\b/.test(t)&&/\b(al giorno|giornalier\w*|daily|a day|per day|in a day|swing\w*)\b/.test(t)],
   ["macro","stato",t=>/\brisk[- ]?on\b.*\brisk[- ]?off\b|\brisk[- ]?(?:on|off) (?:environment|mood|mode|regime|fase|clima|market|mercato|adesso|ora|now|today|oggi)\b/.test(t)],
   ["bilancio_fed","val",t=>/\b(balance sheet|bilancio)\b/.test(t)&&/\b(fed|federal reserve|central bank|banca centrale)\b/.test(t)],
   ["breakeven","val",t=>/\binfla\w*/.test(t)&&/\b(bonds?|obbligaz\w*|mercat\w*|markets?|investitor\w*|investors?)\b[^?]{0,24}\b(pric\w*|scont\w*|aspett\w*|expect\w*|preved\w*)\b/.test(t)],
   ["reazione","val",t=>/\b(nell'ora|in quell'ora|entro un'ora|un'ora dopo|first hour|within the hour|within an hour|(?:an? |one |the )?hour after|(?:nei|in|the) (?:primi |first )?60 minut\w*)\b/.test(t)&&/\b(esce|escono|uscit\w*|dat[oi]|cpi|nfp|fed|release\w*|data|number|report|print|notizi\w*|news|payrolls?|inflaz\w*|inflation)\b/.test(t)],
   ["edgevalor","def",t=>/\b(?:sta|questa|quest'|sto|questo|this|the|l')\s?(?:app|applicazione|sito|site|website|terminale|terminal|programma|piattaforma|platform)\b/.test(t)&&/\b(a (?:che|cosa) serve|cosa fa|che fa|cos'e|what (?:is|does)|what's|what is it for)\b/.test(t)&&!/\b(install\w*|scaric\w*|download\w*)\b/.test(t)],
   ["dividendo","quando",(t,x)=>x.oggetti.some(o=>o.t=="t")&&/\b(get paid|pays? (?:me|out)|mi pag\w*|stacc\w*|cedol\w*)\b/.test(t)],
   ["ricavi","val",(t,x)=>x.oggetti.some(o=>o.t=="t")&&/\b(sta vendendo|vende|vendite|venduto|sales|sells?|selling|sold)\b/.test(t)&&/\b(piu|meno|more|less|cresc\w*|cal[aio]\w*|grow\w*|fall\w*|anno scorso|last year|anni|years)\b/.test(t)&&!/\b(insider\w*|dirigent\w*|azioni proprie|quote)\b/.test(t)]];
 const frase=(t,x)=>FRASI.find(f=>f[2](t,x))||null;
 // argomenti del servizio (prezzi, pagamenti, account): mai se la frase parla di un mercato o di un titolo ("when do i get paid if i hold coca cola");
 // il prezzo dell'abbonamento solo se si parla di costi ("il prezzo e' salito piu' di quanto giustificano i tassi" non lo e'). Provato sulle 522 domande vere.
 const SERVIZIO=new Set("prezzo_abb premium basic prova disdetta pagamento account elimina invita".split(" ")),reABB=/\b(abbon\w*|premium|subscri\w*|edgevalor|account)\b/,rePRE=/\b(abbon\w*|premium|basic|piano|piani|pag[ao]\w*|cost[aio]|costare|subscri\w*|subs?|plans?|pay\w*|paid|pricing|fee|fees|sconto|discount|al mese|month|monthly|mensile|annuale|yearly|annual|anno|year|worth|vale|cheap\w*|soldi|money|edgevalor|terminale|terminal|how much|quanto)\b/;
 const fuoriServizio=(x,O,t)=>{const M1=O.some(z=>["m","f","c","t","i"].includes(z.t))&&!reABB.test(t),via=a=>SERVIZIO.has(a[1])&&(M1||a[1]=="prezzo_abb"&&!rePRE.test(t));if(!x.argomenti.some(via))return;x.argomenti=x.argomenti.filter(a=>!via(a));const tot=Math.max(.5,x.argomenti.reduce((a,b)=>a+b[0],0));x.argomenti.forEach(a=>{a[0]/=tot;});x.argomento=x.argomenti.length?x.argomenti[0][1]:"-";x.pt=x.argomenti.length?x.argomenti[0][0]:0;};
 // ================================================================= LA DOMANDA
 async function chiedi(q,opz={}){const passo=opz.passo||(()=>{});q=String(q||"").trim().slice(0,400);if(!q)return null;const M0={o:M.o,t:M.t,l:M.l,tono:M.tono},q0=q;q=A.numeri(q,A.linguaParole(q)||(typeof EB_LANG!="undefined"?EB_LANG:"it"));await S.aggiorna();if(S.ST.az&&!A._tit){A.preparaTitoli(S.ST.az.titoli,K.ambigue);A._tit=1;}
  const x=A.capisci(q),t=A.norma(q),ui=typeof EB_LANG!="undefined"?EB_LANG:"it";S.lingua(x.lingua||(M.n?S.lingua():ui));
  let O=x.oggetti.slice(),c=C[x.argomento]||null,atto=x.atto,tono=tonoDi(t);fuoriServizio(x,O,t);c=C[x.argomento]||null;
  let forte=!!c&&(x.nomi[c.id]||0)>0;
  // la rete e' indecisa fra argomenti della stessa scheda ("i fondi comprano o vendono?": speculatori, flussi, netto): insieme sono una risposta
  if(c&&!forte&&x.pt<.32&&!(c.s&&x.pt>=.12&&x.argomenti.reduce((a,b)=>a+(C[b[1]]&&C[b[1]].s==c.s?b[0]:0),0)>=.5))c=null;
  if(!c&&["def","leggi","fonte","affidabile"].includes(atto)){const n=Object.keys(x.nomi).sort((a,b)=>x.nomi[b]-x.nomi[a])[0];if(n){c=C[n];forte=true;}}      // la rete e' incerta ma nella frase c'e' il nome di un argomento
  const esatto=C[QE.get(A.parole(q).join(" "))];if(esatto){c=esatto;forte=true;O=O.filter(z=>(c.t||"").includes(z.t));if(/^(cos'e|cosa (sono|vuol)|chi |what (is|are|do|does) |who )/.test(t)&&!/^what (is|are) (the )?(risk|interest)/.test(t))atto="def";else if(atto=="def"||atto=="consiglio"||atto=="fuori")atto="val";}
  if(!esatto){const f=frase(t,x);if(f){c=C[f[0]];forte=true;if(!["def","leggi","perche","affidabile"].includes(atto)||!["long_short","pac","spread","edgevalor"].includes(f[0]))atto=f[1];}}
  // --- lezioni (3e_controllo.js): cio' che l'utente ha corretto vale piu' della rete; un'interpretazione bocciata non si ripete
  const lz=opz.forza?{a:opz.forza}:A.co&&!opz.muta?A.co.applica(x,q):null;if(lz){c=lz.a&&C[lz.a]||null;forte=!!c;if(["fuori","ciao","grazie","chi","si","no","critica","schermo"].includes(atto))atto="val";}
  // --- il discorso continua: "e l'argento?", "e a febbraio?", "perché?", "più semplice" ---
  const corta=A.parole(q).length<=5,eCont=/^(e |ed |and |what about |invece |ma )/.test(t+" ");
  if(eCont&&O.length&&!c&&M.t&&corta&&M.t!="dollaro"&&(!C[M.t]||!C[M.t].t||C[M.t].t.includes(O[0].t)))c=C[M.t];
  // il dollaro e' un argomento ma anche un mercato: "come va il dollaro?" vuole il mercato, "cos'e' il dollar index?" la spiegazione
  if(c&&c.id=="dollaro"&&!["def","leggi","fonte"].includes(atto)){const U=x=>x.t=="m"&&["USD","DXY"].includes(x.k);if(!O.some(U))O=[{t:"m",k:"DXY"}].concat(O);if(!O.some(z=>!U(z))||eCont){O=eCont&&O.some(z=>!U(z))?O.filter(z=>!U(z)):O;c=null;forte=false;}}
  if(!O.length&&M.o&&(corta||eCont)&&(c?(c.t||"").includes(M.o.t)&&!["scelta_profilo","confronto_profili","port"].includes(c.id):R.periodo(q)||/perche|lo |ne |quello|questo|\bit\b|that|this/.test(t))&&!["def","leggi","vai","fai","alto","basso"].includes(atto))O=[M.o];
  if(A.id)await A.id.pronto(opz.attesa||1600);if(O[0]&&["m","f"].includes(O[0].t))await Promise.all([S.storia(O[0]),O[0].t=="m"&&S.SIMB[O[0].k]?S.chiusure(S.SIMB[O[0].k]):null]);
  if(!O.length&&A.dv){const z=A.dv.qui(q);if(z){O=[z];if(!c||!(c.t||"").includes("p"))c=null;if(["fuori","ciao"].includes(atto))atto="stato";}}                      // "com'e' messa l'economia qui?"
  const o=O[0]||null,P=R.periodo(q),fine=r=>{x.dubbio=!!c&&!forte&&!lz&&x.argomento==c.id&&x.pt<.9;const z=chiudi(r,q0,o,c,atto,x);if(z)z.prima=M0;return z;};
  // --- parole che non lasciano dubbi: correggono l'argomento scelto dalla rete ---
  if(o&&/\b(insieme (a|al|all|allo|alla|ai|agli|alle|con)|together with|correlat\w*|correlazion\w*|correlation)\b/.test(t.replace(/'/g," "))){c=C.corr;forte=true;}
  if(atto=="quando"&&c&&["cot","punteggio","segnali","speculatori"].includes(c.id)){c=C.uscita_cot;forte=true;}
  if(atto=="quando"&&c&&["port","simulato","confronto_profili"].includes(c.id)){c=C.rotazione;forte=true;}
  // --- ora, data, posto dell'utente e "qui" (3f_dove.js)
  if(A.dv&&!(lz&&lz.a)){const r=A.dv.domanda(q);if(r)return fine(r);}
  // --- laboratorio: creare indicatori parlando, provarne i segnali, quale e' piu' adatto (3g_laboratorio.js)
  if(A.la&&!(lz&&lz.a)){let r=null;try{r=await A.la.domanda(q,passo,M);}catch(e){console.warn("[EdgeValor] agente: laboratorio",e);try{radice.ebErrore&&ebErrore("Agente, laboratorio",e);}catch(_){}}if(r){c=null;const w=chiudi(r,q0,r.mercato||o,null,atto,x);if(w)w.prima=M0;return w;}}
  // --- bilancio e dividendo di un titolo (prima dei grandi investitori: "Berkshire paga il dividendo?" parla dell'azienda, non di Buffett)
  {const oT=O.find(z=>z.t=="t"),T2t=O.filter(z=>z.t=="t");if(T2t.length==2&&c&&["ricavi","margine","roe","pe","fcf","fondamentali"].includes(c.id)){const r=await S.contiADue(T2t[0].k,T2t[1].k,c.id,passo);if(r)return fine(r);}if(oT&&c&&!(O.length>1&&O.filter(z=>z.t=="t").length>1)&&(!M.o||O.length)){if(c.id=="dividendo"&&atto!="def"){const r=await S.dividendoDi(oT.k,passo);if(r)return fine(r);}if(["ricavi","margine","roe","pe","fcf","fondamentali"].includes(c.id)){const r=await S.bilancioDi(oT.k,c.id,passo);if(r)return fine(r);}}}
  // --- idee e spunti: prima le domande proposte (alla lettera), poi "dammi un'idea", "mappa dei mercati", "idee sull'oro" ---
  if(A.re&&!(lz&&lz.a)){const r=await A.re.domanda(q,passo);if(r)return fine(r);}
  if(A.id&&!(lz&&lz.a)){const r=await A.id.domandaIdee(q,opz.interesse,passo);if(r)return fine(r);
   if((A.id.CERCA.test(t)||A.id.DOVEC.test(t)&&!O.length)&&!/\b(pubblic\w*|publish|post(are|o)?|condivid\w*|share|commun\w*|elimin\w*|modific\w*|delete|edit|scriv\w*|write|pagin\w*|crea\w*|create|nuova|new)\b/.test(t)&&!/^(cos'e|cosa vuol|cosa sono|che cos|what (is|are|does)) /.test(t)){
    const g=GRUPPI_I.find(z=>z[0].test(t));if(o&&["m","f"].includes(o.t)&&!g){const i=A.id.del(o);if(i)return fine(await A.id.mostra(i,passo));}
    else if(!o||g){const f=g?(i=>g[1](i)):A.id.DOVEC.test(t)?(i=>i.tipo=="contrasto"):null,L=A.id.scelte(opz.interesse,3,f),e=A.id.oggi(opz.interesse,L);if(e)return fine(e);const z=A.id.oggi(opz.interesse);if(z){z.p.unshift(tx("Su questo gruppo oggi non vedo niente di netto. Ecco invece gli spunti più chiari.","I see nothing clear in this group today. Here are the clearest ideas instead."));return fine(z);}}}}
  // --- dialogo ---
  if(["facile","altro","esempio"].includes(atto)&&!O.length&&(M.t||M.o)&&corta)return fine(continua(atto));
  if(atto=="si"&&corta&&M.r){const b=(M.r.b||[])[0];if(b)return fine(Object.assign({p:[tx("Ecco.","Here it is.")],v:[],b:[],s:M.r.s||[]},{fai:b}));}
  if(!O.length&&!forte&&!c||["ciao","grazie","chi","critica","no"].includes(atto)&&!forte&&!O.length){const d=dialogo(atto,x,t);if(d)return fine(d);}
  if(atto=="schermo"&&!O.length&&!forte)return fine(pagina());
  if(atto=="punto"&&!O.length&&!forte)return fine(punto());
  if(atto=="aiuto"&&!O.length&&!forte)return fine(dialogo("aiuto",x,t));
  // --- cause ed effetti: "cosa muove l'oro?", "se la Fed taglia i tassi?", "perché le azioni scendono?" ---
  const LL=R.leggiLegame?R.leggiLegame(q,M.l):null;
  if(LL&&!vuoleAnalisi(t)&&(LL.tipo=="legame"||!(c&&forte&&["def","leggi"].includes(atto)&&!/\b(se|quando|if|when)\b/.test(t)))){const r=await R.legame(q,M.l,passo);if(r){M.l=r.legame;return fine(r);}}
  // --- trading: leva su un mercato, quanto si puo' muovere in N giorni, rapporto tra rischio e obiettivo ---
  {const rr=R.rapporto(q);if(rr)return fine(rr);
   const lv=(t.match(/(?:leva|leverage)\D{0,6}(?:1\s*[:a]\s*)?(\d+)|(\d+)\s*x\b/)||[]).slice(1).find(Boolean);
   if(lv&&o&&["m","f","i","c"].includes(o.t)){if(!R.aperto(o))return fine(S.chiuso(null,tx(`Con la storia dei prezzi ${con(o,"di",1)} ti dico quante volte la leva ${lv} avrebbe azzerato il capitale.`,`With the price history ${con(o,"di",1)} I can tell you how often ${lv}x leverage would have wiped out the capital.`)));const r=await R.rischioLeva(o,+lv,passo);if(r)return fine(r);}
   const g=R.orizzonte(q);if(g&&o&&["m","f","i","c"].includes(o.t)&&/\b(muov|muover|oscill|arriv|range|intervall|escursion|swing|move|go|reach|far)/.test(t)){if(!R.aperto(o))return fine(S.chiuso(null,tx(`Con la storia dei prezzi ${con(o,"di",1)} calcolo l'intervallo atteso in ${g} sedute.`,`With the price history ${con(o,"di",1)} I compute the expected range over ${g} sessions.`)));const r=await R.mossa(o,g,passo);if(r)return fine(r);}}
  // --- calcoli con i numeri scritti dall'utente ---
  if(x.numeri.length&&(atto=="calcolo"||/(rischio|risk|stop|leva|leverage|recuper|recover|tornare pari|break even)/.test(t)||/\b\d{1,3} ?x\b/.test(t)&&/\b(euro|eur|xsx|conto|account|capital\w*|mean\w*|signific\w*|margin\w*|soldi|money)\b/.test(t)&&!/\b(p\/e|utili|earnings|multipl\w*)\b/.test(t)||x.numeri.some(n=>n.s)&&(o&&o.t=="o"||/portafogl|portfolio|anni|years/.test(t)))){const r=R.calcolo(q,x.numeri,o);if(r)return fine(r);}
  // --- due oggetti: confronto o legame ---
  if(O.length>1&&(atto=="confronto"||vuoleGrafico(t)||!c||["corr","confronto_profili","scelta_profilo","port","paesi"].includes(c.id))){if(c&&c.id=="corr"){const r=S.F.corr(o,c,q,O);if(r)return fine(r);}const r=await R.confronto(O[0],O[1],passo,P);if(r)return fine(r);}
  // --- consigli e previsioni ---
  if(atto=="consiglio"&&!(c&&forte&&["scelta_profilo","capitale_min","prezzo_abb","premium","alert"].includes(c.id))&&(!c||!forte||O.length))return fine(await consiglio(x,o,false,passo));
  const passato=P&&(["da","indietro","anno"].includes(P.tipo)||P.tipo=="mese"||P.tipo=="giorni");
  if(atto=="previsione"&&!(passato&&o)&&(!c||O.length||["rischio3m","recessione"].includes(c.id)))return fine(await consiglio(x,o,true,passo));
  // --- comandi ---
  if(atto=="vai"&&!(P&&o)){const r=apri(x,o,c);if(r)return fine(r);}
  if((atto=="fai"||atto=="vai")&&c&&PASSI[c.id])return fine(passi(c.id,o));
  if(c&&c.id=="alert"&&(o||atto=="fai"))return fine(passi("alert",o));
  if(c&&c.id=="stop"&&o){const r=await R.stop(o);if(r)return fine(r);}
  // --- un oggetto e un periodo: "oro a febbraio", "nasdaq nel 2022" ---
  if(o&&P&&["m","f","c","i"].includes(o.t)){if(!R.aperto(o))return fine(S.chiuso(null,tx(`Per ${con(o,0,1)} posso calcolare il risultato di qualsiasi periodo, anno per anno, dalla storia dei prezzi.`,`For ${con(o,0,1)} I can compute the result of any period, year by year, from price history.`)));passo(tx("Prendo la storia dei prezzi","Fetching price history"));const st=(P.tipo=="mese"||P.tipo=="giorni");passo(st?tx("Calcolo anno per anno","Computing year by year"):tx("Calcolo rendimento e drawdown","Computing return and drawdown"));const r=st?await R.stagPeriodo(o,P):await R.resa(o,P,c&&c.id=="drawdown"?"dd":"");if(r)return fine(r);}
  if(o&&c&&["drawdown","rendimento","simulato"].includes(c.id)&&["m","f","i","c"].includes(o.t)){if(!R.aperto(o))return fine(S.chiuso(null,tx(`Rendimento e drawdown ${con(o,"di",1)} si calcolano dalla storia dei prezzi.`,`Return and drawdown ${con(o,"di",1)} are computed from price history.`)));const r=await R.resa(o,P,c.id=="drawdown"?"dd":"");if(r)return fine(r);}
  // --- grafico dentro la conversazione ---
  if(vuoleGrafico(t)&&atto!="def"&&atto!="fai"&&(o||c)){let v=R.andamento(c?c.id:"",o);if(!v&&o&&R.simbolo(o)&&R.aperto(o)){const r=await R.resa(o,{tipo:"indietro",giorni:366,n:1,u:365.25});if(r)return fine(r);}
   if(v){const base=o?S.oggetto(o,{corto:1}):S.F[c.id]&&S.F[c.id](null,c,q,[]);return fine({p:base?base.p.slice(0,2):[S.fraseC(c,"d")],v:[v],b:base?base.b:[bottone(c)],s:base?base.s:[]});}}
  // --- un titolo: conti usciti, attese, prossima data, notizie ---
  if(o&&o.t=="t"&&(c&&c.id=="utili"||atto=="perche"||vuoleAnalisi(t)||/\b(ultim\w* dat\w*|dati usciti|ultim\w* cont\w*|trimestral\w*|risultat\w*|bilanc\w*|notizi\w*|novita|latest|results?|earnings|reported|news|last quarter)\b/.test(t))){const r=await S.ultimiDati(o.k,passo);if(r){if(atto=="perche"&&!r.chiuso)r.nota=tx("Non attribuisco il movimento a una causa sola: qui vedi conti e notizie recenti.","I don't pin the move on a single cause: here you see recent results and news.");return fine(r);}}
  // --- solo un oggetto: quadro rapido oppure analisi completa ---
  if(o&&(!c||["azionario","crypto","paesi","port","grafico","speculatori","indice"].includes(c.id)||atto=="def"&&S.cosa(o)&&["materie","dollaro","obbligazioni"].includes(c.id)||!forte&&x.pt<.6)){
   if(["m","f","c"].includes(o.t)&&(vuoleAnalisi(t)||atto=="perche")){const r=await R.analisi(o,passo);if(r){if(atto=="perche")r.p.unshift(tx(`Il terminale non legge i titoli dei giornali, quindi non ti do un motivo inventato. Ecco cosa si vede nei dati ${con(o,"di",1)}:`,`The terminal does not read the headlines, so I won't make up a reason. Here is what the data ${con(o,"di",1)} shows:`));return fine(r);}}
   const r=S.oggetto(o);if(r){const w=atto=="def"&&S.cosa(o);if(w){r.p=[w].concat(r.p.slice(0,2));forte=true;}if(["m","f","c"].includes(o.t)&&R.aperto(o)||o.t=="t"&&S.prem())r.ver={tipo:"ogg",o};if(["m","f"].includes(o.t)&&atto!="prezzo")r.s=[cAnalizza(o)].concat(r.s).slice(0,3);if(atto=="prezzo")r.p=r.p.slice(0,2);return fine(r);}
   {const w=atto=="def"&&S.cosa(o);if(w){forte=true;return fine({p:[w],v:[],b:[],s:esempi()});}}
   if(["m","f","i","c","t","p"].includes(o.t))return fine({p:[tx(`${Con(o,"su",1)} in questo momento non ho un dato affidabile da mostrarti.`,`I don't have a reliable figure to show you for ${con(o,0,1)} right now.`)],v:[],b:[],s:esempi()});}
  // --- argomento ---
  if(c){const verso=atto=="basso"?"basso":"alto",dato=()=>{try{return S.F[c.id]?S.F[c.id](o,c,q,O,verso):null;}catch(e){console.warn("[Agente] dato",c.id,e);return null;}};
   if(["val","alto","basso","stato","prezzo","quando","perche","confronto","previsione"].includes(atto)){const r=dato();if(r){r.s=r.s&&r.s.length?r.s:seguito(c);if(atto=="perche"&&!r.chiuso)r.p.push(S.fraseC(c,"l"));return fine(r);}if(atto=="quando"){const u=(S.F.calendario(null,C.calendario)||{}).v;const e=spiega(c,tono||M.tono,false);return fine(e);}}
   if(atto=="fonte"){const f=C.fonti,r=spiega(c,"tecnico",false);if(!c.ti&&c.id!="fonti"&&c.id!="aggiornamento")r.p.push(S.fraseC(f,"d"));return fine(c.id=="aggiornamento"?dato()||r:r);}
   if(atto=="affidabile"){const e={cot:"risultato_cot",punteggio:"risultato_cot",segnali:"risultato_cot",stag:"affidabile",simulato:"fuori_campione",port:"fuori_campione",edgevalor:"fonti"}[c.id];return fine(spiega(C[e]||c,tono,false));}
   if(["prezzo_abb","prova","premium"].includes(c.id))return fine(dato()||spiega(c,tono));
   if(o&&c.t&&!["def","leggi"].includes(atto)){const r=dato();if(r)return fine(r);}
   return fine(spiega(c,tono||M.tono));}
  return fine(dialogo(atto,x,t)||nonCapito(x));}
 // --- "piu' semplice", "dimmi di piu'", "un esempio" sull'ultima cosa detta ---
 function continua(atto){const c=C[M.t];if(!c){if(M.o){return S.oggetto(M.o)||nonCapito(null);}return dialogo("aiuto");}
  if(atto=="facile"){const r=spiega(c,"facile",false);M.tono="facile";if(!c.fi)r.p=[S.fraseC(c,"d")];const d=S.F[c.id]&&(()=>{try{return S.F[c.id](M.o,c,"",[]);}catch(e){return null;}})();if(d&&d.p&&!d.chiuso){r.p.push(`<span class="agora">${tx("Per esempio, oggi","For example, today")}</span> `+d.p[0]);}r.s=[tx("Fammi un esempio con i numeri","Give me an example with numbers"),tx("E in modo tecnico?","And in technical terms?")];return r;}
  if(atto=="esempio"){let d=null;const pr={cot:"GOLD",cot_index:"GOLD",punteggio:"GOLD",commercials:"GOLD",netto:"GOLD",flussi:"GOLD",oi:"GOLD",carry:"USDJPY",stag:"SP500",vol:"SP500",settimana_media:"SP500",ath:"BTC"}[c.id];const o=M.o||(pr?{t:pr.length==6&&/[A-Z]{6}/.test(pr)&&!["NASDAQ"].includes(pr)?"f":pr=="BTC"?"c":"m",k:pr}:null);try{d=S.F[c.id]&&S.F[c.id](o,c,"",[]);}catch(e){}
   if(["leva","dimensione","stop","drawdown","costo_vol","sharpe"].includes(c.id)){const q=c.id=="leva"?"leva 10 con 1000 euro":c.id=="drawdown"||c.id=="costo_vol"?"recupero 30%":"capitale 10000 euro rischio 1% stop 2%",z=A.oggetti(q);d=R.calcolo(q,z.num,null)||d;}
   if(d)return Object.assign(d,{p:[tx("Con i numeri di adesso:","With today's numbers:")].concat(d.p)});const r=spiega(c,"facile",false);r.p.push(S.fraseC(c,"l"));return r;}
  const r=spiega(c,"tecnico",true);r.p=r.p.slice(-2);const n=C[c.r[0]];if(n)r.p.push(tx(`È legato a ${B(tit(n))}: ${min(S.fraseC(n,"d"))}`,`It is linked to ${B(tit(n))}: ${min(S.fraseC(n,"d"))}`));return r;}
 const pagina=()=>{const s=schedaOra(),v=K.visite[s];if(!v)return {p:[tx("Questa parte non ha ancora una visita guidata. Dimmi cosa vuoi capire e te lo spiego.","This part has no guided tour yet. Tell me what you want to understand and I will explain it.")],v:[],b:[],s:esempi()};
  const n=S.lingua()=="en"?2:1;return {p:[tx(`${B(v.it)}, in ${v.passi.length} ${v.passi.length==1?"punto":"punti"}. Te li mostro uno alla volta sulla pagina.`,`${B(v.en)}, in ${v.passi.length} ${v.passi.length==1?"point":"points"}. I will show them to you one at a time on the page.`)],v:[{k:"passi",r:v.passi.map(p=>p[n])}],b:[{n:tx("Inizia la visita","Start the tour"),f:"visita",a:s,cls:"pr"}],s:note(s).s||[]};};
 function dialogo(atto,x,t){const D1={
  ciao:()=>{const h=new Date().getHours();return {p:[(h<12?tx("Buongiorno","Good morning"):h<18?tx("Buon pomeriggio","Good afternoon"):tx("Buonasera","Good evening"))+"! "+tx("Da cosa partiamo?","Where shall we start?")],s:[tx("Fammi il punto di oggi","Give me today's summary"),...esempi().slice(0,2)]};},
  grazie:()=>({p:[tx("Prego. Se vuoi andiamo avanti.","You're welcome. We can go on if you like.")],s:(M.r&&M.r.s||esempi()).slice(0,3)}),
  chi:()=>({p:[S.fraseC(C.spazio_agente,"d"),S.fraseC(C.spazio_agente,"l")],s:[tx("Cosa sai fare?","What can you do?"),...esempi().slice(0,2)]}),
  aiuto:()=>({p:[tx("Posso fare sei cose:","I can do six things:")],v:[{k:"lista",r:[tx(`${B("Spiegare")} ogni numero e grafico del terminale, in modo semplice o tecnico.`,`${B("Explain")} every number and chart in the terminal, simply or technically.`),tx(`${B("Analizzare")} un mercato mettendo insieme più fonti.`,`${B("Analyse")} a market by combining several sources.`),tx(`${B("Confrontare")} due mercati, titoli, paesi o portafogli.`,`${B("Compare")} two markets, stocks, countries or portfolios.`),tx(`${B("Calcolare")} posizione, leva, recupero di una perdita, periodi stagionali.`,`${B("Calculate")} position size, leverage, recovery from a loss, seasonal periods.`),tx(`${B("Costruire")} un indicatore descritto a parole, metterlo sul grafico e provarne i segnali.`,`${B("Build")} an indicator from your words, put it on the chart and test its signals.`),tx(`${B("Portarti")} nella scheda giusta e illuminare il punto che ti interessa.`,`${B("Take you")} to the right tab and highlight the part you need.`)]}],s:esempi().slice(0,2).concat(tx("Inventa un indicatore nuovo","Invent a new indicator"))}),
  critica:()=>{const L=M.x?M.x.argomenti.filter(a=>a[1]!="-"&&a[1]!=M.t).slice(0,3).map(a=>C[a[1]]).filter(Boolean):[];return {p:[tx("Hai ragione, non ho centrato la domanda. Intendevi una di queste?","You're right, I missed the point. Did you mean one of these?")],b:[{n:tx("Scrivi all'Assistenza","Write to Support"),f:"assistenza"}],s:L.length?L.map(c=>dq(c.id)):esempi()};},
  no:()=>({p:[tx("Va bene. Dimmi tu.","All right. Your call.")],s:esempi()}),si:()=>({p:[tx("Dimmi pure.","Go ahead.")],s:esempi()}),
  fuori:()=>({p:[tx("Qui rispondo solo sui mercati e sul terminale, dove ho dati veri.","Here I only answer about markets and the terminal, where I have real data.")],s:esempi()}),
  punto,schermo:pagina,altro:()=>M.t||M.o?continua("altro"):D1.aiuto(),facile:()=>M.t?continua("facile"):D1.aiuto(),esempio:()=>M.t?continua("esempio"):D1.aiuto(),
  consiglio:null,fai:null};const f=D1[atto];if(!f)return null;const r=f();return Object.assign({p:[],v:[],b:[],s:[]},r);}
 // --- NIENTE DOPPIONI: se il dato e' gia' nella scheda che l'utente ha davanti, l'agente non lo ridisegna in chat. Ne dice il
 //     significato e, col pulsante, illumina il punto della pagina. Le figure che la pagina non ha (analisi, confronti, calcoli) restano.
 function senzaDoppioni(r){const qui=schedaOra(),v=(r.b||[]).find(b=>b.f=="vai"&&b.a&&b.a.s==qui),m=(r.b||[]).find(b=>({cot:"assets",moneta:"btc",paese:"paesi",profilo:"port",stag:"stag",volat:"volat"})[b.f]==qui),b=v||m;
  if(!b||r.analisi||r.calc||r.legame||r.fai)return;const via=["scala","barre","tab","pila","mesi"];if(!(r.v||[]).length||!r.v.every(f=>via.includes(f.k)))return;
  if(r.p.length==1&&/:$/.test(r.p[0].replace(/<[^>]+>/g,"").trim()))return;                    // la frase introduce proprio quella tabella
  r.v=[];r.qui=true;r.b=[Object.assign({},b,{n:tx("Mostramelo nella pagina","Show me on the page")})].concat(r.b.filter(x=>x!=b));}
 // --- PROPOSTE DOPO LA RISPOSTA: una domanda che invita ad andare avanti e 2-3 scelte pronte, legate a cio' che si e' appena visto
 function proponi(r,o,c){if(r.idee)return r;if(r.incerto||r.fai||r.legame&&r.s.length)r.invito=r.invito||(r.fai?"":r.incerto?"":tx("Vuoi andare più a fondo?","Would you like to go deeper?"));else if(!r.invito){
   if(o&&["m","f"].includes(o.t)){const v=o.t=="m"?S.vicino(o.k):[],a=v[0]&&{t:"m",k:v[0]};if(a){r.s=r.s.slice(0,2).concat(r.analisi?tx(`Confronta ${con(o)} e ${con(a)}`,`Compare ${con(o)} and ${con(a)}`):cAnalizza(a));r.invito=tx("Vuoi approfondire o passare a un mercato collegato?","Go deeper or move to a related market?");}else r.invito=tx("Vuoi approfondire?","Would you like to go deeper?");}
   else if(o&&o.t=="p"){const L=(((typeof D!="undefined"&&D.paesi)||{}).paesi||[]),x=L.find(p=>p.iso==o.k),y=x&&L.find(p=>p.iso!=o.k&&p.gr==x.gr);if(y&&!r.s.some(z=>/^(Confronta|Compare)/.test(z)))r.s=[tx(`Confronta ${con(o)} e ${con({t:"p",k:y.iso})}`,`Compare ${con(o)} and ${con({t:"p",k:y.iso})}`)].concat(r.s).slice(0,3);r.invito=tx("Vuoi confrontare un altro paese?","Compare with another country?");}
   else if(o&&o.t=="o"||c&&["port","rendimento","simulato","confronto_profili"].includes(c.id))r.invito=tx("Vuoi vedere come cambia con un altro profilo?","See how it changes with another profile?");
   else if(r.calc)r.invito=tx("Vuoi provare con altri numeri? Scrivili pure.","Want to try other numbers? Just type them.");
   else if(c)r.invito=tx("Vuoi approfondire?","Would you like to go deeper?");}
  return r;}
 // --- ALTRA VERSIONE della stessa risposta: normale, semplice, tecnica (argomenti) oppure rapida e completa (mercati)
 async function altra(r,k,passo=()=>{}){const c=C[r.capito&&r.capito.argomento],o=r.ver&&r.ver.o;S.lingua(r.lingua||S.lingua());if(!r.ver)return null;let x=null;
  if(r.ver.tipo=="tema"&&c)x=k%3==1?spiega(c,"facile",false):k%3==2?spiega(c,"tecnico",true):null;else if(r.ver.tipo=="ogg"&&o)x=k%2==1?(o.t=="t"?await S.ultimiDati(o.k,passo):await R.analisi(o,passo)):null;
  if(!x)return null;x=Object.assign({p:[],v:[],b:[],s:[]},x);x.capito=r.capito;x.lingua=r.lingua;x.b=(x.b||[]).slice(0,3);return x;}
 const NV={tema:[["Normale","Standard"],["Più semplice","Simpler"],["Più tecnica","More technical"]],ogg:[["Rapida","Quick"],["Completa","Full"]]};
 const versioni=r=>r.ver?NV[r.ver.tipo].map(v=>tx(v[0],v[1])):[];
 // --- LETTURA NON SICURA: l'agente risponde con cio' che ha capito e offre le altre due letture, a un tocco. Misura del 30/12/2026 su 260 domande
 //     scritte da chi non conosceva il motore: sotto 90 di sicurezza la prima lettura e' giusta 6 volte su 10, una delle prime tre 9 su 10.
 function altroModo(r,c,x){if(!x||!x.dubbio||!c||r.incerto||r.fai||r.lab||r.chiuso)return;const L=x.argomenti.filter(a=>a[1]!="-"&&a[1]!=c.id&&a[0]>.015&&C[a[1]]).slice(0,2).map(a=>dq(a[1])).filter(Boolean);if(!L.length)return;r.altri=true;r.s=L;r.idea=null;r.invito=tx("Cercavi altro?","Were you looking for something else?");}
 // --- chiude la risposta: memoria e pulizia ---
 function chiudi(r,q,o,c,atto,x){r=Object.assign({p:[],v:[],b:[],s:[]},r);if(!r.legame)M.l=null;if(o)M.o=o;if(c)M.t=c.id;else if(o)M.t=null;if(!["facile","altro","esempio"].includes(atto))M.tono=tonoDi(A.norma(q))||"";M.r=r;M.x=x;M.n++;
  r.p=r.p.filter(Boolean);r.s=[...new Set(r.s||[])].filter(s=>s&&A.norma(s)!=A.norma(q)).slice(0,3);r.b=(r.b||[]).filter((b,i,L)=>b&&L.findIndex(y=>y.n==b.n)==i).slice(0,3);if(!r.s.length&&c)r.s=seguito(c).slice(0,3);proponi(r,o,c);senzaDoppioni(r);r.idea=A.id?A.id.spunto(r,o,c):null;if(r.idea){r.idea.s=r.idea.s.filter(s=>A.norma(s)!=A.norma(q)).slice(0,2);r.invito="";}r.s=[...new Set(r.s)].filter(s=>s&&A.norma(s)!=A.norma(q)&&!(r.idea&&r.idea.s.includes(s))).slice(0,r.idea?2:3);altroModo(r,c,x);r.lingua=S.lingua();r.capito={atto,argomento:c&&c.id,oggetti:x&&x.oggetti};return A.co?A.co.verifica(r,o,c):r;}
 // ================================================================= IL PADRONE DI CASA: parla per primo
 // nota(scheda) = una riga sui dati di oggi + un'azione; null se non c'e' niente di utile da dire
 function note(s){const prova=f=>{try{return f();}catch(e){return null;}};
  const N={
   sig:()=>{const e=S.prossimi(1)[0],r=S.F.rischio3m(null,C.rischio3m);return {t:e?tx(`Il prossimo dato da seguire è ${B(S.nomeE(e))}, ${S.traGiorni(e.utc)}.`,`The next figure to watch is ${B(S.nomeE(e))}, ${S.traGiorni(e.utc)}.`):r&&r.p[0],s:[tx("Fammi il punto di oggi","Give me today's summary"),tx("Che rischio c'è nei prossimi 3 mesi?","What is the risk over the next 3 months?"),tx("Spiegami questa pagina","Explain this page")]};},
   port:()=>{const p=(typeof D!="undefined"&&D.port)||{};return {t:p.prossima?tx(`La prossima rotazione è ${S.traGiorni(p.prossima+"T08:00:00Z")}, ${B(S.data(p.prossima))}. Non sai quale profilo scegliere? Te lo dico in 1 minuto.`,`The next rotation is ${S.traGiorni(p.prossima+"T08:00:00Z")}, on ${B(S.data(p.prossima))}. Not sure which profile to choose? I can tell you in 1 minute.`):"",s:[tx("Quale profilo fa per me?","Which profile is right for me?"),tx("Confronta conservativo e aggressivo","Compare conservative and aggressive"),tx("Quanto posso perdere?","How much can I lose?")]};},
   assets:()=>{const L=S.mercatiCot().filter(a=>a.prev!=null).map(a=>({a,d:a.score-a.prev})).sort((x,y)=>Math.abs(y.d)-Math.abs(x.d))[0];return {t:L?tx(`Il cambio più netto della settimana è ${con({t:"m",k:L.a.key},"su",1)}: da ${se(L.a.prev)} a ${se(L.a.score)}.`,`The sharpest change this week is ${con({t:"m",k:L.a.key},"su",1)}: from ${se(L.a.prev)} to ${se(L.a.score)}.`):"",s:[L?cAnalizza({t:"m",k:L.a.key}):"",dq("punteggio"),tx("Quali mercati hanno posizioni estreme?","Which markets have extreme positions?")]};},
   btc:()=>{const r=S.F.mvrv(null,C.mvrv);return {t:r?r.p[0]:"",s:[tx("Bitcoin è caro o a buon mercato?","Is bitcoin expensive or cheap?"),tx("Quali crypto salgono di più?","Which cryptos are up the most?"),tx("Quando è il prossimo halving?","When is the next halving?")]};},
   paesi:()=>{const r=S.F.pil(null,C.pil,"",[]);return {t:r?r.p[0]:"",s:[tx("Com'è messa l'Italia?","How is Italy doing?"),tx("Quale paese ha l'inflazione più alta?","Which country has the highest inflation?"),tx("Confronta Germania e Francia","Compare Germany and France")]};},
   costo:()=>{const r=S.F.carburanti();return {t:r?r.p[0]:"",s:[tx("Quanto costa un mutuo oggi?","How much is a mortgage today?"),tx("Come va la bolletta della luce?","How are electricity bills doing?")]};},
   azioni:()=>{const r=S.F.settori(null,C.settori,"",[]);return {t:r?r.p[0]:"",s:[tx("Quali azioni sono più forti?","Which stocks are strongest?"),tx("Cosa ha in portafoglio Warren Buffett?","What does Warren Buffett own?"),tx("La borsa è aperta adesso?","Is the market open now?")]};},
   mercati:()=>{const r=S.F.cot(null,C.cot);return {t:r?r.p[0]:"",s:[tx("Fammi il punto di oggi","Give me today's summary"),...esempi().slice(0,2)]};},
   mkt:()=>{const r=S.F.macro(null,C.macro);return {t:r&&!r.chiuso?r.p[0]:tx("Qui vedi cosa muove i mercati: tassi, inflazione attesa, VIX e credito.","Here you see what moves markets: rates, expected inflation, VIX and credit."),s:[tx("Quanto sono i tassi adesso?","What are interest rates now?"),tx("Cos'è lo spread high yield?","What is the high-yield spread?")]};},
   stag:()=>({t:tx("Dimmi un mercato e un periodo, per esempio «oro a febbraio»: lo calcolo anno per anno.","Tell me a market and a period, for example “gold in February”: I will compute it year by year."),s:[tx("Euro dollaro a gennaio","Euro dollar in January"),tx("S&P 500 tra Natale e fine anno","S&P 500 between Christmas and year end"),tx("Quando una finestra è affidabile?","When is a window reliable?")]}),
   volat:()=>{const r=S.F.vix_mossa(null,C.vix_mossa)||S.F.vix(null,C.vix);return {t:r?r.p[0]:"",s:[tx("Quale mercato si muove di più?","Which market moves the most?"),tx("Dove metto lo stop sull'euro dollaro?","Where do I put the stop on euro dollar?"),tx("Quanto investo con 10.000 € e rischio 1% stop 2%?","How much with €10,000, 1% risk and a 2% stop?")]};},
   verifica:()=>({t:tx("Qui ogni segnale è registrato nel momento in cui nasce e nessuno può cambiarlo.","Here every signal is recorded the moment it is born and nobody can change it."),s:[tx("Il COT funziona davvero?","Does the COT really work?"),tx("Cosa vuol dire registro verificato?","What does log verified mean?")]}),
   notizie:()=>{const e=S.prossimi(1)[0];return {t:e?tx(`Prossima uscita: ${B(S.nomeE(e))}, ${S.giornoOra(e.utc)}.`,`Next release: ${B(S.nomeE(e))}, ${S.giornoOra(e.utc)}.`):"",s:[tx("Quando decide la Fed?","When does the Fed decide?"),tx("Cosa vuol dire 2×?","What does 2× mean?")]};},
   pairs:()=>{const r=S.F.forex(null,C.forex,"");return {t:r?r.p[0]:"",s:[tx("Cos'è il carry?","What is carry?"),tx("Analizza euro dollaro","Analyse euro dollar")]};},
   grafico:()=>({t:tx("Vuoi che legga questo grafico per te? Posso anche aggiungere un indicatore descritto a parole.","Shall I read this chart for you? I can also add an indicator you describe in words."),s:[tx("Analizza questo mercato","Analyse this market"),tx("Quale indicatore è più adatto a questo mercato?","Which indicator suits this market best?"),tx("Inventa un indicatore nuovo","Invent a new indicator")]}),
   idee:()=>({t:tx("Le idee qui sono degli utenti. Guarda sempre data e prezzo di partenza.","Ideas here come from users. Always check the date and starting price."),s:[tx("Come pubblico un'idea?","How do I publish an idea?")]})};
  const i=prova(()=>A.id&&A.id.quadro()?A.id.scelte(null,1,NOTA_I[s]||(()=>false))[0]:null);
  if(i&&i.forza>=48)return {t:tx(`Oggi ti segnalo: ${B(i.tit)}. Vuoi vedere che cosa vuol dire?`,`Worth a look today: ${B(i.tit)}. Shall I show you what it means?`),s:[i.dom].concat((prova(N[s]||N.mercati)||{s:[]}).s.filter(Boolean).slice(0,2)),idea:i.id};
  return Object.assign({t:"",s:[]},prova(N[s]||N.mercati)||{});}
 const NOTA_I={assets:i=>i.m,mercati:i=>true,sig:i=>true,pairs:i=>i.m&&/Valut|Forex/.test(i.m.g||""),mkt:i=>i.tipo=="legame"||i.tipo=="settori",corr:i=>i.tipo=="legame",volat:i=>i.tipo=="calma",azioni:i=>i.tipo=="settori"};
 const benvenuto=()=>({p:[tx("Ciao, sono l'<b>Agente EdgeValor</b>. Leggo i dati del terminale, te li spiego e ti porto dove serve.","Hi, I'm the <b>EdgeValor Agent</b>. I read the terminal's data, explain it and take you where you need to go."),tx("Per cominciare bene: cosa ti interessa di più?","To start well: what interests you most?")],v:[],b:[],
  scelte:[["inv",tx("Investire nel lungo periodo","Long-term investing"),"port"],["trad",tx("Fare trading","Trading"),"assets"],["eco",tx("Capire l'economia","Understanding the economy"),"paesi"],["cry",tx("Crypto","Crypto"),"btc"]],s:[]});
 radice.ebAgente=Object.assign(radice.ebAgente||{},{chiedi,altra,versioni,id:A.id,re:A.re,co:A.co,dv:A.dv,la:A.la,capisci:q=>A.capisci(q),nota:s=>note(s||schedaOra()),benvenuto,schedaOra,visite:()=>K&&K.visite,memoria:x=>x?(M=Object.assign({o:null,t:null,r:null,l:null,tono:"",n:1},x)):Object.assign({},M),azzera:()=>{M={o:null,t:null,r:null,l:null,tono:"",n:0};if(A.la)A.la.azzera();},sa:S,ra:R,punto});
 A.dialogo={chiedi,note};
 if(typeof module!="undefined"&&module.exports)module.exports=A;
})(typeof globalThis!="undefined"?globalThis:window);
