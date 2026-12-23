/* ---------- 38b_onchain.js - v9.399 CIMA DELLA SCHEDA CRYPTO: 4 RIQUADRI + UN SOLO GRAFICO DI BITCOIN ----------
   PERCHE' (Ya, 14/12/2026): "troppo rumore, due grafici di Bitcoin duplicati: uno fatto bene" e "l'MVRV e gli altri
   indicatori li voglio vedere sul prezzo, come l'RSI o i colori sul prezzo: storicamente vedo ogni volta come si e'
   comportato il prezzo". Anteprima approvata ("spettacolare"), con filtri e indicatori SELEZIONABILI.
   Prima (v7.94-v9.398): bussola macro con il suo grafico, termometro con la linea del Fear & Greed, card on-chain con un
   altro grafico. Ora la bussola e il termometro non si disegnano piu' da soli (38_bussola_btc.js, BTC_UNICA) e tutto passa da qui.

   DATI (nessun numero scritto a mano):
     D.onchain (onchain.py, pubblico): {al, prezzo, mvrv, zona, gz, pr, nupl, mayer, puell, stat, halv,
               storia:[[data, prezzo, prezzo realizzato, MVRV, Mayer, Puell, prezzo/media 200 settimane] una settimana per punto dal 2011], vecchio}
     D.btcsent (btc_macro.sentimento, pubblico): {fng:{v, cl, d}, cot:{d, retail:{indice}, spec:{indice}}}
     D.btcmacro (btc_macro.py, PREMIUM): {punteggio, fattori, storico, serie:[[venerdi', prezzo, punteggio]], agg, dal}
     D.stag.BTC.mesi (Premium): stagionalita' del mese, solo nella (i) della bussola.

   DISEGNO:
     1) 4 riquadri con la lettura di oggi: ciclo on-chain (MVRV), bussola macro (Premium), sentiment, prossimo halving;
     2) UN grafico di Bitcoin (scala logaritmica, settimanale):
        - un solo selettore (v9.583): MVRV | NUPL | Puell | 200 settimane | Fattori macro (Premium); colora il prezzo e si vede sotto;
        - v9.400 ZOOM: rotellina (a schermo intero; fuori con Ctrl), due dita sul telefono, pulsanti + / - / reimposta;
          trascinando il prezzo ci si sposta nel tempo; la riga tra prezzo e indicatore si trascina per cambiare le altezze;
        - riquadro sotto come l'RSI: lo stesso indicatore del selettore, con le sue zone;
        - "Periodo": 4 anni | 10 anni | Dal 2011;
        - prezzo realizzato = linea gialla tratteggiata, halving = linee verticali, mirino con tutti i valori della settimana;
        - le scelte restano nel browser di chi guarda (localStorage, se c'e').
     3) una riga con la statistica della zona di oggi ("6 su 7"), solo se regge in 2011-2018 e 2019-oggi.
   Sotto resta la tabella "Principali criptovalute" (42_crypto.js), invariata.
   Testi IT/EN qui dentro (L(it,en)). Spiegazioni solo nelle (i).
   DEBUG: F12 -> Console -> D.onchain  oppure  ebOnchain.stato()  /  ebOnchain.disegna() */
try{(function(){const el=$("btc"),O=D.onchain,SE=D.btcsent,X=D.btcmacro;if(!el)return;
 const EN=EB_LANG=="en",L=(it,en)=>EN?en:it;
 console.log("[crypto cima] on-chain:",O?O.al+" MVRV "+O.mvrv:"assente","| sentiment:",SE?"si":"no","| bussola:",EB_PREMIUM&&X?X.punteggio+" su 3":"chiusa o assente");
 const gg=d=>d?d.slice(8,10)+"/"+d.slice(5,7)+"/"+d.slice(0,4):"";
 const dl=d=>new Date(d+"T12:00:00").toLocaleDateString(EB_LOC,{day:"numeric",month:"short",year:"numeric"});
 const pc=(v,d=1)=>(v>0?"+":v<0?"&minus;":"")+fx(Math.abs(v),d)+"%";
 const nn=(v,d=2)=>v==null?"n/d":(v<0?"&minus;":"")+fx(Math.abs(v),d);
 const usd=v=>fx(v,v<10?2:0)+"&nbsp;$";
 const info=(t)=>`<details class="info"><summary title="${L("Come si legge","How to read it")}" aria-label="${L("Come si legge","How to read it")}">i</summary><div>${t}</div></details>`;
 // ---------- colori (stessi del sito): verde = zona storicamente bassa (opportunita'), rosso = zona storicamente alta
 const C={v:"#4fd6a3",vc:"#9ccf7a",g:"#8a93a2",y:"#e9b44c",r:"#f2716b"};
 /* ---------- INDICATORI: zone [da, a, colore, nome]. Le soglie sono quelle classiche di ogni indicatore.
      MVRV: <1 sottovalutato, 1-2,4 neutro, 2,4-3,5 caro, >3,5 molto caro (le stesse di onchain.py: ZONE).
      NUPL (= 1 - 1/MVRV): <0 capitolazione, 0-0,25 speranza o paura, 0,25-0,5 ottimismo, 0,5-0,75 fiducia, >0,75 euforia.
      200 settimane (prezzo / media 1.400 giorni): <1 sotto la media, 1-2 neutro, 2-3 caro, >3 molto caro.
      Puell (ricavi minatori / media 1 anno): <0,8 ricavi bassi, 0,8-2,5 normali, >2,5 ricavi molto alti. */
 const IND={
  mvrv:{n:"MVRV",v:s=>s[3],max:5,lv:[1,2.4,3.5],z:[[-9,1,C.v,L("Sottovalutato","Undervalued")],[1,2.4,C.g,L("Neutro","Neutral")],[2.4,3.5,C.y,L("Caro","Expensive")],[3.5,99,C.r,L("Molto caro","Very expensive")]]},
  nupl:{n:"NUPL",v:s=>s[3]?1-1/s[3]:null,min:-.5,max:1,lv:[0,.25,.5,.75],z:[[-9,0,C.v,L("Capitolazione","Capitulation")],[0,.25,C.vc,L("Speranza o paura","Hope or fear")],[.25,.5,C.g,L("Ottimismo","Optimism")],[.5,.75,C.y,L("Fiducia","Belief")],[.75,9,C.r,L("Euforia","Euphoria")]]},
  // v9.583 al posto del Mayer (200 giorni), che nella verifica sui due periodi non distingue i momenti bassi
  w200:{n:L("Trend di lungo periodo","Long-term trend"),v:s=>s[6],max:5,lv:[1,2,3],z:[[-9,1,C.v,L("Sotto la media","Below average")],[1,2,C.g,L("Neutro","Neutral")],[2,3,C.y,L("Caro","Expensive")],[3,99,C.r,L("Molto caro","Very expensive")]]},
  puell:{n:"Puell Multiple",v:s=>s[5],max:5,lv:[.8,2.5],z:[[-9,.8,C.v,L("Ricavi minatori bassi","Low miner revenue")],[.8,2.5,C.g,L("Normali","Normal")],[2.5,99,C.r,L("Ricavi molto alti","Very high revenue")]]}};
 const zonaDi=(k,v)=>v==null?null:IND[k].z.find(z=>v>=z[0]&&v<z[1])||IND[k].z[IND[k].z.length-1];
 // bussola: punteggio della settimana (dato del venerdi' piu' vicino gia' passato), solo Premium e solo dove c'e'
 const BMS=(EB_PREMIUM&&X&&X.serie)||[],BCOL=[C.r,C.y,C.vc,C.v],BPAR=[L("Sfavorevole","Unfavourable"),L("Poco favorevole","Slightly favourable"),L("Favorevole","Favourable"),L("Molto favorevole","Very favourable")];   /* v9.459 (Ya: "vento contrario non e' professionale") */
 const bmDi=d=>{if(!BMS.length||d<BMS[0][0])return null;let lo=0,hi=BMS.length-1;while(lo<hi){const m=(lo+hi+1)>>1;if(BMS[m][0]<=d)lo=m;else hi=m-1;}return BMS[lo][2];};
 // ---------- scelte di chi guarda (ricordate nel browser, se si puo')
 const CH="ebBtcGraf";let ST={col:"mvrv",per:10,h2:.27};   // v9.583 (Ya, 23/12/2026) una scelta sola: l'indicatore colora il prezzo e si legge nel riquadro sotto
 //   // h2 = quota d'altezza del pannello sotto
 let Z={a:0,b:1},YS={k:1,o:0},YA=null,legK="";                             // finestra di zoom (0-1 del periodo), scala del prezzo, scala automatica disegnata
 try{Object.assign(ST,JSON.parse(localStorage.getItem(CH)||"{}"));}catch(e){}
 delete ST.sot;
 // fattori macro nel riquadro sotto: punteggio 0-3 della settimana, stessi colori del prezzo
 IND.bm={n:L("Fattori macro","Macro factors"),v:s=>bmDi(s[0]),min:-.25,max:3.25,lv:[0,1,2,3],z:[[-9,.5,BCOL[0],"0"],[.5,1.5,BCOL[1],"1"],[1.5,2.5,BCOL[2],"2"],[2.5,9,BCOL[3],"3"]]};
 if(!IND[ST.col]||(ST.col=="bm"&&!BMS.length))ST.col="mvrv";
 const salva=()=>{try{localStorage.setItem(CH,JSON.stringify(ST));}catch(e){}};

 // ================= 1) QUATTRO RIQUADRI =================
 const tile=(tit,val,col,par,sub,inf,extra="")=>`<div class="octl">${extra}<small><span class="octt">${tit}</span>${inf||""}</small><div class="ocvr"><b style="color:${col}">${val}</b><span style="--c:${col}">${par}</span></div></div>`;
 let T1="",T2="",T3="",T4="";
 if(O&&O.mvrv!=null){const z=zonaDi("mvrv",O.mvrv),nz=zonaDi("nupl",O.nupl);
  T1=tile(L("Ciclo on-chain (MVRV)","On-chain cycle (MVRV)"),nn(O.mvrv),z[2],z[3],(O.gz>1?L(`da ${O.gz} giorni`,`for ${O.gz} days`)+" &middot; ":"")+"NUPL "+nz[3].toLowerCase(),
   info(L(`${O.gz>1?`In zona &laquo;${z[3].toLowerCase()}&raquo; da ${O.gz} giorni. `:""}<b>MVRV</b> (Market Value to Realized Value): valore di mercato di Bitcoin diviso per il valore realizzato (ogni moneta contata al prezzo del suo ultimo spostamento). Sotto 1 il prezzo (${usd(O.prezzo)}) &egrave; sotto il costo medio della rete (${usd(O.pr)}). <b>NUPL</b> (Net Unrealized Profit/Loss) ${nn(O.nupl)}: guadagno o perdita non ancora incassata della rete. Mayer ${nn(O.mayer)}, Puell ${nn(O.puell)}. Dati del ${gg(O.al)}.`,
    `${O.gz>1?`In the "${z[3].toLowerCase()}" zone for ${O.gz} days. `:""}<b>MVRV</b> (Market Value to Realized Value): Bitcoin's market value divided by its realized value (each coin counted at the price it last moved). Below 1 the price (${usd(O.prezzo)}) is under the network's average cost (${usd(O.pr)}). <b>NUPL</b> ${nn(O.nupl)}: the network's unrealized profit or loss. Mayer ${nn(O.mayer)}, Puell ${nn(O.puell)}. Data of ${gg(O.al)}.`)));}
 if(EB_PREMIUM&&X&&X.fattori){const P=X.punteggio,sf=X.fattori.filter(f=>!f.fav).length;
  const fat=X.fattori.map(f=>`${esc(f.nome)} ${f.v3==null?"n/d":f.unita=="pt"?nn(f.v3)+" pt":pc(f.v3)} (${f.fav?L("favorevole","favourable"):L("sfavorevole","unfavourable")})`).join("; ");
  const St=(D.stag||{}).BTC,M=St&&St.mesi,mi=+new Intl.DateTimeFormat("en",{timeZone:"Europe/Rome",month:"numeric"}).format(new Date())-1,sm=M&&M[mi];
  const Sx=(X.storico||{})[String(P)];
  T2=tile(L("Fattori macro","Macro factors"),`${P} ${L("su","of")} 3`,BCOL[P],BPAR[P],L(`${sf} fattori sfavorevoli`,`${sf} unfavourable factors`),
   info(L(`Tre fattori macro degli ultimi 3 mesi, un punto ciascuno se favorevole: ${fat}.${Sx&&Sx.n?` Dal ${X.dal}, con ${P} su 3, il mese dopo Bitcoin &egrave; salito nel ${Sx.pos}% dei mesi (media ${pc(Sx.media)}).`:""}${sm&&sm.n?` Stagionalit&agrave; del mese: mediana ${pc(sm.med)}, in rialzo ${sm.su} anni su ${sm.n}.`:""} Dati al ${gg(X.agg)}.`,
    `Three macro factors over the last 3 months, one point each if favourable: ${fat}.${Sx&&Sx.n?` Since ${X.dal}, with ${P} of 3, Bitcoin rose the following month in ${Sx.pos}% of months (average ${pc(Sx.media)}).`:""}${sm&&sm.n?` Seasonality of the month: median ${pc(sm.med)}, up ${sm.su} years of ${sm.n}.`:""} Data as of ${gg(X.agg)}.`)));}
 else T2=`<div class="octl ocpr"><small><span class="octt">${L("Fattori macro","Macro factors")}</span><i class="oclk">PREMIUM</i></small><b>${LUCCHETTO}</b><span>${L("Tre fattori macro e la storia dal 2011","Three macro factors and history since 2011")}</span><button type="button" class="ocpb" data-premium>${L("Passa a Premium","Go Premium")}</button></div>`;
 if(SE&&(SE.fng||SE.cot)){const F=SE.fng,Co=SE.cot,fc=v=>v<25?C.r:v<45?C.y:v<=55?C.g:v<=75?C.vc:C.v;
  const cot=Co&&Co.spec&&Co.spec.indice!=null?L(`grandi speculatori CME ${Co.spec.indice}/100`,`CME large speculators ${Co.spec.indice}/100`):"";
  T3=F?tile(L("Sentiment","Sentiment"),F.v,fc(F.v),esc(EN?({"Paura estrema":"Extreme fear","Paura":"Fear","Neutro":"Neutral","Avidità":"Greed","Avidità estrema":"Extreme greed"}[F.cl]||F.cl||""):(F.cl||"")),cot,
   info(L(`<b>Fear &amp; Greed</b>: umore del mercato crypto da 0 (paura estrema) a 100 (avidit&agrave; estrema), dato del ${gg(F.d)}.${Co?` <b>Futures CME</b>: piccoli trader ${(Co.retail||{}).indice??"n/d"}/100, grandi speculatori ${(Co.spec||{}).indice??"n/d"}/100 (posizione rispetto all'ultimo anno, report del ${gg(Co.d)}).`:""} &Egrave; contesto: da solo non ha anticipato Bitcoin in modo stabile.`,
    `<b>Fear &amp; Greed</b>: crypto market mood from 0 (extreme fear) to 100 (extreme greed), data of ${gg(F.d)}.${Co?` <b>CME futures</b>: small traders ${(Co.retail||{}).indice??"n/a"}/100, large speculators ${(Co.spec||{}).indice??"n/a"}/100 (position versus the last year, report of ${gg(Co.d)}).`:""} It is context: on its own it has not anticipated Bitcoin consistently.`))):"";}
 const H=O&&O.halv;
 if(H){const dec=v=>{let d=0;while(d<8&&Math.abs(v*10**d-Math.round(v*10**d))>1e-9)d++;return d;};
  T4=tile(L("Prossimo halving","Next halving"),"~"+dl(H.data),"var(--acc)",L(`ciclo ${H.ciclo}%`,`cycle ${H.ciclo}%`),L(`${fx(H.manca,0)} blocchi mancanti`,`${fx(H.manca,0)} blocks to go`),
   info(L(`<b>Halving</b>: ogni 210.000 blocchi (circa 4 anni) la ricompensa per ogni blocco si dimezza: da ${fx(H.premio,dec(H.premio))} a ${fx(H.dopo,dec(H.dopo))} BTC, nuove monete al giorno da ~${fx(Math.round(H.bpd*H.premio),0)} a ~${fx(Math.round(H.bpd*H.dopo),0)}. Rallenta l'emissione: il totale non superer&agrave; mai 21 milioni (gi&agrave; emesso il ${fx(H.emesse||0,1)}%). &Egrave; scritto nelle regole della rete e avviene in automatico. Data stimata dalla velocit&agrave; dei blocchi degli ultimi 30 giorni. Ultimo halving: ${gg(H.ult)}.`,
    `<b>Halving</b>: every 210,000 blocks (about 4 years) the reward per block is cut in half: from ${fx(H.premio,dec(H.premio))} to ${fx(H.dopo,dec(H.dopo))} BTC, new coins per day from ~${fx(Math.round(H.bpd*H.premio),0)} to ~${fx(Math.round(H.bpd*H.dopo),0)}. It slows issuance: the total will never exceed 21 million (${fx(H.emesse||0,1)}% already issued). It is written into the network's rules and happens automatically. Date estimated from the block pace of the last 30 days. Last halving: ${gg(H.ult)}.`)),
   `<u class="occic" style="--w:${Math.max(2,Math.min(100,H.ciclo))}%"></u>`);}
 const tiles=[T1,T2,T3,T4].filter(Boolean).join("");

 // ================= 2) GRAFICO UNICO =================
 const S=(O&&O.storia)||[];
 const seg=(id,lab,opz,v)=>`<div class="ocgrp"><div class="ocseg" data-k="${id}" role="group" aria-label="${lab}">${opz.map(([k,t,lock])=>`<button type="button" data-v="${k}" class="${String(k)==String(v)?"on":""}${lock?" lk":""}" aria-pressed="${String(k)==String(v)}"${lock?` title="${L("Solo Premium","Premium only")}"`:""}>${t}${lock?` <i class="oclk">PREMIUM</i>`:""}</button>`).join("")}</div></div>`;
 const grafico=S.length>20?`<h2>${L("Analisi on-chain di Bitcoin","Bitcoin on-chain analysis")} ${info(L(
   "<b>MVRV</b> (Market Value to Realized Value): prezzo diviso per il costo medio pagato da chi possiede Bitcoin. Serve a capire se &egrave; caro o sottovalutato: sotto 1 il prezzo &egrave; inferiore a quel costo.<br><br><b>NUPL</b> (Net Unrealized Profit/Loss): guadagno o perdita di chi non ha ancora venduto. Serve a leggere la fase del mercato, dalla capitolazione all'euforia. Usa lo stesso dato dell'MVRV: insieme non sono due conferme.<br><br><b>Puell</b> (Puell Multiple): ricavi giornalieri dei minatori divisi per la media di un anno. Serve a vedere quando i minatori guadagnano poco o molto rispetto al solito.<br><br><b>Trend</b> (200-Week Moving Average): prezzo diviso per la sua media di 200 settimane, quasi 4 anni. Serve a vedere quanto il prezzo &egrave; lontano dalla tendenza di lungo periodo: sotto 1 &egrave; sotto la media.<br><br><b>Macro</b> (fattori macro): condizioni finanziarie, dollaro e credito high yield. Serve a capire se l'economia &egrave; favorevole a Bitcoin: un punto per ogni fattore favorevole, da 0 a 3.<br><br><b>Linea tratteggiata</b>: prezzo realizzato, il costo medio della rete.",
   "<b>MVRV</b> (Market Value to Realized Value): price divided by the average cost paid by Bitcoin holders. It shows whether Bitcoin is expensive or undervalued: below 1 the price is under that cost.<br><br><b>NUPL</b> (Net Unrealized Profit/Loss): profit or loss of those who have not sold yet. It shows the market phase, from capitulation to euphoria. It uses the same data as MVRV: together they are not two confirmations.<br><br><b>Puell</b> (Puell Multiple): miners' daily revenue divided by its one-year average. It shows when miners earn little or a lot compared with usual.<br><br><b>Trend</b> (200-Week Moving Average): price divided by its 200-week average, nearly 4 years. It shows how far the price is from its long-term trend: below 1 it is under the average.<br><br><b>Macro</b> (macro factors): financial conditions, the dollar and high-yield credit. It shows whether the economy favours Bitcoin: one point for each favourable factor, from 0 to 3.<br><br><b>Dashed line</b>: realized price, the network's average cost."))}</h2>
  <div class="occard"><div class="ocbar2">
   ${seg("col",L("Indicatore","Indicator"),[["mvrv","MVRV"],["nupl","NUPL"],["puell","Puell"],["w200","Trend"],["bm","Macro",!BMS.length]],ST.col)}
   ${seg("per",L("Periodo","Period"),[[4,L("4 anni","4 years")],[10,L("10 anni","10 years")],[99,L("Dal 2011","Since 2011")]],ST.per)}</div><button type="button" class="ocfs" aria-pressed="false" title="${L("Schermo intero","Full screen")}" aria-label="${L("Schermo intero","Full screen")}"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="ocfa" d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/><path class="ocfb" d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg></button>
   <div class="ocleg"></div><div class="ocgw"><div class="ocsvg"></div><div class="ochit"></div><div class="octip" hidden></div><div class="ocmis" hidden></div>
    <div class="oczm" role="group" aria-label="Zoom"><button type="button" data-z="-" title="${L("Riduci","Zoom out")}" aria-label="${L("Riduci","Zoom out")}">&minus;</button><button type="button" data-z="+" title="${L("Ingrandisci","Zoom in")}" aria-label="${L("Ingrandisci","Zoom in")}">+</button><button type="button" data-z="r" class="ocrul" aria-pressed="false" title="${L("Righello: trascina da A a B","Ruler: drag from A to B")}" aria-label="${L("Righello","Ruler")}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 15.5 15.5 3 21 8.5 8.5 21z"/><path d="M7 11.5l2 2M10 8.5l2 2M13 5.5l2 2M4.5 14l1.5 1.5"/></svg></button><button type="button" data-z="0" class="oczr" title="${L("Reimposta","Reset")}" aria-label="${L("Reimposta lo zoom","Reset zoom")}" hidden>&#8634;</button></div></div></div>`:"";
 // ================= 3) STATISTICA DELLA ZONA DI OGGI =================
 const St=O&&O.stat,ZN=[L("sottovalutato (MVRV sotto 1)","undervalued (MVRV below 1)"),"",L("caro (MVRV 2,4-3,5)","expensive (MVRV 2.4-3.5)"),L("molto caro (MVRV sopra 3,5)","very expensive (MVRV above 3.5)")];
 const stat=St?`<div class="ocstat" style="--zc:${IND.mvrv.z[St.zona][2]}"><b>${St.su} ${L("su","of")} ${St.n}</b><span>${L(
   `volte dal ${St.dal}, con il prezzo in zona ${ZN[St.zona]}, dopo 12 mesi il prezzo era pi&ugrave; alto. Mediana ${pc(St.med,0)}, ribasso massimo nei 12 mesi ${pc(St.dd,0)}.`,
   `times since ${St.dal}, with the price in the ${ZN[St.zona]} zone, the price was higher 12 months later. Median ${pc(St.med,0)}, largest decline within the 12 months ${pc(St.dd,0)}.`)}</span></div>`:"";
 if(!tiles&&!grafico){console.log("[crypto cima] nessun dato: niente da disegnare");return;}
 const box=document.createElement("div");box.className="ocsez";
 box.innerHTML=`${tiles?`<div class="octiles">${tiles}</div>`:""}${grafico}${stat}${O&&O.vecchio?`<p class="small ocpie">${L("Dati on-chain: ultimo calcolo valido del","On-chain data: last valid calculation of")} ${gg(O.al)}.</p>`:""}`;
 // in cima alla scheda: la tabella delle criptovalute (42_crypto.js) si aggiunge dopo, sotto
 el.prepend(box);
 if(!grafico)return;

 // ---------- disegno del grafico
 // v9.400 strato trasparente sopra il grafico che riceve mouse e dita: il disegno si rifà a ogni zoom e un dito
 //   rimasto su un elemento cancellato non manderebbe piu' i movimenti (zoom a due dita e riga trascinata si fermavano)
 const card=box.querySelector(".occard"),sv=box.querySelector(".ocsvg"),hit=box.querySelector(".ochit"),tip=box.querySelector(".octip"),leg=box.querySelector(".ocleg");let G=null;
 function colore(s){const z=zonaDi(ST.col,IND[ST.col].v(s));return z?z[2]:"#4d5563";}   // v9.587 indicatore non ancora calcolabile: grigio spento, non "Neutro"
 function disegna(){const W=Math.max(240,sv.clientWidth||600),mob=W<600,FULL=card.classList.contains("ocfull"),GAP=14,B=22,Lm=4,R=46,T=8;
  // a schermo intero il grafico prende tutta l'altezza libera sotto i comandi (il pannello sotto cresce un po')
  //   v9.400 l'altezza totale si divide tra prezzo e pannello sotto secondo ST.h2 (si cambia trascinando la riga tra i due)
  const TA=FULL?Math.max(260,Math.round(innerHeight-(sv.getBoundingClientRect().top-card.getBoundingClientRect().top)-GAP-B-20)):mob?322:412,
        H2=Math.round(TA*Math.max(.15,Math.min(.6,ST.h2||.27))),H1=TA-H2,HT=H1+GAP+H2+B;
  const fine=S[S.length-1][0],da=ST.per==99?"0000":String(+fine.slice(0,4)-ST.per)+fine.slice(4);
  const Dall=S.filter(s=>s[0]>=da),NA=Dall.length;if(NA<5)return;
  // finestra di zoom: almeno 12 settimane
  //   v9.587 la finestra puo' iniziare a meta' settimana (fa..fb): si disegna una settimana in piu' per lato e si taglia
  const fa=Z.a*(NA-1),fb=Math.max(fa+1,Z.b*(NA-1)),i0=Math.max(0,Math.floor(fa)),i1=Math.min(NA-1,Math.ceil(fb));
  const Dd=Dall.slice(i0,i1+1),N=Dd.length;zr.hidden=!ingrandito();
  const lg=Math.log10,pv=Dd.flatMap(s=>[s[1],s[2]]).filter(v=>v>0),lo0=lg(Math.min(...pv))-.05,hi0=lg(Math.max(...pv))+.05;
  // scala automatica del prezzo: durante un gesto raggiunge il nuovo minimo e massimo un po' per fotogramma, senza scatti
  const muove=!!(pz||un||anim||tr);if(!YA||!muove&&!YA.va){YA={lo:lo0,hi:hi0};}
  else{const e=.22;YA.lo+=(lo0-YA.lo)*e;YA.hi+=(hi0-YA.hi)*e;YA.va=Math.abs(lo0-YA.lo)+Math.abs(hi0-YA.hi)>.004;if(YA.va)chiedi();else{YA.lo=lo0;YA.hi=hi0;}}
  const cm=(YA.lo+YA.hi)/2+YS.o,sm=(YA.hi-YA.lo)/2/YS.k,lo=cm-sm,hi=cm+sm;
  const Xx=i=>Lm+(i+i0-fa)/(fb-fa)*(W-Lm-R),Y=p=>T+(hi-lg(p))/(hi-lo)*(H1-T);let g="";
  // griglia logaritmica: 1, 2, 5 per ogni potenza di 10 (sul telefono solo 1 e 5 se le righe sono troppe)
  const molte=hi-lo>3,fitte=hi-lo<.45,dentro=x=>x>=Lm-1&&x<=W-R+1;
  for(let e=Math.floor(lo);e<=Math.ceil(hi);e++)for(const m of (molte?[1]:fitte?[1,1.2,1.5,2,2.5,3,4,5,6,7,8,9]:hi-lo<.9?[1,1.5,2,3,5,7]:mob?[1,2,5]:[1,2,3,5])){const p=m*10**e;if(lg(p)<lo||lg(p)>hi)continue;
   const lab=p>=1000?fx(p/1000,Math.round(p/100)%10?1:0)+"k":fx(p,p<1||m%1&&p<10?1:0);
   g+=`<line x1="${Lm}" x2="${W-R}" y1="${Y(p).toFixed(1)}" y2="${Y(p).toFixed(1)}" class="ocgl"/><text x="${W-R+5}" y="${(Y(p)+4).toFixed(1)}" class="octx">${lab}</text>`;}
  // halving
  for(const h of (H&&H.storia)||[]){const i=Dd.findIndex(s=>s[0]>=h);if(i>0&&dentro(Xx(i)))g+=`<line x1="${Xx(i).toFixed(1)}" x2="${Xx(i).toFixed(1)}" y1="${T}" y2="${H1+GAP+H2}" class="ochl"/><text x="${(Xx(i)+4).toFixed(1)}" y="${H1-6}" class="ochx">halving</text>`;}   // v9.587 scritta in basso: in alto finiva sotto i pulsanti
  g+=`<g clip-path="url(#occlP)">`;
  // prezzo realizzato
  g+=`<path d="${Dd.map((s,i)=>(i?"L":"M")+Xx(i).toFixed(1)+" "+Y(s[2]).toFixed(1)).join("")}" class="ocrp"/>`;
  // prezzo colorato: un tratto per ogni gruppo di settimane con lo stesso colore
  let pts=[],c0=colore(Dd[0]);for(let i=0;i<N;i++){const c=colore(Dd[i]);pts.push(Xx(i).toFixed(1)+" "+Y(Dd[i][1]).toFixed(1));
   if(c!=c0||i==N-1){g+=`<path d="M${pts.join("L")}" fill="none" stroke="${c0}" stroke-width="2" stroke-linejoin="round"/>`;pts=[pts[pts.length-1]];c0=c;}}
  g+="</g>";
  // pannello sotto: indicatore con le zone (come l'RSI)
  const I=IND[ST.col],mn=I.min||0,y0=H1+GAP,Y2=v=>y0+(1-(Math.max(mn,Math.min(v,I.max))-mn)/(I.max-mn))*H2;
  g+=`<rect x="${Lm}" y="${y0}" width="${W-Lm-R}" height="${H2}" class="ocpan"/>`;
  for(const [a,b,c] of I.z)if(c!=C.g)g+=`<rect x="${Lm}" y="${Y2(Math.min(b,I.max)).toFixed(1)}" width="${W-Lm-R}" height="${Math.max(0,Y2(Math.max(a,mn))-Y2(Math.min(b,I.max))).toFixed(1)}" fill="${c}" opacity=".10"/>`;
  for(const v of I.lv)g+=`<line x1="${Lm}" x2="${W-R}" y1="${Y2(v).toFixed(1)}" y2="${Y2(v).toFixed(1)}" class="oclv"/><text x="${W-R+5}" y="${(Y2(v)+4).toFixed(1)}" class="octx">${(v<0?"−":"")+fx(Math.abs(v),v%1?(v*10%1?2:1):0)}</text>`;
  const pi=Dd.map((s,i)=>{const v=I.v(s);return v==null?null:Xx(i).toFixed(1)+" "+Y2(v).toFixed(1);}).filter(Boolean);
  g+=`<path d="M${pi.join("L")}" class="ocil" clip-path="url(#occlI)"/><rect x="${Lm+4}" y="${y0+4}" width="${I.n.length*6.6+10}" height="17" rx="5" class="ocpan"/><text x="${Lm+9}" y="${y0+16}" class="ocin">${I.n}</text>`;
  // asse del tempo: anni; con lo zoom sotto i 2 anni (circa 104 settimane) anche i mesi (trimestri sul telefono)
  const orlo=x=>x>=Lm+12&&x<=W-R-4;
  if(N>104){let ua="";const passo=N>420?(mob?3:2):N>200&&mob?2:1;Dd.forEach((s,i)=>{const a=s[0].slice(0,4);if(a!=ua&&i>0&&orlo(Xx(i))&&+a%passo==0)g+=`<text x="${Xx(i).toFixed(1)}" y="${HT-6}" class="octx" text-anchor="middle">${a}</text>`;ua=a;});}
  else{let um="";const pm=N>52||mob?3:1;Dd.forEach((s,i)=>{const m=s[0].slice(0,7);if(m!=um&&i>0&&orlo(Xx(i))&&(+m.slice(5)-1)%pm==0){const t=new Date(s[0]+"T12:00:00").toLocaleDateString(EB_LOC,{month:"short"})+(m.slice(5)=="01"||i<6?" "+m.slice(2,4):"");
    g+=`<text x="${Xx(i).toFixed(1)}" y="${HT-6}" class="octx" text-anchor="middle">${t}</text>`;}um=m;});}
  // v9.421 RIGHELLO: fascia da A a B, linee verticali e punti sul prezzo (i numeri nel riquadro .ocmis)
  if(MR.a&&MR.b&&MR.a!=MR.b){const [da_,db_]=MR.a<MR.b?[MR.a,MR.b]:[MR.b,MR.a],ia=Dd.findIndex(s=>s[0]>=da_),ibx=Dd.findIndex(s=>s[0]>db_),ib=ibx<0?N-1:ibx-1;
   if(ia>=0&&ib>=ia){const m=misura(da_,db_),col=m&&m.v>=0?C.v:C.r,xa=Xx(ia),xb=Xx(ib);
    g+=`<rect x="${xa.toFixed(1)}" y="${T}" width="${Math.max(1,xb-xa).toFixed(1)}" height="${H1-T}" fill="${col}" opacity=".10"/>`+
     `<line x1="${xa.toFixed(1)}" x2="${xa.toFixed(1)}" y1="${T}" y2="${H1}" class="ocmisl"/><line x1="${xb.toFixed(1)}" x2="${xb.toFixed(1)}" y1="${T}" y2="${H1}" class="ocmisl"/>`;
    if(m&&Dd[ia][0]==m.a[0])g+=`<circle cx="${xa.toFixed(1)}" cy="${Y(m.a[1]).toFixed(1)}" r="4.5" class="ocmisp"/><text x="${(xa+7).toFixed(1)}" y="${(Y(m.a[1])-7).toFixed(1)}" class="ocmisx">A</text>`;
    if(m&&Dd[ib][0]==m.b[0])g+=`<circle cx="${xb.toFixed(1)}" cy="${Y(m.b[1]).toFixed(1)}" r="4.5" class="ocmisp" style="stroke:${col}"/><text x="${(xb+7).toFixed(1)}" y="${(Y(m.b[1])-7).toFixed(1)}" class="ocmisx">B</text>`;
    if(m&&m.dd<0){const ip=Dd.findIndex(s=>s[0]==m.pk[0]),it=Dd.findIndex(s=>s[0]==m.tr[0]);   // drawdown massimo: tratteggio dal massimo al minimo
     if(ip>=0&&it>=0)g+=`<line x1="${Xx(ip).toFixed(1)}" y1="${Y(m.pk[1]).toFixed(1)}" x2="${Xx(it).toFixed(1)}" y2="${Y(m.tr[1]).toFixed(1)}" class="ocmisd"/>`;}}}
  // riga tra prezzo e pannello sotto: si trascina per cambiare le altezze
  g+=`<rect class="ocspl" x="${Lm}" y="${H1+1}" width="${W-Lm-R}" height="${GAP-2}"/><line class="ocspg" x1="${(W-R)/2-14}" x2="${(W-R)/2+14}" y1="${H1+GAP/2}" y2="${H1+GAP/2}"/>`;
  g+=`<line class="ocmir" x1="0" x2="0" y1="${T}" y2="${H1+GAP+H2}" style="display:none"/>`;
  sv.innerHTML=`<svg width="${W}" height="${HT}" viewBox="0 0 ${W} ${HT}" role="img" aria-label="${L("Bitcoin settimanale con gli indicatori on-chain","Weekly Bitcoin with on-chain indicators")}"><defs><clipPath id="occlP"><rect x="${Lm}" y="${T}" width="${W-Lm-R}" height="${H1-T}"/></clipPath><clipPath id="occlI"><rect x="${Lm}" y="${y0}" width="${W-Lm-R}" height="${H2}"/></clipPath></defs>${g}</svg>`;
  G={Dd,N,Xx,W,Lm,R,H1,GAP,TA,NA,T,dy:hi-lo,ix:x=>Math.max(0,Math.min(N-1,Math.round(fa+(x-Lm)/(W-Lm-R)*(fb-fa)-i0)))};mostraMisura();
  const lk=ST.col+ST.per+W;if(lk==legK)return;legK=lk;                       // legenda e riga di controllo: solo quando cambia la scelta
  // legenda dei colori sul prezzo
  const zl=ST.col=="bm"?[0,1,2,3].map(k=>[BCOL[k],`${k} ${L("su","of")} 3`]):IND[ST.col].z.map(z=>[z[2],z[3]]);
  leg.innerHTML=zl.map(([c,t])=>`<span><i style="background:${c}"></i>${t}</span>`).join("")+`<span><i class="ocrpi"></i>${L("Prezzo realizzato","Realized price")}</span>`;
  console.log("[crypto cima] grafico:",N,"settimane | colori",ST.col,"| periodo",ST.per);}
 // ---------- mirino: data, prezzo e valori della settimana sotto il mouse o il dito
 function mirino(e){if(!G||mtr||MR.on)return;const r=sv.getBoundingClientRect(),x=(e.touches?e.touches[0].clientX:e.clientX)-r.left;
  const i=G.ix(x),s=G.Dd[i],m=sv.querySelector(".ocmir");if(!m)return;
  m.setAttribute("x1",G.Xx(i));m.setAttribute("x2",G.Xx(i));m.style.display="";
  const z=ST.col=="bm"?null:zonaDi(ST.col,IND[ST.col].v(s)),b=bmDi(s[0]);
  tip.hidden=false;tip.innerHTML=`<b>${dl(s[0])}</b><span>${L("Prezzo","Price")} ${usd(s[1])} &middot; ${L("realizzato","realized")} ${usd(s[2])}</span>
   <span>MVRV ${nn(s[3])} &middot; NUPL ${nn(1-1/s[3])}</span>${s[5]!=null||s[6]!=null?`<span>${[s[5]!=null?"Puell "+nn(s[5]):"",s[6]!=null?"Trend "+nn(s[6]):""].filter(Boolean).join(" &middot; ")}</span>`:""}${z?`<span style="color:${z[2]}">${z[3]}</span>`:""}${b!=null?`<span style="color:${BCOL[b]}">${L("Fattori macro","Macro factors")} ${b} ${L("su","of")} 3</span>`:""}`;
  const tw=tip.offsetWidth;tip.style.left=Math.max(0,G.Xx(i)+12+tw>G.W?G.Xx(i)-tw-12:G.Xx(i)+12)+"px";}
 const via=()=>{tip.hidden=true;const m=sv.querySelector(".ocmir");if(m)m.style.display="none";};
 // dopo un tocco il browser simula anche il mouse: il mouseleave finto non deve chiudere il mirino
 let tocco=0;hit.addEventListener("mousemove",e=>{if(G){const r=sv.getBoundingClientRect(),z=zona(e.clientX-r.left,e.clientY-r.top);hit.style.cursor=z=="riga"?"row-resize":z=="prezzo"?"ns-resize":z=="tempo"?"ew-resize":tr&&tr.mosso?"grabbing":"grab";}
  if(!tr||!tr.mosso)mirino(e);});
 hit.addEventListener("mouseleave",()=>{if(Date.now()-tocco>1000)via();});
 hit.addEventListener("touchend",()=>{tocco=Date.now();setTimeout(()=>{if(Date.now()-tocco>=1500)via();},1600);});
 // ---------- v9.421 RIGHELLO (Ya, 16/12/2026: "trascino da A a B e vedo il tempo impiegato e il drawdown sofferto")
 //   Si accende col pulsante accanto al "+". Mouse: si trascina da A a B. Telefono: un dito trascina da A a B.
 //   I punti cadono sulle chiusure settimanali della serie (stessi dati del grafico). Calcoli su TUTTA la serie (S),
 //   non solo sulla parte visibile: prezzo in A e in B, variazione, durata, drawdown massimo dentro il tratto (dal
 //   massimo al minimo successivo), rialzo massimo (dal minimo al massimo successivo) e, se il prezzo e' sceso sotto A,
 //   quando e' tornato al prezzo di A (anche dopo B). Esc o il pulsante spengono il righello.
 const MR={on:false,a:null,b:null};const mis=box.querySelector(".ocmis");
 const giorni=(a,b)=>Math.round((new Date(b+"T12:00:00")-new Date(a+"T12:00:00"))/864e5);
 function durataTxt(g){if(g<60)return g+" "+L(g==1?"giorno":"giorni",g==1?"day":"days");const mesi=Math.round(g/30.44);
  if(mesi<24)return mesi+" "+L(mesi==1?"mese":"mesi",mesi==1?"month":"months");const a=Math.floor(mesi/12),m=mesi%12;
  return a+" "+L("anni","years")+(m?" "+L("e","and")+" "+m+" "+L(m==1?"mese":"mesi",m==1?"month":"months"):"");}
 function misura(da_,db_){const T_=S.filter(s=>s[0]>=da_&&s[0]<=db_&&s[1]>0);if(T_.length<2)return null;
  const a=T_[0],b=T_[T_.length-1];let pk=a,dd=0,ddP=a,ddT=a,tr=a,up=0,upT=a,upP=a;
  for(const s of T_){if(s[1]>pk[1])pk=s;const d=s[1]/pk[1]-1;if(d<dd){dd=d;ddP=pk;ddT=s;}
   if(s[1]<tr[1])tr=s;const u=s[1]/tr[1]-1;if(u>up){up=u;upT=tr;upP=s;}}
  // recupero del drawdown massimo: prima settimana dopo il minimo in cui il prezzo torna al massimo da cui era sceso
  //   (si cerca anche dopo B, fino a oggi); la durata parte dal massimo
  let rit=null;if(dd<0)for(const s of S){if(s[0]>ddT[0]&&s[1]>=ddP[1]){rit=s;break;}}
  const r={a,b,v:b[1]/a[1]-1,g:giorni(a[0],b[0]),dd,pk:ddP,tr:ddT,ddg:giorni(ddP[0],ddT[0]),up,upT,upP,upg:giorni(upT[0],upP[0]),rit};
  return r;}
 function mostraMisura(){if(!G||!MR.a||!MR.b||MR.a==MR.b){mis.hidden=true;return;}const [da_,db_]=MR.a<MR.b?[MR.a,MR.b]:[MR.b,MR.a],m=misura(da_,db_);
  if(!m){mis.hidden=true;return;}const cv=m.v>=0?"up":"down";
  mis.innerHTML=`<div class="ocmh"><b>${L("Righello","Ruler")}</b><span>${durataTxt(m.g)}</span><button type="button" class="ocmx" aria-label="${L("Chiudi la misura","Close the measure")}">&#x2715;</button></div>
   <div class="ocmr"><span>A &middot; ${dl(m.a[0])}</span><b>${usd(m.a[1])}</b></div>
   <div class="ocmr"><span>B &middot; ${dl(m.b[0])}</span><b>${usd(m.b[1])}</b></div>
   <div class="ocmr ocmt"><span>${L("Variazione da A a B","Change from A to B")}</span><b class="${cv}">${pc(m.v*100)}</b></div>
   <div class="ocmr"><span>${L("Drawdown massimo","Max drawdown")}${m.dd<0?` <small>${L("in","in")} ${durataTxt(m.ddg)}</small>`:""}</span><b class="${m.dd<0?"down":""}">${m.dd<0?pc(m.dd*100):"0%"}</b></div>
   <div class="ocmr"><span>${L("Rialzo massimo","Max rise")}${m.up>0?` <small>${L("in","in")} ${durataTxt(m.upg)}</small>`:""}</span><b class="${m.up>0?"up":""}">${m.up>0?pc(m.up*100):"0%"}</b></div>
   ${m.dd<0?`<div class="ocmr"><span>${L("Tempo di recupero","Recovery time")}</span><b>${m.rit?durataTxt(giorni(m.pk[0],m.rit[0])):L("non ancora","not yet")}</b></div>`:""}`;
  // il riquadro va dal lato opposto alla misura (non copre A e B); sotto il grafico su telefono e tablet (CSS)
  const ia=G.Dd.findIndex(s=>s[0]>=m.a[0]),ib=G.Dd.findIndex(s=>s[0]>=m.b[0]),cx=ia<0&&ib<0?G.W:((ia<0?0:G.Xx(ia))+(ib<0?G.W:G.Xx(ib)))/2;
  mis.classList.toggle("sx",cx>G.W*.55);mis.classList.toggle("sotto",G.W<860);   // grafico stretto: riquadro sotto il grafico
  mis.hidden=false;console.log("[crypto cima] righello",m.a[0],"->",m.b[0],"| var",(m.v*100).toFixed(1)+"% | dd",(m.dd*100).toFixed(1)+"% | giorni",m.g);}
 mis.addEventListener("click",e=>{if(e.target.closest(".ocmx")){MR.a=MR.b=null;disegna();}});
 function righello(si){MR.on=si;const b=box.querySelector(".ocrul");b.classList.toggle("on",si);b.setAttribute("aria-pressed",si);
  card.classList.toggle("ocmode",si);if(!si){MR.a=MR.b=null;}via();disegna();console.log("[crypto cima] righello",si?"acceso":"spento");}
 const dataX=cx=>{const r=sv.getBoundingClientRect(),i=G.ix(cx-r.left);return G.Dd[i][0];};
 let mtr=false;
 hit.addEventListener("mousedown",e=>{if(!MR.on||!G||e.button)return;e.preventDefault();e.stopImmediatePropagation();MR.a=MR.b=dataX(e.clientX);mtr=true;disegna();},true);
 addEventListener("mousemove",e=>{if(!mtr)return;const d=dataX(e.clientX);if(d!=MR.b){MR.b=d;disegna();}});
 addEventListener("mouseup",()=>{mtr=false;});
 hit.addEventListener("touchstart",e=>{if(!MR.on||!G||e.touches.length!=1)return;e.stopImmediatePropagation();MR.a=MR.b=dataX(e.touches[0].clientX);mtr=true;disegna();},{capture:true,passive:true});
 hit.addEventListener("touchmove",e=>{if(!mtr||e.touches.length!=1)return;e.preventDefault();e.stopImmediatePropagation();const d=dataX(e.touches[0].clientX);if(d!=MR.b){MR.b=d;disegna();}},{capture:true,passive:false});
 hit.addEventListener("touchend",()=>{mtr=false;},true);
 addEventListener("keydown",e=>{if(e.key=="Escape"&&MR.on)righello(false);});
 // ---------- v9.587 ZOOM E SPOSTAMENTO FLUIDI (Ya, 23/12/2026: "piu' fluido con due dita: zona e asse")
 //   Z = finestra del tempo (0-1 del periodo, anche a meta' di una settimana); YS = scala del prezzo (k = quanto e' stretta,
 //   o = spostamento in unita' log; k 1 e o 0 = automatica). Regola: a ogni gesto si parte dalla posizione delle dita
 //   all'inizio, cosi' il punto toccato resta sotto le dita. Un solo disegno per fotogramma (chiedi), qualunque sia
 //   il numero di movimenti ricevuti.
 //   TELEFONO: due dita in orizzontale = tempo; in verticale = prezzo; in diagonale = tutti e due; insieme si sposta.
 //     Un dito: sulla scala dei prezzi o sulle date = allarga quell'asse; sul grafico ingrandito = sposta (dito fermo = mirino);
 //     sul grafico intero = mirino. Doppio tocco = grafico intero.
 let quadro=0,anim=0;
 const chiedi=()=>{if(!quadro)quadro=requestAnimationFrame(()=>{quadro=0;disegna();});};
 const largo=()=>G.W-G.Lm-G.R,ingrandito=()=>Z.b-Z.a<.999||YS.k!=1||YS.o!=0;
 const minW=()=>Math.min(1,12/Math.max(G?G.NA:100,13));                  // finestra minima: 12 settimane
 function metti(a,w){w=Math.max(minW(),Math.min(1,w));a=Math.max(0,Math.min(1-w,a));Z={a,b:w>=1?1:a+w};}
 const ferma=()=>{if(anim){cancelAnimationFrame(anim);anim=0;}};
 // passaggio morbido (pulsanti, doppio tocco): 200 ms fino alla finestra scelta
 function verso(a,w,k,o){ferma();const z0={...Z},y0={...YS},t0=performance.now();w=Math.max(minW(),Math.min(1,w));a=Math.max(0,Math.min(1-w,a));
  const giro=t=>{const q=Math.min(1,(t-t0)/200),e=1-(1-q)**3;metti(z0.a+(a-z0.a)*e,(z0.b-z0.a)+(w-z0.b+z0.a)*e);YS.k=y0.k+(k-y0.k)*e;YS.o=y0.o+(o-y0.o)*e;
   anim=q<1?requestAnimationFrame(giro):0;chiedi();};via();anim=requestAnimationFrame(giro);}
 //   zooma(f, c): f<1 ingrandisce, f>1 riduce, intorno al punto c (0-1 della finestra visibile)
 function zooma(f,c=.5){ferma();const w=Z.b-Z.a,nw=Math.max(minW(),Math.min(1,w*f));metti(Z.a+w*c-nw*c,nw);via();chiedi();}
 function sposta(dx){if(!G)return;const w=Z.b-Z.a;metti(Z.a-dx/largo()*w,w);chiedi();}
 const intero=()=>verso(0,1,1,0);
 const zr=box.querySelector(".oczr");
 box.querySelector(".oczm").addEventListener("click",e=>{const b=e.target.closest("button");if(!b||!G)return;const z=b.dataset.z;
  if(z=="r"){righello(!MR.on);return;}
  if(z=="0")intero();else{const w=(Z.b-Z.a)*(z=="+"?.6:1/.6);verso(Z.b-w,w,YS.k,YS.o);}/* i pulsanti tengono fermo il lato destro (oggi) */console.log("[crypto cima] zoom",z,JSON.stringify(Z));});
 // rotellina: a schermo intero sempre, altrimenti con Ctrl (cosi' la pagina continua a scorrere normalmente)
 hit.addEventListener("wheel",e=>{if(!card.classList.contains("ocfull")&&!e.ctrlKey)return;e.preventDefault();if(!G)return;
  const r=sv.getBoundingClientRect(),x=e.clientX-r.left,f=Math.exp(Math.max(-120,Math.min(120,e.deltaY))*(e.ctrlKey?.006:.0018));
  if(x>G.W-G.R){YS.k=Math.max(.3,Math.min(12,YS.k/f));via();chiedi();return;}                       // sopra la scala dei prezzi
  zooma(f,Math.max(0,Math.min(1,(x-G.Lm)/largo())));},{passive:false});
 // mouse: trascinando il prezzo ci si sposta; trascinando la riga in mezzo si cambiano le altezze; sugli assi si allarga l'asse
 const zona=(x,y)=>y>=G.H1-6&&y<=G.H1+G.GAP+6?"riga":x>G.W-G.R&&y<G.H1?"prezzo":y>G.H1+G.GAP+G.TA-G.H1?"tempo":"grafico";
 const asse=(g,x,y)=>{if(g.t=="prezzo")YS.k=Math.max(.3,Math.min(12,g.y0.k*Math.exp((g.y-y)*.008)));
  else{const w=(g.z0.b-g.z0.a)*Math.exp((g.x-x)*.007);metti(g.z0.b-Math.max(minW(),Math.min(1,w)),w);}via();chiedi();};
 let tr=null;
 hit.addEventListener("mousedown",e=>{if(!G||e.button)return;ferma();const r=sv.getBoundingClientRect(),z=zona(e.clientX-r.left,e.clientY-r.top);
  tr={x:e.clientX,y:e.clientY,x1:e.clientX,y1:e.clientY,t:z,h:z=="riga",h2:ST.h2,z0:{...Z},y0:{...YS}};if(z!="grafico")e.preventDefault();});
 addEventListener("mousemove",e=>{if(!tr)return;if(tr.h){ST.h2=Math.max(.15,Math.min(.6,tr.h2-(e.clientY-tr.y)/G.TA));chiedi();return;}
  if(tr.t!="grafico"){asse(tr,e.clientX,e.clientY);return;}
  if(Math.hypot(e.clientX-tr.x,e.clientY-tr.y)>2)tr.mosso=1;if(!tr.mosso)return;via();sposta(e.clientX-tr.x1);
  if(YS.k!=1||YS.o)YS.o+=(e.clientY-tr.y1)/(G.H1-G.T)*G.dy;tr.x1=e.clientX;tr.y1=e.clientY;});
 addEventListener("mouseup",()=>{if(tr&&tr.h){salva();console.log("[crypto cima] altezza pannello",ST.h2.toFixed(2));}tr=null;});
 hit.addEventListener("dblclick",()=>{if(!MR.on)intero();});
 // ---------- dita
 let pz=null,un=null,ultimoTap=0;
 const due=e=>{const r=sv.getBoundingClientRect(),[p,q]=e.touches,x1=p.clientX-r.left,x2=q.clientX-r.left,y1=p.clientY-r.top,y2=q.clientY-r.top;
  return {dx:Math.abs(x1-x2),dy:Math.abs(y1-y2),d:Math.hypot(x1-x2,y1-y2)||1,x:(x1+x2)/2,y:(y1+y2)/2};};
 function iniziaDue(e){ferma();const q=due(e),ang=Math.atan2(q.dy,q.dx)*180/Math.PI;clearTimeout(un&&un.tm);un=null;via();
  const w=Z.b-Z.a;pz={...q,w,p:Z.a+(q.x-G.Lm)/largo()*w,tempo:ang<=55,prezzo:ang>=35,k0:YS.k,o0:YS.o,dy0:G.dy,lib:YS.k!=1||YS.o!=0};}
 function iniziaUno(e){ferma();const r=sv.getBoundingClientRect(),c=e.touches[0],x=c.clientX-r.left,y=c.clientY-r.top;
  un={t:zona(x,y),x:c.clientX,y:c.clientY,x1:c.clientX,y1:c.clientY,h2:ST.h2,z0:{...Z},y0:{...YS},v:0,q:performance.now()};
  const g=un;if(g.t=="grafico"&&ingrandito())g.tm=setTimeout(()=>{if(un==g&&!g.mosso){g.t="mirino";mirino({clientX:g.x1});}},300);   // dito fermo = mirino
  else if(g.t=="grafico"){g.t="mirino";mirino({clientX:c.clientX});}}
 hit.addEventListener("touchstart",e=>{if(!G)return;tocco=Date.now();if(e.touches.length==2){e.preventDefault();iniziaDue(e);}else if(e.touches.length==1)iniziaUno(e);},{passive:false});
 hit.addEventListener("touchmove",e=>{if(!G)return;
  if(pz&&e.touches.length>=2){e.preventDefault();const q=due(e),f=q.d/pz.d;
   const w=pz.tempo?Math.max(minW(),Math.min(1,pz.w/f)):pz.w;metti(pz.p-(q.x-G.Lm)/largo()*w,w);             // il punto toccato resta sotto le dita
   if(pz.prezzo)YS.k=Math.max(.3,Math.min(12,pz.k0*f));
   if(pz.prezzo||pz.lib){const u=y=>.5-(y-G.T)/(G.H1-G.T);YS.o=pz.o0+pz.dy0*u(pz.y)-pz.dy0*pz.k0/YS.k*u(q.y);}   // anche il prezzo toccato resta fermo
   chiedi();return;}
  if(!un||e.touches.length!=1)return;const c=e.touches[0],dx=c.clientX-un.x,dy=c.clientY-un.y;
  if(un.t=="riga"){e.preventDefault();ST.h2=Math.max(.15,Math.min(.6,un.h2-dy/G.TA));via();chiedi();return;}
  if(un.t=="mirino"){if(!un.mosso&&Math.hypot(dx,dy)<6)return;
   if(!un.mosso&&!card.classList.contains("ocfull")&&!un.tm&&Math.abs(dy)>Math.abs(dx)){un=null;via();return;}   // in verticale scorre la pagina
   un.mosso=1;e.preventDefault();mirino({clientX:c.clientX});return;}
  if(!un.mosso){if(Math.hypot(dx,dy)<8)return;clearTimeout(un.tm);
   if(!card.classList.contains("ocfull")&&un.t!="prezzo"&&Math.abs(dy)>Math.abs(dx)){un=null;return;}un.mosso=1;un.x=un.x1=c.clientX;un.y=un.y1=c.clientY;via();}
  e.preventDefault();
  if(un.t!="grafico"){asse(un,c.clientX,c.clientY);return;}
  const t=performance.now(),px=c.clientX-un.x1;un.v=.7*px/Math.max(1,t-un.q)+.3*un.v;un.q=t;sposta(px);
  if(YS.k!=1||YS.o)YS.o+=(c.clientY-un.y1)/(G.H1-G.T)*G.dy;un.x1=c.clientX;un.y1=c.clientY;},{passive:false});
 function lascia(e){tocco=Date.now();const n=e.touches.length;
  if(pz&&n<2){pz=null;console.log("[crypto cima] zoom a due dita",JSON.stringify(Z),"scala prezzo",YS.k.toFixed(2));if(n==1){iniziaUno(e);if(un){clearTimeout(un.tm);un.t="grafico";un.mosso=1;via();}}return;}
  if(n||!un)return;const g=un;un=null;clearTimeout(g.tm);
  if(g.t=="riga"){salva();return;}
  if(!g.mosso&&e.type!="touchcancel"){const o=Date.now();if(o-ultimoTap<320&&ingrandito()){ultimoTap=0;intero();}else ultimoTap=o;return;}
  // slancio: lasciando il dito in corsa il grafico prosegue e si ferma da solo
  if(g.t=="grafico"&&performance.now()-g.q<60&&Math.abs(g.v)>.15){let v=g.v*16;const giro=()=>{sposta(v);v*=.94;anim=Math.abs(v)>.4&&Z.a>0&&Z.b<1?requestAnimationFrame(giro):0;};anim=requestAnimationFrame(giro);}}
 hit.addEventListener("touchend",lascia);hit.addEventListener("touchcancel",lascia);
 // Safari: niente ingrandimento della pagina quando le due dita sono sul grafico
 ["gesturestart","gesturechange"].forEach(n=>hit.addEventListener(n,e=>e.preventDefault(),{passive:false}));
 // ---------- scelte
 // ---------- SCHERMO INTERO (Ya, 14/12/2026): la card del grafico copre lo schermo; si esce col pulsante, con Esc o col
 //   tasto "indietro" del telefono (una voce nella cronologia, come il grafico a candele)
 const fsb=card.querySelector(".ocfs");let inStoria=false;
 function pieno(si,daStoria){if(si==card.classList.contains("ocfull"))return;
  card.classList.toggle("ocfull",si);document.documentElement.classList.toggle("ocnoscroll",si);fsb.setAttribute("aria-pressed",si);
  fsb.title=fsb.ariaLabel=si?L("Esci dallo schermo intero","Exit full screen"):L("Schermo intero","Full screen");
  if(si){try{history.pushState({ocfull:1},"");inStoria=true;}catch(e){}}else if(inStoria&&!daStoria){inStoria=false;try{history.back();}catch(e){}}else inStoria=false;
  console.log("[crypto cima] schermo intero",si?"aperto":"chiuso");via();disegna();}
 fsb.addEventListener("click",()=>pieno(!card.classList.contains("ocfull")));
 addEventListener("keydown",e=>{if(e.key=="Escape"&&card.classList.contains("ocfull"))pieno(false);});
 addEventListener("popstate",()=>{if(card.classList.contains("ocfull"))pieno(false,true);});
 addEventListener("resize",()=>{if(card.classList.contains("ocfull"))disegna();});
 box.querySelectorAll(".ocseg").forEach(sg=>sg.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;
  if(b.classList.contains("lk")){console.log("[crypto cima] bussola sul prezzo: solo Premium");const p=document.createElement("button");p.setAttribute("data-premium","");p.hidden=true;box.appendChild(p);p.click();p.remove();return;}
  const k=sg.dataset.k;ST[k]=k=="per"?+b.dataset.v:b.dataset.v;if(k=="per"){Z={a:0,b:1};YS={k:1,o:0};}ferma();YA=null;salva();
  sg.querySelectorAll("button").forEach(x=>{const on=x==b;x.classList.toggle("on",on);x.setAttribute("aria-pressed",on);});via();disegna();}));
 disegna();
 let lw=0;new ResizeObserver(()=>{const w=box.clientWidth;if(w&&Math.abs(w-lw)>30){lw=w;disegna();}}).observe(box);
 window.ebOnchain={disegna,pieno,zooma,righello,misura:(a,b)=>{MR.a=a;MR.b=b;disegna();return misura(a<b?a:b,a<b?b:a);},zoom:()=>({...Z,k:YS.k,o:YS.o}),stato:()=>({...ST,settimane:S.length,bussola:BMS.length})};
})();}catch(e){fail("Cima della scheda Crypto","btc",e);}
