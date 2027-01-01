/* ---------- 13c_candele.js - v8.84 GRAFICO DI UN SEGNALE: GIORNALIERO / ORARIO (scheda Live > I segnali di X) ----------
   Idea di Ya (23/11/2026): non e' un segnale da seguire, e' un MONITORAGGIO di come si muove il prezzo dopo ogni report
   COT e dopo ogni notizia che muove il mercato, prima e dopo il segnale. Due viste con lo switch:
     - GIORNALIERO = la storia (ultimi ~2 anni): fasce verdi/rosse dove gli speculatori spingevano (episodi di
       cot_radar/speculatori.py, anche quello in corso), tacche turchesi = uscite del report COT, punti gialli = notizie;
     - ORARIO = dal segnale a oggi: linee verticali all'ora esatta di ogni uscita COT, di ogni notizia, dell'ingresso e
       dell'uscita del segnale.
   COME SI USA (come TradingView): trascina per spostarti nel tempo; rotella del mouse, due dita o i pulsanti +/- per lo
   zoom; trascina la scala dei prezzi (a destra) in su o in giu' per allungare o schiacciare il grafico (poi trascinando
   il grafico si sposta anche in verticale); doppio clic sulla scala = scala automatica; pulsante ⟲ = vista iniziale;
   pulsante ⤢ = schermo intero (Esc o il tasto indietro per uscire). Tocco o passaggio su una candela = lettura sotto.
   v8.88 COME TRADINGVIEW, ANCHE DA TELEFONO (Ya, 23/11/2026: "sfarfalla, impreciso al tocco"):
     - scala dei prezzi con numeri tondi che restano fermi mentre ci si sposta, etichetta colorata dell'ultimo prezzo;
     - mirino: linea verticale + orizzontale e prezzo sulla scala (mouse: segue il puntatore; dito: tocco breve = legge
       la candela, dito fermo 0,35 s poi trascina = mirino che scorre candela per candela);
     - trascina orizzontale = sposta; verticale col dito fuori dallo schermo intero = scorre la pagina; due dita = zoom
       (il dito che resta continua a spostare); scala del tempo (sotto) trascinata in orizzontale = zoom;
     - la scala si adatta per gradi (niente salti) e il disegno aggiorna sempre lo stesso <svg> (niente lampi su iPhone).
   DATI (ramo "orari", scritti ogni notte da cot_radar/stagionalita_orari.py):
     - orarie:      pubblico/h1/<SIMBOLO>/<AAAA-MM>.json  {t0, b:[[ore dall'inizio del mese, o, h, l, c]]}
     - giornaliere: pubblico/d1/<SIMBOLO>.json             {d:[["AAAA-MM-GG", o, h, l, c]]}
     - notizie e uscite COT: D.reg.mon {ann:[[ora UTC, nome, valuta, (1 = ora indicativa)]], cot:[ore UTC]} (registro.py)
     - spinte degli speculatori: D.cmp.ep[strumento] = [[ingresso, uscita|null, verso, forte, settimane]] (comportamento.py)
   NOTIZIE PERTINENTI: coppia di valute -> le sue due valute; tutto il resto (indici, materie prime, crypto) -> USA
   (stessa regola di cot_radar/perche.py). Ore mostrate in ora di Roma. Se un file manca: messaggio, niente errore.
   DEBUG: F12 -> Console -> ebCandele.cache (file scaricati) */
(function(){try{
 const BASE_H=EB_RAW+"orari/pubblico/h1/",BASE_D=EB_RAW+"orari/pubblico/d1/";
 // strumento del registro -> simbolo delle candele (+ nota se e' un ETF che lo segue, non lo stesso prezzo)
 // v9.55 nota per OGNI ETF: il prezzo e' quello dell'ETF, non del future (l'oro con GLD vale circa un decimo dell'oncia)
 const SIM={GOLD:["GLD.US","ETF GLD sull'oro"],SILVER:["SLV.US","ETF SLV sull'argento"],SP500:["GSPC.INDX"],NASDAQ:["NDX.INDX","Nasdaq 100"],DOW:["DJI.INDX"],
  RUSSELL:["IWM.US","ETF IWM sul Russell 2000"],NIKKEI:["N225.INDX"],EM:["EEM.US","ETF EEM sui mercati emergenti"],EAFE:["EFA.US","ETF EFA su Europa, Australia ed Estremo Oriente"],BTC:["BTC-USD.CC"],ETH:["ETH-USD.CC"],
  WTI:["USO.US","ETF USO sul petrolio WTI"],NATGAS:["UNG.US","ETF UNG sul gas naturale"],COPPER:["CPER.US","ETF CPER sul rame"],
  // v8.79 cambi emergenti e Brent: file scritti dalla fase 5 di cot_radar/orari.py
  USDBRL:["USDBRL.FOREX"],USDMXN:["USDMXN.FOREX"],USDZAR:["USDZAR.FOREX"],BRENT:["BNO.US","ETF BNO sul petrolio Brent"],
  // v9.55 agricoli e benzina (fase 5 di cot_radar/orari.py): finche' i file non ci sono, la scheda usa TradingView
  CORN:["CORN.US","ETF CORN sul mais"],SOY:["SOYB.US","ETF SOYB sulla soia"],WHEAT:["WEAT.US","ETF WEAT sul grano"],
  SUGAR:["CANE.US","ETF CANE sullo zucchero"],GASOLINE:["UGA.US","ETF UGA sulla benzina"],
  // v9.102 oro e argento SPOT (Ya, 29/11: "XAUUSD senza TradingView"): solo candele giornaliere (EODHD non da' l'orario)
  XAUUSD:["XAUUSD.FOREX"],XAGUSD:["XAGUSD.FOREX"],XAUEUR:["XAUEUR.FOREX"],
  // v9.170 (Ya, 03/12/2026: "non voglio piu' dipendere da TradingView") mercati del COT che avevano solo TradingView e
  //   hanno gia' le candele nel ramo "orari": VIX, dollaro (ETF UUP), Treasury (ETF con la stessa direzione dei future)
  VIX:["VIX.INDX","Indice VIX"],DXY:["DXY.INDX","Indice del dollaro"],US2Y:["SHY.US","ETF SHY sui Treasury 1-3 anni"],
  US5Y:["IEI.US","ETF IEI sui Treasury 3-7 anni"],US10Y:["IEF.US","ETF IEF sui Treasury 7-10 anni"],
  USBOND:["TLT.US","ETF TLT sui Treasury 20+ anni"],ULTRA:["ZROZ.US","ETF ZROZ sui Treasury 25+ anni"],
  // v9.171 platino e palladio spot (solo candele giornaliere EOD, come oro e argento)
  PLATINUM:["XPTUSD.FOREX"],PALLADIUM:["XPDUSD.FOREX"],
  // v9.348 (Ya, 11/12/2026: "tutti i mercati con il nostro grafico, ma con gli stessi prezzi del mercato reale")
  //   Fed Funds e SOFR: tasso ufficiale pubblicato dalla Fed, lo stesso che mostrava il grafico incorporato (il future
  //   vale 100 meno il tasso: quotato al contrario, vedi WIDGET in 12_grafico.js). Solo giornaliero.
  //   Agricoli, carne e gasolio restano su TradingView: del future non abbiamo le candele e un ETC avrebbe un prezzo diverso
  FEDFUNDS:["DFF.FRED","Tasso effettivo dei Fed Funds"],SOFR:["SOFR.FRED","Tasso SOFR"]};
 // v9.617 simbolo delle candele -> chiave del registro (la usa la Stagionalita' semplice per aprire il grafico giusto)
 window.ebSimChiave=s=>Object.keys(SIM).find(k=>SIM[k][0]==s)||null;
 const SOLO_D0=new Set(["XAUUSD.FOREX","XAGUSD.FOREX","XAUEUR.FOREX","XPTUSD.FOREX","XPDUSD.FOREX","DXY.INDX","IEI.US","ZROZ.US","DFF.FRED","SOFR.FRED"]);   // niente pulsante Orario
 // v9.202 cripto: candele orarie solo per le 9 di cot_radar/orari.py (CRYPTO); le altre monete solo giornaliere
 const ORA_CC=new Set(["BTC","ETH","XRP","LTC","BCH","ADA","SOL","DOGE","BNB"].map(c=>c+"-USD.CC"));
 const SOLO_D={has:x=>SOLO_D0.has(x)||(/\.CC$/.test(x||"")&&!ORA_CC.has(x))};
 const FX=["EUR","GBP","AUD","NZD","USD","CAD","CHF","JPY"],VAL=["EUR","GBP","JPY","CHF","CAD","AUD","NZD","MXN","BRL","ZAR","USD"];
 const NUOVI_SIM=new Set(["VIX","DXY","US2Y","US5Y","US10Y","USBOND","ULTRA","PLATINUM","PALLADIUM"]);    // v9.170 per ora solo il fondatore (poi a tutti)
 function simbolo(k){                                               // v9.183 nuovi mercati aperti a tutti
  if(SIM[k])return SIM[k];
  // v9.202 (Ya, 04/12/2026) MONETE CRIPTO della tabella (D.crypto.monete): simbolo EODHD dal file, candele giornaliere
  //   scritte da cot_radar/orari.py (cripto_solo_d). Le 9 principali hanno anche le orarie (ORA_CC).
  const cm=((typeof D!="undefined"&&D.crypto&&D.crypto.monete)||[]).find(x=>x.s==k&&x.sym);if(cm)return [cm.sym];
  if(k&&k.length==6&&FX.includes(k.slice(0,3))&&FX.includes(k.slice(3)))return [k+".FOREX"];
  return null;}
 // v9.169 DOLLARO (DXY) RICOSTRUITO (Ya, 03/12/2026: "studiare il DXY: estensione in % e correlazioni"; studio in
 //   studi/studio_dxy.py): formula ufficiale ICE con 5 dei 6 cambi (manca la corona svedese, 4,2%: pesi rinormalizzati),
 //   dalle candele giornaliere dei cambi. Distanza % dalla media a 50 giorni; fascia normale = 10-90% dei valori delle
 //   500 sedute PRECEDENTI (almeno 120). Una sola lettura per pagina (promessa in memoria). -> {g, e, hi, lo} | null
 const DXYP={EURUSD:-0.576,USDJPY:0.136,GBPUSD:-0.119,USDCAD:0.091,USDCHF:0.036};let DXYm=null;
 function dxyDati(){if(DXYm)return DXYm;
  const K=Object.keys(DXYP),tot=K.reduce((a,k)=>a+Math.abs(DXYP[k]),0);
  // v9.482 anche la storia lunga dei cambi (d1x, se c'e'): le sedute piu' vecchie della prima di d1 vanno davanti
  const lungo=k=>leggi(BASE_D.replace("/d1/","/d1x/")+k+".FOREX.json").catch(()=>null);
  DXYm=Promise.all(K.map(k=>Promise.all([leggi(BASE_D+k+".FOREX.json"),lungo(k)]).then(([d,x])=>{if(!d||!d.d||!d.d.length||!x||!x.d)return d;const g0=d.d[0][0];return {d:x.d.filter(r=>r[0]<g0).concat(d.d)};}))).then(L=>{if(L.some(d=>!d||!d.d))return null;
   const M=L.map(d=>new Map(d.d.map(r=>[r[0],r[4]]))),g=[...M[0].keys()].filter(x=>M.every(m=>m.get(x)>0)).sort();
   const v=g.map(x=>Math.exp(K.reduce((a,k,j)=>a+DXYP[k]/tot*Math.log(M[j].get(x)),0))),e=[],hi=[],lo=[];
   for(let i=0;i<g.length;i++){let s=0;if(i>=50){for(let j=i-50;j<i;j++)s+=v[j];e.push((v[i]/(s/50)-1)*100);}else e.push(null);
    const st=e.slice(Math.max(50,i-500),i).filter(x=>x!=null).sort((a,b)=>a-b);
    hi.push(st.length>=120?st[Math.floor(st.length*.9)]:null);lo.push(st.length>=120?st[Math.floor(st.length*.1)]:null);}
   return {g,e,hi,lo,v};}).catch(()=>null);
  return DXYm;}
 // v9.799 (Ya, 1/1/2027: "come mai l'indicatore non copre a parita' del prezzo presente?") TUTTA LA STORIA DI UN MERCATO DI
 //   CONFRONTO: file lungo (d1x, dal 2000) davanti a quello recente (d1). Gli indicatori che leggono un altro mercato e le
 //   correlazioni usavano solo d1 e partivano dal 2021. L'indice del dollaro non ha il file lungo: prima della sua prima
 //   seduta si usa quello ricostruito dai cambi (dxyDati), portato allo stesso livello nel giorno in cui si incontrano.
 //   -> [[data, o, h, l, c]] oppure null. DEBUG (F12): (await ebCandele.tutta("DXY.INDX"))[0]
 function tutta(sym){return Promise.all([leggi(BASE_D+encodeURIComponent(sym)+".json"),sym=="DXY.INDX"?dxyDati():leggi(BASE_D.replace("/d1/","/d1x/")+encodeURIComponent(sym)+".json")]).then(([d,x])=>{
   const R=(d&&d.d||[]).filter(r=>r&&r[4]>0);if(!R.length)return null;const g0=R[0][0];let V=[];
   if(x&&x.v){const i=x.g.indexOf(g0);if(i>0){const m=R[0][4]/x.v[i];V=x.g.slice(0,i).map((g,j)=>[g,...Array(4).fill(x.v[j]*m)]);}}
   else if(x&&x.d){const M=new Map(x.d.map(r=>[r[0],r[4]])),z=R.find(r=>M.get(r[0])>0),m=z?z[4]/M.get(z[0]):1;V=x.d.filter(r=>r[0]<g0&&r[4]>0).map(r=>[r[0],r[1]*m,r[2]*m,r[3]*m,r[4]*m]);}
   return V.concat(R);});}
 // v9.172 DXY DI ADESSO (Ya, 03/12/2026: "come mai il DXY non si muove?"): le candele giornaliere dei cambi arrivano
 //   una volta per notte; durante il giorno il valore di oggi si ricalcola dai 5 cambi del giro live (live.json "graf",
 //   ogni ~15 minuti), contro la media delle 50 sedute chiuse PRIMA di oggi. Fascia normale = quella dell'ultimo giorno.
 //   X = dxyDati(); -> {g: data di oggi (UTC), e, hi, lo} oppure null (giro live assente o cambi mancanti).
 function dxyVivo(X){const G=window.ebLive&&ebLive.graf;if(!X||!G)return null;
  const K=Object.keys(DXYP),tot=K.reduce((a,k)=>a+Math.abs(DXYP[k]),0),q=K.map(k=>G[k+".FOREX"]);
  if(q.some(x=>!x||!(x.p>0)))return null;
  const v=Math.exp(K.reduce((a,k,j)=>a+DXYP[k]/tot*Math.log(q[j].p),0)),oggi=new Date(Math.max(...q.map(x=>x.t||0))*1000).toISOString().slice(0,10);
  let i=X.g.length;while(i>0&&X.g[i-1]>=oggi)i--;if(i<50)return null;
  let sm=0;for(let j=i-50;j<i;j++)sm+=X.v[j];const n=Math.min(i,X.g.length-1);
  return {g:oggi,e:(v/(sm/50)-1)*100,hi:X.hi[n],lo:X.lo[n]};}
 // v9.482 valore del dollaro ricostruito di adesso (giro live) -> {g, v} oppure null
 function dxyOra(){const G=window.ebLive&&ebLive.graf;if(!G)return null;const K=Object.keys(DXYP),tot=K.reduce((a,k)=>a+Math.abs(DXYP[k]),0),q=K.map(k=>G[k+".FOREX"]);
  if(q.some(x=>!x||!(x.p>0)))return null;return {g:new Date(Math.max(...q.map(x=>x.t||0))*1000).toISOString().slice(0,10),v:Math.exp(K.reduce((a,k,j)=>a+DXYP[k]/tot*Math.log(q[j].p),0))};}
 const valute=k=>k&&k.length==6&&VAL.includes(k.slice(0,3))&&VAL.includes(k.slice(3))?[k.slice(0,3),k.slice(3)]
   :/^X(AU|AG)/.test(k||"")&&VAL.includes(k.slice(3))?[k.slice(3)]:["USD"];   // v9.102 oro/argento: notizie della valuta di quotazione
 const cache={};                                     // url -> Promise(dati | null)
 // v9.628 (Ya, 25/12/2026: "non mi arrivano piu' i dati EODHD", grafico di Bitcoin passato a TradingView): una lettura
 //   fallita NON resta in memoria. Prima un file non arrivato una volta (per esempio mentre il ramo dei dati veniva
 //   riscritto dal giro Orari) restava "vuoto" fino al ricaricamento della pagina e il grafico ripiegava su TradingView.
 const perche={};                                    // v9.629 url -> motivo dell'ultima lettura mancata ("HTTP 404", "rete: ...")
 const leggi=url=>cache[url]||(cache[url]=fetch(url).then(r=>{if(r.ok)return r.json();perche[url]="HTTP "+r.status;return null;}).catch(e=>{perche[url]="rete: "+String(e&&e.message||e).slice(0,60);return null;}).then(x=>{if(x==null){delete cache[url];console.warn("[EdgeValor] candele: file non letto, si riprova alla prossima apertura",url.split("/pubblico/")[1]||url);}return x;}));
 const mesi=(a,b)=>{const out=[];const d=new Date(Date.UTC(a.getUTCFullYear(),a.getUTCMonth(),1));
  while(d<=b){out.push(d.toISOString().slice(0,7));d.setUTCMonth(d.getUTCMonth()+1);}return out;};
 const ts=s=>s?Date.parse(s):NaN;
 const pcM=v=>v==null?"n/d":(v>0?"+":v<0?"−":"")+fx(Math.abs(v),2)+"%";   // v8.86 mossa in % (modalita' notizie)                     // "2026-11-13T20:30Z" (ISO, UTC)
 // v9.223 (Ya, 05/12/2026: "il sistema di UTC come su TradingView, anche con i secondi") tutti gli orari del grafico sono
 //   nel fuso del dispositivo (prima fissi sull'ora italiana); in basso a destra l'orologio con i secondi e il fuso (UTC+1).
 // v9.230 FUSO ORARIO A SCELTA (Ya, 05/12/2026: "se mi sposto in Marocco, a Dubai o in New Jersey"): toccando l'orologio
 //   in basso a destra si sceglie il fuso, come su TradingView. "Automatico" = fuso del dispositivo. Il fuso cambia SOLO
 //   gli orari scritti (asse, mirino, orologio, "Prezzo delle"): le candele restano quelle del mercato, come su TradingView
 //   (crypto: giornata e 4 ore su UTC; forex: sessione delle 17 di New York). Si ricorda in "ebFuso" e nei profili.
 const FUSI=[["","Automatico"],["Etc/UTC","UTC"],["Europe/London","Londra"],["Europe/Rome","Roma"],["Africa/Casablanca","Casablanca"],
  ["Europe/Istanbul","Istanbul"],["Europe/Moscow","Mosca"],["Asia/Dubai","Dubai"],["Asia/Kolkata","Mumbai"],["Asia/Singapore","Singapore"],
  ["Asia/Hong_Kong","Hong Kong"],["Asia/Tokyo","Tokyo"],["Australia/Sydney","Sydney"],["America/New_York","New York"],
  ["America/Chicago","Chicago"],["America/Los_Angeles","Los Angeles"],["America/Toronto","Toronto"],["America/Sao_Paulo","San Paolo"]];
 const fusoScelto=()=>{let z="";try{z=localStorage.getItem("ebFuso")||"";}catch(_){}return FUSI.some(f=>f[0]==z)?z:"";};
 // scarto dal tempo universale (minuti) di un fuso in un istante, ora legale compresa
 const scarto=(tz,t)=>{if(!tz)return -new Date(t).getTimezoneOffset();try{const p={};new Intl.DateTimeFormat("en-US",{timeZone:tz,hourCycle:"h23",year:"numeric",month:"numeric",day:"numeric",hour:"numeric",minute:"numeric"}).formatToParts(new Date(t)).forEach(x=>p[x.type]=x.value);
  return Math.round((Date.UTC(+p.year,+p.month-1,+p.day,+p.hour%24,+p.minute)-Math.floor(t/6e4)*6e4)/6e4);}catch(_){return 0;}};
 const utcDi=m=>{const a=Math.abs(m);return "UTC"+(m<0?"−":"+")+Math.floor(a/60)+(a%60?":"+String(a%60).padStart(2,"0"):"");};
 let ORA,GIORNO,DGIORNO,ORAMIN;
 function formatiFuso(){const tz=fusoScelto()||undefined;
  ORA=new Intl.DateTimeFormat(EB_LOC,{timeZone:tz,weekday:"short",day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"});
  GIORNO=new Intl.DateTimeFormat(EB_LOC,{timeZone:tz,weekday:"short",day:"numeric"});
  DGIORNO=new Intl.DateTimeFormat("en-CA",{timeZone:tz,year:"numeric",month:"2-digit",day:"2-digit"});
  ORAMIN=new Intl.DateTimeFormat(EB_LOC,{timeZone:tz,hour:"2-digit",minute:"2-digit"});}
 formatiFuso();
 // v9.230 INIZIO DELLA CANDELA A 4 ORE (come TradingView): crypto = multipli di 4 ore da mezzanotte UTC; forex e metalli =
 //   sessione delle 17:00 di New York (22:00 UTC d'inverno, 21:00 d'estate: candele 22-02-06-10-14-18 UTC). Prima anche il
 //   forex partiva da mezzanotte UTC: le candele a 4 ore non coincidevano con quelle di TradingView.
 function ini4h(sym,t){if(!/\.FOREX$/.test(sym||""))return Math.floor(t/144e5)*144e5;
  const A=((17*60-scarto("America/New_York",t))%1440+1440)%1440*6e4;return Math.floor((t-A)/144e5)*144e5+A;}
 const DATA=new Intl.DateTimeFormat(EB_LOC,{timeZone:"UTC",weekday:"short",day:"2-digit",month:"2-digit",year:"numeric"});
 const MESE=new Intl.DateTimeFormat(EB_LOC,{timeZone:"UTC",month:"short",year:"2-digit"});
 const GNUM=new Intl.DateTimeFormat(EB_LOC,{timeZone:"UTC",day:"numeric",month:"short"});
 const MESE1=new Intl.DateTimeFormat(EB_LOC,{timeZone:"UTC",month:"short"});   // v9.505 asse del tempo: solo il mese (gennaio = anno)
 const DNY=new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"});
 // giorno di mercato di un istante (chiusura delle 17 di New York, come le candele giornaliere): sab/dom -> lunedi'
 const giornoDi=t=>{let d=new Date(DNY.format(t+7*36e5)+"T12:00Z");while(d.getUTCDay()%6==0)d=new Date(d.getTime()+864e5);return d.toISOString().slice(0,10);};
 const fmt=v=>{const a=Math.abs(v),d=a>=1000?1:a>=100?2:a>=10?3:a>=1?4:5;return v.toLocaleString(EB_LOC,{minimumFractionDigits:d,maximumFractionDigits:d,useGrouping:"always"});};
 const ICO={carta:'<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18"/><path d="M16 15h2"/><path d="M7 3h10"/>',replay:'<path d="M4 12a8 8 0 1 0 2.5-5.8"/><path d="M4 4v5h5"/><path d="M10.5 9.5l4.5 2.5-4.5 2.5z"/>',profv:'<path d="M4 4v16"/><path d="M4 6h7M4 9h11M4 12h15M4 15h9M4 18h5"/>',avwap:'<circle cx="5" cy="17" r="2"/><path d="M7 16c3-1 4-6 7-7s4 1 6-2"/>',dup:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',meno:'<path d="M6 12h12"/>',piu:'<path d="M6 12h12M12 6v12"/>',reset:'<path d="M4 12a8 8 0 1 0 2.3-5.6"/><path d="M4 4v4h4"/>',
  full:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',fin:'<rect x="3" y="7" width="12" height="12" rx="2"/><path d="M13 3h8v8M21 3l-9 9"/>',esci:'<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>'};
 // v9.116 icone degli strumenti di disegno (tratto 1.6, stesso stile dei pulsanti del grafico)
 Object.assign(ICO,{cur:'<path d="M12 3v6M12 15v6M3 12h6M15 12h6"/>',oriz:'<path d="M3 12h18"/><circle cx="12" cy="12" r="2"/>',
  vert:'<path d="M12 3v18"/><circle cx="12" cy="12" r="2"/>',trend:'<path d="M5 19L19 5"/><circle cx="5" cy="19" r="2"/><circle cx="19" cy="5" r="2"/>',
  zona:'<path d="M3 8h18M3 16h18"/><path d="M3 8h18v8H3z" opacity=".35"/>',rett:'<rect x="5" y="7" width="14" height="10" rx="1"/>',cerchio:'<ellipse cx="12" cy="12" rx="8" ry="7"/>',
  fib:'<path d="M4 5h16M4 9.5h16M4 13h16M4 16.5h16M4 20h16"/>',misura:'<path d="M4 16l12-12 4 4-12 12z"/><path d="M8 12l2 2M11 9l2 2M14 6l2 2"/>',
  magn:'<path d="M6 4v8a6 6 0 0 0 12 0V4"/><path d="M6 8h4M14 8h4"/>',occhio:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  cestino:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',ind:'<path d="M3 17l5-6 4 3 5-7 4 4"/><path d="M3 21h18"/>',
  set:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'});
 // v9.165 posizione long / short (come TradingView): zona dell'obiettivo e zona dello stop con la freccia del verso
 Object.assign(ICO,{lungo:'<path d="M5 4h14v9H5zM5 13h14v7H5z"/><path d="M12 11V6M9.5 8.5 12 6l2.5 2.5"/>',
  corto:'<path d="M5 4h14v7H5zM5 11h14v9H5z"/><path d="M12 13v5M9.5 15.5 12 18l2.5-2.5"/>',
  giu:'<path d="M7 10l5 5 5-5"/>'});
 ICO.bell='<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>';   // v9.210 alert dal mirino
 ICO.salva='<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>';   // v9.230 profili del grafico
 const ico=k=>`<svg viewBox="0 0 24 24" aria-hidden="true">${ICO[k]}</svg>`;
 // v9.382 icone della finestra Indicatori e dell'elenco sul grafico
 Object.assign(ICO,{lucchetto:'<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',lucchettoap:'<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.7-1.5"/>',   // v9.408 Fissa/Sblocca del Range 5G
  x:'<path d="M6 6l12 12M18 6L6 18"/>',lente:'<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',su:'<path d="M6 15l6-6 6 6"/>',indietro:'<path d="M15 5l-7 7 7 7"/>',
  occhiono:'<path d="M3 3l18 18"/><path d="M10.6 5.1A10.7 10.7 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.1M6.5 6.6C3.6 8.5 2 12 2 12s3.5 7 10 7c1.6 0 3-.4 4.3-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  ruota:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3h.1a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8v.1a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'});
 // v9.165 le novita' del grafico partono dal profilo del fondatore (classe html.eb-admin), poi per tutti
 // v9.183 (Ya, 03/12/2026: "procedi") novita' del grafico aperte a tutti: ADM() resta come interruttore unico
 const ADM=()=>true;
 const FOND=()=>document.documentElement.classList.contains("eb-admin");   // account fondatore (solo per i prezzi live)
 // v9.700 chi vede la biblioteca dei 153 indicatori nuovi (13f_biblioteca.js): per ora il fondatore, che li prova prima degli altri; per tutti LAB_TUTTI=true
 const LAB_TUTTI=false,LABV=()=>LAB_TUTTI||FOND();
// v9.174 prezzi in diretta: fondatore + abbonati paganti (04g_prezzi_lista.js chiede al server); mercato aperto o chiuso
const LOKG=()=>FOND()||!!(window.ebLiveOk&&ebLiveOk());
// v9.493 (Ya, 19/12/2026: "ti autorizzo tutto") diario dei backtest e paper trading dal vivo aperti a tutti gli utenti
//   del grafico (prima solo il fondatore). Interruttore unico: SIMT() = false li rimette al solo fondatore.
const SIMT=()=>true||FOND();
 const POS=new Set(["lungo","corto"]);                              // disegni "posizione" (calcolatore sul grafico)
 const TFN={m:"Monthly",w:"Weekly",d:"Daily","4h":"H4",h:"H1"};
 // v9.394 (Ya: testata come TradingView) timeframe in riga sul PC (sigle) e nome lungo nel titolo dentro il grafico
 const TFC={h:"1h","4h":"4h",d:"D",w:EB_LANG=="en"?"W":"S",m:"M"},TFL={h:"1 ora","4h":"4 ore",d:"1 giorno",w:"1 settimana",m:"1 mese"};
 // traduzione senza T(): dentro ebCandele c'e' una T locale (dichiarata piu' avanti) che qui non si puo' usare
 const TTL=k=>{const t=TFL[k];return EB_LANG=="en"&&EB_EN[t]||t;};    // nomi brevi del timeframe (menu a tendina)
 // v9.170 (Ya, 03/12/2026: "il time frame mensile e settimanale su tutti gli strumenti") settimanale e mensile si
 //   costruiscono dalle candele giornaliere: valgono come il giornaliero per date, fasce degli speculatori e notizie
 const GIOR=tf=>tf=="d"||tf=="w"||tf=="m";
 const PERIODO=(tf,g)=>{if(tf=="m")return g.slice(0,7);const x=new Date(g+"T12:00Z");x.setUTCDate(x.getUTCDate()-(x.getUTCDay()+6)%7);return x.toISOString().slice(0,10);};

 /* v9.532 VISTA DELL'IDEA (Ya, 20/12/2026: "nella pagina dell'idea si deve vedere la mia analisi piu' il dopo, con lo
    zoom e lo stesso indicatore"). memIdea(I, sym) = memoria al posto del localStorage di chi guarda, gia' riempita con lo
    stato del grafico dell'autore salvato alla pubblicazione (indicatori, disegni, fasce, impostazioni, fuso) + la linea
    verticale tratteggiata sul momento della pubblicazione. Le scritture restano in questa memoria: il browser e l'account
    di chi guarda non cambiano. */
 function memIdea(I,sym){const st=I.st||{},M=new Map(),put=(k,v)=>{if(v!=null)M.set(k,JSON.stringify(v));};
  put("ebInd2",st.ind);put("ebTec1",{l:Array.isArray(st.tec)?st.tec:[]});put("ebNot2",st.nf);put("ebFasce2",st.fasce);put("ebGraf",st.gs);
  if(typeof st.fuso=="string"&&st.fuso)M.set("ebFuso",st.fuso);
  const dis=st.dis&&Array.isArray(st.dis.d)?st.dis.d.filter(x=>x&&x.k&&Array.isArray(x.p)):[];
  if(I.t>0)dis.push({k:"vert",p:[{t:I.t,y:0}],c:"#00bcd4",w:2,s:true,idea:1});
  M.set("ebDis:"+sym,JSON.stringify(dis));M.set("ebDisOpz",JSON.stringify({magn:true,nasc:false}));
  console.log("[EdgeValor] idea: stato dell'autore caricato",sym,(st.tec||[]).length,"indicatori",dis.length-(I.t>0?1:0),"disegni");
  return {getItem:k=>M.has(k)?M.get(k):null,setItem:(k,v)=>{M.set(k,String(v));},removeItem:k=>{M.delete(k);}};}
 /* box = contenitore; z = riga del registro (strumento, generato, m.ingresso.utc, m.A.fine.utc, nt.ev) */
 // v9.700 INDICATORI TUOI salvati in questo browser: [{k, n nome, f formula, d spiegazione, dove}] (massimo 40, il piu' recente in cima).
 //   Finito lo spazio non si cancella niente in silenzio: salva() e metti() tornano "pieno" e chi chiama lo dice all'utente.
 const tuoiSalvati=()=>{try{const z=JSON.parse(localStorage.getItem("ebIndTuoi")||"[]");return Array.isArray(z)?z.filter(x=>x&&typeof x.f=="string"&&typeof x.k=="string"&&!EB_LAB.compila(x.f).err):[];}catch(_){return [];}};
 const tuoiScrivi=l=>{try{localStorage.setItem("ebIndTuoi",JSON.stringify(l.slice(0,40)));return true;}catch(_){return false;}};
 // lo stesso indicatore: valori uguali, o la stessa formula con un altro nome ("chiamalo..." lo rinomina invece di aggiungerne un secondo)
 const stessi=(id,a,b)=>JSON.stringify(a)==JSON.stringify(b)||(id=="lab"||id=="labp")&&!!a&&!!b&&a.f==b.f;
 window.ebIndTuoi={elenco:tuoiSalvati,max:40,salva:x=>{const p={k:Date.now().toString(36)+Math.random().toString(36).slice(2,5),n:String(x.n||"").slice(0,48),f:String(x.f||"").slice(0,900),d:String(x.d||"").slice(0,300),dove:x.dove=="prezzo"?"prezzo":"sotto"};if(EB_LAB.compila(p.f).err)return null;const L=tuoiSalvati().filter(z=>z.f!=p.f);if(L.length>=40)return "pieno";return tuoiScrivi([p].concat(L))?p.k:null;},togli:k=>tuoiScrivi(tuoiSalvati().filter(x=>x.k!=k)),
  // grafico aperto: subito; altrimenti si scrive tra gli indicatori salvati e compare alla prossima apertura di un grafico
  metti:(id,v)=>{if(typeof EB_IND=="undefined"||!EB_IND.per[id])return false;try{const r=window.ebCandele&&window.ebCandele.metti&&window.ebCandele.metti(id,v);if(r)return r=="pieno"?r:"ora";}catch(e){console.warn("[EdgeValor] indicatore:",e);}
   try{const z=JSON.parse(localStorage.getItem("ebTec1")||"null")||{},l=Array.isArray(z.l)?z.l:[],d=EB_IND.per[id],w=EB_IND.valori(id,v),i=l.findIndex(t=>t&&t.id==id&&(!d.multi||stessi(id,t.v,w)));if(i<0&&l.length>=10)return "pieno";if(i>=0)l[i]=Object.assign({},l[i],{v:w,vis:true});else l.push({u:Date.now().toString(36),id,v:w,vis:true,zone:true});z.l=l;localStorage.setItem("ebTec1",JSON.stringify(z));return "dopo";}catch(_){return false;}}};
 window.ebCandele=function(box,z){try{
  // v8.86 z.opz = modalita' "notizie macro" (44b_notizie.js): {sym, nota, ann:[[ora UTC, driver, r1, r4, r24, x, dopo]], dal}
  // -> niente segnale, niente COT, niente fasce: solo candele e traccia di ogni notizia con la mossa della prima ora
  // v9.55 z.opz.scheda = SCHEDA DELLO STRUMENTO (12_grafico.js, al posto di TradingView): niente segnale, parte dal
  //   giornaliero, indicatori MA 50 / MA 200 / RSI 14 attivabili; O.manca() se le candele non ci sono (si torna a TradingView)
  const O=z.opz||{},NM=!!O.ann,SK=!!O.scheda,s=O.sym?[O.sym,O.nota]:simbolo(z.strumento),t0=ts(z.generato);
  // v9.532 O.idea = {st, t, tf}: grafico dell'idea della Community, in sola lettura (vedi memIdea sopra)
  const IDEA=O.idea&&O.idea.st&&s?O.idea:null;
  const localStorage=IDEA?memIdea(IDEA,s[0]):window.localStorage;
  // v9.535 PLAY DELL'IDEA (Ya, 21/12/2026: "un'unica anteprima con un play: cliccando mi mostra il dopo della mia analisi,
  //   come TradingView"). Con opz.idea.play il grafico dell'autore si apre FERMO alla candela della pubblicazione (quello
  //   che l'autore vedeva); Play fa comparire le candele arrivate dopo, una alla volta (circa 3 secondi), sugli stessi
  //   disegni e indicatori. IDF.n = quante candele si disegnano (null = tutte), ip = candela della pubblicazione.
  //   Le candele non si toccano: e' il disegno che ne vede solo le prime n (vedi disegna). DEBUG: "[EdgeValor] idea: play".
  const IDF={n:null,tf:null,ip:0,i0:0,i1:0,tm:0,fatto:false};
  function ideaVista(n){const v=S.v[IDF.tf];if(v)v.i1=Math.max(v.i0+10,Math.min(IDF.i1,n+Math.max(2,Math.round((n-v.i0)*.06))));}
  function ideaPrima(){clearInterval(IDF.tm);IDF.tm=0;if(IDF.tf==null)return;IDF.n=IDF.ip+1;const v0=S.v[IDF.tf];if(v0){v0.i0=IDF.i0;v0.i1=0;}S.yz=1;S.yo=0;ideaVista(IDF.n);S.ci=null;ridisegna();console.log("[EdgeValor] idea: play, torno alla pubblicazione");}
  function ideaPlay(fine){if(IDF.tf==null||IDF.tm)return;const N=(S.B[IDF.tf]||[]).length,da=IDF.n==null?N:IDF.n;if(da>=N){IDF.n=null;if(fine)fine();return;}
   const passi=Math.min(N-da,70);let k=0;console.log("[EdgeValor] idea: play,",N-da,"candele dopo la pubblicazione");
   // il "dopo" deve vedersi: se la vista dell'autore e' molto piu' lunga delle candele arrivate dopo, ci si avvicina
   //   alla pubblicazione (almeno 60 candele prima, 4 volte quelle dopo); "Analisi" riporta alla vista dell'autore
   {const v=S.v[IDF.tf],pr=Math.max(60,4*(N-1-IDF.ip));if(v&&S.tf==IDF.tf&&IDF.ip-v.i0>pr){v.i0=IDF.ip-pr;v.i1=0;S.yz=1;S.yo=0;ideaVista(da);}}
   IDF.tm=setInterval(()=>{k++;const n=k>=passi?N:Math.round(da+(N-da)*k/passi);IDF.n=n>=N?null:n;if(S.tf==IDF.tf)ideaVista(n);ridisegna();
    if(k>=passi){clearInterval(IDF.tm);IDF.tm=0;if(fine)fine();}},45);}
  function ideaAvvia(tf){if(!IDEA||typeof IDEA.play!="function"||IDF.fatto||tf!=S.tf)return;IDF.fatto=true;const B=S.B[tf];let ip=-1;for(let i=0;i<B.length;i++)if(B[i].t<=IDEA.t)ip=i;
   const dopo=ip<0?0:B.length-1-ip;if(ip>=10&&dopo>=1){IDF.tf=tf;IDF.ip=ip;IDF.i0=S.v[tf].i0;IDF.i1=S.v[tf].i1;IDF.n=ip+1;ideaVista(IDF.n);}
   console.log("[EdgeValor] idea: play pronto, candele dopo la pubblicazione:",dopo);
   try{IDEA.play({dopo:IDF.tf?dopo:0,avvia:ideaPlay,prima:ideaPrima});}catch(e){console.warn("[EdgeValor] idea: play non collegato",e);}}
  if(!s||isNaN(t0)){box.innerHTML=`<p class="small vfc-v">Grafico non disponibile per questo strumento.</p>`;return;}
  const m=z.m||{},ing=ts((m.ingresso||{}).utc),fine=(m.A||{}).fine||{},aperto=!z.chiuso||(m.fine||{}).in_corso;
  const usc=aperto?NaN:ts(fine.utc);
  // notizie e uscite COT (registro); se il registro e' di una versione vecchia, solo le notizie dentro il trade
  const MON=(D.reg||{}).mon,VV=O.valute||valute(z.strumento);
  const ANN=NM?O.ann.map(a=>({t:ts(a[0]),n:a[1],r:a})):MON?MON.ann.filter(a=>VV.includes(a[2])).map(a=>({t:ts(a[0]),n:a[1]+(a[3]?" ~":"")}))
              :((z.nt||{}).ev||[]).map(e=>({t:ts(e.t),n:e.n+(e.x?" ~":"")}));
  const COT=NM||O.d1?[]:MON?MON.cot.map(ts):SK?[]:[t0];   // v9.300 azioni (O.d1): niente report COT
  // v9.55 O.inv: grafico quotato al contrario (valuta del COT mostrata come USDJPY): le fasce seguono il grafico
  // v9.682 (Ya, 29/12/2026, grafico XAGUSD: "clicco i filtri del COT e non li vedo sul grafico") CHIAVE DELLE FASCE.
  //   Le fasce "Comprano / Vendono" (D.cmp.ep, cot_radar/comportamento.py) sono salvate con la chiave del mercato COT
  //   (GOLD, SILVER...) o della coppia (EURUSD, USDJPY...). Il grafico pero' puo' avere un'altra chiave e allora non
  //   trovava niente, con i due interruttori accesi a vuoto:
  //     - oro e argento spot (XAUUSD, XAUEUR, XAGUSD)   -> fasce del future COT (GOLD, SILVER), stesso verso;
  //     - valuta singola (JPY mostrata come USDJPY)     -> fasce della coppia disegnata, gia' nel verso del grafico.
  //   epChiave() = {k: chiave trovata, inv: verso da girare} oppure null: senza fasce gli interruttori non compaiono
  //   (vedi FB). DEBUG (F12): ebCandele.fasce() = chiave usata e numero di fasce del grafico aperto.
  const EP_ALIAS={XAUUSD:"GOLD",XAUEUR:"GOLD",XAGUSD:"SILVER"};
  const epChiave=()=>{const E=(D.cmp||{}).ep||{},k=z.strumento;if(E[k]&&E[k].length)return {k,inv:!!O.inv};
   const al=EP_ALIAS[k];if(al&&E[al]&&E[al].length)return {k:al,inv:false};
   const c=/^([A-Z]{6})\.FOREX$/.exec(s[0]||"");if(c&&E[c[1]]&&E[c[1]].length)return {k:c[1],inv:false};return null;};
  const EPK=NM?null:epChiave();
  const EP=!EPK?[]:D.cmp.ep[EPK.k].map(e=>({a:e[0],b:e[1],v:e[2]*(EPK.inv?-1:1),forte:!!e[3]}));
  console.log("[EdgeValor] grafico: fasce COT di",z.strumento,"->",EPK?EPK.k+(EPK.inv?" (verso girato)":"")+", "+EP.length+" fasce":"nessuna (interruttori nascosti)");
  window.ebCandele&&(window.ebCandele.fasce=()=>({mercato:z.strumento,chiave:EPK&&EPK.k,girato:!!(EPK&&EPK.inv),fasce:EP.length,ultima:EP[EP.length-1]||null}));
  const S={tf:IDEA&&/^(h|4h|d|w|m)$/.test(IDEA.tf||"")?IDEA.tf:SK||SOLO_D.has(s[0])?"d":"h",B:{},v:{},yz:1,yo:0,full:false,I:{},ind:{m50:false,m200:false,liv:false,rng:false,dxy:false,prof:false,rsi:false,cotx:false,coti:false,cot:false,cor:false,svolta:false}};   /* v9.210 (Ya, 05/12/2026: "i grafici partano puliti, sara' l'utente a scegliere") tutto spento all'apertura; le scelte restano nel browser (chiavi nuove "...2": si riparte puliti una volta) */   /* v9.176 "Svolta confermata" tolta (Ya, 03/12/2026) */   // stato: timeframe, candele, vista, scala, indicatori
  // v9.55 indicatori scelti: restano in questo browser (comodita' di chi guarda, mai dati importanti)
  if(SK)try{const v=JSON.parse(localStorage.getItem("ebInd2")||"null");if(v&&typeof v=="object")for(const k in S.ind)if(typeof v[k]=="boolean")S.ind[k]=v[k];}catch(_){}
  S.ind.svolta=false;
  // v9.382 INDICATORI TECNICI (Ya, 13/12/2026: "finestra come TradingView, valori personalizzabili, elenco sul grafico")
  //   S.tec = [{u, id, v:{valori}, col, vis, zone}] in ordine di aggiunta; restano nel browser ("ebTec1") e nei profili.
  //   MA 50, MA 200 e RSI di prima diventano voci di questo elenco (stessi colori): una sola strada, niente doppioni.
  //   DEBUG (F12): JSON.parse(localStorage.ebTec1) · localStorage.removeItem("ebTec1") riparte pulito
  const TEC_COL=["#b48cff","#5b9bff","#f3c75f","#f472b6","#38bdf8","#fb923c"],TEC_MAX=10,TEC_OK=SK&&typeof EB_IND!="undefined";
  // v9.478 indicatori on-chain di EdgeValor: solo sul grafico di Bitcoin e solo se la pagina ha l'MVRV giornaliero
  //   OC_TUTTI=true dal 19/12/2026 (OK di Ya): li vedono tutti gli abbonati; false = solo il fondatore (classe eb-admin)
  const RKCOL=[["sortino","#2f80ed"],["sharpe","#f2557a"],["calmar","#e0932b"]];   // v9.503 aree Sortino, Sharpe, Calmar
  const OC_TUTTI=true,BTC_OC=()=>s[0]=="BTC-USD.CC"&&(OC_TUTTI||document.documentElement.classList.contains("eb-admin"))&&typeof D!="undefined"&&!!(D.onchain&&D.onchain.md&&D.onchain.md.v);
  S.tec=[];S.tecC=null;S.ord=[];S.nasc=new Set();try{const z=JSON.parse(localStorage.getItem("ebIndNasc")||"[]");if(Array.isArray(z))z.forEach(k=>S.nasc.add(k));}catch(_){}S.fin={cat:"Tutti",q:"",imp:null,poi:null,msg:""};let tecAgg=()=>{};
  const TEC_SG={salti:"GAP",stochrsi:"SRSI",darvas:"DB",mm:"MA",canale:"CH",macd:"MACD",adx:"ADX",supertrend:"ST",sar:"SAR",ichimoku:"ICH",rsi:"RSI",mvrvmom:"MVRV",mvrvgg:"MVRV",rpbande:"RP",puell:"PUELL",btcusd:"USD",strcosto:"MSTR",stracq:"MSTR",rischio:"SSC",stocastico:"STO",cci:"CCI",williams:"%R",roc:"ROC",momentum:"MOM",dpo:"DPO",sinewave:"SW",bollinger:"BB",keltner:"KC",atr:"ATR",volume:"VOL",obv:"OBV",mfi:"MFI",vwap:"VW",vwaps:"VW"};
  const TEC_BR={salti:"Salti",stochrsi:"Stoch RSI",darvas:"Darvas",dpo:"DPO",sinewave:"Sinewave",canale:"Canale",bollinger:"Bollinger",keltner:"Keltner",roc:"ROC",mfi:"MFI",sar:"SAR",vwap:"VWAP",vwaps:"VWAP seduta",mvrvmom:"MVRV Momentum",mvrvgg:"MVRV giorni",rpbande:"Prezzo realizzato",puell:"Puell",btcusd:"Dollaro 60 sedute",strcosto:"Prezzo medio di Strategy",stracq:"Acquisti di Strategy",rischio:"Sharpe · Sortino · Calmar"};
  const TEC_D={salti:"Aperture lontane dalla chiusura del giorno prima e quante volte su 10 si richiudono",stochrsi:"Posizione dell'RSI tra minimo e massimo recenti; segnali solo nella fascia di rumore",darvas:"Box dove il prezzo si ferma dopo un nuovo massimo: acquisto sulla rottura, stop sul fondo",strcosto:"Prezzo medio a cui Strategy ha comprato i suoi Bitcoin",stracq:"Bitcoin comprati da Strategy in ogni candela",rischio:"Rendimento di Bitcoin per il rischio corso nell'ultimo anno, rispetto al Treasury a 10 anni",btcusd:"Variazione del dollaro: in verde il calo deciso, la fase buona per Bitcoin",rpbande:"Prezzo medio pagato dalla rete, con le fasce di valutazione",puell:"Ricavi dei minatori rispetto alla loro media a un anno",mvrvmom:"MVRV contro la sua media: sopra la media verde, sotto rosso",mvrvgg:"Da quanti giorni di fila l'MVRV è sopra ogni soglia",mm:"Semplice, esponenziale o ponderata, periodo a scelta",canale:"Massimo e minimo delle ultime candele",macd:"Differenza tra due medie, con la linea di segnale",adx:"Forza della tendenza, da 0 a 100",supertrend:"Linea che segue la tendenza: verde sotto il prezzo, rossa sopra",sar:"Punti che seguono il prezzo e cambiano lato con la tendenza",ichimoku:"Due medie e la nuvola, spostata in avanti",
   rsi:"Forza delle ultime candele, da 0 a 100",stocastico:"Chiusura rispetto a massimi e minimi recenti, da 0 a 100",cci:"Distanza del prezzo dalla sua media",williams:"Chiusura rispetto al massimo recente, da -100 a 0",roc:"Variazione % rispetto a qualche candela fa",momentum:"Differenza di prezzo rispetto a qualche candela fa",dpo:"Prezzo senza la tendenza: sopra zero = sopra la sua media, i picchi segnano i cicli",sinewave:"Ciclo dominante: la linea gialla incrocia in su = minimo di ciclo, in giù = massimo; fascia grigia = tendenza, cicli non validi",
   bollinger:"Media con due bande: più larghe quando il prezzo si muove di più",keltner:"Media con due bande a distanza di ATR",atr:"Ampiezza media delle candele",volume:"Quantità scambiata a ogni candela",obv:"Volumi sommati nelle candele in rialzo, tolti in quelle in ribasso",mfi:"Come l'RSI, pesato per i volumi",vwap:"Prezzo medio pesato per i volumi da una candela a scelta",vwaps:"Prezzo medio pesato per i volumi, riparte a ogni seduta"};
  // v9.700 BIBLIOTECA e INDICATORI TUOI (13e_laboratorio.js, 13f_biblioteca.js): sigla, spiegazione e formato stanno nella voce del catalogo
  const TLB=id=>EB_IND.per[id]&&EB_IND.per[id].lab,tecSg=d=>TEC_SG[d.id]||(d.lab&&d.lab.sg)||(d.tuo?"TUO":""),tecDs=(d,t)=>t&&d.tuo?(t.v.d||t.v.f):TEC_D[d.id]||(d.descr?d.descr[EN?1:0]:"");
  // dati in piu' che una formula puo' chiedere: posizioni dei fondi (COT) e chiusure di un altro mercato, allineati alle candele F
  const LABSIM=EB_LAB.simboli;
  function tecExtra(t,F,k){const d=EB_IND.per[t.id];if(!d.lab)return null;const sv=EB_LAB.servono(d.tuo?t.v.f:EB_LAB.riempi(d.formula,EB_IND.valori(t.id,t.v))),o={};if(!sv.size)return null;
   if(sv.has("fondi")&&O.cot&&O.cot.length){const c=indicatori(S.tf).cot;if(c&&c.some(v=>v!=null))o.fondi=new Array(k).fill(null).concat(c);}
   if(sv.has("stagione")){const kk=S.tf+F.length+F[F.length-1].t;if(!S.STG||S.STG.k!=kk)S.STG={k:kk,v:EB_LAB.stagione({t:F.map(b=>b.t),c:F.map(b=>b.c)})};if(S.STG.v.some(v=>v!=null))o.stagione=S.STG.v;}
   for(const n of EB_LAB.altri)if(sv.has(n)){const D1=S.ALT&&S.ALT[n];if(!D1){tecAltro(n);continue;}const gg=GIOR(S.tf),pass=S.tf=="w"?6:S.tf=="m"?30:0;let j=-1;(o.altri=o.altri||{})[n]=F.map((b,i)=>{const g=b.g||giornoDi(b.t),fino=gg?(pass?new Date(Date.parse(g)+pass*864e5).toISOString().slice(0,10):g):null;
     while(j+1<D1.g.length&&(fino!=null?D1.g[j+1]<=fino:D1.g[j+1]<g))j++;return j>=0?D1.c[j]:null;});}   // sui grafici orari vale la chiusura del giorno PRIMA: mai un dato non ancora uscito
   return o;}
  function tecAltro(n){S.ALT=S.ALT||{};if(S.ALT["_"+n])return;S.ALT["_"+n]=1;tutta(LABSIM[n]).then(d=>{if(!d)throw new Error("file non arrivato");S.ALT[n]={g:d.map(x=>x[0]),c:d.map(x=>+x[4])};S.TC={};console.log("[EdgeValor] laboratorio: chiusure di",n,d.length);ridisegna();}).catch(e=>console.warn("[EdgeValor] laboratorio:",n,e.message));}
  // v9.533 Box di Darvas sulle cripto: valori misurati su Bitcoin dal 2014 (box fino al 15%, 5 sedute, perdita massima 15%):
  //   positivi in tutti e due i periodi; con i valori delle azioni (10%, 15 sedute) su Bitcoin non nasce nessuna operazione
  const DV_CC={conf:3,alt:15,dur:5,mass:"sì",perd:15,picco:30};
  const tecNuovo=(id,v,col)=>({u:Date.now().toString(36)+Math.random().toString(36).slice(2,6),id,v:EB_IND.valori(id,v),col:col||(id=="mvrvgg"||id=="rpbande"?"#4fd6a3":id=="rischio"?"#f2557a":null)||TEC_COL.find(c=>!S.tec.some(t=>t.col==c))||TEC_COL[S.tec.length%TEC_COL.length],vis:true,zone:true});
  // v9.581 indicatori che valgono sul mercato aperto: quelli on-chain di Bitcoin restano salvati ma sugli altri grafici
  //   non compaiono in elenco ne' nel numero (Ya, 23/12/2026: "Prezzo realizzato" si vedeva sul grafico di Apple)
  // v9.608 indicatori delle azioni (azioni:true): solo sulle azioni e solo sulle candele giornaliere, come lo studio
  const AZI_D=()=>String(O.pop||"").startsWith("az:")&&S.tf=="d";
  const tecQui=()=>S.tec.filter(t=>(!EB_IND.per[t.id].btc||BTC_OC())&&(!EB_IND.per[t.id].azioni||AZI_D())&&!(TLB(t.id)&&TLB(t.id).nd&&!GIOR(S.tf)));   // v9.700 nd = indicatori che valgono solo da giornaliero in su
  const tecSalva=()=>{try{localStorage.setItem("ebTec1",JSON.stringify({l:S.tec,c:S.tecC}));}catch(_){}};
  if(TEC_OK){try{const v=JSON.parse(localStorage.getItem("ebTec1")||"null");
     if(v&&Array.isArray(v.l))S.tec=v.l.filter(t=>t&&EB_IND.per[t.id]).slice(0,TEC_MAX*2).map((t,j)=>({u:String(t.u||"t"+j),id:t.id,v:EB_IND.valori(t.id,t.v),col:/^#[0-9a-f]{6}$/i.test(t.col)?t.col:TEC_COL[j%TEC_COL.length],vis:t.vis!==false,zone:t.zone!==false}));
     if(v&&typeof v.c=="boolean")S.tecC=v.c;}catch(e){console.warn("[EdgeValor] indicatori salvati non leggibili:",e);}
   const era=[["m200","mm",{n:200,tipo:"semplice"},"#f3c75f"],["m50","mm",{n:50,tipo:"semplice"},"#5b9bff"],["rsi","rsi",{},"#b48cff"]].filter(([k])=>S.ind[k]);
   if(era.length){for(const [k,id,v,col] of era){S.ind[k]=false;if(S.tec.length<TEC_MAX&&!S.tec.some(t=>t.id==id&&(id!="mm"||t.v.n==v.n)))S.tec.push(tecNuovo(id,v,col));}
    try{localStorage.setItem("ebInd2",JSON.stringify(S.ind));}catch(_){}tecSalva();console.info("[EdgeValor] indicatori di prima passati al nuovo elenco:",era.map(e=>e[0]).join(", "));}}
  S.ind.m50=S.ind.m200=S.ind.rsi=false;
  if(O.d1)["cot","cotx","coti","cor","dxy"].forEach(k=>S.ind[k]=false);   // v9.300 azioni: indicatori del COT e del dollaro spenti anche se salvati                                             // v9.176 tolta: anche se era salvata accesa
  // v9.125 IMPOSTAZIONI DEL GRAFICO (Ya, 01/12/2026: "un ingranaggio come TradingView per colori delle candele, ombre,
  //   griglia..."). Stesse voci di TradingView (Impostazioni > Simbolo / Canvas): tipo di grafico, colori di rialzo e
  //   ribasso, corpo, bordi e ombre, colore in base alla chiusura precedente, sfondo, griglia orizzontale e verticale
  //   con colore e stile, mirino, linea dell'ultimo prezzo, filigrana col nome. Restano in questo browser ("ebGraf").
  const GS0={tipo:"candele",su:"",giu:"",corpo:true,bordi:false,ombre:true,prec:false,sfondo:"pred",grad:false,gh:true,gv:true,gcol:"",gst:"",xcol:"",xst:"tratteggio",prezzo:true,fil:false,ohlc:true};   /* v9.409 ohlc = prezzi della candela nella testata (sul telefono mai) */
  const GTEMI={"EdgeValor":{su:"",giu:""},"TradingView":{su:"#089981",giu:"#f23645"},"Classico":{su:"#26a69a",giu:"#ef5350"},"Daltonici":{su:"#2962ff",giu:"#ff6d00"},"Monocromo":{su:"#d1d4dc",giu:"#5d606b"}};
  const GCOL=["","#089981","#26a69a","#22c55e","#2962ff","#00bcd4","#f23645","#ef5350","#ff6d00","#ffb300","#9c27b0","#d1d4dc","#5d606b"];
  const GSF={pred:"",nero:"#000000",notte:"#0b1430",grafite:"#1b1f27",blu:"#0f1b2d"};
  let GS=Object.assign({},GS0);try{const v=JSON.parse(localStorage.getItem("ebGraf")||"null");if(v&&typeof v=="object")for(const k in GS0)if(typeof v[k]==typeof GS0[k])GS[k]=v[k];}catch(_){}
  let GS_OK=0;                                      // v9.359 fino a quando mostrare "Impostazioni ripristinate"
  const salvaGS=()=>{try{localStorage.setItem("ebGraf",JSON.stringify(GS));}catch(_){}pfAuto();};
  // v9.116 STRUMENTI DI DISEGNO (Ya, 30/11/2026: "come TradingView, linee orizzontali, verticali... per inquadrare una
  //   fascia di prezzo, tutto allineato con l'asse e senza sfarfallii"). [chiave, nome, punti da toccare]
  const DTOOL=[["cur","Cursore",0],["oriz","Linea orizzontale",1],["vert","Linea verticale",1],["trend","Linea di tendenza",2],
   ["zona","Fascia di prezzo",2],["rett","Rettangolo",2],["cerchio","Cerchio / ellisse: trascina da un angolo all'altro",2],["fib","Ritracciamento di Fibonacci",2],["misura","Misura: variazione tra due punti",2],
   // v9.396 (Ya: "identico a TradingView") profilo dei volumi da A a B e VWAP ancorato trascinabile
   ["profv","Profilo dei volumi: trascina dal punto A al punto B",2],["avwap","VWAP ancorato: tocca la candela di partenza",1],
   // v9.165 (Ya, 02/12/2026: "il calcolatore in long e in short, comodo e visibile sul grafico come su TradingView")
   ["lungo","Posizione long: ingresso, stop, obiettivo e quanto aprire",1],["corto","Posizione short: ingresso, stop, obiettivo e quanto aprire",1]];
  const DTV=DTOOL.filter(([k])=>!POS.has(k)||ADM());                 // strumenti mostrati (posizioni: per ora solo il fondatore)
  // v9.365 (Ya, 12/12/2026: cambiando mercato a schermo intero il grafico vecchio restava sopra quello nuovo) a schermo
  //   intero il grafico vive nel body (portale): se il suo riquadro viene ridisegnato o tolto, quel grafico resta orfano.
  //   Prima di disegnare un grafico si chiudono i grafici a schermo intero che appartengono a QUESTO riquadro o a un
  //   riquadro che non esiste piu'. I grafici di altri riquadri ancora vivi non si toccano.
  document.querySelectorAll("body>.vfc-full").forEach(w=>{const casa=w._casa&&w._casa.p;
   if(!casa||!casa.isConnected||casa===box||box.contains(casa)||casa.contains(box)){console.log("[EdgeValor] grafico: chiuso uno schermo intero rimasto aperto");
    try{w._chiudiPieno?w._chiudiPieno():w.remove();}catch(_){w.remove();}if(w.isConnected)w.remove();
    if(!document.querySelector("body>.vfc-full"))document.documentElement.classList.remove("vfcaperto");}});
  box.innerHTML=`<div class="vfc-w${SK?" vfc-sk":""}"><div class="vfc-t">${SK?"":"<b>Grafico</b>"}${s[1]?`<span class="vfc-n">${esc(s[1])}</span>`:""}
    <div class="vfc-seg" role="group"><button type="button" data-tf="d"${SK?' class="on"':""}><span class="tfl">Giornaliero</span><span class="tfs">1G</span></button><button type="button" data-tf="4h"><span class="tfl">4 ore</span><span class="tfs">4H</span></button><button type="button" data-tf="h"${SK?"":' class="on"'}><span class="tfl">1 ora</span><span class="tfs">1H</span></button></div>
    <div class="vfc-tfw"><button type="button" class="vfc-tfb" aria-haspopup="true" aria-expanded="false" title="Timeframe"><span>${TFN[S.tf]}</span>${ico("giu")}</button>
     <div class="vfc-tfm" hidden role="menu" aria-label="Timeframe">${["m","w","d","4h","h"].map(k=>`<button type="button" role="menuitemradio" data-tf="${k}"${S.tf==k?' class="on"':""}>${TFN[k]}</button>`).join("")}</div></div>
    ${SK?`<div class="vfc-tfr" role="group" aria-label="Timeframe">${["h","4h","d","w","m"].map(k=>`<button type="button" data-tf="${k}" title="${TTL(k)}"${S.tf==k?' class="on"':""}>${TFC[k]}</button>`).join("")}</div>`:""}
    ${SK?`<div class="vfc-indw"><button type="button" class="vfc-indb" aria-haspopup="true" aria-expanded="false" title="Indicatori e notizie sul grafico">${ico("ind")}<span>Indicatori</span><em class="vfc-indn"></em></button>
     <div class="vfc-pop vfc-fin" hidden role="dialog" aria-modal="true" aria-label="Indicatori"><div class="vfc-fb"><div class="vfc-fe">
      <div class="vfc-ft"><b>Indicatori</b><button type="button" class="vfc-fx" aria-label="Chiudi" title="Chiudi">${ico("x")}</button></div>
      <label class="vfc-fc">${ico("lente")}<input type="search" placeholder="Cerca un indicatore" aria-label="Cerca un indicatore" autocomplete="off" enterkeyhint="search"></label>
      <div class="vfc-fcat" role="group" aria-label="Categorie"></div><p class="vfc-fm" hidden></p>
      <div class="vfc-fls"><div class="vfc-fg" data-g="EdgeValor"><div class="vfc-pt">EdgeValor</div><div class="vfc-ind" role="group" aria-label="Indicatori">${[["liv","Livelli 55 giorni","Massimo e minimo degli ultimi 55 giorni"],["rng","Algoritmo Range 5G","Zona probabile dei prossimi 5 giorni (9 su 10)"],
     ["prof","Profilo","Livelli dove il prezzo è rimasto di più"],["cot","COT","Posizione netta degli speculatori"],
     ["cotx","COT Index","Speculatori nel range dei 3 anni (0-100)"],["coti","COT: speculatori e commerciali","Le due categorie e i loro incroci"],
     ["cor","Correlazione","Legame con dollaro e S&P 500"],["dxy","Dollaro (DXY)","Distanza dalla media a 50 giorni"]].filter(([k])=>!O.d1||!["cot","cotx","coti","cor","dxy"].includes(k)).map(([k,t,ti])=>`<button type="button" data-i="${k}" data-n="${t}"><i class="vfc-tb"><i class="vfc-dot"></i></i><span><b>${t}</b><small>${ti}</small></span><i class="vfc-pm"></i></button>`).join("")}</div></div>
       <div class="vfc-tcat"></div>
       <div class="vfc-fg" data-g="Notizie"><div class="vfc-pt vfc-ptn" hidden>Notizie sul grafico</div><div class="vfc-popn"></div></div>
       <p class="vfc-fv" hidden>Nessun indicatore trovato</p></div></div><div class="vfc-fi" hidden></div></div></div></div>
     <div class="vfc-pfw"><button type="button" class="vfc-pfb" title="Salva ora il profilo" aria-label="Salva ora il profilo">${ico("salva")}</button><button type="button" class="vfc-pfn" aria-haspopup="true" aria-expanded="false" title="I tuoi profili del grafico"><span></span><i class="vfc-car" aria-hidden="true"></i></button>
      <div class="vfc-pop vfc-pfp" hidden role="dialog" aria-label="Profili del grafico"></div></div>
     <div class="vfc-setw"><button type="button" class="vfc-setb" aria-haspopup="true" aria-expanded="false" title="Impostazioni del grafico" aria-label="Impostazioni del grafico">${ico("set")}</button>
     <div class="vfc-pop vfc-setp" hidden role="dialog" aria-label="Impostazioni del grafico"></div></div>
     ${"" /* v9.223 (Ya, 05/12/2026) tolta la (i) degli indicatori: medie mobili, RSI e ATR sono nozioni di base */}`:""}
    <div class="vfc-btn">${SK?`<button type="button" data-rp class="vfc-rpb" title="Replay e simulatore" aria-label="Replay e simulatore">${ico("replay")}</button>`:""}${SK&&SIMT()?`<button type="button" data-carta class="vfc-rpb" title="${EB_LANG=="en"?"Live paper trading":"Paper trading dal vivo"}" aria-label="${EB_LANG=="en"?"Live paper trading":"Paper trading dal vivo"}">${ico("carta")}</button>`:""}<button type="button" data-z="-1" title="Riduci" aria-label="Riduci">${ico("meno")}</button><button type="button" data-z="1" title="Ingrandisci" aria-label="Ingrandisci">${ico("piu")}</button><button type="button" data-r title="Ripristina la vista" aria-label="Ripristina la vista">${ico("reset")}</button>${O.pop&&!window.EB_FIN&&typeof EB_PREMIUM!="undefined"&&EB_PREMIUM?`<button type="button" data-pop title="${EB_LANG=="en"?"Open in a window":"Apri in una finestra"}" aria-label="${EB_LANG=="en"?"Open in a window":"Apri in una finestra"}">${ico("fin")}</button>`:""}${SK?`<button type="button" data-pub class="vfc-pubb" title="${EB_LANG=="en"?"Publish to the Community":"Pubblica nella Community"}" aria-label="${EB_LANG=="en"?"Publish to the Community":"Pubblica nella Community"}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M5 20h14"/></svg></button>`:""}<button type="button" data-f title="Schermo intero" aria-label="Schermo intero"${window.EB_FIN?" hidden":""}>${ico("full")}</button></div></div>
   <div class="vfc-leg"></div>${SK?`<div class="vfc-gw"><div class="vfc-dt" role="toolbar" aria-label="Strumenti di disegno"><span class="vfc-dtgrip" title="Trascina per spostare, tocca per chiudere o aprire" aria-label="Sposta la barra"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="6" r="1.4"/><circle cx="15" cy="6" r="1.4"/><circle cx="9" cy="12" r="1.4"/><circle cx="15" cy="12" r="1.4"/><circle cx="9" cy="18" r="1.4"/><circle cx="15" cy="18" r="1.4"/></svg></span>${DTV.map(([k,t])=>`<button type="button" data-dt="${k}" title="${t}" aria-label="${t}">${ico(k)}</button>`).join("")}<i class="vfc-dtsep"></i>${[["magn","Magnete: aggancia i punti ad apertura, massimo, minimo e chiusura"],["occhio","Mostra o nascondi i disegni"],["cestino","Cancella il disegno scelto (senza scelta: tutti)"]].map(([k,t])=>`<button type="button" data-dx="${k}" title="${t}" aria-label="${t}">${ico(k)}</button>`).join("")}</div>`:""}<div class="vfc-g"><i class="sk vfc-v" style="width:100%;height:100%;min-height:240px;border-radius:12px" aria-label="Caricamento"></i></div>
   ${SK?"</div>":""}<div class="vfc-tip"><span>${matchMedia("(pointer:coarse)").matches?"Trascina per spostarti, due dita per lo zoom, dito fermo per il mirino":"Trascina per spostarti, rotella o due dita per lo zoom"}</span></div></div>`;
  const W0=box.querySelector(".vfc-w"),g=box.querySelector(".vfc-g"),tip=box.querySelector(".vfc-tip"),leg=box.querySelector(".vfc-leg");
  if(IDEA){W0.classList.add("vfc-idea");console.log("[EdgeValor] idea: grafico in sola lettura",s[0],S.tf);}
  // v9.164 riga della legenda + stato del prezzo a destra (sotto i pulsanti zoom / schermo intero)
  const LB=document.createElement("span");LB.className="vfc-lb";LB.hidden=true;
  // v9.301 O.aperto = stato della borsa passato da chi apre il grafico (azioni: orari della borsa del titolo)
  const APERTO=()=>O.aperto?!!O.aperto():!window.ebMercatoAperto||ebMercatoAperto(s[0]);
  // v9.177 FASCE A SCELTA (Ya, 03/12/2026: "rendili cliccabili, se voglio concentrarmi solo sul sell o sul buy"):
  //   "Speculatori comprano" / "vendono" nella legenda sono interruttori delle fasce verdi / rosse (ricordati nel
  //   browser). Per ora solo il fondatore; per gli altri la legenda resta com'era.
  const FBS={su:false,giu:false,cot:true};try{const v=JSON.parse(localStorage.getItem("ebFasce2")||"null");if(v)for(const k in FBS)if(typeof v[k]=="boolean")FBS[k]=v[k];}catch(_){}
  const fbOn=k=>!ADM()||FBS[k];
  // v9.246 (Ya, 05/12/2026: "Report COT rendilo selezionabile come Comprano e Vendono") anche le linee del report COT
  //   si accendono e si spengono dalla legenda (FBS.cot, di base accese); FBC() = voce "Report COT" della legenda.
  const FBC=()=>ADM()?`<button type="button" class="vfc-fb${FBS.cot?"":" off"}" data-fb="cot" aria-pressed="${FBS.cot}" title="${FBS.cot?"Nascondi":"Mostra"} le linee del report COT"><i class="lg-lcot"></i>Report COT</button>`
   :'<span><i class="lg-lcot"></i>Report COT</span>';
  // v9.682 senza fasce per questo mercato (indice del dollaro, VIX, Fed Funds...) i due interruttori non si mostrano
  const FB=()=>!EP.length?"":[["su","Comprano"],["giu","Vendono"]].map(([k,t])=>ADM()
   ?`<button type="button" class="vfc-fb${FBS[k]?"":" off"}" data-fb="${k}" aria-pressed="${FBS[k]}" title="${FBS[k]?"Nascondi":"Mostra"} le fasce"><i class="lg-${k}"></i>${t}</button>`
   :`<span><i class="lg-${k}"></i>${t}</span>`).join("");
  // v9.402 pulsanti Fissa / Sblocca del Range 5G
  leg.addEventListener("click",ev=>{const t=ev.target.closest("[data-rgtg]");
   if(t){ev.stopPropagation();const on=t.getAttribute("aria-pressed")!="true";try{localStorage.setItem("ebRngVis",on?"1":"0");}catch(_){}
    console.log("[EdgeValor] Range 5G:",on?"mostrato":"nascosto");leg.innerHTML=legSK(S.tf);if(S.B[S.tf])ridisegna();return;}
   const b=ev.target.closest("[data-rgfix]");if(!b)return;ev.stopPropagation();
   if(b.dataset.rgfix=="1"){const R=rangeOra();if(R)rngFixSalva({c:R.c,t:R.t,sc:R.sc,f:R.f});}else rngFixSalva(null);
   leg.innerHTML=legSK(S.tf);if(S.B[S.tf])ridisegna();});
  leg.addEventListener("click",ev=>{const b=ev.target.closest("[data-fb]");if(!b)return;const k=b.dataset.fb;FBS[k]=!FBS[k];
   try{localStorage.setItem("ebFasce2",JSON.stringify(FBS));}catch(_){}pfAuto();b.classList.toggle("off",!FBS[k]);b.setAttribute("aria-pressed",FBS[k]);
   b.title=(FBS[k]?"Nascondi":"Mostra")+(k=="cot"?" le linee del report COT":" le fasce");if(S.B[S.tf])ridisegna();});   // v9.174 crypto sempre aperte; forex chiuso nel fine settimana
  if(leg&&leg.parentNode){const rg=document.createElement("div");rg.className="vfc-legr";leg.parentNode.insertBefore(rg,leg);rg.append(leg,LB);
   // v9.227 (Ya, 05/12/2026: "sono dentro il grafico ma non so dove mi trovo") NOME DELLO STRUMENTO in alto a sinistra,
   //   come su TradingView. Solo a schermo intero: fuori c'e' gia' il titolo della scheda (niente doppioni, vedi stile.css)
   // v9.301 azioni: O.nome (nome dell'azienda e ticker), senza la freccia del cambio mercato (vfc-nfix)
   if(SK){let nome="";try{nome=O.nome||(window.TV&&TV.spec&&typeof tvInfo=="function"?tvInfo(TV.spec).nome:"")||z.strumento||"";}catch(_){}
    // v9.394 TESTATA (Ya, 13/12/2026: "come TradingView: titolo con i valori e mercato chiuso o aperto, senza rumore"):
    //   riga .vfc-tt sopra la legenda = nome (solo a schermo intero, come prima) · timeframe · stato (pillola LB di sempre)
    //   · A / Max / Min / C e variazione della candela sotto il mirino (senza mirino: l'ultima). La legenda resta sotto.
    const tt=document.createElement("div");tt.className="vfc-tt";rg.parentNode.insertBefore(tt,rg);
    if(nome){const nm=document.createElement("b");nm.className="vfc-nome";   /* v9.363 anche sulle azioni il nome apre il selettore dei mercati (prima: vfc-nfix, nome fisso) */nm.textContent=nome;tt.append(nm);}
    // v9.502 (Ya, 20/12/2026: "non fare duplicati: Daily e poi di nuovo 1 giorno") tolto il timeframe accanto al nome:
    //   lo dice gia' il selettore in alto. L'aggiornamento al cambio di timeframe (riga "vfc-ttf") resta innocuo: non trova nulla.
    const oh=document.createElement("span");oh.className="vfc-ohlc";tt.append(LB,oh);}}
  // valori della candela i nella testata (i null = ultima candela). Colori: candela in salita verde, in discesa rossa;
  //   variazione sulla chiusura della candela prima, come TradingView. Log solo se manca la serie.
  // variazione con gli stessi decimali del prezzo (fmt da solo darebbe 5 decimali a una differenza piccola)
  const dif=(v,ref)=>{const a=Math.abs(ref),d=a>=1000?1:a>=100?2:a>=10?3:a>=1?4:5;return Math.abs(v).toLocaleString(EB_LOC,{minimumFractionDigits:d,maximumFractionDigits:d});};
  function ohlcT(i){const oh=W0.querySelector(".vfc-ohlc"),B=S.B[S.tf];if(!oh)return;if(!B||!B.length){oh.innerHTML="";return;}
   if(i==null||!B[i])i=B.length-1;const x=B[i],p=i>0?B[i-1].c:x.o,ch=x.c-p,pc=p?ch/p*100:0,cl=x.c>=x.o?"su":"giu",cv=ch>=0?"su":"giu";
   const [eA,eM,em]=EB_LANG=="en"?["O","H","L"]:["A","Max","Min"],h=`<em>${eA} <b class="${cl}">${fmt(x.o)}</b></em><em>${eM} <b class="${cl}">${fmt(x.h)}</b></em><em>${em} <b class="${cl}">${fmt(x.l)}</b></em><em>C <b class="${cl}">${fmt(x.c)}</b></em><em><b class="${cv}">${ch>=0?"+":"−"}${dif(ch,x.c)} (${pc>=0?"+":"−"}${fx(Math.abs(pc),2)}%)</b></em>`;
   if(oh.innerHTML!==h)oh.innerHTML=h;}
  // v9.409 (Ya, 15/12/2026: "come TradingView, meno rumore possibile; la D sta per delay") STATO COMPATTO: pallino verde
  //   = mercato aperto, grigio = chiuso, "D" arancione = prezzo in ritardo (non in diretta). Il testo completo sta nel
  //   fumetto (title) e per i lettori di schermo (aria-label). Stessi casi di prima, cambia solo come si scrive.
  // v9.759 (Ya, 1/1/2027, foto: "mercato aperto e prezzi in diretta potevi inserirlo vicino al nome del mercato") lo stato sta ACCANTO AL NOME, con una parola: In diretta (verde),
  //   In ritardo (arancione), Chiuso (grigio). Prima era un pallino da solo in una riga vuota sopra il grafico: quella riga ora e' delle candele.
  //   postoLB(): nella finestra del grafico dopo il nome (#tvtitolo), nella scheda dell'azione nella barra in alto, a schermo intero e nei grafici delle idee dove era (riga .vfc-tt).
  function postoLB(){const tt=W0.querySelector(".vfc-tt");if(!tt||!W0.isConnected)return;let casa=null;   // isConnected: il grafico di prima, gia' sostituito, non scrive sul nome di quello nuovo
   if(!W0.classList.contains("vfc-full")&&!IDEA){const m=box.closest("#tvmodal"),z=box.closest(".azpan");casa=m?m.querySelector("#tvtitolo .pair"):z?z.querySelector(".azbarra .azbt"):null;}
   if(casa){casa.parentNode.querySelectorAll(".vfc-lb").forEach(x=>{if(x!==LB)x.remove();});
    const so=document.getElementById("tvsotto"),giu=so&&so.contains(LB);if(!giu&&LB.previousElementSibling!==casa)casa.after(LB);
    // nome lungo sul telefono: se lo stato va a capo passa nella riga sotto, accanto al tipo di mercato
    if(!giu&&so&&box.closest("#tvmodal")&&LB.offsetHeight&&LB.offsetTop>casa.offsetTop+casa.offsetHeight*.7){so.querySelectorAll(".vfc-lb").forEach(x=>x.remove());so.prepend(LB);}}
   else{const nm=tt.querySelector(".vfc-nome");if(nm){if(nm.nextElementSibling!==LB)nm.after(LB);}else if(tt.firstElementChild!==LB)tt.prepend(LB);}
   tt.classList.toggle("vuota",!!casa);}
  function statoLB(ap,ritardo,testo,dett){const h=`<i class="vfc-std${ap?ritardo?" rit":" on":""}"></i><span>${!ap?TT("Chiuso","Closed"):ritardo?TT("In ritardo","Delayed"):TT("In diretta","Live")}</span>`;
   if(LB.innerHTML!==h)LB.innerHTML=h;LB.title=testo;LB.setAttribute("aria-label",testo);LB.classList.toggle("on",ap&&!ritardo);LB.classList.toggle("rit",ap&&ritardo);LB.classList.add("cmp");LB.hidden=false;postoLB();
   LB.setAttribute("role","button");LB.tabIndex=0;LB._st={ap,ritardo,testo,dett:dett||""};}
  const TT=(a,b)=>typeof T=="function"?T(a,b):a;
  // v9.409 (Ya: "cliccando la D appare il messaggio, come TradingView") tocco sul pallino o sulla D = riquadro con lo stato:
  //   "Dati in differita" + da quando e' l'ultimo prezzo; in diretta o a mercato chiuso solo lo stato
  const nomeS=()=>{const e=W0.querySelector(".vfc-nome");return (e&&e.textContent)||String(s[0]).replace(/\.(FOREX|INDX|CC|US)$/,"");};
  const fa=ms=>{const m=Math.max(0,Math.round((Date.now()-ms)/6e4));return m<1?TT("adesso","just now"):m<60?m+" "+TT("minuti fa","minutes ago"):Math.round(m/60)+" "+TT("ore fa","hours ago");};
  let LBP=null;const chiudiLBP=()=>{if(LBP){LBP.remove();LBP=null;}};
  function apriLBP(){chiudiLBP();const st=LB._st;if(!st)return;const d=document.createElement("div");d.className="vfc-dpop";d.setAttribute("role","dialog");
   d.innerHTML=st.ritardo?`<div class="vfc-dph"><i class="vfc-std rit"></i><b>${esc(TT("Dati in ritardo","Delayed data"))}</b></div><p>${st.dett}</p>`
    :`<div class="vfc-dph"><i class="vfc-std${st.ap?" on":""}"></i><b>${esc(st.testo)}</b></div>${st.dett?`<p>${st.dett}</p>`:""}`;
   const r=LB.getBoundingClientRect();
   if(!W0.contains(LB)){d.classList.add("fuori");document.body.appendChild(d);d.style.top=Math.round(r.bottom+8)+"px";d.style.left=Math.round(Math.max(8,Math.min(r.left,innerWidth-d.offsetWidth-8)))+"px";LBP=d;console.log("[EdgeValor] stato del prezzo:",st.testo);return;}
   W0.appendChild(d);const w0=W0.getBoundingClientRect();
   d.style.top=Math.round(r.bottom-w0.top+8)+"px";d.style.left=Math.round(Math.max(4,Math.min(r.left-w0.left,w0.width-d.offsetWidth-4)))+"px";LBP=d;
   console.log("[EdgeValor] stato del prezzo:",st.testo);}
  LB.addEventListener("click",e=>{e.stopPropagation();if(LBP)chiudiLBP();else apriLBP();});
  LB.addEventListener("keydown",e=>{if(e.key=="Enter"||e.key==" "){e.preventDefault();LB.click();}});
  addEventListener("pointerdown",e=>{if(LBP&&!LBP.contains(e.target)&&!LB.contains(e.target))chiudiLBP();},true);
  function statoPrezzo(LV){const ap=APERTO(),N=esc(nomeS());
   if(!LV){if(!SK&&!(LOKG()&&ap)){LB.hidden=true;return;}
    if(!ap){statoLB(false,false,TT("Mercato chiuso","Market closed"));return;}
    const B=S.B[S.tf],U=B&&B[B.length-1],gior=SOLO_D.has(s[0])||!!O.d1;   // azioni: candele giornaliere
    statoLB(true,true,TT("Mercato aperto","Market open")+" · "+TT("prezzi in ritardo","delayed prices"),
     gior?`${TT("I prezzi di","Prices for")} <b>${N}</b> ${TT("si aggiornano a fine giornata: l'ultima candela è quella dell'ultima chiusura.","update at the end of the day: the last candle is the latest close.")}`
      :`${TT("I prezzi di","Prices for")} <b>${N}</b> ${TT("arrivano in ritardo: le candele si aggiornano ogni ora","are delayed: candles update every hour")}${U?` (${TT("ultima delle","last at")} ${ORAMIN.format(U.t)})`:""}.`);return;}
   if(!ap){statoLB(false,false,TT("Mercato chiuso","Market closed"));return;}   // v9.174
   if(LV.ws){statoLB(true,false,TT("Mercato aperto","Market open")+" · "+TT("prezzi in diretta","live prices"));return;}
   statoLB(true,true,TT("Mercato aperto","Market open")+" · "+TT("prezzi in ritardo","delayed prices")+" · "+TT("Prezzo delle","Price at")+" "+ORAMIN.format(LV.t*1000),
    `${TT("I prezzi di","Prices for")} <b>${N}</b> ${TT("arrivano in ritardo","are delayed")}: ${TT("ultimo prezzo delle","last price at")} <b>${ORAMIN.format(LV.t*1000)}</b> (${fa(LV.t*1000)}).`);}
  // v9.83 (Ya, 28/11/2026: "la (i) sopra, da telefono non si clicca") sul telefono la riga degli indicatori scorre di lato
  //   e ha una sfumatura (mask) sul bordo destro: su iPhone la (i) finiva sfumata e il suo fumetto tagliato dalla riga.
  //   Sul telefono la (i) va accanto ai pulsanti ripristina / schermo intero, fuori dalla riga che scorre.
  if(SK&&matchMedia("(max-width:640px)").matches){const ii=W0.querySelector(".vfc-ii"),bt=W0.querySelector(".vfc-btn");if(ii&&bt)bt.prepend(ii);}
  const vuoto=tip.innerHTML;
  // v9.88 (Ya, 29/11/2026: "la scritta sotto cambia altezza e il grafico sfarfalla") la LETTURA della candela non va piu'
  //   nel riquadro sotto il grafico (che cresceva e restringeva il grafico) ma in un fumetto sopra il grafico, accanto al
  //   mirino, come TradingView: col mouse segue il puntatore, da telefono compare al tocco. Il riquadro sotto resta
  //   fisso con il solo suggerimento dei gesti: il grafico non cambia piu' misura.
  const fl=document.createElement("div");fl.className="vfc-fl";fl.hidden=true;fl.setAttribute("role","status");W0.appendChild(fl);
  // v9.425 SCHEDINA DEI CONTI (Ya, 16/12/2026: "le E non sono cliccabili... come su TradingView una piccola scheda con i dati
  //   earnings"). Prima il clic sulla E usava il fumetto del mirino: su PC bastava muovere il mouse e il mirino lo
  //   sovrascriveva, quindi sembrava che il clic non facesse nulla. Ora la E apre una schedina sua, ferma sopra il tondo,
  //   che resta aperta finche' non si tocca altrove sul grafico, la X o Esc. DEBUG (F12): ebCandele.conti()
  const ec=document.createElement("div");ec.className="vfc-ecard";ec.hidden=true;ec.setAttribute("role","dialog");W0.appendChild(ec);
  function chiudiE(){if(!ec.hidden){ec.hidden=true;console.log("[conti] schedina chiusa");}}
  function mostraE(q){const e=q.e,es=esito(e),fu=e.t>Date.now(),f2=v=>v==null?"‒":fx(v,2),pc=v=>(v>0?"+":"")+fx(v,1)+"%",
    cl=v=>v==null?"":v>0?"vfc-rzs":v<0?"vfc-rzg":"",gg=Math.ceil((e.t-Date.now())/864e5),
    riga=(k,v)=>`<div class="ecr"><span>${k}</span><b>${v}</b></div>`;
   let h=`<div class="ech"><i class="ecp ${fu?"fut":es||"pari"}"></i><div><b>${T("Conti","Earnings")}${e.per?" "+esc(per(e.per)):""}</b><small>${DATA.format(e.t)}${e.q?" · "+esc(e.q):""}</small></div><button type="button" class="ecx" aria-label="${T("Chiudi","Close")}">×</button></div>`;
   if(fu)h+=riga(T("Mancano","Time left"),gg<=1?T("domani","tomorrow"):gg+" "+T("giorni","days"))+riga(T("Stima utile per azione","EPS estimate"),f2(e.e));
   else{h+=riga(T("Stima utile per azione","EPS estimate"),f2(e.e))+riga(T("Utile effettivo","Reported EPS"),`<span class="${es=="su"?"vfc-rzs":es=="giu"?"vfc-rzg":""}">${f2(e.a)}</span>`);
    if(e.sp!=null)h+=riga(T("Sorpresa","Surprise"),`<span class="${cl(e.sp)}">${pc(e.sp)}</span>`);
    if(e.rz!=null)h+=riga(T("Reazione del prezzo","Price reaction"),`<span class="${cl(e.rz)}">${pc(e.rz)}</span>`);}
   ec.innerHTML=h;ec.hidden=false;fl.hidden=true;ec.querySelector(".ecx").onclick=ev=>{ev.stopPropagation();chiudiE();};
   // posizione: centrata sopra il tondo, dentro i bordi del grafico
   const r=g.getBoundingClientRect(),w0=W0.getBoundingClientRect(),sc=G.W?r.width/G.W:1,cx=(r.left-w0.left)+((q.x0+q.x1)/2)*sc;
   const w=ec.offsetWidth,hh=ec.offsetHeight,lib=r.left-w0.left+4,dx=r.right-w0.left-4;
   ec.style.left=Math.round(Math.max(lib,Math.min(dx-w,cx-w/2)))+"px";
   ec.style.top=Math.round(Math.max(r.top-w0.top+4,(r.top-w0.top)+q.y0*sc-hh-8))+"px";
   console.log("[conti] schedina",e.per,DATA.format(e.t),fu?"futuri":"usciti");}
  document.addEventListener("keydown",e=>{if(e.key=="Escape")chiudiE();});
  function mostraFl(html,px){fl.innerHTML=html;fl.hidden=false;
   const r=g.getBoundingClientRect(),w0=W0.getBoundingClientRect(),sc=G.W?r.width/G.W:1,x=(r.left-w0.left)+(px??G.W/2)*sc;
   const w=fl.offsetWidth,lib=r.left-w0.left,dx=r.right-w0.left;
   let L=x+16;if(L+w>dx-6)L=x-16-w;if(L<lib+4)L=Math.max(lib+4,Math.min(dx-w-4,x-w/2));
   fl.style.left=Math.round(L)+"px";fl.style.top=Math.round(r.top-w0.top+(G.pt||20)*sc+4)+"px";}

  // ---------- v9.86 NOTIZIE DEL CALENDARIO ECONOMICO (Ya, 28/11/2026: "che senso ha vederle cosi' palline? linea
  //   verticale, tipo di notizia, quanto era previsto e quanto e' uscito, selezionabili, e anche le notizie future")
  //   Dati: ../calendario/<VALUTA>.json scritti ogni giro dal server (cot_radar/calendario_eco.py, fonte EODHD) con righe
  //   [ora UTC, paese, famiglia, sigla, periodo, previsto, uscito, precedente, unita']. Si scaricano solo le valute dello
  //   strumento (EURUSD -> EUR e USD; oro, indici, materie prime -> USD). Se il file manca restano le notizie di prima
  //   (registro: NFP, CPI, banche centrali), quindi il grafico non resta mai senza.
  //   Esito = uscito rispetto al previsto: "sopra le attese" (▲) o "sotto" (▼); grigio se il previsto non c'e'.
  //   Non e' "buono" o "cattivo": un'inflazione sopra le attese e' una notizia diversa da un PIL sopra le attese.
  // v9.105c (Ya, 30/11/2026: "Future lo clicco e non fa niente") tolto il pulsante "Future": le notizie in arrivo sono
  //   i prossimi giorni, cioe' pochi pixel a destra dell'ultima candela, e accenderle o spegnerle non si vedeva.
  //   Ora restano sempre sul grafico (linea tratteggiata) e si leggono col tocco ("in arrivo").
  const FAM=[["tassi","Tassi"],["inf","Inflazione"],["lav","Lavoro"],["cre","Crescita"]];
  const EN=EB_LANG=="en",T=(it,en)=>EN?en:it;      // il tocco ha frasi con numeri: tradotte qui (il dizionario fa i pulsanti)
  const PAESE=EN?{US:"US",EU:"Euro area",GB:"UK",JP:"Japan",CA:"Canada",AU:"Australia",NZ:"New Zealand",CH:"Switzerland"}
   :{US:"USA",EU:"Eurozona",GB:"UK",JP:"Giappone",CA:"Canada",AU:"Australia",NZ:"Nuova Zelanda",CH:"Svizzera"};
  const SIG_EN={Tassi:"Rates","Disoc.":"Unemp.",Vendite:"Retail",PIL:"GDP",Occupati:"Jobs"},sig=x=>EN&&SIG_EN[x]||x;
  const PER_EN={gen:"Jan",feb:"Feb",mar:"Mar",apr:"Apr",mag:"May",giu:"Jun",lug:"Jul",ago:"Aug",set:"Sep",ott:"Oct",nov:"Nov",dic:"Dec"};
  const per=p=>!EN||!p?p:p.replace(/^T(\d)/,"Q$1").replace(/[a-z]{3}/,m=>PER_EN[m]||m);
  const IMPORTANTI=["Tassi","CPI","NFP","Occupati","PCE","PIL"];             // quando le linee sarebbero troppe restano solo queste
  S.nf={tassi:false,inf:false,lav:false,cre:false};
  try{const v=JSON.parse(localStorage.getItem("ebNot2")||"null");if(v&&typeof v=="object")for(const k in S.nf)if(typeof v[k]=="boolean")S.nf[k]=v[k];}catch(_){}
  let CAL=null;
  const esito=e=>e.a==null||e.e==null?"":e.a>e.e?"su":e.a<e.e?"giu":"pari";
  const numN=(v,u)=>v==null?"‒":(u=="%"?fx(v,Math.abs(v)<10?(Number.isInteger(v*10)?1:2):1)+"%":(Number.isInteger(v)?v.toLocaleString(EB_LOC):fx(v,1))+(u?(u.length<=1?u:" "+u):""));
  // sul telefono la riga e' piu' corta (paese in sigla, "prec."): il riquadro sotto il grafico resta basso
  // v9.300 conti di un'azione: utile per azione effettivo contro stima e reazione del prezzo ai conti
  const descrE=e=>{const es=esito(e),f2=v=>v==null?"‒":fx(v,2);
   if(e.a==null)return `<span class="vfc-tn vfc-ce"><b>${T("Conti","Earnings")}${e.per?" "+esc(per(e.per)):""}</b>${e.e!=null?` · ${T("stima","estimate")} ${f2(e.e)}`:""}${e.q?" · "+esc(e.q):""}${e.t>Date.now()?" · "+(g=>g<=1?T("domani","tomorrow"):T("tra","in")+" "+g+" "+T("giorni","days"))(Math.ceil((e.t-Date.now())/864e5)):""}</span>`;   // v9.422 quanti giorni mancano
   return `<span class="vfc-tn vfc-ce"><b>${T("Conti","Earnings")}${e.per?" "+esc(per(e.per)):""}</b> · ${T("stima","estimate")} ${f2(e.e)} · ${T("effettivo","actual")} <b class="${es=="su"?"vfc-rzs":es=="giu"?"vfc-rzg":""}">${f2(e.a)}</b>${e.sp!=null?` (${e.sp>0?"+":""}${fx(e.sp,1)}%)`:""}${e.rz!=null?` · ${T("reazione","reaction")} <b class="${e.rz>=0?"vfc-rzs":"vfc-rzg"}">${e.rz>0?"+":""}${fx(e.rz,1)}%</b>`:""}</span>`;};
  const descr=e=>{if(e.f=="conti")return descrE(e);const es=esito(e),cor=(box.clientWidth||innerWidth)<600,nome=`${sig(e.s)} ${cor?e.p=="GB"?"UK":e.p:PAESE[e.p]||e.p}`+(e.per?` (${per(e.per)})`:""),
    pv=e.e!=null?` · ${T("previsto","forecast")} ${numN(e.e,e.u)}`:"",pc=e.pr!=null?` · ${cor?T("prec.","prev."):T("precedente","previous")} ${numN(e.pr,e.u)}`:"";
   if(e.a==null)return `<span class="vfc-tn vfc-ce"><b>${esc(nome)}</b>${pv}${pc}${e.t>Date.now()?" · "+T("in arrivo","upcoming"):" · "+T("valore uscito non ancora disponibile","actual not yet available")+rzTesto(e)}</span>`;
   return `<span class="vfc-tn vfc-ce"><b>${esc(nome)}</b>${pv} · ${T("uscito","actual")} <b class="vfc-n${es}">${numN(e.a,e.u)}</b>${pc}${es=="su"?" · "+(cor?T("sopra","above"):T("sopra le attese","above forecast")):es=="giu"?" · "+(cor?T("sotto","below"):T("sotto le attese","below forecast")):es=="pari"?" · "+T("in linea","in line"):""}${rzTesto(e)}</span>`;};
  const filtrate=()=>CAL?CAL.filter(e=>S.nf[e.f]):[];
  // v9.386 REAZIONE ALLA NOTIZIA (Ya, 13/12/2026: "una pallina con freccia su o giu' sulla valuta colpita: vedo il prezzo
  //   ribassista e so perche'"). Misura sul prezzo dello strumento, mai inventata:
  //   - candele orarie (ultimi ~100 giorni): apertura dell'ora dell'uscita -> chiusura dell'ora dopo = "in 2 ore";
  //   - piu' indietro: chiusura del giorno dell'uscita contro quella del giorno prima = "nel giorno".
  //   Valuta colpita = valuta del paese che pubblica (US -> USD...). Su EURUSD: notizia USA e coppia in calo = USD ▲.
  //   Sotto lo 0,05% (2 ore) o lo 0,10% (giorno) la reazione e' "piatta" (=). Fuori dal forex: freccia sul prezzo.
  //   Nello stesso orario possono uscire piu' notizie: la reazione e' di tutte insieme (lo dice il fumetto).
  //   DEBUG (F12): ebCandele.reazioni() = elenco delle reazioni calcolate
  const VALP={US:"USD",EU:"EUR",GB:"GBP",JP:"JPY",CA:"CAD",AU:"AUD",NZ:"NZD",CH:"CHF"},CP=/^([A-Z]{3})([A-Z]{3})\.FOREX$/.exec(s[0]||"");
  let oreRz=null;   // promessa delle candele orarie per le reazioni (una volta sola)
  function reazione(e){if(e.t>Date.now()||e.f=="conti")return null;   // v9.388 anche senza il valore uscito: si misura il prezzo
   if(e.rz0!==undefined)return e.rz0;   // v9.555 a capo: era finito nel commento
   const H=S.B.h,D=S.B.d;let p=null,dove="";
   if(!H&&!oreRz&&SK&&!O.d1&&e.t>Date.now()-95*864e5){oreRz=carica("h").then(()=>{for(const x of CAL||[])delete x.rz0;console.info("[EdgeValor] reazioni: candele orarie pronte",(S.B.h||[]).length);ridisegna();}).catch(er=>{console.warn("[EdgeValor] reazioni: candele orarie non lette",er);return null;});}
   if(H&&H.length&&e.t>=H[0].t){let k=-1;for(let i=H.length-1;i>=0;i--)if(H[i].t<=e.t){k=i;break;}
    if(k>=0&&e.t-H[k].t<36e5&&H[k+1]&&H[k+1].t-H[k].t<=72e5){p=(H[k+1].c/H[k].o-1)*100;dove="h";}}
   if(p==null&&D&&D.length){const g=giornoDi(e.t),i=D.findIndex(x=>x.g==g);if(i>0&&D[i].c>0&&D[i-1].c>0){p=(D[i].c/D[i-1].c-1)*100;dove="d";}}
   if(p==null)return null;
   const soglia=dove=="h"?.05:.1,val=CP?VALP[e.p]:null;let dir=Math.abs(p)<soglia?0:p>0?1:-1;
   if(CP){if(val==CP[2])dir=-dir;else if(val!=CP[1])return e.rz0=null;}
   return e.rz0={p,dove,val,dir};}
  const rzTesto=e=>{const r=reazione(e);if(!r)return "";const coppia=CP?CP[1]+"/"+CP[2]:"",fr=r.dir>0?"▲":r.dir<0?"▼":"=";
   return ` · <span class="vfc-rzt">${r.dove=="h"?T("reazione in 2 ore","2-hour reaction"):T("reazione nel giorno","same-day reaction")}: ${coppia?coppia+" ":""}<b class="${r.p>=0?"vfc-rzs":"vfc-rzg"}">${r.p>0?"+":""}${fx(r.p,2)}%</b>${r.val?` → <b class="vfc-rz${r.dir>0?"s":r.dir<0?"g":"p"}">${r.val} ${fr}</b>`:""}${(CAL||[]).filter(x=>x!==e&&x.a!=null&&(r.dove=="h"?Math.abs(x.t-e.t)<36e5:giornoDi(x.t)==giornoDi(e.t))).length?" "+T("(insieme ad altre notizie)","(together with other releases)"):""}</span>`;};
  let nfBox=null;
  // v9.386 (Ya, 13/12/2026: "le notizie non sono indicatori: menu a tendina accanto a Report COT, un clic e scelgo")
  //   pulsante "Notizie" con il numero di famiglie accese; il menu si apre sotto, si chiude con un clic fuori o Esc.
  // v9.386 (Ya: "tra parentesi i driver: NFP, Fed, CPI, PPI...") i dati di ogni famiglia presenti per questo strumento,
  //   dai piu' importanti; per i tassi la banca centrale (Fed, BCE...). Al massimo 4 per riga.
  const BANCA={US:"Fed",EU:"BCE",GB:"BoE",JP:"BoJ",CA:"BoC",AU:"RBA",NZ:"RBNZ",CH:"BNS"},ORD=["Tassi","NFP","CPI","PCE","PPI","Occupati","Disoc.","PIL","Vendite","PMI"];
  function nfDriver(k){if(!CAL)return "";const v=[];for(const e of CAL){if(e.f!=k)continue;const n=k=="tassi"?BANCA[e.p]||e.p:sig(e.s);if(n&&!v.includes(n))v.push(n);}
   v.sort((a,b)=>(ORD.indexOf(a)+1||99)-(ORD.indexOf(b)+1||99));return v.slice(0,4).map(esc).join(", ");}
  function filtri(){if(NM||!CAL||O.cal)return;if(!nfBox){nfBox=document.createElement("div");nfBox.className="vfc-nfw";
    const rg=leg.closest(".vfc-legr");if(rg)rg.insertBefore(nfBox,LB.parentNode==rg?LB:null);else leg.after(nfBox);   // v9.394 nella scheda LB sta nella testata (.vfc-tt): il menu va in fondo alla riga
    nfBox.onclick=e=>{e.stopPropagation();if(e.target.closest(".vfc-nfb")){S.nfApre=!S.nfApre;filtri();return;}const b=e.target.closest("[data-nf]");if(!b)return;S.nf[b.dataset.nf]=!S.nf[b.dataset.nf];
     try{localStorage.setItem("ebNot2",JSON.stringify(S.nf));}catch(_){}console.info("[EdgeValor] notizie sul grafico:",JSON.stringify(S.nf));pfAuto();filtri();ridisegna();};
    const fuori=e=>{if(!nfBox.isConnected){document.removeEventListener("pointerdown",fuori,true);return;}if(S.nfApre&&!nfBox.contains(e.target)){S.nfApre=false;filtri();}};
    document.addEventListener("pointerdown",fuori,true);addEventListener("keydown",e=>{if(e.key=="Escape"&&S.nfApre){S.nfApre=false;filtri();}});}
   const n=FAM.filter(([k])=>S.nf[k]).length;
   nfBox.innerHTML=`<button type="button" class="vfc-nfb${n?" on":""}" aria-haspopup="true" aria-expanded="${!!S.nfApre}" title="Notizie sul grafico"><i class="lg-lev"></i>Notizie${n?`<em>${n}</em>`:""}${ico("giu")}</button>`+
    `<div class="vfc-nfm" role="group" aria-label="Notizie sul grafico"${S.nfApre?"":" hidden"}>`+FAM.map(([k,t])=>`<button type="button" data-nf="${k}" class="${S.nf[k]?"on":""}" aria-pressed="${!!S.nf[k]}"><span>${t}${nfDriver(k)?` <small>(${nfDriver(k)})</small>`:""}</span><i class="vfc-sw"></i></button>`).join("")+
    `<p>Sotto ogni notizia uscita, la reazione della valuta del paese che l'ha pubblicata.</p></div>`;
   if(S.nfApre){const m=nfBox.querySelector(".vfc-nfm"),r=nfBox.getBoundingClientRect();m.style.left="";m.style.right="";   // il menu non esce dallo schermo
    if(r.left+m.offsetWidth>innerWidth-8){m.style.left="auto";m.style.right="0";}}}
  // v9.300 O.cal = uscite dei conti di un'azione (E sul grafico, sempre accese, niente filtri delle notizie macro)
  if(O.cal){CAL=O.cal.slice().sort((p,q)=>p.t-q.t);S.nf.conti=true;}
  else if(!NM)Promise.all(VV.map(v=>leggi("../calendario/"+v+".json"))).then(L=>{const ev=[];
    L.forEach(d=>{if(d&&Array.isArray(d.ev))for(const r of d.ev)ev.push({t:ts(r[0]),p:r[1],f:r[2],s:r[3],per:r[4],e:r[5],a:r[6],pr:r[7],u:r[8]});});
    if(!ev.length)return;CAL=ev.filter(e=>!isNaN(e.t)).sort((p,q)=>p.t-q.t);filtri();if(SK)leg.innerHTML=legSK(S.tf);if(S.B[S.tf])ridisegna();});

  // ---------- dati: orari dal segnale (una settimana prima) a oggi; giornalieri gli ultimi ~2 anni
  function carica(tf){
   if(S.B[tf])return Promise.resolve(S.B[tf]);
   // v9.124 (Ya) 4 ORE: stesse candele orarie raggruppate per blocchi di 4 ore UTC (apertura della prima, chiusura dell'ultima)
   // v9.170 SETTIMANALE / MENSILE: candele giornaliere raggruppate per settimana (lunedi') o mese; la candela porta la
   //   data del primo giorno del periodo (g), cosi' fasce, COT e notizie si agganciano come nel giornaliero
   if(tf=="w"||tf=="m")return carica("d").then(Dd=>{const T=S.Bt&&S.Bt.d,src=T?T.B:Dd,B=[];
     for(const x of src||[]){const k=PERIODO(tf,x.g),u=B[B.length-1];
      if(u&&u.k==k){u.h=Math.max(u.h,x.h);u.l=Math.min(u.l,x.l);u.c=x.c;if(x.v!=null)u.v=(u.v||0)+x.v;}else B.push({k,t:x.t,g:x.g,o:x.o,h:x.h,l:x.l,c:x.c,v:x.v!=null?x.v:null});}   // v9.388 volume = somma dei giorni
     return S.B[tf]=B;});
   if(tf=="4h")return carica("h").then(H=>{const B=[];
     // v9.456 (Ya: "Ctrl + rotellina non dezooma su 1h e 4h") le 4 ore si costruiscono da TUTTE le candele orarie (anche
     //   quelle tolte a sinistra per la MA 200) e, a replay acceso, da quelle intere: prima partivano dalle orarie gia' tagliate
     let Hh=H;try{if(RP.on&&RP.full.h)Hh=RP.full.h;}catch(_){}const T=S.Bt&&S.Bt.h;const src=T?T.B.slice(0,T.k).concat(Hh||[]):Hh;
     for(const x of src||[]){const t=ini4h(s[0],x.t),u=B[B.length-1];
     if(u&&u.t==t){u.h=Math.max(u.h,x.h);u.l=Math.min(u.l,x.l);u.c=x.c;}else B.push({t,o:x.o,h:x.h,l:x.l,c:x.c});}return S.B["4h"]=B;});
   if(tf=="h")return Promise.all(mesi(new Date(O.dal?Date.parse(O.dal):SK?Date.now()-ORE_GG*864e5:t0-8*864e5),new Date()).map(me=>leggi(BASE_H+s[0]+"/"+me+".json"))).then(L=>{
     const B=[];for(const d of L){if(!d)continue;for(const r of d.b)B.push({t:(d.t0+r[0]*3600)*1000,o:r[1],h:r[2],l:r[3],c:r[4]});}
     B.sort((a,b)=>a.t-b.t);return oreRecenti(B).then(()=>S.B.h=B);});
   // v9.222 (Ya, sabato: grafico di Bitcoin fermo) i file vecchi mettevano sabato e domenica delle cripto nel lunedi': una
   //   candela con data FUTURA faceva scartare il prezzo di adesso. Per le cripto una giornata dopo oggi diventa oggi (UTC).
   // v9.300 O.d1 = candele giornaliere passate da chi apre il grafico (scheda di un'azione: [[data, o, h, l, c]])
   if(O.d1)return Promise.resolve(S.B.d=O.d1.map(r=>({t:Date.parse(r[0]+"T12:00Z"),g:r[0],o:r[1],h:r[2],l:r[3],c:r[4],v:r[5]!=null?r[5]:null})));   // v9.388 + volume
   const oggiU=new Date().toISOString().slice(0,10),cr=/\.CC$/.test(s[0]);
   // v9.479 STORIA LUNGA (Ya, 19/12/2026: "Bitcoin inizia dal 2021... allunga lo storico su tutti i grafici"): si legge
   //   anche il file d1x del mercato (candele ufficiali dal 2000, Bitcoin dal 2010: stagionalita_orari.py) e si mettono
   //   DAVANTI quelle piu' vecchie della prima di d1. Con la storia lunga il grafico parte dalla prima candela con la
   //   MA 200 (le fasce COT cominciano dove comincia il loro storico).
   //   Se d1x manca il grafico resta com'era. S.lunga = quante candele vecchie sono state aggiunte (0 = nessuna).
   const lunga=SK?leggi(BASE_D.replace("/d1/","/d1x/")+s[0]+".json").catch(()=>null):Promise.resolve(null);
   return Promise.all([leggi(BASE_D+s[0]+".json"),lunga]).then(([d,x])=>{
    const B=(d&&d.d||[]).map(r=>{const g=cr&&r[0]>oggiU?oggiU:r[0];return {t:Date.parse(g+"T12:00Z"),g,o:r[1],h:r[2],l:r[3],c:r[4]};}).filter((x,i,A)=>!A[i+1]||A[i+1].g!==x.g);
    if(x&&x.d&&x.d.length&&B.length){const g0=B[0].g,V=x.d.filter(r=>r[0]<g0&&r[1]>0&&r[4]>0).map(r=>({t:Date.parse(r[0]+"T12:00Z"),g:r[0],o:r[1],h:r[2],l:r[3],c:r[4]}));
     S.lunga=V.length;console.log("[EdgeValor] grafico: storia lunga di",s[0],"+"+V.length,"candele dal",V.length?V[0].g:"-","(prima partiva dal "+g0+")");
     return S.B.d=V.concat(B);}
    return S.B.d=B;});}
  // v9.176 ORE DI OGGI (Ya, 03/12/2026: "candela lunghissima su H1 e H4"): i file orari arrivano una volta per notte;
  //   per fondatore e abbonati le ore mancanti arrivano dall'API intraday di EODHD attraverso il ponte prezzi-ws
  //   (chiave mai nel browser). Si aggiungono solo le ore DOPO l'ultima del file. Se non arrivano, niente candela unica.
  function oreRecenti(B){const L=B.length?B[B.length-1].t:0;
   if(!LOKG()||Date.now()-L<2*36e5)return Promise.resolve();
   // v9.212 (Ya, 04/12/2026: "candele tratteggiate e gap strani") tre fonti, in ordine di qualita', per le ore DOPO
   //   l'ultima del file: 1) ponte prezzi-ws = candele vere di EODHD + ore registrate ogni 2 minuti dal prezzo di adesso
   //   (anche sabato e domenica per le cripto); 2) ore.json dei giri live (un prezzo ogni ~15 minuti) SOLO per le ore
   //   che la fonte 1 non ha. Ogni ora entra una volta sola; alla fine le candele tornano in ordine di tempo.
   const viste=new Set(),nuove=[];
   const metti=(righe,rado)=>{for(const x of righe||[]){const t=x[0]*1000;if(t>L&&!viste.has(t)){viste.add(t);nuove.push({t,o:x[1],h:x[2],l:x[3],c:x[4],rado});}}};
   const ponte=window.ebAccount&&ebAccount.token?ebAccount.token().then(tk=>tk?fetch("https://cwwmqujccwzmqougtedh.supabase.co/functions/v1/prezzi-ws?ore="+encodeURIComponent(s[0]),{headers:{Authorization:"Bearer "+tk}}):null)
    .then(r=>r&&r.ok?r.json():null).then(d=>metti(d&&d.b)).catch(()=>{}):Promise.resolve();
   return ponte.then(()=>fetch(EB_RAW+"live/ore.json?t="+Math.floor(Date.now()/6e4),{cache:"no-store"}))
    .then(r=>r&&r.ok?r.json():null).then(d=>metti(d&&d[s[0]],1)).catch(()=>{})
    .then(()=>{nuove.sort((p,q)=>p.t-q.t);
     // solo le ore "rade" (un prezzo ogni ~15 minuti): se seguono subito la precedente aprono dalla sua chiusura
     //   (candele continue, senza scalini vuoti). Le candele di EODHD e quelle registrate restano come sono.
     for(const x of nuove){const P=B.length?B[B.length-1]:null;if(x.rado&&P&&x.t-P.t==36e5&&x.o!=P.c){x.o=P.c;x.h=Math.max(x.h,x.o);x.l=Math.min(x.l,x.o);}delete x.rado;B.push(x);}});}
  // vista iniziale: orario = la settimana del segnale; giornaliero = ultimi 6 mesi (3 da telefono)
  // v9.433 (Ya, 16/12/2026: "cambio timeframe e si sfasano gli indicatori", "il grafico non si rimpicciolisce") nella scheda
  //   le ore si scaricano per ~1 anno (prima 100 giorni): sul 4 ore di un ETF c'erano 221 candele, la MA 200 compariva
  //   solo sulle ultime 21 e la rotellina non poteva allargare oltre le candele caricate. Ora ogni timeframe ha lo
  //   storico per far partire gli indicatori dalla prima candela a schermo (si tolgono le candele di avvio, come nel D).
  const ORE_GG=365;
  function vistaIniziale(tf){const B=S.B[tf],N=B.length;
   // v9.532 vista dell'idea: parte dalla prima candela che l'autore vedeva e arriva a oggi (la sua analisi + il dopo)
   {const VI=IDEA&&IDEA.st&&IDEA.st.vista;if(VI&&VI.tf==tf&&VI.t0>0){const a=B.findIndex(x=>x.t>=VI.t0);
    if(a>=0&&N-a>=10){console.log("[EdgeValor] idea: vista dell'autore dal",new Date(VI.t0).toISOString().slice(0,10),"a oggi,",N-a,"candele");return {i0:a,i1:N+Math.max(2,Math.round((N-a)*.06))};}}}
   if(tf=="h"){let a=B.findIndex(x=>x.t>=t0-(NM?2:1)*864e5),b=B.findIndex(x=>x.t>=t0+(NM?3:6)*864e5);if(a<0)a=Math.max(0,N-120);if(b<0)b=N;
    if(b-a<20){a=Math.max(0,N-120);b=N;}
    {const kg=SK&&S.ind&&S.ind.rng?candeleGiorno(tf):0;if(kg&&b+1<N+5*kg+3)return {i0:Math.max(0,N-5*kg-3),i1:N+5*kg+3};}   // v9.403 orario col Range: 5 giorni prima, 5 giorni dopo
    return {i0:a,i1:b+1};}
   const tel=(S.full?innerWidth:g.clientWidth)<560,RGD=tf=="d"&&SK&&S.ind&&S.ind.rng,n=Math.min(N,tf=="w"?(tel?52:104):tf=="m"?(tel?36:72):RGD?(tel?34:60):tel?66:130),   /* v9.403 giornaliero col Range: meno candele, i 5 giorni si leggono */dx0=SK&&!NM?Math.round(n*.14):2,
    kg=SK&&S.ind&&S.ind.rng?candeleGiorno(tf):0,dx=kg?Math.max(dx0,5*kg+3):dx0;   // v9.403 col Range 5G acceso lo spazio a destra contiene i 5 giorni
   return {i0:N-n+dx,i1:N+dx};}
  // indicatori calcolati su tutta la storia, senza le prime k candele (quelle che non si mostrano)
  function tagliaI(I,k){const J={};Object.keys(I).forEach(x=>J[x]=x=="sv"?I.sv.filter(e=>e.i>=k).map(e=>({i:e.i-k,t:e.t})):x=="inc"?I.inc.filter(e=>e.i>=k).map(e=>({i:e.i-k,v:e.v})):I[x].slice(k));return J;}
  // v9.799 arriva la storia dei fondi prima del 2020: si rifanno i conti dei timeframe gia' aperti, con le candele di
  //   riscaldamento davanti (S.Bt) cosi' medie e RSI non cambiano. Con il replay acceso si aspetta che finisca.
  function storiaFondi(x){if(!W0.isConnected)return;if(RP&&RP.on){setTimeout(()=>storiaFondi(x),4000);return;}
   O.cot=x.cot;if(x.cotc)O.cotc=x.cotc;
   for(const tf of Object.keys(S.I)){const cur=S.B[tf];if(!S.I[tf])continue;if(!cur||!cur.length){S.I[tf]=null;continue;}const T=S.Bt&&S.Bt[tf],k=T?T.k:0;
    try{S.B[tf]=k?T.B.slice(0,k).concat(cur):cur;S.I[tf]=null;const I=indicatori(tf);S.I[tf]=k?tagliaI(I,k):I;}finally{S.B[tf]=cur;}}
   S.TC={};console.log("[EdgeValor] grafico: storia dei fondi dal",O.cot[0][0]);ridisegna();tecLeg();}
  function mostra(tf){S.tf=tf;S.yz=1;S.yo=0;S.ys=null;S.ci=null;S.man=null;
   W0.querySelectorAll("[data-tf]").forEach(b=>b.classList.toggle("on",b.dataset.tf==tf));
   {const t=W0.querySelector(".vfc-tfb span");if(t)t.textContent=TFN[tf];const t2=W0.querySelector(".vfc-ttf");if(t2)t2.textContent=TTL(tf);}            // v9.165 nome sul pulsante del menu
   leg.innerHTML=SK?legSK(tf):NM?(GIOR(tf)?`<span><i class="lg-ev"></i>Notizie</span>`:`<span><i class="lg-lev"></i>Notizie</span><span><i class="lg-rz"></i>Reazione a 60 minuti</span>`)
    :GIOR(tf)?`${FB()}${FBC()}<span><i class="lg-ev"></i>Notizie</span>`
    :`${FB()}${FBC()}<span><i class="lg-lev"></i>Notizie</span><span><i class="lg-sgn"></i>Segnale</span><span><i class="lg-ling"></i>Ingresso</span>`;
   if(!S.B[tf])g.innerHTML=`<i class="sk vfc-v" style="width:100%;height:100%;min-height:240px;border-radius:12px" aria-label="Caricamento"></i>`;
   carica(tf).then(B=>{if(S.tf!=tf)return;
    // v9.628 prima di ripiegare su TradingView si riprova (lettura mancata per un attimo).
    // v9.629 (Ya, 25/12/2026: "cerco l'oro e mi esce di nuovo TradingView") DUE nuovi tentativi (dopo 3 e dopo 6 secondi)
    //   e, se non arrivano lo stesso, il motivo va nel Registro anomalie (strumento e risposta ricevuta) e la scheda
    //   mostra il riquadro Riprova (12_grafico.js): uno strumento che ha il nostro grafico non passa a TradingView.
    if((!B||B.length<3)&&SK&&tf=="d"&&O.manca&&(S.riletto||0)<2){S.riletto=(S.riletto||0)+1;S.B.d=null;console.warn("[EdgeValor] candele: giornaliere non arrivate, nuovo tentativo",S.riletto,"di 2");
     setTimeout(()=>{if(S.tf==tf&&g.isConnected)mostra(tf);},3000*S.riletto);return;}
    if((!B||B.length<3)&&SK&&tf=="d"&&O.manca){
     const mot=Object.keys(perche).filter(u=>u.indexOf(s[0])>=0).map(u=>(u.split("/pubblico/")[1]||u).split("?")[0]+" "+perche[u]).join("; ")||"file letto ma con meno di 3 candele";
     console.warn("[EdgeValor] candele: non arrivate dopo 2 nuovi tentativi per",s[0],"-",mot);
     if(window.ebErrore)ebErrore("Grafico: candele non arrivate",s[0]+" - "+mot);
     O.manca();return;}      // v9.55 niente candele: la scheda torna a TradingView
    if(!B||B.length<3){g.innerHTML=`<p class="small vfc-v">${tf!="d"?"Candele orarie non ancora disponibili (si aggiornano ogni notte).":"Candele giornaliere non ancora disponibili (si aggiornano ogni notte)."}</p>`;return;}
    // v9.83 (Ya, 28/11/2026: "le medie mobili non partono da quando nasce lo storico") nel giornaliero della scheda gli
    //   indicatori si calcolano su TUTTE le candele del file, poi si tolgono le prime 199 (quelle senza MA 200): da
    //   sinistra a destra ogni candela a schermo ha MA 50, MA 200, RSI e ATR. Il file ha ~4 anni (stagionalita_orari.py
    //   D1_GIORNI): restano ~3 anni di grafico completo. Si aggiorna da solo a ogni nuova candela (file della notte).
    // v9.87 (Ya, 29/11/2026: "ogni indicatore deve seguire il prezzo dall'inizio alla fine") anche nell'ORARIO: si
    //   scaricano ~100 giorni di candele orarie (prima 45) e si tolgono le prime senza MA 200, come nel giornaliero
    // v9.136 (Ya, 01/12/2026: "come sempre mancano i dati", oro spot) il grafico parte dal primo giorno in cui ci sono
    //   TUTTE le serie: MA 200, posizione COT e COT Index (le fasce e il riquadro COT non partono piu' a meta' grafico).
    //   Le serie assenti per lo strumento (es. niente COT) non contano.
    if(SK&&!(S.tag||{})[tf]&&B.length>260){const I=indicatori(tf),pri=a=>a?a.findIndex(v=>v!=null):-1,
      k0=Math.max(pri(I.m200),pri(I.cot),pri(I.cotx)),k=S.lunga?pri(I.m200):B.length-k0>=150&&(GIOR(tf)||B.length-k0>=B.length*.6)?k0:pri(I.m200);   /* v9.456 su 1h e 4h il COT non taglia piu' di 4 candele su 10 */   // mai meno di 150 candele
     // v9.647 (Ya, 26/12/2026: CHYM quotata a giugno 2025, "davvero poco storico"): il taglio delle prime candele senza
     //   MA 200 toglieva 199 sedute su 387, piu' di meta' della storia: il grafico partiva da marzo 2026 invece che dalla
     //   quotazione. Nel giornaliero il taglio vale solo se costa al massimo un quarto delle candele (storie di 3 anni o
     //   piu'); per i titoli giovani si mostra TUTTA la storia e le medie lunghe partono quando hanno abbastanza dati.
     if(k>0&&GIOR(tf)&&k>B.length*.25){console.log("[EdgeValor] candele: storia corta ("+B.length+" sedute), si mostra tutta: nessun taglio delle prime "+k);}
     else if(k>0){(S.tag=S.tag||{})[tf]=true;(S.Bt=S.Bt||{})[tf]={B,k};S.B[tf]=B.slice(k);/* v9.136 S.Bt: tutte le candele restano per la correlazione */S.I[tf]=tagliaI(I,k);}}   /* v9.441 "inc" = incroci {i,v}: si spostano come "sv" */
    rpDopoCarica(tf);                                              // v9.453 replay acceso: taglia anche questo timeframe
    candelaViva();                                                 // v9.166 candela in corso anche cambiando timeframe
    if(!S.v[tf])S.v[tf]=vistaIniziale(tf);ideaAvvia(tf);disegna();});}
  W0.querySelectorAll("[data-tf]").forEach(b=>b.onclick=e=>{e.stopPropagation();if(b.dataset.tf!=S.tf)mostra(b.dataset.tf);});
  if(SOLO_D.has(s[0])||O.d1)W0.querySelectorAll('[data-tf="h"],[data-tf="4h"]').forEach(b=>b.hidden=true);
  // v9.165 TIMEFRAME A TENDINA (Ya, 02/12/2026: "Daily, H4, H1: prima clicchi e spunta quale scegliere, meno rumore"):
  //   un solo pulsante col timeframe attuale; il menu ha gli stessi pulsanti [data-tf] (stessa logica di prima).
  //   Si chiude con la scelta, con un clic fuori o con Esc. Per ora solo il fondatore (CSS), gli altri vedono i tre pulsanti.
  {const bT=W0.querySelector(".vfc-tfb"),mT=W0.querySelector(".vfc-tfm");
   const chiudiT=()=>{if(mT.hidden)return;mT.hidden=true;bT.setAttribute("aria-expanded","false");bT.classList.remove("on");};
   bT.onclick=e=>{e.stopPropagation();if(bT.classList.contains("solo"))return;if(!mT.hidden){chiudiT();return;}mT.hidden=false;bT.setAttribute("aria-expanded","true");bT.classList.add("on");};
   mT.addEventListener("click",()=>chiudiT(),true);           // cattura: i pulsanti [data-tf] fermano il clic
   const fuoriT=e=>{if(!W0.isConnected){document.removeEventListener("pointerdown",fuoriT,true);return;}if(!mT.hidden&&!mT.contains(e.target)&&!bT.contains(e.target))chiudiT();};
   document.addEventListener("pointerdown",fuoriT,true);
   addEventListener("keydown",e=>{if(e.key=="Escape"&&!mT.hidden){chiudiT();e.stopPropagation();}},true);
   }                                                                 // v9.170 anche lo spot solo giornaliero ha settimanale e mensile   // v9.102 solo giornaliero
  // v9.55 legenda della scheda: fasce e tacche del COT, notizie e solo gli indicatori accesi (niente voci a vuoto)
  // v9.202 monete cripto senza COT (tutte tranne Bitcoin ed Ether): niente voci "Speculatori" e "Report COT" in legenda
  const NOCOT=/\.CC$/.test(s[0])&&!SIM[z.strumento]||!!O.d1;
  // v9.401 voce dell'Algoritmo Range 5G in legenda, con la (i) che lo spiega in parole semplici
  // v9.401 ora del prezzo di partenza in legenda: "da 47.332 delle 19:28" (oggi) o "da 47.332 del 12/12" (giorni prima)
  const ggmm=t=>{const d=new Date(t),p=n=>String(n).padStart(2,"0");return p(d.getDate())+"/"+p(d.getMonth()+1);};
  function rngDa(R){const d=new Date(R.t),og=new Date(),p=n=>String(n).padStart(2,"0"),stesso=d.toDateString()==og.toDateString();
   return (EN?"from ":"da ")+fmt(R.c)+(stesso?(EN?" at ":" delle ")+p(d.getHours())+":"+p(d.getMinutes()):(EN?" on ":" del ")+p(d.getDate())+"/"+p(d.getMonth()+1))+(R.vec?(EN?" · old price":" · prezzo vecchio"):"")+(EN?" · until ":" · fino al ")+ggmm(R.sc);}
  // v9.402 legenda: ventaglio vivo (con scadenza e pulsante "Fissa") e, se fissato, il ventaglio fermo con "Sblocca"
  function legRng(){if(!SK||!S.ind.rng)return "";
   // v9.408 (Ya, 15/12/2026: "mostra/nascondi e blocco a parita' degli altri indicatori, senza disagi") occhio e lucchetto
   //   stanno nella riga "Algoritmo Range 5G" sopra il grafico; nascosto = niente in legenda, come gli altri indicatori
   if(!rngVis())return "";
   const R=rangeOra();if(!R)return `<span class="lg-rngv">${EN?"Range 5D algorithm: needs at least 250 days of history":"Algoritmo Range 5G: servono almeno 250 giorni di storia"}</span>`;
   const z=R.f[4],u=R.c,pc=(v,b)=>(v>=b?"+":"−")+fx(Math.abs(v/b-1)*100,1)+"%",F=rngFix(),scad=F&&Date.now()>F.sc;
   // v9.402 (i) tarata sui test (studi/range5_edge.py, range5_dir.py): il ventaglio NON da' la direzione, misura quanto
   //   puo' muoversi il prezzo; sui 121 mercati i bordi non danno un vantaggio stabile, lo stop oltre il bordo si'
   // v9.403 (Ya: "l'utente deve capire al volo come si usa, nel tecnico non nel teorico") (i) = istruzioni pratiche coi prezzi di oggi
   const CP=R.cop,SC=ggmm(R.sc),HI=fmt(z[3]),LO=fmt(z[1]);
   const info=EN?`<b>How to use it (today's prices)</b><br>1. The fan does not pick the direction: you do.<br>2. <b>Long</b>: stop below <b class="rg-giu">${LO}</b>, target up to <b class="rg-su">${HI}</b>.<br>3. <b>Short</b>: stop above <b class="rg-su">${HI}</b>, target down to <b class="rg-giu">${LO}</b>.<br>4. Press <b>Fix</b> at entry: the levels stay still until ${SC}.<br>5. At expiry, read the new fan.<br><b>Why</b>: 9 times out of 10 the price stayed between the two edges over 5 trading days${CP?`; on this market inside ${fx(CP.p,1)}% of the time over ${CP.t.toLocaleString("en")} tests since ${CP.a}`:""}. A stop inside the fan is likely hit by normal moves; a target beyond it is unlikely within 5 days.`
    :`<b>Come si usa (prezzi di oggi)</b><br>1. Il ventaglio non sceglie la direzione: la scegli tu.<br>2. <b>Long</b>: stop sotto <b class="rg-giu">${LO}</b>, obiettivo fino a <b class="rg-su">${HI}</b>.<br>3. <b>Short</b>: stop sopra <b class="rg-su">${HI}</b>, obiettivo fino a <b class="rg-giu">${LO}</b>.<br>4. All'ingresso premi <b>Fissa</b>: i livelli restano fermi fino al ${SC}.<br>5. Alla scadenza rileggi il ventaglio nuovo.<br><b>Perch&eacute;</b>: 9 volte su 10 il prezzo &egrave; rimasto tra i due bordi nei 5 giorni di borsa${CP?`; su questo mercato dentro il ${fx(CP.p,1)}% delle volte su ${CP.t.toLocaleString("it")} prove dal ${CP.a}`:""}. Uno stop dentro il ventaglio scatta spesso per movimenti normali; un obiettivo oltre &egrave; raro in 5 giorni.`;
   const INF=`<details class="info"><summary title="${EN?"How to read it":"Come si legge"}" aria-label="${EN?"How to read it":"Come si legge"}">i</summary><div>${info}</div></details>`;
   const vivo=`<span class="lg-rngv${R.vec?" vec":""}${F&&!scad?" tenue":""}"><span class="lg-rnn">Range 5G (${EN?"9 out of 10":"9 su 10"}):</span> <span class="rg-su"><span class="rg-w">${EN?"up to":"rialzo fino a"}</span><span class="rg-a">&#9650;</span> <b class="rg-hi">${fmt(z[3])}</b> <span class="rg-hip">${pc(z[3],u)}</span></span> &middot; <span class="rg-giu"><span class="rg-w">${EN?"down to":"ribasso fino a"}</span><span class="rg-a">&#9660;</span> <b class="rg-lo">${fmt(z[1])}</b> <span class="rg-lop">${pc(z[1],u)}</span></span> <small class="rg-da">${rngDa(R)}</small>${INF}</span>`;
   if(!F)return vivo;const y=F.f[4];
   // v9.408 fissato e non scaduto: una sola riga (quella fissata, col lucchetto); scaduto: la fissata e sotto quella di oggi
   return `<span class="lg-rngx${scad?" scad":""}"><span class="lg-rnf">${ico("lucchetto")}</span>${EN?"Fixed on":"Fissato il"} ${ggmm(F.t)} ${EN?"from":"da"} ${fmt(F.c)}: <span class="rg-su"><span class="rg-w">${EN?"up to":"rialzo fino a"}</span><span class="rg-a">&#9650;</span> <b>${fmt(y[3])}</b> <span>${pc(y[3],F.c)}</span></span> &middot; <span class="rg-giu"><span class="rg-w">${EN?"down to":"ribasso fino a"}</span><span class="rg-a">&#9660;</span> <b>${fmt(y[1])}</b> <span>${pc(y[1],F.c)}</span></span> <small>${scad?(EN?"expired on ":"scaduto il ")+ggmm(F.sc):(EN?"until ":"fino al ")+ggmm(F.sc)}</small>${scad?"":INF}</span>`+(scad?vivo:"");}
  // v9.441 legenda del riquadro "COT: speculatori e commerciali" con la (i): come si legge e cosa dicono i numeri
  function legCoti(){if(!SK||!S.ind.coti||!(O.cotc&&O.cotc.length))return "";
   const info=EN?`<b>How to read it</b><br>Blue line: speculators' net position (Non Commercial). Grey line: commercials' net position (Commercial, who hedge the risk). Both in % of open contracts, updated each Friday with the COT report.<br><b>Dots</b>: green = speculators cross above commercials, red = below.<br><b>What it tells you</b>: the direction of positioning, not a signal. The cross comes together with the price move: since 2015, holding until the opposite cross, about 1 in 3 went the right way on currencies and commodities (49 markets).`
    :`<b>Come si legge</b><br>Linea azzurra: posizione netta degli speculatori (Non Commercial). Linea grigia: posizione netta dei commerciali (Commercial, chi copre il rischio). Entrambe in % dei contratti aperti, aggiornate a ogni report COT, il mercoled&igrave; e il venerd&igrave;.<br><b>Pallini</b>: verde = gli speculatori passano sopra i commerciali, rosso = sotto.<br><b>Cosa dice</b>: la direzione del posizionamento, non un segnale. L'incrocio arriva insieme al movimento del prezzo: dal 2015, tenendo fino all'incrocio opposto, circa 1 su 3 &egrave; andato a favore su valute e materie prime (49 mercati).`;
   return `<span class="lg-coti"><i class="lg-cnc"></i>${EN?"Speculators":"Speculatori"} <i class="lg-ccm"></i>${EN?"Commercials":"Commerciali"}<details class="info"><summary title="${EN?"How to read it":"Come si legge"}" aria-label="${EN?"How to read it":"Come si legge"}">i</summary><div>${info}</div></details></span>`;}
  function legSK(tf){return legRng()+legCoti()+(GIOR(tf)?`${NOCOT?"":FB()+FBC()}${CAL||NM?"":`<span><i class="lg-ev"></i>Notizie</span>`}`
    :`${NOCOT?"":FB()+FBC()}${CAL||NM?"":`<span><i class="lg-lev"></i>Notizie</span>`}`)+
   "";}   // MA 50 / MA 200: il colore e' gia' sui pulsanti degli indicatori (niente voce doppia in legenda)
  // v9.55 INDICATORI calcolati una volta sola su tutte le candele del timeframe (non solo su quelle visibili:
  //   la MA 200 della prima candela a schermo usa le 199 precedenti). RSI 14 e ATR 14 con la media di Wilder, come TradingView.
  // v9.57 + ATR in % con regime (percentile dell'ATR sulle 250 candele prima: sotto 25% calma, sopra 75% agitata),
  //   posizione COT per candela (O.cot: [[martedi', % open interest]], l'ultimo dato uscito prima della candela)
  function indicatori(tf){if(S.I[tf])return S.I[tf];const B=S.B[tf]||[],N=B.length,ma=n=>{const o=new Array(N).fill(null);let sm=0;
    for(let i=0;i<N;i++){sm+=B[i].c;if(i>=n)sm-=B[i-n].c;if(i>=n-1)o[i]=sm/n;}return o;};
   const rsi=new Array(N).fill(null);let ag=0,al=0;
   for(let i=1;i<N;i++){const d=B[i].c-B[i-1].c,u=Math.max(d,0),w=Math.max(-d,0);
    if(i<=14){ag+=u/14;al+=w/14;if(i<14)continue;}else{ag=(ag*13+u)/14;al=(al*13+w)/14;}
    rsi[i]=al==0?100:100-100/(1+ag/al);}
   const atr=new Array(N).fill(null),reg=new Array(N).fill(null);let tr=0;
   for(let i=1;i<N;i++){const x=B[i],pc=B[i-1].c,v=Math.max(x.h-x.l,Math.abs(x.h-pc),Math.abs(x.l-pc));
    if(i<=14){tr+=v/14;if(i<14)continue;}else tr=(tr*13+v)/14;atr[i]=x.c?tr/x.c*100:null;}
   for(let i=40;i<N;i++){if(atr[i]==null)continue;const w=atr.slice(Math.max(0,i-250),i).filter(v=>v!=null);if(w.length<30)continue;
    const sotto=w.filter(v=>v<atr[i]).length/w.length;reg[i]=sotto<.25?0:sotto>.75?2:1;}
   // v9.87 la posizione cambia il giorno VERO di uscita del report: di norma il venerdi', ma nelle settimane con una
   //   festivita' federale USA la CFTC pubblica il lunedi' dopo (es. Thanksgiving). Le date reali arrivano dal registro
   //   (D.reg.mon.cot, calcolate dal server con calendario.uscita_cot); senza registro resta il venerdi'.
   // v9.441 (Ya, 17/12/2026: "resti fisso a prescindere dal time frame") giorno a cui leggere il report per ogni candela:
   //   orarie e giornaliere = il loro giorno; SETTIMANALI e MENSILI = l'ULTIMO giorno della candela (il giorno prima della
   //   candela dopo; per l'ultima, oggi), cosi' la candela della settimana mostra il report uscito quella settimana e
   //   l'ultimo valore e' lo stesso di 1h, 4h e giornaliero (prima la settimanale restava al report precedente).
   const OGGI=new Date().toISOString().slice(0,10),FINE=i=>(tf=="w"||tf=="m")?(i<N-1?addGiorni(B[i+1].g,-1):OGGI):GIOR(tf)?B[i].g:new Date(B[i].t).toISOString().slice(0,10);
   const USC=MON&&MON.cot?MON.cot.map(t=>String(t).slice(0,10)).sort():[];
   const reale=v=>{if(!USC.length)return v;const mar=addGiorni(v,2);for(const u of USC)if(u>=mar&&u<=addGiorni(v,9))return u;return v;};   // v9.483 prima uscita da 2 giorni dopo il dato (lun->mer, mer->ven, mar->ven)
   const cot=new Array(N).fill(null),C=(O.cot||[]).map(x=>[reale(x[0]),x[1]]).sort((p,q)=>p[0]<q[0]?-1:1);
   // v9.799 dove i report mancano per piu' di 5 settimane (mercati sospesi negli anni 2000) la linea si interrompe: mai un valore vecchio trascinato
   const buco=(L,k,g0)=>k<L.length-1&&g0>addGiorni(L[k][0],40);
   if(C.length){let k=-1;for(let i=0;i<N;i++){const g0=FINE(i);
     while(k+1<C.length&&C[k+1][0]<=g0)k++;if(k>=0&&g0<=addGiorni(C[C.length-1][0],10)&&!buco(C,k,g0))cot[i]=C[k][1];}}
   // v9.91 COT INDEX (Ya, 29/11/2026: al posto dell'ATR, "ipercomprato / ipervenduto degli speculatori"): per ogni report,
   //   (posizione - minimo) / (massimo - minimo) x 100 sui report degli ultimi 3 anni (almeno 26 report, mezzo anno).
   //   0 = gli speculatori vendono come mai negli ultimi 3 anni, 100 = comprano come mai. Cambia il giorno di uscita.
   const CX=C.map(([d0,v],j)=>{const da=addGiorni(d0,-1096),w=[];for(let q=j;q>=0&&C[q][0]>=da;q--)w.push(C[q][1]);
    if(w.length<26)return [d0,null];const lo=Math.min(...w),hi=Math.max(...w);return [d0,hi>lo?(v-lo)/(hi-lo)*100:50];});
   const cotx=new Array(N).fill(null);
   if(CX.length){let k=-1;for(let i=0;i<N;i++){const g0=FINE(i);
     while(k+1<CX.length&&CX[k+1][0]<=g0)k++;if(k>=0&&g0<=addGiorni(CX[CX.length-1][0],10)&&!buco(CX,k,g0))cotx[i]=CX[k][1];}}
   // v9.124 SVOLTA CONFERMATA (studio del 01/12/2026, 27 mercati 2006-2026): il COT Index entra sopra 80 (o sotto 20) e
   //   entro 8 settimane una chiusura SETTIMANALE passa sotto (o sopra) la media delle ultime 10 chiusure settimanali.
   //   Segno sulla candela dell'ultimo giorno di quella settimana. Solo giornaliero (il COT e' settimanale).
   const sv=[];
   if(tf=="d"&&CX.length&&N>60){const sett=[];
    for(let i=0;i<N;i++){const w=addGiorni(B[i].g,-((new Date(B[i].g+"T12:00Z").getUTCDay()+6)%7));
     if(sett.length&&sett[sett.length-1].w==w)sett[sett.length-1].i=i;else sett.push({w,i});}
    let st0=null,att={},k=-1;
    for(let j=0;j<sett.length;j++){const x=sett[j],fine=B[x.i].g;
     while(k+1<CX.length&&CX[k+1][0]<=fine)k++;const v=k>=0?CX[k][1]:null;
     const z=v==null?null:v>=80?"max":v<=20?"min":null;if(z&&z!=st0)att[z]=j;st0=z;
     if(j<9)continue;let m=0;for(let q=j-9;q<=j;q++)m+=B[sett[q].i].c;m/=10;
     for(const t of Object.keys(att)){if(j-att[t]>8){delete att[t];continue;}
      if(t=="max"?B[x.i].c<m:B[x.i].c>m){sv.push({i:x.i,t});delete att[t];}}}}
   // v9.441 COT: SPECULATORI E COMMERCIALI (Ya, 17/12/2026: "resti fisso a prescindere dal cambio del time frame").
   //   Stessa mappatura della linea degli speculatori: a ogni candela, di QUALSIASI timeframe, l'ultimo report uscito
   //   (venerdi' dell'uscita, spostato dal registro se festivo) prima della data della candela. Il valore dipende solo
   //   dalla data, quindi e' identico su 1h, 4h, giornaliero e settimanale; l'incrocio cade sulla prima candela del
   //   report in cui (speculatori - commerciali) cambia segno. Solo lettura (studi/studio_incrocio_cot.py: non e' un segnale).
   const CC=(O.cotc||[]).map(x=>[reale(x[0]),x[1]]).sort((p,q)=>p[0]<q[0]?-1:1),cmc=new Array(N).fill(null),inc=[];
   if(CC.length&&C.length){const mc=new Map(CC),ult=C[C.length-1][0];let k=-1,kc=-1,seg=0,kv=-1;
    for(let i=0;i<N;i++){const g0=FINE(i);
     while(k+1<C.length&&C[k+1][0]<=g0)k++;while(kc+1<CC.length&&CC[kc+1][0]<=g0)kc++;
     if(kc<0||g0>addGiorni(ult,10)||buco(CC,kc,g0))continue;cmc[i]=CC[kc][1];
     if(k>=0&&k!=kv&&mc.has(C[k][0])){const d0=C[k][1]-mc.get(C[k][0]),sg=d0>0?1:d0<0?-1:0;
      if(sg&&seg&&sg!=seg)inc.push({i,v:sg});if(sg)seg=sg;kv=k;}}}
   return S.I[tf]={m50:ma(50),m200:ma(200),rsi,atr,reg,cot,cotx,sv,cmc,inc};}
  /* v9.401 ALGORITMO RANGE 5G (Ya, 14/12/2026: "chiamalo algoritmo, con la (i) semplice, su tutti i mercati").
     Dallo studio del libro di Millard (formula del libro corretta: il range cresce con la radice del tempo, non col tempo):
     per h = 1..5 giorni si prendono le variazioni REALI a h giorni delle ultime 1000 candele giornaliere (minimo 250)
     e se ne tengono il 5%, il 50% e il 95%: il prezzo di oggi moltiplicato per queste variazioni da' il bordo basso,
     il centro e il bordo alto dei prossimi h giorni. Verifica su 121 mercati (indici, azioni, forex, materie prime,
     crypto, ETF) dal 1960 al 2026, solo dati passati a ogni giorno: dentro l'86,6-92,6% delle volte (mediana 89,4%,
     atteso 90%). Script: studi/range5_test.py. rangeAlg() -> {r:[[h, basso, centro, alto] come RAPPORTI sul prezzo], n}.
     v9.401 (Ya: "la forchetta si deve adeguare al prezzo, non devo entrare in ritardo") i rapporti si calcolano dalla
     storia giornaliera, ma il ventaglio parte dall'ULTIMO PREZZO DISPONIBILE (rangeOra): tempo reale o giro dei 15
     minuti se c'e', altrimenti l'ultima candela del timeframe aperto. Ogni nuovo prezzo sposta subito tutto il ventaglio.
     DEBUG: F12 -> Console -> ebRange (ultimo calcolo) */
  // v9.403 TARATURA (studi/range5_fhs.py, 121 mercati): le variazioni passate a h giorni si dividono per la volatilita' del
  //   momento (media mobile esponenziale dei quadrati, lambda 0,94), si prendono i quantili 5-50-95% sugli ultimi 1000 giorni
  //   e si rimoltiplicano per la volatilita' di OGGI. Mercato agitato -> zona piu' larga, mercato calmo -> piu' stretta.
  //   Copertura: 88,5-90,4% su ogni mercato (prima 86,6-92,6%); dal 2024 minimo 86% (prima 74,5%: oro, argento, petrolio).
  //   cop = prova sulla storia di QUESTO strumento caricata nel grafico (solo dati passati, giorno per giorno).
  function rangeAlg(){const T=S.Bt&&S.Bt.d,B=T?T.B:S.B.d;if(!B||B.length<256)return null;
   const k=B.length+":"+B[B.length-1].t+":"+B[B.length-1].c;if(S.RNG&&S.RNG.k==k)return S.RNG;
   const c=B.map(x=>x.c),n=c.length,q=(a,p)=>a[Math.floor((a.length-1)*p)],L=.94,v=new Array(n).fill(null);
   {let s2=0,m=0;for(let i=1;i<Math.min(n,31);i++)if(c[i]>0&&c[i-1]>0){const r=Math.log(c[i]/c[i-1]);s2+=r*r;m++;}s2=m?s2/m:1e-8;
    for(let i=1;i<n;i++){if(c[i]>0&&c[i-1]>0){const r=Math.log(c[i]/c[i-1]);s2=L*s2+(1-L)*r*r;}v[i]=Math.sqrt(Math.max(s2,1e-12));}}
   const Z=h=>{const z=new Array(n).fill(null);for(let i=h+1;i<n;i++)if(c[i]>0&&c[i-h]>0&&v[i-h])z[i]=Math.log(c[i]/c[i-h])/v[i-h];return z;};
   const ZH=[null,Z(1),Z(2),Z(3),Z(4),Z(5)],f=[],vo=v[n-1];
   for(let h=1;h<=5;h++){const a=[];for(let i=Math.max(h+1,n-1000);i<n;i++)if(ZH[h][i]!=null)a.push(ZH[h][i]);
    a.sort((x,y)=>x-y);if(a.length<200)return null;f.push([h,Math.exp(q(a,.05)*vo),Math.exp(q(a,.5)*vo),Math.exp(q(a,.95)*vo)]);}
   let cop=null;{const z5=ZH[5],pa=Math.max(2,Math.ceil((n-260)/1500));let d=0,t=0,a0=null;
    for(let i=255;i<n-5;i+=pa){const a=[];for(let j=Math.max(6,i-1000);j<=i;j++)if(z5[j]!=null)a.push(z5[j]);if(a.length<200||!(c[i+5]>0)||!(c[i]>0))continue;
     a.sort((x,y)=>x-y);const fv=Math.log(c[i+5]/c[i]);d+=fv>=q(a,.05)*v[i]&&fv<=q(a,.95)*v[i]?1:0;t++;if(a0==null)a0=new Date(B[i].t).getUTCFullYear();}
    if(t>=100)cop={p:d/t*100,t,a:a0};}
   S.RNG={k,r:f,n:Math.min(1000,n-1),cop};
   console.log("[EdgeValor] Algoritmo Range 5G:",s[0],"rapporti a 5 giorni",f[4][1].toFixed(4),"-",f[4][3].toFixed(4),"vol giornaliera",(vo*100).toFixed(2)+"%",
    "| prova su questo strumento:",cop?cop.p.toFixed(1)+"% dentro su "+cop.t+" prove dal "+cop.a:"storia insufficiente");return S.RNG;}
  // ventaglio in prezzi dall'ultimo prezzo disponibile: {c prezzo di partenza, t ora del prezzo (ms), f:[[h,basso,centro,alto]], n}
  // v9.402 SCADENZA e VENTAGLIO FISSATO (Ya: "la sua durata da quando si verifica"; libro di Millard: la zona si calcola
  //   da un giorno preciso, giorno 1, e vale 5 giorni di borsa). scad5(t) = fine del 5o giorno di borsa dopo t: strumenti
  //   aperti anche sabato e domenica (cripto) contano i giorni di calendario, gli altri saltano il fine settimana.
  //   "Fissa" salva il ventaglio di quel momento (per strumento) e lo disegna fermo fino alla scadenza; quello vivo resta tenue.
  function scad5(t){const B=S.B.d||[],we=B.slice(-30).some(x=>{const g=new Date(x.t).getUTCDay();return g==0||g==6;});
   const d=new Date(t);let n=0;while(n<5){d.setDate(d.getDate()+1);const g=d.getDay();if(we||(g!=0&&g!=6))n++;}d.setHours(23,59,0,0);return d.getTime();}
  const FIXK="ebRngFix";
  // v9.402 (Ya: "selezionabile o deselezionabile") clic su "Range 5G" in legenda = nascondi / mostra, ricordato sul dispositivo
  const rngVis=()=>{try{return localStorage.getItem("ebRngVis")!=="0";}catch(_){return true;}};
  function rngFix(){try{const o=JSON.parse(localStorage.getItem(FIXK)||"{}")[s[0]];return o&&o.f&&o.c>0?o:null;}catch(_){return null;}}
  function rngFixSalva(o){try{const a=JSON.parse(localStorage.getItem(FIXK)||"{}");if(o)a[s[0]]=o;else delete a[s[0]];localStorage.setItem(FIXK,JSON.stringify(a));}catch(_){}
   console.log("[EdgeValor] Range 5G:",o?"ventaglio fissato da "+o.c+" fino a "+new Date(o.sc).toLocaleDateString():"ventaglio sbloccato",s[0]);}
  // v9.403 (Ya: "la proiezione sembra corta, non ha il timing di 5 giorni?") quante candele fanno un giorno di borsa
  //   sul timeframe aperto: giornaliero 1; orario / 4 ore = candele delle ultime 200 diviso i giorni distinti (borsa 7, futures 23, cripto 24)
  function candeleGiorno(tf){if(tf=="d")return 1;if(tf!="h"&&tf!="4h")return 0;const B=S.B[tf]||[];if(B.length<20)return 0;
   const u=B.slice(-200),gg=new Set(u.map(x=>new Date(x.t).toISOString().slice(0,10)));return Math.max(1,Math.round(u.length/Math.max(1,gg.size)));}
  function rangeOra(){const R=rangeAlg();if(!R)return null;const B=S.B[S.tf]||S.B.d,U=B&&B[B.length-1];if(!U)return null;
   const LV=S.vivo&&S.vivo.p>0&&S.vivo.t*1000>=U.t-864e5?S.vivo:null,P=LV?LV.p:U.c,t=LV?LV.t*1000:U.t;
   const o={c:P,t,sc:scad5(t),n:R.n,cop:R.cop,vec:Date.now()-t>4*864e5,f:R.r.map(([h,a,m,b])=>[h,P*a,P*m,P*b])};window.ebRange=o;return o;}
  // v9.165 LIVELLI 55 GIORNI (Ya, 02/12/2026: "i livelli vanno mostrati comunque sul grafico a candele, serve un
  //   indicatore, non si capisce dove bisogna entrare"): massimo e minimo delle 55 sedute PRECEDENTI (canale di Donchian;
  //   sulle crypto e' la regola che ha retto alla verifica: 321 operazioni). Sempre dalle candele giornaliere, anche
  //   quando si guarda l'orario o il 4 ore. Ritorna {up, dn} allineati alle candele giornaliere mostrate (S.B.d) e i livelli
  //   di oggi {su, giu} (le 55 sedute chiuse prima di oggi). Senza candele giornaliere (o meno di 57) -> null.
  function livelli(){const T=S.Bt&&S.Bt.d,B=T?T.B:S.B.d,off=T?T.k:0;if(!B||B.length<57)return null;
   const k=B.length+":"+B[B.length-1].t+":"+off;if(S.L55&&S.L55.k==k)return S.L55;
   const N=B.length,up=[],dn=[];let su=null,giu=null;
   for(let i=55;i<=N;i++){let h=-Infinity,l=Infinity;for(let j=i-55;j<i;j++){if(B[j].h>h)h=B[j].h;if(B[j].l<l)l=B[j].l;}
    if(i<N){if(i>=off){up[i-off]=h;dn[i-off]=l;}}else{su=h;giu=l;}}
   return S.L55={k,up,dn,su,giu};}
  const DUR=()=>S.tf=="4h"?144e5:36e5;                          // v9.124 durata di una candela intraday (1 ora o 4 ore)
  const addGiorni=(g0,n)=>new Date(Date.parse(g0+"T12:00Z")+n*864e5).toISOString().slice(0,10);
  // v9.57 CORRELAZIONE a 60 sedute (solo giornaliero) con il dollaro (ETF UUP) e l'S&P 500, sui rendimenti giornalieri
  //   dei giorni presenti in tutte e due le serie. Le due serie si scaricano solo quando l'indicatore e' acceso.
  const RIF=[["usd","UUP.US","Dollaro"],["spx","GSPC.INDX","S&P 500"]];
  function correlazioni(){if(S.COR!==undefined||S.CORc)return;if(!S.B.d||!S.B.d.length)return;S.CORc=true;
   // v9.136 calcolo su TUTTE le candele del file (anche quelle tolte a sinistra), poi si taglia: la correlazione parte
   //   dalla prima candela a schermo invece che 40 sedute dopo
   Promise.all(RIF.map(r=>r[1]==s[0]?Promise.resolve(null):tutta(r[1]))).then(L=>{const T=(S.Bt||{}).d,B=T?T.B:S.B.d,K=T?T.k:0,N=B.length,out={};
    RIF.forEach(([k],j)=>{const d=L[j];if(!d){out[k]=null;return;}const M=new Map(d.map(r=>[r[0],r[4]])),c=new Array(N).fill(null),xs=[],ys=[];
     for(let i=1;i<N;i++){const a=M.get(B[i].g),b=M.get(B[i-1].g);
      if(a&&b&&B[i-1].c){xs.push(B[i].c/B[i-1].c-1);ys.push(a/b-1);}else{c[i]=c[i-1];continue;}   // giorno senza dato: resta l'ultimo valore
      if(xs.length>60){xs.shift();ys.shift();}
      if(xs.length>=40){const n=xs.length,mx=xs.reduce((p,q)=>p+q,0)/n,my=ys.reduce((p,q)=>p+q,0)/n;let sxy=0,sxx=0,syy=0;
       for(let t=0;t<n;t++){const u=xs[t]-mx,v=ys[t]-my;sxy+=u*v;sxx+=u*u;syy+=v*v;}c[i]=sxx&&syy?sxy/Math.sqrt(sxx*syy):null;}}
     out[k]=c.slice(K);});
    S.COR=out;S.CORc=false;ridisegna();}).catch(()=>{S.COR=null;S.CORc=false;});}
  // v9.169 DOLLARO (DXY) allineato alle candele giornaliere mostrate (giorni senza dato, es. weekend crypto: ultimo valore)
  function dxyGrafico(){if(S.DXY!==undefined||S.DXYc||!S.B.d||!S.B.d.length)return;S.DXYc=true;
   dxyDati().then(X=>{if(!X){S.DXY=null;S.DXYc=false;return;}const idx=new Map(X.g.map((g,i)=>[g,i])),B=S.B.d,e=[],hi=[],lo=[];let u=-1;
    for(let i=0;i<B.length;i++){const j=idx.get(B[i].g);if(j!=null)u=j;e.push(u>=0?X.e[u]:null);hi.push(u>=0?X.hi[u]:null);lo.push(u>=0?X.lo[u]:null);}
    const L=dxyVivo(X);if(L&&B.length){let k=B.length-1;while(k>0&&B[k].g>L.g)k--;if(B[k].g==L.g||k==B.length-1){e[k]=L.e;hi[k]=L.hi;lo[k]=L.lo;}}
    S.DXY={e,hi,lo};S.DXYc=false;ridisegna();}).catch(()=>{S.DXY=null;S.DXYc=false;});
   // v9.172 a ogni giro live (~15 minuti) il DXY di oggi si ricalcola (una sola volta per grafico il collegamento)
   if(!S.DXYl){S.DXYl=1;const r=()=>{if(!box.isConnected){removeEventListener("eb-live",r);return;}S.DXY=undefined;if(S.ind.dxy)ridisegna();};addEventListener("eb-live",r);}}
  // v9.118 MENU INDICATORI (Ya, 01/12/2026: "un'icona Indicatori, al clic appare cosa aggiungere o togliere, come
  //   TradingView"): un solo pulsante con il numero di indicatori accesi; il pannello elenca indicatori (interruttore)
  //   e filtri delle notizie. Si chiude con un clic fuori, con Esc o di nuovo sul pulsante. Gli stessi pulsanti
  //   [data-i] di prima: la logica degli indicatori non cambia.
  if(SK){const bI=W0.querySelector(".vfc-indb"),pop=W0.querySelector(".vfc-pop");
   const chiudiP=()=>{if(pop.hidden)return;pop.hidden=true;bI.setAttribute("aria-expanded","false");bI.classList.remove("on");};
   bI.onclick=e=>{e.stopPropagation();if(!pop.hidden){chiudiP();return;}pop.hidden=false;bI.setAttribute("aria-expanded","true");bI.classList.add("on");tecFin(true);};
   pop.addEventListener("click",e=>e.stopPropagation());
   const fuoriP=e=>{if(!W0.isConnected){document.removeEventListener("pointerdown",fuoriP,true);removeEventListener("keydown",escP);return;}
    if(!pop.hidden&&(e.target===pop||(!pop.contains(e.target)&&!bI.contains(e.target))))chiudiP();};
   const escP=e=>{if(e.key=="Escape"&&!pop.hidden){chiudiP();e.stopPropagation();}};
   document.addEventListener("pointerdown",fuoriP,true);addEventListener("keydown",escP,true);}
  // v9.125 PANNELLO IMPOSTAZIONI (ingranaggio): stesso comportamento del menu Indicatori (clic fuori o Esc chiude)
  function applicaGS(){const st=W0.style,v=(k,x)=>x?st.setProperty(k,x):st.removeProperty(k);
   v("--cs-su",GS.su);v("--cs-giu",GS.giu);v("--cs-bg",GSF[GS.sfondo]||"");v("--cs-grid",GS.gcol);v("--cs-x",GS.xcol);
   const c=W0.classList;c.toggle("gs-nocorpo",!GS.corpo);c.toggle("gs-bordi",GS.bordi);c.toggle("gs-noombre",!GS.ombre);c.toggle("gs-noh",!GS.gh);
   c.toggle("gs-nov",!GS.gv);c.toggle("gs-noohlc",GS.ohlc===false);c.toggle("gs-noprezzo",!GS.prezzo);c.toggle("gs-grad",GS.grad);c.toggle("gs-sf",!!GSF[GS.sfondo]||GS.grad);
   ["continua","tratteggio","punti"].forEach(t=>{c.toggle("gs-g-"+t,GS.gst==t);c.toggle("gs-x-"+t,GS.xst==t);});}
  // v9.213 PROFILI DEL GRAFICO (Ya, 05/12/2026: "un salvataggio profilo con nome, proprio come TradingView"): un profilo
  //   = indicatori accesi, notizie, fasce degli speculatori e impostazioni del grafico (colori, griglia, tipo). Si salva
  //   nel proprio account (tabella grafici_profili, al massimo 20): lo stesso profilo si ritrova su telefono e PC.
  //   v9.229 con i disegni dello strumento aperto (vedi pfDati). Applicare un profilo riapre il grafico con quelle scelte.
  const PF=window.__ebPF||(window.__ebPF={lista:null,msg:""});
  const pfDb=(p,o)=>!IDEA&&window.ebAccount&&ebAccount.db?ebAccount.db(p,o):Promise.reject(new Error(IDEA?"vista dell'idea":"senza account"));
  const escA=x=>esc(x).replace(/"/g,"&quot;");   // per gli attributi HTML
  // v9.254 CAUSA del profilo che "spariva" o diventava "aggressivo": grafico e Portafogli usavano la stessa chiave
  //   "ebProfilo" (scegliere un portafoglio cancellava il nome del profilo del grafico). Ora il grafico ha la sua chiave;
  //   una volta sola si recupera il vecchio nome, se non e' quello di un portafoglio.
  try{if(localStorage.getItem("ebProfiloGrafico")==null){const v=localStorage.getItem("ebProfilo");
   if(v&&!["conservativo","moderato","aggressivo"].includes(v))localStorage.setItem("ebProfiloGrafico",v);}}catch(_){}
  const pfAttivo=()=>{try{return localStorage.getItem("ebProfiloGrafico")||"";}catch(_){return "";}};
  // v9.230 (Ya, 05/12/2026: "salvataggio come TradingView: quello che ho scelto deve restare nel profilo") ogni modifica
  //   (indicatori, notizie, fasce, impostazioni, fuso, disegni) aggiorna da sola il profilo attivo nell'account, 2,5 secondi
  //   dopo l'ultima. Solo aggiornamento (PATCH): un profilo eliminato su un altro dispositivo non rinasce.
  // v9.231 (Ya: "se si spegne il computer o arriva una chiamata non devo perdere nulla") pfAuto(true) salva subito: si usa
  //   quando la pagina si nasconde o si chiude. Un salvataggio non riuscito resta "da fare" e si riprova ogni minuto.
  function pfAuto(subito){const nome=pfAttivo();if(IDEA||!nome||!window.ebAccount||!ebAccount.db)return;
   if(subito&&!PF.daFare)return;clearTimeout(PF.auto);PF.daFare=true;
   const via=()=>{PF.daFare=false;pfDb("grafici_profili?nome=eq."+encodeURIComponent(nome),{method:"PATCH",h:{Prefer:"return=minimal"},body:JSON.stringify({dati:pfDati(),aggiornato:new Date().toISOString()})}).then(()=>pfSalvato()).catch(()=>{PF.daFare=true;});};
   if(subito)via();else{PF.auto=setTimeout(via,2500);pfInCorso();}}
  function pfEtichetta(){const b=W0.querySelector(".vfc-pfn span");if(b)b.textContent=pfAttivo()||"Profilo";}
  // v9.246 (Ya, 05/12/2026: "al clic si salva e lo mostra con un movimento leggero, senza rumore") spunta verde "Salvato"
  //   sul pulsante per 1,6 secondi, dopo il salvataggio a mano e dopo quello automatico
  // v9.246 (Ya: "devo vedere qualcosa che appare e scompare, non ingombrante") durante l'attesa del salvataggio automatico
  //   il pulsante dice "Salvataggio…", poi "Salvato" con la spunta verde, poi torna il nome del profilo
  // v9.254 stati sul gruppo (.vfc-pfw): l'icona gira/si spunta, il testo sta sul nome
  function pfInCorso(){const b=W0.querySelector(".vfc-pfw");if(!b||!b.isConnected)return;const sp=b.querySelector(".vfc-pfn span");
   clearTimeout(PF.tok);b.classList.remove("ok");b.classList.add("sv");if(sp)sp.textContent=typeof T=="function"?T("Salvataggio…"):"Salvataggio…";}
  function pfSalvato(){try{localStorage.setItem("ebProfiloT",String(Date.now()));}catch(_){}const b=W0.querySelector(".vfc-pfw");if(!b||!b.isConnected)return;const sp=b.querySelector(".vfc-pfn span");
   clearTimeout(PF.tok);b.classList.remove("sv");b.classList.add("ok");if(sp)sp.textContent=typeof T=="function"?T("Salvato"):"Salvato";
   PF.tok=setTimeout(()=>{b.classList.remove("ok");pfEtichetta();},1600);}
  const pfCarica=()=>pfDb("grafici_profili?select=id,nome,dati,aggiornato&order=nome").then(r=>{PF.lista=Array.isArray(r)?r:[];}).catch(()=>{PF.lista=PF.lista||[];});
  // v9.229 (Ya: "il profilo con nome deve salvare anche l'area disegno") il profilo porta con se' i disegni dello
  //   strumento aperto (se stanno nel limite del profilo); applicandolo tornano su quello strumento, anche nell'account
  const pfDati=()=>{const d={v:2,tec:S.tec.map(t=>Object.assign({},t,{v:Object.assign({},t.v)})),ind:Object.assign({},S.ind),nf:Object.assign({},S.nf),fasce:Object.assign({},FBS),gs:Object.assign({},GS),fuso:fusoScelto()};
   const dis={s:s[0],d:DIS.slice()};if(JSON.stringify(dis).length<15000)d.dis=dis;return d;};
  function profiliHTML(){if(!window.ebAccount||!ebAccount.db)return "";const L=PF.lista,att=pfAttivo();
   return `<div class="vfc-pt">I tuoi profili</div><div class="gs-pf">${L==null?`<span class="gs-pfv">Carico…</span>`:L.length?L.map(p=>`<span class="gs-pfc${p.nome==att?" on":""}"><button type="button" data-pf="${p.id}" title="Applica questo profilo">${esc(p.nome)}</button><button type="button" class="gs-pfx${PF.conf==p.id?" conf":""}" data-pfx="${p.id}" title="${PF.conf==p.id?"Tocca di nuovo per eliminare":"Elimina"}" aria-label="Elimina il profilo ${escA(p.nome)}">×</button></span>`).join(""):`<span class="gs-pfv">Nessun profilo salvato</span>`}</div>
    <div class="gs-pfn"><input type="text" maxlength="40" autocomplete="off" placeholder="Nome del profilo" aria-label="Nome del profilo" value="${escA(PF.bozza||"")}"><button type="button" data-pfs>Salva</button></div>${PF.msg?`<small class="gs-pfm">${esc(PF.msg)}</small>`:""}`;}
  function pfApplica(p){const d=p&&p.dati;if(!d)return;
   try{if(d.ind)localStorage.setItem("ebInd2",JSON.stringify(d.ind));if(d.ind||d.tec)localStorage.setItem("ebTec1",JSON.stringify({l:Array.isArray(d.tec)?d.tec:[]}));if(d.nf)localStorage.setItem("ebNot2",JSON.stringify(d.nf));
    if(d.fasce)localStorage.setItem("ebFasce2",JSON.stringify(d.fasce));if(d.gs)localStorage.setItem("ebGraf",JSON.stringify(d.gs));localStorage.setItem("ebProfiloGrafico",p.nome);localStorage.setItem("ebProfiloT",String(Date.parse(p.aggiornato||"")||Date.now()));
    if(typeof d.fuso=="string"){if(d.fuso)localStorage.setItem("ebFuso",d.fuso);else localStorage.removeItem("ebFuso");formatiFuso();}}catch(_){}
   // disegni del profilo: nel browser subito (segnati "da inviare"), poi nell'account; il grafico riaperto li ritrova
   if(d.dis&&d.dis.s&&Array.isArray(d.dis.d)){const sy=d.dis.s,ora=Date.now();
    try{localStorage.setItem("ebDis:"+sy,JSON.stringify(d.dis.d));localStorage.setItem("ebDisT:"+sy,String(ora));localStorage.setItem("ebDisP:"+sy,"1");}catch(_){}
    pfDb("grafici_disegni?on_conflict=utente,simbolo",{method:"POST",h:{Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({simbolo:sy,dati:d.dis.d,aggiornato:new Date(ora).toISOString()})})
     .then(()=>{try{if(localStorage.getItem("ebDis:"+sy)===JSON.stringify(d.dis.d))localStorage.removeItem("ebDisP:"+sy);}catch(_){}}).catch(()=>{});}
   PF.msg="";if(window.TV&&TV.spec&&typeof apriGrafico=="function")apriGrafico(TV.spec);}
  // v9.213/v9.254 profili: applica / elimina (due tocchi) / salva con nome (stesso nome = aggiorna); rid = ridisegna il menu
  function pfGestisci(b,rid){
    if(b.dataset.pf){pfApplica((PF.lista||[]).find(p=>p.id==b.dataset.pf));return;}
    if(b.dataset.pfx){const id=+b.dataset.pfx;if(PF.conf!=id){PF.conf=id;PF.msg="Tocca di nuovo × per eliminare";rid();clearTimeout(PF.tc);PF.tc=setTimeout(()=>{PF.conf=null;PF.msg="";rid();},3000);return;}
     PF.conf=null;const era=(PF.lista||[]).find(p=>p.id==id);PF.lista=(PF.lista||[]).filter(p=>p.id!=id);PF.msg="Profilo eliminato";
     try{if(era&&era.nome==pfAttivo())localStorage.removeItem("ebProfiloGrafico");}catch(_){}pfEtichetta();rid();
     pfDb("grafici_profili?id=eq."+id,{method:"DELETE",h:{Prefer:"return=minimal"}}).catch(()=>pfCarica().then(rid));return;}
    if("pfs" in b.dataset){const inp=W0.querySelector(".vfc-pfp").querySelector(".gs-pfn input"),nome=(inp.value||"").trim().slice(0,40);
     if(!nome){PF.msg="Scrivi un nome per il profilo";rid();W0.querySelector(".vfc-pfp").querySelector(".gs-pfn input").focus();return;}
     b.disabled=true;PF.bozza="";
     pfDb("grafici_profili?on_conflict=utente,nome",{method:"POST",h:{Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({nome,dati:pfDati(),aggiornato:new Date().toISOString()})})
      .then(()=>{try{localStorage.setItem("ebProfiloGrafico",nome);localStorage.setItem("ebProfiloT",String(Date.now()));}catch(_){}const nd=DIS.length;
       PF.msg="Profilo «"+nome+"» salvato"+(!nd?"":JSON.stringify({s:s[0],d:DIS}).length<15000?" con "+(nd==1?"1 disegno":nd+" disegni"):" senza disegni (troppi)");return pfCarica();})
      .catch(err=>{PF.msg=/23514|limite/.test(String(err&&err.message||err))||(PF.lista||[]).length>=20?"Limite di 20 profili raggiunto":"Non salvato: riprova tra poco";})
      .then(()=>{pfEtichetta();rid();});return;}
   return false;}
  function pannelloGS(){const sw=(k,lista)=>`<div class="gs-sws">${lista.map(x=>`<button type="button" class="gs-c${(GS[k]||"")==x?" on":""}" data-k="${k}" data-v="${x}" title="${x||"Predefinito"}" style="${x?"--c:"+x:""}"${x?"":' data-pred="1"'}></button>`).join("")}<label class="gs-cp" title="Altro colore"><input type="color" data-k="${k}" value="${GS[k]||"#26a69a"}"><span>+</span></label></div>`;
   const sws=(k,t)=>`<button type="button" class="gs-t${GS[k]?" on":""}" data-b="${k}"><span>${t}</span><i class="vfc-sw"></i></button>`;
   const chip=(k,lista)=>`<div class="gs-ch">${lista.map(([v,t])=>`<button type="button" class="${GS[k]==v?"on":""}" data-k="${k}" data-v="${v}">${t}</button>`).join("")}</div>`;
   const stili=[["continua","Continua"],["tratteggio","Tratteggio"],["punti","Punti"]];
   return `<div class="vfc-pt">Tema</div><div class="gs-ch">${Object.keys(GTEMI).map(t=>`<button type="button" data-tema="${t}" class="${GTEMI[t].su==GS.su&&GTEMI[t].giu==GS.giu?"on":""}">${t}</button>`).join("")}</div>
    <div class="vfc-pt">Tipo di grafico</div>${chip("tipo",[["candele","Candele"],["vuote","Candele vuote"],["barre","Barre"],["linea","Linea"],["area","Area"]])}
    <div class="vfc-pt">Candele</div><div class="gs-r"><span>Rialzo</span>${sw("su",GCOL.slice(0,6))}</div><div class="gs-r"><span>Ribasso</span>${sw("giu",[""].concat(GCOL.slice(6)))}</div>
    ${sws("corpo","Corpo")}${sws("bordi","Bordi")}${sws("ombre","Ombre")}${sws("prec","Colore sulla chiusura precedente")}
    <div class="vfc-pt">Sfondo</div>${chip("sfondo",[["pred","Predefinito"],["nero","Nero"],["notte","Notte"],["blu","Blu"],["grafite","Grafite"]])}${sws("grad","Sfumatura")}
    <div class="vfc-pt">Griglia</div>${sws("gh","Linee orizzontali")}${sws("gv","Linee verticali")}<div class="gs-r"><span>Colore</span>${sw("gcol",["","#2a3550","#3d4a66","#5d606b","#1f6f6a","#4a3d66"])}</div>${chip("gst",[["","Predefinita"]].concat(stili))}
    <div class="vfc-pt">Mirino</div><div class="gs-r"><span>Colore</span>${sw("xcol",["","#d1d4dc","#2962ff","#ffb300","#2ec4b6","#f23645"])}</div>${chip("xst",stili)}
    <div class="vfc-pt">Scala e testo</div>${sws("prezzo","Linea dell'ultimo prezzo")}${matchMedia("(max-width:640px)").matches?"":sws("ohlc","Prezzi della candela in alto")}${sws("fil","Nome dello strumento sullo sfondo")}
    ${(()=>{// v9.359 (Ya, 11/12/2026: "sembra buggato, non funzionante"): il ripristino funzionava, ma se le impostazioni erano
     //   gia' quelle predefinite il clic non cambiava nulla e sembrava rotto. Ora: gia' predefinite = pulsante spento con
     //   la scritta che lo dice; dopo il ripristino = "Ripristinate" con la spunta per 1,6 secondi (GS_OK).
     const pred=Object.keys(GS0).every(k=>GS[k]===GS0[k]);
     return GS_OK>Date.now()?`<button type="button" class="gs-reset ok" disabled><i aria-hidden="true">&#10003;</i> <span>Impostazioni ripristinate</span></button>`
      :pred?`<button type="button" class="gs-reset" disabled>Impostazioni già predefinite</button>`
      :`<button type="button" class="gs-reset">Ripristina predefinite</button>`;})()}`;}
  if(SK){const bS=W0.querySelector(".vfc-setb"),pS=W0.querySelector(".vfc-setp");
   // v9.254 (Ya, 05/12/2026: "il grafico deve aprirsi gia' salvato, il profilo deve vedersi, non nell'ingranaggio")
   //   [icona salva] = salva subito il profilo attivo; [nome ▾] = menu dei profili (applica, elimina, salva con nome).
   //   All'apertura del grafico: se nel browser non c'e' un profilo valido si applica quello aggiornato per ultimo
   //   nell'account; se il profilo attivo e' piu' recente nell'account (salvato da un altro dispositivo) si riapplica.
   {const bP=W0.querySelector(".vfc-pfb"),bN=W0.querySelector(".vfc-pfn"),pP=W0.querySelector(".vfc-pfp");
    if(bP&&bN&&pP){pfEtichetta();
     const disegnaM=()=>{pP.innerHTML=profiliHTML();};
     const chiudiM=()=>{if(pP.hidden)return;pP.hidden=true;bN.setAttribute("aria-expanded","false");bN.classList.remove("on");};
     const apriM=()=>{disegnaM();pP.hidden=false;bN.setAttribute("aria-expanded","true");bN.classList.add("on");W0.querySelector(".vfc-setb")&&W0.querySelector(".vfc-setb").classList.contains("on")&&W0.querySelector(".vfc-setb").click();
      if(window.ebAccount&&ebAccount.db)pfCarica().then(()=>{if(!pP.hidden)disegnaM();});
      if(!PF.lista||!PF.lista.length)setTimeout(()=>{const i=pP.querySelector(".gs-pfn input");if(i&&!matchMedia("(pointer:coarse)").matches)i.focus();},60);};
     bN.onclick=e=>{e.stopPropagation();if(!pP.hidden){chiudiM();return;}apriM();};
     bP.onclick=e=>{e.stopPropagation();
      if(!(pfAttivo()&&window.ebAccount&&ebAccount.db)){apriM();return;}   // senza profilo: si apre il menu per crearne uno
      const nome=pfAttivo();clearTimeout(PF.auto);PF.daFare=false;bP.disabled=true;pfInCorso();
      pfDb("grafici_profili?nome=eq."+encodeURIComponent(nome),{method:"PATCH",h:{Prefer:"return=minimal"},body:JSON.stringify({dati:pfDati(),aggiornato:new Date().toISOString()})})
       .then(()=>pfSalvato()).catch(()=>{PF.daFare=true;pfEtichetta();}).finally(()=>{bP.disabled=false;});};
     pP.addEventListener("click",e=>{e.stopPropagation();const b=e.target.closest("button");if(b)pfGestisci(b,disegnaM);});
     pP.addEventListener("input",e=>{if(e.target.closest(".gs-pfn"))PF.bozza=e.target.value;});
     pP.addEventListener("keydown",e=>{if(e.key=="Enter"&&e.target.closest(".gs-pfn")){e.preventDefault();const b=pP.querySelector("[data-pfs]");b&&b.click();}e.stopPropagation();});
     const fuoriM=e=>{if(!W0.isConnected){document.removeEventListener("pointerdown",fuoriM,true);return;}if(!pP.hidden&&!pP.contains(e.target)&&!bN.contains(e.target))chiudiM();};
     document.addEventListener("pointerdown",fuoriM,true);addEventListener("keydown",e=>{if(e.key=="Escape"&&!pP.hidden){chiudiM();e.stopPropagation();}},true);
     if(window.ebAccount&&ebAccount.db&&!PF.allineato)pfCarica().then(()=>{const L=PF.lista||[];if(!W0.isConnected)return;
      PF.allineato=true;setTimeout(()=>{PF.allineato=false;},30000);   // un solo allineamento per apertura (niente cicli)
      if(!L.length){if(pfAttivo()){try{localStorage.removeItem("ebProfiloGrafico");}catch(_){}pfEtichetta();}return;}
      const att=L.find(x=>x.nome==pfAttivo());let t0=0;try{t0=+localStorage.getItem("ebProfiloT")||0;}catch(_){}
      if(!att){pfApplica([...L].sort((a,b)=>(Date.parse(b.aggiornato||"")||0)-(Date.parse(a.aggiornato||"")||0))[0]);return;}
      if(!PF.daFare&&(Date.parse(att.aggiornato||"")||0)>t0+5000)pfApplica(att);else pfEtichetta();});}}
   const disegnaP=()=>{const t=pS.scrollTop;pS.innerHTML=pannelloGS();pS.scrollTop=t;};
   const cambia=()=>{salvaGS();applicaGS();disegnaP();ridisegna();};
   const chiudiS=()=>{if(pS.hidden)return;pS.hidden=true;bS.setAttribute("aria-expanded","false");bS.classList.remove("on");};
   bS.onclick=e=>{e.stopPropagation();if(!pS.hidden){chiudiS();return;}
    {const pI=W0.querySelector(".vfc-pop:not(.vfc-setp)");if(pI&&!pI.hidden){pI.hidden=true;const bI=W0.querySelector(".vfc-indb");if(bI){bI.classList.remove("on");bI.setAttribute("aria-expanded","false");}}}
    PF.msg="";disegnaP();pS.hidden=false;bS.setAttribute("aria-expanded","true");bS.classList.add("on");
    // v9.359 il pannello resta dentro lo schermo: se esce a destra si sposta a sinistra (sotto i 641 px e' gia' a tutta larghezza)
    pS.style.left="";if(innerWidth>640){const r=pS.getBoundingClientRect(),d=r.right-(innerWidth-8);if(d>0)pS.style.left=-Math.min(d,Math.max(0,r.left-8))+"px";}
    if(window.ebAccount&&ebAccount.db)pfCarica().then(()=>{if(!pS.hidden)disegnaP();});};
   pS.addEventListener("click",e=>{e.stopPropagation();const b=e.target.closest("button");if(!b)return;
    if(b.dataset.tema){Object.assign(GS,GTEMI[b.dataset.tema]);}
    else if(b.dataset.b)GS[b.dataset.b]=!GS[b.dataset.b];
    else if(b.dataset.k)GS[b.dataset.k]=b.dataset.v;
    else if(b.classList.contains("gs-reset")){GS=Object.assign({},GS0);GS_OK=Date.now()+1600;console.log("[EdgeValor] grafico: impostazioni ripristinate");
     setTimeout(()=>{if(!pS.hidden)disegnaP();},1700);}
    else return;
    if(!GS.corpo&&!GS.bordi&&GS.tipo!="linea"&&GS.tipo!="area")GS.bordi=true;   // senza corpo restano i bordi: la candela non sparisce
    cambia();});
   pS.addEventListener("input",e=>{const i=e.target;if(i.closest(".gs-pfn")){PF.bozza=i.value;return;}if(i.type=="color"&&i.dataset.k){GS[i.dataset.k]=i.value;salvaGS();applicaGS();ridisegna();}});
   pS.addEventListener("change",e=>{if(e.target.type=="color")disegnaP();});
   pS.addEventListener("keydown",e=>{if(e.key=="Enter"&&e.target.closest(".gs-pfn")){e.preventDefault();const b=pS.querySelector("[data-pfs]");b&&b.click();}e.stopPropagation();});
   const fuoriS=e=>{if(!W0.isConnected){document.removeEventListener("pointerdown",fuoriS,true);return;}
    if(!pS.hidden&&!pS.contains(e.target)&&!bS.contains(e.target))chiudiS();};
   document.addEventListener("pointerdown",fuoriS,true);addEventListener("keydown",e=>{if(e.key=="Escape"&&!pS.hidden){chiudiS();e.stopPropagation();}},true);
   // aprendo il menu Indicatori si chiude il pannello impostazioni
   {const bI=W0.querySelector(".vfc-indb");if(bI)bI.addEventListener("click",()=>chiudiS());}
   applicaGS();}
  if(SK&&!ADM()){W0.querySelectorAll('[data-i="liv"],[data-i="dxy"]').forEach(b=>b.hidden=true);S.ind.liv=false;S.ind.dxy=false;}   // v9.165 livelli: per ora solo il fondatore
  if(SK){const aggiorna=()=>{W0.querySelectorAll("[data-i]").forEach(b=>{b.classList.toggle("on",!!S.ind[b.dataset.i]);b.setAttribute("aria-pressed",!!S.ind[b.dataset.i]);});
    const n=[...W0.querySelectorAll("[data-i]")].filter(b=>!b.hidden&&S.ind[b.dataset.i]).length+tecQui().length,em=W0.querySelector(".vfc-indn");if(em)em.textContent=n||"";};tecAgg=aggiorna;
   aggiorna();
   // v9.57 TELEFONO: al massimo 2 riquadri sotto le candele; accendendone un terzo si spegne quello acceso da piu' tempo
   S.ord=["cotx","coti","rsi","cor","dxy"].filter(k=>S.ind[k]).concat(S.tec.filter(t=>t.vis&&EB_IND.per[t.id].dove=="sotto").map(t=>"t:"+t.u));
   tecLim(box.clientWidth||innerWidth);   // anche all'apertura da telefono
   aggiorna();
   W0.querySelectorAll("[data-i]").forEach(b=>b.onclick=e=>{e.stopPropagation();const k=b.dataset.i;S.ind[k]=!S.ind[k];
    if(["cotx","coti","rsi","cor","dxy"].includes(k)){S.ord=S.ord.filter(x=>x!=k);if(S.ind[k])S.ord.push(k);
     tecLim(g.clientWidth);}
    // v9.403 acceso il Range 5G: la vista lascia a destra lo spazio dei 5 giorni (solo se non hai spostato o ingrandito a mano)
    // v9.407 (Ya, 15/12/2026: "l'ho inserito su un'azione e non e' apparso") se la vista era spostata a mano il ventaglio
    //   restava fuori schermo, e se era stato nascosto dalla legenda restava nascosto: accendendolo si vede SEMPRE
    if(k=="rng"&&S.ind.rng){try{localStorage.setItem("ebRngVis","1");}catch(_){}
     if(S.B[S.tf]){S.v[S.tf]=vistaIniziale(S.tf);S.man=null;S.yz=1;S.yo=0;}console.log("[EdgeValor] Range 5G acceso: vista con i 5 giorni a destra");}
    aggiorna();tecLeg();tecFin();
    try{localStorage.setItem("ebInd2",JSON.stringify(S.ind));}catch(_){}pfAuto();leg.innerHTML=legSK(S.tf);ridisegna();});
   // il pulsante COT si nasconde se per lo strumento non c'e' la serie del COT
   if(!(O.cot&&O.cot.length)){W0.querySelectorAll('[data-i="cot"],[data-i="cotx"],[data-i="svolta"]').forEach(b=>b.hidden=true);S.ind.cot=false;S.ind.cotx=false;S.ind.svolta=false;}
   // v9.441 senza i Commercial (crypto senza report legacy, azioni) niente "COT: speculatori e commerciali"
   if(!(O.cot&&O.cot.length&&O.cotc&&O.cotc.length)){W0.querySelectorAll('[data-i="coti"]').forEach(b=>b.hidden=true);S.ind.coti=false;}
   aggiorna();tecAvvia();
   // v9.799 la storia dei fondi prima del 2020 arriva dopo il grafico: si aggiunge ai dati e si ridisegna sul posto (vista e
   //   zoom restano dove sono). Gli indicatori sui fondi coprono cosi' tutti gli anni del prezzo, in ogni timeframe.
   if(O.storia&&O.cot&&O.cot.length)O.storia().then(x=>{if(x&&x.cot&&x.cot.length>O.cot.length)storiaFondi(x);}).catch(e=>console.warn("[EdgeValor] grafico: storia dei fondi",e));}
  // ===== v9.382 INDICATORI TECNICI: serie, etichette, elenco sul grafico, finestra =====
  // FLUSSO: 1) S.tec (scelte) -> 2) tecSerie (calcolo, in memoria finche' candele e valori non cambiano) -> 3) disegna
  //   (sopra le candele o riquadro sotto) -> 4) elenco sul grafico (tecLeg) e finestra (tecFin) leggono lo stesso S.tec.
  // DEBUG (F12): ebCandele.tec() = scelte e ultimo valore di ogni indicatore
  // serie di un indicatore sul timeframe: calcolata su TUTTE le candele (anche quelle tagliate a sinistra), poi allineata a quelle a schermo
  // v9.482 "Bitcoin e dollaro": la serie del dollaro arriva una volta (dxyDati) e il valore di oggi a ogni giro live
  function tecDollaro(){if(S.DLc)return;S.DLc=1;
   const carica=()=>dxyDati().then(X=>{if(!X)return;const g=X.g.slice(),v=X.v.slice(),L=dxyOra();
     if(L){if(g[g.length-1]==L.g)v[v.length-1]=L.v;else if(L.g>g[g.length-1]){g.push(L.g);v.push(L.v);}}
     EB_IND.dollaro({g,v});S.TC={};console.log("[EdgeValor] Bitcoin e dollaro: serie del dollaro pronta,",g.length,"sedute dal",g[0]);ridisegna();}).catch(e=>console.warn("[EdgeValor] Bitcoin e dollaro:",e));
   carica();const r=()=>{if(!box.isConnected){removeEventListener("eb-live",r);return;}carica();};addEventListener("eb-live",r);}
  // v9.483 Strategy: dichiarazioni alla SEC lette ogni sera (azioni/strategy_btc.json), caricate una volta sola
  function tecStrategy(){if(S.STc)return;S.STc=1;
   fetch("../azioni/strategy_btc.json?t="+Math.floor(Date.now()/36e5)).then(r=>r.ok?r.json():null).then(x=>{if(!x||!x.p||!x.p.length){console.warn("[EdgeValor] Strategy: file vuoto");return;}
     EB_IND.strategy(x);S.TC={};console.log("[EdgeValor] Strategy:",x.p.length,"dichiarazioni dal",x.p[0][0],"ultima",x.p[x.p.length-1][0],"letto il",x.agg);ridisegna();}).catch(e=>{S.STc=0;console.warn("[EdgeValor] Strategy:",e);});}
  // v9.503 Sharpe, Sortino e Calmar: valori giornalieri del server (azioni/btc_rischio.json), caricati una volta sola
  function tecRischio(){if(S.RKc)return;S.RKc=1;
   fetch("../azioni/btc_rischio.json?t="+Math.floor(Date.now()/36e5)).then(r=>r.ok?r.json():null).then(x=>{if(!x||!x.d||!x.d.length){console.warn("[EdgeValor] Sharpe/Sortino/Calmar: file vuoto");return;}
     EB_IND.rischio(x);S.TC={};const u=x.d[x.d.length-1];console.log("[EdgeValor] Sharpe/Sortino/Calmar:",x.d.length,"giorni dal",x.d[0][0],"ultimo",u[0],"Sharpe",u[1],"Sortino",u[2],"Calmar",u[3]);ridisegna();}).catch(e=>{S.RKc=0;console.warn("[EdgeValor] Sharpe/Sortino/Calmar:",e);});}
  function tecSerie(t,tf){if(!TEC_OK)return null;if(EB_IND.per[t.id].btc&&!BTC_OC())return null;if(EB_IND.per[t.id].azioni&&!AZI_D())return null;if(t.id=="btcusd")tecDollaro();if(t.id=="strcosto"||t.id=="stracq")tecStrategy();if(t.id=="rischio")tecRischio();const cur=S.B[tf]||[],n=cur.length;if(!n)return null;const bt=S.Bt&&S.Bt[tf],k=bt?bt.k:0;
   const key=tf+"|"+t.id+"|"+JSON.stringify(t.v)+"|"+n+"|"+cur[n-1].c+"|"+k,M=S.TC||(S.TC={});if(M[t.u]&&M[t.u].key==key)return M[t.u].r;
   const F=k?bt.B.slice(0,k).concat(cur):cur,K={t:F.map(b=>b.t),o:F.map(b=>b.o),h:F.map(b=>b.h),l:F.map(b=>b.l),c:F.map(b=>b.c),v:F.some(b=>b.v>0)?F.map(b=>b.v!=null?b.v:null):null};
   if(TLB(t.id)){if(TLB(t.id).nd&&!GIOR(tf))return null;const x=tecExtra(t,F,k);if(x)Object.assign(K,x);if(!GIOR(tf))K.g=F.map(b=>giornoDi(b.t));}
   const r0=EB_IND.calcola(t.id,K,Object.assign({},t.v,tecAncora(t,F)));let r=null;if(r0){r={};for(const x in r0)r[x]=Array.isArray(r0[x])&&x!="livelli"?(k?r0[x].slice(k):r0[x]):r0[x];}
    // v9.533 Darvas: box e operazioni hanno gli indici della storia lunga + candele del grafico, qui tornano sugli indici del grafico
    if(r&&k&&r0.box){const sp=o=>Object.assign({},o,...["a","k","b","i","u"].filter(z=>o[z]!=null).map(z=>({[z]:o[z]-k})));r.box=r0.box.filter(o=>o.b>=k).map(sp);r.op=r0.op.filter(o=>o.u==null||o.u>=k).map(sp);}
   if(r&&k&&r0.salti)r.salti=r0.salti.filter(o=>o.u==null||o.u>=k).map(o=>Object.assign({},o,{i:o.i-k,u:o.u==null?null:o.u-k}));
   else if(!r&&!EB_IND.per[t.id].vol&&!TLB(t.id))console.warn("[EdgeValor] indicatore senza valori:",t.id,tf,n);
   if(r&&EB_IND.per[t.id].btc&&M[t.u+"|log"]!=tf){M[t.u+"|log"]=tf;const a=EB_IND.per[t.id].linee[0],u=r[a]&&r[a][n-1];console.log("[EdgeValor] indicatore on-chain",t.id,tf,"candele",n,"ultimo valore",u);}
   M[t.u]={key,r};return r;}
  function tecVol(){const B=S.B[S.tf]||[];return B.some(b=>b.v>0);}
  // v9.388 VWAP: da dove parte. Ancorato = scelta dell'utente (inizio anno, ultimi conti, massimo o minimo a 52 settimane,
  //   inizio del grafico); di sessione = riparte a ogni giorno (solo grafici intraday). F = tutte le candele del timeframe.
  function tecAncora(t,F){const n=F.length;if(!n)return {};
   if(t.id=="vwaps"){const s=[];let g0="";F.forEach((b,i)=>{const g=giornoDi(b.t);if(g!=g0){s.push(i);g0=g;}});return {sess:s};}
   if(t.id!="vwap")return {};const a=(t.v||{}).ancora||"inizio anno";let da=0;
   if(a=="inizio anno"){const y=new Date(F[n-1].t).getUTCFullYear();da=F.findIndex(b=>new Date(b.t).getUTCFullYear()==y);}
   else if(a=="ultimi conti"&&O.cal){const c=(CAL||[]).filter(e=>e.t<=Date.now()&&e.a!=null).pop();if(c){const g=giornoDi(c.t);da=F.findIndex(b=>(b.g||giornoDi(b.t))>=g);}}
   else if(a=="massimo a 52 settimane"||a=="minimo a 52 settimane"){const mx=a[0]=="m"&&a[1]=="a",z=Math.max(0,n-(S.tf=="w"?52:S.tf=="m"?12:252));let j=z;
    for(let i=z;i<n;i++)if(mx?F[i].h>F[j].h:F[i].l<F[j].l)j=i;da=j;}
   if(!(da>=0))da=0;console.debug("[EdgeValor] VWAP ancorato:",a,"candela",da,"di",n);return {da};}
  // valore scritto: 0-100 senza decimali, variazioni in %, volumi abbreviati, il resto come i prezzi
  function tecV(t,v){const id=t.id,lb=TLB(id);if(id=="rischio")return fx(v,2);
   if(lb&&EB_IND.per[id].dove=="sotto"){const a=Math.abs(v);if(lb.u=="%")return fx(v,lb.d!=null?lb.d:1)+"%";if(lb.d!=null)return fx(v,lb.d);return a>=1e9?fx(v/1e9,1)+" Mld":a>=1e6?fx(v/1e6,1)+" Mln":a>=1e4?fx(v/1e3,0)+" K":fx(v,a>=100?0:a>=10?1:a>=.1?2:a>=.001?4:6);}if(["rsi","stocastico","stochrsi","mfi","williams","cci","adx"].includes(id))return fx(v,0);if(id=="stracq")return (v>0?"+":"")+fx(v,0)+" BTC";if(id=="roc"||id=="btcusd")return (v>0?"+":"")+fx(v,1)+"%";if(id=="sinewave"||id=="mvrvmom"||id=="puell")return fx(v,2);if(id=="mvrvgg")return fx(v,0);if(id=="dpo"){const a=Math.abs(v);return (v>0?"+":"")+fx(v,a>=1?2:a>=.01?4:5);}   // v9.430 distanza dalla media, col segno
   if(id=="volume"||id=="obv"){const a=Math.abs(v);return a>=1e9?fx(v/1e9,1)+" Mld":a>=1e6?fx(v/1e6,1)+" Mln":a>=1e3?fx(v/1e3,0)+" K":fx(v,0);}return fmt(v);}
  // etichetta corta: "MA 50", "EMA 20", "RSI 14", "MACD 12 · 26 · 9"
  function tecEt(t){const d=EB_IND.per[t.id],v=t.v||{};if(t.id=="sinewave"){const R=tecSerie(t,S.tf),c=R&&R.ciclo?R.ciclo.filter(x=>x!=null).pop():null;return "Sinewave"+(c?" · "+T("ciclo","cycle")+" "+Math.round(c):"");}   // v9.432 ciclo dominante misurato adesso
   if(t.id=="mm")return ({semplice:"MA",esponenziale:"EMA",ponderata:"WMA"}[v.tipo]||"MA")+" "+v.n;
   if(t.id=="vwap")return "VWAP "+(v.ancora||"inizio anno");
   if(t.id=="stochrsi")return "Stoch RSI "+v.n;   // v9.537 soglie e fascia restano nel pannello
   if(t.id=="darvas")return "Darvas "+(+v.alt).toLocaleString(EB_LOC,{maximumFractionDigits:1})+"%";   // v9.533 l'altezza massima del box e' il valore che conta   // v9.388 l'ancora nel nome: "VWAP inizio anno"
   if(d.tuo)return v.n||d.nome;   // v9.700 nome scelto dall'utente
   const nn=d.par.filter(p=>!p.scelte&&!(t.id=="rsi"&&p.k!="n")).map(p=>(+v[p.k]).toLocaleString(EB_LOC,{maximumFractionDigits:3}));return (TEC_BR[t.id]||d.nome)+(nn.length?" "+nn.join(" · "):"");}
  // valori scelti in una riga: "14 · ipervenduto 30 · ipercomprato 70", "20 · 2"; senza valori resta la descrizione
  function tecPar(t){const d=EB_IND.per[t.id],v=t.v||{},n=x=>typeof x=="number"?x.toLocaleString(EB_LOC,{maximumFractionDigits:3}):x;if(t.id=="rsi")return `${v.n} · ipervenduto ${v.basso} · ipercomprato ${v.alto}`;
   return d.par.map(p=>n(v[p.k])).join(" · ")||TEC_D[t.id]||"";}
  // riquadri sotto le candele: al massimo 2 da telefono e 4 su schermi larghi; oltre, quello acceso da piu' tempo si nasconde
  function tecLim(w){const lim=w<600?2:4;while(S.ord.length>lim){const k=S.ord.shift();if(k[1]==":"){const t=S.tec.find(z=>"t:"+z.u==k);if(t)t.vis=false;}else S.ind[k]=false;}}
  const PIENO=()=>EB_LANG=="en"?"At most "+TEC_MAX+" indicators on the chart: remove one to add another.":"Massimo "+TEC_MAX+" indicatori sul grafico: togline uno per aggiungerne un altro.";
  function tecCambia(){tecSalva();tecAgg();tecLeg();tecFin();try{pfAuto();}catch(_){}ridisegna();}
  function tecAggiungi(id){const d=EB_IND.per[id];if(!d)return;if(tecQui().length>=TEC_MAX){S.fin.msg=PIENO();tecFin();return;}
   if(!d.multi&&S.tec.some(t=>t.id==id))return;const t=tecNuovo(id,id=="darvas"&&ORA_CC.has(s[0])?DV_CC:undefined);S.tec.push(t);if(d.dove=="sotto"){S.ord.push("t:"+t.u);tecLim(g.clientWidth||innerWidth);}S.fin.msg="";
   console.info("[EdgeValor] indicatore aggiunto:",id,JSON.stringify(t.v));tecCambia();}
  // v9.700 mette un indicatore con i suoi valori: usata dall'elenco "I tuoi" e dall'Agente (window.ebCandele.metti). Torna "pieno" se non c'e' posto
  function tecMetti(id,v){const d=EB_IND.per[id];if(!d)return false;const gia=d.multi?S.tec.find(t=>t.id==id&&stessi(id,t.v,EB_IND.valori(id,v))):S.tec.find(t=>t.id==id);
   if(gia){gia.v=EB_IND.valori(id,Object.assign({},gia.v,v));gia.vis=true;if(d.dove=="sotto"&&!S.ord.includes("t:"+gia.u))S.ord.push("t:"+gia.u);}
   else{if(tecQui().length>=TEC_MAX){S.fin.msg=PIENO();tecFin();return "pieno";}const t=tecNuovo(id,v);S.tec.push(t);if(d.dove=="sotto")S.ord.push("t:"+t.u);}
   tecLim(g.clientWidth||innerWidth);S.fin.msg="";console.info("[EdgeValor] indicatore messo sul grafico:",id,JSON.stringify(v));tecCambia();return true;}
  function tecTogli(u){S.tec=S.tec.filter(t=>t.u!=u);S.ord=S.ord.filter(k=>k!="t:"+u);if(S.TC)delete S.TC[u];if(S.fin.imp==u)S.fin.imp=null;S.fin.msg="";tecCambia();}
  function tecApri(u){const pop=W0.querySelector(".vfc-fin"),bI=W0.querySelector(".vfc-indb");if(!pop||!bI)return;S.fin.poi=u||null;if(pop.hidden)bI.click();else tecFin(true);}
  function tecChiudi(){const pop=W0.querySelector(".vfc-fin"),bI=W0.querySelector(".vfc-indb");if(pop&&bI&&!pop.hidden)bI.click();}
  // ELENCO SUL GRAFICO: una riga per indicatore acceso (occhio = nascondi, ruota = impostazioni, X = togli), "Comprimi" e "+ Indicatore"
  function tecLeg(){const TL=S.TL;if(!TL)return;const vecchi=[...W0.querySelectorAll(".vfc-fin [data-i]")].filter(b=>!b.hidden&&S.ind[b.dataset.i]).map(b=>({i:b.dataset.i,n:b.dataset.n}));
   const n=vecchi.length+tecQui().length;if(!n){TL.innerHTML="";TL.hidden=true;return;}TL.hidden=false;
   if(S.tecC){TL.innerHTML=`<button type="button" class="vfc-tlc" data-a="cmp" aria-expanded="false" title="Mostra gli indicatori" aria-label="Mostra gli indicatori">${ico("giu")}<span>${n}</span></button>`;return;}   // v9.383 (Ya: "meno rumore, bastano i segni") solo freccia e numero
   const B1=(a,t,k)=>`<button type="button" data-a="${a}" title="${t}" aria-label="${t}">${ico(k)}</button>`;
   // v9.408 Range 5G: occhio (mostra/nascondi) e lucchetto (Fissa/Sblocca) come gli altri indicatori
   const rgB=()=>{const vi=rngVis(),F=rngFix();return B1("rgv",vi?"Nascondi":"Mostra",vi?"occhio":"occhiono")+
     `<button type="button" data-a="rgfx" class="${F?"on":""}" title="${F?"Sblocca il ventaglio":"Fissa il ventaglio a questo prezzo per 5 giorni di borsa"}" aria-label="${F?"Sblocca il ventaglio":"Fissa il ventaglio"}" aria-pressed="${!!F}">${ico(F?"lucchetto":"lucchettoap")}</button>`;};
   S.nasc.forEach(k=>{if(!S.ind[k])S.nasc.delete(k);});   // tolto dal grafico: la prossima volta riparte visibile
   TL.innerHTML=vecchi.map(v=>{const na=S.nasc.has(v.i);return `<div class="vfc-tlr${(v.i=="rng"&&!rngVis())||na?" off":""}" data-vi="${v.i}"><i class="vfc-dot"></i><b>${v.n}</b>${v.i=="rng"?rgB():B1("vio",na?"Mostra":"Nascondi",na?"occhiono":"occhio")}${B1("via","Togli dal grafico","x")}</div>`;}).join("")+
    tecQui().map(t=>`<div class="vfc-tlr${t.vis?"":" off"}" data-u="${t.u}"><i class="vfc-dot" style="background:${t.id=="supertrend"?"var(--b)":t.col}"></i><b>${esc(tecEt(t))}</b>${B1("occhio",t.vis?"Nascondi":"Mostra",t.vis?"occhio":"occhiono")}${B1("imp","Impostazioni","ruota")}${B1("via","Togli dal grafico","x")}</div>`).join("")+
    `<div class="vfc-tlp"><button type="button" class="vfc-tlc" data-a="cmp" aria-expanded="true" title="Comprimi l'elenco" aria-label="Comprimi l'elenco">${ico("su")}</button><button type="button" class="vfc-tla" data-a="agg" title="Aggiungi un indicatore" aria-label="Aggiungi un indicatore">${ico("piu")}</button></div>`;}
  // STATISTICA DELL'RSI sulle candele a schermo: ogni ingresso nella zona e' un caso; esito = variazione dopo 20 candele.
  //   Accanto il riferimento (una candela qualsiasi): senza quello il numero non dice se la zona conta davvero.
  // v9.432 STATISTICA DELLA SINEWAVE sul mercato aperto: ogni incrocio della linea gialla e' un caso; esito = variazione dopo
  //   mezzo ciclo (la meta' del ciclo misurato in quel momento). Riferimento: una candela qualsiasi, stesso orizzonte.
  //   Sui 73 mercati del terminale (giornaliero, 3 anni) i minimi di ciclo salgono 53,6 volte su 100 contro 54 di una
  //   candela qualsiasi: nessun vantaggio medio. Per questo la (i) mostra sempre il dato del mercato che si sta guardando.
  function tecStatSw(t){const B=S.B[S.tf]||[],R=tecSerie(t,S.tf);if(!R||!R.sine)return "";const N=B.length,S1=R.sine,L1=R.lead,C=R.ciclo;
   const med=a=>{const s=a.slice().sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2;},H=i=>Math.max(3,Math.round(C[i]/2));
   const su=[],giu=[],tutti=[];
   for(let i=1;i<N;i++){if(S1[i]==null||S1[i-1]==null||!(B[i].c>0))continue;const h=H(i);if(i+h>=N)break;const r=(B[i+h].c/B[i].c-1)*100;tutti.push(r);
    if(L1[i]>S1[i]&&L1[i-1]<=S1[i-1])su.push(r);if(L1[i]<S1[i]&&L1[i-1]>=S1[i-1])giu.push(r);}
   const esito=(a,verso)=>{const m=med(a),k=a.filter(x=>verso>0?x>0:x<0).length;return `<b>${k} su ${a.length} ${verso>0?"in rialzo":"in ribasso"}</b>, mediana <b class="${m>=0?"up":"down"}">${m>0?"+":""}${fx(m,1)}%</b>`;};
   const riga=(nome,a,v)=>`<span><b>${nome}</b> · ${a.length?`<i>${a.length} casi, dopo mezzo ciclo</i>: `+esito(a,v):"<i>nessun caso</i>"}</span>`;
   console.debug("[EdgeValor] statistica Sinewave",S.tf,"candele",N,"minimi",su.length,"massimi",giu.length);
   return `<b>Su questo grafico · ${TFN[S.tf]}, ${N} candele</b>${riga("Minimo di ciclo",su,1)}${riga("Massimo di ciclo",giu,-1)}`+
    (tutti.length?`<span class="rif"><i>Una candela qualsiasi</i>: ${esito(tutti,1)}</span>`:"")+`<span class="rif">Leggi le svolte insieme alla tendenza: da sola la Sinewave non dà un vantaggio stabile.</span>`;}
  // v9.478 lettura degli indicatori on-chain nella finestra delle impostazioni: stato di oggi + cosa ha fatto il prezzo
  //   sullo storico di QUESTO grafico nei due stati (si ricalcola da solo a ogni candela nuova) + esito del test.
  function tecStatOc(t){const B=S.B[S.tf]||[],R=tecSerie(t,S.tf),N=B.length;if(!R||N<50)return "";const f2=v=>fx(v,2),pc=v=>(v>0?"+":"")+fx(v,0)+"%";
   if(t.id=="btcusd"){const u=R.dollaro[N-1];if(u==null)return "";const z=u<=-t.v.s;
    return `<p class="vfc-fsn">Oggi: dollaro <b class="${u<0?"up":"down"}">${u>0?"+":""}${fx(u,1)}%</b> nelle ultime ${fx(t.v.n,0)} sedute${z?", <b class=\"up\">calo deciso</b>":u>=t.v.s?", in salita":""}. Il dollaro è ricostruito dai 5 cambi principali (stesso andamento dell'indice ufficiale) e si aggiorna dal vivo.</p><ul class="vfc-fsl"><li>Dollaro sceso oltre il 3% in 60 sedute, Bitcoin 90 giorni dopo: in rialzo <b>8 volte su 9</b> (2015-2020) e <b>4 volte su 5</b> (2021-oggi)</li></ul><p class="vfc-fsn">Il calo deciso del dollaro è la condizione che ha retto la verifica nei due periodi. Il dollaro in salita invece non ha dato una direzione stabile a Bitcoin: vale come contesto, non come segnale.</p>`;}
   if(t.id=="rischio"){const u=k=>R[k][N-1];if(u("sharpe")==null)return "";const sp=u("sharpe")>=0;
    return `<p class="vfc-fsn">Oggi: Sharpe <b class="${sp?"up":"down"}">${f2(u("sharpe"))}</b>, Sortino <b class="${u("sortino")>=0?"up":"down"}">${f2(u("sortino"))}</b>, Calmar <b class="${u("calmar")>=0?"up":"down"}">${f2(u("calmar"))}</b>. Nell'ultimo anno Bitcoin ha reso <b>${sp?"più":"meno"}</b> del Treasury a 10 anni per il rischio corso.</p><ul class="vfc-fsl"><li>Sharpe sceso sotto -1, 12 mesi dopo: prezzo in rialzo <b>3 volte su 3</b> (2011-2018) e <b>2 volte su 2</b> (2019-oggi)</li><li>Sharpe sopra 2: 12 mesi dopo in rialzo <b>7 volte su 10</b> (2011-2018) e <b>3 volte su 5</b> (2019-oggi), nessun vantaggio</li></ul><p class="vfc-fsn">Sharpe: rendimento oltre il Treasury diviso la volatilità. Sortino: diviso solo le oscillazioni in perdita. Calmar: diviso il drawdown massimo degli ultimi 4 anni. Pochi casi: vale come contesto.</p>`;}
   if(t.id=="strcosto"||t.id=="stracq"){const co=(R.costo||[])[N-1],c=B[N-1].c,pos=t.id=="stracq"?R.posseduti[N-1]:null;
    const oggi=t.id=="strcosto"?(co?`Oggi: prezzo medio di Strategy <b>${fmt(co)}</b>, il prezzo è <b class="${c<co?"down":"up"}">${c<co?"sotto":"sopra"}</b> del ${fx(Math.abs(c/co-1)*100,1)}%.`:""):(pos?`Strategy possiede <b>${fx(pos,0)} BTC</b>. Barra verde = Bitcoin comprati in quella candela, rossa = venduti.`:"");
    if(!oggi)return "";
    return `<p class="vfc-fsn">${oggi} Dati dalle dichiarazioni ufficiali alla SEC, aggiornati ogni sera.</p><ul class="vfc-fsl"><li>Dopo un acquisto di Strategy, Bitcoin 30 giorni dopo: in rialzo <b>5 volte su 10</b>, come in un giorno qualsiasi (107 acquisti dal 2020)</li><li>Prezzo sotto il prezzo medio di Strategy: <b>2 casi</b> chiusi dal 2020, troppo pochi per una statistica</li></ul><p class="vfc-fsn">Gli acquisti non hanno anticipato il prezzo: vale come contesto, non come segnale.</p>`;}
   if(t.id=="rpbande"){const re=R.realizzato[N-1],c=B[N-1].c;if(re==null)return "";const sotto=c<re;
    return `<p class="vfc-fsn">Oggi: prezzo realizzato <b>${fmt(re)}</b>, il prezzo è <b class="${sotto?"down":"up"}">${sotto?"sotto":"sopra"}</b> del ${fx(Math.abs(c/re-1)*100,1)}%. Fasce: ${fmt(R.caro[N-1])} e ${fmt(R.moltocaro[N-1])}.</p><ul class="vfc-fsl"><li>Prezzo sceso sotto il prezzo realizzato, 12 mesi dopo: in rialzo <b>4 volte su 5</b> (2012-2018) e <b>2 volte su 2</b> (2019-oggi)</li></ul><p class="vfc-fsn">È la zona che ha retto la verifica in tutti e due i periodi; dentro quei 12 mesi il drawdown mediano è stato -34% nel primo periodo. Le fasce alte nel periodo recente non hanno retto (sopra 2,4: in rialzo 4 volte su 8): valgono come riferimento del ciclo.</p>`;}
   if(t.id=="puell"){const u=R.puell[N-1];if(u==null)return "";const z=u<=t.v.basso?"bassa":u>=t.v.alto?"alta":"";
    return `<p class="vfc-fsn">Oggi: Puell <b>${f2(u)}</b>${z?`, <b class="${z=="bassa"?"up":"down"}">zona ${z}</b>`:", tra le due zone"}. Sotto ${fx(t.v.basso,1)} i minatori incassano meno della metà della loro media a un anno.</p><ul class="vfc-fsl"><li>Puell sceso sotto 0,5, 12 mesi dopo: prezzo in rialzo <b>4 volte su 5</b> (2012-2018) e <b>3 volte su 4</b> (2019-oggi)</li></ul><p class="vfc-fsn">La zona bassa ha retto la verifica nei due periodi. La zona alta no: dopo un Puell sopra 2 o sopra 3 il prezzo a 12 mesi è stato più spesso in rialzo, quindi vale solo come riferimento.</p>`;}
   if(t.id=="mvrvgg"){const u=k=>R[k][N-1],r=(k,so)=>`<li>Sopra ${fx(so,1)}: <b>${u(k)==null?"–":fx(u(k),0)+" giorni"}</b></li>`;
    return `<p class="vfc-fsn">Conta i giorni di fila con l'MVRV sopra ogni soglia: il conteggio torna a zero il giorno in cui l'MVRV scende sotto.</p><ul class="vfc-fsl">${r("sopra1",t.v.a)+r("sopra2",t.v.b)+r("sopra3",t.v.c)}</ul><p class="vfc-fsn">Le serie lunghe sopra la soglia più alta sono state solo 5 dal 2012: troppo poche per una statistica, vale come contesto del ciclo.</p>`;}
   const I=R.istogramma,u=I[N-1];if(u==null)return "";let gg=1;for(let i=N-2;i>=0&&I[i]!=null&&(I[i]>=0)==(u>=0);i--)gg++;
   let a=0,na=0,b=0,nb=0;for(let i=0;i<N-1;i++){if(I[i]==null||!(B[i].c>0))continue;const r=Math.log(B[i+1].c/B[i].c);if(I[i]>=0){a+=r;na++;}else{b+=r;nb++;}}
   const anno=365.25*864e5/Math.max(36e5,(B[N-1].t-B[0].t)/(N-1)),an=(s,n)=>n>=30?pc((Math.exp(s/n*anno)-1)*100):null,A=an(a,na),Bq=an(b,nb);
   return `<p class="vfc-fsn">Oggi: MVRV <b>${f2(R.mvrv[N-1])}</b>, <b class="${u>=0?"up":"down"}">${u>=0?"sopra":"sotto"} la media</b> (${f2(R.media[N-1])}) da ${fx(gg,0)} ${gg==1?"candela":"candele"}.</p>`+
    (A&&Bq?`<ul class="vfc-fsl"><li>Sopra la media: prezzo <b>${A}</b> l'anno (${fx(na,0)} candele)</li><li>Sotto la media: prezzo <b>${Bq}</b> l'anno (${fx(nb,0)} candele)</li></ul><p class="vfc-fsn">Sullo storico di questo grafico. Nel test dal 2012 (studio 2012-2018, verifica 2019-oggi) entrare il primo giorno sopra la media e uscire dopo 3 giorni di fila sotto ha reso circa quanto tenere sempre, con drawdown massimo -56% invece di -77% nella verifica. I 4 anni di forte ribasso su 4 sono passati quasi tutti sotto la media.</p>`:"");}
  // v9.533 BOX DI DARVAS nella finestra delle impostazioni: cosa succede adesso (posizione con il suo stop, box in corso
  //   con il livello d'acquisto o il motivo per cui non vale) + le operazioni chiuse su QUESTO grafico, confrontate con
  //   una candela qualsiasi tenuta per lo stesso numero di candele. Si ricalcola da solo a ogni candela nuova.
  // v9.608 SALTI DI APERTURA nella finestra delle impostazioni: il salto aperto di oggi, la storia di QUESTO titolo e lo studio
  function tecStatSl(t){const B=S.B.d||[],R=tecSerie(t,"d"),N=B.length;if(!R||!R.salti||N<80)return "";
   const gg=i=>new Date(B[i].t).toLocaleDateString(EB_LOC,{day:"numeric",month:"short"}),pc=x=>(x>0?"+":x<0?"−":"")+fx(Math.abs(x),1)+"%";
   const ap=R.salti.filter(o=>o.u==null&&o.p!=null&&o.i>=0).slice(-2).reverse(),fin=R.salti.filter(o=>o.i<=N-21),ch=fin.filter(o=>o.u!=null&&o.u-o.i<20);
   const oggi=ap.length?ap.map(o=>`Salto del ${gg(o.i)} (<b class="${o.s>0?"up":"down"}">${pc(o.s)}</b>) ancora aperto: si chiude a <b>${fmt(o.liv)}</b>. In casi simili è successo <b>${Math.round(o.p/10)} ${Math.round(o.p/10)==1?"volta":"volte"} su 10</b> nelle 20 sedute dopo.`).join("<br>"):"Oggi nessun salto aperto nelle ultime 40 sedute.";
   console.debug("[EdgeValor] salti di apertura: candele",N,"salti",R.salti.length,"aperti",ap.length,"chiusi entro 20",ch.length+"/"+fin.length);
   return `<span>${oggi}</span>`+(fin.length?`<b>Su questo titolo · ${fin.length} salti da ${fx(t.v.min,1)}% in su</b><span>Chiusi entro 20 sedute: <b>${ch.length} su ${fin.length}</b></span>${fin.length<10?`<span class="rif">Con pochi casi il dato conta poco.</span>`:""}`:"")+
    `<span class="rif">Misurato su ${fx(440207,0)} salti di ${fx(1934,0)} azioni dal 2010. Più il salto è grande rispetto al movimento normale del titolo, meno spesso si chiude.</span>`;}
  function tecStatDv(t){const B=S.B[S.tf]||[],R=tecSerie(t,S.tf),N=B.length,v=t.v||{};if(!R||!R.box||N<30)return "";
   const gg=i=>new Date(B[i].t).toLocaleDateString(EB_LOC,{day:"numeric",month:"short",year:"numeric"}),pc=x=>(x>0?"+":"")+fx(x,1)+"%",c=B[N-1].c;
   const med=a=>{const s=a.slice().sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2;};
   const ap=R.op.find(o=>o.u==null),u0=R.box.length&&R.box[R.box.length-1].e==""?R.box[R.box.length-1]:null,soloM=v.mass!="no",cur=u0&&(!soloM||u0.m)?u0:null,mx=Math.max(...B.slice(Math.max(0,N-252)).map(b=>b.h));let oggi="";
   if(ap){const st=R.stop[N-1];oggi=`Oggi: <b class="up">posizione aperta</b> dal ${gg(ap.i)} a ${fmt(ap.px)} (${pc((c/ap.px-1)*100)}). Stop a <b>${fmt(st)}</b>, ${fx((1-st/c)*100,1)}% sotto il prezzo.`;}
   else if(cur){const h=(cur.t/cur.f-1)*100,du=N-1-cur.a,perche=[];
    if(h>v.alt)perche.push(`altezza ${fx(h,1)}%, oltre il ${fx(v.alt,1)}%`);if(du<v.dur)perche.push(`valido tra ${fx(v.dur-du,0)} ${v.dur-du==1?"candela":"candele"}`);
    oggi=`Oggi: box tra <b>${fmt(cur.f)}</b> e <b>${fmt(cur.t)}</b> da ${fx(du,0)} candele.`+(perche.length?` Non vale per l'acquisto: ${perche.join(", ")}.`:` Acquisto sopra <b class="up">${fmt(cur.t)}</b>, stop iniziale <b>${fmt(Math.max(cur.f*0.999,cur.t*(1-v.perd/100)))}</b>.`);}
   else if(soloM&&c<mx*0.97)oggi=`Oggi: nessun box ai massimi, il prezzo è ${fx((1-c/mx)*100,1)}% sotto il massimo a 52 settimane (${fmt(mx)}).`;
   else oggi="Oggi: nessun box in corso, il prezzo cerca un nuovo massimo.";
   const ch=R.op.filter(o=>o.u!=null),vi=ch.filter(o=>o.r>0),pe=ch.filter(o=>o.r<=0),du=ch.map(o=>o.u-o.i),mv=a=>a.length?a.reduce((x,o)=>x+o.r,0)/a.length:0;
   console.debug("[EdgeValor] Darvas",S.tf,"candele",N,"box",R.box.length,"validi",R.box.filter(b=>b.ok).length,"operazioni chiuse",ch.length,"aperta",!!ap);
   let st="";if(ch.length){const D=Math.max(1,Math.round(med(du))),tu=[];for(let i=0;i+D<N;i++)if(B[i].c>0)tu.push((B[i+D].c/B[i].c-1)*100);
    const su=tu.filter(x=>x>0).length,tot=ch.reduce((x,o)=>x*(1+o.r/100),1);
    st=`<b>Su questo grafico · ${TFN[S.tf]}, ${N} candele</b><span><b>${vi.length} su ${ch.length}</b> operazioni chiuse in guadagno, in tutto <b class="${tot>=1?"up":"down"}">${pc((tot-1)*100)}</b></span>`+
     `<span>${[vi.length?`Guadagno medio <b class="up">${pc(mv(vi))}</b>`:"",pe.length?`perdita media <b class="down">${pc(mv(pe))}</b>`:"",`durata mediana ${fx(D,0)} candele`].filter(Boolean).join(", ").replace(/^p/,"P").replace(/^d/,"D")}</span>`+
     (tu.length?`<span class="rif"><i>Una candela qualsiasi</i>, tenuta ${fx(D,0)} candele: <b>${su} su ${tu.length}</b> in rialzo, mediana <b class="${med(tu)>=0?"up":"down"}">${pc(med(tu))}</b></span>`:"")+
     (ch.length<10?`<span class="rif">Con pochi casi il dato conta poco.</span>`:"");}
   else st=`<span class="rif">Su questo grafico nessuna operazione chiusa con questi valori.</span>`;
   const nota=ORA_CC.has(s[0])?"Su Bitcoin dal 2014, con box fino al 15% e 5 sedute: 3 su 4 operazioni in guadagno nel 2014-2019 e 5 su 10 dal 2020. Pochi casi: vale come metodo per decidere entrata e stop.":"Nel nostro test su 934 azioni dal 2005 il box da solo non batte un ingresso a caso: il valore sta nello stop sul fondo e nel tagliare presto le perdite.";
   return `<span>${oggi}</span>${st}<span class="rif">${nota}</span>`;}
  // v9.537 STOCHASTIC RSI (Basso) nella finestra delle impostazioni: stato di oggi, segnali su QUESTO grafico con l'uscita del
  //   libro (stop sull'estremo della candela d'ingresso, poi trascinato sul minimo/massimo della candela prima) e confronto
  //   con una candela qualsiasi; in fondo cosa ha detto lo studio per quel tipo di mercato (2 periodi separati).
  function tecStatSr(t){const B=S.B[S.tf]||[],R=tecSerie(t,S.tf),N=B.length,v=t.v||{};if(!R||!R.k||N<60)return "";
   const med=a=>{const s=a.slice().sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2;},pc=x=>(x>0?"+":"")+fx(x,1)+"%";
   const k=R.k[N-1],stato=k==null?"":k<v.basso?`, <b class="up">ipervenduto</b>`:k>v.alto?`, <b class="down">ipercomprato</b>`:"";
   let ul=-1;for(let i=N-1;i>=0&&ul<0;i--)if(R.sig[i])ul=i;
   const oggi=k==null?"":`Oggi: Stoch RSI <b>${fx(k,0)}</b>${stato}.`+(ul>=0?` Ultimo segnale: ${R.sig[ul]>0?"acquisto":"vendita"} del ${new Date(B[ul].t).toLocaleDateString(EB_LOC,{day:"numeric",month:"short",year:"numeric"})}.`:"");
   const op=[];for(let i=0;i<N;i++){const d=R.sig[i];if(!d)continue;const px=R.px[i];let st=d>0?B[i].l:B[i].h,u=null,pu=null;
    for(let j=i+1;j<N;j++){const x=B[j];if(d>0?x.l<=st:x.h>=st){u=j;pu=d>0?Math.min(x.o,st):Math.max(x.o,st);break;}st=d>0?Math.max(st,x.l):Math.min(st,x.h);}
    if(u!=null)op.push({d,r:d*(pu/px-1)*100,g:u-i});}
   console.debug("[EdgeValor] Stoch RSI",S.tf,"candele",N,"segnali chiusi",op.length);
   const riga=(nome,a)=>{if(!a.length)return `<span><b>${nome}</b> · <i>nessun caso</i></span>`;const vi=a.filter(o=>o.r>0).length,m=a.reduce((x,o)=>x+o.r,0)/a.length;   // media (come nello studio): molte piccole perdite e pochi guadagni piu' larghi
    return `<span><b>${nome}</b> · <b>${vi} su ${a.length}</b> in guadagno, media <b class="${m>=0?"up":"down"}">${(m>0?"+":"")+fx(m,2)}%</b> a operazione, durata mediana ${fx(med(a.map(o=>o.g)),0)} candele</span>`;};
   const D=op.length?Math.max(1,Math.round(med(op.map(o=>o.g)))):2,tu=[];for(let i=0;i+D<N;i++)if(B[i].c>0)tu.push((B[i+D].c/B[i].c-1)*100);
   const s0=String(s[0]||""),gr=/^(XAU|XAG|XPT|XPD)|^(GLD|SLV|CPER)\./.test(s0)?"met":/\.FOREX$/.test(s0)?"fx":/\.CC$/.test(s0)?"cc":/^(USO|BNO|UNG|UGA)\./.test(s0)?"en":O.d1||/\.(US|INDX)$/.test(s0)?"az":"";
   const nota={met:"Nello studio su oro, argento e rame i segnali hanno reso in media pochi decimi di punto in più di un ingresso a caso. Vantaggio piccolo, non si vede su ogni grafico (confronta le righe qui sopra): conta solo con costi bassi.",
    fx:"Nello studio su 28 cambi i segnali non hanno fatto meglio di un ingresso a caso: usalo come contesto, non come segnale.",
    az:"Nello studio su 915 azioni i segnali non hanno fatto meglio di un ingresso a caso: usalo come contesto, non come segnale.",
    en:"Su petrolio e gas il risultato è cambiato da un periodo all'altro: nessun vantaggio stabile.",
    cc:"Sulle cripto non è stato verificabile (mancavano massimi e minimi veri nello storico): vale come contesto."}[gr]||"";
   return `<span>${oggi}</span><b>Su questo grafico · ${TFN[S.tf]}, ${N} candele</b>${riga("Acquisti",op.filter(o=>o.d>0))}${riga("Vendite",op.filter(o=>o.d<0))}`+
    (tu.length&&op.length?(m=>`<span class="rif"><i>Una candela qualsiasi</i>, tenuta ${fx(D,0)} candele: <b>${tu.filter(x=>x>0).length} su ${tu.length}</b> in rialzo, media <b class="${m>=0?"up":"down"}">${(m>0?"+":"")+fx(m,2)}%</b></span>`)(tu.reduce((x,y)=>x+y,0)/tu.length):"")+
    (op.length&&op.length<10?`<span class="rif">Con pochi casi il dato conta poco.</span>`:"")+(nota?`<span class="rif">${nota}</span>`:"");}
  function tecStat(t){const B=S.B[S.tf]||[],R=tecSerie(t,S.tf);if(t.id=="sinewave")return tecStatSw(t);if(t.id=="darvas")return tecStatDv(t);if(t.id=="salti")return tecStatSl(t);if(t.id=="stochrsi")return tecStatSr(t);if(EB_IND.per[t.id].btc)return tecStatOc(t);if(!R||!R.rsi)return "";const r=R.rsi,N=B.length,H=20,es=i=>(B[i+H].c/B[i].c-1)*100;
   const med=a=>{const s=a.slice().sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2;};
   const casi=f=>{const o=[];for(let i=1;i+H<N;i++){if(r[i]==null||r[i-1]==null||!(B[i].c>0))continue;if(f(r[i])&&!f(r[i-1]))o.push(es(i));}return o;};
   const tutti=[];for(let i=0;i+H<N;i++)if(r[i]!=null&&B[i].c>0)tutti.push(es(i));
   const esito=a=>{const m=med(a),su=a.filter(x=>x>0).length;return `<b>${su} su ${a.length} in rialzo</b>, mediana <b class="${m>=0?"up":"down"}">${m>0?"+":""}${fx(m,1)}%</b>`;};
   const riga=(nome,a)=>`<span><b>${nome}</b> · ${a.length?`<i>${a.length==1?"1 caso":a.length+" casi"}, dopo ${H} candele</i>: `+esito(a):"<i>nessun caso</i>"}</span>`;
   const A=casi(v=>v<=t.v.basso),Z=casi(v=>v>=t.v.alto),pochi=(A.length&&A.length<10)||(Z.length&&Z.length<10);
   console.debug("[EdgeValor] statistica RSI",S.tf,"candele",N,"sotto",A.length,"sopra",Z.length,"riferimento",tutti.length);
   return `<b>Su questo grafico · ${TFN[S.tf]}, ${N} candele</b>${riga("RSI sotto "+t.v.basso,A)}${riga("RSI sopra "+t.v.alto,Z)}`+
    (tutti.length?`<span class="rif"><i>Una candela qualsiasi</i>: ${esito(tutti)}</span>`:"")+(pochi?`<span class="rif">Con pochi casi il dato conta poco.</span>`:"");}
  // valori scritti nel pannello delle impostazioni (riportati nei limiti da EB_IND.valori)
  function tecLeggi(fi,t){const v={};fi.querySelectorAll("[data-p]").forEach(el=>{v[el.dataset.p]=el.tagName=="SELECT"?el.value:parseFloat(String(el.value).replace(",","."));});
   const tf=fi.querySelector("[data-tf]"),tn=fi.querySelector("[data-tn]");if(tf){v.f=tf.value.trim();v.n=tn?tn.value.trim():"";v.d=t.v.d;}
   const o=EB_IND.valori(t.id,v);if(t.id=="macd"&&o.veloce>=o.lenta)o.lenta=Math.min(200,o.veloce+1);
   const c=fi.querySelector("[data-col].on"),z=fi.querySelector("[data-zone]");return {v:o,col:c?c.dataset.col:null,zone:z?z.classList.contains("on"):null};}
  function tecStatAgg(){const fi=W0.querySelector(".vfc-fi"),bx=fi&&fi.querySelector(".vfc-fst"),t=fi&&S.tec.find(z=>z.u==fi.dataset.u);if(!bx||!t)return;bx.innerHTML=tecStat({u:"__st",id:t.id,v:tecLeggi(fi,t).v});}
  function tecImpHTML(t){const d=EB_IND.per[t.id];return `<div class="vfc-fih"><button type="button" class="vfc-fbk" data-ind aria-label="Indietro" title="Indietro">${ico("indietro")}</button><div> <b>${esc(d.tuo?tecEt(t):d.nome)}</b><small>${esc(tecDs(d,t))}</small></div><button type="button" class="vfc-fx vfc-fx2" aria-label="Chiudi" title="Chiudi">${ico("x")}</button></div>
    <div class="vfc-fcm">${d.par.map(p=>`<label class="vfc-fr"><span>${p.nome}</span>${p.scelte?`<select data-p="${p.k}">${p.scelte.map(o=>`<option value="${o}"${t.v[p.k]==o?" selected":""}>${o[0].toUpperCase()+o.slice(1)}</option>`).join("")}</select>`:`<input type="number" inputmode="decimal" data-p="${p.k}" min="${p.min}" max="${p.max}" step="${p.passo}" value="${t.v[p.k]}">`}</label>`).join("")}
     ${d.tuo?`<label class="vfc-fr col"><span>${T("Nome","Name")}</span><input type="text" maxlength="48" data-tn value="${esc(t.v.n||"")}"></label><label class="vfc-fr col"><span>${T("Formula","Formula")}</span><textarea data-tf rows="5" maxlength="900" spellcheck="false" autocapitalize="off" autocorrect="off">${esc(t.v.f||"")}</textarea><em class="vfc-fre" hidden></em></label>`:""}
     ${d.lab&&/(^|;)(compra|vendi)=/.test(d.tuo?t.v.f:d.formula)?`<div class="vfc-fr"><span>${T("Frecce dei segnali","Signal arrows")}</span><button type="button" class="vfc-fz${t.zone!==false?" on":""}" data-zone role="switch" aria-checked="${t.zone!==false}" aria-label="${T("Frecce dei segnali","Signal arrows")}"><i></i></button></div>`:""}
     ${t.id=="rsi"||t.id=="puell"?`<div class="vfc-fr"><span>Segna le zone sul grafico</span><button type="button" class="vfc-fz${t.zone!==false?" on":""}" data-zone role="switch" aria-checked="${t.zone!==false}" aria-label="Segna le zone sul grafico"><i></i></button></div>`:""}
     ${t.id=="supertrend"||t.id=="mvrvgg"||t.id=="rpbande"?"":`<div class="vfc-fr"><span>Colore</span><span class="vfc-fco">${TEC_COL.map(c=>`<button type="button" data-col="${c}"${c==t.col?' class="on"':""} style="background:${c}" aria-label="Colore"></button>`).join("")}</span></div>`}
     ${t.id=="mvrvmom"?`<div class="vfc-fr"><span>Colora le candele sul ciclo</span><button type="button" class="vfc-fz${t.zone!==false?" on":""}" data-zone role="switch" aria-checked="${t.zone!==false}" aria-label="Colora le candele sul ciclo"><i></i></button></div>`:""}
     ${t.id=="rsi"||t.id=="sinewave"||t.id=="darvas"||t.id=="salti"||t.id=="stochrsi"||EB_IND.per[t.id].btc?`<div class="vfc-fst"></div>`:""}</div>
    <div class="vfc-fip"><button type="button" data-pred>Predefinite</button><button type="button" class="ok" data-ok>Applica</button></div>`;}
  // FINESTRA: categorie, ricerca, elenco (+ aggiunge, X toglie, ruota = impostazioni), pannello delle impostazioni
  function tecFin(apre){const pop=W0.querySelector(".vfc-fin");if(!pop||pop.hidden||!TEC_OK)return;const F=S.fin;
   if(apre){F.cat="Tutti";F.q="";F.msg="";F.imp=F.poi||null;F.poi=null;const inp=pop.querySelector(".vfc-fc input");if(inp)inp.value="";}
   if(F.imp&&!S.tec.some(t=>t.u==F.imp))F.imp=null;
   const hv=tecVol(),q=F.q.trim().toLowerCase(),ev=[...pop.querySelectorAll("[data-i]")],evD=ev.filter(b=>!b.hidden),haN=!pop.querySelector(".vfc-ptn").hidden;
   const CAT=["Tutti"].concat(tuoiSalvati().length||S.tec.some(t=>EB_IND.per[t.id].tuo)?["I tuoi"]:[],evD.length||LABV()?["EdgeValor"]:[],BTC_OC()?["Bitcoin on-chain"]:[],["Tendenza","Oscillatori","Volatilità"],hv?["Volume"]:[],LABV()?["Candele"]:[],haN?["Notizie"]:[]);if(!CAT.includes(F.cat))F.cat="Tutti";
   pop.querySelector(".vfc-fcat").innerHTML=CAT.map(c=>`<button type="button" data-cat="${c}"${F.cat==c?' class="on" aria-pressed="true"':' aria-pressed="false"'}>${c}</button>`).join("");
   const okc=c=>F.cat=="Tutti"||F.cat==c;let visti=0;
   ev.forEach(b=>b.classList.toggle("nq",!!q&&!(b.dataset.n||"").toLowerCase().includes(q)));
   const nE=okc("EdgeValor")?evD.filter(b=>!b.classList.contains("nq")).length:0;pop.querySelector('[data-g="EdgeValor"]').hidden=!nE;visti+=nE;
   let h="";
   for(const c of ["EdgeValor","Bitcoin on-chain","Tendenza","Oscillatori","Volatilità","Volume","Candele"]){if(!okc(c))continue;
    const L=EB_IND.catalogo.filter(d=>d.cat==c&&(!d.lab||LABV())&&!(d.lab&&d.lab.nd&&!GIOR(S.tf))&&!(d.lab&&(d.lab.serve||[]).includes("fondi")&&!(O.cot&&O.cot.length))&&(!d.azioni||AZI_D())&&(!d.btc||BTC_OC())&&(!d.vol||hv)&&(!d.intraday||!GIOR(S.tf))&&(!q||d.nome.toLowerCase().includes(q)||d.id.includes(q)||(TEC_SG[d.id]||"").toLowerCase().includes(q)||(d.lab&&((d.lab.al||"")+" "+(d.lab.sg||"")+" "+(d.nomi||[]).join(" ")).toLowerCase().includes(q))));if(!L.length)continue;visti+=L.length;
    h+=`<div class="vfc-fg"><div class="vfc-pt">${c}</div>`+L.map(d=>{const A=S.tec.filter(t=>t.id==d.id),sg=`<i class="vfc-tb">${tecSg(d)}</i>`;
      const riga=(t,sub)=>`<div class="vfc-tr on${sub?" figlio":""}${F.imp==t.u?" sel":""}" data-imp="${t.u}">${sub?`<i class="vfc-tb"><i class="vfc-dot" style="background:${t.col}"></i></i>`:sg}<span><b>${sub?esc(tecEt(t)):d.nome}</b>${sub?"":`<small>${esc(tecPar(t))}</small>`}</span><button type="button" class="vfc-ti" data-imp="${t.u}" aria-label="Impostazioni" title="Impostazioni">${ico("ruota")}</button><button type="button" class="vfc-pm via" data-via="${t.u}" aria-label="Togli dal grafico" title="Togli dal grafico"></button></div>`;
      return !d.multi&&A[0]?riga(A[0]):`<div class="vfc-tr" data-add="${d.id}">${sg}<span><b>${d.nome}</b><small>${tecDs(d)}</small></span><button type="button" class="vfc-pm" data-add="${d.id}" aria-label="Aggiungi al grafico" title="Aggiungi al grafico"></button></div>`+A.map(t=>riga(t,true)).join("");}).join("")+`</div>`;}
   // v9.700 "I tuoi": quelli accesi e quelli creati prima (restano salvati in questo browser anche quando si tolgono dal grafico)
   if(okc("I tuoi")){const acc=S.tec.filter(t=>EB_IND.per[t.id].tuo),sv=tuoiSalvati().filter(x=>!acc.some(t=>t.v.f==x.f)),ok=x=>!q||(x.n||"").toLowerCase().includes(q)||(x.d||"").toLowerCase().includes(q);const A1=acc.filter(t=>ok(t.v)),A2=sv.filter(ok);
    if(A1.length||A2.length){visti+=A1.length+A2.length;h=`<div class="vfc-fg"><div class="vfc-pt">${T("I tuoi","Yours")}</div>`+A1.map(t=>`<div class="vfc-tr on${F.imp==t.u?" sel":""}" data-imp="${t.u}"><i class="vfc-tb"><i class="vfc-dot" style="background:${t.col}"></i></i><span><b>${esc(tecEt(t))}</b><small>${esc(t.v.d||t.v.f)}</small></span><button type="button" class="vfc-ti" data-imp="${t.u}" aria-label="Impostazioni" title="Impostazioni">${ico("ruota")}</button><button type="button" class="vfc-pm via" data-via="${t.u}" aria-label="Togli dal grafico" title="Togli dal grafico"></button></div>`).join("")+
     A2.map(x=>`<div class="vfc-tr" data-tuo="${x.k}"><i class="vfc-tb">${T("TUO","YOURS")}</i><span><b>${esc(x.n)}</b><small>${esc(x.d||x.f)}</small></span><button type="button" class="vfc-ti" data-scorda="${x.k}" aria-label="${T("Elimina","Delete")}" title="${T("Elimina","Delete")}">${ico("x")}</button><button type="button" class="vfc-pm" data-tuo="${x.k}" aria-label="Aggiungi al grafico" title="Aggiungi al grafico"></button></div>`).join("")+`</div>`+h;}}
   pop.querySelector(".vfc-tcat").innerHTML=h;
   const gN=pop.querySelector('[data-g="Notizie"]');gN.hidden=!haN||!okc("Notizie")||!!q;if(!gN.hidden)visti++;
   pop.querySelector(".vfc-fv").hidden=visti>0;
   const fm=pop.querySelector(".vfc-fm");fm.textContent=F.msg||"";fm.hidden=!F.msg;
   const fi=pop.querySelector(".vfc-fi"),t=F.imp&&S.tec.find(z=>z.u==F.imp);pop.querySelector(".vfc-fb").classList.toggle("due",!!t);
   if(t){if(fi.dataset.u!=t.u){fi.dataset.u=t.u;fi.innerHTML=tecImpHTML(t);tecStatAgg();}fi.hidden=false;}else{fi.hidden=true;fi.innerHTML="";fi.dataset.u="";}}
  // v9.408 occhio e lucchetto del Range 5G (riga dell'indicatore e suo tasto destro): un solo punto
  function rngAz(a){if(a=="rgv"){const on=!rngVis();try{localStorage.setItem("ebRngVis",on?"1":"0");}catch(_){}console.log("[EdgeValor] Range 5G:",on?"mostrato":"nascosto");}
   else{const R=rangeOra();if(rngFix())rngFixSalva(null);else if(R)rngFixSalva({c:R.c,t:R.t,sc:R.sc,f:R.f});console.log("[EdgeValor] Range 5G:",rngFix()?"fissato":"sbloccato");}
   leg.innerHTML=legSK(S.tf);tecLeg();if(S.B[S.tf])ridisegna();}
  function tecOcchio(t){t.vis=!t.vis;if(EB_IND.per[t.id].dove=="sotto"){S.ord=S.ord.filter(k=>k!="t:"+t.u);if(t.vis){S.ord.push("t:"+t.u);tecLim(g.clientWidth||innerWidth);}}tecCambia();}
  // MENU DEL TASTO DESTRO su un indicatore: Impostazioni, Nascondi / Mostra, Togli dal grafico. Si chiude con un clic fuori, Esc, rotella.
  function tecMenuChiudi(){const m=S.TM;if(!m)return;S.TM=null;m.remove();if(m._via)m._via();}
  function tecMenu(x,cx,cy){tecMenuChiudi();const t=x.t,m=document.createElement("div");m.className="vfc-tm";m.setAttribute("role","menu");
   const V=(a,k,n)=>`<button type="button" role="menuitem" data-m="${a}">${ico(k)}<span>${n}</span></button>`;
   m.innerHTML=`<b>${esc(t?tecEt(t):x.n)}</b>`+(t?V("imp","ruota","Impostazioni")+V("occhio",t.vis?"occhio":"occhiono",t.vis?"Nascondi":"Mostra"):"")+
    (!t&&x.vi=="rng"?V("rgv",rngVis()?"occhio":"occhiono",rngVis()?"Nascondi":"Mostra")+V("rgfx",rngFix()?"lucchetto":"lucchettoap",rngFix()?"Sblocca":"Fissa"):"")+(!t&&x.vi&&x.vi!="rng"?V("vio",S.nasc.has(x.vi)?"occhiono":"occhio",S.nasc.has(x.vi)?"Mostra":"Nascondi"):"")+V("via","x","Togli dal grafico");
   W0.appendChild(m);const r=m.getBoundingClientRect();m.style.left=Math.max(6,Math.min(cx,innerWidth-r.width-6))+"px";m.style.top=Math.max(6,Math.min(cy,innerHeight-r.height-6))+"px";S.TM=m;
   m.addEventListener("contextmenu",e=>e.preventDefault());
   m.addEventListener("click",e=>{const b=e.target.closest("[data-m]");if(!b)return;e.stopPropagation();const a=b.dataset.m;tecMenuChiudi();
    if(t){if(!S.tec.includes(t))return;if(a=="imp")tecApri(t.u);else if(a=="occhio")tecOcchio(t);else if(a=="via")tecTogli(t.u);}
    else if(a=="rgv"||a=="rgfx")rngAz(a);
    else if(a=="vio")nascCambia(x.vi);
    else if(a=="via"){const bb=W0.querySelector('.vfc-fin [data-i="'+x.vi+'"]');if(bb&&S.ind[x.vi])bb.click();}});
   // Esc chiude solo il menu (l'evento si ferma qui: il grafico resta aperto)
   const fuori=e=>{if(e.type=="keydown"){if(e.key=="Escape"){e.preventDefault();e.stopImmediatePropagation();tecMenuChiudi();}}else if(!m.contains(e.target))tecMenuChiudi();};
   ["pointerdown","wheel","keydown"].forEach(n=>addEventListener(n,fuori,true));addEventListener("resize",tecMenuChiudi);
   m._via=()=>{["pointerdown","wheel","keydown"].forEach(n=>removeEventListener(n,fuori,true));removeEventListener("resize",tecMenuChiudi);};
   const p=m.querySelector("button");if(p)p.focus({preventScroll:true});}
  // avvio: elenco dentro l'area del grafico, eventi della finestra
  function tecAvvia(){if(!TEC_OK)return;const gw=W0.querySelector(".vfc-gw"),pop=W0.querySelector(".vfc-fin");if(!gw||!pop)return;
   const TL=document.createElement("div");TL.className="vfc-tl";TL.hidden=true;gw.appendChild(TL);S.TL=TL;
   if(S.tecC==null)S.tecC=(box.clientWidth||innerWidth)<600;   // telefono: l'elenco parte compresso (le candele restano libere)
   TL.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;e.stopPropagation();if(IDEA&&b.dataset.a!="cmp")return;const a=b.dataset.a,r=b.closest(".vfc-tlr"),t=r&&r.dataset.u&&S.tec.find(z=>z.u==r.dataset.u);
    if(a=="cmp"){S.tecC=!S.tecC;tecSalva();tecLeg();}
    else if(a=="agg")tecApri();
    else if(a=="imp"&&t)tecApri(t.u);
    else if(a=="occhio"&&t)tecOcchio(t);
    else if(a=="rgv"||a=="rgfx")rngAz(a);
    else if(a=="vio"&&r&&r.dataset.vi)nascCambia(r.dataset.vi);
    else if(a=="via"){if(t)tecTogli(t.u);else if(r&&r.dataset.vi){const bb=pop.querySelector('[data-i="'+r.dataset.vi+'"]');if(bb)bb.click();}}});
   ["pointerdown","mousedown","touchstart","wheel","dblclick","contextmenu"].forEach(n=>TL.addEventListener(n,e=>e.stopPropagation(),{passive:true}));
   // v9.383 (Ya, 13/12/2026: "doppio clic sull'indicatore porta alle impostazioni; tasto destro per toglierlo o tararlo")
   //   Vale sulla linea nel grafico, sul riquadro sotto le candele e sulla riga dell'elenco. Dal telefono restano i pulsanti dell'elenco.
   const tecDa=e=>{if(e.target.closest&&e.target.closest("button"))return null;let el=e.target.closest&&e.target.closest("[data-tu],.vfc-tlr");
    if(!el&&document.elementsFromPoint)for(const x of document.elementsFromPoint(e.clientX,e.clientY)){if(!g.contains(x))break;el=x.closest("[data-tu]");if(el)break;}   // sopra la linea puo' esserci il mirino o una riga della griglia: si guarda anche sotto
    if(!el)return null;const u=el.dataset.tu||el.dataset.u;
    return u?{t:S.tec.find(z=>z.u==u)}:el.dataset.vi?{vi:el.dataset.vi,n:(el.querySelector("b")||{}).textContent||""}:null;};
   const dop=e=>{if(IDEA)return;const x=tecDa(e);if(!x||!x.t)return;e.preventDefault();e.stopPropagation();tecMenuChiudi();tecApri(x.t.u);};
   const des=e=>{if(e.pointerType=="touch"||IDEA)return;const x=tecDa(e);if(!x||(!x.t&&!x.vi))return;e.preventDefault();e.stopPropagation();tecMenu(x,e.clientX,e.clientY);};
   [g,TL].forEach(el=>{el.addEventListener("dblclick",dop);el.addEventListener("contextmenu",des);});
   pop.addEventListener("click",e=>{const el=e.target.closest("[data-scorda],[data-tuo],[data-cat],[data-add],[data-via],[data-imp],[data-ind],[data-col],[data-zone],[data-pred],[data-ok],.vfc-fx");if(!el)return;const D=el.dataset,F=S.fin,fi=pop.querySelector(".vfc-fi");
    if(el.classList.contains("vfc-fx"))tecChiudi();
    else if(D.scorda){tuoiScrivi(tuoiSalvati().filter(x=>x.k!=D.scorda));tecFin();}
    else if(D.tuo){const x=tuoiSalvati().find(z=>z.k==D.tuo);if(x)tecMetti(x.dove=="prezzo"?"labp":"lab",{f:x.f,n:x.n,d:x.d});}
    else if(D.cat){F.cat=D.cat;tecFin();}
    else if(D.via)tecTogli(D.via);
    else if(D.add)tecAggiungi(D.add);
    else if(D.imp){F.imp=D.imp;tecFin();}
    else if("ind" in D){F.imp=null;tecFin();}
    else if(D.col)fi.querySelectorAll("[data-col]").forEach(b=>b.classList.toggle("on",b==el));
    else if("zone" in D){el.classList.toggle("on");el.setAttribute("aria-checked",el.classList.contains("on"));}
    else if("pred" in D){const t=S.tec.find(z=>z.u==F.imp);if(t){const cc=t.id=="darvas"&&ORA_CC.has(s[0])?DV_CC:{};EB_IND.per[t.id].par.forEach(p=>{const i=fi.querySelector('[data-p="'+p.k+'"]');if(i)i.value=p.k in cc?cc[p.k]:p.def;});   // v9.533 Darvas sulle cripto: i valori misurati su Bitcoin
const z=fi.querySelector("[data-zone]");if(z){z.classList.add("on");z.setAttribute("aria-checked","true");}tecStatAgg();}}
    else if("ok" in D){const t=S.tec.find(z=>z.u==F.imp);if(t){const n=tecLeggi(fi,t);t.v=n.v;if(n.col)t.col=n.col;if(n.zone!=null)t.zone=n.zone;console.info("[EdgeValor] indicatore aggiornato:",t.id,JSON.stringify(t.v));}F.imp=null;tecCambia();tecChiudi();}});
   pop.querySelector(".vfc-fc input").addEventListener("input",e=>{S.fin.q=e.target.value;tecFin();});
   pop.querySelector(".vfc-fi").addEventListener("input",e=>{tecStatAgg();const a=e.target.closest("[data-tf]");if(!a)return;const r=EB_LAB.compila(a.value.trim()),er=a.parentNode.querySelector(".vfc-fre"),b=pop.querySelector("[data-ok]");er.hidden=!r.err;er.textContent=r.err||"";if(b)b.disabled=!!r.err;});   // v9.700 formula controllata mentre si scrive
   pop.querySelector(".vfc-fi").addEventListener("keydown",e=>{if(e.key=="Enter"&&e.target.matches("input")){e.preventDefault();const b=pop.querySelector("[data-ok]");if(b)b.click();}});
   window.ebCandele=window.ebCandele||{};window.ebCandele.metti=(id,v)=>W0.isConnected&&!IDEA?tecMetti(id,v):false;
   window.ebCandele.tec=()=>S.tec.map(t=>{const R=tecSerie(t,S.tf),o={};if(R)for(const k in R)if(Array.isArray(R[k]))o[k]=R[k][R[k].length-1];return {id:t.id,et:tecEt(t),v:t.v,vis:t.vis,ultimo:o};});
   // v9.799 DEBUG: COPERTURA. Per ogni indicatore del catalogo, da quale giorno ha valori rispetto al prezzo sul grafico.
   //   F12 -> ebCandele.copertura() -> [{id, prezzo: primo giorno, dal: primo giorno con un valore, vuote: % di candele senza}]
   window.ebCandele.copertura=()=>{const B=S.B[S.tf]||[],n=B.length,o=[];if(!n)return o;const g=i=>GIOR(S.tf)?B[i].g:new Date(B[i].t).toISOString().slice(0,10);
    for(const d of EB_IND.catalogo){let R=null;try{R=tecSerie({id:d.id,v:EB_IND.valori(d.id,{}),u:"cop_"+d.id,vis:true},S.tf);}catch(e){o.push({id:d.id,errore:String(e.message||e)});continue;}
     if(!R)continue;let a=n;for(const k in R)if(Array.isArray(R[k])&&R[k].length==n){const i=R[k].findIndex(v=>v!=null&&typeof v!="object");if(i>=0&&i<a)a=i;}o.push({id:d.id,prezzo:g(0),dal:a<n?g(a):null,vuote:Math.round(a/n*100)});}
    const I=indicatori(S.tf);for(const k of ["m50","m200","rsi","atr","cot","cotx","cmc"]){const i=I[k].findIndex(v=>v!=null);if(i>=0||O.cot&&O.cot.length)o.push({id:"_"+k,prezzo:g(0),dal:i>=0?g(i):null,vuote:i>=0?Math.round(i/n*100):100});}
    return o;};
   // v9.433 DEBUG / prova automatica (ind/tftutti.js): per ogni indicatore sul timeframe aperto controlla che la serie sia
   //   lunga quanto le candele, che abbia il valore dell'ultima candela, da che candela parte e che coincida con un
   //   ricalcolo da zero sulle candele di QUESTO timeframe (niente valori rimasti dal timeframe di prima).
   //   F12 -> Console -> ebCandele.verifica()
   // v9.441 F12 -> ebCandele.coti(): riquadro speculatori/commerciali sul timeframe aperto (candele con il dato, ultimi
   //   valori, giorni degli incroci). Gli incroci devono cadere negli stessi giorni su ogni timeframe.
   window.ebCandele.coti=()=>{const B=S.B[S.tf]||[],I=indicatori(S.tf),gg=i=>GIOR(S.tf)?B[i].g:new Date(B[i].t).toISOString().slice(0,10);
    let a=-1;for(let i=0;i<B.length;i++)if(I.cmc[i]!=null){a=i;break;}
    const r={tf:S.tf,n:B.length,dal:a>=0?gg(a):null,con:I.cmc.filter(v=>v!=null).length,ult:[I.cot,I.cmc].map(v=>{for(let i=v.length-1;i>=0;i--)if(v[i]!=null)return v[i];return null;}),inc:I.inc.map(e=>[gg(e.i),e.v])};
    console.log("[coti]",r.tf,"candele",r.n,"con il dato",r.con,"dal",r.dal,"incroci",r.inc.length);return r;};
   window.ebCandele.verifica=()=>{const B=S.B[S.tf]||[],n=B.length,bt=S.Bt&&S.Bt[S.tf],k=bt?bt.k:0,F=k?bt.B.slice(0,k).concat(B):B;
    const K={o:F.map(b=>b.o),h:F.map(b=>b.h),l:F.map(b=>b.l),c:F.map(b=>b.c),v:F.some(b=>b.v>0)?F.map(b=>b.v!=null?b.v:null):null};
    const ind=S.tec.map(t=>{const R=tecSerie(t,S.tf),o={id:t.id};if(!R){o.problema=EB_IND.per[t.id].vol&&!K.v?null:"nessun valore";return o;}
     const ch=Object.keys(R).filter(x=>Array.isArray(R[x])&&R[x].some(v=>v!=null)),m=ch[0];if(!m){o.problema="serie vuota";return o;}
     const L=R[m];o.serie=m;o.primo=L.findIndex(v=>v!=null);o.ultimo=L[L.length-1];
     if(L.length!=n)o.problema="lunghezza "+L.length+" su "+n+" candele";
     else if(o.ultimo==null&&!(t.id=="dpo"&&t.v&&t.v.centrato=="sì"))o.problema="manca il valore dell'ultima candela";
     else if(o.primo>Math.max(3,n*.05))o.problema="parte alla candela "+o.primo+" di "+n+(k?"":" (storico corto)");
     if(!o.problema){const r0=EB_IND.calcola(t.id,K,Object.assign({},t.v,tecAncora(t,F))),z=r0&&r0[m]?r0[m][r0[m].length-1]:null;
      if(z!=null&&o.ultimo!=null&&Math.abs(z-o.ultimo)>1e-9*Math.max(1,Math.abs(z)))o.problema="valore "+o.ultimo+" diverso dal ricalcolo "+z;}
     return o;});
    return {tf:S.tf,n,k,ultima:n?new Date(B[n-1].t).toISOString():null,ind};};
   tecLeg();}

  // ---------- geometria comune a disegno e gesti
  const G={};
  function misure(){const W=Math.max(280,g.clientWidth||600),full=S.full;
   // v9.55 nella scheda l'altezza la decide il contenitore (CSS: piu' alto su PC, ~metà schermo su telefono)
   //   il riquadro .vfc-g occupa lo spazio rimasto (flex) e il disegno prende esattamente la sua altezza
   // v9.218 (Ya da iPhone: "spazio vuoto in giu'") anche a schermo intero il disegno prende tutta l'altezza del riquadro
   //   (prima: altezza della finestra meno 70 px di margine fisso -> striscia vuota in fondo)
   const libero=SK?g.clientHeight:0;
   G.W=W;G.H=full&&libero>=200?Math.floor(libero):full?Math.max(260,innerHeight-W0.querySelector(".vfc-t").offsetHeight-leg.offsetHeight-tip.offsetHeight-70):libero>=200?Math.floor(libero):W<500?240:300;
   G.pl=6;G.pr=62;G.pt=24;G.pb=GIOR(S.tf)?34:22;
   // v9.57 RIQUADRI sotto le candele (stessa scala del tempo, 10 px tra uno e l'altro), nell'ordine COT, ATR, RSI,
   //   correlazione. Le candele tengono sempre almeno il 45% dell'altezza: con tanti riquadri accesi si stringono loro.
   // v9.87 (Ya: "gli speculatori direttamente sul grafico delle candele, con la precedenza") il COT non e' piu' un
   //   riquadro sotto: si disegna sopra le candele (vedi "SPECULATORI SUL PREZZO" in disegna)
   let att=SK?["cotx","coti","rsi","cor","dxy"].filter(k=>S.ind[k]&&(k!="cotx"||(O.cot&&O.cot.length))&&(k!="coti"||(O.cot&&O.cot.length&&O.cotc&&O.cotc.length))).concat(S.tec.filter(t=>t.vis&&EB_IND.per[t.id].dove=="sotto"&&tecSerie(t,S.tf)).map(t=>"t:"+t.u)):[];const lib=G.H-G.pt-G.pb;
   {const lim=W<600?2:4;if(att.length>lim)att=att.filter(k=>(S.ord||[]).slice(-lim).includes(k)).slice(0,lim);}   // telefono: gli ultimi 2 accesi; schermi larghi: 4
   W0.dataset.np=att.length;                                     // il CSS allunga il riquadro del grafico con i riquadri accesi
   // v9.456 (Ya: "come TradingView, doppio clic per far scomparire gli indicatori in fondo") riquadri nascosti: le candele
   //   prendono tutta l'altezza (stesso spazio, il grafico non si accorcia); di nuovo doppio clic e tornano
   if(S.paneNasc)att=[];
   let ph=att.length?Math.round(Math.max(44,Math.min(86,G.H*.17))):0;
   if(att.length&&lib-att.length*(ph+10)<lib*.45)ph=Math.max(34,Math.floor((lib*.55)/att.length-10));
   // v9.422 (Ya: "l'RSI, dai la possibilita' di allargarlo e restringerlo") altezza dei riquadri scelta trascinando la riga
   //   tra candele e riquadri (S.phU, ricordata nel browser). Limiti: almeno 30 px, le candele tengono almeno il 30%.
   if(att.length&&S.phU)ph=Math.round(Math.max(30,Math.min(S.phU,(lib*.7)/att.length-10)));
   G.PW=G.W-G.pl-G.pr;G.PH=lib-att.length*(ph+10);
   G.panes=att.map((k,j)=>({k,y0:G.pt+G.PH+10+j*(ph+10),h:ph}));G.rh=0;}
  // limiti della vista: almeno 12 candele, al massimo tutte (+ un po' di spazio vuoto a destra, come TradingView)
  function limita(v,N){let n=v.i1-v.i0;n=Math.max(ADM()?5:12,Math.min(N+12,n));
   if(v.i1-v.i0!=n){const c=(v.i0+v.i1)/2;v.i0=c-n/2;v.i1=c+n/2;}
   // v9.390 (Ya: "come TradingView, l'asse si stende nel futuro") a destra si puo' scorrere fino a lasciare 1/8 di candele:
   //   lo spazio vuoto mostra le date future e le notizie in arrivo (prima al massimo il 30% della vista)
   const fut=n*.875;if(v.i0<-2){v.i1+=-2-v.i0;v.i0=-2;}if(v.i1>N+fut){v.i0-=v.i1-(N+fut);v.i1=N+fut;}
   // v9.505 (Ya, 20/12/2026: grafico ridotto al massimo con mezzo riquadro vuoto fino al 2029) vista che contiene tutta la
   //   storia: si parte dalla prima candela, a destra resta solo il piccolo margine (al massimo 14 candele)
   if(n>=N){v.i0=-2;v.i1=n-2;}}
  // v9.390 tempo di una candela "virtuale" nello spazio vuoto a destra (indice i oltre l'ultima candela N-1):
  //   giornaliero = giorni feriali (come le linee delle notizie future), settimanale +7 giorni, mensile +1 mese,
  //   orario = durata della candela. Serve all'asse del tempo per scrivere le date anche dove non ci sono candele.
  // candele anche nel fine settimana (crypto)? Si guarda l'ultimo mese
  function sabDom(B){const N=B.length;for(let i=Math.max(0,N-25);i<N;i++){const g=B[i].g;if(g&&new Date(g+"T12:00Z").getUTCDay()%6==0)return true;}return false;}
  function tempoFuturo(B,i){const N=B.length,u=B[N-1],k=i-(N-1);if(k<=0)return B[Math.max(0,Math.min(N-1,i))];
   const t0=Date.parse(u.g?u.g+"T12:00Z":new Date(u.t).toISOString().slice(0,10)+"T12:00Z");let t;
   if(S.tf=="d"){if(sabDom(B))t=t0+k*864e5;                     // crypto: si scambia anche sabato e domenica
    else{let dd=t0+Math.floor(k/5)*7*864e5,c=k%5;while(c>0){dd+=864e5;if(new Date(dd).getUTCDay()%6)c--;}t=dd;}}
   else if(S.tf=="w")t=t0+k*7*864e5;
   else if(S.tf=="m"){const x=new Date(t0);x.setUTCMonth(x.getUTCMonth()+k);t=x.getTime();}
   else t=oreFuture(B)[k-1];
   return {t,g:new Date(t).toISOString().slice(0,10),fut:1};}
  // orario: le candele future saltano il fine settimana (borsa e forex chiusi, come TradingView); crypto no.
  //   Lista calcolata una volta per ultima candela e intervallo (memo), cosi' trascinare resta fluido.
  function oreFuture(B){const u=B[B.length-1],ch=S.tf+"|"+u.t;if(S.oreF&&S.oreF.ch==ch)return S.oreF.l;
   const tutti=sabDomH(B),l=[];let t=u.t;while(l.length<1200){t+=DUR();const x=new Date(t),w=x.getUTCDay(),h=x.getUTCHours();
    if(tutti||!(w==6||(w==0&&h<21)||(w==5&&h>=22)))l.push(t);}
   S.oreF={ch,l};return l;}
  function sabDomH(B){const N=B.length;for(let i=Math.max(0,N-200);i<N;i++){if(new Date(B[i].t).getUTCDay()==6)return true;}return false;}
  // indice (anche frazionario oltre l'ultima candela) dell'istante futuro t nell'orario
  function idxFuturoH(B,t){const l=oreFuture(B);let a=0,b=l.length-1;if(t<=l[0])return B.length;while(b-a>1){const c=(a+b)>>1;l[c]<=t?a=c:b=c;}return B.length+(l[b]<=t?b:a);}

  // v9.534 (Ya: "diversi indicatori non hanno l'occhio per nasconderli") Livelli, Profilo, medie, svolte, riquadri COT...:
  //   un indicatore nascosto resta nell'elenco e nelle impostazioni ma non si disegna. Per non toccare i 29 punti che leggono
  //   S.ind, il disegno vede una copia con i nascosti spenti; la scelta resta nel browser (ebIndNasc).
  function disegna(){const NS=S.nasc,tf=S.tf,B0=S.B[tf],taglia=IDF.n!=null&&IDF.tf==tf&&B0&&B0.length>IDF.n;if(!taglia&&(!NS||!NS.size))return disegna0();
   const I0=S.ind;if(NS&&NS.size){S.ind=Object.assign({},I0);NS.forEach(k=>{S.ind[k]=false;});}
   const V0=S.vivo;if(taglia){S.B[tf]=B0.slice(0,IDF.n);S.vivo=null;}   // v9.535 play dell'idea: il disegno vede solo le candele fino a IDF.n (senza il prezzo di adesso)
   try{disegna0();}finally{S.ind=I0;if(taglia){S.B[tf]=B0;S.vivo=V0;}}}
  function nascSalva(){try{localStorage.setItem("ebIndNasc",JSON.stringify([...S.nasc]));}catch(_){}}
  function nascCambia(k){if(S.nasc.has(k))S.nasc.delete(k);else S.nasc.add(k);nascSalva();console.log("[EdgeValor] indicatore",k,S.nasc.has(k)?"nascosto":"mostrato");tecLeg();ridisegna();}
  function disegna0(){const B=S.B[S.tf];if(!B||!B.length)return;if(SK)ohlcT(S.ci);const v=S.v[S.tf],N=B.length,d=GIOR(S.tf);
   misure();limita(v,N);const {W,H,pl,pr,pt,pb,PW,PH}=G,n=v.i1-v.i0,cw=PW/n;
   const X=i=>pl+(i-v.i0+.5)*cw,a0=Math.max(0,Math.floor(v.i0)),a1=Math.min(N-1,Math.ceil(v.i1));
   const vis=B.slice(a0,a1+1);if(!vis.length)return;
   // scala verticale: automatica sulle candele visibili, poi allungata (yz) e spostata (yo) dall'utente
   let lo=Math.min(...vis.map(x=>x.l)),hi=Math.max(...vis.map(x=>x.h));const POS=lo>0;
   // v9.87 come TradingView: la scala automatica comprende anche le medie mobili accese (prima uscivano dal grafico
   //   e finivano sopra le scritte in alto quando il prezzo si era allontanato molto dalla MA 200)
   const L55=SK&&S.ind.liv&&ADM()?livelli():null;let LY=[],L55T=[];   // v9.165 livelli 55 giorni (LY = altezze delle etichette, L55T = etichette da mettere sulla scala)
   if(SK&&S.ind.liv&&ADM()&&!S.B.d&&!S.l55c){S.l55c=1;carica("d").then(()=>ridisegna());}   // orario: servono le giornaliere
   const RG=SK&&S.ind.rng&&rngVis()?rangeOra():null;                                   // v9.401 Algoritmo Range 5G
   if(SK&&S.ind.rng&&!S.B.d&&!S.rngc){S.rngc=1;carica("d").then(()=>ridisegna());}   // orario: servono le giornaliere
   if(RG&&candeleGiorno(S.tf)&&a1>=N-1){const z=RG.f[4];if(z[1]<lo)lo=z[1];if(z[3]>hi)hi=z[3];}   // il ventaglio entra nella scala
   if(RG&&a1>=N-1){const F=rngFix();if(F&&Date.now()<=F.sc){const z=F.f[4];if(z[1]<lo)lo=z[1];if(z[3]>hi)hi=z[3];}}   // v9.402 anche il ventaglio fissato
   if(L55&&S.tf=="d")for(let i=a0;i<=a1;i++){const u=L55.up[i],w=L55.dn[i];if(u!=null){if(u>hi)hi=u;if(w<lo)lo=w;}}
   if(SK){const I0=indicatori(S.tf);for(const k of ["m50","m200"])if(S.ind[k])for(let i=a0;i<=a1;i++){const v=I0[k][i];if(v!=null){if(v<lo)lo=v;if(v>hi)hi=v;}}}const MAN=ADM()&&S.man;                         // v9.178 scala MANUALE (come TradingView): minimo e massimo fissi
   if(MAN){lo=S.man.lo;hi=S.man.hi;}else{const mid=(lo+hi)/2+S.yo;let half=(hi-lo)/2*1.08*S.yz||hi*.001;
   lo=mid-half;hi=mid+half;
   // v9.387 striscia libera in fondo (26 px) per i tondi "E" dei conti e le palline delle notizie: non coprono le candele
   if(SK&&S.yz==1&&!S.yo&&CAL&&(O.cal||filtrate().length)&&PH>120){lo-=(hi-lo)*26/(PH-26);}}
   // v9.604 prezzi tutti positivi: la scala non scende mai sotto zero (allargandola comparivano prezzi negativi); si
   //   sposta in su tutta la finestra, cosi' le proporzioni scelte dall'utente restano
   if(POS&&lo<0){if(!MAN&&(S.yz!=1||S.yo))S.yo-=lo;hi-=lo;lo=0;}
   // v8.88 SCALA MORBIDA (telefono, Ya 23/11/2026: "sfarfalla"): mentre si trascina o si fa lo zoom la scala non salta
   // alla nuova misura in un colpo, ci va per gradi (35% a ogni fotogramma) e si ferma quando e' arrivata.
   if(!MAN&&S.ys&&(gesto||S.ys.anima)){const k=.35,dl=lo-S.ys.lo,dh=hi-S.ys.hi;
    if(Math.abs(dl)+Math.abs(dh)>(hi-lo)*.004){lo=S.ys.lo+dl*k;hi=S.ys.hi+dh*k;S.ys.anima=true;requestAnimationFrame(()=>ridisegna());}
    else S.ys.anima=false;}
   S.ys={lo,hi,anima:S.ys?S.ys.anima:false};G.lo=lo;G.hi=hi;G.cw=cw;
   const Y=p=>pt+(hi-p)/(hi-lo)*PH;
   // indice della candela che contiene l'istante t (orario) o il giorno g0 (giornaliero): ricerca binaria
   const idx=t=>{let a=0,b=N-1;if(t<=B[0].t)return 0;if(t>=B[N-1].t)return N-1;while(b-a>1){const c=(a+b)>>1;B[c].t<=t?a=c:b=c;}return a;};
   const idxG=g0=>{let a=0,b=N-1;while(b-a>1){const c=(a+b)>>1;B[c].g<=g0?a=c:b=c;}return B[b].g<=g0?b:a;};
   let svg=`<defs><clipPath id="vfcclip${esc(z.id)}"><rect x="${pl}" y="0" width="${PW}" height="${H}"/></clipPath></defs><g clip-path="url(#vfcclip${esc(z.id)})">`;
   // fasce degli speculatori (sotto a tutto): giornaliero e orario
   // v9.433 (Ya, 16/12/2026: "le linee del report COT non sono allineate con le fasce verdi e rosse") la fascia parte e
   //   finisce ESATTAMENTE sulla linea del report che la apre e su quella che la chiude: nel giornaliero al centro della
   //   candela del giorno di uscita (come la linea), nell'orario all'ora vera dell'uscita (prima: mezzanotte del giorno,
   //   cioe' quasi un giorno prima della linea, e mezza candela prima nel giornaliero)
   const xOra=t=>{const k=idx(t);return X(k+Math.max(0,Math.min(1,(t-B[k].t)/DUR()))-.5);},cotDel=g0=>COT.find(t=>giornoDi(t)==g0);
   for(const e of EP){if(!fbOn(e.v>0?"su":"giu"))continue;let xa,xb;
    if(d){const ia=idxG(e.a),ib=e.b?idxG(e.b):N-1;if(ib<a0||ia>a1)continue;xa=X(ia);xb=e.b?X(ib):X(N-1)+cw/2;}
    else{const ta=cotDel(e.a),tb=e.b?cotDel(e.b):null;xa=ta!=null?xOra(ta):X(idx(Date.parse(e.a+"T00:00Z")))-cw/2;
     xb=!e.b?X(N-1)+cw/2:tb!=null?xOra(tb):X(idx(Date.parse(e.b+"T23:59Z")))+cw/2;}
    if(xb<pl||xa>W-pr||xb<=xa)continue;svg+=`<rect class="vfc-b ${e.v>0?"su":"giu"}${e.forte?" forte":""}" x="${xa}" y="${pt}" width="${Math.max(1,xb-xa)}" height="${PH}"/>`;}
   // separatori e etichette del tempo (mai sovrapposte): mesi nel giornaliero (giorni se molto ingrandito), giorni nell'orario
   const mesi=d&&(n>45||S.tf!="d");                               // v9.170 settimanale e mensile: sempre i mesi
   const fmtT=d?(mesi?x=>MESE.format(x.t):x=>GNUM.format(x.t)):x=>GIORNO.format(x.t),chiave=d?(mesi?x=>x.g.slice(0,7):x=>x.g):x=>DGIORNO.format(x.t);
   let prima=a0>0?chiave(B[a0-1]):"",ultEt=-99,ultSep=-99;
   // v9.505 (Ya, 20/12/2026: "ott 17, ott 19, set 21": date che scivolano) come TradingView: con i mesi si sceglie un passo
   //   fisso (1, 2, 3, 6 mesi, 1, 2, 5, 10 anni) in base allo spazio, le etichette cadono sempre sugli stessi mesi e
   //   gennaio diventa l'anno ("2024"); gli altri mesi solo col nome ("apr")
   let passoM=1;if(mesi&&B[a0]&&B[a1]){const m0=+B[a0].g.slice(0,4)*12+ +B[a0].g.slice(5,7),m1=+B[a1].g.slice(0,4)*12+ +B[a1].g.slice(5,7),
     ppm=(X(a1)-X(a0))/Math.max(1,m1-m0);passoM=[1,2,3,6,12,24,60,120].find(q=>q*ppm>=58)||120;}
   const mInd=k=>+k.slice(0,4)*12+ +k.slice(5,7)-1,
    etM=x=>{const k=chiave(x);return k.slice(5,7)=="01"?k.slice(0,4):MESE1.format(x.t).replace(".","");};
   const aT=Math.max(a1,Math.min(N-1+800,Math.ceil(v.i1))),domSera=!d&&!sabDomH(B);        // v9.390 anche lo spazio vuoto a destra (date future)
   for(let i=a0;i<=aT;i++){const x=i<N?B[i]:tempoFuturo(B,i),k=chiave(x);if(k==prima)continue;prima=k;const xx=X(i)-cw/2;
    if(mesi&&mInd(k)%passoM)continue;                                  // v9.505 solo i mesi del passo
    if(xx-ultSep>=(d&&n<=45?28:6)){ultSep=xx;svg+=`<line class="vfc-gd" x1="${xx}" x2="${xx}" y1="${pt}" y2="${H-pb}"/>`;}
    // v9.390 orario: la domenica sera (apertura del forex, 1-2 candele) non ruba il posto all'etichetta del lunedi'
    if(!d&&domSera&&new Date(k+"T12:00Z").getUTCDay()==0)continue;
    if(xx-ultEt>=52&&xx>pl-2&&xx<W-pr-34&&(xx+3+(mesi?etM(x):fmtT(x)).length*6.4<W-(G.clkW||(SK?124:0))-10)){ultEt=xx;svg+=`<text class="vfc-ax" x="${xx+3}" y="${d?H-pb+13:H-6}">${mesi?etM(x):fmtT(x)}</text>`;}}
   const corpo=Math.max(1,Math.min(ADM()?64:11,cw*(ADM()?.72:.64)));   // v9.178 fondatore: le candele crescono con lo zoom (come TradingView)
   // v9.125 filigrana: nome dello strumento grande e tenue al centro, dietro alle candele
   if(SK&&GS.fil){const nm=String(z.strumento||s[0]).replace(/\.(US|INDX|FOREX|CC)$/,"");
    svg+=`<text class="vfc-fil" x="${pl+PW/2}" y="${pt+PH/2}" text-anchor="middle" dominant-baseline="middle" style="font-size:${Math.round(Math.min(PW*.8/(nm.length*.62),PH/3.2))}px">${esc(nm)}</text>`;}
   // v9.478 MVRV Momentum con "Colora le candele sul ciclo": verde = MVRV sopra la sua media, rosso = sotto
   const cicT=TEC_OK&&BTC_OC()?S.tec.find(t=>t.id=="mvrvmom"&&t.vis&&t.zone!==false):null,cicR=cicT?tecSerie(cicT,S.tf):null,cic=cicR?cicR.istogramma:null;
   const tipoG=SK?GS.tipo:"candele",colDi=i=>{if(cic&&cic[i]!=null)return cic[i]>=0?"vfc-su":"vfc-giu";const x=B[i],r=SK&&GS.prec&&i>0?x.c>=B[i-1].c:x.c>=x.o;return r?"vfc-su":"vfc-giu";};
   if(tipoG=="linea"||tipoG=="area"){let dd="";for(let i=a0;i<=a1;i++)dd+=(i>a0?"L":"M")+X(i).toFixed(1)+" "+Y(B[i].c).toFixed(1);
    if(tipoG=="area")svg+=`<path class="vfc-gar" d="${dd}L${X(a1).toFixed(1)} ${pt+PH}L${X(a0).toFixed(1)} ${pt+PH}Z"/>`;
    svg+=`<path class="vfc-gli" d="${dd}"/>`;}
   else for(let i=a0;i<=a1;i++){const x=B[i],c=colDi(i),y1=Y(Math.max(x.o,x.c)),y2=Y(Math.min(x.o,x.c));
    if(tipoG=="barre"){const t=Math.max(2,corpo/2);svg+=`<path class="vfc-bar ${c}" d="M${X(i)} ${Y(x.h)}V${Y(x.l)}M${X(i)-t} ${Y(x.o)}H${X(i)}M${X(i)} ${Y(x.c)}H${X(i)+t}"/>`;continue;}
    svg+=`<line class="${c}" x1="${X(i)}" x2="${X(i)}" y1="${Y(x.h)}" y2="${Y(x.l)}"/><rect class="${c}${tipoG=="vuote"&&x.c>=x.o?" vuota":""}" x="${X(i)-corpo/2}" y="${y1}" width="${corpo}" height="${Math.max(1,y2-y1)}"/>`;}
   const tMin=B[a0].t-(d?864e5:DUR()),tMax=B[a1].t+(d?864e5:DUR());
   // etichetta di una linea: a destra della linea, oppure a sinistra se uscirebbe dal grafico (mai tagliata)
   const etichetta=(x,y,cl,nome,r1)=>{const extra=r1==null?"":" "+pcM(r1),w=(nome.length+extra.length)*6.3+4,sx=x+3+w>W-pr;
    return `<text class="vfc-lt ${cl}" x="${sx?x-3:x+3}" y="${y}"${sx?' text-anchor="end"':""}>${esc(nome)}${extra?`<tspan class="${r1>=0?"vfc-rs":"vfc-rg"}">${extra}</tspan>`:""}</text>`;};
   if(d){ // giornaliero: tacche COT sull'asse, punti delle notizie in basso, linee del segnale
    // v9.246 (Ya: "in Daily non mostra le linee tratteggiate") anche nel giornaliero la linea verticale del report, come in H1/H4
    //   Settimanale e mensile: un report a ogni candela (o piu'), le linee sarebbero un muro: linea solo sull'ULTIMO report,
    //   tacche in basso per tutti. Una sola linea per candela.
    // v9.433 (Ya: "linee verticali tratteggiate cosi' tante") con la vista larga i report a meno di 44 px l'uno dall'altro
    //   diventerebbero un muro: restano le tacche sull'asse e la linea dell'ultimo report; avvicinando tornano tutte.
    {const vis=COT.filter(t=>t>=tMin&&t<=tMax),ult=vis.length?Math.max(...vis):null,fatte=new Set(),fitte=5*cw<44;
     for(const t of vis){const x=X(idxG(giornoDi(t)));svg+=`<line class="vfc-tk" x1="${x}" x2="${x}" y1="${H-pb}" y2="${H-pb+5}"/>`;
      if(!fbOn("cot")||fatte.has(x)||((S.tf!="d"||fitte)&&t!==ult))continue;fatte.add(x);svg+=`<line class="vfc-l cot${S.tf=="d"?" gd":""}" x1="${x}" x2="${x}" y1="${pt}" y2="${H-pb}"/>`;}}
    if(!CAL)for(const a of ANN){if(a.t<tMin||a.t>tMax)continue;svg+=`<circle class="vfc-pt" cx="${X(idxG(giornoDi(a.t)))}" cy="${H-5}" r="2.6"/>`;}
    for(const [t,cl,nome] of [[ing,"ing","Ingresso"],[usc,"usc","Uscita"]]){if(isNaN(t)||t<tMin||t>tMax)continue;const x=X(idxG(giornoDi(t)));
     svg+=`<line class="vfc-l ${cl}" x1="${x}" x2="${x}" y1="${pt}" y2="${H-pb}"/>`+etichetta(x,pt-7,cl,nome);}
   }else{ // orario: linee all'ora esatta (COT, notizie, ingresso, uscita), etichette sfalsate se vicine
    // "Segnale" = quando il terminale ha registrato il segnale (COT 70% + mercato 30%: non sempre coincide con l'uscita del COT)
    const L=[];if(fbOn("cot")){const v=COT.filter(t=>t>=tMin&&t<=tMax),u=v.length?Math.max(...v):null,fitte=v.length>1&&(xOra(u)-xOra(Math.min(...v)))/(v.length-1)<44;   // v9.433 vista larga: solo l'ultimo report
     for(const t of v)if(!fitte||t===u)L.push([t,"cot",SK?"":"COT"]);}
    for(const a of (CAL&&!NM?[]:ANN))if(a.t>=tMin&&a.t<=tMax){L.push([a.t,"ev",a.n,a.r&&a.r[2]]);
     // v8.86 traccia della reazione: barretta dalla chiusura dell'ora prima alla chiusura della candela della notizia
     if(a.r){const k=idx(a.t);if(k>0&&B[k].t<=a.t&&a.t<B[k].t+DUR()){const x=X(k)+cw*.55;
      svg+=`<line class="vfc-rz ${B[k].c>=B[k-1].c?"su":"giu"}" x1="${x}" x2="${x}" y1="${Y(B[k-1].c)}" y2="${Y(B[k].c)}"/>`;}}}
    for(const [t,cl,nome] of (NM||SK?[]:[[t0,"sgn","Segnale"],[ing,"ing","Ingresso"],[usc,"usc","Uscita"]]))   /* v9.176 scheda: niente "Segnale" sull'ultima candela */if(!isNaN(t)&&t>=tMin&&t<=tMax)L.push([t,cl,nome]);
    // v9.133 (Ya, 01/12/2026: "US CPI e' andato sotto") etichette vicine: due righe SOPRA il grafico (come le notizie del
    //   calendario), mai dentro le candele; se non c'e' posto nemmeno nella seconda la scritta si salta (la linea resta).
    const fine2=[-99,-99];L.sort((p,q)=>p[0]-q[0]).forEach(([t,cl,nome,r1])=>{const k=idx(t),x=X(k+Math.max(0,Math.min(1,(t-B[k].t)/DUR()))-.5);
     svg+=`<line class="vfc-l ${cl}" x1="${x}" x2="${x}" y1="${pt}" y2="${H-pb}"/>`;if(!nome)return;
     const w=(nome.length+(r1==null?0:pcM(r1).length+1))*6.3+4,x0=x+3+w>W-pr?x-3-w:x+3,r=x0>=fine2[0]+6?0:x0>=fine2[1]+6?1:-1;
     if(r<0)return;fine2[r]=x0+w;svg+=etichetta(x,r?pt-15:pt-5,cl,nome,r1);});}
   // v9.86 LINEE DELLE NOTIZIE (calendario economico): passate e future, filtrate, con sigla ed esito in cima
   if(CAL){const ultimoG=B[N-1].g,dopo=(g0)=>{let k=0,dd=new Date(Date.parse(ultimoG+"T12:00Z"));const fine=Date.parse(g0+"T12:00Z");
     const tutti=sabDom(B);while(dd.getTime()<fine){dd=new Date(dd.getTime()+864e5);if(tutti||dd.getUTCDay()%6)k++;}return k;};   // v9.390 crypto: tutti i giorni
    const pos=e=>{if(d){const g0=giornoDi(e.t);return g0<=ultimoG?idxG(g0):N-1+dopo(g0);}
     if(e.t<=B[N-1].t)return idx(e.t);return Math.max(N,idxFuturoH(B,e.t));};   // v9.390 senza fine settimana, come l'asse   // v9.388 (Ya: "non allineato alla candela") al centro della candela dell'uscita, come TradingView
    let L=[];for(const e of filtrate()){const xi=pos(e),x=X(xi);if(x<pl-2||x>W-pr+2)continue;L.push([x,e]);}
    // troppe linee per la larghezza (una ogni ~16 px al massimo): si tolgono prima le secondarie (core, PPI, PMI...),
    // poi restano solo i tassi. Avvicinando il grafico (zoom) ricompaiono tutte.
    const lim=Math.max(12,PW/14);
    if(L.length>lim)L=L.filter(([,e])=>IMPORTANTI.includes(e.s));
    if(L.length>lim)L=L.filter(([,e])=>["Tassi","CPI","NFP","Occupati"].includes(e.s));
    if(L.length>lim)L=L.filter(([,e])=>e.s=="Tassi");
    G.nl=L;
    // sigle in cima su due righe; una sigla che non entra si salta (la linea resta e si legge col tocco).
    // A sinistra c'e' gia' la scritta "Giornaliero · 1 candela = 1 giorno": le sigle partono dopo
    // v9.111 (Ya, 30/11/2026: "Disoc. Disoc. senza data, duplicata") con due valute (es. USDCHF) la sigla porta il paese
    //   ("Disoc. US" / "Disoc. CH"); stessa notizia e stesso paese vicini = una sola sigla; le notizie IN ARRIVO portano
    //   la data ("Disoc. US 4 dic") e, se a destra non c'e' spazio, la sigla va a sinistra della linea
    const ini=pl,fine=[ini,ini],due=VV.length>1,MC=EN?["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
     :["gen","feb","mar","apr","mag","giu","lug","ago","set","ott","nov","dic"],dataC=t=>{const q=new Date(t);return q.getUTCDate()+" "+MC[q.getUTCMonth()];};
    const grp=[],fx=new Set();
    for(const [x,e] of L){const es=esito(e),fu=e.t>Date.now();if(e.f=="conti")continue;   // v9.387 i conti sono le etichette "E" in basso
     // le linee IN ARRIVO si disegnano solo se hanno la loro sigla con la data (niente linee future anonime)
     if(!fu)svg+=`<line class="vfc-nl ${es||"no"}" x1="${x}" x2="${x}" y1="${pt-2}" y2="${pt+PH}"/>`;
     if(grp.some(q=>Math.abs(q.x-x)<1))continue;                  // stessa candela: una sola sigla (le altre nel tocco)
     if(grp.some(q=>q.s==e.s&&q.p==e.p&&Math.abs(q.x-x)<3))continue;
     grp.push({x,s:e.s,p:e.p,e,es,fu});}
    for(const q of grp){const {x,e,es,fu}=q,pa=due?" "+(e.p=="GB"?"UK":e.p):"";
     // v9.386 niente freccia "sopra/sotto le attese" in alto: sul grafico l'unica freccia e' la reazione della valuta (in basso);
     //   uscito contro previsto resta nel fumetto. Una freccia sola = un solo significato.
     const t=sig(e.s)+pa+(fu?" "+dataC(e.t):""),w=t.length*5.4+2;
     let x0=x+2,fi="";if(x0+w>W-pr+2){x0=x-2-w;fi=' text-anchor="end"';}
     const r=x0>=fine[0]+4?0:x0>=fine[1]+4?1:-1;if(r<0||x0<ini)continue;fine[r]=x0+w;
     if(fu){fx.add(x);svg+=`<line class="vfc-nl no fut" x1="${x}" x2="${x}" y1="${pt-2}" y2="${pt+PH}"/>`;}
     svg+=`<text class="vfc-nt no${fu?" fut":""}" x="${fi?x-2:x+2}"${fi} y="${r?pt-15:pt-5}">${esc(t)}</text>`;}
    // v9.387 CONTI DI UN'AZIONE COME SU TRADINGVIEW (Ya, 13/12/2026, priorita' assoluta: "etichetta E cliccabile, passati e
    //   futuri, semplice e identica a TradingView"): un tondo "E" in fondo al grafico nel giorno dei conti, senza linea verticale.
    //   Verde = utile per azione sopra la stima, rosso = sotto, grigio = in linea o senza stima; prossimi conti = tondo vuoto
    //   tratteggiato (se la data e' oltre il bordo destro resta attaccato al bordo). Clic (o tocco) = fumetto con stima,
    //   effettivo, sorpresa e reazione del prezzo. DEBUG (F12): ebCandele.conti()
    // v9.422 (Ya: "E leggermente piu' cicciotelle") tondo da 12 px di raggio, lettera piu' grande, zona di tocco piu' larga
    if(O.cal){const yb=pt+PH-16,ora=Date.now();G.eb=[];let ult=-1e9;
     for(const e of CAL){let x=X(pos(e));const fu=e.t>ora;if(x<pl+9)continue;let bordo=false;if(x>W-pr-11){if(!fu)continue;x=W-pr-11;bordo=true;}
      if(Math.abs(x-ult)<26&&!fu)continue;ult=x;const es=esito(e),cl=fu?"fut":es=="su"?"su":es=="giu"?"giu":"pari";
      G.eb.push({x0:x-13,x1:x+13,y0:yb-13,y1:yb+13,e,bordo});
      svg+=`<g class="vfc-eb ${cl}"><circle cx="${x.toFixed(1)}" cy="${yb}" r="12"/><text x="${x.toFixed(1)}" y="${yb+4.5}" text-anchor="middle">E</text></g>`;}}
    else G.eb=null;
    // v9.386 pallina della reazione in fondo a ogni notizia uscita (verde = valuta del paese in rialzo, rossa = in calo,
    //   grigia = piatta). Due palline che si toccano: resta la prima (le altre si leggono nel fumetto). Clic = fumetto.
    {const yb=pt+PH-13;G.rzp=[];
     // v9.388 (Ya: "l'ultimo dato non mostra nulla") prima le reazioni piu' forti: se due palline si toccano resta la piu'
     //   ampia (un puntino grigio non copre piu' un USD ▲ vicino). Le altre si leggono nel fumetto della candela.
     const C=[];for(const q of grp){if(q.fu)continue;const r=reazione(q.e);if(!r)continue;const t=r.dir==0?"":(r.val&&CP?r.val+" ":"")+(r.dir>0?"▲":"▼"),w=!t?8:t.length>1?t.length*6.2+10:16;
      C.push({q,r,t,w,x0:Math.max(pl+1,Math.min(W-pr-w-1,q.x-w/2))});}
     C.sort((a,b)=>(b.r.dir!=0)-(a.r.dir!=0)||Math.abs(b.r.p)-Math.abs(a.r.p));
     const messi=[];for(const z of C){if(messi.some(m=>z.x0<m.x0+m.w+3&&m.x0<z.x0+z.w+3))continue;messi.push(z);}
     for(const {q,r,t,w,x0} of messi){G.rzp.push({x0,x1:x0+w,y0:yb-9,y1:yb+9,e:q.e});
      svg+=t?`<g class="vfc-rzp ${r.dir>0?"su":"giu"}"><rect x="${x0.toFixed(1)}" y="${yb-9}" width="${w.toFixed(1)}" height="18" rx="9"/><text x="${(x0+w/2).toFixed(1)}" y="${yb+3.5}" text-anchor="middle">${t}</text></g>`
       :`<g class="vfc-rzp pari"><circle cx="${(x0+4).toFixed(1)}" cy="${yb}" r="4"/></g>`;}}   // piatta: puntino grigio
    G.nl=L.filter(([x,e])=>e.t<=Date.now()||fx.has(x));}
   else{G.nl=null;G.rzp=null;}
   // v9.55/v9.57 INDICATORI: MA e profilo sulle candele, riquadri sotto (COT, ATR, RSI, correlazione)
   let destra="";                                               // etichette sulla scala di destra (disegnate fuori dal ritaglio)
   if(SK){const I=indicatori(S.tf),linea=(arr,yf)=>{let dd="",su=false;for(let i=a0;i<=a1;i++){const v=arr[i];if(v==null){su=false;continue;}
      dd+=(su?"L":"M")+X(i).toFixed(1)+" "+yf(v).toFixed(1);su=true;}return dd;};
    // PROFILO DEL PREZZO: tempo passato a ogni livello nelle candele visibili (ogni candela pesa 1, distribuita sul suo range)
    if(S.ind.prof){const nb=Math.max(20,Math.min(60,Math.round(PH/9))),bh=(hi-lo)/nb,w=new Array(nb).fill(0);
     for(let i=a0;i<=a1;i++){const x=B[i],r=Math.max(x.h-x.l,bh*.01);
      for(let b=Math.max(0,Math.floor((x.l-lo)/bh));b<=Math.min(nb-1,Math.floor((x.h-lo)/bh));b++){const da=lo+b*bh,ab=da+bh;w[b]+=Math.max(0,Math.min(ab,x.h)-Math.max(da,x.l))/r;}}
     const tot=w.reduce((p,q)=>p+q,0),mx=Math.max(...w);
     if(tot>0){const ord=w.map((v,b)=>[v,b]).sort((p,q)=>q[0]-p[0]),va=new Set();let acc=0;for(const [v,b] of ord){if(acc>=tot*.7)break;va.add(b);acc+=v;}
      const poc=ord[0][1],larg=PW*.22;
      for(let b=0;b<nb;b++){if(!w[b])continue;const y1=Y(lo+(b+1)*bh),y2=Y(lo+b*bh);
       svg+=`<rect class="vfc-pf${va.has(b)?" va":""}" x="${pl}" y="${(y1+.5).toFixed(1)}" width="${(w[b]/mx*larg).toFixed(1)}" height="${Math.max(1,y2-y1-1).toFixed(1)}"/>`;}
      const yp=Y(lo+(poc+.5)*bh);svg+=`<line class="vfc-poc" x1="${pl}" x2="${W-pr}" y1="${yp}" y2="${yp}"/><text class="vfc-pt2" x="${pl+4}" y="${yp-4}">POC</text>`;}}
    // v9.87 SPECULATORI SUL PREZZO: posizione netta in % dei contratti aperti, a gradini (cambia al venerdi' dell'uscita),
    //   con una scala propria sulle candele visibili: lo zero e' la linea tratteggiata al centro, sopra = comprano,
    //   sotto = vendono. Valori sulla sinistra (la destra e' del prezzo). Area tenue per non coprire le candele.
    if(S.ind.cot&&O.cot&&O.cot.length){let m=0;for(let i=a0;i<=a1;i++)if(I.cot[i]!=null)m=Math.max(m,Math.abs(I.cot[i]));
     if(m>0){m*=1.12;const YC=v=>pt+PH/2-(v/m)*(PH/2-8),z0=YC(0);let pos="",neg="",dd="",su=false;
      for(let i=a0;i<=a1;i++){const v=I.cot[i];if(v==null){su=false;continue;}const x=X(i)-cw/2,y=YC(v);
       dd+=(su?"H"+x.toFixed(1)+"V"+y.toFixed(1):"M"+x.toFixed(1)+" "+y.toFixed(1))+"H"+(x+cw).toFixed(1);su=true;
       const r=`<rect x="${x.toFixed(1)}" y="${Math.min(y,z0).toFixed(1)}" width="${(cw+.4).toFixed(1)}" height="${Math.abs(y-z0).toFixed(1)}"/>`;if(v>=0)pos+=r;else neg+=r;}
      let u=null;for(let i=Math.min(N-1,a1);i>=a0&&u==null;i--)u=I.cot[i];const et=(y,t)=>`<text class="vfc-cpt" x="${pl+5}" y="${y}">${t}</text>`;
      svg+=`<g class="vfc-cp vfc-cpp">${pos}</g><g class="vfc-cn vfc-cpp">${neg}</g><line class="vfc-cz" x1="${pl}" x2="${W-pr}" y1="${z0}" y2="${z0}"/><path class="vfc-clp" d="${dd}"/>`+
       et(pt+14,"+"+fx(m/1.12,0)+"%")+et(z0-4,"0 · Speculatori")+et(pt+PH-6,"−"+fx(m/1.12,0)+"%");
      if(u!=null){const yu=YC(u);svg+=`<circle class="vfc-cdot ${u>=0?"su":"giu"}" cx="${X(Math.min(N-1,a1))}" cy="${yu}" r="3"/>`+
       (()=>{const xd=X(Math.min(N-1,a1)),tx=`${u>0?"+":""}${fx(u,1)}%`,lw=tx.length*6.6+8,sx=xd+6+lw>pl+PW;   // v9.208 vicino alla scala: testo a sinistra del punto
        return `<text class="vfc-cpv ${u>=0?"su":"giu"}" x="${sx?xd-6:xd+6}" y="${yu+4}"${sx?' text-anchor="end"':""}>${tx}</text>`;})();}}}
    if(S.ind.svolta&&d&&I.sv)for(const e of I.sv){if(e.i<a0||e.i>a1)continue;const x=X(e.i),c=B[e.i],su=e.t=="min",y=su?Y(c.l)+10:Y(c.h)-10,r=7;
     svg+=`<path class="vfc-sv ${su?"su":"giu"}" d="M${(x-r).toFixed(1)} ${(su?y+r:y-r).toFixed(1)}L${(x+r).toFixed(1)} ${(su?y+r:y-r).toFixed(1)}L${x.toFixed(1)} ${(su?y-r*.4:y+r*.4).toFixed(1)}Z"/>`;}
    if(S.ind.m200)svg+=`<path class="vfc-ma m200" d="${linea(I.m200,Y)}"/>`;
    if(S.ind.m50)svg+=`<path class="vfc-ma m50" d="${linea(I.m50,Y)}"/>`;
    // v9.382 INDICATORI TECNICI SOPRA LE CANDELE (ritagliati nell'area del prezzo: una media lontana non invade i riquadri sotto)
    if(S.tec.length){let q="",q1="",hit="";const H=d=>{hit+=`<path class="vfc-teh" d="${d}"/>`;return d;},P=(arr,c,ex)=>`<path class="vfc-te${ex||""}" style="stroke:${c}" d="${H(linea(arr,Y))}"/>`;   // v9.383 H: stessa linea, larga e trasparente, per prenderla col mouse
     const fascia=(alta,bassa,c)=>{let su="",giu="";for(let i=a0;i<=a1;i++){if(alta[i]==null||bassa[i]==null)continue;su+=(su?"L":"M")+X(i).toFixed(1)+" "+Y(alta[i]).toFixed(1);giu="L"+X(i).toFixed(1)+" "+Y(bassa[i]).toFixed(1)+giu;}
      return su?`<path class="vfc-tef" style="fill:${c}" d="${su+giu}Z"/>`:"";};
     for(const t of S.tec){if(!t.vis)continue;const R=tecSerie(t,S.tf);if(!R)continue;const c=t.col,q0=q;q="";hit="";
      if(t.id=="mm")q+=P(R.media,c);
      else if(t.id=="canale")q+=P(R.massimo,c)+P(R.minimo,c)+P(R.centro,c," tr");
      else if(t.id=="bollinger"||t.id=="keltner")q+=fascia(R.alta,R.bassa,c)+P(R.alta,c)+P(R.bassa,c)+P(R.media,c," tr");
      else if(t.id=="darvas"){   // v9.533 box: rettangolo dall'alto alla fine; pieno se valido per l'acquisto. Freccia = acquisto, punto = uscita, tratteggio rosso = stop
       for(const b of R.box){if(b.b<a0||b.a>a1||(t.v.mass!="no"&&!b.m&&!b.ok))continue;   // con "solo ai massimi" i box lontani dai massimi non si disegnano: meno rumore
        const x0=X(Math.max(a0,b.a))-cw/2,x1=X(Math.min(a1,b.b))+cw/2,y0=Y(b.t),y1=Y(b.f);
        q+=`<rect class="vfc-dvb${b.ok?" ok":""}" style="stroke:${c};fill:${c}" x="${x0.toFixed(1)}" y="${y0.toFixed(1)}" width="${Math.max(1,x1-x0).toFixed(1)}" height="${Math.max(1,y1-y0).toFixed(1)}"/>`;}
       let sd="",py=null;for(let i=a0;i<=a1;i++){const v=R.stop[i];if(v==null){py=null;continue;}const x=X(i),y=Y(v);   // stop a gradini: orizzontale finche' non sale, poi scalino verticale
        if(py==null)sd+=`M${(x-cw/2).toFixed(1)} ${y.toFixed(1)}`;else if(Math.abs(y-py)>.3)sd+=`L${(x-cw/2).toFixed(1)} ${py.toFixed(1)}L${(x-cw/2).toFixed(1)} ${y.toFixed(1)}`;sd+=`L${(x+cw/2).toFixed(1)} ${y.toFixed(1)}`;py=y;}
       q+=`<path class="vfc-te vfc-dvs" d="${H(sd)}"/><path class="vfc-teh" d="${H(linea(R.alto,Y))}"/>`;const r=Math.max(6,Math.min(9,cw*.6));
       for(const o of R.op){if(o.i>=a0&&o.i<=a1){const x=X(o.i),y=Y(B[o.i].l)+5;q+=`<path class="vfc-dva" d="M${(x-r).toFixed(1)} ${(y+r*1.3).toFixed(1)}L${(x+r).toFixed(1)} ${(y+r*1.3).toFixed(1)}L${x.toFixed(1)} ${y.toFixed(1)}Z"/>`;}
        if(o.u!=null&&o.u>=a0&&o.u<=a1)q+=`<circle class="vfc-dvx ${o.r>0?"su":"giu"}" cx="${X(o.u).toFixed(1)}" cy="${Y(o.pu).toFixed(1)}" r="${(r*.6).toFixed(1)}"/>`;}}
      else if(t.id=="salti"){   // v9.608 salto aperto = fascia fino all'ultima candela con la frequenza; chiuso = fascia tenue fino al giorno di chiusura
       for(const o of R.salti){const ap=o.u==null;if(ap&&o.p==null)continue;const b=ap?a1:o.u;if(b<a0||o.i>a1||b==o.i)continue;   // chiuso il giorno stesso: niente disegno, meno rumore
        const x0=X(Math.max(a0,o.i-.5)),x1=ap?W-pr:X(Math.min(a1,b)),y0=Y(Math.max(o.liv,o.ap)),y1=Y(Math.min(o.liv,o.ap));
        q+=`<rect class="vfc-sal ${o.s>0?"su":"giu"}${ap?" ap":""}" x="${x0.toFixed(1)}" y="${y0.toFixed(1)}" width="${Math.max(1,x1-x0).toFixed(1)}" height="${Math.max(1.5,y1-y0).toFixed(1)}"/>`;
        if(ap){const yl=Y(o.liv),tx=`${EN?"Closes":"Si chiude"} ${Math.round(o.p/10)} ${EN?"in":"su"} 10`,lw=tx.length*6.1+16,lx=W-pr-lw-8,ly=o.s>0?yl+5:yl-23;
         q+=`<line class="vfc-sall ${o.s>0?"su":"giu"}" x1="${x0.toFixed(1)}" x2="${(W-pr).toFixed(1)}" y1="${yl.toFixed(1)}" y2="${yl.toFixed(1)}"/><g class="vfc-salt"><rect x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" width="${lw.toFixed(1)}" height="18" rx="5"/><text x="${(lx+lw/2).toFixed(1)}" y="${(ly+12.6).toFixed(1)}">${tx}</text></g>`;}}}
      else if(t.id=="strcosto")q+=P(R.costo,c);   // v9.483 prezzo medio di carico di Strategy
      else if(t.id=="rpbande")q+=P(R.realizzato,"var(--b)")+P(R.caro,"#f3c75f"," tr")+P(R.moltocaro,"var(--s)"," tr");   // v9.481
      else if(t.id=="supertrend")q+=`<path class="vfc-te su" d="${H(linea(R.supertrend.map((v,i)=>R.verso[i]>0?v:null),Y))}"/><path class="vfc-te giu" d="${H(linea(R.supertrend.map((v,i)=>R.verso[i]<0?v:null),Y))}"/>`;
      else if(t.id=="sar"){const r=Math.max(1.2,Math.min(2.4,cw*.22));for(let i=a0;i<=a1;i++)if(R.sar[i]!=null)q+=`<circle class="vfc-ted" style="fill:${c}" cx="${X(i).toFixed(1)}" cy="${Y(R.sar[i]).toFixed(1)}" r="${r.toFixed(1)}"/>`;}
      else if(t.id=="ichimoku"){const av=R.avanti||0,sp=a=>a.map((_,i)=>i>=av?a[i-av]:null),A=sp(R.spanA),Bs=sp(R.spanB);   // le due linee della nuvola sono spostate avanti di `avanti` candele
       q+=fascia(A,Bs,c)+`<path class="vfc-te su fine" d="${H(linea(A,Y))}"/><path class="vfc-te giu fine" d="${H(linea(Bs,Y))}"/>`+P(R.tenkan,c)+P(R.kijun,"#f3c75f");}
      else if(R.vwap)q+=(R.alta&&R.alta.some(v=>v!=null)?fascia(R.alta,R.bassa,c)+P(R.alta,c," tr")+P(R.bassa,c," tr"):"")+P(R.vwap,c);   // v9.396 bande come TradingView
      else if(t.id=="svp"&&!d){let s0=a0;while(s0>0&&giornoDi(B[s0-1].t)==giornoDi(B[a0].t))s0--;   // ogni seduta (giorno di borsa) ha il suo profilo
       for(let i=s0;i<=a1;){const g0=giornoDi(B[i].t);let j=i;while(j+1<B.length&&giornoDi(B[j+1].t)==g0)j++;
        const pv=profiloVol(B,i,j,t.v.righe,t.v.va);if(pv){const x0=X(i)-cw/2,x1=X(j)+cw/2;q+=profiloSVG(pv,x0,(x1-x0)*.7,x1,Y);}i=j+1;}}
      else if(TLB(t.id)&&EB_IND.per[t.id].dove=="prezzo"){const L6=["linea","linea2","linea3","linea4","linea5","linea6"].filter(n=>R[n]&&R[n].some(v=>v!=null)),liv=TLB(t.id).gr,TAV=[c,"#5b9bff","#f3c75f","#4fd6a3","#f472b6","#fb923c"];
       // v9.700 livelli (pivot, massimi e minimi di prima, Fibonacci): a gradini, perche' il valore cambia di colpo; il resto linee normali
       const grad=(arr,col,ex)=>{let sd="",py=null;for(let i=a0;i<=a1;i++){const v=arr[i];if(v==null){py=null;continue;}const x=X(i),y=Y(v);if(py==null)sd+=`M${(x-cw/2).toFixed(1)} ${y.toFixed(1)}`;else if(Math.abs(y-py)>.3)sd+=`M${(x-cw/2).toFixed(1)} ${y.toFixed(1)}`;sd+=`H${(x+cw/2).toFixed(1)}`;py=y;}return `<path class="vfc-te${ex||""}" style="stroke:${col}" d="${H(sd)}"/>`;};
       if(liv)q+=L6.map((n,j)=>grad(R[n],liv==2?(j?j%2?"var(--s)":"var(--b)":c):liv==3?(j?"var(--b)":"var(--s)"):c,j&&liv!=3?" fine":"")).join("");
       else if(L6.length==3)q+=fascia(R.linea2,R.linea3,c)+P(R.linea2,c)+P(R.linea3,c)+P(R.linea,c," tr");
       else q+=L6.map((n,j)=>P(R[n],TAV[j],j&&L6.length>2?" fine":"")).join("");}
      // v9.700 frecce dei segnali per la biblioteca e per gli indicatori creati dall'utente (anche quelli nel riquadro sotto)
      if(TLB(t.id)&&t.zone!==false&&R.sig){const r=Math.max(4,Math.min(6.5,cw*.45));for(let i=a0;i<=a1;i++){const v=R.sig[i];if(!v)continue;const x=X(i);
        if(v>0){const y=Y(B[i].l)+5;q+=`<path class="vfc-srs su" d="M${(x-r).toFixed(1)} ${(y+r*1.3).toFixed(1)}L${(x+r).toFixed(1)} ${(y+r*1.3).toFixed(1)}L${x.toFixed(1)} ${y.toFixed(1)}Z"/>`;}
        else{const y=Y(B[i].h)-5;q+=`<path class="vfc-srs giu" d="M${(x-r).toFixed(1)} ${(y-r*1.3).toFixed(1)}L${(x+r).toFixed(1)} ${(y-r*1.3).toFixed(1)}L${x.toFixed(1)} ${y.toFixed(1)}Z"/>`;}}}
      // RSI: candele in ipervenduto (punto verde sotto) e in ipercomprato (punto rosso sopra)
      // v9.537 Stochastic RSI (Basso): segnali del libro sulle candele (solo dentro la fascia di rumore)
      if(t.id=="stochrsi"&&t.zone!==false&&R.sig){const r=Math.max(4,Math.min(6.5,cw*.45));for(let i=a0;i<=a1;i++){const v=R.sig[i];if(!v)continue;const x=X(i);
        if(v>0){const y=Y(B[i].l)+5;q+=`<path class="vfc-srs su" d="M${(x-r).toFixed(1)} ${(y+r*1.3).toFixed(1)}L${(x+r).toFixed(1)} ${(y+r*1.3).toFixed(1)}L${x.toFixed(1)} ${y.toFixed(1)}Z"/>`;}
        else{const y=Y(B[i].h)-5;q+=`<path class="vfc-srs giu" d="M${(x-r).toFixed(1)} ${(y-r*1.3).toFixed(1)}L${(x+r).toFixed(1)} ${(y-r*1.3).toFixed(1)}L${x.toFixed(1)} ${y.toFixed(1)}Z"/>`;}}}
      if((t.id=="rsi"||t.id=="puell")&&t.zone!==false){const r=Math.max(1.6,Math.min(3,cw*.28));for(let i=a0;i<=a1;i++){const v=(R.rsi||R.puell)[i];if(v==null)continue;
        if(v<=t.v.basso)q+=`<circle class="vfc-tez su" cx="${X(i).toFixed(1)}" cy="${(Y(B[i].l)+r+5).toFixed(1)}" r="${r.toFixed(1)}"/>`;
        else if(v>=t.v.alto)q+=`<circle class="vfc-tez giu" cx="${X(i).toFixed(1)}" cy="${(Y(B[i].h)-r-5).toFixed(1)}" r="${r.toFixed(1)}"/>`;}}
      q=q0+(q?`<g class="vfc-teg" data-tu="${t.u}">${q}${hit}</g>`:"");}
     if(q)svg+=`<clipPath id="vfcclipte"><rect x="${pl}" y="${pt}" width="${PW}" height="${PH}"/></clipPath><g clip-path="url(#vfcclipte)">${q}</g>`;}
    const tag=(y,txt,cl)=>`<rect class="vfc-rt ${cl}" x="${W-pr+1}" y="${(y-9).toFixed(1)}" width="${pr-2}" height="18" rx="3"/><text class="vfc-rtt" x="${W-pr+6}" y="${(y+4).toFixed(1)}">${txt}</text>`;
    const ult=arr=>{for(let i=Math.min(N-1,a1);i>=a0;i--)if(arr[i]!=null)return arr[i];return null;};
    // v9.165 LIVELLI 55 GIORNI: giornaliero = linea a gradini (storia, si vedono le rotture passate) + livello di oggi fino
    //   alla scala; orario / 4 ore = solo i livelli di oggi, da bordo a bordo. Etichetta col prezzo sulla scala; se il
    //   livello e' fuori dalla vista l'etichetta resta sul bordo con la freccia (il livello non sparisce mai).
    if(L55){const R=W-pr;
     for(const [arr,v,cl,nome] of [[L55.up,L55.su,"su","Max 55 g"],[L55.dn,L55.giu,"giu","Min 55 g"]]){if(v==null)continue;
      let dd="";
      if(S.tf=="d"){let su=false;for(let i=a0;i<=a1;i++){const u=arr[i];if(u==null){su=false;continue;}const x=X(i)-cw/2,y=Y(u).toFixed(1);
        dd+=(su?"L"+x.toFixed(1)+" "+y:"M"+x.toFixed(1)+" "+y)+"H"+(x+cw).toFixed(1);su=true;}
       if(a1>=N-1){const x=X(N-1)+cw/2,y=Y(v).toFixed(1);dd+=(dd?"L":"M")+x.toFixed(1)+" "+y+"H"+R;}}
      else dd=`M${pl} ${Y(v).toFixed(1)}H${R}`;
      svg+=`<path class="vfc-l55 ${cl}" d="${dd}"/>`;
      const y=Y(v);
      if(y>=pt&&y<=pt+PH){svg+=`<text class="vfc-l55t ${cl}" x="${R-6}" y="${(cl=="su"?y-5:y+13).toFixed(1)}" text-anchor="end">${nome}</text>`;
       L55T.push([y,fmt(v),"l55 "+cl]);}
      else{const ye=y<pt?pt+9:pt+PH-9;L55T.push([ye,(y<pt?"▲":"▼")+fmt(v),"l55 "+cl,1]);}}}
    // v9.401 ALGORITMO RANGE 5G: giornaliero = ventaglio dall'ultima candela ai prossimi 5 giorni (bordo alto, centro,
    //   bordo basso); orario / 4 ore / settimanale = bordi a 5 giorni come linee orizzontali. Etichette sulla scala.
    if(RG){const R=W-pr,u=RG.c,z=RG.f[4],pc=v=>(v>=u?"+":"−")+fx(Math.abs(v/u-1)*100,1)+"%";
     const KG=candeleGiorno(S.tf);   // v9.403 il ventaglio dura 5 giorni di borsa anche su orario e 4 ore
     if(KG){const x0=X(N-.5),P=i=>X(N-1+RG.f[i][0]*KG).toFixed(1);   // v9.402 parte subito dopo l'ultima candela, non sopra
      const al=RG.f.map((f,i)=>P(i)+" "+Y(f[3]).toFixed(1)),ba=RG.f.map((f,i)=>P(i)+" "+Y(f[1]).toFixed(1)),ce=RG.f.map((f,i)=>P(i)+" "+Y(f[2]).toFixed(1)),o=x0.toFixed(1)+" "+Y(u).toFixed(1);
      const tn=(()=>{const F=rngFix();return F&&Date.now()<=F.sc?" tenue":"";})();
      // v9.402 (Ya: "tutto verde non si capisce se su o giu'") meta' alta verde = fin dove puo' salire, meta' bassa rossa = fin dove puo' scendere
      svg+=`<path class="vfc-rgf su${tn}" d="M${o}L${al.join("L")}L${ce.slice().reverse().join("L")}Z"/><path class="vfc-rgf giu${tn}" d="M${o}L${ce.join("L")}L${ba.slice().reverse().join("L")}Z"/><path class="vfc-rgl su${tn}" d="M${o}L${al.join("L")}"/><path class="vfc-rgl giu${tn}" d="M${o}L${ba.join("L")}"/><path class="vfc-rgc${tn}" d="M${o}L${ce.join("L")}"/>`;}
     else{svg+=`<path class="vfc-rgl giu" d="M${pl} ${Y(z[1]).toFixed(1)}H${R}" stroke-dasharray="6 4"/><path class="vfc-rgl su" d="M${pl} ${Y(z[3]).toFixed(1)}H${R}" stroke-dasharray="6 4"/>`;}
     const FX=rngFix();
     if(FX&&Date.now()<=FX.sc){const zf=FX.f[4];
      if(KG){let i0=-1;for(let i=N-1;i>=0;i--)if(B[i].t<=FX.t){i0=i;break;}   // giorno 1 = candela del momento in cui hai fissato
       if(i0>=0){const P=i=>X(i0+FX.f[i][0]*KG).toFixed(1),o=X(i0+.5).toFixed(1)+" "+Y(FX.c).toFixed(1);
        const al=FX.f.map((f,i)=>P(i)+" "+Y(f[3]).toFixed(1)),ba=FX.f.map((f,i)=>P(i)+" "+Y(f[1]).toFixed(1)),ce=FX.f.map((f,i)=>P(i)+" "+Y(f[2]).toFixed(1));
        // fissato = stessi colori (verde su, rosso giu'), pieno; punto ambra = il tuo ingresso
        svg+=`<path class="vfc-rgf su" d="M${o}L${al.join("L")}L${ce.slice().reverse().join("L")}Z"/><path class="vfc-rgf giu" d="M${o}L${ce.join("L")}L${ba.slice().reverse().join("L")}Z"/><path class="vfc-rgxl su" d="M${o}L${al.join("L")}"/><path class="vfc-rgxl giu" d="M${o}L${ba.join("L")}"/><circle class="vfc-rgxo" cx="${X(i0+.5).toFixed(1)}" cy="${Y(FX.c).toFixed(1)}" r="4"/>`;}}
      else svg+=`<path class="vfc-rgxl giu" d="M${pl} ${Y(zf[1]).toFixed(1)}H${R}"/><path class="vfc-rgxl su" d="M${pl} ${Y(zf[3]).toFixed(1)}H${R}"/>`;
      for(const [v,cl] of [[zf[3],"rng su"],[zf[1],"rng giu"]]){const y=Y(v);if(y>=pt&&y<=pt+PH)L55T.push([y,fmt(v),cl]);}}
     for(const [v,cl] of [[z[3],"rng su"],[z[1],"rng giu"]]){const y=Y(v);if(y>=pt&&y<=pt+PH)L55T.push([y,fmt(v),cl]);else L55T.push([y<pt?pt+9:pt+PH-9,(y<pt?"▲":"▼")+fmt(v),cl,1]);}
     const lb=leg.querySelector(".lg-rngv .rg-lo");
     if(!lb)leg.innerHTML=legSK(S.tf);
     else{const q=c=>leg.querySelector(".lg-rngv "+c);lb.textContent=fmt(z[1]);q(".rg-hi").textContent=fmt(z[3]);q(".rg-lop").textContent=pc(z[1]);q(".rg-hip").textContent=pc(z[3]);const da=q(".rg-da");if(da)da.textContent=rngDa(RG);leg.querySelector(".lg-rngv").classList.toggle("vec",!!RG.vec);}}   // legenda coi valori appena il calcolo e' pronto
    // v9.382 la barra dei disegni (a sinistra, alta) non copre piu' il nome del riquadro: dove si sovrappone, il nome parte alla sua destra
    const dtR=(G.panes||[]).length?(()=>{const e=W0.querySelector(".vfc-dt");if(!e||!e.offsetWidth)return null;const a=e.getBoundingClientRect(),b=g.getBoundingClientRect();return a.left-b.left<60?{x:a.right-b.left+6,y1:a.top-b.top,y2:a.bottom-b.top}:null;})():null;
    if((G.panes||[]).length){const yr=pt+PH+5,xc=pl+(W-pl-pr)/2;svg+=`<line class="vfc-pgrip" x1="${xc-14}" x2="${xc+14}" y1="${yr}" y2="${yr}"/>`;}
    for(const P of G.panes||[]){P.Y=null;const r0=P.y0,h=P.h,TXT=t=>`<text class="vfc-rl" x="${dtR&&r0+14>dtR.y1&&r0<dtR.y2?Math.max(pl+4,Math.round(dtR.x)):pl+4}" y="${r0+12}">${t}</text>`;
     svg+=`<rect class="vfc-rb" x="${pl}" y="${r0}" width="${PW}" height="${h}"/>`;
     // v9.382 riquadro di un indicatore tecnico: scala fissa (RSI, Stocastico, MFI, Williams) o sui valori a schermo
     if(P.k[1]==":"){const t=S.tec.find(z=>"t:"+z.u==P.k),R=t&&tecSerie(t,S.tf);if(!R)continue;const c=t.col,id=t.id,lb=TLB(id),LN=EB_IND.per[id].linee.filter(n=>!lb||(R[n]&&R[n].some(v=>v!=null)));if(!LN.length)continue;
      const fisso={rsi:[0,100],stochrsi:[0,100],stocastico:[0,100],mfi:[0,100],williams:[-100,0],sinewave:[-1.15,1.15]}[id]||(lb&&lb.sc)||null,liv=lb?(R.livelli||[]).slice().sort((a,b)=>b-a):{btcusd:[0,-t.v.s],puell:[t.v.alto,t.v.basso],rsi:[t.v.alto,t.v.basso],stochrsi:[t.v.alto,t.v.basso],stocastico:[80,20],mfi:[80,20],williams:[-20,-80],cci:[100,-100],macd:[0],stracq:[0],rischio:[0],dpo:[0],sinewave:[0],roc:[0],momentum:[0],mvrvmom:[0],mvrvgg:[0]}[id]||[];
      let lo=Infinity,hi=-Infinity;
      if(fisso){lo=fisso[0];hi=fisso[1];}
      else{for(const n of LN)for(let i=a0;i<=a1;i++){const v=R[n][i];if(v!=null){if(v<lo)lo=v;if(v>hi)hi=v;}}
       if(!isFinite(lo)){svg+=TXT(tecEt(t));continue;}
       if(liv.length==1||id=="volume"||id=="adx"){lo=Math.min(lo,0);hi=Math.max(hi,0);}
       if(!(hi>lo))hi=lo+(Math.abs(lo)||1);}
      const mg=fisso?0:14,YR=v=>r0+mg+(hi-v)/(hi-lo)*(h-mg-(fisso?0:3));P.Y=YR;P.tid=id;const col2={linea2:c=="#f3c75f"?"#5b9bff":"#f3c75f",linea3:c=="#38bdf8"?"#f472b6":"#38bdf8",linea4:"#4fd6a3",linea5:"#fb923c",linea6:"#f472b6",segnale:"#f3c75f",d:"#f3c75f",media:"#f3c75f",lead:"#f3c75f",piu:"var(--b)",meno:"var(--s)",sopra2:"#f3c75f",sopra3:"var(--s)"};
      const dentro=l=>l>lo&&l<hi;
      if(liv.length==2&&fisso)svg+=`<rect class="vfc-tz" style="fill:${c}" x="${pl}" y="${YR(liv[0]).toFixed(1)}" width="${PW}" height="${(YR(liv[1])-YR(liv[0])).toFixed(1)}"/>`;
      // v9.432 Sinewave: fasce grigie dove Ehlers vede una tendenza (lì gli incroci di ciclo non valgono)
      if(id=="sinewave"&&R.tendenza){let i0=-1;const fascia=(a,b)=>{svg+=`<rect class="vfc-swt" x="${(X(a)-cw/2).toFixed(1)}" y="${r0}" width="${(X(b)-X(a)+cw).toFixed(1)}" height="${h}"/>`;};
       for(let i=a0;i<=a1+1;i++){const on=i<=a1&&R.tendenza[i]==1;if(on&&i0<0)i0=i;if(!on&&i0>=0){fascia(i0,i-1);i0=-1;}}}
      for(const l of liv)if(l==0||dentro(l))svg+=`<line class="vfc-r37" x1="${pl}" x2="${W-pr}" y1="${YR(l).toFixed(1)}" y2="${YR(l).toFixed(1)}"/>`;
      // v9.478 MVRV Giorni consecutivi: tre aree piene (verde, gialla, rossa) dallo zero al conteggio
      if(id=="mvrvgg"){const z=YR(0).toFixed(1);[["sopra1","var(--b)"],["sopra2","#f3c75f"],["sopra3","var(--s)"]].forEach(([k,col])=>{let d="",ap=false;
        for(let i=a0;i<=a1+1;i++){const v=i<=a1?R[k][i]:null;if(v!=null&&v>0){if(!ap){d+=`M${X(i).toFixed(1)} ${z}`;ap=true;}d+=`L${X(i).toFixed(1)} ${YR(v).toFixed(1)}`;}else if(ap){d+=`L${X(i-1).toFixed(1)} ${z}Z`;ap=false;}}
        if(d)svg+=`<path class="vfc-oca" style="fill:${col}" d="${d}"/>`;});}
      // v9.482 Bitcoin e dollaro: sfondo verde dove il dollaro e' sotto la soglia (calo deciso)
      if(id=="btcusd"){let i0=-1;const s0=-t.v.s,fz=(a,b)=>{svg+=`<rect class="vfc-dlz" x="${(X(a)-cw/2).toFixed(1)}" y="${r0}" width="${(X(b)-X(a)+cw).toFixed(1)}" height="${h}"/>`;};
       for(let i=a0;i<=a1+1;i++){const on=i<=a1&&R.dollaro[i]!=null&&R.dollaro[i]<=s0;if(on&&i0<0)i0=i;if(!on&&i0>=0){fz(i0,i-1);i0=-1;}}}
      // v9.503 Sharpe, Sortino e Calmar: tre aree piene dallo zero, Sortino (blu) dietro, Sharpe (rosa), Calmar (arancio) davanti
      if(id=="rischio"){const z=YR(0).toFixed(1);RKCOL.forEach(([k,col])=>{let d="",ap=false;
        for(let i=a0;i<=a1+1;i++){const v=i<=a1?R[k][i]:null;if(v!=null){if(!ap){d+=`M${X(i).toFixed(1)} ${z}`;ap=true;}d+=`L${X(i).toFixed(1)} ${YR(v).toFixed(1)}`;}else if(ap){d+=`L${X(i-1).toFixed(1)} ${z}Z`;ap=false;}}
        if(d)svg+=`<path class="vfc-oca" style="fill:${col};opacity:.9" d="${d}"/>`;});}
      const barre=id=="macd"||id=="mvrvmom"||id=="stracq"||lb?R.istogramma:id=="volume"?R.volume:null;
      if(barre){let su="",giu="";const z=YR(0),bw=Math.max(1,cw*.6);for(let i=a0;i<=a1;i++){const v=barre[i];if(v==null)continue;const y=YR(v),up=id=="volume"?B[i].c>=B[i].o:v>=0;
        const r=`<rect x="${(X(i)-bw/2).toFixed(1)}" y="${Math.min(y,z).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(.6,Math.abs(y-z)).toFixed(1)}"/>`;if(up)su+=r;else giu+=r;}
       svg+=`<g class="vfc-tbr su">${su}</g><g class="vfc-tbr giu">${giu}</g>`;}
      const righe=id=="rischio"?[]:LN.filter(n=>n!="istogramma"&&!(id=="volume"&&n=="volume"));   // v9.503 aree al posto delle linee
      const c1=id=="mvrvgg"?"var(--b)":id=="rischio"?RKCOL[1][1]:c;
      righe.slice().reverse().forEach(n=>{svg+=`<path class="vfc-te${n==righe[0]?"":" fine"}" style="stroke:${n==righe[0]?c1:col2[n]||c}" d="${linea(R[n],YR)}"/>`;});
      svg+=TXT(tecEt(t));
      const pr0=LN[0],u=ult(R[pr0]),ty=u!=null?Math.max(r0+9,Math.min(r0+h-9,YR(u))):null;
      destra+=(h>=50?liv.filter(l=>(l==0||dentro(l))&&(ty==null||Math.abs(YR(l)-ty)>=16)).map(l=>`<text class="vfc-ax" x="${W-pr+6}" y="${(YR(l)+4).toFixed(1)}">${fx(l,0)}</text>`).join(""):"")+
       (u!=null?`<rect class="vfc-rt" style="fill:${c1}" x="${W-pr+1}" y="${(ty-9).toFixed(1)}" width="${pr-2}" height="18" rx="3"/><text class="vfc-rtt" x="${W-pr+6}" y="${(ty+4).toFixed(1)}">${tecV(t,u)}</text>`:"");
      svg+=`<rect class="vfc-teq" data-tu="${t.u}" x="${pl}" y="${r0}" width="${PW}" height="${h}"/>`;   // v9.383 doppio clic e tasto destro sul riquadro
      continue;}
     if(P.k=="cotx"){const YR=v=>r0+(100-v)/100*h,u=ult(I.cotx);P.Y=YR;
      // zone: sopra 80 ipercomprato (rosso tenue), sotto 20 ipervenduto (verde tenue); linea a gradini come il report
      let dd="",su=false;for(let i=a0;i<=a1;i++){const v=I.cotx[i];if(v==null){su=false;continue;}const x=X(i)-cw/2,y=YR(v);
       dd+=(su?"H"+x.toFixed(1)+"V"+y.toFixed(1):"M"+x.toFixed(1)+" "+y.toFixed(1))+"H"+(x+cw).toFixed(1);su=true;}
      svg+=`<rect class="vfc-cxa" x="${pl}" y="${r0}" width="${PW}" height="${YR(80)-r0}"/><rect class="vfc-cxb" x="${pl}" y="${YR(20)}" width="${PW}" height="${r0+h-YR(20)}"/>`+
       `<line class="vfc-r37" x1="${pl}" x2="${W-pr}" y1="${YR(80)}" y2="${YR(80)}"/><line class="vfc-r37" x1="${pl}" x2="${W-pr}" y1="${YR(20)}" y2="${YR(20)}"/>`+
       `<path class="vfc-cx" d="${dd}"/>`+TXT("COT Index · 3 anni");
      destra+=(h>=50?[80,20].filter(l=>u==null||Math.abs(YR(l)-YR(u))>=16).map(l=>`<text class="vfc-ax" x="${W-pr+6}" y="${YR(l)+4}">${l}</text>`).join(""):"")+
       (u!=null?tag(YR(u),fx(u,0),"cotx"+(u>=80?" alto":u<=20?" basso":"")):"");}
     // v9.441 riquadro COT: SPECULATORI (azzurro) E COMMERCIALI (grigio) in % dei contratti aperti, a gradini come il
     //   report, scala simmetrica sulle candele visibili (zero al centro), pallino a ogni incrocio: verde = speculatori
     //   sopra i commerciali, rosso = sotto. A destra gli ultimi valori delle due linee.
     if(P.k=="coti"){let m=0;for(let i=a0;i<=a1;i++){if(I.cot[i]!=null)m=Math.max(m,Math.abs(I.cot[i]));if(I.cmc[i]!=null)m=Math.max(m,Math.abs(I.cmc[i]));}
      m=(m||1)*1.08;const YR=v=>r0+14+(m-v)/(2*m)*(h-17);P.Y=YR;const   /* sopra restano 14 px per il titolo del riquadro */gr=arr=>{let dd="",su=false;for(let i=a0;i<=a1;i++){const v=arr[i];if(v==null){su=false;continue;}const x=X(i)-cw/2,y=YR(v);
       dd+=(su?"H"+x.toFixed(1)+"V"+y.toFixed(1):"M"+x.toFixed(1)+" "+y.toFixed(1))+"H"+(x+cw).toFixed(1);su=true;}return dd;};
      svg+=`<line class="vfc-r37" x1="${pl}" x2="${W-pr}" y1="${YR(0).toFixed(1)}" y2="${YR(0).toFixed(1)}"/><path class="vfc-ccm" d="${gr(I.cmc)}"/><path class="vfc-cnc" d="${gr(I.cot)}"/>`;
      for(const e of I.inc){if(e.i<a0||e.i>a1||I.cot[e.i]==null)continue;svg+=`<circle class="vfc-cinc ${e.v>0?"su":"giu"}" cx="${(X(e.i)-cw/2).toFixed(1)}" cy="${YR(I.cot[e.i]).toFixed(1)}" r="${h>=50?3.5:2.5}"/>`;}
      svg+=TXT(EN?"Speculators and commercials · % OI":"Speculatori e commerciali · % OI");
      const un=ult(I.cot),uc=ult(I.cmc);let yn=un!=null?Math.max(r0+9,Math.min(r0+h-9,YR(un))):null,yc=uc!=null?Math.max(r0+9,Math.min(r0+h-9,YR(uc))):null;
      if(yn!=null&&yc!=null&&Math.abs(yn-yc)<19){const md=(yn+yc)/2,sp=yn<=yc?-1:1;yn=Math.max(r0+9,Math.min(r0+h-9,md+sp*9.5));yc=Math.max(r0+9,Math.min(r0+h-9,md-sp*9.5));}
      destra+=(yc!=null?tag(yc,(uc>0?"+":"")+fx(uc,0)+"%","ccm"):"")+(yn!=null?tag(yn,(un>0?"+":"")+fx(un,0)+"%","cnc"):"");}
     if(P.k=="rsi"){const YR=v=>r0+(100-v)/100*h,u=ult(I.rsi);P.Y=YR;
      svg+=`<rect class="vfc-rz7" x="${pl}" y="${YR(70)}" width="${PW}" height="${YR(30)-YR(70)}"/><line class="vfc-r37" x1="${pl}" x2="${W-pr}" y1="${YR(70)}" y2="${YR(70)}"/><line class="vfc-r37" x1="${pl}" x2="${W-pr}" y1="${YR(30)}" y2="${YR(30)}"/>`+
       `<path class="vfc-rsi" d="${linea(I.rsi,YR)}"/>`+TXT("RSI 14");
      destra+=(h>=50?[70,30].filter(l=>u==null||Math.abs(YR(l)-YR(u))>=16).map(l=>`<text class="vfc-ax" x="${W-pr+6}" y="${YR(l)+4}">${l}</text>`).join(""):"")+(u!=null?tag(YR(u),fx(u,0),"rsi"+(u>=70||u<=30?" alto":"")):"");}
     if(P.k=="atr"){let m=0;for(let i=a0;i<=a1;i++)if(I.atr[i]!=null)m=Math.max(m,I.atr[i]);m=m*1.15||1;const YA=v=>r0+h-(v/m)*(h-14),u=ult(I.atr);P.Y=YA;
      // regime: striscia colorata alla base, una cella per candela
      for(let i=a0;i<=a1;i++){const rg=I.reg[i];if(rg==null||rg==1)continue;svg+=`<rect class="vfc-rg${rg}" x="${(X(i)-cw/2).toFixed(1)}" y="${r0+h-4}" width="${(cw+.4).toFixed(1)}" height="4"/>`;}
      svg+=`<path class="vfc-atr" d="${linea(I.atr,YA)}"/>`+TXT(S.tf=="d"?"ATR 14 · % al giorno":S.tf=="w"?"ATR 14 · % a settimana":S.tf=="m"?"ATR 14 · % al mese":"ATR 14 · % all'ora");
      if(u!=null)destra+=tag(YA(u),fx(u,2)+"%","atr");}
     if(P.k=="cot"){let m=0;for(let i=a0;i<=a1;i++)if(I.cot[i]!=null)m=Math.max(m,Math.abs(I.cot[i]));m=(m||1)*1.15;
      const YC=v=>r0+h/2-(v/m)*(h/2-6),z0=YC(0);P.Y=YC;let pos="",neg="",dd="",su=false,px=null;
      for(let i=a0;i<=a1;i++){const v=I.cot[i];if(v==null){su=false;continue;}const x=X(i)-cw/2,y=YC(v);
       dd+=(su?"H"+x.toFixed(1)+"V"+y.toFixed(1):"M"+x.toFixed(1)+" "+y.toFixed(1))+"H"+(x+cw).toFixed(1);su=true;
       const r=`<rect x="${x.toFixed(1)}" y="${Math.min(y,z0).toFixed(1)}" width="${(cw+.4).toFixed(1)}" height="${Math.abs(y-z0).toFixed(1)}"/>`;if(v>=0)pos+=r;else neg+=r;}
      const u=ult(I.cot);
      svg+=`<g class="vfc-cp">${pos}</g><g class="vfc-cn">${neg}</g><line class="vfc-r37" x1="${pl}" x2="${W-pr}" y1="${z0}" y2="${z0}"/><path class="vfc-cl" d="${dd}"/>`+TXT("Speculatori · % open interest");
      destra+=(h>=50?`<text class="vfc-ax" x="${W-pr+6}" y="${z0+4}">0</text>`:"")+(u!=null?tag(YC(u),(u>0?"+":"")+fx(u,1)+"%",u>=0?"su":"giu"):"");}
     // v9.169 DOLLARO (DXY): distanza % dalla media a 50 giorni, fascia normale (10-90% dei 2 anni prima) in blu tenue,
     //   giorni oltre la fascia colorati (rosso = dollaro esteso in alto, verde = in basso). Solo nel giornaliero.
     if(P.k=="dxy"){
      if(S.tf!="d")svg+=TXT(W<600?"DXY · solo nel giornaliero":"Dollaro (DXY) · solo nel grafico giornaliero");
      else{dxyGrafico();const X2=S.DXY;
       if(!X2)svg+=TXT("Dollaro (DXY)"+(X2===null?" · non disponibile":" · carico…"));
       else{let m=2;for(let i=a0;i<=a1;i++)for(const a of [X2.e,X2.hi,X2.lo])if(a[i]!=null)m=Math.max(m,Math.abs(a[i]));m*=1.1;
        const YD=v=>r0+h/2-v/m*(h/2-5);P.Y=YD;let su="",giu="",band="",band2="",dd="",on=false;
        for(let i=a0;i<=a1;i++){const v=X2.e[i];if(v==null){on=false;continue;}const x=X(i);
         dd+=(on?"L":"M")+x.toFixed(1)+" "+YD(v).toFixed(1);on=true;
         if(X2.hi[i]!=null){band+=(band?"L":"M")+x.toFixed(1)+" "+YD(X2.hi[i]).toFixed(1);band2=" L"+x.toFixed(1)+" "+YD(X2.lo[i]).toFixed(1)+band2;
          const r=`<rect x="${(x-cw/2).toFixed(1)}" y="${r0}" width="${(cw+.4).toFixed(1)}" height="${h}"/>`;if(v>=X2.hi[i])su+=r;else if(v<=X2.lo[i])giu+=r;}}
        svg+=(band?`<path class="vfc-dxb" d="${band}${band2} Z"/>`:"")+`<g class="vfc-dxa">${su}</g><g class="vfc-dxz">${giu}</g>`+
         `<line class="vfc-r37" x1="${pl}" x2="${W-pr}" y1="${YD(0).toFixed(1)}" y2="${YD(0).toFixed(1)}"/><path class="vfc-dxl" d="${dd}"/>`+
         TXT(W<600?"DXY · dist. media 50 g":"Dollaro (DXY) · distanza dalla media a 50 giorni");
        const u=ult(X2.e),k=Math.min(N-1,a1);
        if(u!=null){const cl=(X2.hi[k]!=null&&u>=X2.hi[k])||(X2.lo[k]!=null&&u<=X2.lo[k])?"dxa":"dx";/* v9.172 arancio = esteso */destra+=tag(YD(u),(u>0?"+":"")+fx(u,2)+"%",cl);}}}}
     if(P.k=="cor"){const YK=v=>r0+h/2-v*(h/2-6);P.Y=YK;
      svg+=`<line class="vfc-r37" x1="${pl}" x2="${W-pr}" y1="${YK(0)}" y2="${YK(0)}"/>`;
      if(S.tf!="d")svg+=TXT("Correlazione · solo nel grafico giornaliero");
      else{correlazioni();const C=S.COR;let et="";
       if(C)for(const [k,,nome] of RIF){if(!C[k])continue;svg+=`<path class="vfc-cor ${k}" d="${linea(C[k],YK)}"/>`;const u=ult(C[k]);et+=`<tspan class="vfc-k${k}"> ● </tspan>${nome}${u!=null?" "+(u>0?"+":"")+fx(u,2):""}`;}
       svg+=`<text class="vfc-rl" x="${pl+4}" y="${r0+12}">${W<600?"Correl. 60 s.":"Correlazione 60 sedute"}${C===undefined||S.CORc?" · carico…":C===null?" · non disponibile":""}${et}</text>`;
       if(h>=50)destra+=`<text class="vfc-ax" x="${W-pr+6}" y="${YK(1)+8}">+1</text><text class="vfc-ax" x="${W-pr+6}" y="${YK(0)+4}">0</text><text class="vfc-ax" x="${W-pr+6}" y="${YK(-1)}">&minus;1</text>`;}}}}
   // v9.116 DISEGNI dell'utente: nello stesso <svg> e nello stesso passaggio del grafico (si muovono con lui, niente
   //   sfarfallio), ritagliati sull'area dei prezzi; le etichette di prezzo e data vanno sulle scale (dlab, dopo)
   let dlab="";if(SK){const r=disegniSvg(X,Y,v);svg+=r.svg;dlab=r.lab;try{svg+=rpStorico();}catch(_){}}
   svg+=`<line class="vfc-x" x1="0" x2="0" y1="${pt}" y2="${H-pb}" visibility="hidden"/><line class="vfc-y" x1="${pl}" x2="${W-pr}" y1="0" y2="0" visibility="hidden"/></g>`;
   // v8.88 SCALA DEI PREZZI COME TRADINGVIEW: livelli "tondi" (passo 1, 2 o 5 x 10^n, circa uno ogni 48 px) che restano
   // fermi mentre si sposta il grafico (prima 5 livelli calcolati sui bordi: i numeri cambiavano a ogni fotogramma)
   const grezzo=(hi-lo)/Math.max(2,PH/48),e10=Math.pow(10,Math.floor(Math.log10(grezzo))),r=grezzo/e10;
   let passo=(r<=1?1:r<=2?2:r<=5?5:10)*e10;
   // almeno 4 livelli visibili: se sono meno si scende al passo tondo piu' piccolo (5 -> 2 -> 1 -> 0,5 ...)
   const conta=q=>Math.floor(hi/q)-Math.ceil(lo/q)+1;
   for(let k=0;k<4&&conta(passo)<4;k++){const m=passo/Math.pow(10,Math.floor(Math.log10(passo)+1e-9));passo=passo*(m>4.9?.4:.5);}
   const dec=Math.max(0,-Math.floor(Math.log10(passo)+1e-9)+(String(+(passo/Math.pow(10,Math.floor(Math.log10(passo)+1e-9))).toFixed(1)).includes(".5")?1:0));G.dec=dec;
   const fmtA=v=>(Math.abs(v)<1e-9?0:v).toLocaleString(EB_LOC,{minimumFractionDigits:dec,maximumFractionDigits:dec,useGrouping:"always"});   // v9.505 niente "-0" sull'asse
   // ultimo prezzo: linea tratteggiata ed etichetta colorata sulla scala (verde se l'ultima candela sale, rossa se scende)
   // v9.162 con il prezzo live (fondatore) l'ultimo prezzo e' quello del giro, non la chiusura dell'ultima candela
   const U=B[N-1],LV=S.vivo&&S.vivo.t*1000>=U.t-864e5?S.vivo:null,PU=LV?LV.p:U.c,yu=Y(PU);
   // v9.165/v9.166 etichette dei livelli 55 giorni sulla scala: mai sopra quelle dei disegni; se toccano l'etichetta
   //   dell'ultimo prezzo (Ya, 03/12: "55.180,7" copriva il prezzo di Bitcoin) si spostano appena sopra o sotto
   for(let [y,txt,cl,bordo] of L55T){if(yu>=pt&&yu<=pt+PH&&Math.abs(y-yu)<18)y=Math.max(pt+9,Math.min(pt+PH-9,y>=yu?yu+18:yu-18));
    if(Math.abs(y-yu)<17&&yu>=pt&&yu<=pt+PH)y=y>=yu?yu-18:yu+18;           // al bordo: dall'altra parte
    if(DY.some(q=>Math.abs(q-y)<18)||LY.some(q=>Math.abs(q-y)<18))continue;LY.push(y);
    destra+=`<rect class="vfc-rt ${cl}" x="${W-pr+1}" y="${(y-9).toFixed(1)}" width="${pr-2}" height="18" rx="3"/><text class="vfc-rtt" x="${W-pr+(bordo?3:6)}" y="${(y+4).toFixed(1)}"${bordo?' style="font-size:9.5px;letter-spacing:-.2px"':""}>${txt}</text>`;}
   // v9.55 il numero della scala sotto l'etichetta dell'ultimo prezzo non si scrive (prima si vedeva mezzo, coperto)
   for(let p=Math.ceil(lo/passo)*passo;p<=hi;p+=passo){const y=Y(p);if(y<pt+6||y>pt+PH-4)continue;
    svg+=`<line class="vfc-gr" x1="${pl}" x2="${W-pr}" y1="${y}" y2="${y}"/>`+(Math.abs(y-yu)<15||DY.some(q=>Math.abs(y-q)<15)||LY.some(q=>Math.abs(y-q)<15)?"":`<text class="vfc-ax" x="${W-pr+6}" y="${y+4}">${fmtA(p)}</text>`);}
   if(yu>=pt&&yu<=pt+PH){const c=PU>=U.o?"su":"giu";
    svg+=`<line class="vfc-ul ${c}" x1="${pl}" x2="${W-pr}" y1="${yu}" y2="${yu}"/><rect class="vfc-ut ${c}" x="${W-pr+1}" y="${yu-9}" width="${pr-2}" height="18" rx="3"/><text class="vfc-utt" x="${W-pr+6}" y="${yu+4}">${fmt(PU)}</text>`
;}
   // v9.164 (Ya, 02/12/2026: "sotto l'icona dello schermo intero") stato del prezzo a destra della riga della legenda:
   //   "In diretta" con il pallino che pulsa (WebSocket) oppure "Prezzo delle HH:MM" (giro ogni 15 minuti). Fuori dal
   //   disegno: non copre mai candele, notizie o valori delle linee.
   statoPrezzo(LV);
   svg+=destra;
   svg+=dlab;                                                   // v9.116 prezzi e date dei disegni sulle scale                                                 // v9.57 etichette dei riquadri sulla scala di destra
   // v9.58 timeframe scritto sul grafico (si legge anche quando la barra dei pulsanti e' fuori schermo)
   // v9.90 (Ya, 29/11/2026) tolta la scritta "Giornaliero · 1 candela = 1 giorno": lo dice gia' il selettore Giornaliero/Orario
   // etichetta del mirino (prezzo dove sta il dito o il mouse): sopra a tutto
   // v9.210 ALERT SUL GRAFICO (Ya, 05/12/2026: "come TradingView: il + per aggiungere all'istante sul livello scelto, poi
   //   una linea orizzontale tratteggiata"). Per tutti i Premium (v9.213). Le linee = alert attivi su questo strumento.
   const ALS=ALOK()?ebAllerte.strumentoAttivo():null;
   // v9.213 (Ya: "di poterlo spostare a mano sul grafico") la linea si trascina in su o in giu' (S.ald = alert in mano)
   G.al=[];
   if(ALS)for(const a0_ of ebAllerte.attive(ALS.chiave)){const inMano=S.ald&&S.ald.id==a0_.id,a=inMano?Object.assign({},a0_,{livello:S.ald.livello,tipo:S.ald.tipo}):a0_;
    const y=G.pt+(G.hi-a.livello)/(G.hi-G.lo)*G.PH;if(y<G.pt||y>G.pt+G.PH)continue;if(!a.fisso)G.al.push({id:a.id,y});
    // etichetta sulla linea come su TradingView (Ya, 05/12/2026): nome dello strumento, tipo di alert, prezzo e un
    //   cestino piccolo per eliminarlo. Si trascina prendendo la linea o l'etichetta.
    const et=a.fisso?`${ALS.nome} · ${a.pct>0?"+":"−"}${fx(Math.abs(a.pct),1)}% ${fmt(a.livello)}`:`${ALS.nome} · ${T("Incrocio","Cross")} ${fmt(a.livello)}`,ew=Math.round(et.length*5.9+18),ex=Math.max(G.pl+6,Math.min(W-pr-ew-34,G.pl+Math.round((W-pr-G.pl)*.30)));
    svg+=`<line class="vfc-al${inMano?" mano":""}" x1="${G.pl}" x2="${W-pr}" y1="${y}" y2="${y}"/>`+
     `<g class="vfc-ale${inMano?" mano":""}"><rect x="${ex}" y="${y-11}" width="${ew+26}" height="22" rx="6"/><text x="${ex+9}" y="${y+4}">${esc(et)}</text><path class="sep" d="M${ex+ew} ${y-7}v14"/></g>`+
     `<g class="vfc-aldel" data-al="${a.id}" role="button" aria-label="Elimina questo alert"><title>Elimina questo alert</title><rect x="${ex+ew}" y="${y-11}" width="26" height="22" rx="6"/><path d="M${ex+ew+7.5} ${y-4}h11M${ex+ew+11} ${y-4}v-2.5h4v2.5M${ex+ew+9} ${y-4}l.7 9h6.6l.7-9"/></g>`+
     `<g class="vfc-alt" transform="translate(0,${y})"><rect x="${W-pr+1}" y="-9" width="${pr-2}" height="18" rx="3"/><text x="${W-pr+6}" y="4">${fmt(a.livello)}</text></g>`;}
   svg+=`<g class="vfc-yt" visibility="hidden"><rect x="${W-pr+1}" y="-9" width="${pr-2}" height="18" rx="3"/><text x="${W-pr+6}" y="4"></text>`+
    (ALS?`<g class="vfc-yadd" role="button" aria-label="Aggiungi alert o linea a questo prezzo"><circle cx="${W-pr-14}" cy="0" r="10"/><path d="M${W-pr-19} 0h10M${W-pr-14} -5v10"/></g>`:"")+`</g>`;
   svg+=`<rect class="vfc-asse" x="${W-pr}" y="${pt}" width="${pr}" height="${PH}"><title>Trascina in su o in giù per allungare il grafico · doppio clic: scala automatica</title></rect></svg>`;
   let el=g.querySelector("svg.vfc-s0");
   if(!el){g.innerHTML=`<svg class="vfc-s0" width="100%" role="img" aria-label="Grafico"></svg>`;el=g.firstChild;}
   el.setAttribute("viewBox",`0 0 ${W} ${H}`);el.setAttribute("height",H);el.innerHTML=svg.replace(/<\/svg>$/,"");
   G.X=X;G.B=B;G.a0=a0;G.a1=a1;if(SK&&DS.sel!=null)stileDC();
   // v9.243 (Ya, 05/12/2026: "allinealo all'asse in basso dove si mostrano mar 24, ven 27") orologio su UNA riga,
   //   centrato sulla riga delle date dell'asse del tempo (giornaliero e orario), non piu' attaccato al riquadro RSI
   if(SK){const ck=W0.querySelector(".vfc-clk");if(ck&&ck.offsetParent){const yb=d?H-pb+13:H-6,
     rs=el.getBoundingClientRect(),rp=ck.offsetParent.getBoundingClientRect(),hh=ck.offsetHeight||14;
     ck.style.top=Math.round(rs.top-rp.top+yb-4-hh/2)+"px";ck.style.bottom="auto";G.clkW=ck.offsetWidth;}}
   // la linea della candela letta resta dove era (prima spariva a ogni ridisegno: tremolio)
   if(S.ci!=null&&S.ci>=a0&&S.ci<=Math.max(a1,Math.ceil(v.i1)))mirino();}   // v9.404 anche nello spazio futuro
  // v9.210 alert dal grafico: scheda del terminale, utente con gli alert (Premium), strumento con prezzo vero
  function ALOK(){return SK&&window.ebAllerte&&ebAllerte.ok&&ebAllerte.ok()&&!!ebAllerte.strumentoAttivo;}
  // menu del "+": "Aggiungi alert su ... a X" e "Disegna una linea orizzontale a X" (foglio in basso sul telefono)
  function menuPiu(p){const st=ALOK()?ebAllerte.strumentoAttivo():null;if(!st||!(p>0))return;
   let m=W0.querySelector(".vfc-alm");if(m)m.remove();m=document.createElement("div");m.className="vfc-alm";m.setAttribute("role","menu");
   const px=fmt(p);
   m.innerHTML=`<button type="button" data-a="al" role="menuitem">${ico("bell")}<span>Aggiungi alert su ${esc(st.nome)} a <b>${px}</b></span></button>`+
    `<button type="button" data-a="li" role="menuitem">${ico("oriz")}<span>Disegna una linea orizzontale a <b>${px}</b></span></button>`;
   W0.appendChild(m);requestAnimationFrame(()=>m.classList.add("on"));
   // v9.215 il menu non nasce mai sotto il dito o il mouse: su PC sta sotto il "+" (sopra, se sotto non c'e' spazio) e
   //   per 400 ms non accetta tocchi (il rilascio del clic che lo ha aperto non deve scegliere una voce per sbaglio)
   const nato=Date.now();
   if(!matchMedia("(max-width:600px)").matches){const yb=g.querySelector(".vfc-yadd"),wr=W0.getBoundingClientRect();
    if(yb){const r=yb.getBoundingClientRect(),h=m.offsetHeight||150,sotto=r.bottom+10+h<=Math.min(innerHeight,wr.bottom);
     m.style.top=Math.round((sotto?r.bottom+10:r.top-10-h)-wr.top)+"px";}}
   const via=()=>{m.remove();document.removeEventListener("pointerdown",fuori,true);};
   const fuori=e=>{if(!m.contains(e.target))via();};
   setTimeout(()=>document.addEventListener("pointerdown",fuori,true),0);
   m.onclick=e=>{const b=e.target.closest("[data-a]");if(!b)return;e.stopPropagation();if(Date.now()-nato<400)return;via();nascondi();
    if(b.dataset.a=="al")ebAllerte.apri(st,p);

    else{const B=S.B[S.tf];if(B&&B.length)fineDisegno({k:"oriz",p:[{t:B[B.length-1].t,y:p}]});}};}
  // v9.406 MENU DEL TASTO DESTRO SUL GRAFICO (Ya: "col tasto destro escono le impostazioni del browser, implementiamo
  //   funzioni utili"). Solo col mouse e solo dentro l'area delle candele; Maiusc + tasto destro = menu del browser.
  //   Voci al prezzo cliccato (alert, linea, long/short con stop e obiettivo dal Range 5G, copia) e sul grafico (Range 5G,
  //   vista, immagine PNG, nuova scheda). Scorciatoie: Alt+A alert, Alt+H linea, Alt+L long, Alt+S short al prezzo del mirino.
  const ICX={link:'<path d="M10 14a4 4 0 0 0 5.7 0l3.6-3.6a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3.6 3.6a4 4 0 0 0 5.7 5.7l1-1"/>',copia:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
   png:'<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="M21 16l-5-5-8 8"/>',
   tab:'<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
   fissa:'<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
   rng:'<path d="M4 12h3M7 12l12-7M7 12l12 7"/>',
   play:'<path d="M7 4l13 8-13 8z"/>',pausa:'<path d="M8 5v14M16 5v14"/>',avanti:'<path d="M6 5l8 7-8 7z"/><path d="M18 5v14"/>',indietro:'<path d="M18 5l-8 7 8 7z"/><path d="M6 5v14"/>',
   diario:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>',
   conto:'<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M16 14.5h2"/>'};
  const icx=k=>ICX[k]?`<svg viewBox="0 0 24 24" aria-hidden="true">${ICX[k]}</svg>`:ico(k);
  // posizione long/short al prezzo p: stop e obiettivo dal Range 5G (bordi a 5 giorni), altrimenti la regola di nuovaPos (ATR)
  function posQui(k,p){const B=S.B[S.tf];if(!B||!B.length||!(p>0))return;const R=SK&&rangeAlg();const q={t:B[B.length-1].t,y:p};
   let D=nuovaPos(k,q);
   if(R){const z=R.r[4],lo=p*z[1],hi=p*z[3];D.p[1].y=k=="lungo"?lo:hi;D.p[2].y=k=="lungo"?hi:lo;}
   console.log("[EdgeValor] menu: posizione",k,"a",p,R?"con stop/obiettivo dal Range 5G":"con ATR");fineDisegno(D);}
  function lineaQui(p){const B=S.B[S.tf];if(B&&B.length&&p>0)fineDisegno({k:"oriz",p:[{t:B[B.length-1].t,y:p}]});}
  function alertQui(p){const st=ALOK()?ebAllerte.strumentoAttivo():null;if(st&&p>0)ebAllerte.apri(st,p);}
  // immagine del grafico: gli SVG del riquadro con gli stili calcolati copiati dentro (senza, il PNG uscirebbe senza colori)
  /* v9.447 IMMAGINE CONDIVISA CON LINK (Ya, 17/12/2026: "come TradingView, porta chi lo apre su EdgeValor; l'immagine non
     scade mai"). L'immagine del grafico (stessa di "Salva immagine") va nello spazio pubblico "istantanee" di Supabase
     come x/<id>.png con accanto x/<id>.json (strumento, nome, timeframe, prezzo, ora); una riga nella tabella istantanee
     tiene la galleria "Le mie immagini". Il link https://edgevalor.com/x/?i=<id> apre la pagina pubblica con l'immagine e
     "Apri il grafico" (accesso, poi quel mercato su quel timeframe). id = 10 lettere/cifre casuali (non si indovina).
     DEBUG: console "[EdgeValor] link immagine: ..." */
  function toast(t,bt){let el=W0.querySelector(".vfc-toast");if(!el){el=document.createElement("div");el.className="vfc-toast";el.setAttribute("role","status");W0.appendChild(el);}
   el.textContent=t;el.classList.toggle("bt",!!bt);
   if(bt){const b=document.createElement("button");b.type="button";b.textContent=bt.txt;b.onclick=bt.fn;el.appendChild(b);}
   el.classList.add("on");clearTimeout(el._t);el._t=setTimeout(()=>el.classList.remove("on"),bt?15000:3200);}
  function linkImmagine(){const EN=EB_LANG=="en",A=window.ebAccount;
   if(!A||!A.file||!A.stato().sessione){toast(EN?"Sign in to create the link":"Accedi per creare il link");return;}
   const AB="ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789",id=[...crypto.getRandomValues(new Uint8Array(10))].map(x=>AB[x%AB.length]).join("");
   toast(EN?"Creating the link…":"Creo il link…");
   salvaPNG((blob,nome)=>{const B=S.B[S.tf]||[],u=B[B.length-1],spec=(window.TV&&TV.spec)||"",prezzo=u?u.c:null;
    const meta={v:1,s:spec,sym:s[0],nome:String(nome||"").trim(),tf:S.tf,p:prezzo,t:new Date().toISOString(),lang:EB_LANG};
    A.file("istantanee/x/"+id+".png",blob,"image/png")
     .then(()=>A.file("istantanee/x/"+id+".json",JSON.stringify(meta),"application/json"))
     .then(()=>A.db("istantanee",{method:"POST",h:{Prefer:"return=minimal"},body:JSON.stringify({id,simbolo:spec,nome:meta.nome,tf:S.tf,prezzo})}).catch(e=>console.warn("[EdgeValor] link immagine: galleria non aggiornata",e)))
     .then(()=>{const url="https://edgevalor.com/x/?i="+id;console.log("[EdgeValor] link immagine:",url);
      const fatto=()=>toast(EN?"Link copied":"Link copiato");
      const manuale=()=>toast(EN?"Link ready":"Link pronto",{txt:EN?"Copy":"Copia",fn:()=>{const ap=()=>window.open(url,"_blank","noopener");try{navigator.clipboard.writeText(url).then(fatto,ap);}catch(_){ap();}}});
      try{navigator.clipboard.writeText(url).then(fatto,manuale);}catch(_){manuale();}})
     .catch(e=>{console.warn("[EdgeValor] link immagine: non riuscito",e);toast(EN?"Link not created, try again":"Link non creato, riprova");});},{oriz:1});}
  // galleria "Le mie immagini": ultime 60, clic = apre la pagina condivisa, pulsante = copia il link, cestino = toglie dalla galleria
  function galleria(){const EN=EB_LANG=="en",A=window.ebAccount;if(!A||!A.db||!A.stato().sessione){toast(EN?"Sign in to see your images":"Accedi per vedere le tue immagini");return;}
   let m=document.querySelector(".vfc-gal");if(m)m.remove();m=document.createElement("div");m.className="vfc-gal";m.setAttribute("role","dialog");m.setAttribute("aria-label",EN?"My images":"Le mie immagini");
   m.innerHTML=`<div class="vfc-galb"><div class="vfc-galh"><b>${EN?"My images":"Le mie immagini"}</b><button type="button" class="vfc-galx" aria-label="${EN?"Close":"Chiudi"}">${ico("x")}</button></div><div class="vfc-galg"><p class="vfc-galv">${EN?"Loading…":"Carico…"}</p></div></div>`;
   (document.fullscreenElement||document.webkitFullscreenElement||document.body).appendChild(m);   /* v9.456 sopra lo schermo intero */
   const chiudi=()=>{m.remove();removeEventListener("keydown",esc1,true);},esc1=e=>{if(e.key=="Escape"){e.stopImmediatePropagation();chiudi();}};
   addEventListener("keydown",esc1,true);m.addEventListener("click",e=>{if(e.target==m||e.target.closest(".vfc-galx"))chiudi();});
   const dd=t=>{const x=new Date(t),p=n=>String(n).padStart(2,"0");return p(x.getDate())+"/"+p(x.getMonth()+1)+"/"+x.getFullYear()+" "+p(x.getHours())+":"+p(x.getMinutes());};
   const TF={h:"1h","4h":"4h",d:"D",w:EN?"W":"S",m:"M"};
   A.db("istantanee?select=id,nome,tf,creato&order=creato.desc&limit=60").then(r=>{const g=m.querySelector(".vfc-galg");
    if(!r||!r.length){g.innerHTML=`<p class="vfc-galv">${EN?"No images yet: right click on the chart, then \"Copy image link\".":"Ancora nessuna immagine: tasto destro sul grafico, poi \"Copia link dell'immagine\"."}</p>`;return;}
    g.innerHTML=r.map(x=>`<div class="vfc-gali" data-id="${esc(x.id)}"><a href="https://edgevalor.com/x/?i=${esc(x.id)}" target="_blank" rel="noopener"><img loading="lazy" src="${A.pubblico("istantanee/x/"+x.id+".png")}" alt=""></a>
      <div class="vfc-galt"><span><b>${esc(x.nome||"")}</b> · ${TF[x.tf]||esc(x.tf||"")}<small>${dd(x.creato)}</small></span>
      <button type="button" data-cp title="${EN?"Copy link":"Copia link"}" aria-label="${EN?"Copy link":"Copia link"}">${icx("link")}</button><button type="button" data-via title="${EN?"Remove from gallery":"Togli dalla galleria"}" aria-label="${EN?"Remove from gallery":"Togli dalla galleria"}">${ico("cestino")}</button></div></div>`).join("");
    g.onclick=e=>{const it=e.target.closest(".vfc-gali");if(!it)return;const id=it.dataset.id;
     if(e.target.closest("[data-cp]")){try{navigator.clipboard.writeText("https://edgevalor.com/x/?i="+id);}catch(_){}toast(EN?"Link copied":"Link copiato");}
     else if(e.target.closest("[data-via]")){A.db("istantanee?id=eq."+encodeURIComponent(id),{method:"DELETE",h:{Prefer:"return=minimal"}}).then(()=>{it.remove();console.log("[EdgeValor] galleria: tolta",id);}).catch(er=>console.warn("[EdgeValor] galleria:",er));}};})
   .catch(e=>{console.warn("[EdgeValor] galleria:",e);m.querySelector(".vfc-galg").innerHTML=`<p class="vfc-galv">${EN?"Gallery not available right now.":"Galleria non disponibile in questo momento."}</p>`;});}
  /* v9.499 IMMAGINE SEMPRE ORIZZONTALE (Ya, 20/12/2026: "su TradingView il grafico e' sempre largo, il nostro e' una foto
     verticale del telefono"). Per le idee e i link condivisi: se il grafico non e' gia' largo (almeno 900 px e 1,5 volte
     piu' largo che alto) lo ridisegno per un istante a 1000x562 (16:9), copio i livelli SVG e lo rimetto com'era, tutto
     nello stesso passaggio (lo schermo non cambia). Uscita 1600x900. Le candele visibili restano quelle che vede l'utente.
     DEBUG: console "[EdgeValor] immagine orizzontale ..." */
  function salvaPNG(cb,opz){opz=opz||{};const r0=g.getBoundingClientRect(),largo=r0.width>=900&&r0.width>=r0.height*1.5;
   if(!opz.oriz||largo){salvaPNG0(cb,opz,0);return;}
   const st=g.getAttribute("style");
   g.style.cssText=(st||"")+";position:fixed;left:0;top:0;width:1000px;height:562px;min-width:0;max-width:none;max-height:none;flex:none";
   try{disegna();console.log("[EdgeValor] immagine orizzontale: ridisegno a 1000x562 (era "+Math.round(r0.width)+"x"+Math.round(r0.height)+")");salvaPNG0(cb,opz,1.6);}
   finally{if(st==null)g.removeAttribute("style");else g.setAttribute("style",st);disegna();}}
  function salvaPNG0(cb,opz,scF){try{nascondi();   /* v9.447 cb(blob, nome): l'immagine va al chiamante (link condiviso) invece che nei download */const r=g.getBoundingClientRect(),sc=scF||2,cv=document.createElement("canvas");cv.width=Math.round(r.width*sc);cv.height=Math.round(r.height*sc);
    const cx=cv.getContext("2d");cx.fillStyle=getComputedStyle(W0).backgroundColor&&getComputedStyle(W0).backgroundColor!="rgba(0, 0, 0, 0)"?getComputedStyle(W0).backgroundColor:getComputedStyle(document.body).backgroundColor||"#0f1115";cx.fillRect(0,0,cv.width,cv.height);
    const P=["fill","stroke","stroke-width","stroke-dasharray","opacity","fill-opacity","stroke-opacity","font-size","font-weight","font-family","text-anchor","visibility","display"];
    const svgs=[...g.querySelectorAll("svg")].filter(v=>v.getBoundingClientRect().width>50);let fatti=0;
    const nome=((document.getElementById("tvmodal")||W0).querySelector(".vfc-nome,.pair")||{}).textContent||String(s[1]||s[0]||"grafico");
    const fine=()=>{if(++fatti<svgs.length)return;
      // firma in basso a sinistra: EdgeValor · strumento · timeframe · data
      cx.font=`600 ${12*sc}px system-ui,-apple-system,Segoe UI,sans-serif`;cx.fillStyle="rgba(226,232,240,.55)";
      cx.fillText(opz.idea?`EdgeValor · ${nome} · ${TTL(S.tf)}`:`EdgeValor · ${nome} · ${TTL(S.tf)} · ${new Date().toLocaleDateString(EB_LOC)}`,10*sc,cv.height-8*sc);   // v9.499 idea: la data e' gia' nella pagina
      cv.toBlob(b=>{if(cb){cb(b,nome);return;}const a=document.createElement("a");a.href=URL.createObjectURL(b);
      a.download=`EdgeValor ${nome.replace(/[^\w .-]+/g,"").trim()} ${S.tf} ${new Date().toISOString().slice(0,10)}.png`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
      console.log("[EdgeValor] menu: immagine del grafico salvata",cv.width+"x"+cv.height);},"image/png");};
    for(const v of svgs){const b=v.getBoundingClientRect(),cl=v.cloneNode(true),orig=[v,...v.querySelectorAll("*")],copia=[cl,...cl.querySelectorAll("*")];
     orig.forEach((el,i)=>{const cs=getComputedStyle(el);copia[i].setAttribute("style",P.map(k=>k+":"+cs.getPropertyValue(k)).join(";"));});
     cl.setAttribute("width",b.width);cl.setAttribute("height",b.height);cl.setAttribute("xmlns","http://www.w3.org/2000/svg");
     const im=new Image();im.onload=()=>{cx.drawImage(im,(b.left-r.left)*sc,(b.top-r.top)*sc,b.width*sc,b.height*sc);fine();};im.onerror=()=>{console.warn("[EdgeValor] menu: un livello del grafico non e' entrato nell'immagine");fine();};
     im.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(new XMLSerializer().serializeToString(cl));}
    if(!svgs.length)console.warn("[EdgeValor] menu: nessun grafico da salvare");}catch(er){console.warn("[EdgeValor] menu: immagine non salvata",er);}}
  function menuCtx(e){const p=pos(e);if(p.x>G.W-G.pr||p.y<G.pt||p.y>G.pt+G.PH)return false;
   const px=G.hi-(p.y-G.pt)/G.PH*(G.hi-G.lo);if(!(px>0))return false;const PX=fmt(px),EN=EB_LANG=="en",T2=(it,en)=>EN?en:it;
   tecMenuChiudi();const m=document.createElement("div");m.className="vfc-tm vfc-ctx";m.setAttribute("role","menu");   // stesso stile del menu dei disegni
   const st=ALOK()?ebAllerte.strumentoAttivo():null,rOn=SK&&S.ind.rng,F=rOn&&rngFix(),vis=rOn&&rngVis();
   const v=(a,ic,t,sc,dis)=>`<button type="button" data-c="${a}" role="menuitem"${dis?" disabled":""}>${icx(ic)}<span>${t}</span>${sc?`<kbd>${sc}</kbd>`:""}</button>`;
   m.innerHTML=`<b>${T2("Al prezzo","At price")} ${PX}</b>`+
    (st?v("al","bell",T2("Allerta a ","Alert at ")+`<b>${PX}</b>`,"Alt+A"):"")+
    v("li","oriz",T2("Linea orizzontale qui","Horizontal line here"),"Alt+H")+
    (ADM()?v("lo","lungo",T2("Long da qui","Long from here"),"Alt+L")+v("sh","corto",T2("Short da qui","Short from here"),"Alt+S"):"")+
    v("cp","copia",T2("Copia prezzo","Copy price"))+`<hr>`+
    (SK?(rOn&&vis?v("fx","fissa",F?T2("Sblocca Range 5G","Unlock Range 5D"):T2("Fissa Range 5G","Fix Range 5D")):"")+
     v("rg","rng",rOn&&vis?T2("Nascondi Range 5G","Hide Range 5D"):T2("Mostra Range 5G","Show Range 5D")):"")+
    v("rv","reset",T2("Ripristina vista","Reset view"))+v("pn","png",T2("Salva immagine (PNG)","Save image (PNG)"))+
    v("ln","link",T2("Copia link dell'immagine","Copy image link"))+v("gal","png",T2("Le mie immagini","My images"))+
    v("nt","tab",T2("Apri in una nuova scheda","Open in a new tab"));
   W0.appendChild(m);const rr=m.getBoundingClientRect();m.style.left=Math.max(6,Math.min(e.clientX+2,innerWidth-rr.width-6))+"px";m.style.top=Math.max(6,Math.min(e.clientY+2,innerHeight-rr.height-6))+"px";S.TM=m;
   m.addEventListener("contextmenu",ev=>ev.preventDefault());
   const fuori=ev=>{if(ev.type=="keydown"){if(ev.key=="Escape"){ev.preventDefault();ev.stopImmediatePropagation();tecMenuChiudi();}}else if(!m.contains(ev.target))tecMenuChiudi();};
   const ev3=["pointerdown","wheel","keydown"];ev3.forEach(n=>addEventListener(n,fuori,true));m._via=()=>ev3.forEach(n=>removeEventListener(n,fuori,true));
   const via=tecMenuChiudi;
   m.onclick=ev=>{const b=ev.target.closest("[data-c]");if(!b||b.disabled)return;ev.stopPropagation();via();const a=b.dataset.c;console.log("[EdgeValor] menu tasto destro:",a,PX);
    if(a=="al")alertQui(px);else if(a=="li")lineaQui(px);else if(a=="lo")posQui("lungo",px);else if(a=="sh")posQui("corto",px);
    else if(a=="cp"){const t=String(+px.toPrecision(8));try{navigator.clipboard.writeText(fmt(px));}catch(_){console.warn("[EdgeValor] menu: copia non riuscita",t);}}
    else if(a=="fx")rngAz("rgfx");   // v9.408 stesso punto della riga dell'indicatore
    else if(a=="rg"){if(!rOn){const bi=W0.querySelector('[data-i="rng"]');if(bi)bi.click();}else rngAz("rgv");}
    else if(a=="rv"){const r=W0.querySelector("[data-r]");if(r)r.click();}
    else if(a=="pn")salvaPNG();
    else if(a=="ln")linkImmagine();
    else if(a=="gal")galleria();
    else if(a=="nt"){const sp=window.TV&&TV.spec;if(sp)window.open(location.pathname+"#g="+encodeURIComponent(sp)+"&tf="+S.tf,"_blank","noopener");}};
   return true;}
  // v9.445 MENU DEL TASTO DESTRO SUL PANNELLO "LETTURA DI OGGI" (Ya, 17/12/2026: "non devo dare all'utente la sensazione
  //   di trovarsi in un browser"). Lo chiama 12_grafico.js (disegnaCOT) col tipo di scheda sotto il mouse:
  //   "spec" (Speculatori o Flussi 26 settimane), "stag" (Stagionalita'), "dxy" (Dollaro), "" (resto del pannello).
  //   Voci: indicatori collegati alla scheda (con la spunta se gia' accesi sul grafico), dettaglio della stagionalita',
  //   copia della lettura in testo, immagine del grafico. Maiusc + tasto destro = menu del browser (come sul grafico).
  //   DEBUG: la console scrive "[EdgeValor] menu pannello: <voce>".
  window.ebCandele.menuPannello=(e,o)=>{if(!SK||!W0.isConnected)return false;const EN=EB_LANG=="en",T2=(it,en)=>EN?en:it,tipo=(o&&o.tipo)||"";
   tecMenuChiudi();const m=document.createElement("div");m.className="vfc-tm vfc-ctx";m.setAttribute("role","menu");
   const v=(a,ic,t,on)=>`<button type="button" data-c="${a}" role="menuitem">${ic}<span>${t}</span>${on?`<kbd class="vfc-ok">✓</kbd>`:""}</button>`;
   const ha=k=>{const b=W0.querySelector('.vfc-fin [data-i="'+k+'"]');return b&&!b.hidden;},ind=(k,t)=>ha(k)?v("i:"+k,ico("ind"),t,!!S.ind[k]):"";
   let h="";
   if(tipo=="spec")h+=ind("coti",T2("COT: speculatori e commerciali","COT: speculators and commercials"))+ind("cotx",T2("COT Index sul grafico","COT Index on the chart"))+ind("cot",T2("Speculatori sul prezzo","Speculators on the price"));
   if(tipo=="dxy")h+=ind("dxy",T2("Dollaro (DXY) sul grafico","Dollar (DXY) on the chart"));
   if(tipo=="stag"&&o.stag)h+=v("stag",ico("lente"),T2("Apri il dettaglio della stagionalità","Open the seasonality detail"));
   if(!h&&!tipo)h+=ind("coti",T2("COT: speculatori e commerciali","COT: speculators and commercials"));
   m.innerHTML=`<b>${T2("Lettura di oggi","Today's reading")}</b>`+h+(h?`<hr>`:"")+v("cp",icx("copia"),T2("Copia la lettura","Copy the reading"))+v("pn",icx("png"),T2("Salva immagine del grafico (PNG)","Save chart image (PNG)"));
   W0.appendChild(m);const rr=m.getBoundingClientRect();m.style.left=Math.max(6,Math.min(e.clientX+2,innerWidth-rr.width-6))+"px";m.style.top=Math.max(6,Math.min(e.clientY+2,innerHeight-rr.height-6))+"px";S.TM=m;
   m.addEventListener("contextmenu",ev=>ev.preventDefault());
   const fuori=ev=>{if(ev.type=="keydown"){if(ev.key=="Escape"){ev.preventDefault();ev.stopImmediatePropagation();tecMenuChiudi();}}else if(!m.contains(ev.target))tecMenuChiudi();};
   const ev3=["pointerdown","wheel","keydown"];ev3.forEach(n=>addEventListener(n,fuori,true));m._via=()=>ev3.forEach(n=>removeEventListener(n,fuori,true));
   m.onclick=ev=>{const b=ev.target.closest("[data-c]");if(!b)return;ev.stopPropagation();tecMenuChiudi();const a=b.dataset.c;console.log("[EdgeValor] menu pannello:",a);
    if(a.startsWith("i:")){const bi=W0.querySelector('.vfc-fin [data-i="'+a.slice(2)+'"]');if(bi)bi.click();}
    else if(a=="stag"&&o.stag)o.stag();
    else if(a=="cp"){const t=o&&o.testo?o.testo():"";try{navigator.clipboard.writeText(t);}catch(_){console.warn("[EdgeValor] menu pannello: copia non riuscita");}}
    else if(a=="pn")salvaPNG();};
   return true;};
  if(SK){g.addEventListener("contextmenu",e=>{if(e.shiftKey||!S.v[S.tf]||G.W==null)return;if(menuCtx(e)){e.preventDefault();nascondi();}});
   // scorciatoie col mouse sul grafico: prezzo del mirino
   addEventListener("keydown",e=>{if(!W0.isConnected||!e.altKey||e.ctrlKey||e.metaKey||S.cp==null||S.ci==null||!g.matches(":hover"))return;
    const k=e.key.toLowerCase();const f={a:()=>alertQui(S.cp),h:()=>lineaQui(S.cp),l:()=>ADM()&&posQui("lungo",S.cp),s:()=>ADM()&&posQui("corto",S.cp)}[k];
    if(f){e.preventDefault();console.log("[EdgeValor] scorciatoia Alt+"+k.toUpperCase(),S.cp);f();}});}
  // v9.213 TRASCINARE UN ALERT: si prende la linea (entro 9 px, 14 col dito) o la sua etichetta sulla scala e si porta
  //   al prezzo voluto; al rilascio il livello si salva (sopra/sotto si adatta al prezzo di adesso). Uno spostamento
  //   sotto i 3 px non cambia nulla (un tocco non sposta l'alert).
  if(SK){const prezzoA=y=>G.hi-(y-G.pt)/G.PH*(G.hi-G.lo),adesso=()=>{const B=S.B[S.tf];return S.vivo&&S.vivo.p>0?S.vivo.p:B&&B.length?B[B.length-1].c:0;};
   const yDi=e=>{const el=g.querySelector("svg.vfc-s0");if(!el)return null;const r=el.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};};
   // v9.228 (Ya, 05/12/2026: "da telefono non mi funziona piu' l'alert") questi gesti erano agganciati al contenitore
   //   della scheda (box): a schermo intero il grafico esce da li' (portale nel body, v9.218) e il "+", il trascinamento e
   //   la X degli alert non ricevevano piu' i tocchi. Ora sono agganciati alla finestra del grafico (W0), che si sposta con lui.
   W0.addEventListener("pointerdown",e=>{if(!ALOK()||!G.al||!G.al.length||e.button||DS.tool!="cur"||(e.target.closest&&e.target.closest(".vfc-yadd,.vfc-alm,.vfc-aldel")))return;
    const q=yDi(e);if(!q||q.x<G.pl)return;const tol=e.pointerType=="touch"?14:9;
    const v=G.al.map(a=>({a,d:Math.abs(a.y-q.y)})).sort((p,z)=>p.d-z.d)[0];if(!v||v.d>tol)return;
    e.stopPropagation();e.preventDefault();S.ald={id:v.a.id,y0:q.y,mosso:false,pid:e.pointerId,livello:prezzoA(v.a.y),tipo:null};
    const o=ebAllerte.attive(ebAllerte.strumentoAttivo().chiave).find(x=>x.id==v.a.id);S.ald.livello=o.livello;S.ald.tipo=o.tipo;S.ald.orig=o.livello;
    try{W0.setPointerCapture(e.pointerId);}catch(_){}g.classList.add("vfc-almano");},true);
   W0.addEventListener("pointermove",e=>{const d=S.ald;if(!d||e.pointerId!=d.pid)return;e.stopPropagation();e.preventDefault();const q=yDi(e);if(!q)return;
    if(!d.mosso&&Math.abs(q.y-d.y0)<3)return;d.mosso=true;const y=Math.max(G.pt,Math.min(G.pt+G.PH,q.y)),p=prezzoA(y),ora=adesso();
    d.livello=p;d.tipo=ora>0?(p>=ora?"sopra":"sotto"):d.tipo;ridisegna();},true);
   const lascia=e=>{const d=S.ald;if(!d||(e.pointerId!=null&&e.pointerId!=d.pid))return;e.stopPropagation();S.ald=null;g.classList.remove("vfc-almano");
    try{W0.releasePointerCapture(d.pid);}catch(_){}
    if(d.mosso&&e.type!="pointercancel"&&d.livello>0&&d.livello!=d.orig){const v=Math.abs(d.livello),dec=v>=1000?1:v>=100?2:v>=10?3:v>=1?4:5;ebAllerte.sposta(d.id,+d.livello.toFixed(dec),d.tipo);}
    ridisegna();};
   W0.addEventListener("pointerup",lascia,true);W0.addEventListener("pointercancel",lascia,true);
   // telefono: il dito sulla linea di un alert non deve far scorrere la pagina (altrimenti il browser annulla il gesto)
   W0.addEventListener("touchstart",e=>{if(!ALOK()||!G.al||!G.al.length||DS.tool!="cur"||e.touches.length!=1)return;
    if(e.target.closest&&e.target.closest(".vfc-aldel"))return;          // la X si tocca normalmente
    const q=yDi(e.touches[0]);if(q&&q.x>=G.pl&&G.al.some(a=>Math.abs(a.y-q.y)<=14))e.preventDefault();},{passive:false,capture:true});
   // v9.213 (Ya: "aggiungi una X, la possibilita' di eliminarlo") la X accanto alla scritta "Alert" lo elimina
   W0.addEventListener("pointerdown",e=>{if(e.target.closest&&e.target.closest(".vfc-aldel"))e.stopPropagation();},true);
   W0.addEventListener("click",e=>{const x=e.target.closest&&e.target.closest(".vfc-aldel");if(!x)return;e.stopPropagation();e.preventDefault();ebAllerte.elimina(+x.dataset.al);},true);
   W0.addEventListener("touchmove",e=>{if(S.ald)e.preventDefault();},{passive:false,capture:true});
   W0.addEventListener("pointerdown",e=>{if(!e.target.closest||!e.target.closest(".vfc-yadd"))return;
    e.stopPropagation();e.preventDefault();const p=S.cp;menuPiu(p);},true);
   const rial=()=>{if(!box.isConnected){removeEventListener("eb-allerte",rial);return;}if(S.B[S.tf])ridisegna();};addEventListener("eb-allerte",rial);}
  // mirino stile TradingView: linea verticale sulla candela, linea orizzontale al prezzo, prezzo sulla scala
  function mirino(){const el=g.querySelector("svg.vfc-s0");if(!el||S.ci==null||!G.X)return;
   const cx=el.querySelector(".vfc-x"),cy=el.querySelector(".vfc-y"),ct=el.querySelector(".vfc-yt");
   if(cx){cx.setAttribute("x1",G.X(S.ci));cx.setAttribute("x2",G.X(S.ci));cx.setAttribute("visibility","visible");}
   if(S.cp==null||!cy||!ct)return;const y=G.pt+(G.hi-S.cp)/(G.hi-G.lo)*G.PH;
   if(y<G.pt||y>G.pt+G.PH){cy.setAttribute("visibility","hidden");ct.setAttribute("visibility","hidden");return;}
   cy.setAttribute("y1",y);cy.setAttribute("y2",y);cy.setAttribute("visibility","visible");
   ct.setAttribute("transform",`translate(0,${y})`);ct.querySelector("text").textContent=fmt(S.cp);   // precisione piena dello strumento (la scala usa i numeri tondi)
   ct.setAttribute("visibility","visible");}

  // ---------- lettura di una candela (data, prezzi, speculatori, notizie e COT di quella candela)
  function leggiCandela(px,py){const B=S.B[S.tf],v=S.v[S.tf];if(!B||G.cw==null)return;const d=GIOR(S.tf);
   // v9.86 a destra dell'ultima candela: le notizie future piu' vicine al dito / mouse (entro mezza candela o 10 px)
   if(CAL&&G.nl&&px!=null&&px>G.X(B.length-1)+G.cw/2){const ord=G.nl.filter(([x])=>Math.abs(x-px)<=Math.max(10,G.cw/2)).sort((p,q)=>Math.abs(p[0]-px)-Math.abs(q[0]-px));
    const vic=ord.length?G.nl.filter(([x])=>Math.abs(x-ord[0][0])<1):[];
    if(vic.length){S.ci=null;S.cp=null;g.querySelectorAll(".vfc-x,.vfc-y,.vfc-yt").forEach(x=>x.setAttribute("visibility","hidden"));
     mostraFl(`<b>${d?DATA.format(vic[0][1].t):ORA.format(vic[0][1].t)}</b>`+vic.map(([,e])=>descr(e)).join(""),px);return;}}
   // v9.404 (Ya: "il misurino si blocca sulla candela corrente") il mirino scorre anche nello spazio vuoto a destra:
   //   oltre l'ultima candela mostra la data / ora futura e il prezzo dove sta il mouse (utile col Range 5G e coi disegni)
   const iF=Math.max(G.a1,Math.ceil(v.i1)-1),i=Math.max(G.a0,Math.min(iF,Math.round(v.i0+(px-G.pl)/G.cw-.5)));
   if(i>=B.length){const u=B[B.length-1],fu=tempoFuturo(B,i);S.ci=i;if(SK)ohlcT(null);
    S.cp=py!=null?G.hi-(py-G.pt)/G.PH*(G.hi-G.lo):u.c;mirino();
    mostraFl(`<b>${d?DATA.format(fu.t):ORA.format(fu.t)}</b><span class="vfc-tn">${EB_LANG=="en"?"future":"futuro"}${py!=null?` · ${fmt(S.cp)}`:""}</span>`,px);return;}
   const x=B[i];if(!x)return;S.ci=i;if(SK)ohlcT(i);
   // prezzo del mirino: dove sta il mouse; col dito (tocco) la chiusura della candela, che e' quella che si legge
   S.cp=py!=null?G.hi-(py-G.pt)/G.PH*(G.hi-G.lo):x.c;mirino();
   const dentro=t=>d?giornoDi(t)==x.g:t>=x.t&&t<x.t+DUR(),g0=d?x.g:new Date(x.t).toISOString().slice(0,10);
   const ep=EP.find(e=>g0>=e.a&&(!e.b||g0<=e.b)),na=ANN.filter(a=>dentro(a.t)),nn=CAL&&!NM?[]:na.map(a=>a.n),cc=COT.some(dentro);
   const nc=CAL&&!NM?filtrate().filter(e=>dentro(e.t)):[];
   const rz=!d&&na.find(a=>a.r);                       // v8.86 modalita' notizie: la reazione misurata (cot_radar/impatto.py)
   mostraFl(`<b>${d?DATA.format(x.t):ORA.format(x.t)}</b>${SK&&W0.querySelector(".vfc-ohlc")?"":`<span>A ${fmt(x.o)} · Max ${fmt(x.h)} · Min ${fmt(x.l)} · C <b class="${x.c>=x.o?"up":"down"}">${fmt(x.c)}</b></span>`}`+
    (ep?`<span class="${ep.v>0?"up":"down"}">${ep.forte?(ep.v>0?"Speculatori: pressione in acquisto":"Speculatori: pressione in vendita"):(ep.v>0?"Speculatori: comprano":"Speculatori: vendono")}</span>`:"")+
    (nn.length?`<span class="vfc-tn">${nn.map(esc).join(", ")}</span>`:"")+nc.map(descr).join("")+
    (SK?(()=>{const I=indicatori(S.tf),q=[];if(S.ind.m50&&I.m50[i]!=null)q.push(`MA 50 ${fmt(I.m50[i])}`);if(S.ind.m200&&I.m200[i]!=null)q.push(`MA 200 ${fmt(I.m200[i])}`);
     if(S.ind.cot&&I.cot[i]!=null)q.push(`Speculatori ${I.cot[i]>0?"+":""}${fx(I.cot[i],1)}%`);
     if(S.ind.coti&&I.cot[i]!=null&&I.cmc[i]!=null)q.push(`<span class="vfc-tnc">${EN?"Speculators":"Speculatori"} ${I.cot[i]>0?"+":""}${fx(I.cot[i],1)}%</span> · <span class="vfc-tcm">${EN?"Commercials":"Commerciali"} ${I.cmc[i]>0?"+":""}${fx(I.cmc[i],1)}%</span>`);
     if(S.ind.cotx&&I.cotx[i]!=null)q.push(`COT Index <b class="${I.cotx[i]>=80||I.cotx[i]<=20?"vfc-rw":""}">${fx(I.cotx[i],0)}</b>${I.cotx[i]>=80?" (ipercomprato)":I.cotx[i]<=20?" (ipervenduto)":""}`);
     if(S.ind.svolta&&d&&I.sv){const e=I.sv.find(z=>z.i==i);if(e)q.push(`<b class="vfc-svt ${e.t=="min"?"su":"giu"}">Svolta confermata ${e.t=="min"?"&#9650; al rialzo":"&#9660; al ribasso"}</b>`);}
     if(S.ind.rsi&&I.rsi[i]!=null)q.push(`RSI <b class="${I.rsi[i]>=70||I.rsi[i]<=30?"vfc-rw":""}">${fx(I.rsi[i],0)}</b>`);
     if(S.ind.cor&&d&&S.COR)for(const [k,,nome] of RIF){const c=S.COR[k];if(c&&c[i]!=null)q.push(`${nome} ${c[i]>0?"+":""}${fx(c[i],2)}`);}
     for(const t of S.tec){if(!t.vis)continue;const R=tecSerie(t,S.tf);if(!R)continue;const vv=EB_IND.per[t.id].linee.filter(n=>n!="istogramma"&&n!="centro"&&R[n]&&R[n][i]!=null).map(n=>R[n][i]);if(!vv.length)continue;
      const fuori=t.id=="rsi"&&(vv[0]>=t.v.alto||vv[0]<=t.v.basso);q.push(`<i class="tn">${esc(tecEt(t))}</i> <b${fuori?' class="vfc-rw"':""}>${vv.map(v=>tecV(t,v)).join(" / ")}</b>${fuori?(vv[0]>=t.v.alto?" (ipercomprato)":" (ipervenduto)"):""}`);}
     return q.length?`<span>${q.join(" · ")}</span>`:"";})():"")+
    (rz?`<span>60 minuti <b class="${rz.r[2]>=0?"up":"down"}">${pcM(rz.r[2])}</b> (volatilità ${rz.r[5]>=1?"+":"−"}${Math.abs(Math.round((rz.r[5]-1)*100))}% rispetto alla media) · 4 ore ${pcM(rz.r[3])} · 24 ore ${pcM(rz.r[4])}</span>`:"")+(cc?`<span class="vfc-tc">Report COT</span>`:""),px);}
  function nascondi(){S.ci=null;S.cp=null;if(SK)ohlcT(null);g.querySelectorAll(".vfc-x,.vfc-y,.vfc-yt").forEach(x=>x.setAttribute("visibility","hidden"));fl.hidden=true;}

  // ---------- gesti: trascina = sposta; due dita / rotella = zoom; scala prezzi = allunga; tocco = lettura
  let raf=0;const ridisegna=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;disegna();});};
  // v9.162 PREZZO DI ADESSO (Ya, 02/12/2026: "mettili in tempo reale"): l'etichetta dell'ultimo prezzo segue il prezzo
  //   del giro live (live.json "graf", 33_live.js -> evento eb-live), con l'ora accanto. Candele e indicatori restano sulle
  //   chiusure (nessun dato riscritto). Per ora SOLO il fondatore (html.eb-admin): poi a tutti con la licenza EODHD.
  const vivo=()=>{if(!box.isConnected){removeEventListener("eb-live",vivo);return;}
   // v9.301 O.prezzo = prezzo del giro live delle azioni (live_az.json, ogni 15 minuti a borsa aperta)
   const x=LOKG()&&(O.prezzo?O.prezzo():window.ebLive&&ebLive.graf&&ebLive.graf[s[0]]);
   if(S.vivo&&S.vivo.ws)return;                                  // v9.163 c'e' il tempo reale: il giro di 15 minuti non serve
   const n=x&&x.p>0&&x.t?{p:x.p,t:x.t,prev:x.prev>0?x.prev:0}:null;if(JSON.stringify(n)==JSON.stringify(S.vivo||null))return;
   S.vivo=n;candelaViva();if(S.B[S.tf])ridisegna();};
  // v9.166 CANDELA IN CORSO (Ya, 03/12/2026: "la candela corrente in fase di chiusura in base al time frame selezionato
  //   non si vede"). Le candele dei file arrivano fino all'ultima CHIUSA (giornaliere ogni notte, orarie a fine ora):
  //   con il prezzo di adesso (WebSocket o giro live) l'ultima candela del timeframe aperto si aggiorna (chiusura,
  //   massimo, minimo) o, se e' iniziato un periodo nuovo, se ne aggiunge una che parte dalla chiusura precedente.
  //   Giorno: data UTC per crypto e forex (come le candele EODHD), giorno di borsa di New York per indici ed ETF;
  //   1 ora / 4 ore: inizio dell'ora o del blocco di 4 ore UTC. Massimo e minimo della candela nuova sono quelli visti
  //   da quando il grafico e' aperto. Nessun dato salvato: alla riapertura si ricomincia dai file. Solo il fondatore.
  // v9.215 il prezzo di adesso ha toccato un alert attivo di questo grafico? Si chiede subito il controllo al server
  function toccaAlert(){try{const V=S.vivo;if(!V||!(V.p>0)||!ALOK())return;const st=ebAllerte.strumentoAttivo();if(!st)return;
    if(ebAllerte.attive(st.chiave).some(a=>a.tipo=="sopra"?V.p>=a.livello:V.p<=a.livello))ebAllerte.controlla();}catch(_){}}
  function candelaViva(){toccaAlert();const V=S.vivo,B=S.B[S.tf];if(!V||!(V.p>0)||!B||!B.length||!LOKG())return;
   const t=V.t*1000,L=B[B.length-1];let ini,g=null;
   if(GIOR(S.tf)){g=/\.(CC|FOREX)$/.test(s[0])?new Date(t).toISOString().slice(0,10):giornoDi(t);ini=Date.parse(g+"T12:00Z");}
   else ini=S.tf=="4h"?ini4h(s[0],t):Math.floor(t/36e5)*36e5;
   if(S.tf=="d"?L.g==g:GIOR(S.tf)?PERIODO(S.tf,L.g)==PERIODO(S.tf,g):L.t==ini){L.c=V.p;if(V.p>L.h)L.h=V.p;if(V.p<L.l)L.l=V.p;return;}     // stessa candela: si aggiorna
   if(GIOR(S.tf)?g<L.g:ini<L.t)return;                                // prezzo piu' vecchio dell'ultima candela
   // v9.176 mancano ore: niente candela unica che le copre. v9.195 (Ya: "il prezzo si muove senza la candela corrente")
   //   la candela dell'ora in corso nasce lo stesso, dal primo prezzo visto (le ore mancanti restano vuote, mai inventate)
   // v9.208 CHIUSURA DI IERI (Ya, 04/12/2026, BTC da 59.277 a 48.395 in una candela sola): il file giornaliero
   //   puo' avere l'ultimo giorno preso a meta' (EODHD sulle cripto arriva in ritardo). Se l'ultima candela e' proprio
   //   il giorno prima e il giro live da' la chiusura di ieri ("prev"), quella candela chiude li' e la nuova parte da li'.
   if(S.tf=="d"&&V.prev>0&&g&&!L.viva){const ieri=/\.(CC|FOREX)$/.test(s[0])?new Date(ini-864e5).toISOString().slice(0,10):null;
    if(ieri&&L.g==ieri){L.c=V.prev;if(V.prev>L.h)L.h=V.prev;if(V.prev<L.l)L.l=V.prev;}}
   const buco=!GIOR(S.tf)&&ini-L.t>(S.tf=="4h"?144e5:36e5),o0=buco?V.p:L.c;
   const x={t:ini,o:o0,h:Math.max(o0,V.p),l:Math.min(o0,V.p),c:V.p,viva:1};if(g)x.g=g;if(S.tf=="w"||S.tf=="m")x.k=PERIODO(S.tf,g);B.push(x);
   const v=S.v[S.tf];if(v&&v.i1>=B.length-2.5){v.i0+=1;v.i1+=1;}}   // la vista era sull'ultima candela: segue la nuova
  addEventListener("eb-live",vivo);if(O.prezzo)addEventListener("eb-liveaz",vivo);setTimeout(vivo,0);
  window.ebCandele.vivo=vivo;
  window.ebCandele.candele=()=>({tf:S.tf,B:S.B[S.tf],sim:s&&s[0]});   // v9.664 sim = simbolo di queste candele (46b_allerte.js)
  window.ebCandele.conti=()=>(O.cal?CAL:[]).map(e=>({data:new Date(e.t).toISOString().slice(0,10),per:e.per,stima:e.e,effettivo:e.a,sorpresa:e.sp,reazione:e.rz,futuro:e.t>Date.now()}));
  window.ebCandele.reazioni=()=>(CAL||[]).filter(e=>e.rz0).map(e=>({quando:new Date(e.t).toISOString(),notizia:e.s+" "+e.p,uscito:e.a,previsto:e.e,var:+e.rz0.p.toFixed(3),dove:e.rz0.dove,valuta:e.rz0.val,dir:e.rz0.dir}));           // DEBUG v9.176: candele del timeframe aperto                                    // DEBUG: ebCandele.vivo() rilegge il prezzo live
  // v9.163 TEMPO REALE (Ya, 02/12/2026: "implementa il WebSocket sul grafico"): forex, crypto ed ETF USA ricevono il
  //   prezzo dal WebSocket di EODHD attraverso il ponte Supabase prezzi-ws (la chiave non arriva mai nel browser).
  //   Solo il fondatore. Se la connessione cade si riprova con attese crescenti (5 s -> 60 s); se il ponte risponde
  //   "non autorizzato" / "chiave mancante" / "simbolo senza tempo reale" non si riprova. Pagina nascosta o grafico
  //   chiuso = connessione chiusa. Senza WebSocket resta il prezzo del giro live (ogni 15 minuti).
  // v9.164 prova del 02/12/2026 sul ponte: forex, oro e argento spot, crypto ed ETF USA in diretta; XAU/EUR e indici no
  const WSOK=/^([A-Z]{6}\.FOREX|[A-Z0-9]{2,10}-USD\.CC|[A-Z]{1,6}\.US)$/.test(s[0])&&s[0]!="XAUEUR.FOREX";
  const RT={ws:null,attesa:5000,stop:false,tm:0};
  addEventListener("eb-live-ok",()=>{vivo();if(WSOK&&box.isConnected)rtApri();});   // v9.174 risposta del server arrivata dopo
  // v9.228 (Ya, 05/12/2026: "non vedo il prezzo muoversi su Bitcoin") a schermo intero il grafico e' "position:fixed" e
  //   offsetParent vale sempre null: il tempo reale si chiudeva da solo ogni 5 secondi. Ora si guarda se occupa spazio.
  const qui=()=>box.isConnected&&W0.isConnected&&W0.getClientRects().length>0;   // grafico presente E visibile (pannello aperto)
  function rtChiudi(){try{RT.ws&&RT.ws.close();}catch(_){}RT.ws=null;}
  async function rtApri(){
   if(RT.stop||RT.ws||!WSOK||!qui()||document.hidden)return;
   if(!LOKG()||!APERTO()||!window.ebAccount)return;                // v9.174 abbonati; mercato chiuso = niente connessione
   if(Date.now()-(RT.aperto||0)<Math.min(RT.attesa||5000,30000))return;          // v9.222 mai piu' di un tentativo per attesa
   RT.aperto=Date.now();
   const tk=await ebAccount.token().catch(()=>null);if(!tk||RT.ws||!qui())return;
   // v9.667 biglietto a tempo (ebBiglietto, 04g_prezzi_lista.js): il codice di accesso non sta piu' nell'indirizzo
   const acc=window.ebBiglietto?await ebBiglietto(tk):"&token="+encodeURIComponent(tk);if(!acc||RT.ws||!qui())return;
   const ws=new WebSocket("wss://cwwmqujccwzmqougtedh.supabase.co/functions/v1/prezzi-ws?s="+encodeURIComponent(s[0])+acc);
   RT.ws=ws;
   ws.onmessage=e=>{let m;try{m=JSON.parse(e.data);}catch(_){return;}
    // v9.222 "non autorizzato" puo' essere un codice d'accesso appena scaduto: si riprova (onclose) con un codice nuovo,
    //   non ci si ferma per sempre. Fermo definitivo solo per un simbolo senza tempo reale o la chiave mancante sul server.
    if(m.errore){if(/mancante|senza tempo reale/.test(m.errore))RT.stop=true;else RT.attesa=Math.max(RT.attesa,30000);console.warn("[EdgeValor] tempo reale:",m.errore);return;}
    if(m.p>0){RT.attesa=5000;RT.ultimo=Date.now();S.vivo={p:m.p,t:m.t||Math.floor(Date.now()/1000),ws:1};candelaViva();if(S.B[S.tf])ridisegna();}};
   ws.onclose=()=>{if(RT.ws===ws)RT.ws=null;if(S.vivo&&S.vivo.ws)S.vivo.ws=0;
    if(RT.stop||!W0.isConnected)return;clearTimeout(RT.tm);RT.tm=setTimeout(rtApri,RT.attesa);RT.attesa=Math.min(60000,RT.attesa*2);};}
  if(WSOK){setTimeout(rtApri,300);
   const rtVis=()=>{if(!W0.isConnected){document.removeEventListener("visibilitychange",rtVis);rtChiudi();return;}
    if(document.hidden)rtChiudi();else rtApri();};
   document.addEventListener("visibilitychange",rtVis);
   // ogni 5 s: grafico tolto -> si chiude per sempre; nascosto -> si chiude; di nuovo visibile -> si riapre
   const rtGuardia=setInterval(()=>{if(!W0.isConnected){clearInterval(rtGuardia);rtChiudi();return;}
    if(!qui()||document.hidden||!APERTO())rtChiudi();else rtApri();},5000);}
  // v9.222 (Ya, sabato 05/12/2026: grafico di Bitcoin senza prezzo e senza scritta) PREZZO DI RISERVA: con il mercato
  //   aperto, se il tempo reale non manda prezzi da 45 secondi (collegamento in ripristino) e il giro live e' fermo, ogni 30
  //   secondi si chiede il prezzo di adesso al server (registra-ore?prezzo=, stesso prezzo EODHD). Mai un grafico fermo.
  if(WSOK||/\.(INDX|US)$/.test(s[0])){let riserva=0;const prendi=async()=>{if(!W0.isConnected){clearInterval(riserva);return;}
    if(document.hidden||!qui()||!LOKG()||!APERTO()||!window.ebAccount)return;
    if(S.vivo&&S.vivo.ws&&Date.now()-(RT.ultimo||0)<45000)return;
    if(S.vivo&&!S.vivo.ws&&Date.now()/1000-S.vivo.t<120&&!S.vivo.ris)return;             // giro live fresco
    try{const tk=await ebAccount.token();if(!tk)return;
     const r=await fetch("https://cwwmqujccwzmqougtedh.supabase.co/functions/v1/registra-ore?prezzo="+encodeURIComponent(s[0]),{headers:{Authorization:"Bearer "+tk}});
     if(!r.ok)return;const j=await r.json();if(!(j&&j.p>0))return;
     if(S.vivo&&S.vivo.ws&&Date.now()-(RT.ultimo||0)<45000)return;
     S.vivo={p:j.p,t:j.t||Math.floor(Date.now()/1000),prev:j.prev>0?j.prev:(S.vivo&&S.vivo.prev)||0,ris:1};candelaViva();if(S.B[S.tf])ridisegna();}catch(_){}};
   riserva=setInterval(prendi,30000);setTimeout(prendi,8000);}
  // v9.453 REPLAY E SIMULATORE (Ya, 18/12/2026: "simulatore backtest ultra leggero, senza bug, senza rompere nulla:
  //   tornare indietro nello storico, cambiare timeframe, indicatori e disegni, salvare le operazioni per Excel, come MT4").
  //   Come funziona: le candele di ogni timeframe gia' caricato vengono TAGLIATE all'istante del replay (RP.T): restano solo
  //   quelle gia' chiuse a quell'ora, cosi' indicatori, disegni, Range, Profilo e conti della posizione vedono solo il passato.
  //   Gli indicatori gia' calcolati si tagliano allo stesso punto (sono tutti causali). Cambiando timeframe l'istante resta
  //   lo stesso; la candela non ancora chiusa del timeframe piu' alto non si mostra (niente senno di poi).
  //   Prezzo in diretta spento durante il replay (S.vivo legge null). Le operazioni sono le posizioni long/short disegnate:
  //   quando una tocca stop o obiettivo finisce nel diario (localStorage "ebSim", massimo 500), scaricabile in CSV per Excel.
  //   DEBUG: console ebCandele.replay() -> stato; localStorage.getItem("ebSim") -> diario.
  const RP={on:false,T:null,full:{},I:{},cut:{},tm:0,vel:1,fatti:{},sel:null,bar:null,conto:null};
  if(SK){const v0=S.vivo;delete S.vivo;let VV=v0;
   Object.defineProperty(S,"vivo",{configurable:true,enumerable:true,get:()=>RP.on?null:VV,set:v=>{VV=v;}});}
  const rpOff=tf=>GIOR(tf)?432e5:0;
  // fine della candela j (inizio della successiva; per i timeframe a giorni la mezzanotte, le candele stanno a mezzogiorno)
  const rpFine=(tf,A,j)=>j+1<A.length?A[j+1].t-rpOff(tf):Infinity;
  // quante candele del timeframe sono gia' chiuse all'istante T
  const rpChiuse=(tf,A,T)=>{let a=0,b=A.length;while(a<b){const c=(a+b)>>1;rpFine(tf,A,c)<=T?a=c+1:b=c;}return a;};
  const rpData=t=>{const x=new Date(t),p=n=>String(n).padStart(2,"0");return p(x.getDate())+"/"+p(x.getMonth()+1)+"/"+x.getFullYear()+(GIOR(S.tf)?"":" "+p(x.getHours())+":"+p(x.getMinutes()));};
  function rpTaglia(tf){const cur=S.B[tf];if(!cur||!cur.length)return;
   const nuovo=cur!==RP.cut[tf],n0=cur.length;   /* v9.462 nuovo = primo taglio o dati appena caricati */
   if(nuovo){RP.full[tf]=cur;RP.I[tf]=S.I[tf]||null;}
   const F=RP.full[tf];if(!RP.I[tf]){S.B[tf]=F;S.I[tf]=null;RP.I[tf]=indicatori(tf);}
   const I0=RP.I[tf],n=Math.max(Math.min(2,F.length),rpChiuse(tf,F,RP.T)),B=F.slice(0,n),J={};
   for(const k of Object.keys(I0)){const x=I0[k];J[k]=!Array.isArray(x)?x:(k=="sv"||k=="inc")?x.filter(e=>e.i<n):x.slice(0,n);}
   S.B[tf]=B;RP.cut[tf]=B;S.I[tf]=J;
   // v9.462 (Ya, 18/12/2026: "il replay continua a resettarsi... non segue il posizionamento dell'utente") la vista scelta
   //   dall'utente resta: l'ultima candela rimane alla stessa distanza dal bordo destro (prezzo piu' a sinistra = resta a
   //   sinistra) e lo zoom non cambia. Se l'utente guarda lo storico (ultima candela fuori a destra) la vista sta ferma.
   //   Vista di partenza (15% di spazio a destra) solo al primo taglio o quando arrivano dati nuovi.
   if(tf==S.tf&&S.v[tf]){const v=S.v[tf],w=Math.max(20,v.i1-v.i0);
    if(nuovo)v.i1=n+Math.max(3,Math.round(w*.15));else{const gap=v.i1-n0;if(gap<-1)return;v.i1=n+gap;}
    v.i0=v.i1-w;}}
  // chiamata dopo ogni caricamento di timeframe (mostra): con il replay acceso taglia anche le candele appena arrivate
  function rpDopoCarica(tf){if(RP.on)rpTaglia(tf);}
  function rpVai(T){RP.T=T;Object.keys(RP.full).concat(Object.keys(S.B)).filter((k,i,a)=>a.indexOf(k)==i).forEach(rpTaglia);
   rpEstendi();rpEtichetta();rpOperazioni();rpConto();ridisegna();}
  function rpPasso(d){const A=RP.full[S.tf]||S.B[S.tf];if(!A)return;const n=(S.B[S.tf]||[]).length;
   if(d>0){if(n>=A.length-1){rpPlay(false);toast(EB_LANG=="en"?"You reached today":"Sei arrivato a oggi");return;}rpVai(rpFine(S.tf,A,n));}
   else if(n>2)rpVai(rpFine(S.tf,A,n-2));}
  function rpPlay(on){clearInterval(RP.tm);RP.tm=0;if(on)RP.tm=setInterval(()=>{if(!W0.isConnected||!RP.on){rpPlay(false);return;}rpPasso(1);},900/RP.vel);
   const b=RP.bar&&RP.bar.querySelector("[data-rpp]");if(b){b.innerHTML=icx(on?"pausa":"play");b.title=on?"Pausa":"Avvia";b.setAttribute("aria-label",b.title);}}
  function rpEtichetta(){const e=RP.bar&&RP.bar.querySelector(".vfc-rpd"),B=S.B[S.tf];if(e&&B&&B.length)e.textContent=rpData(B[B.length-1].t);
   const n=RP.bar&&RP.bar.querySelector("[data-rpo] em");if(n)n.textContent=rpDiario().filter(x=>x.sym==s[0]).length||"";}
  const rpDiario=()=>{try{const v=JSON.parse(localStorage.getItem("ebSim")||"[]");return Array.isArray(v)?v:[];}catch(_){return [];}};
  const rpSalva=L=>{try{localStorage.setItem("ebSim",JSON.stringify(L.slice(-500)));}catch(e){console.warn("[EdgeValor] simulatore: diario non salvato",e);}};
  // posizioni long/short arrivate a stop o obiettivo -> diario (una volta sola per posizione)
  function rpOperazioni(){if(!RP.on)return;const B=S.B[S.tf];if(!B||!B.length)return;let L=null;
   for(const D of DIS){if(!POS.has(D.k)||!D.p||D.p.length!=3||D.pane)continue;
    const key=s[0]+"|"+D.k+"|"+D.p.map(p=>p.t+":"+p.y).join("|");if(RP.fatti[key])continue;
    const c=contiPos(D);if(!c.esito)continue;
    const iu=c.iu!=null?c.iu:Math.min(B.length-1,Math.floor(t2i(D.p[1].t)));
    L=L||rpDiario();RP.fatti[key]=1;if(L.some(x=>x.key==key))continue;
    const vinta=c.esito=="obiettivo",EN=EB_LANG=="en";
    // v9.462 simulatore: R e euro dal prezzo d'uscita vero (stop spostato, pareggio, gap); a mano: -1R / obiettivo come prima
    const R=D.sim&&c.Rx!=null?c.Rx:vinta?c.rr:-1,eu=D.sim&&c.Rx!=null?c.eDi(c.Rx):vinta?(c.q&&c.q.stato=="ok"?c.utile:c.rischio*c.rr):-c.rischio;
    L.push({key,sym:s[0],nome:s[1]||String(s[0]).replace(/\.(FOREX|CC|US|INDX|COMM|CBOE)$/,""),tf:S.tf,dir:c.dir>0?"long":"short",te:D.p[0].t,E:c.E,Sp:c.Sp0,Tg:c.Tg,tu:B[iu].t,U:D.sim&&c.U!=null?c.U:vinta?c.Tg:c.Sp,esito:c.esito,R:+R.toFixed(2),eur:Math.round(eu),cap:+OPZR().cap||10000,reg:Date.now()});
    console.log("[EdgeValor] simulatore: operazione",c.esito,"uscita",c.U,R.toFixed(2)+"R");if(D.sim)D.via=1;
    const rT=(R>=0?"+":"−")+fx(Math.abs(R),2)+"R";
    toast(vinta?(EN?"Target hit: ":"Obiettivo raggiunto: ")+rT:Math.abs(R)<0.005?(EN?"Break-even: 0R":"Pareggio: 0R"):R>0?(EN?"Stop in profit: ":"Stop in profitto: ")+rT:(EN?"Stop hit: ":"Stop toccato: ")+rT);}
   if(DIS.some(D=>D.via)){DIS=DIS.filter(D=>!D.via);DS.sel=null;salvaD();}   /* le posizioni di Compra/Vendi chiuse lasciano solo la linea */
   if(L){rpSalva(L);rpEtichetta();rpConto();}}
  // scelta del punto di partenza: un clic su una candela (velo sopra il grafico, non tocca gli strumenti di disegno)
  function rpScegli(){if(RP.sel)RP.sel.remove();const v=document.createElement("div");v.className="vfc-rpsel";
   v.innerHTML=`<span>${EB_LANG=="en"?"Click the candle to start from":"Clicca la candela da cui partire"}</span>`;g.appendChild(v);RP.sel=v;
   v.onclick=e=>{e.stopPropagation();const r=g.getBoundingClientRect(),B=S.B[S.tf];v.remove();RP.sel=null;if(!B||!B.length)return;
    const i=Math.max(1,Math.min(B.length-2,Math.round(px2i(e.clientX-r.left))));rpAvvia(rpFine(S.tf,B,i));};}
  // v9.463 (Ya, 18/12/2026: "una volta che mi faccio il backtest e lo chiudo, si deve resettare tutto") ogni replay parte
  //   pulito: diario delle operazioni, linee tratteggiate e posizioni di Compra/Vendi cancellati. Si salvano prima con
  //   Excel (CSV) o PDF da "Le mie operazioni"; all'uscita una conferma lo ricorda.
  function rpSvuota(){const n=rpDiario().length,k=DIS.filter(D=>D.sim).length;rpSalva([]);RP.fatti={};
   if(k){DIS=DIS.filter(D=>!D.sim);DS.sel=null;salvaD();}if(n||k)console.log("[EdgeValor] simulatore: backtest azzerato",n,"operazioni",k,"posizioni");}
  // v9.488 DIARIO DEI BACKTEST (Ya, 19/12/2026, OK): ogni replay riparte pulito, ma alla chiusura resta UNA riga di
  //   riepilogo della sessione (mercato, timeframe, periodo, operazioni, risultato, drawdown), salvata nel browser
  //   ("ebSimSess", massimo 200) e nell'account (tabella grafici_disegni, riga "~sessioni-sim"): si ritrova su PC e telefono.
  //   Le sessioni si aggiungono soltanto, quindi browser e account si UNISCONO per chiave (nessuna si perde).
  //   Prima solo per il fondatore (classe eb-admin). DEBUG: ebCandele.sessioni() -> elenco.
  const SSK="ebSimSess",SSA="~sessioni-sim";
  const rpSess=()=>{try{const v=JSON.parse(localStorage.getItem(SSK)||"[]");return Array.isArray(v)?v:[];}catch(_){return [];}};
  function rpSessSalva(L,invia){L=L.slice(-200);try{localStorage.setItem(SSK,JSON.stringify(L));}catch(_){}
   if(invia&&window.ebAccount&&ebAccount.db)ebAccount.db("grafici_disegni?on_conflict=utente,simbolo",{method:"POST",h:{Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({simbolo:SSA,dati:L,aggiornato:new Date().toISOString()})})
    .then(()=>console.log("[EdgeValor] diario backtest: nell'account,",L.length,"sessioni")).catch(e=>console.warn("[EdgeValor] diario backtest: per ora solo nel browser",e));}
  function rpSessLeggi(){if(!(window.ebAccount&&ebAccount.db))return Promise.resolve(rpSess());
   return ebAccount.db("grafici_disegni?select=dati&simbolo=eq."+encodeURIComponent(SSA)).then(r=>{const srv=Array.isArray(r)&&r[0]&&Array.isArray(r[0].dati)?r[0].dati:[];
    const m={};for(const x of srv.concat(rpSess()))if(x&&x.k)m[x.k]=x;const U=Object.values(m).sort((a,b)=>a.t-b.t).slice(-200);
    rpSessSalva(U,U.length!=srv.length);return U;}).catch(()=>rpSess());}
  // alla chiusura del replay: una riga per la sessione appena fatta (mai due volte la stessa)
  function rpSessRegistra(){if(!SIMT())return;const L=rpDiario();if(!L.length)return;const k=L.length+":"+L[0].key+":"+L[L.length-1].key;
   const S0=rpSess();if(S0.some(x=>x.k==k))return;const M=rpMetriche(),uno=L.every(x=>x.sym==L[0].sym);
   S0.push({k,t:Date.now(),sym:uno?L[0].sym:"",nome:uno?L[0].nome:(EB_LANG=="en"?"Several markets":"Più mercati"),tf:L[0].tf,dal:Math.min(...L.map(x=>x.te)),al:Math.max(...L.map(x=>x.tu)),
    n:L.length,v:L.filter(x=>x.R>0).length,R:+L.reduce((a,x)=>a+x.R,0).toFixed(2),eur:Math.round(M.saldo-M.cap),dd:+M.ddp.toFixed(1),pf:M.pf==null?null:+M.pf.toFixed(2),cap:M.cap});
   rpSessSalva(S0,true);console.log("[EdgeValor] diario backtest: sessione registrata,",L.length,"operazioni");}
  function rpAvvia(T){if(!RP.on){rpSvuota();RP.on=true;RP.full={};RP.I={};RP.cut={};nascondi();}rpBarra();rpVai(T);}
  // uscita: con operazioni o posizioni aperte chiede conferma (finestra nella pagina, non quella del browser)
  function rpChiediEsci(){const n=rpDiario().length,k=DIS.filter(D=>D.sim&&POS.has(D.k)).length;if(!RP.on||(!n&&!k)){rpEsci();return;}
   rpPlay(false);const EN=EB_LANG=="en";let m=document.querySelector(".vfc-gal.vfc-conf");if(m)m.remove();
   m=document.createElement("div");m.className="vfc-gal vfc-conf";m.setAttribute("role","alertdialog");m.setAttribute("aria-modal","true");m.setAttribute("aria-label",EN?"Close the replay?":"Chiudere il replay?");
   m.innerHTML=`<div class="vfc-galb"><div class="vfc-galh"><b>${EN?"Close the replay?":"Chiudere il replay?"}</b></div>
    <p class="vfc-confp">${EN?`You will lose ${n} ${n==1?"trade":"trades"} of this backtest${k?" and the open positions":""}. Download them first if you want to keep them.`:`Perderai ${n} ${n==1?"operazione":"operazioni"} di questo backtest${k?" e le posizioni aperte":""}. Se vuoi tenerle, scaricale prima.`}</p>
    <div class="vfc-simb">${n?`<button type="button" data-csv>${EN?"Download first":"Scarica prima"}</button>`:""}<button type="button" data-no>${EN?"Cancel":"Annulla"}</button><button type="button" data-si class="via">${EN?"Close and clear":"Chiudi e cancella"}</button></div></div>`;
   (document.fullscreenElement||document.webkitFullscreenElement||document.body).appendChild(m);
   const chiudi=()=>{m.remove();removeEventListener("keydown",e1,true);},e1=e=>{if(e.key=="Escape"){e.stopImmediatePropagation();chiudi();}};
   addEventListener("keydown",e1,true);const si=m.querySelector("[data-si]");setTimeout(()=>{try{(m.querySelector("[data-no]")||si).focus();}catch(_){}},0);
   m.addEventListener("click",e=>{e.stopPropagation();if(e.target==m||e.target.closest("[data-no]")){chiudi();return;}
    if(e.target.closest("[data-csv]")){chiudi();rpRiepilogo();return;}
    if(e.target.closest("[data-si]")){chiudi();rpSessRegistra();rpSvuota();rpEsci();toast(EN?"Replay closed: backtest cleared":"Replay chiuso: backtest cancellato");}});}
  function rpEsci(){rpPlay(false);if(RP.sel){RP.sel.remove();RP.sel=null;}if(RP.on)rpSessRegistra();   /* v9.488 riga nel diario dei backtest */
   if(RP.on){for(const tf of Object.keys(RP.full))if(S.B[tf]===RP.cut[tf]){S.B[tf]=RP.full[tf];S.I[tf]=RP.I[tf];if(tf!=S.tf)delete S.v[tf];}
    RP.on=false;RP.full={};RP.I={};RP.cut={};RP.fatti={};if(S.B[S.tf])S.v[S.tf]=vistaIniziale(S.tf);candelaViva();}
   if(RP.bar){RP.bar.remove();RP.bar=null;}if(RP.conto){RP.conto.remove();RP.conto=null;}const b=W0.querySelector("[data-rp]");if(b)b.classList.remove("on");ridisegna();}
  function rpBarra(){if(RP.bar)return;const EN=EB_LANG=="en",b=document.createElement("div");b.className="vfc-rp";b.setAttribute("role","toolbar");b.setAttribute("aria-label","Replay");
   b.innerHTML=`<span class="vfc-rpg" title="${EN?"Drag to move":"Trascina per spostare"}" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="9" cy="6" r="1.4"/><circle cx="15" cy="6" r="1.4"/><circle cx="9" cy="12" r="1.4"/><circle cx="15" cy="12" r="1.4"/><circle cx="9" cy="18" r="1.4"/><circle cx="15" cy="18" r="1.4"/></svg></span><button type="button" data-rpi title="${EN?"Back one candle":"Indietro di una candela"}" aria-label="${EN?"Back one candle":"Indietro di una candela"}">${icx("indietro")}</button>`+
    `<button type="button" data-rpp title="${EN?"Play":"Avvia"}" aria-label="${EN?"Play":"Avvia"}">${icx("play")}</button>`+
    `<button type="button" data-rpa title="${EN?"Forward one candle":"Avanti di una candela"}" aria-label="${EN?"Forward one candle":"Avanti di una candela"}">${icx("avanti")}</button>`+
    `<button type="button" data-rpv class="vfc-rpv" title="${EN?"Speed":"Velocità"}">1x</button><span class="vfc-rpd"></span>`+
    `<button type="button" data-rpbuy class="vfc-rpbuy" title="${EN?"Buy at the last close":"Compra alla chiusura dell'ultima candela"}">${EN?"Buy":"Compra"}</button><button type="button" data-rpsell class="vfc-rpsell" title="${EN?"Sell at the last close":"Vendi alla chiusura dell'ultima candela"}">${EN?"Sell":"Vendi"}</button>`+
    `<button type="button" data-rpc title="${EN?"Account":"Conto"}" aria-label="${EN?"Account":"Conto"}">${icx("conto")}</button>`+
    `<button type="button" data-rpo class="vfc-rpo" title="${EN?"My trades":"Le mie operazioni"}" aria-label="${EN?"My trades":"Le mie operazioni"}">${icx("diario")}<em></em></button>`+
    `<button type="button" data-rpx title="${EN?"Exit replay":"Esci dal replay"}" aria-label="${EN?"Exit replay":"Esci dal replay"}">${ico("x")}</button>`;
   W0.appendChild(b);RP.bar=b;   /* in .vfc-w, non in .vfc-g: il cambio di timeframe ridisegna .vfc-g */
   rpSposta(b);const bt=W0.querySelector("[data-rp]");if(bt)bt.classList.add("on");
   b.addEventListener("pointerdown",e=>e.stopPropagation());
   b.onclick=e=>{e.stopPropagation();const x=e.target.closest("button");if(!x)return;if(!RP.on&&!x.matches("[data-rpx]")){toast(EB_LANG=="en"?"First click the candle to start from":"Prima clicca la candela da cui partire");return;}
    if(x.matches("[data-rpi]")){rpPlay(false);rpPasso(-1);}else if(x.matches("[data-rpa]")){rpPlay(false);rpPasso(1);}
    else if(x.matches("[data-rpp]"))rpPlay(!RP.tm);else if(x.matches("[data-rpv]")){RP.vel=RP.vel==1?2:RP.vel==2?4:1;x.textContent=RP.vel+"x";if(RP.tm)rpPlay(true);}
    else if(x.matches("[data-rpbuy]"))rpApri("lungo");else if(x.matches("[data-rpsell]"))rpApri("corto");
    else if(x.matches("[data-rpc]")){try{localStorage.setItem("ebRpConto",RP.conto?"0":"1");}catch(_){}rpConto();}
    else if(x.matches("[data-rpo]"))rpRiepilogo();else if(x.matches("[data-rpx]"))rpChiediEsci();};}
  // v9.455 (Ya, 18/12/2026: "rendilo spostabile, per analizzare bene un indicatore sottostante") BARRA SPOSTABILE:
  //   si trascina dalla maniglia a sinistra (o dalla data), resta dentro il grafico; la posizione e' salvata in frazioni
  //   della larghezza/altezza del grafico (localStorage "ebRpPos"), cosi' resta giusta anche cambiando finestra o telefono.
  function rpSposta(b,CH){CH=CH||"ebRpPos";const lim=(x,y)=>{const W=W0.clientWidth,H=W0.clientHeight,w=b.offsetWidth,h=b.offsetHeight;return [Math.max(4,Math.min(W-w-4,x)),Math.max(4,Math.min(H-h-4,y))];};
   const metti=(x,y)=>{const [a,c]=lim(x,y);b.style.left=a+"px";b.style.top=c+"px";b.style.bottom="auto";b.style.transform="none";};
   try{const v=JSON.parse(localStorage.getItem(CH)||"null");if(v&&isFinite(v.x)&&isFinite(v.y))requestAnimationFrame(()=>metti(v.x*W0.clientWidth,v.y*W0.clientHeight));}catch(_){}
   let D=null;
   b.addEventListener("pointerdown",e=>{if(!e.target.closest(".vfc-rpg,.vfc-rpd"))return;e.preventDefault();const r=b.getBoundingClientRect(),w=W0.getBoundingClientRect();
    D={dx:e.clientX-r.left,dy:e.clientY-r.top,wl:w.left,wt:w.top,id:e.pointerId};b.classList.add("muovi");try{b.setPointerCapture(e.pointerId);}catch(_){}});
   b.addEventListener("pointermove",e=>{if(!D)return;metti(e.clientX-D.wl-D.dx,e.clientY-D.wt-D.dy);});
   const fine=()=>{if(!D)return;D=null;b.classList.remove("muovi");
    try{localStorage.setItem(CH,JSON.stringify({x:b.offsetLeft/W0.clientWidth,y:b.offsetTop/W0.clientHeight}));}catch(_){}};
   b.addEventListener("pointerup",fine);b.addEventListener("pointercancel",fine);
   b.addEventListener("dblclick",e=>{if(!e.target.closest(".vfc-rpg"))return;try{localStorage.removeItem(CH);}catch(_){}b.style.left=b.style.top=b.style.bottom=b.style.transform="";});}
  // v9.457 SIMULATORE COME METATRADER (Ya, 18/12/2026: "compra o vendi come se fosse reale, la posizione da dove si apre e
  //   dove si chiude con una linea tratteggiata come su MT5, la fluttuazione del conto da 10.000, 5.000, 100.000"; "un
  //   pannello dell'andamento a scelta dell'utente: drawdown massimo, profit factor, robustezza della strategia").
  //   - Compra / Vendi: posizione a mercato sulla chiusura dell'ultima candela, stop e obiettivo come "Long da qui"
  //     (Range 5G o ATR), poi trascinabili. Il bordo destro segue il replay (la posizione resta aperta finche' non chiude).
  //   - Chiusura: a stop, a obiettivo o a mano (pulsante nel pannello Conto, al prezzo dell'ultima chiusura).
  //     Le posizioni aperte con Compra/Vendi a chiusura spariscono e resta la linea tratteggiata ingresso -> uscita.
  //   - Conto: capitale iniziale a scelta (lo stesso del calcolatore dei lotti, "ebRischio"), saldo, equity con il
  //     risultato delle posizioni aperte e le metriche della strategia su tutte le operazioni del diario.
  //   DEBUG: ebCandele.replay().conto -> metriche correnti.
  function rpApri(k){const B=S.B[S.tf];if(!RP.on||!B||!B.length)return;const pz=B[B.length-1].c;
   // v9.470 (Ya, 18/12/2026: "allo stesso prezzo basta che aumenta la posizione") stessa direzione e stesso prezzo di una
   //   posizione ancora aperta: niente secondo disegno, la quantita' sale (rischio x 2, x 3...) con stop e obiettivo invariati
   const g=DIS.find(D=>D.sim&&D.k==k&&POS.has(D.k)&&D.p&&D.p.length==3&&Math.abs(D.p[0].y-pz)<=Math.abs(pz)*1e-9&&!contiPos(D).esito);
   if(g){g.mult=(g.mult>1?g.mult:1)+1;salvaD();ridisegna();const q=contiPos(g).q;
    console.log("[EdgeValor] simulatore: posizione aumentata x"+g.mult,"a",pz,q&&q.stato=="ok"?q.n:"");
    toast((EB_LANG=="en"?"Position increased x":"Posizione aumentata x")+g.mult+(q&&q.stato=="ok"?" · "+qtaT(q):""));rpConto();return;}
   const n0=DIS.length;posQui(k,pz);
   const D=DIS[DIS.length-1];if(DIS.length>n0&&D&&POS.has(D.k)){D.sim=1;rpEstendi();salvaD();ridisegna();
    console.log("[EdgeValor] simulatore:",k=="lungo"?"compra":"vendi","a",B[B.length-1].c);
    toast((k=="lungo"?(EB_LANG=="en"?"Buy at ":"Compra a "):(EB_LANG=="en"?"Sell at ":"Vendi a "))+fmt(B[B.length-1].c));}
   rpConto();}
  // il bordo destro delle posizioni aperte con Compra/Vendi resta sempre 5 candele oltre l'ultima: l'esito si cerca fino a li'
  function rpEstendi(){const B=S.B[S.tf];if(!B||!B.length)return;const tE=B[B.length-1].t+5*passoT();
   for(const D of DIS)if(D.sim&&POS.has(D.k)&&D.p&&D.p.length==3&&D.p[1].t<tE){D.p[1].t=tE;D.p[2].t=tE;}}
  // chiusura a mano al prezzo dell'ultima chiusura del replay
  function rpChiudi(i){const D=DIS[i],B=S.B[S.tf];if(!D||!POS.has(D.k)||!B||!B.length)return;const c=contiPos(D);if(c.R==null)return;
   const L=rpDiario(),U=B[B.length-1].c;
   L.push({key:s[0]+"|man|"+Date.now(),sym:s[0],nome:s[1]||String(s[0]).replace(/\.(FOREX|CC|US|INDX|COMM|CBOE)$/,""),tf:S.tf,dir:c.dir>0?"long":"short",te:D.p[0].t,E:c.E,Sp:c.Sp0,Tg:c.Tg,tu:B[B.length-1].t,U,esito:"chiusa",R:+c.R.toFixed(2),eur:Math.round(c.eR!=null?c.eR:c.R*c.rischio),cap:+OPZR().cap||10000,reg:Date.now()});
   rpSalva(L);DIS.splice(i,1);if(DS.sel===i)DS.sel=null;else if(DS.sel>i)DS.sel--;salvaD();
   console.log("[EdgeValor] simulatore: chiusa a mano a",U,c.R.toFixed(2)+"R");
   toast((EB_LANG=="en"?"Closed: ":"Chiusa: ")+(c.R>=0?"+":"−")+fx(Math.abs(c.R),2)+"R");rpEtichetta();rpConto();ridisegna();}
  // metriche del conto su tutte le operazioni del diario (in euro con il rischio scelto, e in R)
  // v9.460 (Ya, 18/12/2026): guadagni e perdite consecutivi, guadagno/perdita media, rischio/rendimento, migliore e peggiore
  function rpMetriche(){const o=OPZR(),cap=+o.cap||10000,L=rpDiario(),n=L.length;let eq=cap,pk=cap,dd=0,ddp=0,gp=0,gl=0,serie=0,smax=0,sv=0,vmax=0,nv=0,np=0,Rv=0,Rp=0,best=null,worst=null;
   for(const x of L){const e=(x.eur||0)*cap/(x.cap||10000);eq+=e;if(e>0)gp+=e;else gl-=e;
    if(x.R<0){serie++;smax=Math.max(smax,serie);sv=0;np++;Rp-=x.R;}else if(x.R>0){sv++;vmax=Math.max(vmax,sv);serie=0;nv++;Rv+=x.R;}else{serie=0;sv=0;}   /* R = 0: pareggio, interrompe entrambe le serie */
    if(best==null||e>best)best=e;if(worst==null||e<worst)worst=e;
    if(eq>pk)pk=eq;if(pk-eq>dd){dd=pk-eq;ddp=pk?(pk-eq)/pk*100:0;}}
   const Rs=L.map(x=>x.R),mR=n?Rs.reduce((a,b)=>a+b,0)/n:0,sd=n>1?Math.sqrt(Rs.reduce((a,b)=>a+(b-mR)*(b-mR),0)/(n-1)):0;
   let aperto=0,nAp=0;const B=S.B[S.tf];if(B&&B.length)for(const D of DIS){if(!POS.has(D.k)||!D.p||D.p.length!=3||D.pane)continue;const c=contiPos(D);if(c.esito||c.eR==null)continue;aperto+=c.eR;nAp++;}
   return {cap,saldo:eq,equity:eq+aperto,aperto,nAp,n,vinte:L.filter(x=>x.R>0).length,pf:gl>0?gp/gl:null,gp,gl,dd,ddp,asp:n?(eq-cap)/n:0,mR,smax,vmax,mv:nv?gp/nv:null,mp:np?gl/np:null,rr:nv&&np&&Rp>0?(Rv/nv)/(Rp/np):null,best,worst,sqn:n>=10&&sd>0?Math.sqrt(Math.min(n,100))*mR/sd:null,rend:(eq-cap)/cap*100};}
  // v9.460 RISULTATO PER PERIODO: somma in euro (scalata al capitale attuale) per mese, giorno della settimana o ora di
  //   ingresso, nel fuso del grafico. Giorni: solo 1h, 4h e giornaliero; ore: solo 1h e 4h (su timeframe piu' lunghi
  //   l'ora della candela non dice nulla). Restituisce [{t:etichetta,e:euro,n:operazioni}] solo per i periodi con operazioni.
  function rpPeriodi(k){const cap=+OPZR().cap||10000,L=rpDiario(),tz=fusoScelto(),A={};
   const ok=k=="o"?x=>x.tf=="h"||x.tf=="4h":k=="g"?x=>x.tf=="h"||x.tf=="4h"||x.tf=="d":()=>true;
   for(const x of L){if(!ok(x)||!x.te)continue;const d=new Date(x.te+scarto(tz,x.te)*6e4),c=k=="m"?d.getUTCMonth():k=="g"?(d.getUTCDay()+6)%7:d.getUTCHours();
    const a=A[c]||(A[c]={e:0,n:0});a.e+=(x.eur||0)*cap/(x.cap||10000);a.n++;}
   const loc=EB_LANG=="en"?"en-GB":"it-IT",nm=c=>k=="m"?new Intl.DateTimeFormat(loc,{month:"short",timeZone:"UTC"}).format(Date.UTC(2020,c,1))
    :k=="g"?new Intl.DateTimeFormat(loc,{weekday:"short",timeZone:"UTC"}).format(Date.UTC(2020,0,6+c)):String(c).padStart(2,"0")+":00";   /* 6/1/2020 = lunedi' */
   return Object.keys(A).map(Number).sort((a,b)=>a-b).map(c=>({t:nm(c).replace(".",""),e:A[c].e,n:A[c].n}));}
  // pannello Conto: spostabile come la barra, aperto o chiuso a scelta (ricordato in "ebRpConto")
  function rpConto(){if(!RP.on)return;let p=RP.conto;const on=(()=>{try{const v=localStorage.getItem("ebRpConto");return v==null?W0.clientWidth>=600:v!="0";}catch(_){return W0.clientWidth>=600;}})();   /* telefono: chiuso finche' non lo apri */
   const bt=RP.bar&&RP.bar.querySelector("[data-rpc]");if(bt)bt.classList.toggle("on",on);
   if(!on){if(p){p.remove();RP.conto=null;}return;}
   const EN=EB_LANG=="en",M=rpMetriche(),cl=v=>v>0?"su":v<0?"giu":"",ce=v=>cl(Math.round(v||0)),sg=v=>{const r=Math.round(v);return (r>0?"+":r<0?"−":"")+eur(Math.abs(r));};   /* niente "−0 €" */
   if(!p){p=document.createElement("div");p.className="vfc-rpc";p.setAttribute("role","region");p.setAttribute("aria-label",EN?"Account":"Conto");W0.appendChild(p);RP.conto=p;rpSposta(p,"ebRpPosC");
    p.addEventListener("pointerdown",e=>e.stopPropagation());p.addEventListener("wheel",e=>e.stopPropagation(),{passive:true});
    p.addEventListener("change",e=>{if(e.target.matches("[data-cap]")){const o=OPZR(),v=Math.round(+String(e.target.value).replace(/[^\d]/g,""));   /* capitale scritto dall'utente: 1.000 - 10.000.000 */
     o.cap=Math.min(1e7,Math.max(1000,v||10000));salvaR(o);console.log("[EdgeValor] simulatore: capitale",o.cap);e.target.blur();rpConto();ridisegna();}});
    p.addEventListener("keydown",e=>{if(e.target.matches("[data-cap]")){e.stopPropagation();if(e.key=="Enter")e.target.dispatchEvent(new Event("change",{bubbles:true}));}});   /* i tasti del grafico non scattano mentre scrivi */
    p.addEventListener("click",e=>{e.stopPropagation();const x=e.target.closest("[data-chiudi]"),sp=e.target.closest("[data-sp]"),pa=e.target.closest("[data-pari]");if(x)rpChiudi(+x.dataset.chiudi);
     else if(pa){const D=DIS[+pa.dataset.pari];if(D&&D.p&&D.p.length==3){D.p[1].y=D.p[0].y;salvaD();console.log("[EdgeValor] simulatore: stop a pareggio",D.p[0].y);toast(EB_LANG=="en"?"Stop at break-even":"Stop a pareggio");ridisegna();rpConto();}}
     else if(sp){RP.sp=sp.dataset.sp;rpConto();}
     else if(e.target.closest("[data-rpe]")){try{localStorage.setItem("ebRpEst",rpEsteso()?"0":"1");}catch(_){}console.log("[EdgeValor] simulatore: conto",rpEsteso()?"esteso":"ridotto");rpConto();}
     else if(e.target.closest("[data-cx]")){try{localStorage.setItem("ebRpConto","0");}catch(_){}rpConto();}});}
   if(p.contains(document.activeElement)&&document.activeElement.matches("[data-cap]"))return;   /* non ridisegnare mentre l'utente scrive il capitale */
   const est=rpEsteso();
   const ap=[];DIS.forEach((D,i)=>{if(!POS.has(D.k)||!D.p||D.p.length!=3||D.pane)return;const c=contiPos(D);if(c.esito||c.R==null)return;
    ap.push(`<div class="vfc-rpcp"><span class="${c.dir>0?"su":"giu"}">${c.dir>0?(EN?"Buy":"Long"):(EN?"Sell":"Short")}</span><span>${fmt(c.E)}</span><b class="${ce(c.eR)}">${sg(c.eR||0)}</b>${D.sim&&c.R!=null&&c.R>0&&c.dir*(c.Sp-c.E)<0?`<button type="button" data-pari="${i}" title="${EN?"Move the stop to the entry price":"Sposta lo stop al prezzo d'ingresso"}">${EN?"Break-even":"Pareggio"}</button>`:""}<button type="button" data-chiudi="${i}" title="${EN?"Close at the last price":"Chiudi all'ultimo prezzo"}">${EN?"Close":"Chiudi"}</button></div>`);});
   const q=(t,v,c,tt)=>`<div${tt?` title="${tt}"`:""}><small>${t}</small><b class="${c||""}">${v}</b></div>`;
   p.innerHTML=`<div class="vfc-rpch"><span class="vfc-rpg" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="9" cy="6" r="1.4"/><circle cx="15" cy="6" r="1.4"/><circle cx="9" cy="12" r="1.4"/><circle cx="15" cy="12" r="1.4"/><circle cx="9" cy="18" r="1.4"/><circle cx="15" cy="18" r="1.4"/></svg></span><b>${EN?"Account":"Conto"}</b>
     <label class="vfc-rpcap" title="${EN?"Starting capital, from 1,000 €":"Capitale iniziale, da 1.000 €"}"><input data-cap type="text" inputmode="numeric" autocomplete="off" value="${Math.round(M.cap).toLocaleString(EN?"en-GB":"it-IT")}" aria-label="${EN?"Starting capital":"Capitale iniziale"}"><span>€</span></label>
     <button type="button" data-rpe class="${est?"":"rid"}" aria-expanded="${est}" aria-label="${est?(EN?"Collapse":"Riduci"):(EN?"Expand":"Espandi")}" title="${est?(EN?"Collapse":"Riduci"):(EN?"Expand":"Espandi")}">${ico("su")}</button><button type="button" data-cx aria-label="${EN?"Close":"Chiudi"}">${ico("x")}</button></div>
    <div class="vfc-rpcs">${q(EN?"Balance":"Saldo",eur(M.saldo),ce(M.saldo-M.cap))}${q("Equity",eur(M.equity),ce(M.equity-M.cap))}${q(EN?"Open P&L":"In corso",sg(M.aperto),ce(M.aperto))}</div>
    ${ap.length?`<div class="vfc-rpca">${ap.join("")}</div>`:""}
    ${est?`<div class="vfc-rpcm">${q(EN?"Trades":"Operazioni",M.n)}${q(EN?"Winners":"Vincenti",M.n?`${M.vinte} ${EN?"of":"su"} ${M.n}`:"–")}${q(EN?"Return":"Rendimento",(M.rend>=0?"+":"−")+fx(Math.abs(M.rend),1)+"%",cl(M.rend))}
     ${q("Profit factor",M.pf==null?(M.n?"∞":"–"):fx(M.pf,2),M.pf==null?"":M.pf>=1?"su":"giu",EN?"Gross profit divided by gross loss: above 1 the strategy earns":"Guadagni lordi divisi per le perdite lorde: sopra 1 la strategia guadagna")}
     ${q(EN?"Max drawdown":"Drawdown max",M.dd?"−"+fx(M.ddp,1)+"%":"0%",M.dd?"giu":"",(EN?"Largest drop of the balance from a peak: ":"Discesa piu' ampia del saldo da un massimo: ")+(M.dd?"−"+eur(M.dd):"0 €"))}${q(EN?"Avg per trade":"Media in €",sg(M.asp),cl(M.asp),EN?"Average result per trade, in euro":"Risultato medio per operazione, in euro")}
     ${q(EN?"Risk/reward":"Rischio/rendimento",M.rr==null?"–":"1 : "+fx(M.rr,2),M.rr==null?"":M.rr>=1?"su":"giu",EN?"Average winning trade divided by average losing trade, in R: 1 : 2 means wins are twice the losses":"Guadagno medio diviso perdita media, in R: 1 : 2 vuol dire che i guadagni valgono il doppio delle perdite")}
     ${q(EN?"Average win":"Guadagno medio",M.mv==null?"–":"+"+eur(M.mv),M.mv==null?"":"su",EN?"Average result of the winning trades":"Risultato medio delle operazioni in guadagno")}${q(EN?"Average loss":"Perdita media",M.mp==null?"–":"−"+eur(M.mp),M.mp==null?"":"giu",EN?"Average result of the losing trades":"Risultato medio delle operazioni in perdita")}
     ${q(EN?"Best trade":"Migliore",M.best==null?"–":sg(M.best),ce(M.best))}${q(EN?"Worst trade":"Peggiore",M.worst==null?"–":sg(M.worst),ce(M.worst))}
     ${q(EN?"Average R":"Media R",(M.mR>=0?"+":"−")+fx(Math.abs(M.mR),2)+"R",cl(M.mR))}${q(EN?"Winning streak":"Guadagni consecutivi",M.vmax,M.vmax?"su":"",EN?"Most winning trades in a row":"Massimo numero di operazioni in guadagno una dopo l'altra")}${q(EN?"Losing streak":"Perdite consecutive",M.smax,M.smax?"giu":"",EN?"Most losing trades in a row":"Massimo numero di operazioni in perdita una dopo l'altra")}
     ${q(EN?"Robustness":"Robustezza",M.n<30?(EN?`${M.n} of 30`:`${M.n} su 30`):M.sqn==null?"–":fx(M.sqn,1)+" SQN",M.n<30?"":M.sqn>=2?"su":M.sqn<1.6?"giu":"",EN?"SQN = average R / spread of R x square root of the trades (max 100). Under 1.6 weak, 2 or more good. At least 30 trades are needed to judge.":"SQN = media in R / dispersione delle R x radice del numero di operazioni (massimo 100). Sotto 1,6 debole, da 2 in su buona. Servono almeno 30 operazioni per giudicare.")}</div>${rpPeriodiHtml(EN)}`:""}`;
   rpAltezza();}
  // v9.460 il pannello Conto finisce sopra la barra del replay (scorre dentro se serve), mai sopra i pulsanti
  function rpAltezza(){const p=RP.conto;if(!p)return;p.style.maxHeight="";const b=RP.bar;if(!b)return;const a=p.getBoundingClientRect(),c=b.getBoundingClientRect();
   if(c.top>a.top&&c.left<a.right&&c.right>a.left&&a.bottom>c.top-8)p.style.maxHeight=Math.max(120,c.top-a.top-8)+"px";}
  // v9.460 pannello esteso (tutte le metriche e i periodi) o ridotto (saldo e posizioni): "ebRpEst", telefono ridotto all'inizio
  function rpEsteso(){try{const v=localStorage.getItem("ebRpEst");return v==null?W0.clientWidth>=600:v=="1";}catch(_){return W0.clientWidth>=600;}}
  function rpPeriodiHtml(EN){const k=RP.sp||"m",P=rpPeriodi(k),mx=Math.max(1,...P.map(x=>Math.abs(x.e)));
   const T=[["m",EN?"Months":"Mesi"],["g",EN?"Days":"Giorni"],["o",EN?"Hours":"Ore"]];
   const vuoto=k=="o"?(EN?"Hours need trades on 1h or 4h.":"Per le ore servono operazioni su 1h o 4h."):k=="g"?(EN?"Days need trades on 1h, 4h or daily.":"Per i giorni servono operazioni su 1h, 4h o giornaliero."):(EN?"No trades yet.":"Ancora nessuna operazione.");
   return `<div class="vfc-rpcd"><div class="vfc-rpct"><small title="${EN?"Sum in euro of the trades by month, weekday or hour of entry, in the chart time zone":"Somma in euro delle operazioni per mese, giorno o ora di ingresso, nel fuso del grafico"}">${EN?"Result by period":"Risultato per periodo"}</small>
    <span role="tablist">${T.map(t=>`<button type="button" role="tab" data-sp="${t[0]}" aria-selected="${t[0]==k}" class="${t[0]==k?"on":""}">${t[1]}</button>`).join("")}</span></div>
    ${P.length?`<div class="vfc-rpcr">${P.map(x=>`<div><span>${esc(x.t)}</span><i><em class="${x.e>0?"su":x.e<0?"giu":""}" style="width:${Math.max(3,Math.abs(x.e)/mx*100).toFixed(0)}%"></em></i><b class="${x.e>0?"su":x.e<0?"giu":""}">${(x.e>0?"+":x.e<0?"−":"")+eur(Math.abs(x.e))}</b><small>${x.n}</small></div>`).join("")}</div>`:`<p class="vfc-rpcv">${vuoto}</p>`}</div>`;}
  // linee tratteggiate delle operazioni chiuse (ingresso -> uscita) sul grafico, solo a replay acceso
  function rpStorico(){if(!RP.on)return "";const L=rpDiario().filter(x=>x.sym==s[0]);if(!L.length)return "";const R=G.W-G.pr;let o="";
   for(const x of L){const x1=t2x(x.te),x2=t2x(x.tu);if(Math.max(x1,x2)<G.pl-20||Math.min(x1,x2)>R+20)continue;const y1=p2y(x.E),y2=p2y(x.U),c=x.R>=0?"su":"giu",lg=x.dir=="long";
    o+=`<line class="vfc-rph ${c}" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>`+
     `<path class="vfc-rpm ${lg?"lg":"sh"}" d="${lg?`M${(x1-5).toFixed(1)} ${(y1+6).toFixed(1)}h10l-5-8z`:`M${(x1-5).toFixed(1)} ${(y1-6).toFixed(1)}h10l-5 8z`}"/>`+
     `<circle class="vfc-rpx ${c}" cx="${x2.toFixed(1)}" cy="${y2.toFixed(1)}" r="3.5"/>`;}
   return o?`<defs><clipPath id="rpclip"><rect x="${G.pl}" y="${G.pt}" width="${R-G.pl}" height="${G.PH}"/></clipPath></defs><g clip-path="url(#rpclip)">${o}</g>`:"";}
  // v9.469 uscita sullo stop spostato: a zero (meno di 0,05R) e' "pareggio", sopra zero "stop in profitto" (come gli avvisi)
  function esitoT(x,EN){if(x.esito=="obiettivo")return EN?"target":"obiettivo";if(x.esito=="chiusa")return EN?"closed":"chiusa";
   if(Math.abs(x.R)<0.05)return EN?"break-even":"pareggio";return x.R>0?(EN?"stop in profit":"stop in profitto"):"stop";}
  // riepilogo delle operazioni: numeri, curva in R, tabella, CSV per Excel
  function rpRiepilogo(){const EN=EB_LANG=="en",CAPR=+OPZR().cap||10000,L=rpDiario().map(x=>Object.assign({},x,{eur:Math.round((x.eur||0)*CAPR/(x.cap||10000)*100)/100}));   /* v9.797 una regola sola con il pannello Conto: gli euro di ogni operazione sono riportati al capitale attuale (anche in tabella, CSV e PDF). Il diario salvato non cambia */
   let m=document.querySelector(".vfc-gal.vfc-sim");if(m)m.remove();
   m=document.createElement("div");m.className="vfc-gal vfc-sim";m.setAttribute("role","dialog");m.setAttribute("aria-label",EN?"My trades":"Le mie operazioni");
   const n=L.length,v=L.filter(x=>x.esito=="obiettivo").length,Rt=L.reduce((a,x)=>a+x.R,0),Et=L.reduce((a,x)=>a+(x.eur||0),0);
   let cum=0,pk=0,dd=0;const pts=[0];for(const x of L){cum+=x.R;pts.push(cum);pk=Math.max(pk,cum);dd=Math.max(dd,pk-cum);}
   // v9.599 (libro "20 Most Common Trading Mistakes") COSTO DEGLI ERRORI: ogni operazione nasce "nel piano"; un tocco sulla
   //   pillola la segna "fuori piano" (campo fp:1 nel diario "ebSim"). La riga sotto i numeri dice quanto sono costate, in R,
   //   e quale sarebbe il totale senza. DEBUG: nella console "[EdgeValor] simulatore: operazione fuori piano".
   const FP=L.filter(x=>x.fp),Rf=FP.reduce((a,x)=>a+x.R,0);
   const MM=rpMetriche(),rrT=MM.rr==null?"–":"1 : "+fx(MM.rr,2);   /* v9.460 stesse misure del pannello Conto */
   const W=600,H=120,lo=Math.min(0,...pts),hi=Math.max(0,...pts),sy=y=>hi>lo?H-6-(y-lo)/(hi-lo)*(H-12):H/2,sx=i=>pts.length>1?i/(pts.length-1)*W:0;
   const curva=n?`<svg class="vfc-simc" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><line x1="0" x2="${W}" y1="${sy(0).toFixed(1)}" y2="${sy(0).toFixed(1)}" class="z"/><polyline points="${pts.map((y,i)=>sx(i).toFixed(1)+","+sy(y).toFixed(1)).join(" ")}" class="${cum>=0?"su":"giu"}"/></svg>`:"";
   const r2=x=>(x>=0?"+":"−")+fx(Math.abs(x),2)+"R",TF={h:"1h","4h":"4h",d:"D",w:EN?"W":"S",m:"M"};
   const dt=t=>{const x=new Date(t),p=k=>String(k).padStart(2,"0");return p(x.getDate())+"/"+p(x.getMonth()+1)+"/"+String(x.getFullYear()).slice(2);};
   m.innerHTML=`<div class="vfc-galb"><div class="vfc-galh"><b>${EN?"My trades":"Le mie operazioni"}</b><button type="button" class="vfc-galx" aria-label="${EN?"Close":"Chiudi"}">${ico("x")}</button></div>
    ${n?`<div class="vfc-sims"><div><small>${EN?"Trades":"Operazioni"}</small><b>${n}</b></div><div><small>${EN?"Target hit":"A obiettivo"}</small><b>${v} ${EN?"of":"su"} ${n}</b></div>
     <div><small>${EN?"Total":"Totale"}</small><b class="${Rt>=0?"su":"giu"}">${r2(Rt)}</b></div><div><small>${EN?"Average":"Media"}</small><b class="${Rt>=0?"su":"giu"}">${r2(Rt/n)}</b></div>
     <div><small>${EN?"Result":"Risultato"}</small><b class="${Et>=0?"su":"giu"}">${Et>=0?"+":"−"}${eur(Math.abs(Et))}</b><em title="${EN?"All amounts in euro are restated on the current capital, as in the Account panel":"Tutti gli importi in euro sono riportati al capitale attuale, come nel pannello Conto"}">${EN?"on":"su"} ${eur(CAPR)}</em></div><div><small>${EN?"Max drawdown":"Drawdown massimo"}</small><b class="${dd?"giu":""}">${dd?"−"+fx(dd,2)+"R":"0R"}</b>${MM.ddp>=.05&&MM.ddp<100?`<em title="${EN?"Gain needed to get back to the previous peak":"Guadagno necessario per tornare al massimo di prima"}">${EN?"recovery":"recupero"} +${fx(MM.ddp/(100-MM.ddp)*100,1)}%</em>`:""}</div>
     <div><small>${EN?"Risk/reward":"Rischio/<wbr>rendimento"}</small><b class="${MM.rr==null?"":MM.rr>=1?"su":"giu"}">${rrT}</b></div><div><small>${EN?"Winning streak":"Guadagni consecutivi"}</small><b class="${MM.vmax?"su":""}">${MM.vmax}</b></div><div><small>${EN?"Losing streak":"Perdite consecutive"}</small><b class="${MM.smax?"giu":""}">${MM.smax}</b></div></div>
     <div class="vfc-err${FP.length?" on":""}"><span><b>${EN?"Cost of mistakes":"Costo degli errori"}</b><small>${FP.length?(EN?`${FP.length} of ${n} trades off plan. Without them: `:`${FP.length} su ${n} fuori piano. Senza: `)+`<i class="${Rt-Rf>=0?"su":"giu"}">${r2(Rt-Rf)}</i>`:(EN?"Tap the trades you made off plan":"Tocca le operazioni fatte fuori piano")}</small></span><strong class="${Rf>0?"su":Rf<0?"giu":""}">${FP.length?r2(Rf):"–"}</strong></div>${curva}
     <div class="vfc-simt"><table><thead><tr><th>${EN?"Entry":"Ingresso"}</th><th>${EN?"Market":"Mercato"}</th><th></th><th>${EN?"Price":"Prezzo"}</th><th>${EN?"Exit":"Uscita"}</th><th>R</th><th>€</th><th>${EN?"Plan":"Piano"}</th></tr></thead><tbody>
     ${L.map((x,i)=>[x,i]).reverse().map(([x,i])=>`<tr><td>${dt(x.te)}</td><td>${esc(x.nome)}<small> · ${TF[x.tf]||esc(x.tf)}</small></td><td class="${x.dir=="long"?"su":"giu"}">${x.dir=="long"?"Long":"Short"}</td><td>${fx(x.E,x.E>=100?2:x.E>=1?4:5)}</td><td><small>${dt(x.tu)} · </small>${esitoT(x,EN)}</td><td class="${x.R>0?"su":x.R<0?"giu":""}">${r2(x.R)}</td><td class="${x.eur>0?"su":x.eur<0?"giu":""}">${x.eur>=0?"+":"−"}${eur(Math.abs(x.eur||0))}</td><td><button type="button" class="vfc-fp${x.fp?" on":""}" data-fp="${i}" aria-pressed="${!!x.fp}">${x.fp?(EN?"Off":"Fuori"):(EN?"In":"Dentro")}</button></td></tr>`).join("")}</tbody></table></div>
     <div class="vfc-simb"><button type="button" data-csv>${EN?"Download for Excel (CSV)":"Scarica per Excel (CSV)"}</button><button type="button" data-pdf>${EN?"Save as PDF":"Salva in PDF"}</button><button type="button" data-svuota>${EN?"Clear":"Svuota"}</button></div>`
    :`<p class="vfc-galv">${EN?"No trades yet: start the replay, draw a long or short position and move forward. Every stop or target lands here.":"Ancora nessuna operazione: avvia il replay, disegna una posizione long o short e vai avanti. Ogni stop o obiettivo arriva qui."}</p>`}${SIMT()?`<div class="vfc-sess" data-sess></div>`:""}</div>`;
   (document.fullscreenElement||document.webkitFullscreenElement||document.body).appendChild(m);   /* v9.456 sopra lo schermo intero */
   // v9.488 diario dei backtest: le sessioni passate sotto le operazioni (prima dal browser, poi unite all'account)
   const sb=m.querySelector("[data-sess]"),sDis=L2=>{if(!sb)return;if(!L2.length){sb.innerHTML=`<div class="vfc-sessh">${EN?"Past backtests":"Backtest passati"}</div><p class="vfc-galv">${EN?"When you close a replay with trades, its summary stays here.":"Quando chiudi un replay con operazioni, qui resta il suo riepilogo."}</p>`;return;}
     const sg=v=>v>0?"su":v<0?"giu":"";
     sb.innerHTML=`<div class="vfc-sessh">${EN?"Past backtests":"Backtest passati"} <small>${L2.length}</small></div><div class="vfc-simt"><table><thead><tr><th>${EN?"Date":"Data"}</th><th>${EN?"Market":"Mercato"}</th><th>${EN?"Period":"Periodo"}</th><th>${EN?"Won":"Vinte"}</th><th>R</th><th>€</th><th>DD</th></tr></thead><tbody>
      ${L2.slice().reverse().map(x=>`<tr><td>${dt(x.t)}</td><td>${esc(x.nome)} · ${TF[x.tf]||esc(x.tf)}</td><td>${dt(x.dal)} – ${dt(x.al)}</td><td>${x.v} ${EN?"of":"su"} ${x.n}</td><td class="${sg(x.R)}">${r2(x.R)}</td><td class="${sg(x.eur)}">${x.eur>=0?"+":"−"}${eur(Math.abs(x.eur))}</td><td class="${x.dd?"giu":""}">${x.dd?"−"+fx(x.dd,1)+"%":"0%"}</td></tr>`).join("")}</tbody></table></div>`;};
   if(sb){sDis(rpSess());rpSessLeggi().then(L2=>{if(sb.isConnected)sDis(L2);});}
   const chiudi=()=>{m.remove();removeEventListener("keydown",e1,true);},e1=e=>{if(e.key=="Escape"){e.stopImmediatePropagation();chiudi();}};
   addEventListener("keydown",e1,true);
   m.addEventListener("click",e=>{if(e.target==m||e.target.closest(".vfc-galx")){chiudi();return;}
    const fp=e.target.closest("[data-fp]");if(fp){const L2=rpDiario(),x=L2[+fp.dataset.fp];if(x){if(x.fp)delete x.fp;else x.fp=1;rpSalva(L2);console.log("[EdgeValor] simulatore: operazione",x.fp?"fuori piano":"nel piano",x.sym,x.R+"R");
      const y=m.querySelector(".vfc-galb").scrollTop,yt=m.querySelector(".vfc-simt").scrollTop;chiudi();rpRiepilogo();const M2=document.querySelector(".vfc-gal.vfc-sim");M2.querySelector(".vfc-galb").scrollTop=y;M2.querySelector(".vfc-simt").scrollTop=yt;}return;}
    /* v9.797 CSV nella lingua della pagina: intestazioni, esiti, decimali e separatore; gli orari sono quelli dello schermo (ora locale), con il fuso scritto nell'intestazione */
    if(e.target.closest("[data-csv]")){const nn=v=>{const a=Math.abs(+v),d=a>=1000?2:a>=10?3:a>=1?5:6,t=(+v).toFixed(d).replace(/0+$/,"").replace(/\.$/,"");return EN?t:t.replace(".",",");},p2=k=>String(k).padStart(2,"0"),loc=t=>{const x=new Date(t);return x.getFullYear()+"-"+p2(x.getMonth()+1)+"-"+p2(x.getDate())+" "+p2(x.getHours())+":"+p2(x.getMinutes());},fz=(()=>{try{return Intl.DateTimeFormat().resolvedOptions().timeZone||"";}catch(_){return "";}})(),sep=EN?",":";",cella=c=>{const t=String(c??"");return EN?(/[",\n]/.test(t)?'"'+t.replace(/"/g,'""')+'"':t):t.replace(/;/g,",");};
     const ora=EN?` (local time${fz?", "+fz:""})`:` (ora locale${fz?", "+fz:""})`,righe=[(EN?["entry"+ora,"market","symbol","timeframe","side","entry price","stop","target","exit"+ora,"exit price","outcome","R","euro","plan"]:["ingresso"+ora,"mercato","simbolo","timeframe","verso","prezzo ingresso","stop","obiettivo","uscita"+ora,"prezzo uscita","esito","R","euro","piano"]).map(cella).join(sep)]
      .concat(L.map(x=>[loc(x.te),x.nome,x.sym,x.tf,x.dir,nn(x.E),nn(x.Sp),nn(x.Tg),loc(x.tu),nn(x.U),esitoT(x,EN),nn(x.R),nn(x.eur),x.fp?(EN?"off":"fuori"):(EN?"in":"dentro")].map(cella).join(sep)));
     const a=document.createElement("a");a.href=URL.createObjectURL(new Blob(["\ufeff"+righe.join("\r\n")],{type:"text/csv;charset=utf-8"}));a.download=EN?"edgevalor_trades.csv":"edgevalor_operazioni.csv";
     document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1000);return;}
    if(e.target.closest("[data-pdf]")){rpPdf(L,{n,v,Rt,Et,dd,pts,rr:rrT,vmax:MM.vmax,smax:MM.smax});return;}
    const sv=e.target.closest("[data-svuota]");if(sv){if(!sv.dataset.ok){sv.dataset.ok="1";sv.textContent=EN?"Tap again to clear":"Tocca di nuovo per svuotare";return;}
     rpSalva([]);RP.fatti={};chiudi();rpEtichetta();toast(EN?"Trades cleared":"Diario svuotato");}});}
  // v9.454 (Ya, 18/12/2026: "scaricare su Excel o PDF il proprio andamento") RIEPILOGO IN PDF: pagina chiara A4 con numeri,
  //   curva in R e tabella, aperta in una finestra nuova che chiama la stampa (Salva come PDF). Nessuna libreria.
  //   Finestra bloccata dal browser -> si stampa da un riquadro nascosto nella pagina.
  function rpPdf(L,K){const EN=EB_LANG=="en",r2=x=>(x>=0?"+":"\u2212")+fx(Math.abs(x),2)+"R",TF={h:"1h","4h":"4h",d:"D",w:EN?"W":"S",m:"M"};
   const dt=t=>{const x=new Date(t),p=k=>String(k).padStart(2,"0");return p(x.getDate())+"/"+p(x.getMonth()+1)+"/"+x.getFullYear();};
   const W=700,H=150,lo=Math.min(0,...K.pts),hi=Math.max(0,...K.pts),sy=y=>hi>lo?H-8-(y-lo)/(hi-lo)*(H-16):H/2,sx=i=>K.pts.length>1?i/(K.pts.length-1)*W:0;
   const col=x=>x>0?"#0a8f63":x<0?"#d93a3a":"#333",oggi=dt(Date.now());
   const html=`<!doctype html><html><head><meta charset="utf-8"><title>EdgeValor - ${EN?"Simulated trades":"Operazioni simulate"} ${oggi}</title><style>
    *{box-sizing:border-box}body{font-family:Inter,Arial,sans-serif;color:#111;margin:28px}h1{font-size:20px;margin:0 0 4px}p.s{color:#555;margin:0 0 18px;font-size:12px}
    .k{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:14px}.k div{border:1px solid #ddd;border-radius:8px;padding:8px 10px}.k small{display:block;color:#666;font-size:11px}.k b{font-size:16px}
    svg{width:100%;height:150px;border:1px solid #eee;border-radius:8px;margin-bottom:14px}table{width:100%;border-collapse:collapse;font-size:11px}th,td{text-align:left;padding:5px 6px;border-bottom:1px solid #e5e5e5}th{color:#555}
    @page{size:A4;margin:14mm}</style></head><body><h1>EdgeValor &middot; ${EN?"Simulated trades":"Operazioni simulate"}</h1>
    <p class="s">${EN?"Replay on the EdgeValor chart":"Replay sul grafico EdgeValor"} &middot; ${oggi} &middot; ${K.n} ${EN?"trades":"operazioni"}</p>
    <div class="k"><div><small>${EN?"Trades":"Operazioni"}</small><b>${K.n}</b></div><div><small>${EN?"Target hit":"A obiettivo"}</small><b>${K.v} ${EN?"of":"su"} ${K.n}</b></div>
     <div><small>${EN?"Total":"Totale"}</small><b style="color:${col(K.Rt)}">${r2(K.Rt)}</b></div><div><small>${EN?"Average":"Media"}</small><b style="color:${col(K.Rt)}">${r2(K.n?K.Rt/K.n:0)}</b></div>
     <div><small>${EN?"Result":"Risultato"}</small><b style="color:${col(K.Et)}">${K.Et>=0?"+":"\u2212"}${eur(Math.abs(K.Et))}</b></div><div><small>${EN?"Max drawdown":"Drawdown massimo"}</small><b style="color:${K.dd?"#d93a3a":"inherit"}">${K.dd?"\u2212"+fx(K.dd,2)+"R":"0R"}</b></div>
     <div><small>${EN?"Risk/reward":"Rischio/rendimento"}</small><b>${K.rr||"–"}</b></div><div><small>${EN?"Winning streak":"Guadagni consecutivi"}</small><b style="color:${K.vmax?"#0a8f63":"inherit"}">${K.vmax||0}</b></div><div><small>${EN?"Losing streak":"Perdite consecutive"}</small><b style="color:${K.smax?"#d93a3a":"inherit"}">${K.smax||0}</b></div></div>
    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><line x1="0" x2="${W}" y1="${sy(0).toFixed(1)}" y2="${sy(0).toFixed(1)}" stroke="#bbb" stroke-dasharray="4 4"/><polyline fill="none" stroke="${col(K.pts[K.pts.length-1])}" stroke-width="2.5" points="${K.pts.map((y,i)=>sx(i).toFixed(1)+","+sy(y).toFixed(1)).join(" ")}"/></svg>
    <table><thead><tr><th>${EN?"Entry":"Ingresso"}</th><th>${EN?"Market":"Mercato"}</th><th>${EN?"Side":"Verso"}</th><th>${EN?"Price":"Prezzo"}</th><th>Stop</th><th>${EN?"Target":"Obiettivo"}</th><th>${EN?"Exit":"Uscita"}</th><th>${EN?"Outcome":"Esito"}</th><th>R</th><th>&euro;</th></tr></thead><tbody>
    ${L.map(x=>`<tr><td>${dt(x.te)}</td><td>${esc(x.nome)} &middot; ${TF[x.tf]||esc(x.tf)}</td><td>${x.dir=="long"?"Long":"Short"}</td><td>${fmt(x.E)}</td><td>${fmt(x.Sp)}</td><td>${fmt(x.Tg)}</td><td>${dt(x.tu)}</td><td>${esitoT(x,EN)}</td><td style="color:${col(x.R)}">${r2(x.R)}</td><td style="color:${col(x.eur||0)}">${(x.eur||0)>=0?"+":"\u2212"}${eur(Math.abs(x.eur||0))}</td></tr>`).join("")}
    </tbody></table><script>window.onload=function(){setTimeout(function(){window.print();},300);};<\/script></body></html>`;
   let w=null;try{w=window.open("","_blank");}catch(_){}
   if(w&&w.document){w.document.open();w.document.write(html);w.document.close();console.log("[EdgeValor] simulatore: PDF aperto in una finestra");return;}
   const f=document.createElement("iframe");f.style.cssText="position:fixed;width:0;height:0;border:0;right:0;bottom:0";document.body.appendChild(f);
   f.contentDocument.open();f.contentDocument.write(html.replace("<script>window.onload","<script>window.onloadX"));f.contentDocument.close();
   setTimeout(()=>{try{f.contentWindow.focus();f.contentWindow.print();}catch(er){console.warn("[EdgeValor] simulatore: PDF non riuscito",er);}setTimeout(()=>f.remove(),60000);},500);}
  // v9.456 DOPPIO CLIC SUL GRAFICO = nasconde / rimostra i riquadri sotto (come TradingView). Non scatta sul doppio clic di
  //   un indicatore (apre le impostazioni), su un disegno, sui pulsanti o con uno strumento di disegno attivo.
  // v9.480 (Ya, 19/12/2026: "al doppio clic sulla linea orizzontale deve uscire il prezzo da scrivere, come su TradingView;
  //   stessa cosa per la verticale con il giorno") DOPPIO CLIC SU UNA LINEA: orizzontale -> casella col prezzo (o il valore,
  //   se la linea e' nel riquadro di un indicatore); verticale -> casella con la data (data e ora sotto il giornaliero).
  //   Invio o OK sposta la linea, Esc o un clic fuori chiude. La data cerca la candela di quel giorno (o la prima dopo).
  //   DEBUG: nella console compare "[EdgeValor] disegni: linea spostata".
  let DVAL=null;
  function chiudiDVal(){if(DVAL){removeEventListener("keydown",DVAL._tasti,true);DVAL.remove();DVAL=null;}}
  function apriDVal(i,p){chiudiDVal();const D=DIS[i];if(!D)return;const or=D.k=="oriz",gior=GIOR(S.tf),p2=n=>String(n).padStart(2,"0");
   const loc=t=>{const x=new Date(t);return x.getFullYear()+"-"+p2(x.getMonth()+1)+"-"+p2(x.getDate())+"T"+p2(x.getHours())+":"+p2(x.getMinutes());};
   const B=S.B[S.tf]||[],bar=B.find(b=>b.t==D.p[0].t),val=or?String(+(+D.p[0].y).toPrecision(7)).replace(".",typeof EB_LANG!="undefined"&&EB_LANG=="en"?".":","):gior?(bar&&bar.g)||new Date(D.p[0].t).toISOString().slice(0,10):loc(D.p[0].t);
   const d=document.createElement("div");d.className="vfc-dpop vfc-dval";d.setAttribute("role","dialog");d.setAttribute("aria-label",or?"Prezzo della linea":"Data della linea");
   const tP=D.txp||"sopra",bP=(k,t)=>`<button type="button" data-txp="${k}"${tP==k?' class="on"':""}>${t}</button>`;
   d.innerHTML=`<label><span>${or?((D.pane||D.pid)?TT("Valore","Value"):TT("Prezzo","Price")):gior?TT("Data","Date"):TT("Data e ora","Date and time")}</span><input class="dv-v" ${or?'type="text" inputmode="decimal"':gior?'type="date"':'type="datetime-local"'} value="${esc(val)}"></label><button type="button" class="ok">OK</button>`+
    (or?`<label class="dv-tl"><span>${TT("Testo","Text")}</span><input class="dv-t" type="text" maxlength="60" placeholder="${TT("es. Chiusura FVG","e.g. FVG close")}" value="${esc(D.tx||"")}"></label><div class="dv-p" role="group" aria-label="${TT("Posizione del testo","Text position")}">${bP("sopra",TT("Sopra","Above"))+bP("mezzo",TT("In mezzo","Middle"))+bP("sotto",TT("Sotto","Below"))}</div>`:"")+`<p class="err" hidden></p>`;
   W0.appendChild(d);const w0=W0.getBoundingClientRect(),g0=g.getBoundingClientRect();
   d.style.left=Math.round(Math.max(4,Math.min(g0.left-w0.left+p.x-d.offsetWidth/2,w0.width-d.offsetWidth-4)))+"px";
   d.style.top=Math.round(Math.max(4,Math.min(g0.top-w0.top+p.y+14,w0.height-d.offsetHeight-4)))+"px";DVAL=d;
   const inp=d.querySelector(".dv-v"),itx=d.querySelector(".dv-t"),er=d.querySelector(".err"),ko=t=>{er.textContent=t;er.hidden=false;};
   d.querySelectorAll("[data-txp]").forEach(b=>b.onclick=()=>{d.querySelectorAll("[data-txp]").forEach(x=>x.classList.toggle("on",x==b));});
   const applica=()=>{const D2=DIS[i];if(!D2){chiudiDVal();return;}
    if(or){const v=parseFloat(String(inp.value).replace(/\s/g,"").replace(",","."));if(!isFinite(v)||(!(D2.pane||D2.pid)&&v<=0)){ko(TT("Scrivi un numero valido.","Enter a valid number."));return;}D2.p[0].y=v;
     const tx=itx?itx.value.trim().slice(0,60):"",pb=d.querySelector("[data-txp].on");if(tx){D2.tx=tx;D2.txp=pb?pb.dataset.txp:"sopra";}else{delete D2.tx;delete D2.txp;}}
    else{const Bb=S.B[S.tf]||[];if(!inp.value||!Bb.length){ko(TT("Scegli una data.","Choose a date."));return;}let b=null;
     if(gior){const k=inp.value;if(S.tf=="d")b=Bb.find(x=>x.g>=k);else{for(const x of Bb){if(x.g<=k)b=x;else break;}}}
     else{const t=new Date(inp.value).getTime();for(const x of Bb){if(x.t<=t)b=x;else break;}}
     if(!b||(gior&&S.tf=="d"&&inp.value<Bb[0].g)){ko(TT("Data fuori dal grafico: va dal ","Date outside the chart: it runs from ")+ddata(Bb[0].t)+TT(" al "," to ")+ddata(Bb[Bb.length-1].t)+".");return;}
     D2.p[0].t=b.t;}
    DS.sel=i;salvaD();chiudiDVal();ridisegna();console.log("[EdgeValor] disegni: linea spostata",D2.k,or?D2.p[0].y:new Date(D2.p[0].t).toISOString(),D2.tx?"testo: "+D2.tx+" ("+D2.txp+")":"");};
   d.querySelector(".ok").onclick=applica;
   // i tasti si ascoltano sulla finestra in cattura (come i menu del grafico): Invio applica, Esc chiude, gli altri
   //   tasti scritti nella casella non arrivano alle scorciatoie del grafico
   d._tasti=e=>{if(e.key=="Escape"){e.preventDefault();e.stopImmediatePropagation();chiudiDVal();}
    else if(d.contains(e.target)){e.stopImmediatePropagation();if(e.key=="Enter"){e.preventDefault();applica();}}};
   addEventListener("keydown",d._tasti,true);
   inp.addEventListener("input",()=>{er.hidden=true;});
   ["pointerdown","mousedown","touchstart","wheel","dblclick","click","contextmenu"].forEach(n=>d.addEventListener(n,e=>e.stopPropagation()));
   setTimeout(()=>{try{inp.focus();if(or)inp.select();}catch(_){}} ,30);}
  if(SK){g.addEventListener("dblclick",e=>{if(IDEA||DS.tool!="cur"||!S.v[S.tf]||G.W==null||(e.target.closest&&e.target.closest("button,input,.vfc-rp,.vfc-rpsel,.vfc-dval")))return;
    const p=pos(e),h=colpito(p.x,p.y,8),D=h&&DIS[h.i];if(!D||(D.k!="oriz"&&D.k!="vert")||D.sim)return;
    e.preventDefault();e.stopImmediatePropagation();const r=g.getBoundingClientRect();apriDVal(h.i,{x:e.clientX-r.left,y:e.clientY-r.top});},true);
   addEventListener("pointerdown",e=>{if(DVAL&&!DVAL.contains(e.target))chiudiDVal();},true);
   // v9.489 DOPPIO TOCCO sul telefono: due tocchi entro 350 ms nello stesso punto (24 px) su una linea = stessa casella
   let tap0=null;g.addEventListener("pointerup",e=>{if(e.pointerType!="touch"||DS.tool!="cur"||!S.v[S.tf]||G.W==null)return;const now=Date.now(),q=pos(e);
    if(tap0&&now-tap0.t<350&&Math.hypot(q.x-tap0.x,q.y-tap0.y)<24){tap0=null;const h=colpito(q.x,q.y,14),D=h&&DIS[h.i];
     if(D&&(D.k=="oriz"||D.k=="vert")&&!D.sim){const r=g.getBoundingClientRect();setTimeout(()=>apriDVal(h.i,{x:e.clientX-r.left,y:e.clientY-r.top}),0);}return;}
    tap0={t:now,x:q.x,y:q.y};},true);}
  if(SK)g.addEventListener("dblclick",e=>{if(e.defaultPrevented||DS.tool!="cur"||(e.target.closest&&e.target.closest("button,input,.vfc-dg,.vfc-rp,.vfc-rpsel")))return;
   const np=+W0.dataset.np||0;if(!np&&!S.paneNasc)return;S.paneNasc=!S.paneNasc;ridisegna();
   console.log("[EdgeValor] grafico: riquadri sotto",S.paneNasc?"nascosti":"visibili");
   toast(S.paneNasc?(EB_LANG=="en"?"Lower panes hidden: double click to show them":"Riquadri sotto nascosti: doppio clic per rimostrarli"):(EB_LANG=="en"?"Lower panes shown":"Riquadri sotto di nuovo visibili"));});
  if(SK){const bt=W0.querySelector("[data-rp]");if(bt)bt.onclick=e=>{e.stopPropagation();if(RP.on)rpChiediEsci();else if(RP.sel)rpEsci();else{bt.classList.add("on");rpScegli();}};}   /* la barra compare dopo la scelta: sul telefono non copre la candela da cliccare */
  window.ebCandele.sessioni=()=>rpSess();   // v9.488 diario dei backtest
  // v9.488 PAPER TRADING DAL VIVO (Ya, 19/12/2026, OK): fuori dal replay, Compra / Vendi aprono una posizione simulata al
  //   prezzo di adesso, con stop e obiettivo come "Long da qui" (poi trascinabili). La posizione e' un disegno del grafico
  //   (segno "carta"), quindi resta nell'account e si ritrova su PC e telefono. Ogni 5 secondi (e all'apertura del
  //   grafico) si guarda se le candele dall'ingresso hanno toccato prima lo stop o l'obiettivo: anche se il grafico era
  //   chiuso, all'apertura l'esito si legge dalle candele arrivate nel frattempo. A esito: riga nel diario "dal vivo"
  //   (browser "ebCarta" + account, riga "~carta-diario", unite per chiave) e la posizione sparisce.
  //   Prima solo per il fondatore. DEBUG: ebCandele.carta() -> {aperte, diario}.
  const CK="ebCarta",CA="~carta-diario",CT={bar:null};
  const caDiario=()=>{try{const v=JSON.parse(localStorage.getItem(CK)||"[]");return Array.isArray(v)?v:[];}catch(_){return [];}};
  function caSalva(L,invia){L=L.slice(-500);try{localStorage.setItem(CK,JSON.stringify(L));}catch(_){}
   if(invia&&window.ebAccount&&ebAccount.db)ebAccount.db("grafici_disegni?on_conflict=utente,simbolo",{method:"POST",h:{Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({simbolo:CA,dati:L,aggiornato:new Date().toISOString()})})
    .then(()=>console.log("[EdgeValor] paper trading: diario nell'account,",L.length,"operazioni")).catch(e=>console.warn("[EdgeValor] paper trading: diario per ora solo nel browser",e));}
  function caLeggi(){if(!(window.ebAccount&&ebAccount.db))return Promise.resolve(caDiario());
   return ebAccount.db("grafici_disegni?select=dati&simbolo=eq."+encodeURIComponent(CA)).then(r=>{const srv=Array.isArray(r)&&r[0]&&Array.isArray(r[0].dati)?r[0].dati:[];
    const m={};for(const x of srv.concat(caDiario()))if(x&&x.key)m[x.key]=x;const U=Object.values(m).sort((a,b)=>a.tu-b.tu).slice(-500);
    caSalva(U,U.length!=srv.length);return U;}).catch(()=>caDiario());}
  const caAperte=()=>DIS.filter(D=>D.carta&&POS.has(D.k)&&D.p&&D.p.length==3);
  const caNome=()=>s[1]||String(s[0]).replace(/\.(FOREX|CC|US|INDX|COMM|CBOE)$/,"");
  // il bordo destro delle posizioni aperte resta 5 candele oltre l'ultima: l'esito si cerca su tutte le candele arrivate
  function caEstendi(){const B=S.B[S.tf];if(!B||!B.length)return;const tE=B[B.length-1].t+5*passoT();
   for(const D of caAperte())if(D.p[1].t<tE){D.p[1].t=tE;D.p[2].t=tE;}}
  function caApri(k){const B=S.B[S.tf];if(RP.on||!B||!B.length)return;const pz=prezzoOra()||B[B.length-1].c,n0=DIS.length;posQui(k,pz);
   const D=DIS[DIS.length-1];if(DIS.length>n0&&D&&POS.has(D.k)){D.carta=1;caEstendi();salvaD();ridisegna();
    console.log("[EdgeValor] paper trading:",k=="lungo"?"compra":"vendi","a",pz);toast((k=="lungo"?(EB_LANG=="en"?"Paper buy at ":"Compra (simulata) a "):(EB_LANG=="en"?"Paper sell at ":"Vendi (simulata) a "))+fmt(pz));}
   caEtichetta();}
  function caRiga(D,c,esito,iu,U,R){return {key:s[0]+"|"+D.k+"|"+D.p[0].t+"|"+D.p[0].y,sym:s[0],nome:caNome(),tf:S.tf,dir:c.dir>0?"long":"short",te:D.p[0].t,E:c.E,Sp:c.Sp,Tg:c.Tg,
   tu:iu,U,esito,R:+R.toFixed(2),eur:Math.round(c.eDi(R)),cap:+OPZR().cap||10000,reg:Date.now()};}
  function caControlla(){if(RP.on||!SIMT())return;const B=S.B[S.tf];if(!B||!B.length||!caAperte().length)return;caEstendi();let L=null;
   for(const D of caAperte()){const c=contiPos(D);if(!c.esito||c.U==null)continue;L=L||caDiario();D.via=1;
    const R=c.Rx!=null?c.Rx:c.esito=="obiettivo"?c.rr:-1,x=caRiga(D,c,c.esito,B[c.iu].t,c.U,R);if(!L.some(y=>y.key==x.key))L.push(x);
    console.log("[EdgeValor] paper trading:",c.esito,"a",c.U,R.toFixed(2)+"R");
    toast((c.esito=="obiettivo"?(EB_LANG=="en"?"Paper target hit: ":"Obiettivo raggiunto (simulato): "):(EB_LANG=="en"?"Paper stop hit: ":"Stop toccato (simulato): "))+(R>=0?"+":"−")+fx(Math.abs(R),2)+"R");}
   if(L){DIS=DIS.filter(D=>!D.via);DS.sel=null;salvaD();caSalva(L,true);ridisegna();}else{salvaD();}caEtichetta();}
  // chiusura a mano dell'ultima posizione aperta, al prezzo di adesso
  function caChiudi(){const A=caAperte(),B=S.B[S.tf];if(!A.length||!B||!B.length)return;const D=A[A.length-1],c=contiPos(D);if(c.R==null)return;
   const L=caDiario(),x=caRiga(D,c,"chiusa",B[B.length-1].t,c.ora,c.R);if(!L.some(y=>y.key==x.key))L.push(x);
   DIS=DIS.filter(y=>y!==D);DS.sel=null;salvaD();caSalva(L,true);ridisegna();caEtichetta();
   console.log("[EdgeValor] paper trading: chiusa a mano a",c.ora,c.R.toFixed(2)+"R");toast((EB_LANG=="en"?"Paper trade closed: ":"Chiusa (simulata): ")+(c.R>=0?"+":"−")+fx(Math.abs(c.R),2)+"R");}
  function caEtichetta(){const e=CT.bar&&CT.bar.querySelector("[data-cad] em");const n=caAperte().length;if(e)e.textContent=n?n+(EB_LANG=="en"?" open":n==1?" aperta":" aperte"):"";}
  function caBarra(){const bt=W0.querySelector("[data-carta]");if(CT.bar){CT.bar.remove();CT.bar=null;if(bt)bt.classList.remove("on");return;}
   if(RP.on){toast(EB_LANG=="en"?"Close the replay first":"Chiudi prima il replay");return;}
   const EN=EB_LANG=="en",b=document.createElement("div");b.className="vfc-rp vfc-ca";b.setAttribute("role","toolbar");b.setAttribute("aria-label",EN?"Live paper trading":"Paper trading dal vivo");
   b.innerHTML=`<span class="vfc-cat">${EN?"Live":"Dal vivo"}</span><button type="button" data-cab class="vfc-rpbuy">${EN?"Buy":"Compra"}</button><button type="button" data-cas class="vfc-rpsell">${EN?"Sell":"Vendi"}</button>`+
    `<button type="button" data-cac title="${EN?"Close the last position at the current price":"Chiudi l'ultima posizione al prezzo di adesso"}">${EN?"Close":"Chiudi"}</button>`+
    `<button type="button" data-cad title="${EN?"My live trades":"Le mie operazioni dal vivo"}" aria-label="${EN?"My live trades":"Le mie operazioni dal vivo"}">${icx("diario")}<em></em></button>`+
    `<button type="button" data-cax title="${EN?"Hide the bar":"Nascondi la barra"}" aria-label="${EN?"Hide the bar":"Nascondi la barra"}">${icx("x")}</button>`;
   b.addEventListener("click",e=>{const x=e.target.closest("button");if(!x)return;e.stopPropagation();
    if(x.matches("[data-cab]"))caApri("lungo");else if(x.matches("[data-cas]"))caApri("corto");else if(x.matches("[data-cac]"))caChiudi();
    else if(x.matches("[data-cad]"))caRiepilogo();else if(x.matches("[data-cax]"))caBarra();});
   W0.appendChild(b);CT.bar=b;   /* come la barra del replay: in .vfc-w, il cambio di timeframe non la cancella */if(bt)bt.classList.add("on");caEtichetta();console.log("[EdgeValor] paper trading: barra aperta");}
  function caRiepilogo(){const EN=EB_LANG=="en";let m=document.querySelector(".vfc-gal.vfc-sim");if(m)m.remove();
   m=document.createElement("div");m.className="vfc-gal vfc-sim";m.setAttribute("role","dialog");m.setAttribute("aria-label",EN?"My live trades":"Le mie operazioni dal vivo");
   const r2=x=>(x>=0?"+":"−")+fx(Math.abs(x),2)+"R",TF={h:"1h","4h":"4h",d:"D",w:EN?"W":"S",m:"M"},sg=v=>v>0?"su":v<0?"giu":"";
   const dt=t=>{const x=new Date(t),p=k=>String(k).padStart(2,"0");return p(x.getDate())+"/"+p(x.getMonth()+1)+"/"+String(x.getFullYear()).slice(2)+" "+p(x.getHours())+":"+p(x.getMinutes());};
   const dis=L9=>{const CAPR=+OPZR().cap||10000,L=L9.map(x=>Object.assign({},x,{eur:Math.round((x.eur||0)*CAPR/(x.cap||10000)*100)/100})),n=L.length,v=L.filter(x=>x.R>0).length,Rt=L.reduce((a,x)=>a+x.R,0),Et=L.reduce((a,x)=>a+(x.eur||0),0);
    return `<div class="vfc-galb"><div class="vfc-galh"><b>${EN?"My live trades":"Le mie operazioni dal vivo"}</b><button type="button" class="vfc-galx" aria-label="${EN?"Close":"Chiudi"}">${ico("x")}</button></div>
     ${n?`<div class="vfc-sims"><div><small>${EN?"Trades":"Operazioni"}</small><b>${n}</b></div><div><small>${EN?"Won":"Vinte"}</small><b>${v} ${EN?"of":"su"} ${n}</b></div><div><small>${EN?"Total":"Totale"}</small><b class="${sg(Rt)}">${r2(Rt)}</b></div>
      <div><small>${EN?"Result":"Risultato"}</small><b class="${sg(Et)}">${Et>=0?"+":"−"}${eur(Math.abs(Et))}</b></div><div><small>${EN?"Open now":"Aperte ora"}</small><b>${caAperte().length}</b></div><div><small>${EN?"Average":"Media"}</small><b class="${sg(Rt)}">${r2(Rt/n)}</b></div></div>
      <div class="vfc-simt"><table><thead><tr><th>${EN?"Entry":"Ingresso"}</th><th>${EN?"Market":"Mercato"}</th><th></th><th>${EN?"Exit":"Uscita"}</th><th>R</th><th>€</th></tr></thead><tbody>
      ${L.slice().reverse().map(x=>`<tr><td>${dt(x.te)}</td><td>${esc(x.nome)} · ${TF[x.tf]||esc(x.tf)}</td><td class="${x.dir=="long"?"su":"giu"}">${x.dir=="long"?"Long":"Short"}</td><td>${dt(x.tu)} · ${esitoT(x,EN)}</td><td class="${sg(x.R)}">${r2(x.R)}</td><td class="${sg(x.eur)}">${x.eur>=0?"+":"−"}${eur(Math.abs(x.eur||0))}</td></tr>`).join("")}</tbody></table></div>`
     :`<p class="vfc-galv">${EN?"No live trades yet: press Buy or Sell on the live chart. Every stop, target or manual close lands here.":"Ancora nessuna operazione dal vivo: premi Compra o Vendi sul grafico. Ogni stop, obiettivo o chiusura a mano arriva qui."}</p>`}</div>`;};
   m.innerHTML=dis(caDiario());(document.fullscreenElement||document.webkitFullscreenElement||document.body).appendChild(m);
   caLeggi().then(L=>{if(m.isConnected)m.innerHTML=dis(L);});
   const chiudi=()=>{m.remove();removeEventListener("keydown",e1,true);},e1=e=>{if(e.key=="Escape"){e.stopImmediatePropagation();chiudi();}};
   addEventListener("keydown",e1,true);m.addEventListener("click",e=>{if(e.target==m||e.target.closest(".vfc-galx"))chiudi();});}
  if(SK&&SIMT()){const bt=W0.querySelector("[data-carta]");if(bt)bt.onclick=e=>{e.stopPropagation();caBarra();};
   setTimeout(caControlla,1500);const caGiro=setInterval(()=>{if(!W0.isConnected){clearInterval(caGiro);return;}caControlla();},5000);}
  window.ebCandele.carta=()=>({aperte:caAperte().length,diario:caDiario()});
  window.ebCandele.replay=()=>({attivo:RP.on,istante:RP.T?new Date(RP.T).toISOString():null,tf:S.tf,candele:(S.B[S.tf]||[]).length,piene:Object.fromEntries(Object.keys(RP.full).map(k=>[k,RP.full[k].length])),diario:rpDiario().length,vista:S.v[S.tf]?{i0:S.v[S.tf].i0,i1:S.v[S.tf].i1}:null,conto:RP.on?rpMetriche():null});   // DEBUG
  // DEBUG v9.462: posizioni del simulatore aperte e spostamento dello stop come col trascinamento (prove)
  window.ebCandele.simPos=()=>DIS.filter(D=>D.sim&&POS.has(D.k)).map(D=>{const c=contiPos(D);return {E:c.E,Sp:c.Sp,Sp0:c.Sp0,Tg:c.Tg,R:c.R,esito:c.esito,storia:D.hs,t0:D.p[0].t,g:geoPos(D)};});
  window.ebCandele.simStop=y=>{const D=DIS.slice().reverse().find(D=>D.sim&&POS.has(D.k));if(!D)return false;D.p[1].y=y;salvaD();ridisegna();rpConto();return true;};
  window.ebCandele.tempoReale=()=>({attivo:!!(RT.ws&&RT.ws.readyState==1),fermo:RT.stop,simbolo:s[0]});   // DEBUG
  const zoom=(f,px)=>{const v=S.v[S.tf];if(!v||G.cw==null)return;if(S.ys)S.ys.anima=true;const a=v.i0+((px??G.pl+G.PW/2)-G.pl)/G.PW*(v.i1-v.i0);v.i0=a-(a-v.i0)*f;v.i1=a+(v.i1-a)*f;ridisegna();};
  const P=new Map();let gesto=null;
  try{const h=+localStorage.getItem("ebPanH");if(h>0)S.phU=h;}catch(_){}
  // v9.422 riga tra le candele e i riquadri degli indicatori (10 px sotto le candele): si trascina per cambiare l'altezza
  const inRiga=p=>G.panes&&G.panes.length&&p.x<G.W-G.pr&&p.y>=G.pt+G.PH-3&&p.y<=G.pt+G.PH+13;
  // col dito la pagina scorrerebbe in verticale (touch-action pan-y) e annullerebbe il trascinamento: sulla riga no
  g.addEventListener("touchstart",e=>{if(e.touches.length==1&&G.W!=null&&inRiga(pos(e.touches[0])))e.preventDefault();},{passive:false});
  const pos=e=>{const r=g.getBoundingClientRect();return {x:(e.clientX-r.left)*G.W/r.width,y:(e.clientY-r.top)*G.H/r.height};};
  // ---------- v9.116 DISEGNI (come TradingView): linee, fasce, rettangoli, Fibonacci e misura
  //   Ogni punto si salva come (istante, prezzo), non in pixel: con zoom, spostamento e cambio Giornaliero/Orario il
  //   disegno resta sulla candela e sul prezzo giusti. Si salvano in questo browser per strumento (localStorage
  //   "ebDis:<simbolo>") e, dalla v9.229, nell'account (grafici_disegni, vedi sotto). Telefono: la barra compare solo a schermo intero (CSS), i disegni si vedono sempre.
  //   Uso: scegli lo strumento, tocca il grafico (1 punto per le linee, 2 punti per le altre: tocca e trascina, oppure
  //   tocca due volte); dopo il disegno si torna al cursore. Col cursore: tocca un disegno per sceglierlo, trascina i
  //   pallini o il disegno per spostarlo, Canc / cestino per cancellarlo. Magnete acceso: i punti si agganciano a
  //   apertura, massimo, minimo o chiusura della candela piu' vicina (entro 14 px).
  //   DEBUG: F12 -> Console -> localStorage.getItem("ebDis:<simbolo>")
  const DKEY="ebDis:"+s[0],FIB=[0,.236,.382,.5,.618,.786,1];
  // palette di TradingView: blu, rosso, verde, giallo, viola, arancio, azzurro, bianco
  const COLD=["#2962ff","#f23645","#089981","#ffb300","#9c27b0","#ff6d00","#00bcd4","#d1d4dc"];
  const CHIARI=["#ffb300","#00bcd4","#d1d4dc"];                 // su questi colori il testo delle etichette e' scuro
  let DIS=[];try{const v=JSON.parse(localStorage.getItem(DKEY)||"[]");if(Array.isArray(v))DIS=v.filter(x=>x&&x.k&&Array.isArray(x.p));}catch(_){}
  const DS={tool:"cur",magn:true,nasc:false,sel:null,bozza:null,drag:null,cest:0};
  try{const v=JSON.parse(localStorage.getItem("ebDisOpz")||"null");if(v){DS.magn=v.magn!==false;DS.nasc=!!v.nasc;}}catch(_){}
  // v9.229 DISEGNI NELL'ACCOUNT (Ya, 05/12/2026: "i disegni salvati sull'account, per utente"): oltre che nel browser, i
  //   disegni di ogni strumento si salvano nella tabella grafici_disegni (una riga per strumento, solo l'utente la vede)
  //   e si ritrovano su telefono e PC. Vince la versione piu' recente: "ebDisT:<simbolo>" = ora dell'ultima modifica in
  //   questo browser, "ebDisP:<simbolo>" = modifica non ancora arrivata al server (si rimanda alla prossima occasione).
  //   Invio 1,2 secondi dopo l'ultima modifica (e subito se la pagina si nasconde). Senza accesso: solo nel browser.
  //   DEBUG: F12 -> Console -> ebCandele.disegniAccount()
  const DTK="ebDisT:"+s[0],DPK="ebDisP:"+s[0];
  const ls=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v);}catch(_){}return null;};
  const dDb=(p,o)=>!IDEA&&window.ebAccount&&ebAccount.db?ebAccount.db(p,o):Promise.reject(new Error(IDEA?"vista dell'idea":"senza account"));
  const DSY={inviato:JSON.stringify(DIS),tm:0,stato:"locale"};
  function dInvia(subito){clearTimeout(DSY.tm);if(IDEA||ls(DPK)!=="1")return;
   const via=()=>{const corpo=JSON.stringify(DIS);if(corpo.length>190000){DSY.stato="troppi disegni per l'account";return;}
    const t=new Date(+ls(DTK)||Date.now()).toISOString();DSY.stato="invio";
    dDb("grafici_disegni?on_conflict=utente,simbolo",{method:"POST",h:{Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({simbolo:s[0],dati:DIS,aggiornato:t})})
     .then(()=>{DSY.inviato=corpo;if(JSON.stringify(DIS)===corpo)ls(DPK,null);DSY.stato="nell'account";})
     .catch(e=>{DSY.stato="in attesa ("+String(e&&e.message||e).slice(0,40)+")";});};
   if(subito)via();else DSY.tm=setTimeout(via,1200);}
  // all'apertura: si confronta con l'account (se nel browser c'e' una modifica non inviata, si manda quella)
  function dLeggi(){if(IDEA)return;if(ls(DPK)==="1"){dInvia(true);return;}
   dDb("grafici_disegni?select=dati,aggiornato&simbolo=eq."+encodeURIComponent(s[0])).then(r=>{const x=Array.isArray(r)&&r[0];
    if(!x){if(DIS.length){ls(DPK,"1");dInvia(true);}else DSY.stato="nell'account";return;}
    const tS=Date.parse(x.aggiornato)||0,tL=+ls(DTK)||0;
    if(ls(DPK)==="1"||tL>tS){ls(DPK,"1");dInvia(true);return;}
    const nuovi=Array.isArray(x.dati)?x.dati.filter(d=>d&&d.k&&Array.isArray(d.p)):[];
    if(JSON.stringify(nuovi)!==JSON.stringify(DIS)){DIS=nuovi;DS.sel=null;ls(DKEY,JSON.stringify(DIS));ls(DTK,String(tS));
     DSY.inviato=JSON.stringify(DIS);if(typeof aggiornaDT=="function")aggiornaDT();ridisegna();}
    DSY.stato="nell'account";}).catch(()=>{DSY.stato="solo nel browser";});}
  const salvaD=()=>{try{localStorage.setItem(DKEY,JSON.stringify(DIS));localStorage.setItem("ebDisOpz",JSON.stringify({magn:DS.magn,nasc:DS.nasc}));}catch(_){}
   if(JSON.stringify(DIS)!==DSY.inviato){ls(DTK,String(Date.now()));ls(DPK,"1");dInvia(false);pfAuto();}};
  if(SK){setTimeout(dLeggi,400);
   const dNasc=()=>{if(!W0.isConnected){document.removeEventListener("visibilitychange",dNasc);return;}if(document.hidden){dInvia(true);pfAuto(true);}else dLeggi();};
   document.addEventListener("visibilitychange",dNasc);
   // chiusura della pagina (computer spento, scheda chiusa): ultimo invio; ogni minuto si riprova cio' che non e' partito
   const dChiudi=()=>{if(!W0.isConnected){removeEventListener("pagehide",dChiudi);return;}dInvia(true);pfAuto(true);};addEventListener("pagehide",dChiudi);
   const dGiro=setInterval(()=>{if(!W0.isConnected){clearInterval(dGiro);return;}if(ls(DPK)==="1")dInvia(true);pfAuto(true);},60000);}
  // v9.444 DEBUG: disegni dei riquadri sotto, riquadro di appartenenza e se ora si vede
  window.ebCandele.disegniRiquadri=()=>{const r=DIS.filter(D=>D.pane).map(D=>({k:D.k,pane:D.pane,pid:D.pid||null,visibile:!!paneDi(D),p:D.p}));console.log("[disegni riquadri]",r.length,r);return r;};
  window.ebCandele.disegniAccount=()=>({simbolo:s[0],disegni:DIS.length,stato:DSY.stato,daInviare:ls(DPK)==="1"});
  const NPUNTI=Object.fromEntries(DTOOL.map(x=>[x[0],x[2]]));
  // istante <-> posizione (indice di candela con decimali); oltre l'ultima candela si prosegue col passo medio recente
  const passoT=()=>{const B=S.B[S.tf],N=B.length;return N>1?(B[N-1].t-B[Math.max(0,N-21)].t)/Math.min(20,N-1):(S.tf=="d"?864e5:DUR());};
  const i2t=i=>{const B=S.B[S.tf],N=B.length;if(i<=0)return B[0].t+i*passoT();if(i>=N-1)return B[N-1].t+(i-(N-1))*passoT();
   const k=Math.floor(i);return B[k].t+(i-k)*(B[k+1].t-B[k].t);};
  const t2i=t=>{const B=S.B[S.tf],N=B.length;if(t<=B[0].t)return (t-B[0].t)/passoT();if(t>=B[N-1].t)return N-1+(t-B[N-1].t)/passoT();
   let a=0,b=N-1;while(b-a>1){const c=(a+b)>>1;B[c].t<=t?a=c:b=c;}return a+(t-B[a].t)/Math.max(1,B[b].t-B[a].t);};
  const px2i=px=>S.v[S.tf].i0+(px-G.pl)/G.cw-.5,py2p=py=>G.hi-(py-G.pt)/G.PH*(G.hi-G.lo);
  const p2y=p=>G.pt+(G.hi-p)/(G.hi-G.lo)*G.PH,t2x=t=>G.pl+(t2i(t)-S.v[S.tf].i0+.5)*G.cw;
  // v9.444 DISEGNI SUI RIQUADRI SOTTO IL GRAFICO (Ya, 17/12/2026: "una linea di divergenza sull'RSI deve restare anche se
  //   muovo il grafico, come TradingView"). Un disegno fatto in un riquadro porta D.pane = chiave del riquadro ("t:<id
  //   indicatore>", "cotx", "coti", ...) e D.pid = tipo di indicatore (es. "rsi"); i suoi punti sono (istante, VALORE
  //   dell'indicatore), non pixel: con zoom, spostamento e cambio di timeframe resta sulla candela e sul valore giusti.
  //   Il disegno vive con la scala del riquadro: conPane() presta per un attimo al disegno l'area e la scala del riquadro
  //   (G.pt, G.PH, G.hi, G.lo), cosi' tutte le funzioni dei disegni (p2y, py2p, etichette, presa col mouse) valgono uguali.
  //   Se il riquadro e' chiuso il disegno resta salvato ma non si vede; riaprendo un indicatore dello stesso tipo ricompare.
  //   Nei riquadri: linee orizzontali, verticali, di tendenza, fasce e rettangoli; magnete spento (non ci sono candele).
  //   DEBUG: F12 -> ebCandele.disegniRiquadri()
  const DPANE=new Set(["oriz","vert","trend","zona","rett","cerchio"]);   /* v9.458 anche il cerchio */
  function paneDi(D){const L=G.panes||[];if(!D||!D.pane)return null;let P=L.find(q=>q.k==D.pane&&q.Y);
   if(!P&&D.pid)P=L.find(q=>q.tid==D.pid&&q.Y);return P||null;}
  function paneA(py){return (G.panes||[]).find(q=>q.Y&&py>=q.y0&&py<=q.y0+q.h)||null;}
  function conPane(P,fn){if(!P)return fn();const y0=P.Y(0),y1=P.Y(1),k=y1-y0;if(!k||!isFinite(k))return null;
   const sv={pt:G.pt,PH:G.PH,hi:G.hi,lo:G.lo,_pane:G._pane};G.pt=P.y0;G.PH=P.h;G.hi=(P.y0-y0)/k;G.lo=(P.y0+P.h-y0)/k;G._pane=P.k;
   try{return fn();}finally{Object.assign(G,sv);}}
  const conD=(D,fn)=>D&&D.pane?(paneDi(D)?conPane(paneDi(D),fn):null):fn();
  const fmD=v=>G._pane?fx(v,Math.abs(v)>=1000?0:2):fmt(v);   // valori dell'indicatore: 2 decimali (non i decimali del prezzo)
  // punto del grafico sotto il dito/mouse: x sul centro della candela, prezzo agganciato (magnete) se vicino
  function punto(px,py){const B=S.B[S.tf],N=B.length;let i=Math.round(px2i(px)),p=py2p(py);
   if(DS.magn&&!G._pane&&i>=0&&i<N){const x=B[i];let m=null,dm=14;for(const q of [x.o,x.h,x.l,x.c]){const dd=Math.abs(p2y(q)-py);if(dd<dm){dm=dd;m=q;}}if(m!=null)p=m;}
   return {t:i2t(i),y:p};}
  const ddata=t=>GIOR(S.tf)?DATA.format(t):ORA.format(t);
  const pcD=(a,b)=>{const v=(b/a-1)*100;return (v>0?"+":"")+fx(v,2)+"%";};
  // ---------- v9.165 POSIZIONE LONG / SHORT (Ya, 02/12/2026: "il calcolatore in long e in short, comodo e visibile sul
  //   grafico come su TradingView; deve calcolare in tempo reale, in base al mercato in diretta"). Prende il posto del
  //   riquadro "Rischio a leva". Un tocco sul grafico mette la posizione: ingresso = prezzo toccato (magnete), stop a
  //   1,5 volte il movimento di un giorno normale (ATR 14 giornaliero), obiettivo a 2 volte il rischio, larga 20 candele.
  //   Punti: p[0] = ingresso (istante d'inizio), p[1] = stop, p[2] = obiettivo (istante di fine). Maniglie: ingresso,
  //   stop, obiettivo (solo in verticale) e bordo destro (solo in orizzontale); trascinando la zona si sposta tutto.
  //   CALCOLO (stesso del vecchio riquadro): rischio in euro = capitale x rischio %; controvalore = rischio in euro /
  //   distanza dello stop in %; leva = controvalore / capitale. Il risultato "Ora" usa il prezzo in diretta (WebSocket)
  //   o quello dell'ultimo giro. Capitale e rischio % restano in questo browser ("ebRischio", stessi del riquadro).
  const OPZR=()=>{try{return Object.assign({cap:10000,pct:1},JSON.parse(localStorage.getItem("ebRischio")||"{}"));}catch(_){return {cap:10000,pct:1};}};
  const salvaR=o=>{try{localStorage.setItem("ebRischio",JSON.stringify(o));}catch(_){}};
  const eur=v=>v==null||!isFinite(v)?"–":Math.round(v).toLocaleString(EB_LOC,{useGrouping:"always"})+" €";   // 1.287 € (in italiano 4 cifre non avrebbero il punto)
  const pcP=(a,b)=>{const v=(b/a-1)*100;return (v>0?"+":v<0?"−":"")+fx(Math.abs(v),2)+"%";};
  // ATR 14 giornaliero in % dell'ultima chiusura (dalle candele giornaliere, se ci sono)
  function atrG(n){n=n||14;const T=S.Bt&&S.Bt.d,B=T?T.B:S.B.d;if(!B||B.length<n+2)return null;let a=null;
   for(let i=1;i<B.length;i++){const x=B[i],pc=B[i-1].c,tr=Math.max(x.h-x.l,Math.abs(x.h-pc),Math.abs(x.l-pc));a=a==null?tr:i<=n?(a*(i-1)+tr)/i:(a*(n-1)+tr)/n;}
   const c=B[B.length-1].c;return c>0?a/c:null;}
  function nuovaPos(k,q){const dir=k=="lungo"?1:-1,a=atrG(),dist=a?q.y*a*1.5:(G.hi-G.lo)*.08,t1=i2t(t2i(q.t)+(G.W<600?12:20));
   return {k,p:[{t:q.t,y:q.y},{t:t1,y:q.y-dir*dist},{t:t1,y:q.y+dir*2*dist}]};}
  // geometria in pixel (larghezza minima 90 px: con lo zoom indietro la posizione resta leggibile)
  function geoPos(D){const x0=t2x(D.p[0].t);return {x0,x1:Math.max(x0+90,t2x(D.p[1].t)),yE:p2y(D.p[0].y),yS:p2y(D.p[1].y),yT:p2y(D.p[2].y)};}
  // prezzo di adesso: in diretta (WebSocket) / ultimo giro (fondatore), altrimenti l'ultima chiusura
  function prezzoOra(){const B=S.B[S.tf];if(!B||!B.length)return null;const U=B[B.length-1];
   return S.vivo&&S.vivo.t*1000>=U.t-864e5?S.vivo.p:U.c;}
  // conti della posizione: rischio, obiettivo, controvalore, leva, risultato di adesso, esito sulle candele
  // v9.462 (Ya, 18/12/2026: "quando la metto a pari... ritorna senza chiudersi") POSIZIONI DEL SIMULATORE (Compra/Vendi):
  //   - il rischio (R, euro, lotti) resta quello dello stop INIZIALE: a pareggio o in profitto non si azzera;
  //   - uno stop o un obiettivo spostato vale solo dalle candele DOPO lo spostamento (D.hs / D.ht = storia {t,y}),
  //     quindi le candele gia' passate non chiudono la posizione;
  //   - uscita al prezzo vero: se la candela apre oltre lo stop (o l'obiettivo) si esce all'apertura, come un ordine reale.
  //   Le posizioni disegnate a mano restano come prima.
  function rpStoria(D,B){const tN=B[B.length-1].t;if(!D.hs)D.hs=[{t:D.p[0].t,y:D.p[1].y}];if(!D.ht)D.ht=[{t:D.p[0].t,y:D.p[2].y}];
   for(const [h,y] of [[D.hs,D.p[1].y],[D.ht,D.p[2].y]]){const l=h[h.length-1];if(l.y!==y){if(l.t>=tN)l.y=y;else{h.push({t:tN,y});console.log("[EdgeValor] simulatore:",h===D.hs?"stop":"obiettivo","spostato a",y);}}}}
  const valeA=(h,t,y)=>{if(!h||!h.length)return y;let v=h[0].y;for(const e of h){if(e.t<t)v=e.y;else break;}return v;};
  function contiPos(D){const dir=D.k=="lungo"?1:-1,E=D.p[0].y,Sp=D.p[1].y,Tg=D.p[2].y,o=OPZR(),B=S.B[S.tf],sim=!!D.sim;
   if(sim&&RP.on&&B&&B.length)rpStoria(D,B);
   const S0=sim&&D.hs&&D.hs.length?D.hs[0].y:Sp,dS=Math.abs(E-S0);   /* distanza dello stop iniziale = 1R */
   const rp=dS/E,rr=dS?Math.abs(Tg-E)/dS:0,ora=prezzoOra();let rischio=o.cap*o.pct/100*(D.mult>1?D.mult:1),lim=null;
   // v9.536 TRE LIMITI (Tom Basso, "The All-Weather Trader"; Ya, 20/12/2026): con l'interruttore "3 limiti" acceso la
   //   posizione e' la PIU' PICCOLA tra: 1) rischio = rischio % del capitale / distanza dello stop; 2) volatilita' = meta'
   //   del rischio % / movimento di un giorno normale (ATR 21 giornaliero); 3) peso = al massimo il 10% del capitale, solo
   //   per azioni ed ETF (su cambi e CFD si lavora a margine: il peso non si applica). lim = {r,v,p: controvalore
   //   permesso da ogni limite, chi: quello che decide}. Spento = calcolo di prima (solo rischio).
   if(o.lim&&rp>0){const a21=atrG(21),sp0=specStr(),r0=rischio/rp,v0=a21?o.cap*o.pct/200*(D.mult>1?D.mult:1)/a21:null,p0=sp0&&sp0.t=="az"?o.cap*.1:null;
    lim={r:r0,v:v0,p:p0,a21,chi:"r"};let m=r0;if(v0!=null&&v0<m){m=v0;lim.chi="v";}if(p0!=null&&p0<m){m=p0;lim.chi="p";}rischio=m*rp;}
   const ctrv=rp>0?rischio/rp:null;
   const R=ora!=null&&dS?dir*(ora-E)/dS:null;
   // esito sulle candele dopo quella d'ingresso, fino al bordo destro: tocca prima lo stop o l'obiettivo?
   // v9.470 (Ya, 18/12/2026: "il prezzo ha toccato lo stop ma lo ha letto solo quando ho allargato il risk reward") nel
   //   replay l'esito si cerca fino all'ultima candela uscita, qualunque sia la larghezza del disegno; fuori dal replay resta il bordo destro
   let esito="",iu=null,U=null;if(B){const i0=Math.floor(t2i(D.p[0].t))+1,i1=RP.on?B.length-1:Math.min(B.length-1,Math.floor(t2i(D.p[1].t)));
    for(let i=Math.max(0,i0);i<=i1;i++){const x=B[i],sp=sim?valeA(D.hs,x.t,Sp):Sp,tg=sim?valeA(D.ht,x.t,Tg):Tg,st=dir>0?x.l<=sp:x.h>=sp,ob=dir>0?x.h>=tg:x.l<=tg;
     if(st){esito="stop";iu=i;U=sim&&x.o!=null?(dir>0?Math.min(sp,x.o):Math.max(sp,x.o)):sp;break;}
     if(ob){esito="obiettivo";iu=i;U=sim&&x.o!=null?(dir>0?Math.max(tg,x.o):Math.min(tg,x.o)):tg;break;}}}
   const c={dir,E,Sp,Sp0:S0,Tg,dS,rp,rr,rischio,ctrv,lim,leva:ctrv/o.cap,ora,R,eR:R!=null?R*rischio:null,esito,iu,U,Rx:U!=null&&dS?dir*(U-E)/dS:null};
   // v9.407 lotti: con la quantita' arrotondata il rischio, il risultato e il valore diventano quelli VERI (spread compreso)
   const q=lotti(c);c.q=q;
   // v9.538 il limite vince sulla carta ma, arrotondata, la quantita' e' la stessa del solo rischio: niente etichetta
   if(lim&&lim.chi!="r"&&q&&q.stato=="ok"){const qR=lotti(Object.assign({},c,{rischio:lim.r*rp}));lim.uguale=!!(qR&&qR.stato=="ok"&&qR.n==q.n);}
   if(q&&q.stato=="ok"){const u=q.n*q.lot*q.k;c.rischio=q.rr;c.ctrv=q.ctrv;c.leva=q.ctrv/o.cap;c.utile=u*Math.max(0,Math.abs(Tg-E)-q.spP);
    c.eR=R!=null?u*(R*dS-q.spP):null;}
   // v9.462 risultato in euro di un R qualsiasi (uscita a stop spostato, pareggio, obiettivo): stessa regola del risultato di adesso
   c.eDi=r=>q&&q.stato=="ok"?q.n*q.lot*q.k*(r*dS-q.spP):r*c.rischio;
   return c;}
  // v9.407 CALCOLATORE DEI LOTTI (Ya, 15/12/2026: "se metto la percentuale... mi mostra i lottaggi da usare", "precisione
  //   sul prezzo, bid ask, volumi minimi"; "il Forex rientra nel CFD").
  //   Quantita' = rischio in euro / perdita in euro di 1 lotto allo stop, arrotondata PER DIFETTO al passo (mai piu' rischio
  //   di quello scelto). Perdita di 1 lotto = (distanza ingresso-stop + spread) x unita' del lotto x cambio in euro.
  //   Spread: il prezzo del grafico e' l'ultimo scambio, non denaro/lettera. Long entra alla lettera ed esce sullo stop al
  //   denaro (short il contrario): si paga uno spread intero. Lo scrive l'utente (salvato per strumento, "ebLotti"); di base
  //   1 pip sui cambi, 0,30 oro, 0,03 argento, 0,5-10 punti sugli indici, 0,05% del prezzo su azioni e cripto.
  //   Strumenti: azioni ed ETF = azioni intere (minimo 1). CFD: cambi 1 lotto = 100.000 unita' della prima valuta, minimo
  //   0,01, pip 0,0001 (0,01 con lo yen); oro e platino/palladio 100 once, argento 5.000; indici 1 x punto, minimo 0,1;
  //   cripto 1 moneta, minimo 0,01. Il lotto dei CFD (non dei cambi) si cambia per strumento: dipende dal broker.
  //   Conto in euro: cambio EUR/valuta di quotazione dal prezzo in diretta, altrimenti dall'ultima chiusura giornaliera.
  //   -> {stato:"ok"|"piccolo"|"attesa"|"cambio", sp, lot, spP, n, rr, ctrv, pip1, k, minR} | null (tassi, VIX, DXY)
  const OPZL=()=>{try{return JSON.parse(localStorage.getItem("ebLotti")||"{}")||{};}catch(_){return {};}};
  const salvaL=o=>{try{localStorage.setItem("ebLotti",JSON.stringify(o));}catch(_){}};
  function specStr(){const k=String(s[0]||""),i=k.lastIndexOf("."),u=i>0?k.slice(i+1).toUpperCase():"",b=(i>0?k.slice(0,i):k).toUpperCase();
   if(u=="FRED"||b=="VIX"||b=="DXY")return null;
   if(u=="FOREX"){const m=b.slice(0,3),q=b.slice(3,6);
    if(/^X(AU|AG|PT|PD)$/.test(m))return {t:"cfd",q,lot:m=="XAG"?5000:100,min:.01,st:.01,sp:m=="XAG"?.03:m=="XAU"?.3:2,u:"once"};
    return {t:"fx",q,lot:1e5,min:.01,st:.01,pip:q=="JPY"?.01:1e-4,sp:1};}
   if(u=="CC")return {t:"cfd",q:"USD",lot:1,min:.01,st:.01,spr:.0005,u:b.split("-")[0]};
   if(u=="INDX")return {t:"cfd",q:b=="N225"?"JPY":"USD",lot:1,min:.1,st:.1,sp:{GSPC:.5,NDX:1.5,DJI:2.5,N225:10}[b]||1,u:(b=="N225"?"¥":"$")+" per punto"};
   const VS={US:"USD",L:"GBP",T:"JPY",TO:"CAD",AX:"AUD",HK:"HKD",SS:"CNY",NS:"INR",SW:"CHF"};
   return {t:"az",q:O.val||VS[u]||(u.length==2?"EUR":"USD"),lot:1,min:1,st:1,spr:.0005};}
  // euro per 1 unita' della valuta di quotazione: null = in arrivo, 0 = non disponibile
  const CAMBI={};
  function eurPer(q){if(!q||q=="EUR")return 1;
   const L=(window.ebLive&&ebLive.graf)||{},vv=k=>{const x=L[k+".FOREX"];return x&&x.p>0?x.p:null;};
   const a=vv("EUR"+q);if(a)return 1/a;const b=vv("USD"+q),e=vv("EURUSD");if(b&&e)return 1/(e*b);if(q=="USD"&&e)return 1/e;
   if(CAMBI[q]!==undefined)return CAMBI[q];CAMBI[q]=null;
   const fin=r=>r&&r.d&&r.d.length?+r.d[r.d.length-1][4]:null;
   const P=["USD","GBP","JPY","CAD","CHF","AUD","NZD"].includes(q)?leggi(BASE_D+"EUR"+q+".FOREX.json").then(r=>{const c=fin(r);return c>0?1/c:0;})
    :["HKD","MXN","BRL","ZAR"].includes(q)?Promise.all([leggi(BASE_D+"EURUSD.FOREX.json"),q=="HKD"?null:leggi(BASE_D+"USD"+q+".FOREX.json")])
      .then(([x,y])=>{const u=fin(x),w=q=="HKD"?7.8:fin(y);return u>0&&w>0?1/(u*w):0;})   // dollaro di Hong Kong: cambio fisso col dollaro (7,75-7,85)
    :Promise.resolve(0);
   P.catch(()=>0).then(v=>{CAMBI[q]=v||0;console.log("[EdgeValor] lotti: cambio EUR/"+q,v?(1/v).toFixed(4):"non disponibile");if(DS&&DIS.some(D=>POS.has(D.k)))ridisegna();});
   return null;}
  function lotti(c){const sp=specStr();if(!sp||!(c.E>0))return null;const cfg=OPZL()[s[0]]||{};
   const lot=sp.t=="cfd"&&cfg.lot>0?cfg.lot:sp.lot,spU=cfg.sp!=null&&cfg.sp>=0?+cfg.sp:sp.spr?null:sp.sp;   // spU: come lo scrive l'utente (pip sui cambi)
   const spP=spU==null?c.E*sp.spr:sp.t=="fx"?spU*sp.pip:spU,k=eurPer(sp.q),dU=Math.abs(c.E-(c.Sp0!=null?c.Sp0:c.Sp))+spP;
   const r={sp,lot,spP,spU:spU==null?+(c.E*sp.spr).toPrecision(2):spU,pips:sp.pip?Math.abs(c.E-(c.Sp0!=null?c.Sp0:c.Sp))/sp.pip:null};
   if(!k)return Object.assign(r,{stato:k===0?"cambio":"attesa"});
   const perLot=dU*lot*k,n=+(Math.floor(c.rischio/perLot/sp.st+1e-9)*sp.st).toFixed(2);
   if(n<sp.min-1e-9)return Object.assign(r,{stato:"piccolo",k,minR:sp.min*perLot});
   return Object.assign(r,{stato:"ok",k,n,rr:n*perLot,ctrv:n*lot*c.E*k,pip1:sp.pip?n*lot*sp.pip*k:null});}
  // quantita' scritta: "4 azioni", "0,23 lotti", "1 lotto"
  const qtaT=q=>q.sp.t=="az"?(q.n==1?"1 azione":fx(q.n,0)+" azioni"):q.n==1?"1 lotto":fx(q.n,q.sp.st<.1?2:1)+" lotti";
  // v9.396 PROFILO DEI VOLUMI su un tratto di candele [i0,i1]: righe di prezzo tra minimo e massimo del tratto, volume di
  //   ogni candela distribuito sul suo range (senza volume pesa il tempo, come TradingView). Volume in salita (chiusura >=
  //   apertura) e in discesa separati; POC = riga con piu' volume; area di valore = righe piu' piene fino a va% del totale.
  function profiloVol(B,i0,i1,righe,va){i0=Math.max(0,i0);i1=Math.min(B.length-1,i1);if(i1<i0)return null;let lo=Infinity,hi=-Infinity,cV=false;
   for(let i=i0;i<=i1;i++){const x=B[i];if(x.l<lo)lo=x.l;if(x.h>hi)hi=x.h;if(x.v>0)cV=true;}
   if(!(hi>lo))return null;const n=Math.max(6,Math.min(100,Math.round(righe)||24)),bh=(hi-lo)/n,su=new Array(n).fill(0),gi=new Array(n).fill(0);
   for(let i=i0;i<=i1;i++){const x=B[i],pe=cV?(x.v||0):1,r=Math.max(x.h-x.l,bh*.01),A=x.c>=x.o?su:gi;
    for(let b=Math.max(0,Math.floor((x.l-lo)/bh));b<=Math.min(n-1,Math.floor((x.h-lo)/bh));b++){const da=lo+b*bh;A[b]+=pe*Math.max(x.h==x.l?1:0,Math.min(da+bh,x.h)-Math.max(da,x.l))/r;}}
   const w=su.map((v,b)=>v+gi[b]),tot=w.reduce((p,q)=>p+q,0);if(!(tot>0))return null;
   const ord=w.map((v,b)=>[v,b]).sort((p,q)=>q[0]-p[0]),inVA=new Set();let acc=0;for(const [v,b] of ord){if(acc>=tot*(va||70)/100)break;inVA.add(b);acc+=v;}
   const poc=ord[0][1],vb=[...inVA];return {lo,hi,bh,n,su,gi,w,mx:ord[0][0],inVA,poc,vah:lo+(Math.max(...vb)+1)*bh,val:lo+Math.min(...vb)*bh,cV};}
  // barre del profilo: partono da x0 e crescono verso destra fino a larg px; POC e bordi dell'area di valore fino a xF
  function profiloSVG(pv,x0,larg,xF,Yf){let o="";for(let b=0;b<pv.n;b++){if(!pv.w[b])continue;const y1=Yf(pv.lo+(b+1)*pv.bh),y2=Yf(pv.lo+b*pv.bh),hh=Math.max(1,y2-y1-1).toFixed(1),yy=(y1+.5).toFixed(1),va=pv.inVA.has(b)?" va":"";
    const ws=pv.su[b]/pv.mx*larg,wg=pv.gi[b]/pv.mx*larg;
    if(ws>.2)o+=`<rect class="vfc-vp su${va}" x="${x0.toFixed(1)}" y="${yy}" width="${ws.toFixed(1)}" height="${hh}"/>`;
    if(wg>.2)o+=`<rect class="vfc-vp giu${va}" x="${(x0+ws).toFixed(1)}" y="${yy}" width="${wg.toFixed(1)}" height="${hh}"/>`;}
   const yp=Yf(pv.lo+(pv.poc+.5)*pv.bh);o+=`<line class="vfc-vpoc" x1="${x0.toFixed(1)}" x2="${xF.toFixed(1)}" y1="${yp.toFixed(1)}" y2="${yp.toFixed(1)}"/>`;
   for(const v of [pv.vah,pv.val]){const y=Yf(v);o+=`<line class="vfc-vva" x1="${x0.toFixed(1)}" x2="${xF.toFixed(1)}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}"/>`;}
   return o;}
  // v9.396 VWAP ANCORATO (disegno): dalla candela del punto in poi; bande = +/- k deviazioni pesate per il volume
  function avwapSerie(D){const B=S.B[S.tf];if(!B||!B.length||!D.p[0])return null;const ia=Math.max(0,Math.min(B.length-1,Math.round(t2i(D.p[0].t))));
   const m=D.o&&D.o.bande!=null?+D.o.bande:1,cV=B.some(x=>x.v>0),v=[],al=[],ba=[];let a=0,b=0,q=0;
   for(let i=ia;i<B.length;i++){const x=B[i],tp=(x.h+x.l+x.c)/3,pe=cV?(x.v||0):1;a+=tp*pe;b+=pe;q+=tp*tp*pe;const m0=b?a/b:null;v[i]=m0;
    if(b&&m>0){const sd=Math.sqrt(Math.max(0,q/b-m0*m0));al[i]=m0+m*sd;ba[i]=m0-m*sd;}}
   return {ia,v,al,ba,m};}
  // un disegno in SVG; sel = scelto (pallini per trascinare). Linee orizzontali e verticali su mezzo pixel: nitide
  function unDisegno(D,sel,bozza){const {pl,pr,pt,PH,W}=G,R=W-pr,k=D.k,P=D.p.map(q=>({x:t2x(q.t),y:p2y(q.y),p:q}));
   const cl=`vfc-d${sel?" sel":""}${bozza?" boz":""}`,h=v=>Math.round(v)+.5;let o="",lab="";
   // v9.116 colore, spessore e tratteggio scelti dall'utente (palette di TradingView); stile in linea = vince sul CSS
   const col=COLD.includes(D.c)?D.c:COLD[0],wd=(D.w||2)+(sel?.5:0),ds=D.s?";stroke-dasharray:6 4":bozza?";stroke-dasharray:4 3":"";
   const SA=` style="stroke:${col};stroke-width:${wd}${ds}"`,SAF=` style="stroke:${col};stroke-width:${wd}${ds};fill:${col};fill-opacity:.12"`,SF=` style="fill:${col}"`,ST=` style="fill:${CHIARI.includes(col)?"#131722":"#fff"}"`;
   const tagP=(y,txt,c)=>y<pt||y>pt+PH?"":(DY.push(y),`<rect class="vfc-dtag ${c||""}"${SF} x="${R+1}" y="${y-9}" width="${pr-2}" height="18" rx="3"/><text class="vfc-dtt"${ST} x="${R+6}" y="${y+4}">${txt}</text>`);
   const tagT=(x,txt)=>{if(x<pl||x>R||G._pane)return "";   /* v9.444 nei riquadri sotto niente data sotto la linea (coprirebbe il riquadro dopo) */const w=txt.length*6.2+10,x0=Math.max(pl,Math.min(R-w,x-w/2));
    return `<rect class="vfc-dtag"${SF} x="${x0}" y="${pt+PH+3}" width="${w}" height="17" rx="3"/><text class="vfc-dtt"${ST} x="${x0+5}" y="${pt+PH+15}">${txt}</text>`;};
   // v9.165 posizione long / short: zona verde dell'obiettivo, zona rossa dello stop, linea d'ingresso, prezzo di adesso.
   //   Etichette fuori dalle zone (come TradingView): obiettivo dal suo lato, stop dall'altro, riepilogo sulla linea d'ingresso.
   if(POS.has(k)&&D.p.length==3){const {x0,x1,yE,yS,yT}=geoPos(D),c=contiPos(D),w=x1-x0,cp=G.W<600;
    o+=`<rect class="vfc-pz ob" x="${x0}" y="${Math.min(yE,yT)}" width="${w}" height="${Math.max(1,Math.abs(yT-yE))}"/>`+
     `<rect class="vfc-pz st${c.dir*(c.Sp-c.E)>=0&&c.Sp!==c.Sp0?" pr":""}" x="${x0}" y="${Math.min(yE,yS)}" width="${w}" height="${Math.max(1,Math.abs(yS-yE))}"/>`+
     `<line class="vfc-pb ob" x1="${x0}" x2="${x1}" y1="${h(yT)}" y2="${h(yT)}"/><line class="vfc-pb st${c.dir*(c.Sp-c.E)>=0&&c.Sp!==c.Sp0?" pr":""}" x1="${x0}" x2="${x1}" y1="${h(yS)}" y2="${h(yS)}"/>`+
     `<line class="vfc-pe" x1="${x0}" x2="${x1}" y1="${h(yE)}" y2="${h(yE)}"/>`;
    if(c.ora!=null){const yo=p2y(c.ora);if(yo>=pt&&yo<=pt+PH&&c.R!=null)o+=`<line class="vfc-po ${c.R>=0?"su":"giu"}" x1="${x0}" x2="${x1}" y1="${h(yo)}" y2="${h(yo)}"/>`;}
    // v9.500 (reel in inglese: "Obiettivo", "valore", "ora" restavano in italiano sul grafico) etichette della posizione in inglese
    const enP=t=>EB_LANG!="en"?t:[["Obiettivo ","Target "],[" · stop toccato"," · stop hit"],[" · obiettivo raggiunto"," · target hit"],[" · ora "," · now "],["apri ","open "],[" · valore "," · value "],[" · limite volatilità"," · volatility limit"],[" · limite peso 10%"," · 10% weight limit"],["sotto il minimo · serve ","below minimum · needs "],["rischio sotto il minimo: ","risk below minimum: "],["lotti in calcolo…","lots being calculated…"],[" non disponibile"," not available"],["cambio ","rate "],[" · leva "," · leverage "],["pareggio","break-even"],["1 lotto","1 lot"],[" lotti"," lots"],["1 azione","1 share"],[" azioni"," shares"]].reduce((x,[i,e])=>x.split(i).join(e),t);
    const etq=(y,txt,cl,sopra)=>{txt=enP(txt);const ww=txt.length*6.3+12,bx=Math.max(pl+2,Math.min(R-ww-2,(x0+x1)/2-ww/2)),by=sopra?y-24:y+4;
     return `<rect class="vfc-dmb ${cl}" x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${ww.toFixed(1)}" height="20" rx="4"/><text class="vfc-dmt" x="${(bx+6).toFixed(1)}" y="${(by+14).toFixed(1)}">${esc(txt)}</text>`;};
    const sopraT=yT<yE,piu=v=>{const r=Math.round(v);return (r>=0?"+":"−")+eur(Math.abs(r));},q=c.q,qok=q&&q.stato=="ok",ut=qok?c.utile:c.rischio*c.rr;
    // v9.407 distanza dello stop in pip sui cambi (al posto della %), risultati in euro con la quantita' vera
    const dSt=q&&q.pips!=null?fx(q.pips,1)+" pip":pcP(c.E,c.Sp);
    o+=etq(yT,cp?`${fmt(c.Tg)} · ${fx(c.rr,1)}R · ${piu(ut)}`:`Obiettivo ${fmt(c.Tg)} · ${pcP(c.E,c.Tg)} · ${fx(c.rr,1)}R · ${piu(ut)}`,"su",sopraT);
    // v9.462 stop spostato (simulatore): l'etichetta dice quanto si chiude allo stop (pareggio = 0, in profitto = verde)
    const mosso=c.Sp!==c.Sp0,rS=c.dS?c.dir*(c.Sp-c.E)/c.dS:-1,eS=mosso?c.eDi(rS):-c.rischio,clS=mosso&&rS>=-0.005?"su":"giu";
    o+=etq(yS,cp?`${fmt(c.Sp)} · ${piu(eS)}`:`Stop ${fmt(c.Sp)} · ${mosso?(Math.abs(rS)<0.005?"pareggio":(rS>=0?"+":"−")+fx(Math.abs(rS),2)+"R"):dSt} · ${piu(eS)}`,clS,!sopraT);
    const es=c.esito=="stop"?" · stop toccato":c.esito=="obiettivo"?" · obiettivo raggiunto":"";
    const ora=c.R==null?"":cp?` · ${piu(c.eR)}`:` · ora ${piu(c.eR)} (${c.R>=0?"+":"−"}${fx(Math.abs(c.R),2)}R)`;
    // v9.407 pillola dell'ingresso: QUANTITA' da aprire (lotti o azioni), valore e leva; rischio troppo basso per il minimo
    const qt=!q?`apri ${eur(c.ctrv)}`:q.stato=="ok"?qtaT(q)+(cp?"":` · valore ${eur(c.ctrv)}`):q.stato=="piccolo"?(cp?`sotto il minimo · serve ${eur(q.minR)}`:`rischio sotto il minimo: ${q.sp.t=="az"?"1 azione":fx(q.sp.min,q.sp.min<.1?2:1)+" lotti"} = ${eur(q.minR)}`)
     :q.stato=="attesa"?"lotti in calcolo…":`cambio ${q.sp.q} non disponibile`;
    const lm=!cp&&c.lim&&c.lim.chi!="r"&&!c.lim.uguale&&(!q||q.stato=="ok")?(c.lim.chi=="v"?" · limite volatilità":" · limite peso 10%"):"";
    const tp=enP(`${c.dir>0?"Long":"Short"} · ${qt}${lm}${!cp&&c.leva>1&&(!q||q.stato=="ok")?" · leva "+fx(c.leva,1)+"×":""}${q&&q.stato=="piccolo"?"":es||ora}`),ww=tp.length*6.3+12;
    const bx=x1+8+ww<=R-2?x1+8:x0-8-ww>=pl+2?x0-8-ww:Math.max(pl+2,Math.min(R-ww-2,(x0+x1)/2-ww/2)),cl=q&&q.stato=="piccolo"?"giu":es?(c.esito=="stop"?"giu":"su"):c.R==null?"":c.R>=0?"su":"giu";
    o+=`<rect class="vfc-pmb ${cl}" x="${bx.toFixed(1)}" y="${(yE-10).toFixed(1)}" width="${ww.toFixed(1)}" height="20" rx="10"/><text class="vfc-pmt" x="${(bx+6).toFixed(1)}" y="${(yE+4).toFixed(1)}">${esc(tp)}</text>`;
    const tg=(y,txt,c2)=>y<pt||y>pt+PH?"":(DY.push(y),`<rect class="vfc-ptag ${c2}" x="${R+1}" y="${(y-9).toFixed(1)}" width="${pr-2}" height="18" rx="3"/><text class="vfc-ptt" x="${R+6}" y="${(y+4).toFixed(1)}">${txt}</text>`);
    lab+=tg(yT,fmt(c.Tg),"su")+tg(yS,fmt(c.Sp),"giu")+tg(yE,fmt(c.E),"ent");
    if(sel)for(const [x,y] of [[x0,yE],[x0,yS],[x0,yT],[x1,yE]])o+=`<circle class="vfc-dh vfc-ph" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5"/>`;
    return {o,lab};}
   if(k=="avwap"){const A=avwapSerie(D);if(A){const v0=S.v[S.tf],j0=Math.max(A.ia,Math.floor(v0.i0)),j1=Math.min(S.B[S.tf].length-1,Math.ceil(v0.i1)),xi=i=>G.pl+(i-v0.i0+.5)*G.cw;
     const pth=arr=>{let dd="";for(let i=j0;i<=j1;i++){if(arr[i]==null)continue;dd+=(dd?"L":"M")+xi(i).toFixed(1)+" "+p2y(arr[i]).toFixed(1);}return dd;};
     if(A.m>0){const da=pth(A.al),db=pth(A.ba);if(da)o+=`<path class="${cl} vfc-avb"${SA} d="${da}"/><path class="${cl} vfc-avb"${SA} d="${db}"/>`;}
     const dv=pth(A.v);if(dv)o+=`<path class="${cl} vfc-avl"${SA} d="${dv}"/>`;const u=A.v[S.B[S.tf].length-1];if(u!=null)lab+=tagP(p2y(u),fmt(u),sel?"on":"");}
    // maniglia sull'inizio della linea (prezzo tipico della candela d'ancoraggio), come TradingView
    if(sel){const cy=A&&A.v[A.ia]!=null?p2y(A.v[A.ia]):P[0].y;o+=`<circle class="vfc-dh" style="stroke:${col}" cx="${P[0].x}" cy="${cy.toFixed(1)}" r="5"/>`;}return {o,lab};}
   if(k=="profv"&&P.length>1){const B=S.B[S.tf],xa=Math.min(P[0].x,P[1].x),xb=Math.max(P[0].x,P[1].x),ia=Math.round(t2i(Math.min(D.p[0].t,D.p[1].t))),ib=Math.round(t2i(Math.max(D.p[0].t,D.p[1].t)));
     const pv=B&&profiloVol(B,ia,ib,D.o&&D.o.righe||24,D.o&&D.o.va||70);
     if(pv){const yh=p2y(pv.hi),yl=p2y(pv.lo);o+=`<rect class="vfc-vpb${sel?" sel":""}" x="${xa.toFixed(1)}" y="${yh.toFixed(1)}" width="${Math.max(1,xb-xa).toFixed(1)}" height="${Math.max(1,yl-yh).toFixed(1)}"/>`+profiloSVG(pv,xa,(xb-xa)*.3,xb,p2y);
      lab+=tagP(p2y(pv.lo+(pv.poc+.5)*pv.bh),fmt(pv.lo+(pv.poc+.5)*pv.bh),"z");}
     if(sel)for(const q of P)o+=`<circle class="vfc-dh" style="stroke:${col}" cx="${q.x}" cy="${q.y}" r="5"/>`;return {o,lab};}
   // v9.489 TESTO SULLA LINEA (Ya, 19/12/2026: "doppio clic per scrivere sulla linea, sopra, sotto o in mezzo tagliando la
   //   linea, come TradingView"): D.tx = testo, D.txp = "sopra" | "mezzo" | "sotto". Allineato a destra, colore della linea.
   if(k=="oriz"){const y=h(P[0].y),tx=D.tx&&String(D.tx).trim(),tp=D.txp||"sopra",tw=tx?Math.min(R-pl-60,tx.length*7+6):0,tR=R-40;   /* a destra, con 40 px di linea dopo la scritta (come TradingView) */
    if(tx&&tp=="mezzo")o+=`<line class="${cl}"${SA} x1="${pl}" x2="${Math.max(pl,tR-tw-6).toFixed(1)}" y1="${y}" y2="${y}"/><line class="${cl}"${SA} x1="${Math.min(R,tR+4).toFixed(1)}" x2="${R}" y1="${y}" y2="${y}"/>`;
    else o+=`<line class="${cl}"${SA} x1="${pl}" x2="${R}" y1="${y}" y2="${y}"/>`;
    if(tx)o+=`<text class="vfc-dtx" x="${tR}" y="${(tp=="mezzo"?y+4.5:tp=="sotto"?y+16:y-7).toFixed(1)}" text-anchor="end" style="fill:${col}">${esc(tx)}</text>`;
    lab+=tagP(y,fmD(P[0].p.y),sel?"on":"");}
   else if(k=="vert"){const x=h(P[0].x);o+=`<line class="${cl}"${SA} x1="${x}" x2="${x}" y1="${pt}" y2="${pt+PH}"/>`;lab+=tagT(x,ddata(P[0].p.t));}
   else if(P.length>1){const [a,b]=P,x1=Math.min(a.x,b.x),x2=Math.max(a.x,b.x),y1=Math.min(a.y,b.y),y2=Math.max(a.y,b.y);
    if(k=="trend")o+=`<line class="${cl}"${SA} x1="${a.x}" x2="${b.x}" y1="${a.y}" y2="${b.y}"/>`;
    if(k=="zona"||k=="rett"){const X1=k=="zona"?pl:h(x1),X2=k=="zona"?R:h(x2);
     o+=`<rect class="${cl} vfc-df"${SAF} x="${X1}" y="${h(y1)}" width="${Math.max(1,X2-X1)}" height="${Math.max(1,h(y2)-h(y1))}"/>`;
     const lo=Math.min(a.p.y,b.p.y),hi=Math.max(a.p.y,b.p.y),tx=k=="zona"?pl+6:Math.max(pl+4,x1+11),dy=k=="rett"?3:0;   // v9.379 rettangolo: testo scostato dalle maniglie degli angoli
     // v9.119 prezzo alto in alto, prezzo basso in basso; la % va dal primo punto al secondo (giu' = negativa) e sta sul lato del secondo punto
     const pc=pcD(a.p.y,b.p.y),giu=b.p.y<a.p.y,tA=fmD(hi)+(giu?"":" · "+pc),tB=fmD(lo)+(giu?" · "+pc:"");
     if(y2-y1>=34)o+=`<text class="vfc-dlt"${SF} x="${tx}" y="${h(y1)+13+dy}">${tA}</text><text class="vfc-dlt"${SF} x="${tx}" y="${h(y2)-5-dy}">${tB}</text>`;
     else if(y2-y1>=16)o+=`<text class="vfc-dlt"${SF} x="${tx}" y="${h(y1)+13}">${fmD(a.p.y)} → ${fmD(b.p.y)} · ${pc}</text>`;
     lab+=tagP(h(y1),fmD(hi),"z")+tagP(h(y2),fmD(lo),"z");}
    // v9.458 (Ya: "nella barra dei disegni manca il cerchio") CERCHIO / ELLISSE nel rettangolo tra i due punti, stesse maniglie
    if(k=="cerchio"){o+=`<ellipse class="${cl} vfc-df"${SAF} cx="${h((x1+x2)/2)}" cy="${h((y1+y2)/2)}" rx="${Math.max(1,(x2-x1)/2).toFixed(1)}" ry="${Math.max(1,(y2-y1)/2).toFixed(1)}"/>`;}
    if(k=="fib"){const xa=h(x1);for(const f of FIB){const pr0=b.p.y+(a.p.y-b.p.y)*f,y=h(p2y(pr0));if(y<pt||y>pt+PH)continue;
      o+=`<line class="${cl} vfc-dfl${f==.5||f==.618?" k":""}"${SA} x1="${xa}" x2="${R}" y1="${y}" y2="${y}"/><text class="vfc-dlt"${SF} x="${xa+4}" y="${y-3}">${fx(f*100,1)}% · ${fmD(pr0)}</text>`;}
     o+=`<line class="${cl} vfc-dgu"${SA} x1="${a.x}" x2="${b.x}" y1="${a.y}" y2="${b.y}"/>`;}
    if(k=="misura"){const su=b.p.y>=a.p.y,nc=Math.round(Math.abs(t2i(b.p.t)-t2i(a.p.t)));
     o+=`<rect class="vfc-dm ${su?"su":"giu"}" x="${x1}" y="${y1}" width="${Math.max(1,x2-x1)}" height="${Math.max(1,y2-y1)}"/><line class="vfc-dmg ${su?"su":"giu"}" x1="${a.x}" x2="${b.x}" y1="${a.y}" y2="${b.y}"/>`;
     const t=`${pcD(a.p.y,b.p.y)} · ${(b.p.y-a.p.y>0?"+":"")+fmD(b.p.y-a.p.y)} · ${nc} ${EB_LANG=="en"?(nc==1?"candle":"candles"):(nc==1?"candela":"candele")}`,w=t.length*6.3+12;   // v9.500 in inglese "candles" (prima restava in italiano)
     const bx=Math.max(pl+2,Math.min(R-w-2,(x1+x2)/2-w/2)),by=su?Math.max(pt+2,y1-24):Math.min(pt+PH-22,y2+4);
     o+=`<rect class="vfc-dmb ${su?"su":"giu"}" x="${bx}" y="${by}" width="${w}" height="20" rx="4"/><text class="vfc-dmt" x="${bx+6}" y="${by+14}">${t}</text>`;}}
   else if(P.length==1)o+=`<circle class="vfc-dh" style="stroke:${col}" cx="${P[0].x}" cy="${P[0].y}" r="4"/>`;
   // v9.378 (Ya, 13/12/2026: "come su TradingView") RETTANGOLO CON 8 MANIGLIE: 4 angoli + il centro dei 4 lati
   if(sel&&(k=="rett"||k=="cerchio")&&P.length>1)for(const h of rettMan(P[0],P[1]))o+=`<circle class="vfc-dh" style="stroke:${col}" cx="${h.x}" cy="${h.y}" r="${h.xi!=null&&h.yi!=null?5:4.2}"/>`;
   else if(sel)for(const q of P)o+=`<circle class="vfc-dh" style="stroke:${col}" cx="${k=="oriz"?(pl+R)/2:q.x}" cy="${k=="vert"?pt+PH/2:q.y}" r="5"/>`;
   return {o,lab};}
  // v9.378 le 8 maniglie del rettangolo tra i punti a e b (pixel). xi / yi = quale dei due punti cambia in orizzontale
  //   (tempo) e in verticale (prezzo) quando la maniglia si trascina: angolo = entrambi, lato = uno solo.
  //   cur = cursore del mouse sulla maniglia. L'indice della maniglia nel trascinamento e' RETT0 + posizione.
  const RETT0=10;
  function rettMan(a,b){const mx=(a.x+b.x)/2,my=(a.y+b.y)/2,d=(a.x<b.x)==(a.y<b.y);   // d: a e b sulla diagonale "\"
   return [{x:a.x,y:a.y,xi:0,yi:0,cur:d?"nwse-resize":"nesw-resize"},{x:b.x,y:a.y,xi:1,yi:0,cur:d?"nesw-resize":"nwse-resize"},
    {x:b.x,y:b.y,xi:1,yi:1,cur:d?"nwse-resize":"nesw-resize"},{x:a.x,y:b.y,xi:0,yi:1,cur:d?"nesw-resize":"nwse-resize"},
    {x:mx,y:a.y,xi:null,yi:0,cur:"ns-resize"},{x:mx,y:b.y,xi:null,yi:1,cur:"ns-resize"},
    {x:a.x,y:my,xi:0,yi:null,cur:"ew-resize"},{x:b.x,y:my,xi:1,yi:null,cur:"ew-resize"}];}
  let DY=[];                                                   // altezze delle etichette dei disegni sulla scala
  function disegniSvg(){DY=[];if(!G.cw)return {svg:"",lab:""};let o="",lab="";
   const tutti=DS.nasc?[]:DIS.map((D,i)=>[D,DS.sel===i,false]);if(DS.bozza)tutti.push([DS.bozza,true,true]);
   const PZ={};   // v9.444 disegni dei riquadri sotto: un gruppo per riquadro, ritagliato sul riquadro
   for(const [D,sel,b] of tutti){if(D.pane){const P=paneDi(D);if(!P)continue;const r=conPane(P,()=>unDisegno(D,sel,b));if(!r)continue;
     (PZ[P.k]=PZ[P.k]||{P,o:""}).o+=r.o;lab+=r.lab;continue;}
    const r=unDisegno(D,sel,b);o+=r.o;lab+=r.lab;}
   let sv=o?`<g class="vfc-dg" clip-path="url(#vfcdc${esc(z.id)})"><clipPath id="vfcdc${esc(z.id)}"><rect x="${G.pl}" y="${G.pt}" width="${G.PW}" height="${G.PH}"/></clipPath>${o}</g>`:"";
   Object.values(PZ).forEach(({P,o:po},j)=>{const id="vfcdp"+esc(z.id)+"_"+j;sv+=`<g class="vfc-dg" clip-path="url(#${id})"><clipPath id="${id}"><rect x="${G.pl}" y="${P.y0}" width="${G.PW}" height="${P.h}"/></clipPath>${po}</g>`;});
   return {svg:sv,lab};}
  // distanza (px) da un disegno: per sceglierlo col cursore; maniglia = indice del punto se vicino a un pallino
  function colpito(px,py,tol){let best=null;const Pa=paneA(py),inPr=py>=G.pt&&py<=G.pt+G.PH;
   DIS.forEach((D,i)=>{if(DS.nasc)return;
    // v9.444 nell'area dei prezzi solo i disegni dei prezzi, in un riquadro solo i disegni di quel riquadro
    if(D.pane){const P=paneDi(D);if(!P||P!==Pa)return;conPane(P,()=>colpito1(D,i));return;}if(!inPr)return;colpito1(D,i);});
   function colpito1(D,i){
    if(POS.has(D.k)&&D.p.length==3){const {x0,x1,yE,yS,yT}=geoPos(D);let dd=1e9,man=-1;
     [[x0,yE],[x0,yS],[x0,yT],[x1,yE]].forEach(([x,y],j)=>{if(man<0&&Math.hypot(px-x,py-y)<=tol+4){man=j;dd=0;}});
     if(man<0&&px>=x0&&px<=x1&&py>=Math.min(yS,yT)&&py<=Math.max(yS,yT))dd=0;
     if(dd<=tol&&(!best||dd<best.dd))best={i,dd,man};return;}
    const P=D.p.map(q=>({x:t2x(q.t),y:p2y(q.y)}));let dd=1e9,man=-1;
    if(D.k=="avwap"){const A=avwapSerie(D),ay=A&&A.v[A.ia]!=null?p2y(A.v[A.ia]):P[0].y;if(Math.hypot(px-P[0].x,py-ay)<=tol+4){man=0;dd=0;}
     else if(A){const v0=S.v[S.tf],i=Math.round(v0.i0+(px-G.pl)/G.cw-.5);for(const arr of [A.v,A.al,A.ba]){const v=arr[i];if(v!=null)dd=Math.min(dd,Math.abs(py-p2y(v)));}}
     if(dd<=tol&&(!best||dd<best.dd))best={i,dd,man};return;}
    const seg=(a,b)=>{const L=(b.x-a.x)**2+(b.y-a.y)**2,u=L?Math.max(0,Math.min(1,((px-a.x)*(b.x-a.x)+(py-a.y)*(b.y-a.y))/L)):0;return Math.hypot(px-a.x-u*(b.x-a.x),py-a.y-u*(b.y-a.y));};
    if(D.k=="oriz")dd=Math.abs(py-P[0].y);else if(D.k=="vert")dd=Math.abs(px-P[0].x);
    else if(P.length>1){const [a,b]=P,x1=Math.min(a.x,b.x),x2=Math.max(a.x,b.x),y1=Math.min(a.y,b.y),y2=Math.max(a.y,b.y);
     if(D.k=="trend")dd=seg(a,b);
     else if(D.k=="zona")dd=py>=y1&&py<=y2?0:Math.min(Math.abs(py-y1),Math.abs(py-y2));
     else if(D.k=="profv"){   // v9.406 (Ya: "trascinando il grafico si sposta sempre il profilo") si prende solo sulle barre
      //   del profilo (primo 30% della larghezza) o sul bordo del riquadro; il resto del tratto A-B lascia spostare il grafico
      const Bq=S.B[S.tf],pv=Bq&&profiloVol(Bq,Math.round(t2i(Math.min(D.p[0].t,D.p[1].t))),Math.round(t2i(Math.max(D.p[0].t,D.p[1].t))),D.o&&D.o.righe||24,D.o&&D.o.va||70);
      if(pv){const yh=p2y(pv.hi),yl=p2y(pv.lo),xi=x1+(x2-x1)*.3,dentroY=py>=yh&&py<=yl,dentroX=px>=x1&&px<=x2;
       if(dentroY&&px>=x1&&px<=xi)dd=0;
       else{const bordo=[dentroY?Math.abs(px-x1):1e9,dentroY?Math.abs(px-x2):1e9,dentroX?Math.abs(py-yh):1e9,dentroX?Math.abs(py-yl):1e9];dd=Math.min(...bordo);}}
      else dd=Math.min(Math.abs(px-x1),Math.abs(px-x2));}
     else if(D.k=="cerchio"){const cx=(x1+x2)/2,cy=(y1+y2)/2,rx=Math.max(1,(x2-x1)/2),ry=Math.max(1,(y2-y1)/2),q=Math.hypot((px-cx)/rx,(py-cy)/ry);dd=q<=1?0:(q-1)*Math.min(rx,ry);}
     else if(D.k=="rett"||D.k=="misura")dd=px>=x1&&px<=x2&&py>=y1&&py<=y2?0:Math.min(seg({x:x1,y:y1},{x:x2,y:y1}),seg({x:x1,y:y2},{x:x2,y:y2}),seg({x:x1,y:y1},{x:x1,y:y2}),seg({x:x2,y:y1},{x:x2,y:y2}));
     else if(D.k=="fib"){dd=seg(a,b);const ys=FIB.map(f=>p2y(D.p[1].y+(D.p[0].y-D.p[1].y)*f));
      if(px>=x1-tol)for(const y of ys)dd=Math.min(dd,Math.abs(py-y));}
     if(D.k!="rett"&&D.k!="cerchio")P.forEach((q,j)=>{if(Math.hypot(px-q.x,py-q.y)<=tol+4)man=j;});}
    if((D.k=="rett"||D.k=="cerchio")&&P.length>1){let bd=1e9;      // v9.378 la maniglia piu' vicina tra le 8 (gli angoli vincono sui lati a pari distanza)
     rettMan(P[0],P[1]).forEach((h,j)=>{const q=Math.hypot(px-h.x,py-h.y);if(q<=tol+4&&q<bd-0.01){bd=q;man=RETT0+j;dd=0;}});}
    else if(D.k!="oriz"&&D.k!="vert"&&P.length>1)P.forEach((q,j)=>{if(Math.hypot(px-q.x,py-q.y)<=tol+4){man=j;dd=0;}});
    if(dd<=tol&&(!best||dd<best.dd))best={i,dd,man};}
   return best;}
  // barretta di stile del disegno scelto (come TradingView): colore, spessore, tratteggio, cancella
  const dc=document.createElement("div");dc.className="vfc-dc";dc.hidden=true;dc.setAttribute("role","toolbar");dc.setAttribute("aria-label","Stile del disegno");
  dc.innerHTML=COLD.map(c=>`<button type="button" class="vfc-dcc" data-c="${c}" style="--c:${c}" title="Colore" aria-label="Colore ${c}"></button>`).join("")+
   `<i class="vfc-dcs"></i>`+[1,2,3].map(w=>`<button type="button" data-w="${w}" title="Spessore ${w}" aria-label="Spessore ${w}"><svg viewBox="0 0 24 24"><path d="M4 12h16" style="stroke-width:${w+.5}"/></svg></button>`).join("")+
   `<button type="button" data-ds title="Linea tratteggiata" aria-label="Linea tratteggiata"><svg viewBox="0 0 24 24"><path d="M3 12h4M10 12h4M17 12h4"/></svg></button><i class="vfc-dcs"></i>`+
   // v9.165 posizione scelta: capitale e rischio % (al posto di colori e spessori)
   `<span class="vfc-dcp"><label><span>Capitale</span><input type="number" inputmode="decimal" min="100" step="100" data-pk="cap" aria-label="Capitale in euro"><em>€</em></label>`+
   `<label><span>Rischio</span><input type="number" inputmode="decimal" min="0.1" max="10" step="0.1" data-pk="pct" aria-label="Rischio in percentuale"><em>%</em></label>`+
   // v9.407 calcolatore dei lotti: spread (pip sui cambi) e unita' per lotto dei CFD, salvati per strumento; (i) col dettaglio
   `<button type="button" class="vfc-d3l vfc-dsw" data-swing title="Piano swing: ingresso al 50% dell'ultima candela, stop a 2 volte il movimento di un giorno normale, obiettivo a 3 volte il rischio"><span class="vfc-dswp">Piano&nbsp;</span>swing</button>`+
   `<button type="button" class="vfc-d3l" data-lim aria-pressed="false" title="Tre limiti: la quantità è la più piccola tra rischio, volatilità e peso">3 limiti</button>`+
   `<label class="vfc-dsp"><span>Spread</span><input type="number" inputmode="decimal" min="0" step="0.1" data-lk="sp" aria-label="Spread"><em data-lu></em></label>`+
   `<label class="vfc-dlt"><span>1 lotto</span><input type="number" inputmode="decimal" min="0.0001" step="1" data-lk="lot" aria-label="Unità per lotto"></label>`+
   `<details class="info vfc-dci"><summary title="Come si calcola" aria-label="Come si calcola">i</summary><div data-li></div></details></span>`+
   // v9.396 valori del profilo dei volumi (righe, area di valore) e del VWAP ancorato (bande), come TradingView
   `<span class="vfc-dcp vfc-dcv pv"><label><span>${EB_LANG=="en"?"Rows":"Righe"}</span><input type="number" inputmode="numeric" min="6" max="100" step="1" data-vk="righe" aria-label="Righe"></label>`+
   `<label><span>${EB_LANG=="en"?"Value area":"Area di valore"}</span><input type="number" inputmode="numeric" min="50" max="95" step="5" data-vk="va" aria-label="Area di valore"><em>%</em></label></span>`+
   `<span class="vfc-dcp vfc-dcv av"><label><span>${EB_LANG=="en"?"Bands":"Bande"}</span><input type="number" inputmode="decimal" min="0" max="3" step="0.5" data-vk="bande" aria-label="Bande in deviazioni"><em>σ</em></label></span>`+
   `<button type="button" data-dd title="Cancella il disegno" aria-label="Cancella il disegno">${ico("cestino")}</button><div class="vfc-dcn" hidden></div>`;
  if(SK)W0.appendChild(dc);
  dc.addEventListener("pointerdown",e=>e.stopPropagation());
  // capitale e rischio della posizione: salvati nel browser, la posizione si ricalcola subito
  // valori del profilo / VWAP ancorato: salvati nel disegno (D.o), dentro i limiti
  const VLIM={righe:[6,100,24],va:[50,95,70],bande:[0,3,1]};
  dc.addEventListener("change",e=>{const i=e.target,D=DIS[DS.sel];if(!i.dataset||!i.dataset.vk||!D)return;const [mn,mx,df]=VLIM[i.dataset.vk],v=parseFloat(String(i.value).replace(",","."));
   D.o=D.o||{};D.o[i.dataset.vk]=isFinite(v)?Math.min(mx,Math.max(mn,v)):df;i.value=D.o[i.dataset.vk];salvaD();ridisegna();console.log("[EdgeValor] disegno",D.k,i.dataset.vk,D.o[i.dataset.vk]);});
  dc.addEventListener("change",e=>{const i=e.target;if(!i.dataset||!i.dataset.pk)return;const o=OPZR(),v=parseFloat(String(i.value).replace(",","."));
   if(isFinite(v)&&v>0){o[i.dataset.pk]=i.dataset.pk=="pct"?Math.min(10,Math.max(.1,v)):Math.min(1e9,Math.max(100,v));salvaR(o);}
   i.value=o[i.dataset.pk];ridisegna();});
  // v9.407 in tempo reale mentre si scrive (Ya: "se metto la percentuale mi mostra subito i lottaggi"): si salva senza
  //   riscrivere il campo; al "change" il valore viene riportato nei limiti
  dc.addEventListener("input",e=>{const i=e.target,v=parseFloat(String(i.value).replace(",","."));if(!i.dataset||!isFinite(v))return;
   if(i.dataset.pk&&v>0){const o=OPZR();o[i.dataset.pk]=i.dataset.pk=="pct"?Math.min(10,Math.max(.1,v)):Math.min(1e9,Math.max(100,v));salvaR(o);ridisegna();}
   else if(i.dataset.lk&&(v>0||(i.dataset.lk=="sp"&&v==0))){const L=OPZL(),c=L[s[0]]=L[s[0]]||{};c[i.dataset.lk]=v;salvaL(L);ridisegna();console.log("[EdgeValor] lotti",s[0],i.dataset.lk,v);}});
  dc.addEventListener("change",e=>{const i=e.target;if(!i.dataset||!i.dataset.lk)return;const L=OPZL(),c=L[s[0]]||{},v=parseFloat(String(i.value).replace(",","."));
   if(!(isFinite(v)&&(v>0||(i.dataset.lk=="sp"&&v==0)))){delete c[i.dataset.lk];L[s[0]]=c;salvaL(L);}   // vuoto o sbagliato = valore di base
   stileDC();ridisegna();});
  dc.addEventListener("click",e=>{e.stopPropagation();const b=e.target.closest("button"),D=DIS[DS.sel];if(!b||!D)return;
   // v9.539 PIANO SWING (studio "edge di ogni indicatore", 21/12/2026: 915 azioni + 34 mercati, 2005-2026, due periodi):
   //   il segnale si legge alla chiusura; il giorno dopo ordine limite al 50% della candela del segnale (l'ultima
   //   chiusa), stop a 2 ATR 14 giornalieri, obiettivo a 3R, durata 30 candele. Sono le regole che hanno retto in tutti e
   //   due i periodi (vedi la (i)); la posizione resta modificabile a mano come sempre.
   if(b.dataset.swing!=null){const Bd=S.B[S.tf];if(!Bd||!Bd.length)return;const u=Bd.length-1,x=Bd[u],dir=D.k=="lungo"?1:-1,a=atrG(),m=(x.h+x.l)/2;
    if(!a){console.warn("[EdgeValor] piano swing: ATR giornaliero non disponibile");return;}
    const dist=m*a*2,t0=i2t(u+1),t1=i2t(u+1+(S.tf=="d"?30:S.tf=="w"?6:30));
    D.p=[{t:t0,y:m},{t:t1,y:m-dir*dist},{t:t1,y:m+dir*3*dist}];delete D.hs;delete D.ht;D.piano=1;
    console.log("[EdgeValor] piano swing",D.k,"ingresso",m,"stop",m-dir*dist,"obiettivo",m+dir*3*dist);salvaD();aggiornaDT();stileDC();ridisegna();return;}
   if(b.dataset.lim!=null){const o=OPZR();o.lim=!o.lim;salvaR(o);console.log("[EdgeValor] lotti: tre limiti",o.lim?"accesi":"spenti");stileDC();ridisegna();return;}
   if(b.dataset.c)D.c=b.dataset.c;else if(b.dataset.w)D.w=[0,1.2,2,3][+b.dataset.w];else if(b.dataset.ds!=null)D.s=!D.s;else if(b.dataset.dd!=null){cancella();return;}
   DS.ult={c:D.c,w:D.w,s:D.s};salvaD();aggiornaDT();ridisegna();});
  function stileDC(){const D=DS.sel!=null&&!DS.nasc?DIS[DS.sel]:null;dc.hidden=!D;if(!D)return;
   dc.classList.toggle("pos",POS.has(D.k));dc.classList.toggle("pv",D.k=="profv");dc.classList.toggle("av",D.k=="avwap");
   dc.querySelectorAll("[data-vk]").forEach(i=>{if(document.activeElement!==i){const L=VLIM[i.dataset.vk];i.value=D.o&&D.o[i.dataset.vk]!=null?D.o[i.dataset.vk]:L[2];}});
   if(POS.has(D.k)){const o=OPZR();dc.querySelectorAll("[data-pk]").forEach(i=>{if(document.activeElement!==i)i.value=o[i.dataset.pk];});
    const b3=dc.querySelector("[data-lim]");b3.classList.toggle("on",!!o.lim);b3.setAttribute("aria-pressed",String(!!o.lim));
    // v9.407 spread, lotto e (i) dello strumento aperto
    const c=D.p.length==3?contiPos(D):null,q=c&&c.q;dc.classList.toggle("lq",!!q);dc.classList.toggle("lcfd",!!q&&q.sp.t=="cfd");
    // v9.579 CONTI DENTRO LA POSIZIONE (azioni): data della prossima uscita se cade prima della fine, mossa tipica del titolo
    //   (mediana delle reazioni passate) e quante volte e' salito. Non nel simulatore, dove il futuro non si conosce.
    {const T2=(it,en)=>EB_LANG=="en"?en:it,nc=dc.querySelector(".vfc-dcn"),pos=D.k=="lungo"||D.k=="corto",fine=pos&&D.p.length==3?Math.max(D.p[1].t,D.p[2].t):0,
      e=pos&&!D.sim&&!RP.on&&O.cal?(CAL||[]).find(x=>x.f=="conti"&&x.a==null&&x.t>Date.now()-432e5&&x.t<=fine+432e5):null;nc.hidden=!e;dc.classList.toggle("cnt",!!e);
     if(e){const rz=(CAL||[]).map(x=>x.rz).filter(x=>x!=null),as=rz.map(Math.abs).sort((a,b)=>a-b),g=new Date(e.t).toLocaleDateString(EB_LOC,{day:"2-digit",month:"2-digit"});
      nc.innerHTML=`<i>E</i><span><b>${T2("Conti il #, prima della fine","Earnings on #, before the end").replace("#",g)}</b>${rz.length?`<small>${T2("Mossa tipica","Typical move")} ±${fx(as[Math.floor(as.length/2)],1)}% · ${T2("in rialzo # su #","up # of #").replace("#",rz.filter(x=>x>0).length).replace("#",rz.length)}</small>`:""}</span>`;}}
    if(q){const sp=dc.querySelector('[data-lk="sp"]'),lt=dc.querySelector('[data-lk="lot"]');
     if(document.activeElement!==sp)sp.value=q.spU;if(document.activeElement!==lt)lt.value=q.lot;dc.querySelector("[data-lu]").textContent=q.sp.t=="fx"?"pip":"";
     const ok=q.stato=="ok",K=q.k?1/q.k:null,V=q.sp.q,un=q.sp.t=="fx"?" "+String(s[0]).slice(0,3):" "+(q.sp.u||"unità"),
      nm=v=>v.toLocaleString(EB_LOC,{maximumFractionDigits:v<1?4:v<100?2:1});
     dc.querySelector("[data-li]").innerHTML=`<b>${ok?esc(qtaT(q)):q.stato=="piccolo"?"Rischio sotto il minimo":"Quantità"}</b>`+(q.sp.t=="az"?"":` · 1 lotto = ${fx(q.lot,q.lot%1?2:0)}${un}`)+
      `<br>${q.stato=="piccolo"?"Col minimo rischieresti "+esc(eur(q.minR)):"Rischio vero "+(ok?esc(eur(q.rr)):"–")}: stop ${q.pips!=null?fx(q.pips,1)+" pip":nm(Math.abs(c.E-c.Sp))} + spread ${q.sp.t=="fx"?fx(q.spU,1)+" pip":nm(q.spP)}`+
      (ok&&q.pip1?`<br>1 pip = ${fx(q.pip1,2)} €`:"")+
      `<br>Arrotondato per difetto: minimo ${q.sp.t=="az"?"1 azione":fx(q.sp.min,q.sp.min<.1?2:1)+" lotti"}, passo ${q.sp.t=="az"?"1":fx(q.sp.st,q.sp.st<.1?2:1)}`+
      (V!="EUR"&&K?`<br>Cambio EUR/${esc(V)} ${fx(K,K>20?2:4)}`:"")+
      (c.lim?(L=>`<br><b>Tre limiti</b>: vale il più piccolo`+
        `<br>${L.chi=="r"?"<b>":""}Rischio ${fx(o.pct,1)}%: fino a ${esc(eur(L.r))}${L.chi=="r"?"</b>":""}`+
        (L.v!=null?`<br>${L.chi=="v"?"<b>":""}Volatilità ${fx(o.pct/2,2)}% (un giorno normale ${fx(L.a21*100,1)}%): fino a ${esc(eur(L.v))}${L.chi=="v"?"</b>":""}`:"")+
        (L.p!=null?`<br>${L.chi=="p"?"<b>":""}Peso massimo 10%: fino a ${esc(eur(L.p))}${L.chi=="p"?"</b>":""}`:""))(c.lim):"")+
      (D.piano?`<br><b>Piano swing</b>: ordine limite al 50% dell'ultima candela, stop 2 ATR, obiettivo 3R, 30 candele. `+(q.sp.t=="az"?`Studio su 915 azioni (2005-2026, due periodi): in media +0,13/+0,19R a operazione, 4 su 10 vinte, durata media 3 settimane; 8 su 100 escono con un salto oltre lo stop (conti, notizie). Il vantaggio viene dalla gestione, non dal segnale.`:/\.CC$/.test(String(s[0]||""))?`Sulle cripto lo storico è troppo breve per uno studio su due periodi: il piano dà stop e obiettivo coerenti con il movimento del mercato, senza un vantaggio misurato.`:/\.INDX$/.test(String(s[0]||""))?`Sugli indici il piano non è stato misurato: dà stop e obiettivo coerenti con il movimento del mercato.`:`Su cambi, metalli ed energia lo studio non ha trovato un risultato stabile tra i due periodi: il piano dà stop e obiettivo coerenti con il movimento del mercato, senza un vantaggio misurato.`):"")+ /* v9.540 testo per mercato (cripto, indici) */
      `<br>Il grafico mostra l'ultimo prezzo: scrivi lo spread del tuo broker${q.sp.t=="cfd"?" e il suo lotto":""}.`;}}
   dc.querySelectorAll("[data-c]").forEach(b=>b.classList.toggle("on",(D.c||COLD[0])==b.dataset.c));
   dc.querySelectorAll("[data-w]").forEach(b=>b.classList.toggle("on",(D.w||2)==[0,1.2,2,3][+b.dataset.w]));
   dc.querySelector("[data-ds]").classList.toggle("on",!!D.s);
   const r=g.getBoundingClientRect(),w0=W0.getBoundingClientRect();dc.style.top=(r.top-w0.top+8)+"px";
   dc.style.left=Math.max(4,Math.min(w0.width-dc.offsetWidth-4,(r.left-w0.left)+r.width/2-dc.offsetWidth/2))+"px";}
  function aggiornaDT(){const tb=W0.querySelector(".vfc-dt");if(!tb)return;
   tb.querySelectorAll("[data-dt]").forEach(b=>{const on=b.dataset.dt==DS.tool;b.classList.toggle("on",on);b.setAttribute("aria-pressed",on);});
   const bm=tb.querySelector('[data-dx="magn"]'),bo=tb.querySelector('[data-dx="occhio"]'),bc=tb.querySelector('[data-dx="cestino"]');
   bm.classList.toggle("on",DS.magn);bm.setAttribute("aria-pressed",DS.magn);bo.classList.toggle("off",DS.nasc);bo.setAttribute("aria-pressed",!DS.nasc);
   bc.disabled=!DIS.length;bc.classList.toggle("conf",DS.cest>0);
   bc.title=DS.sel!=null?"Cancella il disegno scelto":DS.cest?"Tocca di nuovo per cancellare tutti i disegni":"Cancella tutti i disegni";
   g.classList.toggle("vfc-gd1",DS.tool!="cur");stileDC();}
  function strumento(k){DS.tool=k;DS.bozza=null;DS.drag=null;if(k!="cur")DS.sel=null;aggiornaDT();ridisegna();}
  function fineDisegno(D){if(DS.ult&&D.k!="misura")Object.assign(D,DS.ult);if(D.k!="misura"){DIS.push(D);DS.sel=DIS.length-1;salvaD();}else DS.misura=D;DS.bozza=D.k=="misura"?D:null;
   DS.tool="cur";aggiornaDT();ridisegna();}
  function cancella(){if(DS.sel!=null){const D=DIS[DS.sel];
    if(RP.on&&D&&D.sim&&POS.has(D.k)){rpChiudi(DS.sel);DS.sel=null;DS.cest=0;aggiornaDT();return;}   /* v9.465 chiude l'operazione */
    DIS.splice(DS.sel,1);DS.sel=null;DS.cest=0;}
   else if(DS.cest){if(RP.on)for(let i=DIS.length-1;i>=0;i--)if(DIS[i].sim&&POS.has(DIS[i].k))rpChiudi(i);DIS=[];DS.cest=0;}else{DS.cest=1;clearTimeout(DS.tc);DS.tc=setTimeout(()=>{DS.cest=0;aggiornaDT();},3000);}
   salvaD();aggiornaDT();ridisegna();}
  if(SK){const tb=W0.querySelector(".vfc-dt");
   // v9.218/v9.222 (Ya: "la barra verticale spostabile come su TradingView") ovunque (PC e telefono) la barra galleggia
   //   sopra il grafico (il grafico prende tutta la larghezza): si TRASCINA dai sei puntini e un TOCCO sui
   //   puntini la chiude (resta solo lo strumento scelto) o la riapre. Posizione e stato restano salvati (ebDtPos).
   {const grip=tb.querySelector(".vfc-dtgrip"),gw=W0.querySelector(".vfc-gw");
    let P={x:4,y:4,c:false};try{Object.assign(P,JSON.parse(localStorage.getItem("ebDtPos")||"{}"));}catch(_){}
    const metti=()=>{if(!gw)return;const W=gw.clientWidth,H=gw.clientHeight,w=tb.offsetWidth,h=tb.offsetHeight;
     P.x=Math.max(0,Math.min(P.x,W-w));P.y=Math.max(0,Math.min(P.y,Math.max(0,H-h)));
     tb.style.setProperty("--dtx",P.x+"px");tb.style.setProperty("--dty",P.y+"px");tb.classList.toggle("chiusa",!!P.c);};
    const salva=()=>{try{localStorage.setItem("ebDtPos",JSON.stringify(P));}catch(_){}};
    W0._dtMetti=metti;metti();
    if(grip)grip.addEventListener("pointerdown",e=>{if(e.button>0)return;e.preventDefault();e.stopPropagation();
     const x0=e.clientX,y0=e.clientY,px=P.x,py=P.y;let mosso=false;try{grip.setPointerCapture(e.pointerId);}catch(_){}
     const mv=ev=>{const dx=ev.clientX-x0,dy=ev.clientY-y0;if(!mosso&&Math.hypot(dx,dy)<6)return;mosso=true;tb.classList.add("muove");
      P.x=px+dx;P.y=py+dy;metti();};
     const su=()=>{grip.removeEventListener("pointermove",mv);grip.removeEventListener("pointerup",su);grip.removeEventListener("pointercancel",su);
      tb.classList.remove("muove");if(!mosso){P.c=!P.c;metti();}salva();};
     grip.addEventListener("pointermove",mv);grip.addEventListener("pointerup",su);grip.addEventListener("pointercancel",su);});
    if(grip)grip.addEventListener("click",e=>e.stopPropagation());}
   tb.addEventListener("click",e=>{e.stopPropagation();const b=e.target.closest("button");if(!b)return;
    if(b.dataset.dt){strumento(b.dataset.dt==DS.tool&&b.dataset.dt!="cur"?"cur":b.dataset.dt);return;}
    const x=b.dataset.dx;if(x=="magn"){DS.magn=!DS.magn;salvaD();aggiornaDT();}
    else if(x=="occhio"){DS.nasc=!DS.nasc;DS.sel=null;salvaD();aggiornaDT();ridisegna();}
    else if(x=="cestino")cancella();});
   const tastoD=e=>{if(!g.isConnected){removeEventListener("keydown",tastoD);return;}if(IDEA)return;
    if(/INPUT|TEXTAREA|SELECT/.test((document.activeElement||{}).tagName||""))return;
    if((e.key=="Delete"||e.key=="Backspace")&&DS.sel!=null){e.preventDefault();cancella();}
    else if(e.key=="Escape"&&(DS.bozza||DS.tool!="cur"||DS.sel!=null)){DS.sel=null;strumento("cur");e.stopPropagation();}
    // v9.395 SCORCIATOIE (Ya: "come TradingView"): solo col grafico a schermo (offsetParent) e senza Alt.
    //   Ctrl+G griglia sì/no | Ctrl+C copia il disegno scelto | Ctrl+V incolla | Ctrl+D duplica | Canc gia' sopra
    //   Ctrl+C senza disegno scelto (o con testo selezionato) resta la copia normale del browser
    else if((e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey&&g.offsetParent!==null){const k=(e.key||"").toLowerCase();
     if(k=="g"){e.preventDefault();e.stopPropagation();grigliaSiNo();}
     else if(k=="c"&&DS.sel!=null&&!String(getSelection&&getSelection()||"")){e.preventDefault();copiaD();}
     else if(k=="v"&&window.ebDisClip){e.preventDefault();incollaD();}
     else if(k=="d"&&DS.sel!=null){e.preventDefault();duplicaD();}}};
   addEventListener("keydown",tastoD,true);
   // tasto destro su un disegno: menu Duplica / Copia / Elimina (prima del menu degli indicatori, fase di cattura)
   g.addEventListener("contextmenu",e=>{if(IDEA){e.preventDefault();return;}if(e.pointerType=="touch"||DS.nasc||G.W==null)return;const p=pos(e);if(p.x>G.W-G.pr||((p.y<G.pt||p.y>G.pt+G.PH)&&!paneA(p.y)))return;   /* v9.444 anche sui disegni dei riquadri */
    const c=colpito(p.x,p.y,10);if(!c)return;e.preventDefault();e.stopPropagation();DS.sel=c.i;DS.cest=0;aggiornaDT();ridisegna();menuD(e.clientX,e.clientY);},true);}
  // copia / incolla / duplica dei disegni. Gli appunti valgono anche su un altro mercato (window.ebDisClip);
  //   la copia incollata scende del 3% dell'altezza visibile, cosi' si vede subito che e' un disegno nuovo
  function copiaD(){if(DS.sel==null||!DIS[DS.sel])return;window.ebDisClip=JSON.parse(JSON.stringify(DIS[DS.sel]));console.log("[EdgeValor] disegno copiato:",window.ebDisClip.k);}
  function incollaD(){const c=window.ebDisClip;if(!c||!Array.isArray(c.p))return;const D=JSON.parse(JSON.stringify(c));delete D.sim;delete D.hs;delete D.ht;delete D.via;delete D.mult;const dy=(D.pane?conD(D,()=>(G.hi-G.lo)*.03):G.hi!=null&&G.lo!=null?(G.hi-G.lo)*.03:0)||0;   /* v9.444 disegno di un riquadro: 3% della sua scala */
   D.p.forEach(q=>{if(typeof q.y=="number")q.y-=dy;});DIS.push(D);DS.sel=DIS.length-1;DS.cest=0;window.ebDisClip=JSON.parse(JSON.stringify(D));salvaD();aggiornaDT();ridisegna();console.log("[EdgeValor] disegno incollato:",D.k);}
  function duplicaD(){copiaD();incollaD();}
  function grigliaSiNo(){const on=!(GS.gh||GS.gv);GS.gh=on;GS.gv=on;salvaGS();applicaGS();if(S.B[S.tf])ridisegna();console.log("[EdgeValor] griglia:",on?"si":"no");}
  function menuD(cx,cy){tecMenuChiudi();const m=document.createElement("div");m.className="vfc-tm";m.setAttribute("role","menu");
   const V=(a,k,n,sc)=>`<button type="button" role="menuitem" data-m="${a}">${ico(k)}<span>${n}</span>${sc?`<kbd>${sc}</kbd>`:""}</button>`,mac=/Mac|iP/.test(navigator.platform||"")?"⌘":"Ctrl+";
   m.innerHTML=`<b>${T("Disegno","Drawing")}</b>`+V("dup","dup",T("Duplica","Duplicate"),mac+"D")+V("cop","dup",T("Copia","Copy"),mac+"C")+V("via","cestino",T("Elimina","Delete"),EB_LANG=="en"?"Del":"Canc");
   W0.appendChild(m);const r=m.getBoundingClientRect();m.style.left=Math.max(6,Math.min(cx,innerWidth-r.width-6))+"px";m.style.top=Math.max(6,Math.min(cy,innerHeight-r.height-6))+"px";S.TM=m;
   m.addEventListener("contextmenu",e=>e.preventDefault());
   m.addEventListener("click",e=>{const b=e.target.closest("[data-m]");if(!b)return;e.stopPropagation();const a=b.dataset.m;tecMenuChiudi();
    if(a=="dup")duplicaD();else if(a=="cop")copiaD();else if(a=="via"&&DS.sel!=null)cancella();});
   const fuori=e=>{if(e.type=="keydown"){if(e.key=="Escape"){e.preventDefault();e.stopImmediatePropagation();tecMenuChiudi();}}else if(!m.contains(e.target))tecMenuChiudi();};
   ["pointerdown","wheel","keydown"].forEach(n=>addEventListener(n,fuori,true));addEventListener("resize",tecMenuChiudi);
   m._via=()=>{["pointerdown","wheel","keydown"].forEach(n=>removeEventListener(n,fuori,true));removeEventListener("resize",tecMenuChiudi);};}
  // gesti dei disegni: ascoltati PRIMA di quelli del grafico (fase di cattura); se il gesto e' un disegno il grafico
  //   non si sposta. Col cursore e nessun disegno toccato, tutto resta come prima (sposta, zoom, mirino).
  function dGiu(e){if(!SK||!S.v[S.tf]||G.W==null||e.button>0)return;const p=pos(e);
   // v9.444 anche nei riquadri sotto (RSI, MACD, COT...): il gesto si fa con la scala del riquadro toccato
   const Pa=p.x<=G.W-G.pr&&!(p.y>=G.pt&&p.y<=G.pt+G.PH)?paneA(p.y):null;
   if(p.x>G.W-G.pr||(!Pa&&(p.y>G.pt+G.PH||p.y<G.pt)))return;            // scale e spazi tra i riquadri: gesti normali
   if(Pa&&DS.tool!="cur"&&!DPANE.has(DS.tool))return;           // posizione, Fibonacci, misura, profilo, VWAP: solo sui prezzi
   if(Pa&&DS.tool!="cur")return conPane(Pa,()=>dGiu1(e,p,Pa));   // col cursore la presa (colpito) usa la scala di ogni disegno
   dGiu1(e,p,null);}
  function dGiu1(e,p,Pa){
   if(IDEA)return;                                                // v9.542 analisi pubblicata: disegni congelati, il tocco fa scorrere
   if(e.isPrimary===false)return;
   // v9.246 (Ya, 05/12/2026: "se clicco a qualche millimetro da un disegno deve prenderlo, non due clic") area di presa
   //   piu' larga: 10 px col mouse (prima 6), 22 px col dito (prima 14); il disegno piu' vicino vince
   const touch=e.pointerType!="mouse",tol=touch?22:10;
   if(touch&&!S.full&&DS.tool=="cur")return;                     // telefono fuori dallo schermo intero: il dito scorre la pagina
   if(DS.misura&&DS.tool=="cur"){DS.misura=null;DS.bozza=null;ridisegna();}
   const segna=D=>{if(Pa){D.pane=Pa.k;if(Pa.tid)D.pid=Pa.tid;}return D;};
   if(DS.tool!="cur"){const q=punto(p.x,p.y),n=NPUNTI[DS.tool];
    if(n==1&&POS.has(DS.tool)){fineDisegno(nuovaPos(DS.tool,q));}          // v9.165 posizione: pronta con un tocco
    else if(n==1){fineDisegno(segna({k:DS.tool,p:[q]}));DS.drag={i:DS.sel,man:0,id:e.pointerId,touch};}
    else if(DS.bozza&&DS.bozza.k==DS.tool){DS.bozza.p[1]=(DS.bozza.pane||null)==(Pa?Pa.k:null)?q:conD(DS.bozza,()=>punto(p.x,p.y))||q;const D=DS.bozza;DS.bozza=null;fineDisegno(D);}
    else{DS.bozza=segna({k:DS.tool,p:[q,q]});DS.drag={boz:true,x:p.x,y:p.y,id:e.pointerId,touch};ridisegna();}
    try{g.setPointerCapture(e.pointerId);}catch(_){}e.stopImmediatePropagation();e.preventDefault();return;}
   const c=colpito(p.x,p.y,tol);
   if(!c){if(DS.sel!=null){DS.sel=null;aggiornaDT();ridisegna();}return;}
   DS.sel=c.i;DS.cest=0;aggiornaDT();
   DS.drag={i:c.i,man:c.man,x:p.x,y:p.y,orig:DIS[c.i].p.map(q=>({...q})),id:e.pointerId,touch,mosso:false};
   try{g.setPointerCapture(e.pointerId);}catch(_){}e.stopImmediatePropagation();e.preventDefault();ridisegna();}
  function dMuovi(e){if(!SK||G.W==null)return;const p=pos(e);
   // v9.246 col mouse, passando su un disegno il cursore diventa la manina (pallino = presa): si sa prima di cliccare
   if(!DS.drag&&e.pointerType=="mouse"&&DS.tool=="cur"){const h=!DS.nasc&&p.x<=G.W-G.pr&&((p.y>=G.pt&&p.y<=G.pt+G.PH)||paneA(p.y))?colpito(p.x,p.y,10):null,
     cu=h?(h.man>=RETT0&&DIS[h.i]&&(DIS[h.i].k=="rett"||DIS[h.i].k=="cerchio")?conD(DIS[h.i],()=>rettMan(...DIS[h.i].p.map(q=>({x:t2x(q.t),y:p2y(q.y)})))[h.man-RETT0].cur):h.man>=0?"grab":"pointer"):"";if(g.style.cursor!==cu)g.style.cursor=cu;}
   if(DS.drag&&e.pointerId===DS.drag.id){const d=DS.drag;e.stopImmediatePropagation();e.preventDefault();
    if(d.boz){if(DS.bozza)conD(DS.bozza,()=>{DS.bozza.p[1]=punto(p.x,p.y);});ridisegna();return;}
    const D=DIS[d.i];if(!D)return;
    if(D.pane&&!G._pane){conD(D,()=>dTrascina(d,D,p));d.mosso=true;ridisegna();return;}   // v9.444 disegno di un riquadro
    dTrascina(d,D,p);d.mosso=true;ridisegna();return;}
   if(DS.bozza&&DS.bozza.k!="misura"&&e.pointerType=="mouse"){conD(DS.bozza,()=>{DS.bozza.p[1]=punto(p.x,p.y);});ridisegna();}}   // anteprima col mouse
  function dTrascina(d,D,p){   // v9.444 spostamento di un disegno (punti o tutto il disegno)
    // v9.465 (Ya, 18/12/2026: "quando si compra o si vende lo strumento si deve bloccare, l'entry resta quella... stop loss
    //   e take profit flessibili") posizione di Compra/Vendi: si muovono SOLO stop (1) e obiettivo (2). Lo stop puo' passare
    //   l'ingresso (pareggio, stop in profitto) fino al prezzo di adesso; l'obiettivo resta dal suo lato del prezzo di adesso.
    if(D.sim&&POS.has(D.k)){if(!(d.man==1||d.man==2)||!d.orig)return;const q=punto(p.x,p.y),dir=D.k=="lungo"?1:-1,E0=D.p[0].y,ora=prezzoOra(),eps=Math.abs(E0)*1e-4;
     if(d.man==1){const lim=ora!=null?ora:E0;D.p[1].y=dir>0?Math.min(q.y,lim-eps):Math.max(q.y,lim+eps);}
     else{const lim=ora!=null?(dir>0?Math.max(ora,E0):Math.min(ora,E0)):E0;D.p[2].y=dir>0?Math.max(q.y,lim+eps):Math.min(q.y,lim-eps);}
     return;}
    if(POS.has(D.k)&&d.man!=null&&d.man>=0&&d.orig){const q=punto(p.x,p.y),dir=D.k=="lungo"?1:-1,E0=D.p[0].y,eps=Math.abs(E0)*1e-4;
     // ingresso: si sposta (anche nel tempo); stop e obiettivo solo in verticale e sempre dal loro lato; bordo destro solo in orizzontale
     if(d.man==0){D.p[0]={t:q.t,y:q.y};const tm=i2t(t2i(q.t)+1);if(D.p[1].t<tm)D.p[1].t=D.p[2].t=tm;
      if(dir*(D.p[1].y-q.y)>=0)D.p[1].y=q.y-dir*Math.abs(d.orig[1].y-d.orig[0].y);if(dir*(D.p[2].y-q.y)<=0)D.p[2].y=q.y+dir*Math.abs(d.orig[2].y-d.orig[0].y);}
     else if(d.man==1)D.p[1].y=dir>0?Math.min(q.y,E0-eps):Math.max(q.y,E0+eps);
     else if(d.man==2)D.p[2].y=dir>0?Math.max(q.y,E0+eps):Math.min(q.y,E0-eps);
     else if(d.man==3){const t=Math.max(q.t,i2t(t2i(D.p[0].t)+1));D.p[1].t=D.p[2].t=t;}}
    else if((D.k=="rett"||D.k=="cerchio")&&d.man!=null&&d.man>=RETT0&&d.orig){            // v9.378 angolo: tempo e prezzo; lato: solo uno dei due
     const q=punto(p.x,p.y),h=rettMan({x:0,y:0},{x:1,y:1})[d.man-RETT0];
     if(h){if(h.xi!=null)D.p[h.xi]={...D.p[h.xi],t:q.t};if(h.yi!=null)D.p[h.yi]={...D.p[h.yi],y:q.y};}}
    else if(d.man!=null&&d.man>=0&&d.orig){D.p[d.man]=punto(p.x,p.y);}
    else if(d.orig){const di=(p.x-d.x)/G.cw,dp=-(p.y-d.y)/G.PH*(G.hi-G.lo);
     D.p=d.orig.map(q=>({t:D.k=="oriz"?q.t:i2t(Math.round(t2i(q.t)+di)),y:D.k=="vert"?q.y:q.y+dp}));}
    else if(d.man===0)D.p[0]=punto(p.x,p.y);}
  function dSu(e){if(!DS.drag||e.pointerId!==DS.drag.id)return;const d=DS.drag,p=pos(e);DS.drag=null;e.stopImmediatePropagation();
   if(d.boz&&DS.bozza){const mosso=Math.hypot(p.x-d.x,p.y-d.y)>(d.touch?12:6);
    if(mosso){const D=DS.bozza;DS.bozza=null;fineDisegno(D);}                 // tocca e trascina: fatto
    // altrimenti si aspetta il secondo tocco (la bozza resta, col mouse segue il puntatore)
    return;}
   salvaD();ridisegna();}
  g.addEventListener("pointerdown",dGiu,true);g.addEventListener("pointermove",dMuovi,true);
  g.addEventListener("pointerup",dSu,true);g.addEventListener("pointercancel",e=>{if(DS.drag&&e.pointerId===DS.drag.id){DS.drag=null;ridisegna();}},true);

  // v9.84 (Ya, 28/11/2026: "dopo un po' di zoom il grafico si blocca e si muove tutta la pagina") un dito alzato FUORI
  //   dal grafico non mandava "pointerup" al grafico: restava nell'elenco P come dito ancora appoggiato, e da li' ogni
  //   tocco diventava un finto zoom a due dita (pagina ferma, grafico bloccato fino al ricaricamento). Ora:
  //   1) il primo dito di un gesto nuovo (isPrimary) azzera l'elenco; 2) ogni dito e' "catturato" dal grafico, cosi'
  //   il rilascio arriva sempre; 3) quando sullo schermo non resta nessun dito (touchend su tutta la finestra) si azzera.
  g.addEventListener("pointerdown",e=>{if(!S.v[S.tf]||G.W==null)return;const p=pos(e);
   if(e.isPrimary&&P.size){P.clear();gesto=null;clearTimeout(S.tm);}
   if(e.pointerType!="mouse")try{g.setPointerCapture(e.pointerId);}catch(_){}
   P.set(e.pointerId,p);
   if(P.size==2){clearTimeout(S.tm);if(S.ci!=null)nascondi();const [a,b]=[...P.values()];gesto={tipo:"pinch",d:Math.hypot(a.x-b.x,a.y-b.y),cx:(a.x+b.x)/2};return;}
   // zona del tocco: scala dei prezzi (destra) = allunga in verticale; scala del tempo (sotto) = zoom orizzontale
   if(inRiga(p)){gesto={tipo:"riquadri",x:p.x,y:p.y,mosso:true,touch:e.pointerType!="mouse",id:e.pointerId,ph:G.panes[0].h,n:G.panes.length};
    try{g.setPointerCapture(e.pointerId);}catch(_){}e.preventDefault();return;}
   gesto={tipo:p.x>G.W-G.pr?"asse":p.y>G.H-G.pb?"tempo":"sposta",x:p.x,y:p.y,mosso:false,v:{...S.v[S.tf]},yz:S.yz,yo:S.yo,touch:e.pointerType!="mouse",id:e.pointerId,m0:{lo:G.lo,hi:G.hi}};
   // v8.88 DITO FERMO 0,35 s = MIRINO (come TradingView da telefono): poi trascinando si legge candela per candela
   if(gesto.touch&&gesto.tipo=="sposta"){const gg=gesto;clearTimeout(S.tm);
    S.tm=setTimeout(()=>{if(gesto===gg&&!gg.mosso){gg.tipo="mirino";gg.mosso=true;try{g.setPointerCapture(gg.id);}catch(_){}leggiCandela(gg.x,gg.y);}},350);}});
  // v8.88 un dito che resta dopo lo zoom a due dita continua a spostare (prima si bloccava fino al rilascio)
  const nuovoSposta=(id,p)=>{gesto={tipo:"sposta",x:p.x,y:p.y,mosso:true,v:{...S.v[S.tf]},yz:S.yz,yo:S.yo,touch:true,id};};
  g.addEventListener("pointermove",e=>{if(G.W==null)return;const p=pos(e);
   if(!P.has(e.pointerId)){if(e.pointerType=="mouse"){g.classList.toggle("vfc-rsz",!!inRiga(p));if(S.v[S.tf])leggiCandela(p.x,p.y);}return;}
   P.set(e.pointerId,p);if(!gesto)return;
   // v9.422 trascinando la riga in su i riquadri si allargano, in giu' si stringono (tutti della stessa altezza)
   if(gesto.tipo=="riquadri"){e.preventDefault();S.phU=Math.max(30,gesto.ph-(p.y-gesto.y)/gesto.n);ridisegna();return;}
   if(gesto.tipo=="pinch"&&P.size==2){const [a,b]=[...P.values()],dd=Math.hypot(a.x-b.x,a.y-b.y),cx=(a.x+b.x)/2,v=S.v[S.tf];
    // v9.587 due dita: allargano e spostano insieme, il punto toccato resta sotto le dita (prima il centro era fisso)
    if(v&&dd>10){const sh=(cx-gesto.cx)/G.PW*(v.i1-v.i0);v.i0-=sh;v.i1-=sh;zoom(gesto.d/dd,cx);gesto.d=dd;gesto.cx=cx;}return;}
   let dx=p.x-gesto.x,dy=p.y-gesto.y;
   if(gesto.tipo=="mirino"){leggiCandela(p.x,p.y);return;}
   if(!gesto.mosso){if(Math.hypot(dx,dy)<(gesto.touch?10:5))return;      // dito: 10 px di tolleranza = tocco preciso
    clearTimeout(S.tm);
    const vert=Math.abs(dy)>Math.abs(dx);
    // da telefono, fuori dallo schermo intero, un trascinamento verticale scorre la pagina (anche sulla scala dei prezzi)
    if(gesto.touch&&!S.full&&vert){P.delete(e.pointerId);gesto=null;return;}
    // sulla scala dei prezzi solo il gesto verticale allunga il grafico: in orizzontale si sposta come altrove;
    // sulla scala del tempo solo il gesto orizzontale fa lo zoom
    if(gesto.tipo=="asse"&&!vert)gesto.tipo="sposta";
    if(gesto.tipo=="tempo"&&vert)gesto.tipo="sposta";
    gesto.x=p.x;gesto.y=p.y;gesto.y0=p.y;gesto.m0={lo:G.lo,hi:G.hi};if(S.man)gesto.m0b={...S.man};   // si parte da qui: niente scatto iniziale
    gesto.mosso=true;dx=0;dy=0;try{g.setPointerCapture(e.pointerId);}catch(_){}}
   if(gesto.touch&&S.ci!=null)nascondi();                     // trascinando col dito la lettura si chiude
   // v9.178 fondatore, COME TRADINGVIEW: trascinare la scala dei prezzi la rende manuale (minimo e massimo fissi) e la
   //   allunga o la stringe attorno al centro; poi il grafico si sposta libero anche in verticale. "A" o doppio clic
   //   sulla scala = di nuovo automatica.
   if(gesto.tipo=="asse"&&ADM()){const c=(gesto.m0.lo+gesto.m0.hi)/2,h=(gesto.m0.hi-gesto.m0.lo)/2*Math.max(.05,Math.min(40,Math.exp(dy*.006)));
    S.man={lo:c-h,hi:c+h};ridisegna();return;}
   if(gesto.tipo=="asse"){S.yz=Math.max(.1,Math.min(20,gesto.yz*Math.exp(dy*.006)));ridisegna();return;}
   if(gesto.tipo=="tempo"){const v=S.v[S.tf],f=Math.exp(-dx*.006),dst=gesto.v.i1,n0=gesto.v.i1-gesto.v.i0;   // ancorato a destra
    v.i1=dst;v.i0=dst-n0*f;ridisegna();return;}
   const v=S.v[S.tf];v.i0=gesto.v.i0-dx/G.cw;v.i1=gesto.v.i1-dx/G.cw;
   if(ADM()&&(!gesto.touch||S.full)){                                  // v9.178 come TradingView: trascinando in verticale la scala diventa manuale
    if(!S.man&&Math.abs(p.y-gesto.y0)>6){S.man={...gesto.m0};gesto.m0b={...gesto.m0};}
    if(S.man&&gesto.m0b){const sh=dy*(gesto.m0b.hi-gesto.m0b.lo)/G.PH;S.man={lo:gesto.m0b.lo+sh,hi:gesto.m0b.hi+sh};}}
   else if(S.yz!=1||gesto.yo)S.yo=gesto.yo+dy*(G.hi-G.lo)/G.PH;        // scala manuale: si sposta anche in verticale
   ridisegna();if(e.pointerType=="mouse")leggiCandela(p.x,p.y);});
  const rilascio=e=>{const p=P.get(e.pointerId);P.delete(e.pointerId);clearTimeout(S.tm);
   if(gesto&&gesto.tipo=="riquadri"){try{localStorage.setItem("ebPanH",String(Math.round(S.phU)));}catch(_){}console.log("[EdgeValor] grafico: altezza riquadri",Math.round(G.panes&&G.panes[0]?G.panes[0].h:0));}
   if(gesto&&gesto.tipo=="sposta"&&!gesto.mosso&&p)leggiCandela(p.x);
   if(gesto&&gesto.tipo=="pinch"&&P.size==1){const [[id,q]]=[...P.entries()];nuovoSposta(id,q);return;}
   if(!P.size){gesto=null;if(S.ys)S.ys.anima=true;ridisegna();}};   // a gesto finito la scala finisce di adattarsi
  g.addEventListener("pointerup",rilascio);g.addEventListener("pointercancel",e=>{clearTimeout(S.tm);P.delete(e.pointerId);if(!P.size)gesto=null;});
  g.addEventListener("lostpointercapture",e=>{if(P.has(e.pointerId)&&e.pointerType!="mouse")rilascio(e);});
  const azzera=e=>{if(!g.isConnected){window.removeEventListener("touchend",azzera);window.removeEventListener("touchcancel",azzera);return;}
   if(e.touches&&e.touches.length)return;if(P.size||gesto){P.clear();gesto=null;clearTimeout(S.tm);if(S.ys)S.ys.anima=true;ridisegna();}};
  window.addEventListener("touchend",azzera,{passive:true});window.addEventListener("touchcancel",azzera,{passive:true});
  // iPhone: mentre il dito sposta o fa lo zoom, la pagina sotto non deve muoversi (touch-action da solo non basta su Safari)
  g.addEventListener("touchmove",e=>{if(gesto&&(gesto.mosso||gesto.tipo=="pinch"||gesto.tipo=="mirino"))e.preventDefault();},{passive:false});
  // niente menu del tocco lungo (copia/salva immagine) sul grafico
  g.addEventListener("contextmenu",e=>{if(gesto&&gesto.touch)e.preventDefault();});
  g.addEventListener("pointerleave",e=>{if(e.pointerType=="mouse"&&!P.size)nascondi();});
  // v9.425 un tocco in qualunque altro punto della pagina chiude la schedina dei conti (la E la riapre al clic)
  {const fuori=ev=>{if(!ec.isConnected){document.removeEventListener("pointerdown",fuori,true);return;}if(!ec.contains(ev.target))chiudiE();};
   document.addEventListener("pointerdown",fuori,true);}
  // v9.386 clic su una pallina della reazione: fumetto della notizia (cosa e' uscito, previsto, reazione)
  g.addEventListener("click",e=>{const Z=(G.rzp||[]).concat(G.eb||[]);if(!Z.length)return;const p=pos(e),q=Z.find(z=>p.x>=z.x0-3&&p.x<=z.x1+3&&p.y>=z.y0-4&&p.y<=z.y1+4);if(!q)return;
   e.stopPropagation();if(q.e.f=="conti"){mostraE(q);return;}const qq=new Date(q.e.t);   // i conti hanno solo il giorno (l'orario e' "prima dell'apertura" / "dopo la chiusura")
   mostraFl(`<b>${DATA.format(q.e.t)}${q.e.f=="conti"?"":` · ${String(qq.getHours()).padStart(2,"0")}:${String(qq.getMinutes()).padStart(2,"0")}`}</b>`+descr(q.e),(q.x0+q.x1)/2);});
  g.addEventListener("dblclick",e=>{const p=pos(e);
   if(inRiga(p)){S.phU=null;try{localStorage.removeItem("ebPanH");}catch(_){}ridisegna();return;}   // doppio clic sulla riga = altezza automatica
   if(p.x>G.W-G.pr){S.yz=1;S.yo=0;S.man=null;ridisegna();}});
  g.addEventListener("wheel",e=>{if(!S.v[S.tf]||G.W==null)return;e.preventDefault();const p=pos(e);
   // v9.383 (Ya, 13/12/2026: "come su TradingView") rotellina sulla scala dei prezzi: allunga o accorcia le candele in verticale
   //   (stessa regola del trascinamento sulla scala; doppio clic sulla scala = di nuovo automatica). Dal telefono resta il trascinamento.
   // v9.477 (Ya, 19/12/2026: "su TradingView la rotellina e' molto piu' veloce e sensibile") passo della rotellina quasi doppio:
   //   uno scatto (deltaY 100) = circa 30% (prima 16%), sia in orizzontale sia sulla scala dei prezzi. Il limite a 240 per
   //   evento evita i salti con le rotelline a scorrimento libero. RZ e' l'unico numero da toccare per regolarla.
   const RZ=.0026,dz=Math.max(-240,Math.min(240,e.deltaY));
   if(p.x>G.W-G.pr&&p.y<G.pt+G.PH&&Math.abs(e.deltaY)>=Math.abs(e.deltaX)){const f=Math.exp(dz*RZ);
    if(ADM()){const c=(G.lo+G.hi)/2,h=(G.hi-G.lo)/2*f;if(h>0&&isFinite(h)){S.man={lo:c-h,hi:c+h};}}
    else S.yz=Math.max(.1,Math.min(20,S.yz*f));
    ridisegna();return;}
   if(Math.abs(e.deltaX)>Math.abs(e.deltaY)){const v=S.v[S.tf],sh=e.deltaX/G.cw*.6;v.i0+=sh;v.i1+=sh;ridisegna();}
   else zoom(Math.exp(dz*RZ),p.x);},{passive:false});
  // v9.505 come TradingView: con l'ultima candela in vista i pulsanti + e - tengono fermo il bordo destro (l'ultima candela
  //   resta al suo posto e lo spazio vuoto non cresce); senza l'ultima candela in vista lo zoom resta sul centro
  W0.querySelectorAll("[data-z]").forEach(b=>b.onclick=e=>{e.stopPropagation();const v=S.v[S.tf],N=(S.B[S.tf]||[]).length;
   let px=null;if(v&&G.cw!=null&&N&&N-1>=v.i0&&N-1<=v.i1)px=G.pl+(N-.5-v.i0)*G.cw;zoom(b.dataset.z>0?.7:1/.7,px);});
  W0.querySelector("[data-r]").onclick=e=>{e.stopPropagation();if(!S.B[S.tf])return;S.yz=1;S.yo=0;S.ys=null;S.man=null;S.ci=null;S.v[S.tf]=vistaIniziale(S.tf);ridisegna();};

  // ---------- schermo intero (Esc, tasto indietro o lo stesso pulsante per uscire)
  const bf=W0.querySelector("[data-f]");
  // v9.218 (Ya, 05/12/2026 da iPhone: "tutto schiacciato sopra, spazio vuoto in giu'") su iPhone un elemento "fixed"
  //   dentro una zona che scorre (il corpo della scheda del grafico) resta chiuso li' dentro: la testata della scheda
  //   copriva la riga dei pulsanti e il grafico non arrivava in fondo. A schermo intero il grafico si sposta direttamente
  //   nel body (sopra tutto, a tutto schermo) e all'uscita torna al suo posto.
  function portale(on){if(on){if(W0._casa)return;W0._casa={p:W0.parentNode,n:W0.nextSibling};document.body.appendChild(W0);return;}
   const c=W0._casa;if(!c)return;W0._casa=null;
   if(c.p&&c.p.isConnected)c.p.insertBefore(W0,c.n&&c.n.parentNode==c.p?c.n:null);else W0.remove();}
  function stile(on){S.full=on;portale(on);W0.classList.toggle("vfc-full",on);document.documentElement.classList.toggle("vfcaperto",on);postoLB();
   requestAnimationFrame(()=>{try{W0._dtMetti&&W0._dtMetti();}catch(_){}});
   bf.innerHTML=ico(on?"esci":"full");bf.title=on?"Esci dallo schermo intero":"Schermo intero";bf.setAttribute("aria-label",bf.title);ridisegna();}
  const tasto=e=>{if(e.key=="Escape")esci(true);};
  const indietro=()=>esci(false);                     // tasto indietro del telefono/browser: la voce e' gia' tolta
  // v9.435 nella finestra separata (window.EB_FIN, 47a_finestra.js) il grafico resta sempre a tutta pagina
  // v9.437 (controllo visivo fallito dal 17/12 00:52) il commento qui sopra prima stava sulla stessa riga e "spegneva"
  //   il resto della funzione: uscendo dallo schermo intero il grafico non tornava nella scheda
  function esci(togliVoce){if(!S.full||window.EB_FIN)return;removeEventListener("keydown",tasto);removeEventListener("popstate",indietro);stile(false);
   if(togliVoce){try{if(history.state&&history.state.vfcFull)history.back();}catch(_){}}}
  W0._esciPieno=()=>esci(true);W0._chiudiPieno=()=>esci(false);   // v9.365 per il selettore dei mercati e per la pulizia degli orfani
  bf.onclick=e=>{e.stopPropagation();if(S.full){esci(true);return;}
   try{history.pushState({vfcFull:1},"");}catch(_){}addEventListener("keydown",tasto);addEventListener("popstate",indietro);stile(true);};
  // v9.435 APRI IN UNA FINESTRA (Ya, 16/12/2026: "doppi e tripli schermi: analizzare sul grafico e sbirciare sul terminale").
  //   Apre lo stesso terminale con ?finestra=<grafico>&tf=<timeframe> (47a_finestra.js): solo il grafico, a tutta pagina,
  //   con gli stessi indicatori (sono nel browser, "ebTec1") e lo stesso account. Da PC una finestra separata da spostare
  //   su un altro schermo, dal telefono una nuova scheda. Un grafico = una finestra (nome fisso: niente doppioni).
  // v9.475 PUBBLICA NELLA COMMUNITY (Ya, 19/12/2026: "il Pubblica dal proprio grafico passa il flusso alla Community"): stessa
  //   immagine di "Salva immagine" (disegni, indicatori e posizioni compresi) passata a 44d_idee.js, che apre la finestra con
  //   titolo, direzione e analisi. Il pulsante si vede solo con la Community accesa (classe eb-idee sulla pagina).
  {const bq=W0.querySelector("[data-pub]");if(bq)bq.onclick=e=>{e.stopPropagation();if(!window.ebIdee||!ebIdee.pubblica)return;
   salvaPNG((blob,nome)=>{const B=S.B[S.tf]||[],u=B[B.length-1];console.log("[EdgeValor] community: pubblica dal grafico",s[0],S.tf);
    // v9.532 st = stato del grafico (indicatori, disegni, fasce, impostazioni): la pagina dell'idea ridisegna l'analisi
    let st=null;try{st=pfDati();st.tf=S.tf;const v=S.v[S.tf];
     {const dd=DIS.filter(x=>!x.sim&&!x.idea);if(JSON.stringify(dd).length<150000)st.dis={s:s[0],d:dd};}   /* disegni dell'idea: limite piu' largo del profilo */
     if(v&&B.length)st.vista={tf:S.tf,t0:B[Math.max(0,Math.min(B.length-1,Math.floor(v.i0)))].t,t1:B[Math.max(0,Math.min(B.length-1,Math.ceil(v.i1)-1))].t};}
    catch(e){console.warn("[EdgeValor] community: stato del grafico non letto",e);}
    ebIdee.pubblica({blob,nome:String(nome||"").trim(),spec:(window.TV&&TV.spec)||"",sym:s[0],tf:S.tf,prezzo:u?u.c:null,st});},{oriz:1,idea:1});};}
  {const bp=W0.querySelector("[data-pop]");if(bp)bp.onclick=e=>{e.stopPropagation();
   const u=location.pathname+"?finestra="+encodeURIComponent(O.pop)+"&tf="+encodeURIComponent(S.tf)+(EB_LANG=="en"?"&lang=en":"");
   const pc=!matchMedia("(max-width:760px),(pointer:coarse)").matches,w=window.open(u,"ebfin_"+String(O.pop).replace(/\W/g,"_"),pc?"popup,width="+Math.min(1600,screen.availWidth-40)+",height="+Math.min(950,screen.availHeight-60):"");
   console.log("[EdgeValor] grafico aperto in una finestra:",O.pop,S.tf,w?"ok":"bloccata dal browser");
   if(!w){const m=document.createElement("div");m.className="vfc-popav";m.textContent=EB_LANG=="en"?"The browser blocked the window: allow pop-ups for edgevalor.com.":"Il browser ha bloccato la finestra: consenti i popup per edgevalor.com.";W0.appendChild(m);setTimeout(()=>m.remove(),5000);}};}
  // i clic dentro il grafico non devono chiudere la riga del segnale (13_verifica.js apre/chiude al clic sulla riga)
  W0.addEventListener("click",e=>e.stopPropagation());
  // v9.223 OROLOGIO del grafico: ora del dispositivo con i secondi + fuso, come TradingView (angolo in basso a destra)
  if(SK){const gwc=W0.querySelector(".vfc-gw");if(gwc){const ck=document.createElement("div");ck.className="vfc-clk";ck.setAttribute("aria-label","Ora e fuso orario del grafico");gwc.appendChild(ck);
    ck.setAttribute("role","button");ck.tabIndex=0;ck.title="Fuso orario";
    const OREC=()=>new Intl.DateTimeFormat("it-IT",{timeZone:fusoScelto()||undefined,hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"});
    let fmtC=OREC();
    const tic=()=>{if(!W0.isConnected){clearInterval(tk);return;}const n=Date.now();ck.innerHTML=`<b>${fmtC.format(n)}</b><span>${utcDi(scarto(fusoScelto(),n))}</span>`;};
    const tk=setInterval(tic,1000);tic();
    // v9.230 menu dei fusi (tocco sull'orologio): voce scelta evidenziata; sul telefono foglio in basso come il menu del "+"
    const chiudiF=()=>{const m=W0.querySelector(".vfc-fz");if(m)m.remove();document.removeEventListener("pointerdown",fuoriF,true);};
    const fuoriF=e=>{const m=W0.querySelector(".vfc-fz");if(m&&!m.contains(e.target)&&!ck.contains(e.target))chiudiF();};
    const apriF=()=>{if(W0.querySelector(".vfc-fz")){chiudiF();return;}const n=Date.now(),att=fusoScelto();
     const m=document.createElement("div");m.className="vfc-fz";m.setAttribute("role","menu");m.setAttribute("aria-label","Fuso orario");
     m.innerHTML=`<div class="vfc-fzt">Fuso orario</div>`+FUSI.map(([z,n0])=>`<button type="button" role="menuitemradio" aria-checked="${z==att}" data-fz="${z}" class="${z==att?"on":""}"><span>${esc(typeof T=="function"?T(n0):n0)}</span><em>${utcDi(scarto(z,n))}</em></button>`).join("");
     W0.appendChild(m);const on=m.querySelector(".on");if(on)on.scrollIntoView({block:"nearest"});
     m.onclick=e=>{const b=e.target.closest("[data-fz]");if(!b)return;e.stopPropagation();
      try{if(b.dataset.fz)localStorage.setItem("ebFuso",b.dataset.fz);else localStorage.removeItem("ebFuso");}catch(_){}
      formatiFuso();fmtC=OREC();tic();chiudiF();pfAuto();if(S.B[S.tf])ridisegna();
      try{dispatchEvent(new Event("eb-fuso"));}catch(_){}};
     setTimeout(()=>document.addEventListener("pointerdown",fuoriF,true),0);};
    ck.addEventListener("click",e=>{e.stopPropagation();apriF();});
    ck.addEventListener("keydown",e=>{if(e.key=="Enter"||e.key==" "){e.preventDefault();apriF();}});
    // un altro grafico ha cambiato il fuso: si allinea anche questo
    addEventListener("eb-fuso",()=>{if(!W0.isConnected)return;fmtC=OREC();tic();if(S.B[S.tf])ridisegna();});}}
  const ro=new ResizeObserver(()=>{ridisegna();try{W0._dtMetti&&W0._dtMetti();}catch(_){}});ro.observe(g);if(SK)ro.observe(box);   // v9.222 la barra resta dentro il grafico
  mostra(SK?"d":"h");
 }catch(e){console.warn("[EdgeValor] grafico",e);box.innerHTML="";try{window.ebErrore&&ebErrore("Grafico candele",e);}catch(_){}}};
 window.ebCandele.cache=cache;
 window.ebCandele.ini4h=ini4h;               // v9.230 DEBUG: inizio della candela a 4 ore (simbolo, ms)
 window.ebCandele.tutta=tutta;              // v9.799 tutta la storia di un mercato di confronto (la usa anche il laboratorio dell'agente per il dollaro)
 window.ebCandele.simbolo=simbolo;          // v9.55 la scheda chiede se abbiamo le candele di uno strumento
 // v9.169 ultimo valore del DXY per la "Lettura di oggi" (12_grafico.js): {e, hi, lo, g} | null
 window.ebCandele.dxy=()=>dxyDati().then(X=>{if(!X||!X.g.length)return null;
  // v9.179 p = percentile di oggi (0-100) rispetto ai 500 giorni prima: la ciambella della card Dollaro
  const pct=r=>{if(!r||r.e==null)return r;const n=X.e.length,st=X.e.slice(Math.max(50,n-501),n-1).filter(x=>x!=null);
   if(st.length>=120)r.p=Math.round(st.filter(x=>x<r.e).length/st.length*100);return r;};
  const L=LOKG()?dxyVivo(X):null;if(L)return pct(L);    // v9.172 valore di adesso
  const i=X.g.length-1;return pct({e:X.e[i],hi:X.hi[i],lo:X.lo[i],g:X.g[i]});});
}catch(e){console.warn("[EdgeValor] grafico",e);try{window.ebErrore&&ebErrore("Grafico: avvio del motore",e);}catch(_){}}})();   // v9.629 avvio fallito -> Registro anomalie
