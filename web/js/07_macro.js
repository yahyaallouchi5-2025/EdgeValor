/* ---------- 07_macro.js - v9.597 PAGINA MACRO (Ya, 24/12/2026: anteprima approvata) ----------
   Prima VIX, spread e rendimenti reali comparivano due volte (contributi al clima + sei schede) e il confronto col prezzo
   partiva vuoto, con uno strumento da scegliere. Ora, dall'alto in basso:
     1. IL VERDETTO   D.market.risk da -100 a +100 (mercato.py: VIX, spread high yield, rendimenti reali a 4 settimane);
     2. COSA MUOVE I MERCATI   D.market.drivers, una riga per indicatore; un tocco apre che cos'e', la settimana e la forza;
     3. PREZZO E MACRO A CONFRONTO   asset.mkt.score, dal piu' sotto al piu' sopra la stima; un tocco apre il dettaglio;
     4. LA FED   D.fed: liquidita' netta e bilancio.
   Basic: la pagina la chiude 45_chiuse.js (i dati Premium non ci sono).
   DEBUG (F12): ebMacro.stato() = cosa e' aperto e i numeri usati; ebMacro.disegna() ridisegna. */
try{
(function(){const X=D.market,el=$("mtop");
 if(!EB_PREMIUM&&X&&!X.drivers)return;                  // v8.08 Macro chiusa al Basic: disegna il lucchetto 45_chiuse.js
 if(!X){el.innerHTML=`<h2>Macro</h2><div class="card">Dati di mercato non disponibili: i segnali usano solo il COT.</div>`;return;}
 const {V,R,G,info,linea,barra,segno,L}=ebMz,F=D.fed;
 // ---------- 1. verdetto: cinque fasce, le stesse soglie di sempre (30 e 60)
 const NOMI=["Molto sfavorevole","Sfavorevole","Neutro","Favorevole","Molto favorevole"],fascia=v=>v<=-60?0:v<=-30?1:v<30?2:v<60?3:4;
 // ---------- 2. indicatori: ordine, verso (1 = se sale pesa sugli asset di rischio, 0 = ne' bene ne' male) e lettura [sale, scende]
 const LETT={vix:[1,"più paura","meno paura"],hy:[1,"meno fiducia nel credito","più fiducia nel credito"],real:[1,"pesa su oro e tecnologia","sostiene oro e tecnologia"],
  us2y:[0,"dollaro più sostenuto","dollaro meno sostenuto"],diff:[0,"favorisce il dollaro","favorisce l'euro"],be:[0,"prezzi attesi in aumento","prezzi attesi più fermi"]};
 // cosa misura ogni indicatore, in parole semplici (v9.91, v9.215)
 const SPIEGA={
  us2y:"<b>Tasso USA 2 anni</b>: l'interesse che lo Stato americano paga a chi gli presta denaro per 2 anni. Segue le attese sulle decisioni della banca centrale (Fed).<br>Sale = il mercato si aspetta tassi pi&ugrave; alti, il dollaro si rafforza. Scende = si aspetta tagli dei tassi.",
  real:"<b>Rendimento reale</b>: l'interesse dei titoli di Stato USA a 10 anni tolta l'inflazione attesa, cio&egrave; quanto si guadagna davvero.<br>Sale = pesa su oro e azioni tecnologiche. Scende = li sostiene.",
  be:"<b>Inflazione attesa</b>: l'aumento medio dei prezzi che il mercato prevede negli USA per i prossimi 10 anni.<br>Sale = il mercato teme prezzi in aumento. Scende = si aspetta prezzi pi&ugrave; fermi.",
  vix:"<b>VIX</b>: misura quanto il mercato si aspetta che la borsa americana oscilli nei prossimi 30 giorni.<br>Sotto 15 = calma. Tra 20 e 30 = nervosismo. Sopra 30 = paura.",
  hy:"<b>Spread high yield</b>: l'interesse in pi&ugrave; che le aziende pi&ugrave; indebitate devono pagare rispetto allo Stato per farsi prestare denaro.<br>Si allarga = gli investitori hanno pi&ugrave; paura. Si restringe = hanno pi&ugrave; fiducia.",
  diff:"<b>Differenziale</b>: tasso dei titoli di Stato USA a 2 anni meno quello europeo.<br>Sale = favorisce il dollaro. Scende = favorisce l'euro."};
 const DRV=Object.keys(LETT).map(k=>(X.drivers||[]).find(d=>d.key==k)).filter(Boolean);
 // sotto 0,75 la mossa a 4 settimane e' debole: si scrive "stabile" (stessa soglia della forza del movimento)
 const debole=d=>d.z4==null||Math.abs(d.z4)<.75,forza=d=>Math.abs(d.z4)>=1.5?"forte":debole(d)?"debole":"media";
 const colDrv=d=>debole(d)||!LETT[d.key][0]?G:d.d4>0?R:V,frase=d=>debole(d)?"stabile":LETT[d.key][d.d4>0?1:2];
 // pb = punti base: 0,14 punti percentuali = 14 pb. Sulla riga si legge nella stessa unita' del valore
 const val=d=>d.unit=="pb"?fx(d.value)+"%":fx(d.value,1),var4=(v,d)=>v==null?"n/d":d.unit=="pb"?segno(v/100,2):segno(v,1);
 function rigaDrv(d){const ap=ST.drv==d.key,c=colDrv(d),cc=c==G?"mu":c==V?"up":"dn";
  return `<button type="button" class="mz-r mz-rd" data-drv="${d.key}" aria-expanded="${ap}"><b>${({diff:"Differenziale USA-Europa",vix:"VIX",be:"Inflazione attesa USA"})[d.key]||esc(d.name)}${/^\d{4}-\d\d-\d\d$/.test(d.al||"")?` <small class="mz-dt">${d.al.slice(8)}/${d.al.slice(5,7)}</small>`:""/* v9.836 la data e' sulla riga: il VIX della Fed esce un giorno dopo la seduta */}</b>${linea(d.spark,c)}<em class="mz-val">${val(d)}</em><em class="${cc}">${var4(d.d4,d)}</em><span class="mz-fr mu">${frase(d)}</span><span class="mz-v giu${ap?" su":""}"></span></button>
   ${ap?`<div class="mz-num"><p>${SPIEGA[d.key]||""}</p><dl><div><dt>1 settimana</dt><dd>${var4(d.d1,d)}</dd></div><div><dt>4 settimane</dt><dd>${var4(d.d4,d)}</dd></div><div><dt>Forza del movimento</dt><dd>${forza(d)}</dd></div>${d.al?`<div><dt>Dato del</dt><dd>${esc(String(d.al).split("-").reverse().join("/"))}</dd></div>`:""}</dl></div>`:""}`;}
 // v9.652 "Dato del": ogni driver ha la sua data di pubblicazione (la Fed pubblica il VIX un giorno dopo la seduta),
 //   quindi il VIX qui puo' essere di un giorno piu' vecchio di quello della scheda Volatilita'. La data lo rende leggibile.
 // ---------- 3. prezzo e macro: il punteggio e' lo scarto tra la mossa stimata dai driver e quella vera (mercato.py)
 // v9.655 (Ya, 27/12/2026: "se un dato non e' affidabile si scarta") nel confronto entrano solo i mercati dove il modello
 //   macro spiega almeno il 30% dei movimenti (R2 >= 0,30: e' il livello "alto" gia' usato nel dettaglio, riga `liv`).
 //   Prima il Bitcoin era a +100 con R2 0,18: scarto largo, ma su un modello che spiega meno di un quinto dei movimenti.
 //   Gli esclusi si contano in una riga sotto l'elenco; il loro dettaglio resta raggiungibile dallo strumento.
 const R2_MIN=.3,CON_MKT=Object.values(D.assets).filter(a=>a.mkt&&a.mkt.score!=null&&a.key!="USD"),
  TUTTI=CON_MKT.filter(a=>a.mkt.r2>=R2_MIN),ESCLUSI=CON_MKT.length-TUTTI.length,PRIMI=10;
 console.log("[EdgeValor] macro: prezzo e macro su",TUTTI.length,"mercati affidabili, esclusi",ESCLUSI,CON_MKT.filter(a=>a.mkt.r2<R2_MIN).map(a=>a.key+" "+a.mkt.r2).join(", "));
 const righe=()=>{const l=[...TUTTI].sort((a,b)=>Math.abs(b.mkt.score)-Math.abs(a.mkt.score));return (ST.tutti?l:l.slice(0,PRIMI)).sort((a,b)=>b.mkt.score-a.mkt.score);};
 // dettaglio di uno strumento (v9.23): anello del punteggio, "il macro giustificava X, il prezzo ha fatto Y", righello, affidabilita' (R2)
 const pcS=v=>{v=Math.round(v*10)/10;return (v>0?"+":v<0?"&minus;":"")+fx(Math.abs(v),1)+"%";};
 const scFascia=s=>s>=40?["SPAZIO AL RIALZO","m5"]:s>=15?["UN PO' DI SPAZIO AL RIALZO","m4"]:s>-15?["GIÀ NEL PREZZO","m3"]:s>-40?["UN PO' DI SPAZIO AL RIBASSO","m2"]:["SPAZIO AL RIBASSO","m1"];
 function scontoHTML(nome,m){const s=Math.round(m.score),[ver,cl]=scFascia(s),R=52,giro=2*Math.PI*R,f=Math.min(1,Math.abs(s)/100);
  const impl=m.impl,act=m.act,gap=impl-act,su=gap>0;
  let lo=Math.min(0,impl,act),hi=Math.max(0,impl,act);const pad=(hi-lo||1)*.14;lo-=pad;hi+=pad;
  const x=v=>+((v-lo)/(hi-lo)*100).toFixed(2),xa=x(act),xd=x(impl),cA=act<0?"giu":"su";
  const frase=Math.abs(gap)<1?`${T("Il prezzo ha fatto")} <b>${T("quello che chiedeva il macro")}</b>: ${T("la notizia è già nel prezzo.")}`
   :`${T("Il macro giustificava")} <b>${pcS(impl)}</b>, ${Math.abs(act)<.05?`${T("il prezzo è rimasto fermo")}`:`${T(act<0?"il prezzo è sceso":"il prezzo è salito")} <b class="${act<0?"down":"up"}">${pcS(act)}</b>`}: ${su?`<b class="up">${T("è sotto di")} ${pcS(gap).replace(/^\+/,"")}</b>`:`<b class="down">${T("è sopra di")} ${pcS(-gap).replace(/^\+/,"")}</b>`} ${T("rispetto al macro")}.`;
  const liv=m.r2<.1?[1,"R² sotto 0,10: il macro spiega meno del 10% delle variazioni."]:m.r2<.3?[2,"R² tra 0,10 e 0,30."]:[3,"R² da 0,30: il macro spiega almeno il 30% delle variazioni."];
  const inf=t=>`<details class="info"><summary title="Come si legge" aria-label="Come si legge">i</summary><div>${t}</div></details>`;
  return `<div class="sct">
   <div class="card sct-anello"><h3>${T("Punteggio")}${inf(L("<b>Punteggio</b>: da &minus;100 a +100, scarto tra la variazione stimata dai driver macro nelle ultime 4 settimane e quella reale del prezzo, ridotto se l'R&sup2; &egrave; basso. Verde: prezzo sotto la stima. Rosso: prezzo sopra la stima. Vicino a 0: gi&agrave; nel prezzo.","<b>Score</b>: from &minus;100 to +100, the gap between the change estimated from the macro drivers over the last 4 weeks and the actual price change, reduced if R&sup2; is low. Green: price below the estimate. Red: price above it. Near 0: already in the price."))}</h3>
    <div class="sct-ac"><svg viewBox="0 0 128 128" aria-hidden="true"><circle cx="64" cy="64" r="${R}" class="sct-fondo"/>
     <circle cx="64" cy="64" r="${R}" class="sct-arco ${cl}" stroke-dasharray="${(giro*f).toFixed(1)} ${giro.toFixed(1)}" transform="${s<0?"translate(128 0) scale(-1 1) ":""}rotate(-90 64 64)"/>
     <text x="64" y="64" class="sct-num ${cl}" text-anchor="middle" dominant-baseline="central">${s>0?"+":s<0?"−":""}${Math.abs(s)}</text></svg>
     <div><b class="sct-ver ${cl}">${T(ver)}</b><small>${T("da −100 a +100")}</small></div></div></div>
   <div class="card sct-rig"><h3>${T("Ultime 4 settimane")}${inf(L("<b>Pallino pieno</b>: quanto si &egrave; mosso davvero il prezzo nelle ultime 4 settimane. <b>Pallino vuoto</b>: variazione stimata dai driver macro (tasso USA 2 anni, rendimento reale, inflazione attesa, VIX, spread high yield, differenziale USA-Europa) con una regressione ridge. <b>Barra colorata</b>: la differenza. <b>Affidabilit&agrave;</b>: R&sup2; della regressione ("+fx(m.r2,2)+"), quota delle variazioni del prezzo spiegata dai driver.","<b>Filled dot</b>: how much the price actually moved over the last 4 weeks. <b>Empty dot</b>: the change estimated from the macro drivers (US 2-year yield, real yield, expected inflation, VIX, high-yield spread, US-Europe differential) with a ridge regression. <b>Coloured bar</b>: the difference. <b>Reliability</b>: R&sup2; of the regression ("+fx(m.r2,2)+"), the share of price changes explained by the drivers."))}</h3>
    <p class="sct-frase">${frase}</p>
    <div class="sct-riga"><span class="sct-linea"></span><span class="sct-zero" style="left:${x(0)}%">${Math.abs(xd-x(0))<14?"":"<b>0%</b>"}</span>
     ${Math.abs(gap)>=1?`<span class="sct-spazio ${su?"su":"giu"} ${xd>xa?"dx":"sx"}" style="left:${Math.min(xa,xd)}%;width:${Math.abs(xd-xa)}%"></span>`:""}
     <span class="sct-pin vuoto" style="left:${xd}%"></span><span class="sct-pin pieno ${cA}" style="left:${xa}%"></span>
     <span class="sct-et alto" style="left:${Math.min(90,Math.max(10,xa))}%">${T("Ha fatto")}<b class="${act<0?"down":"up"}">${pcS(act)}</b></span>
     <span class="sct-et basso" style="left:${Math.min(90,Math.max(10,xd))}%">${T("Doveva")}<b>${pcS(impl)}</b></span></div>
    <div class="sct-aff"><span class="sct-tacche l${liv[0]}"><i></i><i></i><i></i></span><span><b>${T("Affidabilità")}</b> · ${T(liv[1])}</span></div></div>
  </div>`;}
 const nome=a=>window.ebCot?ebCot.nome(a):(a.it||a.name);
 function rigaScore(a){const s=Math.round(a.mkt.score),ap=ST.str==a.key,c=Math.abs(s)<15?G:s>0?V:R,t=a.mkt.top||[];
  return `<button type="button" class="mz-r mz-r4" data-str="${a.key}" aria-expanded="${ap}"><b>${esc(nome(a))}</b>${barra(s,c)}<em class="${c==G?"mu":c==V?"up":"dn"}">${segno(s)}</em><span class="mz-v giu${ap?" su":""}"></span></button>
   ${ap?`<div class="mz-det">${scontoHTML(a.name,a.mkt)}${t.length?`<div class="mz-num"><h4>Driver che pesano di pi&ugrave;</h4><dl>${t.map(x=>`<div><dt>${esc(x.name)}</dt><dd class="${x.c>0?"up":"dn"}">${sg(x.c)}%</dd></div>`).join("")}</dl><button type="button" class="mz-g" data-tv="a:${a.key}">${fcIco("graf")}Grafico</button></div>`:""}</div>`:""}`;}
 const ST={drv:null,str:null,tutti:false};
 function disegna(){const r=X.risk,f=fascia(r),P=X.risk_prev,cl=f>2?"up":f<2?"dn":"";
  const fed=(k,t,v,n,cc,dove,sp,i)=>`<div class="mz-c" data-fed="${k}"><div class="mz-t"><h3>${t} ${info(i)}</h3></div><div class="mz-fed"><b>${v}</b><span><b class="${cc}">${n}</b> ${dove}</span></div>${linea(sp,"#2ec4b6","alta")}</div>`;
  el.className="mz";
  el.innerHTML=`<div class="mz-c mz-h"><div class="mz-t"><h2>Macro ${info(`${L("Quanto l'economia aiuta gli asset di rischio (borse, crypto): VIX, spread high yield e rendimenti reali delle ultime 4 settimane, da &minus;100 (paura) a +100 (fiducia).","How much the economy helps risk assets (stocks, crypto): VIX, high-yield spread and real yields over the last 4 weeks, from &minus;100 (fear) to +100 (confidence).")}<br><span>Oggi</span>: <b>${segno(r)}</b>${P!=null?` &middot; <span>Una settimana fa</span>: <b>${segno(P)}</b>`:""}`)}</h2><span class="mz-p">ultime 4 settimane</span></div>
   <div class="mz-verd"><b class="${cl}">${NOMI[f]}</b><span>per gli asset di rischio</span></div>
   <div class="mz-me" aria-hidden="true"><i style="left:${Math.max(2,Math.min(98,(r+100)/2)).toFixed(1)}%"></i></div><div class="mz-la"><span>sfavorevole</span><span>favorevole</span></div></div>
  ${DRV.length?`<div class="mz-c"><div class="mz-t"><h3>Cosa muove i mercati</h3><small class="mu">variazione in 4 settimane</small></div>${DRV.map(rigaDrv).join("")}</div>`:""}
  ${TUTTI.length?`<div class="mz-c"><div class="mz-t"><h3>Prezzo e macro a confronto ${info(L("Quanto si &egrave; mosso il prezzo nelle ultime 4 settimane rispetto a quanto indicavano tassi, inflazione attesa, VIX e spread. A destra, in verde, il prezzo &egrave; <b>sotto</b> la stima. A sinistra, in rosso, &egrave; <b>sopra</b>. Vicino a zero la notizia &egrave; gi&agrave; nel prezzo. Tocca uno strumento per il dettaglio.","How far the price moved over the last 4 weeks compared with what rates, expected inflation, VIX and spreads indicated. To the right, in green, the price is <b>below</b> the estimate. To the left, in red, it is <b>above</b>. Near zero the news is already in the price. Tap an instrument for the detail."))}</h3></div>
   <div class="mz-la"><span>sopra la stima</span><span>sotto la stima</span></div>${righe().map(rigaScore).join("")}
   ${TUTTI.length>PRIMI?`<button type="button" class="mz-piu" data-piu="1">${ST.tutti?"Mostra meno":`Mostra tutti (${TUTTI.length})`}</button>`:""}
   ${ESCLUSI?`<p class="mz-escl mu">${ESCLUSI==1?"Escluso 1 mercato":`Esclusi ${ESCLUSI} mercati`}: il modello spiega meno del 30% dei loro movimenti.</p>`:""}</div>`:""}
  ${F?`<div class="mz-due">${fed("nl","Liquidità netta della Fed",fx(F.nl/1e6)+" mila mld $",Math.abs(F.nl4)<.05?"Stabile":segno(F.nl4,1)+"%",F.nl4>=.05?"up":F.nl4<=-.05?"dn":"","in 4 settimane",F.spark_nl,`${L("Il denaro della banca centrale americana che resta ai mercati: bilancio meno conto del Tesoro e reverse repo. Si muove lentamente e non entra nel punteggio.","The US central bank money left in the markets: balance sheet minus the Treasury account and reverse repos. It moves slowly and is not part of the score.")}<br><span>Dato del</span> ${fd(F.date)}`)}
   ${fed("bs","Bilancio della Fed",fx(F.bs/1e6)+" mila mld $",esc(String(F.regime).split(" (")[0]),"",L("in 3 mesi","in 3 months")+` (${segno(F.bs13,1)}%)`,F.spark_bs,`${L("I titoli posseduti dalla banca centrale americana: sale quando ne compra (QE), scende quando li lascia scadere (QT).","The securities held by the US central bank: it rises when it buys them (QE) and falls when it lets them mature (QT).")}<br><span>Dato del</span> ${fd(F.date)}`)}</div>`:""}`;}
 // un solo ascolto: le righe si ridisegnano, i tocchi restano
 el.addEventListener("click",e=>{const x=e.target.closest("[data-drv],[data-str],[data-piu]");if(!x)return;const d=x.dataset;
  if(d.drv)ST.drv=ST.drv==d.drv?null:d.drv;else if(d.str)ST.str=ST.str==d.str?null:d.str;else{ST.tutti=!ST.tutti;ST.str=null;}
  console.log("[macro] aperto:",d.drv||d.str||(ST.tutti?"tutti gli strumenti":"i primi"));disegna();
  const b=el.querySelector(d.drv?`[data-drv="${d.drv}"]`:d.str?`[data-str="${d.str}"]`:"[data-piu]");if(b)b.focus({preventScroll:true});});
 disegna();
 window.ebMacro={disegna,stato:()=>({...ST,verdetto:T(NOMI[fascia(X.risk)]),indicatori:DRV.map(d=>[d.key,val(d),var4(d.d4,d)]),strumenti:righe().map(a=>[a.key,Math.round(a.mkt.score)]),fed:F?[fx(F.nl/1e6)+" mila mld $",fx(F.bs/1e6)+" mila mld $"]:null})};
})();
}catch(e){fail('Macro','mkt',e);}
