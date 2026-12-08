/* ---------- 44_costo_vita.js - v9.286 SCHEDA "COSTO DELLA VITA" (pagina Mercati, LIBERA PER TUTTI) ----------
   Ya, 07/12/2026: "come i prezzi della vita reale salgono o scendono secondo la fase economica e il costo dell'energia".
   Prende il posto della scheda Eventi (anteprima admin, eliminata). Dati D.cv da cot_radar/costo_vita.py (non cifrati).
   COSA MOSTRA
     - quattro spie: benzina e gasolio (prezzo medio MASE della settimana), bolletta luce e gas (indici Eurostat);
       etichetta: PRESSIONE AL RIALZO (rosso) / AL RIBASSO (verde) / STABILE, calcolata con i ritardi misurati nello studio
       (studi/studio_costo_vita.py). Colori: rosso = costo in aumento, verde = costo in calo.
     - di cosa e' fatto un litro (accisa, IVA, petrolio, raffinazione e margini);
     - le regole misurate sui dati; due grafici (Brent e prezzo senza tasse; gas europeo e bollette, 2019 = 100);
     - fase economica dell'Italia (PIL), grandi operatori (COT, solo contesto) ed episodi storici a confronto.
   DEBUG (F12 -> Console): ebCosto.disegna(), ebCosto.dati() */
(function(){try{
 const el=document.getElementById("costo");if(!el)return;
 const C=D.cv;
 const EN=typeof EB_LANG!="undefined"&&EB_LANG=="en";
 const MM=EN?["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]:["gen","feb","mar","apr","mag","giu","lug","ago","set","ott","nov","dic"];
 const mese=m=>m?MM[+m.slice(5,7)-1]+" "+m.slice(0,4):"";
 const giorno=d=>d?(+d.slice(8,10))+" "+MM[+d.slice(5,7)-1]:"";
 const eu=(v,n=3)=>v==null?"—":fx(v,n);
 const sg=(v,n=1)=>v==null?"—":(v>0?"+":v<0?"−":"")+fx(Math.abs(v),n);
 const cent=v=>sg(Math.round(v*1000)/10,1).replace(/,0$/,"")+"\u00a0"+T("cent");   // spazio fisso: "cent" non va a capo da solo
 const TAG={su:["su",T("PRESSIONE AL RIALZO")],giu:["giu",T("PRESSIONE AL RIBASSO")],stabile:["neu",T("STABILE")]};
 const cls=v=>v>0?"su":v<0?"giu":"";
 const info=(t,k)=>`<button type="button" class="info" data-apri="cvi${k}" data-k="cvi${k}" aria-expanded="false" aria-label="${T("Come si legge")}">i</button>`;
 const infoT=(t,k)=>`<p id="cvi${k}" class="sub infotesto">${t}</p>`;

 // ---------- spie
 function spiaCarb(nome,x,k){
  const t=TAG[x.tag];
  // motivo in una riga, coerente con l'etichetta: centesimi ancora da arrivare alla pompa (ritardi del Brent piu' scarto)
  const perche=(x.tag=="stabile"?T("In linea con il Brent."):`${T("Livello coerente con il Brent:")} ${cent(x.atteso)}.`)
   +(x.scarto>=0.05?" "+T("Margini di raffinazione alti."):x.scarto<=-0.05?" "+T("Margini di raffinazione bassi."):"");
  return `<div class="cvspia" data-spia="${k}"><small>${T(nome)}</small><b>${eu(x.p)}<u>€/l</u></b>
   <span class="cvvar ${cls(x.d8)}">${sg(x.d8,3)} € ${T("in 8 settimane")}</span><span class="cvtag ${t[0]}">${t[1]}</span><p>${perche}</p></div>`;}
 function spiaBoll(nome,x,g,k){
  const t=TAG[x.tag];
  const perche=g&&g.d3!=null?`${T("Gas europeo")} ${sg(g.d3,0)}% ${T("in 3 mesi: in passato oltre metà dell'effetto entro 3 mesi.")}`:"";
  return `<div class="cvspia" data-spia="${k}"><small>${T(nome)}</small><b>${sg(x.a12,1)}%<u>${T("in 12 mesi")}</u></b>
   <span class="cvvar ${cls(x.m1)}">${sg(x.m1,1)}% ${T("a")} ${mese(x.al)}</span><span class="cvtag ${t[0]}">${t[1]}</span><p>${perche}</p></div>`;}

 // ---------- di cosa e' fatto un litro
 function comp(nome,x){
  if(x.accisa==null)return "";
  const parti=[[T("Accisa"),x.accisa,"#7d8597"],[T("IVA 22%"),x.iva,"#a3abbd"],[T("Petrolio (Brent)"),x.brent,"#f5a524"],[T("Raffinazione e margini"),x.resto,"#ff5d73"]];
  return `<div class="cvclab"><span>${T(nome)}</span><span>${eu(x.p)} €</span></div>
   <div class="cvbar">${parti.map(p=>`<i style="flex:${Math.max(p[1],0).toFixed(4)};background:${p[2]}" title="${p[0]}"></i>`).join("")}</div>
   <div class="cvleg">${parti.map(p=>`<span><b style="background:${p[2]}"></b>${p[0]}<em>${eu(p[1],2)} €</em><small>${Math.round(100*p[1]/x.p)}%</small></span>`).join("")}</div>`;}

 // ---------- grafici SVG (linee; il secondo in scala logaritmica: il gas fa +1000%, le bollette +100%)
 function linee(serie,cols,log,larga){
  // larga (v9.294): grafico a tutta larghezza su schermi ampi (box mutuo), stessa altezza
  const W=larga&&innerWidth>900?1100:640,H=230,X0=50,X1=W-10,Y0=16,Y1=200,f=log?Math.log10:v=>v;
  const tutti=serie.flatMap(s=>s.filter(v=>v!=null&&v>0)).map(f);if(!tutti.length)return "";
  let lo=Math.min(...tutti),hi=Math.max(...tutti);const pd=(hi-lo)*.06||1;lo-=pd;hi+=pd;
  const n=serie[0].length,X=i=>X0+(X1-X0)*i/(n-1),Y=v=>Y1-(Y1-Y0)*(f(v)-lo)/(hi-lo);
  let grid="";
  if(log){[25,50,100,200,500,1000,2000].forEach(t=>{const lt=Math.log10(t);if(lt<lo||lt>hi)return;const y=Y(t).toFixed(1);grid+=`<line x1="${X0}" x2="${X1}" y1="${y}" y2="${y}" class="cvgr"/><text x="${X0-6}" y="${(+y+4).toFixed(1)}" class="cvax" text-anchor="end">${t}</text>`;});}
  else for(let i=0;i<5;i++){const v=hi-(hi-lo)*i/4,y=Y0+(Y1-Y0)*i/4;grid+=`<line x1="${X0}" x2="${X1}" y1="${y}" y2="${y}" class="cvgr"/><text x="${X0-6}" y="${y+4}" class="cvax" text-anchor="end">${fx(v,2)}</text>`;}
  const pl=serie.map((s,k)=>{let d="",su=false;s.forEach((v,i)=>{if(v==null||v<=0){su=false;return;}d+=(su?"L":"M")+X(i).toFixed(1)+" "+Y(v).toFixed(1);su=true;});
   return `<path d="${d}" fill="none" stroke="${cols[k]}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>`;}).join("");
  return `<svg viewBox="0 0 ${W} ${H}" class="cvsvg" role="img">${grid}${pl}</svg>`;}

 // ---------- v9.294 MUTUO PRIMA CASA: Euribor e tassi medi dei mutui nuovi (BCE), rata su 100.000 euro a 25 anni.
 //   Colori come le spie: rosso = costo in aumento rispetto a 12 mesi prima, verde = in calo.
 function mutuoBox(M){
  if(!M||!M.it||!M.it.var)return "";
  const pt=v=>v==null?"—":fx(v,2).replace(/,?0+$/,m=>m.startsWith(",")&&m.length>1?"":m);
  const tasso=(nome,x,sub)=>x?`<div class="cvmq"><small>${T(nome)}</small><b>${fx(x.t,2)}%</b>
    ${x.a12!=null?`<span class="cvvar ${cls(x.a12)}">${sg(x.a12,2)} ${T("punti in 12 mesi")}</span>`:""}
    ${x.rata!=null&&sub?`<p>${T("Rata")} <b class="cvrata">${fx(x.rata,0)} €</b> ${T("al mese")}${x.rata12!=null?` <span class="cvvar ${cls(x.rata-x.rata12)}">(${sg(x.rata-x.rata12,0)} €)</span>`:""}</p>`:sub===false?`<p>${T("Base dei mutui a tasso variabile")}</p>`:""}</div>`:"";
  const eu=M.eu||{},ser=M.serie||[];
  return `<div class="cvbox cvmutuo"><h4>${T("Mutuo prima casa")} <small>${T("Italia")} · ${mese(M.it.var.al)}</small>${info("",8)}</h4>
   ${infoT(T("Tassi medi dei mutui nuovi per l'acquisto della casa, applicati davvero dalle banche (BCE). Variabile = tasso che cambia entro 1 anno; fisso = bloccato per oltre 10 anni. Rata: 100.000 € in 25 anni, rata costante. Tra parentesi la differenza con la rata di 12 mesi prima. Euribor 3 mesi = media del mese."),8)}
   <div class="cvmtg">${tasso("Euribor 3 mesi",M.euribor,false)}${tasso("Mutuo variabile",M.it.var,true)}${tasso("Mutuo fisso oltre 10 anni",M.it.fisso,true)}</div>
   ${eu.var||eu.fisso?`<p class="cvp cvmeu">${T("Zona euro")}: ${T("variabile")} <b>${eu.var?fx(eu.var.t,2)+"%":"—"}</b> · ${T("fisso")} <b>${eu.fisso?fx(eu.fisso.t,2)+"%":"—"}</b>${M.it.fisso&&eu.fisso?` · ${T("in Italia il fisso costa")} <b class="${cls(M.it.fisso.t-eu.fisso.t)}">${sg(M.it.fisso.t-eu.fisso.t,2)}</b> ${T("punti rispetto alla media")}`:""}</p>`:""}
   ${ser.length>6?`${linee([ser.map(x=>x[1]),ser.map(x=>x[2]),ser.map(x=>x[3])],["#f5a524","#5b9bff","#b07cff"],false,true)}
   <div class="cvlg"><span><b style="background:#f5a524"></b>Euribor 3 ${T("mesi")}</span><span><b style="background:#5b9bff"></b>${T("Mutuo variabile")}</span><span><b style="background:#b07cff"></b>${T("Mutuo fisso oltre 10 anni")}</span><span class="cvlgr">% · 3 ${T("anni")}</span></div>`:""}</div>`;}

 function disegna(){
  if(!C||!C.carb){el.innerHTML=`<h2>${T("Potere d'acquisto")}</h2><p class="small">${T("Dati non disponibili: tornano con il prossimo aggiornamento.")}</p>`;return;}
  const c=C.carb,b=C.boll||{},f=C.fase,cot=C.cot||{},ep=C.episodi||[];
  const s1=c.serie||[],s2=b.serie||[];
  const FASI=[["espansione",T("Espansione")],["ferma",T("Crescita ferma")],["contrazione",T("Contrazione")],["recessione",T("Recessione")]];
  const fTesto=f?{espansione:T("Con l'economia in crescita la domanda di energia spinge i prezzi."),ferma:T("Con la crescita ferma la domanda di energia non spinge i prezzi: pesano gli shock di offerta."),
   contrazione:T("Con il PIL in calo la domanda di energia si raffredda."),recessione:T("In recessione bollette e carburanti in media scendono.")}[f.fase]:"";
  const cotR=(nome,x)=>x?`<span><b>${T(nome)}</b> ${T("indice")} <b>${x.idx}/100</b> · ${x.idx>=80?`<em class="su">${T("concentrazione acquisti")}</em>`:x.idx<=20?`<em class="giu">${T("concentrazione vendite")}</em>`:T("neutro")}</span>`:"";
  el.innerHTML=`<h2>${T("Potere d'acquisto")}</h2>
   <p class="sub">${T("Carburanti e bollette in Italia: quanto costano oggi, di cosa è fatto il prezzo e dove spingono petrolio, gas e fase economica. Colori: rosso = costo in aumento, verde = costo in calo. Fonti: MASE (carburanti, ogni settimana), Eurostat (indici dei prezzi di luce e gas), FRED (Brent, gas europeo, PIL), CFTC (COT).")}</p>
   <div class="cvtesta"><span class="cvpill"><i></i>${T("Carburanti al")} ${giorno(c.al)} · ${T("bollette a")} ${mese((b.luce||{}).al)}</span></div>
   <div class="cvspie">
    ${spiaCarb("Benzina",c.b,"benzina")}${spiaCarb("Gasolio",c.g,"gasolio")}${b.luce?spiaBoll("Bolletta luce",b.luce,b.gas_eu,"luce"):""}${b.gas?spiaBoll("Bolletta gas",b.gas,b.gas_eu,"gas"):""}
   </div>
   <div class="cvdue">
    <div class="cvbox"><h4>${T("Di cosa è fatto un litro")}${info("",1)}</h4>${infoT(T("Accisa fissa per legge (67,29 cent dal 2026, uguale per benzina e gasolio) e IVA al 22% sul totale. Petrolio = Brent della settimana in euro al litro. Il resto è raffinazione, trasporto, distribuzione e margini: sale quando il prodotto raffinato scarseggia."),1)}
     ${comp("Benzina",c.b)}<div style="height:12px"></div>${comp("Gasolio",c.g)}</div>
    <div class="cvbox"><h4>${T("Le regole misurate sui dati")}${info("",2)}</h4>${infoT(T("Misurate sui prezzi settimanali dal 2005 (carburanti) e mensili dal 1996 (bollette), con verifica separata dal 2016. L'etichetta delle spie usa questi ritardi: quanto del movimento recente deve ancora arrivare, meno quanto il prezzo è già sopra o sotto il livello spiegato."),2)}
     <div class="cvreg"><b class="n">+10 $</b><span>${T("di Brent al barile = circa")} <b>+6 ${T("cent")}</b> ${T("al litro, quasi tutto in")} <b>${T("2 settimane")}</b>.</span></div>
     <div class="cvreg"><b class="n">${T("Rialzi")}</b><span>${T("arrivano alla pompa in 1 settimana; i")} <b>${T("ribassi")}</b> ${T("in circa 3.")}</span></div>
     <div class="cvreg"><b class="n">${T("Gas +10%")}</b><span>${T("= bollette luce e gas circa")} <b>+2,5%</b> ${T("in un anno, oltre metà entro 3 mesi.")}</span></div>
     <div class="cvreg"><b class="n">${T("Recessione")}</b><span>${T("bollette in media")} <b>−1/−2%</b> ${T("l'anno; in espansione")} <b>+7/+9%</b>.</span></div></div>
   </div>
   <div class="cvdue">
    <div class="cvbox"><h4>${T("Petrolio e prezzo alla pompa senza tasse")} <small>€/l · ${T("2 anni")}</small></h4>
     ${linee([s1.map(x=>x[1]),s1.map(x=>x[3]),s1.map(x=>x[2])],["#f5a524","#ff5d73","#5b9bff"],false)}
     <div class="cvlg"><span><b style="background:#f5a524"></b>Brent</span><span><b style="background:#ff5d73"></b>${T("Gasolio senza accisa e IVA")}</span><span><b style="background:#5b9bff"></b>${T("Benzina senza accisa e IVA")}</span></div></div>
    <div class="cvbox"><h4>${T("Gas europeo e bollette in Italia")} <small>2019 = 100</small></h4>
     ${linee([s2.map(x=>x[1]),s2.map(x=>x[2]),s2.map(x=>x[3])],["#f5a524","#ff5d73","#b07cff"],true)}
     <div class="cvlg"><span><b style="background:#f5a524"></b>${T("Gas europeo")}</span><span><b style="background:#ff5d73"></b>${T("Bolletta luce")}</span><span><b style="background:#b07cff"></b>${T("Bolletta gas")}</span></div></div>
   </div>
   ${mutuoBox(C.mutuo)}
   <div class="cvdue">
    ${f?`<div class="cvbox"><h4>${T("Fase economica")} · ${T("Italia")}${info("",3)}</h4>${infoT(T("Dal PIL reale trimestrale (Eurostat): due trimestri in calo = Recessione; ultimo trimestre tra −0,1% e +0,1% = Crescita ferma; sopra = Espansione; sotto −0,1% = Contrazione."),3)}
     <div class="cvfase">${FASI.map(([k,n])=>`<span class="${k==f.fase?"on":""}">${n}</span>`).join("")}</div>
     <p class="cvp">${T("PIL del trimestre")} ${sg(f.c1,1)}% (${T("precedente")} ${sg(f.c2,1)}%). ${fTesto}</p></div>`:""}
    <div class="cvbox"><h4>${T("Grandi operatori")} (COT)${info("",4)}</h4>${infoT(T("Posizione netta degli speculatori (non commercial) su 3 anni: 0 = la più corta, 100 = la più lunga. Dato di contesto: nei test dal 1998 non anticipa il Brent delle 4 settimane dopo."),4)}
     <p class="cvp cvcot">${cotR("Petrolio WTI",cot.wti)}${cotR("Gasolio",cot.gasolio)}</p></div>
   </div>
   ${ep.length?`<div class="cvbox cvep"><h4>${T("Episodi a confronto")}${info("",5)}</h4>${infoT(T("Variazione dal primo all'ultimo mese di ogni episodio. Brent in dollari, gas europeo in euro, benzina e gasolio alla pompa (MASE), luce e gas di casa = indici dei prezzi in Italia. L'ultima riga arriva all'ultimo mese disponibile."),5)}
    <div class="cvtab"><table><tr><th>${T("Episodio")}</th><th>Brent</th><th>${T("Gas Europa")}</th><th>${T("Benzina")}</th><th>${T("Gasolio")}</th><th>${T("Luce")}</th><th>${T("Gas casa")}</th></tr>
    ${ep.map(e=>`<tr><td>${EN?e.en:T(e.n)} <small>${mese(e.a)} → ${mese(e.z)}</small></td>${["brent","gas","benzina","gasolio","luce_c","gas_c"].map(k=>`<td class="${cls(e[k])}">${e[k]==null?"—":sg(e[k],0)+"%"}</td>`).join("")}</tr>`).join("")}</table></div>
    <div class="cvepl">${ep.map(e=>`<div class="cvepr"><b>${EN?e.en:T(e.n)}</b><small>${mese(e.a)} → ${mese(e.z)}</small>
     <div>${[["brent","Brent"],["gas",T("Gas Europa")],["benzina",T("Benzina")],["gasolio",T("Gasolio")],["luce_c",T("Luce")],["gas_c",T("Gas casa")]].map(([k,n])=>`<span><i>${n}</i><em class="${cls(e[k])}">${e[k]==null?"—":sg(e[k],0)+"%"}</em></span>`).join("")}</div></div>`).join("")}</div></div>`:""}`;}
 // v9.292 dopo ogni disegno la Community (44b_comunita.js) rimonta i suoi pezzi: "Anche per me" e la discussione
 const disegna0=disegna;disegna=function(){disegna0();try{window.ebComunita&&ebComunita.monta();}catch(e){console.error("[EdgeValor] community:",e);}};
 disegna();
 window.ebCosto={disegna:()=>disegna(),dati:()=>C};
}catch(e){console.error("[EdgeValor] costo della vita:",e);}})();
