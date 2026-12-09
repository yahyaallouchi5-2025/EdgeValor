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
 const OSS={Forex:"dollaro nella prima ora · differenza dalle attese",Oro:"dollaro · rendimenti reali",Indici:"rendimenti dei titoli di Stato · costo del denaro",Crypto:"dollaro · propensione al rischio"};
 // mossa degli ultimi 5 giorni e mossa tipica (mediana in valore assoluto) di 5 giorni nell'ultimo anno
 function prima(d1){const c=((d1&&d1.d)||[]).map(x=>x[4]).filter(x=>x>0);if(c.length<60)return null;
  const n=c.length,ult=(c[n-1]/c[n-6]-1)*100,M=[];for(let i=Math.max(5,n-255);i<n;i++)M.push(Math.abs(c[i]/c[i-5]-1)*100);
  const tip=med(M);return tip>0?{ult,tip,x:Math.abs(ult)/tip}:null;}
 const box=(t,v,nota)=>`<div class="ag-b"><span>${T(t)}</span><p>${v}</p>${nota?`<small>${nota}</small>`:""}</div>`;
 function storico(s,g){const o=[["forte",s.forte],["debole",s.debole]].map(x=>x[1]&&prevale(x[1])?[x[0],x[1]]:null).filter(Boolean)[0];
  const v=valN(s.n0).toLowerCase();
  const riga=o?(()=>{const su=prevale(o[1])>0,k=su?o[1].su:o[1].giu;return `${T("Con "+v+" "+o[0])}: ${g[1]} <span class="${su?"up":"down"}">${T(su?"in rialzo # volte su #":"in ribasso # volte su #").replace("#",k).replace("#",o[1].n)}</span>`;})():`${g[1]}: ${T("nessuna direzione prevalente")}`;
  return box("Dopo l'annuncio",riga,T("Prima ora ±#% · #× il normale · # uscite in 3 anni").replace("#",num(s.r1,2)).replace("#",num(s.x)).replace("#",s.n));}
 function giaPrezzi(P,g){if(!P)return box("Già nei prezzi?",T("Dati non disponibili"));
  const amp=Math.round(P.x*10)/10>=1.5,su=P.ult>=0;
  return box("Già nei prezzi?",amp?T("Movimento <b class=\"setw-piu\">ampio</b> prima dell'evento: parte dell'attesa può essere già nel prezzo"):T("Movimento <b>nella norma</b> prima dell'evento"),
   `${(x=>x[0].toUpperCase()+x.slice(1))(T(g[1]))} ${T("ultimi 5 giorni")} <span class="${su?"up":"down"}">${su?"+":"−"}${num(Math.abs(P.ult),2)}%</span> · ${num(P.x)}× ${T("il solito")}`);}
 function operatori(f){const A=Object.values(D.assets||{}).filter(a=>a.group==GRP[f[0]]&&!["DXY","USD"].includes(a.key)&&a.idx!=null&&a.pct_oi!=null&&(a.idx>=80&&a.pct_oi>0||a.idx<=20&&a.pct_oi<0))
   .sort((x,y)=>Math.abs(y.idx-50)-Math.abs(x.idx-50)).slice(0,2);
  if(!A.length)return box("Grandi operatori",T("Nessuna concentrazione"),T("Report COT della CFTC"));
  return box("Grandi operatori",A.map(a=>`${esc(a.it||a.name)} <span class="${a.idx>=80?"up":"down"}">${T(a.idx>=80?"concentrazione acquisti":"concentrazione vendite")}</span>`).join("<br>"),T("Report COT della CFTC · indice a 3 anni"));}
 async function disegna(){const f=FAM[S.f];
  el.innerHTML=`<div class="setw-h"><h2>Agenda della settimana</h2><details class="info"><summary title="Come si legge" aria-label="Informazioni">i</summary><div><b>Evento chiave</b>: la prima notizia forte dei prossimi 7 giorni per questo mercato (nell'ora dell'annuncio il mercato si muove almeno 1,4 volte un'ora normale, misurato su almeno 12 uscite degli ultimi 3 anni). <b>Già nei prezzi?</b> Variazione degli ultimi 5 giorni confrontata con la variazione tipica di 5 giorni dell'ultimo anno (mediana): da 1,5 volte in su il movimento è ampio, un segno che parte dell'attesa può essere già entrata nel prezzo. Non è una misura certa: la reazione dipende dalla differenza tra quanto il mercato si aspetta e quanto viene annunciato. <b>Dopo l'annuncio</b>: cosa ha fatto il mercato a 24 ore quando, nell'ora dell'annuncio, la valuta di chi pubblica (dollaro per Fed e dati USA, euro per la BCE) si è rafforzata o indebolita almeno 1,5 volte sulle altre coppie; si mostra solo se un verso prevale almeno 6 volte su 10, con almeno 8 casi. Sono frequenze del passato, non probabilità future. <b>Prima ora</b>: variazione mediana nell'ora dell'annuncio e quante volte un'ora normale (stessa ora nei 30 giorni prima). <b>Grandi operatori</b>: report COT della CFTC (dati del martedì); concentrazione acquisti = indice COT a 3 anni da 80 in su con posizione netta in acquisto, vendite = fino a 20 con posizione netta in vendita. <b>Previsto</b>: stima raccolta da EODHD. Nessuna indicazione operativa: solo dati misurati.</div></details>
    <div class="setw-tab" role="tablist">${FAM.map((x,i)=>`<button type="button" role="tab" data-f="${i}" class="${i==S.f?"on":""}" aria-selected="${i==S.f}">${x[0]}</button>`).join("")}</div></div>
   <div class="ag-c"><i class="sk" style="width:60%;height:18px"></i></div>`;
  el.querySelectorAll(".setw-tab button").forEach(b=>b.onclick=()=>{S.f=+b.dataset.f;disegna();});
  const [imp,cal,d1]=await Promise.all([leggi(BASE_I+f[3]+".json"),leggi(CAL),leggi(BASE_D+f[2]+".json")]);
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
  if(!ST.length){c.innerHTML=`<p class="ag-vuoto">${T("Nessun evento forte nei prossimi 7 giorni su questo mercato.")}</p>${operatori(f).replace('ag-b','ag-b ag-solo')}`;}
  else{const k=ST[0];
   c.innerHTML=`<div class="ag-ev"><div class="ag-top"><span class="ag-chip">${T("Evento chiave")}</span><span class="ag-q">${quando(k.n0)}</span>${CD_AGENDA&&traQ(k.n0)?`<span class="ag-cd">${traQ(k.n0)}</span>`:""}${k.x>=3?`<span class="ag-vol">${T("Volatilità alta")}</span>`:""}</div>
     <h3>${esc(T(TIT[k.n0]||k.nome))}</h3><p class="ag-p">${T(PERCHE[CAT(k.n0)]||"")}</p>${attese(cal,k.n0,P[k.n0])}
     <div class="ag-g">${giaPrezzi(prima(d1),g)}${storico(k,g)}${operatori(f)}</div>
     <p class="ag-o"><span>${T("Da osservare")}</span> ${T(OSS[f[0]])}</p></div>
    ${ST.length>1?`<div class="ag-alt">${ST.slice(1).map(s=>`<div><span class="ag-q">${quando(s.n0)}</span> <b>${esc(T(TIT[s.n0]||s.nome))}</b>${s.x>=3?` <span class="ag-vol">${T("Volatilità alta")}</span>`:""}${attese(cal,s.n0,P[s.n0])}</div>`).join("")}</div>`:""}`;}
  if(f[0]=="Indici")c.insertAdjacentHTML("beforeend",`<div class="ag-alt ag-conti"><span class="ag-lab">${T("Conti della settimana")}</span><div class="setw-v">${conti(cal)}</div></div>`);}
 disegna();
 window.ebSettimana={stato:S,disegna};
})();}catch(e){console.warn("[EdgeValor] settimana",e);}
