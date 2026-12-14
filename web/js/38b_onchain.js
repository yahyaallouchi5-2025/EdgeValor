/* ---------- 38b_onchain.js - v9.399 CIMA DELLA SCHEDA CRYPTO: 4 RIQUADRI + UN SOLO GRAFICO DI BITCOIN ----------
   PERCHE' (Ya, 14/12/2026): "troppo rumore, due grafici di Bitcoin duplicati: uno fatto bene" e "l'MVRV e gli altri
   indicatori li voglio vedere sul prezzo, come l'RSI o i colori sul prezzo: storicamente vedo ogni volta come si e'
   comportato il prezzo". Anteprima approvata ("spettacolare"), con filtri e indicatori SELEZIONABILI.
   Prima (v7.94-v9.398): bussola macro con il suo grafico, termometro con la linea del Fear & Greed, card on-chain con un
   altro grafico. Ora la bussola e il termometro non si disegnano piu' da soli (38_bussola_btc.js, BTC_UNICA) e tutto passa da qui.

   DATI (nessun numero scritto a mano):
     D.onchain (onchain.py, pubblico): {al, prezzo, mvrv, zona, gz, pr, nupl, mayer, puell, stat, halv,
               storia:[[data, prezzo, prezzo realizzato, MVRV, Mayer, Puell] una settimana per punto dal 2011], vecchio}
     D.btcsent (btc_macro.sentimento, pubblico): {fng:{v, cl, d}, cot:{d, retail:{indice}, spec:{indice}}}
     D.btcmacro (btc_macro.py, PREMIUM): {punteggio, fattori, storico, serie:[[venerdi', prezzo, punteggio]], agg, dal}
     D.stag.BTC.mesi (Premium): stagionalita' del mese, solo nella (i) della bussola.

   DISEGNO:
     1) 4 riquadri con la lettura di oggi: ciclo on-chain (MVRV), bussola macro (Premium), sentiment, prossimo halving;
     2) UN grafico di Bitcoin (scala logaritmica, settimanale):
        - "Colori sul prezzo" (si sceglie): Ciclo MVRV | Fasi NUPL | Mayer | Bussola macro (Premium, ultimi 3 anni);
        - "Sotto il prezzo" come l'RSI (si sceglie): MVRV | NUPL | Mayer | Puell, con le loro zone;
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
      Mayer (prezzo / media 200 giorni): <0,8 sotto la media lunga, 0,8-2,4 normale, >2,4 molto sopra.
      Puell (ricavi minatori / media 1 anno): <0,8 ricavi bassi, 0,8-2,5 normali, >2,5 ricavi molto alti. */
 const IND={
  mvrv:{n:"MVRV",v:s=>s[3],max:5,lv:[1,2.4,3.5],z:[[-9,1,C.v,L("Sottovalutato","Undervalued")],[1,2.4,C.g,L("Neutro","Neutral")],[2.4,3.5,C.y,L("Caro","Expensive")],[3.5,99,C.r,L("Molto caro","Very expensive")]]},
  nupl:{n:"NUPL",v:s=>s[3]?1-1/s[3]:null,min:-.5,max:1,lv:[0,.25,.5,.75],z:[[-9,0,C.v,L("Capitolazione","Capitulation")],[0,.25,C.vc,L("Speranza o paura","Hope or fear")],[.25,.5,C.g,L("Ottimismo","Optimism")],[.5,.75,C.y,L("Fiducia","Belief")],[.75,9,C.r,L("Euforia","Euphoria")]]},
  mayer:{n:"Mayer Multiple",v:s=>s[4],max:4,lv:[.8,1,2.4],z:[[-9,.8,C.v,L("Sotto la media lunga","Below long average")],[.8,2.4,C.g,L("Normale","Normal")],[2.4,99,C.r,L("Molto sopra la media","Far above average")]]},
  puell:{n:"Puell Multiple",v:s=>s[5],max:5,lv:[.8,2.5],z:[[-9,.8,C.v,L("Ricavi minatori bassi","Low miner revenue")],[.8,2.5,C.g,L("Normali","Normal")],[2.5,99,C.r,L("Ricavi molto alti","Very high revenue")]]}};
 const zonaDi=(k,v)=>v==null?null:IND[k].z.find(z=>v>=z[0]&&v<z[1])||IND[k].z[IND[k].z.length-1];
 // bussola: punteggio della settimana (dato del venerdi' piu' vicino gia' passato), solo Premium e solo dove c'e'
 const BMS=(EB_PREMIUM&&X&&X.serie)||[],BCOL=[C.r,C.y,C.vc,C.v],BPAR=[L("Vento contrario","Headwind"),L("Vento debole","Weak wind"),L("Vento a favore","Tailwind"),L("Vento forte","Strong tailwind")];
 const bmDi=d=>{if(!BMS.length||d<BMS[0][0])return null;let lo=0,hi=BMS.length-1;while(lo<hi){const m=(lo+hi+1)>>1;if(BMS[m][0]<=d)lo=m;else hi=m-1;}return BMS[lo][2];};
 // ---------- scelte di chi guarda (ricordate nel browser, se si puo')
 const CH="ebBtcGraf";let ST={col:"mvrv",sot:"mvrv",per:10};
 try{Object.assign(ST,JSON.parse(localStorage.getItem(CH)||"{}"));}catch(e){}
 if(ST.col=="bm"&&!BMS.length)ST.col="mvrv";
 const salva=()=>{try{localStorage.setItem(CH,JSON.stringify(ST));}catch(e){}};

 // ================= 1) QUATTRO RIQUADRI =================
 const tile=(tit,val,col,par,sub,inf,extra="")=>`<div class="octl">${extra}<small>${tit}${inf?" "+inf:""}</small><b style="color:${col}">${val}</b><span style="color:${col}">${par}</span><em>${sub}</em></div>`;
 let T1="",T2="",T3="",T4="";
 if(O&&O.mvrv!=null){const z=zonaDi("mvrv",O.mvrv),nz=zonaDi("nupl",O.nupl);
  T1=tile(L("Ciclo on-chain","On-chain cycle"),"MVRV "+nn(O.mvrv),z[2],z[3],(O.gz>1?L(`da ${O.gz} giorni`,`for ${O.gz} days`)+" &middot; ":"")+"NUPL "+nz[3].toLowerCase(),
   info(L(`<b>MVRV</b>: valore di mercato di Bitcoin diviso per il valore realizzato (ogni moneta contata al prezzo del suo ultimo spostamento). Sotto 1 il prezzo (${usd(O.prezzo)}) &egrave; sotto il costo medio della rete (${usd(O.pr)}). <b>NUPL</b> ${nn(O.nupl)}: guadagno o perdita non realizzata della rete. Mayer ${nn(O.mayer)}, Puell ${nn(O.puell)}. Dati del ${gg(O.al)}.`,
    `<b>MVRV</b>: Bitcoin's market value divided by its realized value (each coin counted at the price it last moved). Below 1 the price (${usd(O.prezzo)}) is under the network's average cost (${usd(O.pr)}). <b>NUPL</b> ${nn(O.nupl)}: the network's unrealized profit or loss. Mayer ${nn(O.mayer)}, Puell ${nn(O.puell)}. Data of ${gg(O.al)}.`)));}
 if(EB_PREMIUM&&X&&X.fattori){const P=X.punteggio,sf=X.fattori.filter(f=>!f.fav).length;
  const fat=X.fattori.map(f=>`${esc(f.nome)} ${f.v3==null?"n/d":f.unita=="pt"?nn(f.v3)+" pt":pc(f.v3)} (${f.fav?L("favorevole","favourable"):L("sfavorevole","unfavourable")})`).join("; ");
  const St=(D.stag||{}).BTC,M=St&&St.mesi,mi=+new Intl.DateTimeFormat("en",{timeZone:"Europe/Rome",month:"numeric"}).format(new Date())-1,sm=M&&M[mi];
  const Sx=(X.storico||{})[String(P)];
  T2=tile(L("Bussola macro","Macro compass"),`${P} ${L("su","of")} 3`,BCOL[P],BPAR[P],L(`${sf} fattori sfavorevoli`,`${sf} unfavourable factors`),
   info(L(`Tre fattori macro degli ultimi 3 mesi, un punto ciascuno se favorevole: ${fat}.${Sx&&Sx.n?` Dal ${X.dal}, con ${P} su 3, il mese dopo Bitcoin &egrave; salito nel ${Sx.pos}% dei mesi (media ${pc(Sx.media)}).`:""}${sm&&sm.n?` Stagionalit&agrave; del mese: mediana ${pc(sm.med)}, in rialzo ${sm.su} anni su ${sm.n}.`:""} Dati al ${gg(X.agg)}.`,
    `Three macro factors over the last 3 months, one point each if favourable: ${fat}.${Sx&&Sx.n?` Since ${X.dal}, with ${P} of 3, Bitcoin rose the following month in ${Sx.pos}% of months (average ${pc(Sx.media)}).`:""}${sm&&sm.n?` Seasonality of the month: median ${pc(sm.med)}, up ${sm.su} years of ${sm.n}.`:""} Data as of ${gg(X.agg)}.`)));}
 else T2=`<div class="octl ocpr"><small>${L("Bussola macro","Macro compass")} <i class="oclk">PREMIUM</i></small><b>${LUCCHETTO}</b><span>${L("Tre fattori macro e la storia dal 2011","Three macro factors and history since 2011")}</span><button type="button" class="ocpb" data-premium>${L("Passa a Premium","Go Premium")}</button></div>`;
 if(SE&&(SE.fng||SE.cot)){const F=SE.fng,Co=SE.cot,fc=v=>v<25?C.r:v<45?C.y:v<=55?C.g:v<=75?C.vc:C.v;
  const cot=Co&&Co.spec&&Co.spec.indice!=null?L(`grandi speculatori CME ${Co.spec.indice}/100`,`CME large speculators ${Co.spec.indice}/100`):"";
  T3=F?tile(L("Sentiment","Sentiment"),F.v,fc(F.v),esc(EN?({"Paura estrema":"Extreme fear","Paura":"Fear","Neutro":"Neutral","Avidità":"Greed","Avidità estrema":"Extreme greed"}[F.cl]||F.cl||""):(F.cl||"")),cot,
   info(L(`<b>Fear &amp; Greed</b>: umore del mercato crypto da 0 (paura estrema) a 100 (avidit&agrave; estrema), dato del ${gg(F.d)}.${Co?` <b>Futures CME</b>: piccoli trader ${(Co.retail||{}).indice??"n/d"}/100, grandi speculatori ${(Co.spec||{}).indice??"n/d"}/100 (posizione rispetto all'ultimo anno, report del ${gg(Co.d)}).`:""} &Egrave; contesto: da solo non ha anticipato Bitcoin in modo stabile.`,
    `<b>Fear &amp; Greed</b>: crypto market mood from 0 (extreme fear) to 100 (extreme greed), data of ${gg(F.d)}.${Co?` <b>CME futures</b>: small traders ${(Co.retail||{}).indice??"n/a"}/100, large speculators ${(Co.spec||{}).indice??"n/a"}/100 (position versus the last year, report of ${gg(Co.d)}).`:""} It is context: on its own it has not anticipated Bitcoin consistently.`))):"";}
 const H=O&&O.halv;
 if(H){const dec=v=>{let d=0;while(d<8&&Math.abs(v*10**d-Math.round(v*10**d))>1e-9)d++;return d;};
  T4=tile(L("Prossimo halving","Next halving"),"~"+dl(H.data),"var(--acc)",L(`ciclo al ${H.ciclo}%`,`cycle at ${H.ciclo}%`),L(`${fx(H.manca,0)} blocchi mancanti`,`${fx(H.manca,0)} blocks to go`),
   info(L(`<b>Halving</b>: ogni 210.000 blocchi (circa 4 anni) la ricompensa per ogni blocco si dimezza: da ${fx(H.premio,dec(H.premio))} a ${fx(H.dopo,dec(H.dopo))} BTC, nuove monete al giorno da ~${fx(Math.round(H.bpd*H.premio),0)} a ~${fx(Math.round(H.bpd*H.dopo),0)}. Rallenta l'emissione: il totale non superer&agrave; mai 21 milioni (gi&agrave; emesso il ${fx(H.emesse||0,1)}%). &Egrave; scritto nelle regole della rete e avviene in automatico. Data stimata dalla velocit&agrave; dei blocchi degli ultimi 30 giorni. Ultimo halving: ${gg(H.ult)}.`,
    `<b>Halving</b>: every 210,000 blocks (about 4 years) the reward per block is cut in half: from ${fx(H.premio,dec(H.premio))} to ${fx(H.dopo,dec(H.dopo))} BTC, new coins per day from ~${fx(Math.round(H.bpd*H.premio),0)} to ~${fx(Math.round(H.bpd*H.dopo),0)}. It slows issuance: the total will never exceed 21 million (${fx(H.emesse||0,1)}% already issued). It is written into the network's rules and happens automatically. Date estimated from the block pace of the last 30 days. Last halving: ${gg(H.ult)}.`)),
   `<u class="occic" style="--w:${Math.max(2,Math.min(100,H.ciclo))}%"></u>`);}
 const tiles=[T1,T2,T3,T4].filter(Boolean).join("");

 // ================= 2) GRAFICO UNICO =================
 const S=(O&&O.storia)||[];
 const seg=(id,lab,opz,v)=>`<div class="ocgrp"><span class="oclab">${lab}</span><div class="ocseg" data-k="${id}" role="group" aria-label="${lab}">${opz.map(([k,t,lock])=>`<button type="button" data-v="${k}" class="${String(k)==String(v)?"on":""}${lock?" lk":""}" aria-pressed="${String(k)==String(v)}"${lock?` title="${L("Solo Premium","Premium only")}"`:""}>${t}${lock?` ${LUCCHETTO}`:""}</button>`).join("")}</div></div>`;
 const grafico=S.length>20?`<h2>${L("Bitcoin e i suoi indicatori","Bitcoin and its indicators")} ${info(L(
   "Bitcoin settimanale in scala logaritmica. <b>Colori sul prezzo</b>: la zona dell'indicatore scelto in ogni settimana, cos&igrave; si vede cosa ha fatto il prezzo dopo. <b>Sotto il prezzo</b>: l'indicatore con le sue zone, come l'RSI. Linea gialla tratteggiata = prezzo realizzato (costo medio della rete). Linee verticali = halving. <b>Fasi NUPL</b>: capitolazione sotto 0, speranza o paura fino a 0,25, ottimismo fino a 0,5, fiducia fino a 0,75, euforia oltre.",
   "Weekly Bitcoin on a log scale. <b>Colours on the price</b>: the zone of the chosen indicator each week, so you can see what the price did next. <b>Below the price</b>: the indicator with its zones, like RSI. Dashed yellow line = realized price (the network's average cost). Vertical lines = halvings. <b>NUPL phases</b>: capitulation below 0, hope or fear up to 0.25, optimism up to 0.5, belief up to 0.75, euphoria above."))}</h2>
  <div class="occard"><div class="ocbar2">
   ${seg("col",L("Colori sul prezzo","Price colours"),[["mvrv","MVRV"],["nupl",L("Fasi NUPL","NUPL phases")],["mayer","Mayer"],["bm",L("Bussola","Compass"),!BMS.length]],ST.col)}
   ${seg("sot",L("Sotto il prezzo","Below the price"),[["mvrv","MVRV"],["nupl","NUPL"],["mayer","Mayer"],["puell","Puell"]],ST.sot)}
   ${seg("per",L("Periodo","Period"),[[4,L("4 anni","4 years")],[10,L("10 anni","10 years")],[99,L("Dal 2011","Since 2011")]],ST.per)}</div><button type="button" class="ocfs" aria-pressed="false" title="${L("Schermo intero","Full screen")}" aria-label="${L("Schermo intero","Full screen")}"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="ocfa" d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/><path class="ocfb" d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg></button>
   <div class="ocleg"></div><div class="ocgw"><div class="ocsvg"></div><div class="octip" hidden></div></div></div>`:"";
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
 const card=box.querySelector(".occard"),sv=box.querySelector(".ocsvg"),tip=box.querySelector(".octip"),leg=box.querySelector(".ocleg");let G=null;
 function colore(s){if(ST.col=="bm")return "#e6e9ee";const z=zonaDi(ST.col,IND[ST.col].v(s));return z?z[2]:C.g;}
 function disegna(){const W=Math.max(240,sv.clientWidth||600),mob=W<600,FULL=card.classList.contains("ocfull"),GAP=14,B=22,Lm=4,R=46,T=8;
  // a schermo intero il grafico prende tutta l'altezza libera sotto i comandi (il pannello sotto cresce un po')
  const H2=FULL?Math.round(Math.max(mob?92:112,innerHeight*.2)):mob?92:112,
        H1=FULL?Math.max(160,Math.round(innerHeight-(sv.getBoundingClientRect().top-card.getBoundingClientRect().top)-H2-GAP-B-20)):mob?230:300,HT=H1+GAP+H2+B;
  const fine=S[S.length-1][0],da=ST.per==99?"0000":String(+fine.slice(0,4)-ST.per)+fine.slice(4);
  const Dd=S.filter(s=>s[0]>=da),N=Dd.length;if(N<5)return;
  const lg=Math.log10,pv=Dd.flatMap(s=>[s[1],s[2]]).filter(v=>v>0),lo=lg(Math.min(...pv))-.05,hi=lg(Math.max(...pv))+.05;
  const Xx=i=>Lm+i/(N-1)*(W-Lm-R),Y=p=>T+(hi-lg(p))/(hi-lo)*(H1-T);let g="";
  // griglia logaritmica: 1, 2, 5 per ogni potenza di 10 (sul telefono solo 1 e 5 se le righe sono troppe)
  const molte=hi-lo>3;
  for(let e=Math.floor(lo);e<=Math.ceil(hi);e++)for(const m of (molte?[1]:mob?[1,5]:[1,2,5])){const p=m*10**e;if(lg(p)<lo||lg(p)>hi)continue;
   const lab=p>=1000?fx(p/1000,0)+"k":fx(p,p<1?1:0);
   g+=`<line x1="${Lm}" x2="${W-R}" y1="${Y(p).toFixed(1)}" y2="${Y(p).toFixed(1)}" class="ocgl"/><text x="${W-R+5}" y="${(Y(p)+4).toFixed(1)}" class="octx">${lab}</text>`;}
  // sfondo della bussola (Premium): una fascia per settimana con il colore del punteggio
  if(ST.col=="bm"){const bw=(W-Lm-R)/(N-1);Dd.forEach((s,i)=>{const b=bmDi(s[0]);if(b!=null)g+=`<rect x="${(Xx(i)-bw/2).toFixed(1)}" y="${T}" width="${(bw+.5).toFixed(1)}" height="${H1-T}" fill="${BCOL[b]}" opacity=".22"/>`;});}
  // halving
  for(const h of (H&&H.storia)||[]){const i=Dd.findIndex(s=>s[0]>=h);if(i>0)g+=`<line x1="${Xx(i).toFixed(1)}" x2="${Xx(i).toFixed(1)}" y1="${T}" y2="${H1+GAP+H2}" class="ochl"/><text x="${(Xx(i)+4).toFixed(1)}" y="${T+10}" class="ochx">halving</text>`;}
  // prezzo realizzato
  g+=`<path d="${Dd.map((s,i)=>(i?"L":"M")+Xx(i).toFixed(1)+" "+Y(s[2]).toFixed(1)).join("")}" class="ocrp"/>`;
  // prezzo colorato: un tratto per ogni gruppo di settimane con lo stesso colore
  let pts=[],c0=colore(Dd[0]);for(let i=0;i<N;i++){const c=colore(Dd[i]);pts.push(Xx(i).toFixed(1)+" "+Y(Dd[i][1]).toFixed(1));
   if(c!=c0||i==N-1){g+=`<path d="M${pts.join("L")}" fill="none" stroke="${c0}" stroke-width="2" stroke-linejoin="round"/>`;pts=[pts[pts.length-1]];c0=c;}}
  // pannello sotto: indicatore con le zone (come l'RSI)
  const I=IND[ST.sot],mn=I.min||0,y0=H1+GAP,Y2=v=>y0+(1-(Math.max(mn,Math.min(v,I.max))-mn)/(I.max-mn))*H2;
  g+=`<rect x="${Lm}" y="${y0}" width="${W-Lm-R}" height="${H2}" class="ocpan"/>`;
  for(const [a,b,c] of I.z)if(c!=C.g)g+=`<rect x="${Lm}" y="${Y2(Math.min(b,I.max)).toFixed(1)}" width="${W-Lm-R}" height="${Math.max(0,Y2(Math.max(a,mn))-Y2(Math.min(b,I.max))).toFixed(1)}" fill="${c}" opacity=".10"/>`;
  for(const v of I.lv)g+=`<line x1="${Lm}" x2="${W-R}" y1="${Y2(v).toFixed(1)}" y2="${Y2(v).toFixed(1)}" class="oclv"/><text x="${W-R+5}" y="${(Y2(v)+4).toFixed(1)}" class="octx">${(v<0?"−":"")+fx(Math.abs(v),v%1?(v*10%1?2:1):0)}</text>`;
  const pi=Dd.map((s,i)=>{const v=I.v(s);return v==null?null:Xx(i).toFixed(1)+" "+Y2(v).toFixed(1);}).filter(Boolean);
  g+=`<path d="M${pi.join("L")}" class="ocil"/><rect x="${Lm+4}" y="${y0+4}" width="${I.n.length*6.6+10}" height="17" rx="5" class="ocpan"/><text x="${Lm+9}" y="${y0+16}" class="ocin">${I.n}</text>`;
  // anni sull'asse
  let ua="";const passo=N>420?(mob?3:2):N>200&&mob?2:1;Dd.forEach((s,i)=>{const a=s[0].slice(0,4);if(a!=ua&&i>3&&+a%passo==0)g+=`<text x="${Xx(i).toFixed(1)}" y="${HT-6}" class="octx" text-anchor="middle">${a}</text>`;ua=a;});
  g+=`<line class="ocmir" x1="0" x2="0" y1="${T}" y2="${H1+GAP+H2}" style="display:none"/>`;
  sv.innerHTML=`<svg width="${W}" height="${HT}" viewBox="0 0 ${W} ${HT}" role="img" aria-label="${L("Bitcoin settimanale con gli indicatori on-chain","Weekly Bitcoin with on-chain indicators")}">${g}</svg>`;
  G={Dd,N,Xx,W,Lm,R};
  // legenda dei colori sul prezzo
  const zl=ST.col=="bm"?[0,1,2,3].map(k=>[BCOL[k],`${k} ${L("su","of")} 3`]):IND[ST.col].z.map(z=>[z[2],z[3]]);
  leg.innerHTML=zl.map(([c,t])=>`<span><i style="background:${c}"></i>${t}</span>`).join("")+`<span><i class="ocrpi"></i>${L("Prezzo realizzato","Realized price")}</span>`;
  console.log("[crypto cima] grafico:",N,"settimane | colori",ST.col,"| sotto",ST.sot,"| periodo",ST.per);}
 // ---------- mirino: data, prezzo e valori della settimana sotto il mouse o il dito
 function mirino(e){if(!G)return;const r=sv.getBoundingClientRect(),x=(e.touches?e.touches[0].clientX:e.clientX)-r.left;
  const i=Math.max(0,Math.min(G.N-1,Math.round((x-G.Lm)/(G.W-G.Lm-G.R)*(G.N-1)))),s=G.Dd[i],m=sv.querySelector(".ocmir");if(!m)return;
  m.setAttribute("x1",G.Xx(i));m.setAttribute("x2",G.Xx(i));m.style.display="";
  const z=ST.col=="bm"?null:zonaDi(ST.col,IND[ST.col].v(s)),b=bmDi(s[0]);
  tip.hidden=false;tip.innerHTML=`<b>${dl(s[0])}</b><span>${L("Prezzo","Price")} ${usd(s[1])} &middot; ${L("realizzato","realized")} ${usd(s[2])}</span>
   <span>MVRV ${nn(s[3])} &middot; NUPL ${nn(1-1/s[3])}</span><span>Mayer ${nn(s[4])}${s[5]!=null?" &middot; Puell "+nn(s[5]):""}</span>${z?`<span style="color:${z[2]}">${z[3]}</span>`:""}${b!=null?`<span style="color:${BCOL[b]}">${L("Bussola","Compass")} ${b} ${L("su","of")} 3</span>`:""}`;
  const tw=tip.offsetWidth;tip.style.left=Math.max(0,G.Xx(i)+12+tw>G.W?G.Xx(i)-tw-12:G.Xx(i)+12)+"px";}
 const via=()=>{tip.hidden=true;const m=sv.querySelector(".ocmir");if(m)m.style.display="none";};
 // dopo un tocco il browser simula anche il mouse: il mouseleave finto non deve chiudere il mirino
 let tocco=0;sv.addEventListener("mousemove",mirino);
 sv.addEventListener("touchstart",e=>{tocco=Date.now();mirino(e);},{passive:true});sv.addEventListener("touchmove",mirino,{passive:true});
 sv.addEventListener("mouseleave",()=>{if(Date.now()-tocco>1000)via();});
 sv.addEventListener("touchend",()=>{tocco=Date.now();setTimeout(()=>{if(Date.now()-tocco>=1500)via();},1600);});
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
  const k=sg.dataset.k;ST[k]=k=="per"?+b.dataset.v:b.dataset.v;salva();
  sg.querySelectorAll("button").forEach(x=>{const on=x==b;x.classList.toggle("on",on);x.setAttribute("aria-pressed",on);});via();disegna();}));
 disegna();
 let lw=0;new ResizeObserver(()=>{const w=box.clientWidth;if(w&&Math.abs(w-lw)>30){lw=w;disegna();}}).observe(box);
 window.ebOnchain={disegna,pieno,stato:()=>({...ST,settimane:S.length,bussola:BMS.length})};
})();}catch(e){fail("Cima della scheda Crypto","btc",e);}
