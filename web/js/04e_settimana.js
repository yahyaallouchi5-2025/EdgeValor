/* ---------- 04e_settimana.js - v9.156 LA SETTIMANA PER FAMIGLIA nella Dashboard (Ya, 02/12/2026) ----------
   Un riquadro con 4 linguette: Forex, Oro, Indici, Crypto. Per ognuna, in due righe (v9.256, vedi sotto):
     1. NOTIZIE: volatilita' attesa e reazione storica (ultimi 3 anni) delle notizie forti dei prossimi 7 giorni;
     2. GRANDI OPERATORI: strumenti con posizioni COT concentrate, Non commercial e Commercial, ultime 3 settimane.
   DATI: D.assets (COT), D.annunci_pros, ramo "orari" (impatto/<SIMBOLO>.json, registro "ev" con esito del dollaro).
   Nessuna indicazione operativa: solo dati misurati.
   v9.156 PRIMA SOLO PER IL FONDATORE (html.eb-admin). DEBUG: ebSettimana.stato */
try{(function(){
 const sig=document.getElementById("sig"),kp=document.getElementById("kpis");if(!sig||!kp)return;
 const BASE_I=EB_RAW+"orari/pubblico/impatto/";
 const cache={},leggi=u=>cache[u]||(cache[u]=fetch(u).then(r=>r.ok?r.json():null).catch(()=>null));
 // v9.275 (Ya, 06/12/2026) CALENDARIO UNICO (cot_radar/calendario_unico.py, EODHD): previsto e precedente dei dati macro
 //   accanto a ogni notizia; nella linguetta Indici i conti delle aziende dei prossimi 7 giorni (prima quelle della lista)
 const CAL="../calendario/eventi.json";
 const unita=(v,u)=>v==null?null:num(v,Math.abs(v)<10?1:0)+(u=="%"?"%":"");
 function attese(cal,n0,quando){const g=quando&&quando.slice(0,10),m=((cal&&cal.macro)||[]).find(x=>x.nome==n0&&(!g||String(x.utc).slice(0,10)==g));
  if(!m)return "";const pv=unita(m.stima,m.unita),pr=unita(m.prec,m.unita);
  // v9.308 (Ya, 09/12/2026) il periodo e' quello del dato IN USCITA: va prima, non dopo "precedente" (sembrava il mese
  //   del valore precedente). Es.: "dato di nov 2026 · previsto 3,9% · precedente 3,7%"
  return pv||pr?`<span class="setw-at">${[m.periodo?`<small>${T("dato di")} ${esc(per(m.periodo))}</small>`:"",pv?`${T("previsto")} <b>${pv}</b>`:"",pr?`${T("precedente")} ${pr}`:""].filter(Boolean).join(" &middot; ")}</span>`:"";}
 // periodo del dato ("nov 2026", "T3 2026") nella lingua scelta
 const per=t=>EB_LANG=="en"?String(t).replace(/^T(\d)/,"Q$1").replace(/\b(gen|feb|mar|apr|mag|giu|lug|ago|set|ott|nov|dic)\b/,x=>({gen:"Jan",feb:"Feb",mar:"Mar",apr:"Apr",mag:"May",giu:"Jun",lug:"Jul",ago:"Aug",set:"Sep",ott:"Oct",nov:"Nov",dic:"Dec"})[x]):t;
 // v9.337 (Ya, 10/12/2026: "conti della settimana di chi? dopo la chiusura, prima dell'apertura, cos'e' sto caos?
 //   ... e altre 9 nel Calendario, ma quale calendario?") TRIMESTRALI DELLE AZIONI: una riga per azienda = nome, simbolo,
 //   giorno e ORA ITALIANA indicativa. Niente "stima utile", niente rimando a un calendario che non c'e'.
 //   Ora: Nord America (simbolo senza suffisso o .TO) prima dell'apertura 13:00, dopo la chiusura 22:00;
 //   Europa (altri suffissi o indici europei) 07:00 e 18:00. Senza indicazione: solo il giorno.
 const ORA_TRI=u=>{const eu=/\.(?!TO$)[A-Z]+$/.test(u.t)||(u.l||[]).some(x=>x=="sx5e"||x=="dax");
  return u.quando=="prima"?(eu?"07:00":"13:00"):u.quando=="dopo"?(eu?"18:00":"22:00"):"";};
 // v9.427 (Ya, 16/12/2026: "JBL e' uscita oggi alle 13, mi piacerebbe vedere l'esito al suo posto") ESITO DEI CONTI USCITI:
 //   la funzione allerte-mercato legge ogni 10 minuti utile effettivo e stima delle aziende con i conti oggi o ieri e li
 //   salva; qui si leggono (public.conti_esiti, al massimo ogni 5 minuti) e la riga mostra l'esito al posto dell'orario.
 //   Lo usa anche il grafico dell'azione (22_azioni.js). DEBUG (F12): ebEsitiConti.t
 window.ebEsitiConti=window.ebEsitiConti||{t:{},letto:0,
  di(t){return this.t[t]||null;},
  async carica(){if(Date.now()-this.letto<3e5||!window.ebAccount||!ebAccount.rpc)return false;this.letto=Date.now();
   try{const r=await ebAccount.rpc("conti_esiti");this.t=(r&&r.t)||{};console.info("[EdgeValor] esiti dei conti",Object.keys(this.t).length);
    window.dispatchEvent(new Event("eb-esiti"));return true;}catch(e){if(!/senza sessione/.test(e&&e.message))console.warn("[EdgeValor] esiti dei conti non letti",e);this.letto=0;return false;}}};   // v9.433 senza accesso (nessuna sessione) non e' un errore: niente avviso
 const esitoTri=u=>{const E=ebEsitiConti.di(u.t);if(!E||E.d!=u.d)return "";const n=v=>(v>0?"+":"&minus;")+num(Math.abs(v),1)+"%";
  return E.a==null||E.e==null||E.p==null?`<b class="tri-es">${T("conti usciti")}</b>`:E.a>E.e?`<b class="tri-es su">${T("utile # sulla stima").replace("#",n(E.p))}</b>`
   :E.a<E.e?`<b class="tri-es giu">${T("utile # sulla stima").replace("#",n(E.p))}</b>`:`<b class="tri-es">${T("utile in linea con la stima")}</b>`;};
 function conti(cal){const ora=Date.now(),fino=ora+7*864e5;
  const L=((cal&&cal.utili)||[]).filter(u=>{const t=Date.parse(u.d+"T23:59:00Z");return t>=ora&&t<=fino+864e5;});
  console.info("[EdgeValor] trimestrali: aziende nei prossimi 7 giorni",L.length);
  if(!L.length)return `<p class="tri-vuoto">${T("Nessuna trimestrale delle azioni seguite nei prossimi 7 giorni.")}</p>`;
  const mia=u=>window.ebLista&&ebLista.ha&&ebLista.ha("az",u.t)?1:0;
  // ordine di scelta: la tua lista, poi Nasdaq-100, Euro Stoxx 50 e DAX, poi S&P 500 (senza capitalizzazione nei dati,
  //   l'appartenenza agli indici dei titoli maggiori fa da misura della grandezza); poi in ordine di data e ora
  const peso=u=>mia(u)*10+((u.l||[]).some(x=>x=="ndx"||x=="sx5e"||x=="dax")?3:(u.l||[]).includes("sp500")?1:0);
  const k=u=>u.d+" "+(ORA_TRI(u)||"99");
  const R=L.slice().sort((a,b)=>peso(b)-peso(a)||(k(a)<k(b)?-1:1)).slice(0,6).sort((a,b)=>k(a)<k(b)?-1:k(a)>k(b)?1:0);
  const nome=u=>String(u.n||u.t).replace(/,?\s+(Inc|Corp|Corporation|Co|plc|PLC|Ltd|S\.p\.A|SE|AG|N\.V|SA|Athletica|Technology|Technologies)\.?$/,"");
  const oggi=ggRoma(new Date()),domani=ggRoma(new Date(Date.now()+864e5));
  const giorno=u=>u.d==oggi?`<em>${T("Oggi")}</em>`:u.d==domani?`<em>${T("Domani")}</em>`:GG.format(new Date(u.d+"T12:00:00Z"));
  // v9.345 (Ya, 10/12/2026: "devono portarmi all'azione se voglio analizzarla") ogni riga apre la scheda nell'Azionario
  return R.map(u=>`<div class="tri-r" role="button" tabindex="0" data-tri="${esc(u.t)}" title="${T("Apri la scheda dell'azione")}"><div class="tri-n"><b>${esc(nome(u))}</b><span>${esc(u.t)}</span>${mia(u)?`<i class="setw-mia" title="${T("Nella tua lista")}">&#9733;</i>`:""}</div><div class="tri-q">${giorno(u)}${esitoTri(u)?" · "+esitoTri(u):ORA_TRI(u)?" · "+ORA_TRI(u):""}<i class="tri-v" aria-hidden="true">›</i></div></div>`).join("");}
 // famiglia: [nome, chiave COT guida, simbolo delle candele, simbolo del registro notizie]
 const FAM=[["Forex",null,"EURUSD.FOREX","EURUSD.FOREX"],["Oro","GOLD","XAUUSD.FOREX","GLD.US"],["Indici","SP500","GSPC.INDX","SPY.US"],["Crypto","BTC","BTC-USD.CC","BTC-USD.CC"]];
 const NOMI={"NFP USA":"Occupazione USA (NFP)","CPI USA":"Inflazione USA (CPI)","Vendite USA":"Vendite al dettaglio USA","PPI USA":"Prezzi alla produzione USA",
  "PCE USA":"Inflazione PCE USA","JOLTS USA":"Offerte di lavoro USA"};
 const liv=s=>s==null?null:s>=40?"pressione in acquisto":s>=15?"comprano":s>-15?"neutri":s>-40?"vendono":"pressione in vendita";
 const LOC=typeof EB_LOC!="undefined"?EB_LOC:"it-IT";
 const GG=new Intl.DateTimeFormat(LOC,{timeZone:"Europe/Rome",weekday:"short",day:"2-digit",month:"2-digit"}),HH=new Intl.DateTimeFormat(LOC,{timeZone:"Europe/Rome",hour:"2-digit",minute:"2-digit"});
 const num=(v,c=1)=>v.toLocaleString(LOC,{minimumFractionDigits:c,maximumFractionDigits:c});
 const S={f:0};
 const el=document.createElement("div");el.className="card setw";el.id="settimana";   // div: le section sono le schede (nascoste se non attive)
 ($("topaz")||kp).insertAdjacentElement("afterend",el);   // v9.289 dopo Indici ETF / vetrina, prima del Quadro economico
 // v9.256 (Ya, 06/12/2026) NOVITA' SETTIMANALE: solo dati, lessico professionale ("concentrazione acquisti/vendite",
 //   "pressione al rialzo/al ribasso"), niente che sia gia' altrove (data e ora delle notizie stanno nei Prossimi eventi).
 //   1) NOTIZIE: per le notizie forti dei prossimi 7 giorni su questo mercato, misurate sugli ultimi 3 anni (economia attuale):
 //      volatilita' dell'ora dell'annuncio (mossa mediana e moltiplicatore sulla stessa ora dei 30 giorni prima) e cosa e' successo a 24 ore quando, dopo il dato,
 //      il dollaro si e' rafforzato o indebolito (registro "ev" di impatto.py: esito +1 dollaro forte, -1 debole).
 //   2) GRANDI OPERATORI: solo gli strumenti della famiglia con posizioni concentrate (indice COT a 3 anni da 80 in su =
 //      concentrazione acquisti, fino a 20 = concentrazione vendite): Non commercial (speculatori) netti in % dell'open
 //      interest e variazione delle ultime 3 settimane, Commercial netti. Se la notizia in arrivo e' sullo stesso mercato,
 //      quale esito del dollaro va nella stessa direzione e quante volte e' successo.
 const GRP={Forex:"Valute",Oro:"Metalli",Indici:"Indici azionari",Crypto:"Crypto"};
 const GUIDA={Forex:["EUR","EUR/USD"],Oro:["GOLD","oro"],Indici:["SP500","S&P 500"],Crypto:["BTC","Bitcoin"]};
 const CAT=n=>/^(Fed|BCE|BoE|BoJ|BoC|RBA|RBNZ|SNB)$/.test(n)?"politica monetaria":/CPI|PCE|PPI/.test(n)?"inflazione":/NFP/.test(n)?"occupazione":/JOLTS/.test(n)?"mercato del lavoro":/Disocc/.test(n)?"disoccupazione":/Vendite/.test(n)?"consumi":"dato macro";
 // v9.269 valuta della notizia (come perche.annunci): BCE = euro, BoE = sterlina... gli annunci USA = dollaro.
 //   Prima la riga diceva sempre "Dollaro forte" anche per la BCE, dove l'esito misura l'euro.
 const VALN={BCE:"Euro",BoE:"Sterlina",BoJ:"Yen",BoC:"Dollaro canadese",RBA:"Dollaro australiano",RBNZ:"Dollaro neozelandese",SNB:"Franco svizzero"};
 const valN=n=>VALN[n]||"Dollaro";
 const sg=v=>Math.abs(v)<0.005?num(0,2):(v>0?"+":"−")+num(Math.abs(v),2);
 const s1=v=>Math.abs(v)<0.05?num(0):(v>0?"+":"−")+num(Math.abs(v));
 const med=a=>{const s=[...a].sort((x,y)=>x-y),n=s.length;return n?(n%2?s[(n-1)/2]:(s[n/2-1]+s[n/2])/2):null;};
 const TRE=()=>new Date(Date.now()-3*365.25*864e5).toISOString().slice(0,10);
 // statistiche di una notizia sugli ultimi 3 anni: n, volte un'ora normale, mossa prima ora, esito dollaro forte/debole a 24 ore
 // v9.269 (Gemini/Ya 06/12/2026) campioni minimi come impatto.py: 12 uscite per la notizia (MIN_CASI), 8 per esito (MIN_ESITO)
 function statNotizia(ev,n){const L=(ev||[]).filter(e=>e[1]==n&&e[0]>=TRE());if(L.length<12)return null;
  const es=k=>{const M=L.filter(e=>e[7]==k&&e[4]!=null);if(M.length<8)return null;return {n:M.length,su:M.filter(e=>e[4]>0).length,giu:M.filter(e=>e[4]<0).length,m:med(M.map(e=>e[4]))};};
  return {n:L.length,x:med(L.map(e=>e[5])),r1:med(L.map(e=>Math.abs(e[2]))),forte:es(1),debole:es(-1)};}
 // pressione solo se un verso prevale almeno 6 volte su 10; altrimenti si dice che non c'e' una direzione prevalente
 const prevale=o=>o&&Math.max(o.su,o.giu)/o.n>=0.6?(o.su>o.giu?1:-1):0;
 const verso=(o)=>{if(!o)return "";const v=prevale(o);
  return v>0?`<span class="up">pressione al rialzo</span> ${o.su} volte su ${o.n} (${sg(o.m)}% a 24 ore)`:v<0?`<span class="down">pressione al ribasso</span> ${o.giu} volte su ${o.n} (${sg(o.m)}% a 24 ore)`
   :`nessuna direzione prevalente <small>(in rialzo ${o.su} volte su ${o.n})</small>`;};
 function grandi(f,ST){const A=Object.values(D.assets||{}).filter(a=>a.group==GRP[f[0]]&&!["DXY","USD"].includes(a.key)&&a.idx!=null&&a.pct_oi!=null&&(a.idx>=80&&a.pct_oi>0||a.idx<=20&&a.pct_oi<0))   // indice estremo E posizione netta nello stesso verso
   .sort((x,y)=>Math.abs(y.idx-50)-Math.abs(x.idx-50)).slice(0,3);
  if(!A.length)return `Nessuna concentrazione: nessuno strumento con indice COT da 80 in su (netti in acquisto) o fino a 20 (netti in vendita).`;
  const g=GUIDA[f[0]];let link="";
  const righe=A.map(a=>{const acq=a.idx>=80,fl=(a.flussi||[]).map(x=>x[1]).slice(-3),t3=fl.reduce((x,y)=>x+y,0),c=a.comm||{};
   // v9.269 si cerca l'esito (forte o debole) in cui lo strumento va nel verso della concentrazione, qualunque sia la valuta
   if(a.key==g[0]&&ST){const o=[["forte",ST.forte],["debole",ST.debole]].find(x=>x[1]&&prevale(x[1])==(acq?1:-1));
    if(o)link=`<span class="setw-l">Stessa direzione: ${esc(a.it||a.name)} con <b>${esc(ST.nome)}</b> e ${valN(ST.n0).toLowerCase()} ${o[0]}, ${verso(o[1])}</span>`;}
   return `<span class="setw-g"><b>${esc(a.it||a.name)}</b> <span class="${acq?"up":"down"}">concentrazione ${acq?"acquisti":"vendite"}</span> <small>indice ${a.idx}</small>
    <small>· Non commercial ${s1(a.pct_oi)}% dell'open interest${fl.length==3?` (${t3>=0?"+":"−"}${num(Math.abs(t3))} punti in 3 settimane)`:""} · Commercial ${c.pct!=null?s1(c.pct)+"%":"n/d"}</small></span>`;});
  return righe.join("")+link;}
 // v9.299 (Ya, 08/12/2026) AGENDA RINNOVATA: un evento chiave per mercato, scritto in parole semplici.
 //   Cosa succede (titolo), perche' conta (una riga), tre riquadri: Gia' nei prezzi? (mossa degli ultimi 5 giorni contro la
 //   mossa tipica di 5 giorni dell'ultimo anno), Dopo l'annuncio (registro degli ultimi 3 anni), Grandi operatori (COT).
 //   Nessuna previsione di direzione: i numeri restano misurati, i dettagli vanno nella (i).
 const BASE_D=EB_RAW+"orari/pubblico/d1/";
 const TIT={Fed:"La Fed decide sui tassi",BCE:"La BCE decide sui tassi",BoE:"La Banca d'Inghilterra decide sui tassi",BoJ:"La Banca del Giappone decide sui tassi",
  SNB:"La Banca nazionale svizzera decide sui tassi",BoC:"La Banca del Canada decide sui tassi",RBA:"La Banca d'Australia decide sui tassi",RBNZ:"La Banca della Nuova Zelanda decide sui tassi",
  "CPI USA":"Esce l'inflazione USA","PCE USA":"Esce l'inflazione PCE USA","PPI USA":"Escono i prezzi alla produzione USA","NFP USA":"Escono i nuovi posti di lavoro USA",
  "Vendite USA":"Escono le vendite al dettaglio USA","JOLTS USA":"Escono le offerte di lavoro USA"};
 const PERCHE={"politica monetaria":"Il tasso conta, ma conta di più il tono: dice dove andranno i tassi nei prossimi mesi.",
  "inflazione":"Prezzi più alti del previsto possono tenere i tassi alti più a lungo.","occupazione":"Il lavoro sostiene i consumi e orienta le scelte sui tassi.",
  "mercato del lavoro":"Le offerte di lavoro anticipano assunzioni e salari.","consumi":"Misura quanto spendono le famiglie, il motore dell'economia USA.",
  "disoccupazione":"Il lavoro sostiene i consumi e orienta le scelte sui tassi.","dato macro":"Un dato lontano dalle attese può muovere i prezzi."};
 const OSS={Forex:"reazione del dollaro a 60 minuti · differenza dalle attese",Oro:"dollaro · rendimenti reali",Indici:"rendimenti dei titoli di Stato · costo del denaro",Crypto:"dollaro · propensione al rischio"};
 // mossa degli ultimi 5 giorni e mossa tipica (mediana in valore assoluto) di 5 giorni nell'ultimo anno
 function prima(d1){const c=((d1&&d1.d)||[]).map(x=>x[4]).filter(x=>x>0);if(c.length<60)return null;
  const n=c.length,ult=(c[n-1]/c[n-6]-1)*100,M=[];for(let i=Math.max(5,n-255);i<n;i++)M.push(Math.abs(c[i]/c[i-5]-1)*100);
  const tip=med(M);return tip>0?{ult,tip,x:Math.abs(ult)/tip}:null;}
 const box=(t,v,nota)=>`<div class="ag-b"><span>${T(t)}</span><p>${v}</p>${nota?`<small>${nota}</small>`:""}</div>`;
 function storico(s,g){const o=[["forte",s.forte],["debole",s.debole]].map(x=>x[1]&&prevale(x[1])?[x[0],x[1]]:null).filter(Boolean)[0];
  const v=valN(s.n0).toLowerCase();
  const riga=o?(()=>{const su=prevale(o[1])>0,k=su?o[1].su:o[1].giu;return `${T("Con "+v+" "+o[0])}: ${g[1]} <span class="${su?"up":"down"}">${T(su?"in rialzo # volte su #":"in ribasso # volte su #").replace("#",k).replace("#",o[1].n)}</span>`;})():`${g[1]}: ${T("nessuna direzione prevalente")}`;
  return box("Dopo l'annuncio",riga,T("Reazione a 60 minuti ±#% · volatilità # rispetto alla media · # uscite in 3 anni").replace("#",num(s.r1,2)).replace("#",volPct(s.x)[0]).replace("#",s.n));}
 function giaPrezzi(P,g){if(!P)return box("Già nei prezzi?",T("Dati non disponibili"));
  const amp=Math.round(P.x*10)/10>=1.5,su=P.ult>=0;
  return box("Già nei prezzi?",amp?T("Movimento <b class=\"setw-piu\">ampio</b> prima dell'evento: parte dell'attesa può essere già nel prezzo"):T("Movimento <b>nella norma</b> prima dell'evento"),
   `${(x=>x[0].toUpperCase()+x.slice(1))(T(g[1]))} ${T("ultimi 5 giorni")} <span class="${su?"up":"down"}">${su?"+":"−"}${num(Math.abs(P.ult),2)}%</span> · ${T("volatilità")} ${volPct(P.x)[0]} ${T("rispetto alla media")}`);}   // v9.329 anche qui in %
 function operatori(f){const A=Object.values(D.assets||{}).filter(a=>a.group==GRP[f[0]]&&!["DXY","USD"].includes(a.key)&&a.idx!=null&&a.pct_oi!=null&&(a.idx>=80&&a.pct_oi>0||a.idx<=20&&a.pct_oi<0))
   .sort((x,y)=>Math.abs(y.idx-50)-Math.abs(x.idx-50)).slice(0,2);
  if(!A.length)return box("Grandi operatori",T("Nessuna concentrazione"),T("Report COT della CFTC"));
  return box("Grandi operatori",A.map(a=>`${esc(a.it||a.name)} <span class="${a.idx>=80?"up":"down"}">${T(a.idx>=80?"concentrazione acquisti":"concentrazione vendite")}</span>`).join("<br>"),T("Report COT della CFTC · indice a 3 anni"));}
 // v9.316 (Ya, 09/12/2026: "clicco sulla card e dove vedo esce l'inflazione USA mi deve uscire l'esito") ESITO nella stessa
 //   card: dopo l'uscita la notizia chiave dell'ultimo giorno e mezzo diventa "Uscito" con 3 riquadri misurati:
 //   IL DATO (valore uscito: scenari.py; per Fed e BCE la decisione dalla serie ufficiale del tasso, scenari.cambio),
 //   REAZIONE DEI TASSI (tasso a 2 anni della valuta nel giorno dell'annuncio: agenda.py, z e punti base),
 //   PRIMA ORA (registro impatto.py dello strumento della linguetta: mossa, volte il normale, verso della valuta).
 //   Un riquadro senza dato vero dice "In arrivo" (il tasso a 2 anni arriva il giorno dopo); mai numeri inventati.
 const DRV={"us-nfp":"NFP USA","us-cpi":"CPI USA","us-ppi":"PPI USA","us-retail-sales":"Vendite USA","us-pce":"PCE USA","us-jolts":"JOLTS USA",
  "us-gdp":"PIL USA",fomc:"Fed",ecb:"BCE",boe:"BoE",boj:"BoJ",boc:"BoC",rba:"RBA",rbnz:"RBNZ",snb:"SNB"};
 const TITU={Fed:"Decisione della Fed",BCE:"Decisione della BCE",BoE:"Decisione della Banca d'Inghilterra",BoJ:"Decisione della Banca del Giappone",
  SNB:"Decisione della Banca nazionale svizzera",BoC:"Decisione della Banca del Canada",RBA:"Decisione della Banca d'Australia",RBNZ:"Decisione della Banca della Nuova Zelanda",
  "CPI USA":"Uscita l'inflazione USA","PCE USA":"Uscita l'inflazione PCE USA","PPI USA":"Usciti i prezzi alla produzione USA","NFP USA":"Usciti i nuovi posti di lavoro USA",
  "Vendite USA":"Uscite le vendite al dettaglio USA","JOLTS USA":"Uscite le offerte di lavoro USA","PIL USA":"Uscito il PIL USA"};
 const MESI_IT=["gennaio","febbraio","marzo","aprile","maggio","giugno","luglio","agosto","settembre","ottobre","novembre","dicembre"];
 // v9.349 (Ya, 11/12/2026: "ha senso vedere i dati gia' usciti?") l'esito resta SOLO nel giorno dell'uscita (ora di Roma):
 //   dalla mezzanotte la card torna al prossimo evento chiave. Prima restava 36 ore: il giorno dopo si leggeva un dato
 //   che il mercato aveva gia' assorbito. Una sola card per tutti i mercati (v9.340), linguette nascoste.
 function esitoEvento(){const oggi=ggRoma(new Date());
  const E=((D.agenda||{}).eventi||[]).filter(e=>e.uscito&&e.utc&&DRV[e.codice]&&Date.now()>=Date.parse(e.utc)&&ggRoma(new Date(Date.parse(e.utc)))==oggi);
  console.log("[agenda] esiti di oggi:",E.length);
  return E.sort((x,y)=>Date.parse(y.utc)-Date.parse(x.utc))[0]||null;}
 // v9.323 (collega di Ya, 10/12/2026: "si parla di domani mentre e' gia' oggi") il dato del giorno dopo e' detto rispetto a
 //   OGGI: giorno dell'annuncio -> "In arrivo domani", giorno dopo -> "In arrivo stasera" (costruzione delle 23:15), poi "In arrivo"
 const ggRoma=d=>new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Rome"}).format(d);
 const dopoQuando=e=>{const k=Math.round((Date.parse(ggRoma(new Date()))-Date.parse(ggRoma(new Date(e.utc))))/864e5);
  return k<=0?"In arrivo domani":k==1?"In arrivo stasera":"In arrivo";};
 // v9.324 (Ya, 10/12/2026: "bisogna parlare del dato uscito") un riquadro senza dato vero non si mostra (prima: "In arrivo")
 const arrivo=(t,nota)=>"";
 const lab=(cl,t)=>`<em class="ag-lab2 ${cl}">${T(t)}</em>`;
 // v9.329 (Ya, 10/12/2026: "linguaggio piu' tecnico: dato prima / dato attuale; il 3,6x raccontalo in % di momentum e
 //   volatilita'") ogni riquadro dell'esito = righe "etichetta ... valore". Volatilita' in % rispetto al normale:
 //   (volte - 1) x 100 -> 3,6 volte = +260%. Arancio da +40% in su (movimento ampio), grigio sotto.
 const riga=(t,v,cl="")=>`<div class="ag-r"><span>${T(t)}</span><b class="${cl}">${v}</b></div>`;
 const volPct=x=>{const p=Math.round((x-1)*100);return [(p>0?"+":p<0?"−":"")+Math.abs(p)+"%",p>=40?"or":"mu"];};
 // v9.334 (Ya: "ora normale" suona male) "Volatilità sopra la media" / "sotto la media" (il valore resta col segno)
 const volLab=x=>x<1?"Volatilità sotto la media":"Volatilità sopra la media";
 // v9.334 (Ya, 10/12/2026: "dato prima / dato attuale", anteprima 3 approvata) stima e valore precedente dal calendario:
 //   "usciti" = dati delle ultime 40 ore (calendario_unico.py), "macro" = da 2 ore fa in avanti. Stesso nome e stesso giorno.
 const ESC_CAL=(cal,n,utc)=>{const g=String(utc).slice(0,10);return [...((cal&&cal.usciti)||[]),...((cal&&cal.macro)||[])].find(x=>x.nome==n&&String(x.utc).slice(0,10)==g)||null;};
 const nume=v=>{const x=parseFloat(String(v).replace("−","-").replace(",",".").replace(/[^\d.+-]/g,""));return isFinite(x)?x:null;};
 const fmtCal=(v,u)=>{const t=unita(v,u);return t==null?null:(v>0?"+":"")+t.replace(/^-/,"−");};
 // v9.340 (Ya, 10/12/2026: "sotto le attese, quindi cosa mi aspetto? per quanto? timing e volatilita'. Siamo un
 //   terminale di analisi quantitativa") ESITO QUANTITATIVO: UNA card per tutti i mercati (niente linguette ripetute):
 //   IL DATO (Previsto / Precedente / Attuale, quanto sopra o sotto le attese), LE ALTRE VOLTE con lo stesso esito dal 2020
 //   (impatto/sorprese.json, sorprese.py: a 60 minuti, 4 ore, 24 ore in quanti casi su quanti il prezzo era piu' alto e la
 //   mediana), la VOLATILITA' nell'ora dell'annuncio e la reazione di OGGI a 60 minuti (impatto/valute.json).
 // DATO: per le banche centrali la decisione (comunicato ufficiale nel minuto, poi serie ufficiale); per i dati macro il
 //   calendario (previsto, precedente e uscito sulla stessa riga: stessa misura), con ripiego sul valore di scenari.py.
 function datoQ(e,sc,cal){const n=DRV[e.codice];
  if(e.tipo=="banca"||/^(Fed|BCE|BoE|BoJ|BoC|RBA|RBNZ|SNB)$/.test(n)){const g0=e.data;let c=sc&&sc.cambio,vivo=false;
   // v9.320 decisione letta dal comunicato ufficiale nel minuto dell'annuncio (live.json "banche"): ha la precedenza
   //   finche' la serie ufficiale del tasso (che arriva il giorno dopo) non riporta ancora il cambio
   const L=(window.ebBanche||{})[n=="Fed"?"fed":n=="BCE"?"bce":""];
   if(L&&L.data&&L.data>=g0&&(Date.parse(L.data)-Date.parse(g0))<=4*864e5&&!(c&&c.data&&c.data>g0)){
    const f=x=>num(x,2),tx=n=="Fed"?(a,b)=>f(a)+"–"+f(b)+"%":a=>f(a)+"%";
    vivo=true;c=n=="Fed"?{data:L.data,agg:L.data,var:L.var,v:tx(L.lo,L.hi),prima:tx(L.lo-L.var,L.hi-L.var)}
                       :{data:L.data,agg:L.data,var:L.var,v:tx(L.v),prima:tx(L.v-L.var)};}
   if(!c)return null;
   const dopo=d=>d&&(vivo?d>=g0:d>g0)&&(Date.parse(d)-Date.parse(g0))<=4*864e5;
   if(dopo(c.data)&&c.var)return {banca:true,prec:c.prima,att:c.v,cat:c.var>0?"alzati":"tagliati",d:c.var};
   if(c.agg&&(vivo||c.agg>g0))return {banca:true,prec:c.v,att:c.v,cat:"invariati",d:0};
   return null;}
  const mc=ESC_CAL(cal,n,e.utc);
  // 1) riga del calendario con il valore uscito: previsto, precedente e attuale nella stessa misura
  if(mc&&mc.att!=null){const d=mc.stima!=null?Math.round((mc.att-mc.stima)*1000)/1000:null;
   return {prev:fmtCal(mc.stima,mc.unita),prec:fmtCal(mc.prec,mc.unita),att:fmtCal(mc.att,mc.unita),d,cat:d==null?null:d>0?"sopra":d<0?"sotto":"in linea"};}
  // 2) ripiego: valore uscito da scenari.py (solo se il periodo e' quello in uscita) e calendario se la misura e' la stessa
  if(!sc||!sc.prec||!sc.periodo)return null;
  const dd=new Date(e.data+"T12:00:00Z"),lag=e.codice=="us-jolts"?2:1,m=new Date(Date.UTC(dd.getUTCFullYear(),dd.getUTCMonth()-lag,1));
  const atteso=e.codice=="us-gdp"?null:`${MESI_IT[m.getUTCMonth()]} ${m.getUTCFullYear()}`;
  // v9.607 SUSSIDI USA: dato settimanale ("settimana al 19/12"), non mensile. Vale se la settimana finisce da 3 a 9 giorni
  //   prima dell'uscita (di norma il sabato prima). Col confronto sul mese l'esito non compariva mai.
  const st=/^settimana al (\d\d)\/(\d\d)$/.exec(sc.periodo);
  if(st){let f=Date.UTC(dd.getUTCFullYear(),+st[2]-1,+st[1],12);if(f>dd)f=Date.UTC(dd.getUTCFullYear()-1,+st[2]-1,+st[1],12);
   const g=(dd-f)/864e5;if(g<3||g>9)return null;}
  else if(atteso&&sc.periodo!==atteso)return null;
  const v=String(sc.prec).replace(/\s+(sull'anno|sul mese|annualizzato)$/,"").replace(/^-/,"−"),a=nume(v);
  let k=mc;
  if(k&&(k.unita!="%"||!/%/.test(v)||a==null||k.prec==null||Math.abs(k.prec-a)>Math.max(1.5,Math.abs(a)*0.5))){console.info("[EdgeValor] esito dato: calendario con misura diversa, non mostrato",n,k);k=null;}
  const s0=k&&k.stima!=null?+k.stima:null,d=a==null||s0==null?null:(Math.round(a*10)-Math.round(s0*10))/10;
  return {prev:k?fmtCal(k.stima,k.unita):null,prec:k?fmtCal(k.prec,k.unita):null,att:v,d,cat:d==null?null:d>0?"sopra":d<0?"sotto":"in linea"};}
 const NOMEH={"CPI USA":"Inflazione USA","PCE USA":"Inflazione PCE USA","PPI USA":"Prezzi alla produzione USA","NFP USA":"Occupazione USA",
  "Vendite USA":"Vendite al dettaglio USA","JOLTS USA":"Offerte di lavoro USA","PIL USA":"PIL USA"};
 const MERC=[["USD","Dollaro"],["EURUSD.FOREX","EUR/USD"],["XAUUSD.FOREX","Oro"],["GSPC.INDX","S&P 500"],["BTC-USD.CC","Bitcoin"]];
 // registro di oggi (valute.json "mk"): XAUUSD e GSPC hanno la reazione dai registri GLD e SPY
 const OGGI_K={"XAUUSD.FOREX":"GLD.US","GSPC.INDX":"SPY.US"};
 // una casella: "▲ 23 su 27" (prevale il rialzo: almeno 2 casi su 3), "▼ 22 su 27", altrimenti "misto"
 function cella(c){if(!c||!c[1])return `<td><b class="na">—</b></td>`;const [su,n,me]=c,giu=n-su;
  if(su*3>=n*2)return `<td><b class="up">&#9650; ${su} ${T("su")} ${n}</b><small>${sg(me)}%</small></td>`;
  if(giu*3>=n*2)return `<td><b class="down">&#9660; ${giu} ${T("su")} ${n}</b><small>${sg(me)}%</small></td>`;
  return `<td><b class="mx">${su} ${T("su")} ${n}</b><small>${T("misto")}</small></td>`;}
 const CAT_T={sopra:"sopra le attese",sotto:"sotto le attese","in linea":"in linea con le attese",alzati:"con tassi alzati",tagliati:"con tassi tagliati",invariati:"con tassi invariati"};
 function cardEsito(e,cal,VAL,SOR){const n=DRV[e.codice],sc=((D.agenda||{}).scenari||{})[e.codice],d=new Date(e.utc),x=datoQ(e,sc,cal);
  const banca=/^Decisione/.test(TITU[n]||""),sotto=banca?"":datoDi(sc,e);
  console.info("[EdgeValor] esito",n,e.utc,x);
  // il dato: 3 caselle (banche: 2), l'attuale colorato e con la distanza dalle attese
  const cl=!x||x.d==null||x.d===0?"":x.d>0?"up":"down";
  const nota=!x||x.d==null?"":x.banca?(x.d?`${x.d>0?"&#9650;":"&#9660;"} ${T(x.d>0?"tassi alzati":"tassi tagliati")} ${num(Math.abs(x.d),2)}`:T("tassi invariati"))
   :x.d===0?T("in linea con le attese"):`${x.d>0?"&#9650;":"&#9660;"} ${num(Math.abs(x.d),Math.abs(x.d)<10?1:0)} ${T(x.d>0?"sopra le attese":"sotto le attese")}`;
  const tile=(t,v,c,s)=>v?`<div class="aq-t${c?" "+c:""}"><span>${T(t)}</span><b>${esc(v)}</b>${s?`<small>${s}</small>`:""}</div>`:"";
  const dato=x?`<div class="aq-dato${x.banca?" aq-d2":""}">${x.banca?"":tile("Previsto",x.prev)}${tile("Precedente",x.prec)}${tile("Attuale",x.att,cl||"nn",nota)}</div>`:"";
  // le altre volte con lo stesso esito (dal 2020)
  const S=x&&x.cat&&SOR&&SOR.ev&&(SOR.ev[n]||{})[x.cat];
  const righe=S?MERC.filter(([k])=>S.m[k]).map(([k,t])=>{const q=S.m[k];
    return `<tr><td>${T(t)}</td>${q.h?q.h.map(cella).join(""):cella(null)+cella(null)+cella(q.g)}</tr>`;}).join(""):"";
  const nomeC=banca?T(TITU[n]||n):T(NOMEH[n]||n);
  const altre=righe?`<h4 class="aq-h">${esc(nomeC)} ${T(CAT_T[x.cat])} · ${S.n} ${T("casi dal")} ${SOR.dal||2020}</h4>
   <table class="aq-tab"><tr><th></th><th>${T("60 min")}</th><th>${T("4 ore")}</th><th>${T("24 ore")}</th></tr>${righe}</table>
   ${S.x?`<div class="aq-vol"><span>${T("Volatilità nell'ora dell'annuncio")}</span><b class="${volPct(S.x)[1]}">${volPct(S.x)[0]} ${T(S.x<1?"sotto la media":"sopra la media")}</b></div>`:""}`:"";
  // oggi: reazione a 60 minuti (dal registro della notte)
  const K=e.utc+"|"+n,MK=(VAL&&VAL.mk&&VAL.mk[K])||{},us=VAL&&VAL.USD&&VAL.USD[K];
  const og=MERC.map(([k,t])=>{const v=k=="USD"?(us?us[0]:null):(MK[OGGI_K[k]||k]||[])[0];return v==null?"":`<div>${T(t)}<b class="${v>0?"up":v<0?"down":""}">${sg(v)}%</b></div>`;}).join("");
  return `<div class="ag-ev ag-usc aq"><div class="ag-top"><span class="ag-chip ag-chip-u">${T("Uscito")}</span><span class="ag-q">${GG.format(d)} · ${HH.format(d)}</span></div>
   <h3>${esc(banca?T(TITU[n]||n):T(NOMEH[n]||TITU[n]||n))}</h3>${sotto?`<p class="ag-p">${esc(sotto)}</p>`:""}
   ${dato||`<p class="ag-vuoto">${T("Esito in arrivo")}</p>`}${altre}
   ${og?`<h4 class="aq-h">${T("Oggi · reazione a 60 minuti")}</h4><div class="aq-oggi">${og}</div>`:""}</div>`;}
 // v9.334 (Ya: "periodo novembre ma siamo a dicembre, mi confonde") sotto il titolo: "Dato di novembre" (anno solo se diverso)
 const datoDi=(sc,e)=>{if(!sc||!sc.periodo||e.tipo=="banca")return "";const y=String(new Date(e.utc).getUTCFullYear());
  const mis=(String(sc.prec||"").match(/\s(sull'anno|sul mese|annualizzato)$/)||[])[1];
  return T("Dato di")+" "+T(String(sc.periodo).replace(" "+y,""))+(mis?" · "+T(mis):"");};
 async function disegna(){const f=FAM[S.f];
  el.innerHTML=`<div class="setw-h"><h2>Agenda della settimana</h2><details class="info"><summary title="Come si legge" aria-label="Informazioni">i</summary><div><b>Evento chiave</b>: la prima notizia dei prossimi 7 giorni che muove questo mercato (almeno 1,4 volte il movimento abituale nell'ora dell'annuncio). <b>Già nei prezzi?</b> Movimento degli ultimi 5 giorni rispetto a quello tipico: da 1,5 volte in su è ampio. <b>Dopo l'annuncio</b>: cosa ha fatto il mercato a 24 ore nelle uscite degli ultimi 3 anni. <b>Le altre volte</b>: uscite dal 2020 con il dato dalla stessa parte delle attese; "▼ 22 su 27" = 22 casi su 27 in ribasso, "misto" = meno di 2 su 3. Oro e S&amp;P 500: solo la giornata quando il dato esce prima dell'apertura di Wall Street. <b>Grandi operatori</b>: report COT della CFTC. <b>Previsto</b>: stima media degli analisti. Solo dati misurati, nessuna indicazione operativa.</div></details>
    <div class="setw-tab" role="tablist">${FAM.map((x,i)=>`<button type="button" role="tab" data-f="${i}" class="${i==S.f?"on":""}" aria-selected="${i==S.f}">${x[0]}</button>`).join("")}</div></div>
   <div class="ag-c"><i class="sk" style="width:60%;height:18px"></i></div>`;
  el.querySelectorAll(".setw-tab button").forEach(b=>b.onclick=()=>{S.f=+b.dataset.f;disegna();});
  const [imp,cal,d1,VAL,SOR]=await Promise.all([leggi(BASE_I+f[3]+".json"),leggi(CAL),leggi(BASE_D+f[2]+".json"),leggi(BASE_I+"valute.json"),leggi(BASE_I+"sorprese.json")]);
  if(FAM[S.f]!==f)return;                                      // l'utente ha gia' cambiato linguetta
  const P=D.annunci_pros||{},ora=Date.now(),g=GUIDA[f[0]];
  const vicine=Object.keys(P).filter(n=>Date.parse(P[n])>ora&&Date.parse(P[n])-ora<7*864e5).sort((a,b)=>Date.parse(P[a])-Date.parse(P[b]));
  const ST=vicine.map(n=>{const s=statNotizia(imp&&imp.ev,n);return s&&s.x>=1.4?Object.assign(s,{nome:NOMI[n]||n,n0:n}):null;}).filter(Boolean).slice(0,3);
  const quando=n=>{const d=new Date(P[n]);return `${GG.format(d)} · ${HH.format(d)}`;};
  // v9.308 (Ya, 09/12/2026: niente doppioni in Dashboard) il conto alla rovescia della card "Prossimi dati ad alto
  //   impatto" (tolta) passa qui, accanto all'evento chiave: "tra 1 g 4 h", "tra 35 min", "in corso"
  const CD_AGENDA=true;    // v9.309 acceso: la card "Prossimi dati" della Dashboard e' tolta (anteprima approvata)
  const traQ=n=>{const ms=new Date(P[n])-Date.now();if(!(ms>-36e5))return "";if(ms<=0)return T("in corso");const h=Math.floor(ms/36e5),g=Math.floor(h/24);
   return g>=1?T("tra # g # h").replace("#",g).replace("#",h-24*g):h>=1?T("tra # h").replace("#",h):T("tra # min").replace("#",Math.max(1,Math.round(ms/6e4)));};
  const c=el.querySelector(".ag-c");
  const ES=esitoEvento();
  const tb=el.querySelector(".setw-tab");if(tb)tb.hidden=!!ES;            // v9.340 con l'esito niente linguette
  // v9.324 (Ya, 10/12/2026: "in agenda non devi riportare le stesse date") gli altri eventi della settimana sono gia'
  //   nella card "Prossimi dati ad alto impatto": qui solo l'esito o l'evento chiave
  if(ES){c.innerHTML=cardEsito(ES,cal,VAL,SOR);}
  else if(!ST.length){c.innerHTML=`<p class="ag-vuoto">${T("Nessun evento forte nei prossimi 7 giorni su questo mercato.")}</p>${operatori(f).replace('ag-b','ag-b ag-solo')}`;}
  else{const k=ST[0];
   c.innerHTML=`<div class="ag-ev"><div class="ag-top"><span class="ag-chip">${T("Evento chiave")}</span><span class="ag-q">${quando(k.n0)}</span>${CD_AGENDA&&traQ(k.n0)?`<span class="ag-cd">${traQ(k.n0)}</span>`:""}${k.x>=3?`<span class="ag-vol">${T("Volatilità alta")}</span>`:""}</div>
     <h3>${esc(T(TIT[k.n0]||k.nome))}</h3><p class="ag-p">${T(PERCHE[CAT(k.n0)]||"")}</p>${attese(cal,k.n0,P[k.n0])}
     <div class="ag-g">${giaPrezzi(prima(d1),g)}${storico(k,g)}${operatori(f)}</div>
     <p class="ag-o"><span>${T("Da osservare")}</span> ${T(OSS[f[0]])}</p></div>
`;}
  // v9.340 (Ya: "solo quando clicco Indici appaiono i conti, cosa c'entra") Trimestrali sempre visibili, sotto la card
  c.insertAdjacentHTML("beforeend",`<div class="ag-alt ag-conti"><div class="tri-h"><span class="ag-lab">${T("Trimestrali delle azioni · 7 giorni")}</span><details class="info"><summary title="${T("Come si legge")}" aria-label="${T("Informazioni")}">i</summary><div><b>${T("Trimestrali.")}</b> ${T("Ogni tre mesi le aziende quotate pubblicano ricavi e utili. Qui le più grandi dei prossimi 7 giorni (prima quelle della tua watchlist). Orario italiano indicativo: 13:00 = prima dell'apertura di Wall Street, 22:00 = dopo la chiusura; per le aziende europee 07:00 e 18:00. L'esito arriva nella scheda dell'azione e, se la segui, come notifica.")}</div></details></div><p class="tri-sub">${T("Aziende che pubblicano i risultati del trimestre")}</p>${conti(cal)}</div>`);}
 // v9.345 clic (o Invio) su una trimestrale: scheda dell'azione nell'Azionario
 const apriTri=e=>{const r=e.target.closest&&e.target.closest("[data-tri]");if(!r||!el.contains(r))return;if(e.type=="keydown"&&e.key!="Enter")return;
  console.info("[EdgeValor] trimestrali: apro",r.dataset.tri);try{window.ebApriTitolo&&window.ebApriTitolo(r.dataset.tri);}catch(x){console.warn("[EdgeValor] trimestrali",x);}};
 el.addEventListener("click",apriTri);el.addEventListener("keydown",apriTri);
 disegna();
 // v9.427 esiti dei conti: lettura all'avvio e ogni 5 minuti; ridisegno solo se c'e' la lista delle trimestrali
 window.addEventListener("eb-esiti",()=>{if(el.isConnected&&el.querySelector(".ag-conti"))disegna();});
 setTimeout(()=>ebEsitiConti.carica(),1500);setInterval(()=>{if(!document.hidden)ebEsitiConti.carica();},3e5);
 window.addEventListener("eb-banche",()=>{if(el.isConnected&&el.querySelector(".ag-usc"))disegna();});   // v9.320 esito Fed/BCE appena letto
 // v9.588 esito di un dato (previsto, precedente, attuale) per la nuova Dashboard
 window.ebSettimana={stato:S,disegna,esitoDi:async e=>datoQ(e,((D.agenda||{}).scenari||{})[e.codice],await leggi(CAL))};
})();}catch(e){console.warn("[EdgeValor] settimana",e);}
