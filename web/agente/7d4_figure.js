/* ---------- 7d4_figure.js - v9.784 UN GRAFICO AL POSTO DI TANTI NUMERI ----------
   PERCHE'  Ya, 1/1/2027: "quando vede i tassi ecc., troppi numeri: sarebbe sempre meglio spiegare in grafici". Su 108 domande di prova 13 risposte avevano 5 o piu' numeri e nessuna figura:
            i tassi, l'inflazione e le voci scritte a mano (regola del 72, piano di accumulo, recessioni). I mercati il grafico lo avevano gia' (7b_disegni.js, accompagna).
   DENTRO   TEMI     figure sui dati veri per argomento: tassi di Fed e BCE nel tempo, inflazione contro obiettivo
            VOCI     figure per le voci del manuale (7d3*.js): gli stessi numeri del testo, calcolati qui. Chiave = id della voce
   USO      A.figure.per(q,r) -> {titolo,unita,x,strati} o null. La chiama accompagna() in 7b_disegni.js quando la risposta non ha una figura.
   DATI     tasso Fed effettivo e tasso BCE sui depositi: file pubblici orari/pubblico/d1 (DFF.FRED.json, ECBDFR.FRED.json), aggiornati ogni giorno. Se un file manca resta l'altra linea.
   DEBUG    (F12) EB_AGENTE.figure.voci (id con figura)   await EB_AGENTE.figure.tassi() */
(function(radice){"use strict";const A=radice.EB_AGENTE=radice.EB_AGENTE||{},S=A.sa;if(!S)return;const {tx}=S,DD=()=>radice.D||(typeof D!="undefined"?D:{}),ok=x=>typeof x=="number"&&isFinite(x);
 const barre=(titolo,x,y,unita="%",colore="blu",nome)=>({titolo,unita,x,strati:[{tipo:"barre",nome:nome||tx("valore","value"),y,colore}]}),anni=n=>Array.from({length:n+1},(_,i)=>i?i+" "+tx(i==1?"anno":"anni",i==1?"year":"years"):tx("oggi","today")),
  // quanto diventa un versamento mensile: capitale a fine anno con il rendimento dato, e quanto si e' versato
  pac=(m,r,n)=>{const i=r/12,V=[0],P=[0];let c=0;for(let k=1;k<=n*12;k++){c=(c+m)*(1+i);if(k%12==0){V.push(Math.round(c));P.push(m*k);}}return {V,P};},
  linee=(titolo,x,L,unita="€")=>({titolo,unita,x,strati:L.map(([nome,y,colore,area])=>({tipo:"linea",nome,y,colore,...(area?{area:true}:{})}))});
 const VOCI={
  raddoppiare:()=>barre(tx("Anni per raddoppiare il capitale","Years to double your money"),["2%","4%","7%","10%"].map(v=>tx("al ","at ")+v),[36,18,10.3,7.2],tx("anni","years"),"blu",tx("anni","years")),
  soldifigli:()=>{const z=pac(100,.05,18);return linee(tx("100 € al mese per 18 anni, al 5%","100 € a month for 18 years, at 5%"),anni(18),[[tx("valore","value"),z.V,"verde",1],[tx("versato","paid in"),z.P,"grigio"]]);},
  zerorisparmi:()=>{const z=pac(200,.05,25);return linee(tx("200 € al mese per 25 anni, al 5%","200 € a month for 25 years, at 5%"),anni(25),[[tx("valore","value"),z.V,"verde",1],[tx("versato","paid in"),z.P,"grigio"]]);},
  pocoeuro:()=>{const z=pac(50,.06,20);return linee(tx("50 € al mese per 20 anni, al 6%","50 € a month for 20 years, at 6%"),anni(20),[[tx("valore","value"),z.V,"verde",1],[tx("versato","paid in"),z.P,"grigio"]]);},
  borsarecessione:()=>barre(tx("S&P 500 nelle ultime recessioni USA, dal massimo al minimo","S&P 500 in the last US recessions, high to low"),["1990","2000-2002","2007-2009","2020"].map(v=>tx("crisi ","crisis ")+v),[-20,-49,-57,-34],"%","rosso",tx("discesa","decline")),
  tassicase:()=>barre(tx("Rata di 150.000 € a 25 anni","Payment on 150,000 € over 25 years"),[1.5,2.5,3.5,4.5].map(t=>tx("tasso ","rate ")+t.toFixed(1).replace(".",tx(",","."))+"%"),[1.5,2.5,3.5,4.5].map(t=>{const r=t/1200;return Math.round(150000*r/(1-Math.pow(1+r,-300)));}),"€","arancio",tx("al mese","a month")),
  pilpaesi:()=>barre(tx("PIL 2026, migliaia di miliardi di dollari","GDP 2026, trillions of dollars"),[tx("USA","US"),tx("Cina","China"),tx("Germania","Germany"),tx("Giappone","Japan"),tx("Regno Unito","UK"),"India",tx("Francia","France"),tx("Italia","Italy")],[32.6,21.5,5.5,4.3,4.3,4.1,3.6,2.7],"","blu",tx("PIL","GDP")),
  orostati:()=>barre(tx("Oro delle banche centrali, tonnellate","Central bank gold, tonnes"),[tx("Stati Uniti","United States"),tx("Germania","Germany"),tx("Italia","Italy"),tx("Francia","France"),"Russia",tx("Cina","China")],[8133,3350,2452,2437,2330,2300],"","oro",tx("tonnellate","tonnes")),
  obblunghe:()=>barre(tx("Quanto perde un titolo se i tassi salgono di 1 punto","How much a bond loses if rates rise by 1 point"),[tx("a 2 anni","2 years"),tx("a 10 anni","10 years"),tx("a 30 anni","30 years")],[-2,-8,-17],"%","rosso",tx("perdita","loss")),
  recuperoperdita:()=>barre(tx("Rialzo che serve per tornare in pari","Rise needed to break even"),[10,20,30,40,50].map(v=>tx("dopo −","after −")+v+"%"),[11,25,43,67,100],"%","arancio",tx("rialzo","rise")),
  costounpercento:()=>{const x=anni(30),c=r=>x.map((_,i)=>Math.round(10000*Math.pow(1+r,i)));return linee(tx("10.000 € per 30 anni","10,000 € for 30 years"),x,[[tx("al 6%","at 6%"),c(.06),"verde",1],[tx("al 5%, dopo un costo dell'1%","at 5%, after a 1% cost"),c(.05),"rosso"]]);},
  debitopaesi:()=>barre(tx("Debito pubblico, % del PIL (stime 2026)","Public debt, % of GDP (2026 estimates)"),[tx("Giappone","Japan"),tx("Italia","Italy"),tx("USA","US"),tx("Francia","France")],[200,138,127,118],"%","arancio",tx("debito","debt")),
  spesecambio:()=>barre(tx("S&P 500 +10%, dollaro −5%","S&P 500 +10%, dollar −5%"),[tx("indice","index"),tx("cambio","currency"),tx("per chi ha euro","for a euro holder")],[10,-5,4.5],"%","segno",tx("risultato","result")),
  perderetrading:()=>barre(tx("Movimento contrario che azzera il capitale impegnato","Adverse move that wipes out the margin"),[tx("leva 2","leverage 2"),tx("leva 5","leverage 5"),tx("leva 10","leverage 10"),tx("leva 20","leverage 20"),tx("leva 30","leverage 30")],[50,20,10,5,3.3],"%","rosso",tx("movimento","move")),
  interessecomposto:()=>{const x=anni(20),c=x.map((_,i)=>Math.round(10000*Math.pow(1.05,i))),s=x.map((_,i)=>10000+500*i);return linee(tx("10.000 € al 5% per 20 anni","10,000 € at 5% for 20 years"),x,[[tx("con gli interessi reinvestiti","interest reinvested"),c,"verde",1],[tx("senza reinvestirli","not reinvested"),s,"grigio"]]);}
 };
 // la voce del dizionario "interesse composto" e quella del cambio hanno id diversi: si riconoscono dalla domanda
 const DOMANDE=[[/\binteress[ei] compost[oi]\b|\bcompound(?:ing)? interest\b/,"interessecomposto"],[/\bcambio\b.*\betf\b|\betf\b.*\bcambio\b|\bcurrency\b.*\betf\b/,"spesecambio"]];
 const MEM={};async function serie(nome){if(MEM[nome]!==undefined)return MEM[nome];try{const j=radice.ebSerieTassi?await radice.ebSerieTassi(nome):null;MEM[nome]=j&&Array.isArray(j.d)&&j.d.length>60?j.d:null;}catch(e){MEM[nome]=null;}return MEM[nome];}
 // un punto per settimana: i tassi cambiano poche volte l'anno, e il grafico resta leggero
 async function tassi(){const F=await serie("DFF.FRED"),E0=await serie("ECBDFR.FRED"),E=E0&&E0.filter(r=>r[0]>="2021-06");if(!F&&!E)return null;const R=F||E,x=R.filter((_,i)=>i%5==0||i==R.length-1).map(r=>r[0]),al=(L,d)=>{let v=null;for(const r of L){if(r[0]>d)break;v=r[4];}return v;},strati=[];
  const punti=L=>{let i=0,v=null;return x.map(d=>{while(i<L.length&&L[i][0]<=d)v=L[i++][4];return v;});};if(F)strati.push({tipo:"linea",nome:tx("Fed (tasso effettivo)","Fed (effective rate)"),y:punti(F),colore:"blu"});if(E)strati.push({tipo:"linea",nome:tx("BCE (depositi)","ECB (deposit rate)"),y:punti(E),colore:"oro"});
  return {titolo:E&&F?tx("Tassi di Fed e BCE dal 2021","Fed and ECB rates since 2021"):tx("Tasso della Fed dal 2021","Fed rate since 2021"),unita:"%",x,strati};}
 function inflazione(){const L=(((DD().economie||{}).economie)||[]).filter(e=>ok(e.infl)),N={usa:tx("USA","US"),eur:tx("Eurozona","Eurozone"),jpn:tx("Giappone","Japan"),gbr:tx("Regno Unito","UK"),aus:"Australia",can:"Canada"},V=L.filter(e=>N[e.id]);if(V.length<3)return null;
  return {titolo:tx("Inflazione: adesso e sei mesi fa","Inflation: now and six months ago"),unita:"%",x:V.map(e=>N[e.id]),strati:[{tipo:"barre",nome:tx("adesso","now"),y:V.map(e=>e.infl),colore:"arancio"},{tipo:"barre",nome:tx("sei mesi fa","six months ago"),y:V.map(e=>ok(e.infl6)?e.infl6:null),colore:"grigio"},{tipo:"livello",y:2,nome:tx("obiettivo","target"),colore:"verde"}]};}
 // recessione: la curva dei tassi americana, che di solito va sotto zero prima
 function curva(){const u=(((DD().economie||{}).economie)||[]).find(e=>e.id=="usa"),z=u&&u.c3m&&u.c3m.serie;if(!Array.isArray(z)||z.length<24)return null;
  return {titolo:tx("USA, tassi a 10 anni meno quelli a 3 mesi","US, 10-year minus 3-month rates"),unita:tx("punti","points"),x:z.map(r=>String(r[0]).length==7?r[0]+"-15":r[0]),strati:[{tipo:"linea",nome:tx("differenza","difference"),y:z.map(r=>r[1]),colore:"blu",area:true},{tipo:"livello",y:0,nome:tx("sotto zero: allarme","below zero: alarm"),colore:"rosso"}]};}
 async function per(q,r){const t=" "+A.norma(q).replace(/[^a-z0-9%]+/g," ").trim()+" ",f=DOMANDE.find(x=>x[0].test(t));if(f&&VOCI[f[1]])return VOCI[f[1]]();
  if(r&&r.formula=="manuale"){const v=A.glossa&&((A.glossa.primo&&A.glossa.primo(q))||(A.glossa.manuale&&A.glossa.manuale(t.trim(),0))),id=v&&String(v.id||"").replace(/^man_/,"");return id&&VOCI[id]?VOCI[id]():null;}
  if(/\brecession\w*\b/.test(t)&&!/\b(?:cos e|cosa e|what is a)\b/.test(t))return curva();
  if(/\b(?:fed|bce|ecb|fomc|federal reserve)\b|\btass[oi] (?:di interesse|ufficial\w*|della|delle|dei)\b|\bi tassi\b|\binterest rates?\b|\brates\b/.test(t)&&!/\b(?:mutu\w*|mortgage\w*|cambio|disoccup\w*|unemployment|success rate|win rate|btp|bot|deposit\w*|cos e|cosa e|chi e|who is|neutral\w*)\b/.test(t))return tassi();
  if(/\b(?:inflazion\w*|inflation|carovita)\b/.test(t)&&!/\b(?:oro|gold|bitcoin|azion\w*|stocks?|risparmi\w*|savings|sold[oi]|money|attesa|breakeven)\b/.test(t))return inflazione();return null;}
 // ================= 3. IL GRAFICO SCELTO DAL CONTESTO (v9.789, Ya 1/1/2027: "che generi il grafico in base al contesto, non come motore deterministico")
 // FLUSSO   domanda + testo della risposta + mercati nominati -> A.lt.scegli (il modello dice QUALE figura serve) -> controlli -> disegno con i dati del terminale
 // REGOLE   1) il modello non scrive mai un prezzo: indica tipo, mercato e periodo. 2) le barre usano solo cifre gia' scritte nella risposta: una cifra che non c'e' e la figura si butta.
 //          3) "nessuno" vale: meglio niente che un grafico fuori tema. 4) servizio fermo o lento: restano le regole di casa (7b_disegni.js, accompagna)
 // DEBUG    (F12) await EB_AGENTE.figure.contesto("Quanto rischio con l'oro?",{p:["..."]})   EB_AGENTE.figure.scelte (le ultime scelte)
 const SCELTE=new Map(),DISEGNI=new Set(["prezzo","drawdown","volatilita","medie","rsi","candele","calore","anni","distribuzione","legame","base100","fondi"]),nudo=x=>String(x).replace(/<[^>]+>|\*\*/g,"").replace(/&amp;/g,"&");
 // tutte le cifre scritte in un testo, come numeri: "−53,3%", "1.342 $", "2,0 volte" (in inglese i separatori sono al contrario)
 const cifre=(t,en)=>new Set((nudo(t).replace(/[\u2212\u2013]/g,"-").match(/-?\d[\d.,]*/g)||[]).map(x=>{const z=x.replace(/[.,]+$/,"");return Math.abs(+(en?z.replace(/,/g,""):z.replace(/\.(?=\d{3}\b)/g,"").replace(",",".")));}).filter(ok));
 function barreDaTesto(j,testo){const C=cifre(testo,S.lingua()=="en"),B=(j.b||[]).filter(x=>Array.isArray(x)&&ok(x[1]));if(B.length<2||B.some(x=>![...C].some(c=>Math.abs(c-Math.abs(x[1]))<1e-6))){console.info("[EdgeValor] agente: figura scartata, una cifra non e' nella risposta");return null;}
  const nomi=new Set(B.map(x=>x[0].toLowerCase()));if(nomi.size!=B.length)return null;const neg=B.some(x=>x[1]<0),u=/^(?:%|€|\$)$/.test(j.u||"")?j.u:"";   // un'unita' in parole sta nel titolo
  return {titolo:j.t+(j.u&&!u&&!j.t.toLowerCase().includes(j.u.toLowerCase())?", "+j.u:""),unita:u,x:B.map(x=>/^\d/.test(x[0])&&!/^(?:19|20)\d\d$/.test(x[0])?tx("a ","at ")+x[0]:x[0]),strati:[{tipo:"barre",nome:j.t||tx("valore","value"),y:B.map(x=>x[1]),colore:neg?"segno":"blu"}]};}
 const fondatore=()=>{try{return document.documentElement.classList.contains("eb-admin");}catch(e){return false;}};   // finche' l'esame dal vivo non e' passato la rete di casa lavora solo per il fondatore (A.scelta.tutti)
 async function contesto(q,r){if(r.piano||r.premessa||r.forn)return null;   // niente che riguardi la persona parte per il servizio
  const testo=nudo((r.p||[]).join(" ")),chiave=A.norma(q).replace(/[^a-z0-9]+/g," ").trim()+"|"+testo.slice(0,80);if(SCELTE.has(chiave))return SCELTE.get(chiave);
  const L=[];for(const o of A.oggetti(q).O.concat(A.oggetti(testo.slice(0,900)).O,[{t:"m",k:"SP500"}]))if(["m","c","i","f","t"].includes(o.t)&&!/^(?:FEDFUNDS|SOFR)$/.test(o.k)&&!L.some(x=>x.k==o.k))L.push(o);const M=L.slice(0,8),
   // v9.793 prima la rete di casa (7d5_scelta.js): gira sul dispositivo, subito e senza costo. Se non e' sicura, il modello esterno
   casa=A.scelta&&(A.scelta.tutti||fondatore())?A.scelta.scegli(q,r,M):null,j=casa||(A.lt.scegli?await A.lt.scegli(q,testo,M.map(o=>({k:o.k,n:nudo(S.nomeOgg(o))}))):null);if(!j)return null;
  let w=null;try{if(j.g=="nessuno")w={nessuna:1};else if(j.g=="barre"){const g=barreDaTesto(j,testo);w=g&&A.lt.componi({p:["-"],grafici:[g]});}
   else if(j.g=="tassi"||j.g=="inflazione"||j.g=="curva"){const g=await {tassi,inflazione,curva}[j.g]();w=g&&A.lt.componi({p:["-"],grafici:[g]});}
   else if(DISEGNI.has(j.g)&&A.di&&A.di.script[j.g]){const O=(j.o||[]).map(k=>M.find(o=>o.k==k)).filter(Boolean),serve={legame:2,base100:2}[j.g]||1;if(O.length>=serve&&!((j.g=="fondi"||j.g=="calore")&&!S.prem())&&(S.prem()||!A.ra||O.every(o=>o.t!="m"||A.ra.aperto(o)))){await A.ta.carica();const og=new Date(),dal=j.m?new Date(Date.UTC(og.getUTCFullYear(),og.getUTCMonth()-j.m,og.getUTCDate())).toISOString().slice(0,10):null,ev=A.banco(DD(),S.lingua()=="en"?"en":"it");w=A.lt.componi(await A.di.script[j.g](ev,{O:O.slice(0,j.g=="base100"?4:serve),P:dal?{dal}:null,N:[],fette:[]}));}}
  }catch(e){console.info("[EdgeValor] agente: figura dal contesto non disegnata,",j.g,e.message);w=null;}
  const v=w&&(w.v||[]).filter(x=>x.k!="tab")[0],esito=w&&w.nessuna?{nessuna:1,g:"nessuno"}:v?{v,g:j.g,o:j.o,m:j.m}:null;console.info("[EdgeValor] agente: figura dal contesto,",casa?"rete di casa":"modello",j.g,(j.o||[]).join("+"),j.m||"",esito?"":"(scartata)");
  if(esito){SCELTE.set(chiave,esito);if(SCELTE.size>40)SCELTE.delete(SCELTE.keys().next().value);}return esito;}
 // ACCESO: interruttore dei grafici nuovi, acceso con l'OK di Ya del 1/1/2027. false = le risposte restano senza figura
 A.figure={acceso:true,serieTassi:serie,contesto,barreDaTesto,cifre,scelte:SCELTE,per,tassi,inflazione,curva,voci:Object.keys(VOCI),VOCI};
})(typeof globalThis!="undefined"?globalThis:window);
