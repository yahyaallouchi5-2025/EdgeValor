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
  return pv||pr?`<span class="setw-at">${[pv?`${T("previsto")} <b>${pv}</b>`:"",pr?`${T("precedente")} ${pr}`:""].filter(Boolean).join(" &middot; ")}${m.periodo?` <small>(${esc(per(m.periodo))})</small>`:""}</span>`:"";}
 // periodo del dato ("nov 2026", "T3 2026") nella lingua scelta
 const per=t=>EB_LANG=="en"?String(t).replace(/^T(\d)/,"Q$1").replace(/\b(gen|feb|mar|apr|mag|giu|lug|ago|set|ott|nov|dic)\b/,x=>({gen:"Jan",feb:"Feb",mar:"Mar",apr:"Apr",mag:"May",giu:"Jun",lug:"Jul",ago:"Aug",set:"Sep",ott:"Oct",nov:"Nov",dic:"Dec"})[x]):t;
 const QD={prima:T("prima dell'apertura"),dopo:T("dopo la chiusura")};
 function conti(cal){const ora=Date.now(),fino=ora+7*864e5;
  const L=((cal&&cal.utili)||[]).filter(u=>{const t=Date.parse(u.d+"T23:59:00Z");return t>=ora&&t<=fino+864e5;});
  if(!L.length)return T("Nessuna azienda dell'Azionario con i conti nei prossimi 7 giorni.");
  const mia=u=>window.ebLista&&ebLista.ha&&ebLista.ha("az",u.t)?1:0;
  // ordine di scelta: la tua lista, poi Nasdaq-100, Euro Stoxx 50 e DAX, poi S&P 500 (senza capitalizzazione nei dati,
  //   l'appartenenza agli indici dei titoli maggiori fa da misura della grandezza); poi in ordine di data
  const peso=u=>mia(u)*10+((u.l||[]).some(x=>x=="ndx"||x=="sx5e"||x=="dax")?3:(u.l||[]).includes("sp500")?1:0);
  const R=L.slice().sort((a,b)=>peso(b)-peso(a)||(a.d<b.d?-1:a.d>b.d?1:0)).slice(0,6).sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:0);
  const nome=u=>String(u.n||u.t).replace(/,?\s+(Inc|Corp|Corporation|Co|plc|PLC|Ltd|S\.p\.A|SE|AG|N\.V|SA)\.?$/,"");
  return R.map(u=>`<span class="setw-cn"><b>${esc(nome(u))}</b> <small>${esc(u.t)}</small>${mia(u)?` <span class="setw-mia" title="${T("Nella tua lista")}">&#9733;</span>`:""} &middot; ${GG.format(new Date(u.d+"T12:00:00Z"))}${QD[u.quando]?" "+QD[u.quando]:""}${u.st!=null?` &middot; ${T("stima utile")} <b>${num(u.st,2)}</b>`:""}</span>`).join("")
   +(L.length>R.length?`<small>${T("e altre # nel Calendario").replace("#",L.length-R.length)}</small>`:"");}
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
 async function disegna(){const f=FAM[S.f];
  el.innerHTML=`<div class="setw-h"><h2>Agenda della settimana</h2><details class="info"><summary title="Come si legge" aria-label="Informazioni">i</summary><div><b>Notizie</b>: notizie dei prossimi 7 giorni con un moltiplicatore da 1,4×, misurate sulle uscite degli ultimi 3 anni (almeno 12). <b>Ora dell'annuncio</b>: candela oraria che contiene l'uscita, dalla chiusura dell'ora prima; per gli annunci alle :30 comprende i 30 minuti prima. <b>±</b>: variazione assoluta mediana nell'ora dell'annuncio. <b>Moltiplicatore</b>: variazione nell'ora dell'annuncio divisa per la variazione mediana della stessa ora nei 30 giorni precedenti; valore mediano sulle uscite (volatilità alta da 3×). <b>Valuta forte o debole</b>: nell'ora dell'annuncio la valuta di chi pubblica (dollaro per i dati USA, euro per la BCE) si è mossa almeno 1,5× sulle altre coppie; le uscite con la valuta in linea sono escluse, per questo i due gruppi insieme sono meno del totale (almeno 8 per gruppo). A 24 ore: quante volte il mercato è salito o sceso e la variazione mediana. <b>Previsto</b>: stima del dato raccolta da EODHD; <b>precedente</b>: valore dell'uscita prima. <b>Conti</b> (Indici): aziende dell'Azionario con i conti nei prossimi 7 giorni, prima quelle della tua lista; stima = utile per azione atteso dagli analisti. <b>Grandi operatori</b>: report COT della CFTC (dati del martedì). Concentrazione acquisti: indice COT a 3 anni da 80 in su con posizione netta in acquisto; concentrazione vendite: fino a 20 con posizione netta in vendita. Pressione al rialzo o al ribasso: quando un verso prevale almeno 6 volte su 10. Non commercial = speculatori, Commercial = operatori che coprono la produzione; posizione netta in % dell'open interest.</div></details>
    <div class="setw-tab" role="tablist">${FAM.map((x,i)=>`<button type="button" role="tab" data-f="${i}" class="${i==S.f?"on":""}" aria-selected="${i==S.f}">${x[0]}</button>`).join("")}</div></div>
   <div class="setw-c"><div class="setw-r"><span>Notizie</span><div class="setw-v setw-n"><i class="sk" style="width:60%;height:14px"></i></div></div>
    <div class="setw-r"><span>Grandi operatori</span><div class="setw-v setw-o"><i class="sk" style="width:50%;height:14px"></i></div></div>
    ${f[0]=="Indici"?`<div class="setw-r"><span>Conti</span><div class="setw-v setw-co"><i class="sk" style="width:50%;height:14px"></i></div></div>`:""}</div>`;
  el.querySelectorAll(".setw-tab button").forEach(b=>b.onclick=()=>{S.f=+b.dataset.f;disegna();});
  const [imp,cal]=await Promise.all([leggi(BASE_I+f[3]+".json"),leggi(CAL)]);
  if(FAM[S.f]!==f)return;                                      // l'utente ha gia' cambiato linguetta
  const P=D.annunci_pros||{},ora=Date.now(),g=GUIDA[f[0]];
  const vicine=Object.keys(P).filter(n=>Date.parse(P[n])>ora&&Date.parse(P[n])-ora<7*864e5).sort((a,b)=>Date.parse(P[a])-Date.parse(P[b]));
  const ST=vicine.map(n=>{const s=statNotizia(imp&&imp.ev,n);return s&&s.x>=1.4?Object.assign(s,{nome:NOMI[n]||n,n0:n}):null;}).filter(Boolean).slice(0,2);
  el.querySelector(".setw-n").innerHTML=ST.length?ST.map(s=>`<div class="setw-nb"><b>${esc(s.nome)}</b> <small>${CAT(s.n0)}</small> · volatilità ${s.x>=3?`<span class="setw-piu">alta</span>`:"media"}: nell'ora dell'annuncio ±${num(s.r1,2)}% <small>(${num(s.x)}× la stessa ora nei 30 giorni prima)</small>${attese(cal,s.n0,P[s.n0])}
    ${s.forte||s.debole?`<span class="setw-l">${s.forte?`${valN(s.n0)} forte dopo l'annuncio, ${g[1]}: ${verso(s.forte)}`:""}${s.forte&&s.debole?"<br>":""}${s.debole?`${valN(s.n0)} debole, ${g[1]}: ${verso(s.debole)}`:""} <small>· ${s.n} uscite in 3 anni</small></span>`:`<small>· ${s.n} uscite in 3 anni</small>`}</div>`).join("")
   :"Nessuna notizia nei prossimi 7 giorni con un moltiplicatore da 1,4× su questo mercato.";
  el.querySelector(".setw-o").innerHTML=grandi(f,ST.find(s=>s.n0=="Fed"||/^(BCE|BoE|BoJ)$/.test(s.n0))||ST[0]);
  const co=el.querySelector(".setw-co");if(co)co.innerHTML=conti(cal);}
 disegna();
 window.ebSettimana={stato:S,disegna};
})();}catch(e){console.warn("[EdgeValor] settimana",e);}
