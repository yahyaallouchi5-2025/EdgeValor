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
 const sg=(v,n=1)=>{v=ebZ(v,n);return v==null?"—":(v>0?"+":v<0?"−":"")+fx(Math.abs(v),n);};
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
   <div class="cvlbar">${parti.map(p=>`<i style="flex:${Math.max(p[1],0).toFixed(4)};background:${p[2]}" title="${p[0]}"></i>`).join("")}</div>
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

 // ---------- v9.297 POTERE D'ACQUISTO PER PAESE (D.cv.paesi da cot_radar/potere.py, dati Eurostat e BCE)
 //   Paese scelto: selettore in alto, ricordato su questo dispositivo (localStorage "ebPaesePA"). Default Italia.
 const NOMI={IT:["🇮🇹","Italia","Italy"],DE:["🇩🇪","Germania","Germany"],FR:["🇫🇷","Francia","France"],ES:["🇪🇸","Spagna","Spain"],PT:["🇵🇹","Portogallo","Portugal"],
  NL:["🇳🇱","Paesi Bassi","Netherlands"],BE:["🇧🇪","Belgio","Belgium"],LU:["🇱🇺","Lussemburgo","Luxembourg"],AT:["🇦🇹","Austria","Austria"],IE:["🇮🇪","Irlanda","Ireland"],
  FI:["🇫🇮","Finlandia","Finland"],EL:["🇬🇷","Grecia","Greece"],SK:["🇸🇰","Slovacchia","Slovakia"],SI:["🇸🇮","Slovenia","Slovenia"],EE:["🇪🇪","Estonia","Estonia"],
  LV:["🇱🇻","Lettonia","Latvia"],LT:["🇱🇹","Lituania","Lithuania"],HR:["🇭🇷","Croazia","Croatia"],MT:["🇲🇹","Malta","Malta"],CY:["🇨🇾","Cipro","Cyprus"],
  BG:["🇧🇬","Bulgaria","Bulgaria"],PL:["🇵🇱","Polonia","Poland"],CZ:["🇨🇿","Cechia","Czechia"],HU:["🇭🇺","Ungheria","Hungary"],RO:["🇷🇴","Romania","Romania"],
  SE:["🇸🇪","Svezia","Sweden"],DK:["🇩🇰","Danimarca","Denmark"],CH:["🇨🇭","Svizzera","Switzerland"],NO:["🇳🇴","Norvegia","Norway"]};
 const nomeP=c=>NOMI[c]?NOMI[c][EN?2:1]:c;
 // alla pompa "gasolio" e' diesel e "benzina" e' petrol: "heating oil" e "gasoline" (dizionario del terminale) sono i future del report COT
 const TC=n=>EN&&{Benzina:"Petrol",Gasolio:"Diesel"}[n]||T(n);
 let PAESE="IT",SCELTO=false;try{const v=localStorage.getItem("ebPaesePA");if(v){PAESE=v;SCELTO=true;}}catch(e){}
 // v9.310 link dell'email di segnalazione della Community (?cv=<id>&cvp=<paese>): si apre la stanza di quel paese
 try{const u=new URLSearchParams(location.search).get("cvp");if(u&&/^[A-Z]{2}$/.test(u)){PAESE=u;SCELTO=true;}}catch(e){}
 const PA=()=>(C&&C.paesi)||{};
 if(!PA()[PAESE])PAESE="IT";
 const pf=(v,n=1)=>v==null?"—":(v>0?"+":v<0?"−":"")+fx(Math.abs(v),n);
 // ---------- v9.352 SCELTA DEL PAESE ALL'INGRESSO (Ya, 11/12/2026: "quando la clicco deve uscire un questionario:
 //   seleziona il tuo paese; solo dopo porta alla scheda con i dati del paese"). Finche' il paese non e' scelto la
 //   scheda mostra solo questo riquadro; un tocco salva la scelta (localStorage "ebPaesePA") e apre i dati.
 //   Il pulsante del paese in alto lo riapre. Ogni paese porta gia' il suo dato: prezzi in 12 mesi (rosso = in aumento).
 //   Suggerito: dal paese o dalla lingua del dispositivo (navigator.language), altrimenti Italia.
 let SCEGLI=!SCELTO,ORDP="az",CERCA="";
 function suggerito(){try{const L=(navigator.language||"it-IT").toUpperCase().split("-"),reg=L[1]=="GR"?"EL":L[1];
   if(reg&&PA()[reg])return reg;
   const m={IT:"IT",DE:"DE",FR:"FR",ES:"ES",PT:"PT",NL:"NL",PL:"PL",EL:"EL",SV:"SE",DA:"DK",FI:"FI",CS:"CZ",HU:"HU",RO:"RO",BG:"BG",HR:"HR",SK:"SK",SL:"SI",ET:"EE",LV:"LV",LT:"LT",NB:"NO",NO:"NO"}[L[0]];
   if(m&&PA()[m])return m;}catch(e){}return "IT";}
 const prezzi=c=>{const k=(PA()[c]||{}).k;return k&&k.TOTAL?k.TOTAL.v:null;};
 const prezziH=c=>{const v=prezzi(c);return v==null?"":`<b class="${v>0?"su":v<0?"giu":""}">${pf(v)}%</b>`;};
 function listaPaesi(){const q=CERCA.trim().toLowerCase();
  const su=SCELTO?PAESE:suggerito(),L=Object.keys(NOMI).filter(c=>PA()[c]&&(q||c!=su)&&(!q||nomeP(c).toLowerCase().includes(q)));
  L.sort(ORDP=="pr"?(a,b)=>(prezzi(b)??-99)-(prezzi(a)??-99):(a,b)=>nomeP(a).localeCompare(nomeP(b)));
  return L.length?L.map(c=>`<button type="button" class="pap-p${c==PAESE&&SCELTO?" on":""}" data-pap="${c}"><i>${NOMI[c][0]}</i><span>${nomeP(c)}</span>${prezziH(c)}</button>`).join("")
   :`<p class="small">${T("Nessun Paese con questo nome.")}</p>`;}
 function scelta(){const sg0=SCELTO?PAESE:suggerito(),n=Object.keys(NOMI).filter(c=>PA()[c]).length,al=((PA()[sg0]||{}).k||{}).TOTAL;
  console.log("[EdgeValor] potere d'acquisto: scelta del paese, suggerito",sg0);
  return `<div class="pap"><div class="pap-t">${/* v9.423 scritta tolta: il nome e' gia' nel selettore della scheda Paesi */""}${SCELTO?`<button type="button" class="pap-x" data-papx aria-label="${T("Chiudi")}">✕</button>`:""}
    <h2>${T("Dove vivi?")}</h2><p>${T("Prezzi, lavoro e crescita del tuo Paese. Lo scegli una volta, lo cambi quando vuoi.")}</p></div>
   <input class="pap-c" type="search" placeholder="${T("Cerca un Paese")}" aria-label="${T("Cerca un Paese")}" value="${esc(CERCA).replace(/"/g,"&quot;")}">
   <button type="button" class="pap-s" data-pap="${sg0}"><i>${NOMI[sg0][0]}</i><span><b>${nomeP(sg0)}</b><small>${SCELTO?T("Paese attuale"):T("Suggerito per te")}</small></span>
    <em>${prezziH(sg0)}<small>${T("prezzi in 12 mesi")}</small></em></button>
   <div class="pap-o"><span>${n} ${T("PAESI")}</span><i><button type="button" class="${ORDP=="az"?"on":""}" data-papo="az">A–Z</button><button type="button" class="${ORDP=="pr"?"on":""}" data-papo="pr">${T("Prezzi")} ▲</button></i></div>
   <div class="pap-l">${listaPaesi()}</div>
   <div class="pap-f"><span>${T("Rosso = in aumento · Verde = in calo")}</span>${al?`<span>${T("Dati a")} ${mese(al.al)}</span>`:""}</div></div>`;}
 el.addEventListener("click",e=>{
  const p=e.target.closest("[data-pap]");
  if(p){PAESE=p.dataset.pap;SCELTO=true;SCEGLI=false;CERCA="";try{localStorage.setItem("ebPaesePA",PAESE);}catch(_){}disegna();window.scrollTo(0,0);return;}
  const o=e.target.closest("[data-papo]");if(o){ORDP=o.dataset.papo;disegna();return;}
  if(e.target.closest("[data-papx]")){SCEGLI=false;CERCA="";disegna();return;}
  if(e.target.closest(".pa-sel")){SCEGLI=true;disegna();window.scrollTo(0,0);}});
 // la ricerca ridisegna solo l'elenco: il campo resta a fuoco mentre si scrive
 el.addEventListener("input",e=>{const c=e.target.closest(".pap-c");if(!c)return;CERCA=c.value;const l=el.querySelector(".pap-l");if(l)l.innerHTML=listaPaesi();});
 const trim=q=>q?q.slice(5)+" "+q.slice(0,4):"";
 // mini-grafico di una metrica (2 anni)
 function sparkSvg(v,col){v=(v||[]).filter(x=>x!=null);if(v.length<2)return "";const lo=Math.min(...v),hi=Math.max(...v),W=200,H=34,X=i=>i*W/(v.length-1),Y=x=>H-3-(H-6)*(x-lo)/((hi-lo)||1);
  const d=v.map((x,i)=>(i?"L":"M")+X(i).toFixed(1)+" "+Y(x).toFixed(1)).join("");
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${d} L${W} ${H} L0 ${H}Z" fill="${col}" opacity=".12"/><path d="${d}" fill="none" stroke="${col}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;}
 // tessera: costo=true -> salire e' un peggioramento (rosso); segno=false -> livello (disoccupazione, occupazione)
 const ICP={TOTAL:"%",FOOD:'<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2 3h3l2.6 12.4a2 2 0 0 0 2 1.6h8.2a2 2 0 0 0 2-1.5L22 7H6"/></svg>',
  NRG:'<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>',
  pil:'<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17l6-6 4 4 8-8M15 7h6v6"/></svg>',
  disocc:'<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M17 11h5"/></svg>',
  occup:'<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/></svg>'};
 function tessera(k,col,nome,x,nota,costo,segno){if(!x)return "";
  const d=x.prima==null?null:Math.round((x.v-x.prima)*10)/10,pari=d==null||Math.abs(d)<0.05;
  const cl=pari?"":(costo?(d>0?"su":"giu"):(d>0?"giu":"su")),lc=pari?"#5b9bff":(cl=="su"?"#ff5d73":"#4fd6a3");
  return `<div class="pa-t"><small><b style="background:${col}22;color:${col}">${ICP[k]}</b>${T(nome)}</small>
   <div class="pa-v"><strong>${segno?pf(x.v):fx(x.v,1)}%</strong>${d==null?"":pari?`<em class="pari">= ${fx(0,1)}</em>`:`<em class="${cl}">${d>0?"▲":"▼"} ${pf(d)}</em>`}</div>
   <p>${nota}</p>${sparkSvg(x.spark,lc)}</div>`;}
 // grafico "quanto costa oggi la spesa": indice gennaio 2021 = 100 contro un'inflazione stabile al 2% annuo
 let PER="tutto";try{PER=localStorage.getItem("ebPerPA")||"tutto";}catch(e){}
 function spesa(P){const ix=P.idx||{},n=(ix.TOTAL||[]).length;if(n<13)return "";
  const da=PER=="1a"?n-13:PER=="3a"?Math.max(0,n-37):0;
  const ser=[["TOTAL",T("Totale"),"#5b9bff"],["FOOD",T("Alimentari"),"#f5a524"],["NRG",T("Energia"),"#ff5d73"]].filter(s=>ix[s[0]])
   .map(([k,nm,c])=>[nm,ix[k].slice(da).map(v=>v==null?null:100*v/ix[k][da]),c]);
  const m=n-da,due=Array.from({length:m},(_,i)=>100*Math.pow(1.02,i/12));
  const st=innerWidth<600,W=st?420:760,H=st?230:250,X0=10,X1=W-70,Y0=14,Y1=H-26;
  const tutti=[...ser.flatMap(s=>s[1].filter(v=>v!=null)),...due],lo=Math.min(...tutti)-2,hi=Math.max(...tutti)+2;
  const X=i=>X0+(X1-X0)*i/(m-1),Y=v=>Y1-(Y1-Y0)*(v-lo)/(hi-lo);
  const path=a=>{let d="",su=false;a.forEach((v,i)=>{if(v==null){su=false;return;}d+=(su?"L":"M")+X(i).toFixed(1)+" "+Y(v).toFixed(1);su=true;});return d;};
  const [a0,a1]=P.mesi,mese0=+a0.slice(0,4)*12+ +a0.slice(5,7)-1+da;
  let g=`<svg viewBox="0 0 ${W} ${H}" class="pa-svg" role="img">`;
  [0,.25,.5,.75,1].forEach(t=>{const y=Y0+(Y1-Y0)*t;g+=`<line x1="${X0}" x2="${X1}" y1="${y}" y2="${y}" class="cvgr"/>`;});
  // asse: anni; su 1 anno i mesi ogni 3 (gen, apr, lug, ott)
  const MB=EN?["Jan","Apr","Jul","Oct"]:["gen","apr","lug","ott"];
  for(let i=0;i<m;i++){const mm=mese0+i;if(m<=13?mm%3==0:mm%12==0)g+=`<text x="${X(i)}" y="${H-6}" class="cvax">${m<=13?MB[(mm%12)/3]+" "+String(Math.floor(mm/12)).slice(2):Math.floor(mm/12)}</text>`;}
  g+=`<path d="${path(due)}" fill="none" stroke="var(--mute)" stroke-width="1.6" stroke-dasharray="5 5"/>`;
  const fine=[];ser.forEach(([nm,a,c])=>{g+=`<path d="${path(a)}" fill="none" stroke="${c}" stroke-width="2.3" stroke-linejoin="round"/>`;const u=a.filter(v=>v!=null).at(-1);fine.push([Y(u),pf(u-100,0)+"%",c]);});
  fine.push([Y(due.at(-1)),pf(due.at(-1)-100,0)+"%","var(--mute)"]);
  fine.sort((a,b)=>a[0]-b[0]);for(let i=1;i<fine.length;i++)if(fine[i][0]-fine[i-1][0]<15)fine[i][0]=fine[i-1][0]+15;
  fine.forEach(([y,t,c])=>{g+=`<text x="${X1+8}" y="${y+4}" fill="${c}" class="pa-fin">${t}</text>`;});
  g+=`</svg>`;
  const ini=da?mese(`${Math.floor(mese0/12)}-${String(mese0%12+1).padStart(2,"0")}`):mese(a0);
  return `<div class="pa-box pa-gr"><h4>${T("Quanto costa oggi la spesa")}<span class="pa-ch">${[["1a",T("1 anno")],["3a",T("3 anni")],["tutto",T("Dal 2021")]].map(([k,t])=>`<button type="button" data-per="${k}" class="${PER==k?"on":""}">${t}</button>`).join("")}</span></h4>
   ${g}
   <div class="pa-lg">${ser.map(s=>`<span><b style="background:${s[2]}"></b>${s[0]}</span>`).join("")}<span><b class="pa-trat"></b>${T("Con inflazione al 2%")}</span></div></div>`;}
 function spinge(P){const k=P.k,v=[["NRG","Energia"],["FUEL","Carburanti"],["ELC_GAS","Luce e gas"],["FOOD","Alimentari"],["SERV","Servizi"],["IGD_NNRG","Altri beni"]].filter(x=>k[x[0]]);
  if(!v.length)return "";const mx=Math.max(...v.map(x=>Math.abs(k[x[0]].v)))||1;
  return `<div class="pa-box pa-sp"><h4>${T("Cosa spinge i prezzi")}</h4><p>${T("Variazione in 12 mesi per voce di spesa")}</p>
   ${v.map(([c,n])=>{const x=k[c].v;return `<div class="pa-bar"><span>${T(n)}</span><i><u style="width:${Math.max(2,Math.abs(x)/mx*100).toFixed(1)}%;background:${x>0?"#ff5d73":"#4fd6a3"}"></u></i><b class="${x>0?"su":x<0?"giu":""}">${pf(x)}%</b></div>`;}).join("")}</div>`;}
 function fattoriBox(){const F=C.fattori||{};if(!F.brent&&!F.gas&&!F.eur)return "";
  const r=(ico,n,sub,v,u,m,inv)=>m==null?"":`<div class="pa-f"><span class="pa-fi">${ico}</span><div><b>${T(n)}</b></div><div class="pa-fv"><b>${v}</b><em class="${(m>0)!==!!inv?"su":"giu"}">${m>0?"▲":"▼"} ${pf(m)}%</em><small>${u}</small></div></div>`;
  return `<div class="pa-box pa-fat"><h4>${T("Cosa muove i costi")}${info("",10)}</h4>${infoT(T("Petrolio e gas pesano su carburanti e bollette; un euro più debole rende più care le importazioni pagate in dollari. Variazione in circa un mese: rosso = spinge i costi in su, verde = in giù."),10)}<p>${T("Variazione in un mese")}</p>
   ${F.brent?r("🛢","Petrolio Brent","carburanti e trasporti",fx(F.brent.v,1)+" $",T("al barile"),F.brent.m1):""}
   ${F.gas?r("🔥","Gas europeo","bollette di casa",fx(F.gas.v,0)+" €",T("al MWh")+" · "+mese(F.gas.al),F.gas.m1):""}
   ${F.eur?r("€","Euro / Dollaro","prezzo di ciò che si importa",fx(F.eur.v,4),T("dollari per 1 euro"),F.eur.m1,true):""}</div>`;}
 function mutuoPaese(P,c){const m=P.mutuo;if(!m||(!m.var&&!m.fisso))return "";
  const t=(nome,x)=>x?`<div class="cvmq"><small>${T(nome)}</small><b>${fx(x.t,2)}%</b>${x.a12!=null?`<span class="cvvar ${cls(x.a12)}">${sg(x.a12,2)} ${T("punti in 12 mesi")}</span>`:""}
    <p>${T("Rata")} <b class="cvrata">${fx(x.rata,0)} €</b> ${T("al mese")}${x.rata12!=null?` <span class="cvvar ${cls(x.rata-x.rata12)}">(${sg(x.rata-x.rata12,0)} €)</span>`:""}</p></div>`:"";
  return `<div class="cvbox cvmutuo"><h4>${T("Mutuo prima casa")} <small>${nomeP(c)} · ${mese((m.var||m.fisso).al)}</small>${info("",11)}</h4>
   ${infoT(T("Tassi medi dei mutui nuovi per l'acquisto della casa, applicati davvero dalle banche (BCE). Variabile = tasso che cambia entro 1 anno; fisso = bloccato per oltre 10 anni. Rata: 100.000 € in 25 anni, rata costante. Tra parentesi la differenza con la rata di 12 mesi prima."),11)}
   <div class="cvmtg cvmtg2">${t("Mutuo variabile",m.var)}${t("Mutuo fisso oltre 10 anni",m.fisso)}</div></div>`;}
 function panoramica(){const P=PA()[PAESE];if(!P)return "";const k=P.k;
  return `<div class="pa-h"><h2>${T("Potere d'acquisto")}${info("",0)}</h2>
    <button type="button" class="pa-sel" aria-label="${T("Cambia Paese")}"><span>${NOMI[PAESE][0]} ${nomeP(PAESE)}</span><i>▾</i></button>
    <span class="pa-al">${T("Dati a")} ${mese(k.TOTAL.al)}</span></div>
   ${infoT(T("Quanto vale il denaro nella spesa di ogni giorno, paese per paese: prezzi, lavoro e crescita (Eurostat), mutui (BCE). Colori: rosso = il potere d'acquisto peggiora (prezzi o disoccupazione in salita, PIL in calo), verde = migliora. Le frecce confrontano con il dato precedente."),0)}
   <div class="pa-k">
    ${tessera("TOTAL","#5b9bff","Inflazione",k.TOTAL,T("in 12 mesi"),true,true)}
    ${tessera("FOOD","#f5a524","Alimentari",k.FOOD,T("in 12 mesi"),true,true)}
    ${tessera("NRG","#ff5d73","Energia",k.NRG,T("in 12 mesi"),true,true)}
    ${tessera("pil","#4fd6a3","Crescita PIL",k.pil,k.pil?trim(k.pil.al)+" "+T("sul precedente"):"",false,true)}
    ${tessera("disocc","#b07cff","Disoccupazione",k.disocc,k.disocc?mese(k.disocc.al):"",true,false)}
    ${tessera("occup","#4fd6a3","Occupazione",k.occup,k.occup?T("20-64 anni")+" · "+trim(k.occup.al):"",false,false)}</div>
   <div class="pa-due"><div>${spesa(P)}${spinge(P)}</div><div>${fattoriBox()}<div class="cvslot"></div></div></div>`;}
 // ---------- v9.306 CARBURANTI IN EUROPA (Ya, 09/12/2026: "prezzi dei carburanti per paese")
 //   D.cv.ue da cot_radar/costo_vita.py (Weekly Oil Bulletin della Commissione UE, prezzi settimanali tasse incluse):
 //   {al, p:{IT:{b,g,tb,tg,b4,g4,b52,g52}, ...}, ue:{b,g,b4,g4}}. b/g = benzina/gasolio in euro al litro, tb/tg = quota
 //   di tasse (accise + IVA) sul prezzo, b4/g4 e b52/g52 = variazione % in 4 e 52 settimane. Il paese scelto in alto
 //   e' evidenziato (se non e' nell'Unione, l'Italia). Benzina/Gasolio ricordato nel browser.
 let CARB="b";try{const v=localStorage.getItem("ebCarbUE");if(v=="g")CARB="g";}catch(e){}
 let CARB_TUTTI=false;
 const ORD=n=>EN?n+(n%10==1&&n%100!=11?"st":n%10==2&&n%100!=12?"nd":n%10==3&&n%100!=13?"rd":"th"):n+"ª";
 function carbUE(){const U=C&&C.ue;if(!U||!U.p||!U.ue)return "";const k=CARB,P=U.p;
  const sel=P[PAESE]?PAESE:"IT",lista=Object.keys(P).filter(c=>P[c][k]!=null).sort((a,b)=>P[b][k]-P[a][k]);if(!P[sel]||lista.length<5)return "";
  const media=U.ue[k],mx=P[lista[0]][k],mn=P[lista[lista.length-1]][k],pos=lista.indexOf(sel)+1,x=P[sel],dif=x[k]-media;
  const pct=v=>v==null?"—":sg(v,1)+"%",nome=c=>`<span class="cvue-f">${(NOMI[c]||[""])[0]}</span>${nomeP(c)}`;
  const vis=CARB_TUTTI?lista:lista.filter((c,i)=>i<10||c==sel);
  const riga=c=>{const y=P[c],w=8+92*(y[k]-mn)/((mx-mn)||1);
   return `<div class="cvue-r${c==sel?" on":""}"><span class="cvue-n">${lista.indexOf(c)+1}</span><span class="cvue-p">${nome(c)}</span>
    <span class="cvue-b"><i class="${y[k]>media?"su":"giu"}" style="width:${w.toFixed(1)}%"></i></span><b class="cvue-v">${fx(y[k],3)}</b>
    <span class="cvue-t">${y["t"+k]!=null?Math.round(y["t"+k]*100)+"%":"—"}</span><span class="cvue-c ${cls(y[k+"4"])}">${pct(y[k+"4"])}</span><span class="cvue-c cvue-a ${cls(y[k+"52"])}">${pct(y[k+"52"])}</span></div>`;};
  return `<div class="cvbox cvue"><h4>${T("Carburanti in Europa")} <small>${T("settimana del")} ${giorno(U.al)}</small>${info("",12)}</h4>
   ${infoT(T("Prezzo medio alla pompa della settimana in ogni paese dell'Unione europea, in euro al litro, tasse incluse. Tasse = accise e IVA sul prezzo. Colori: rosso = sopra la media UE o in aumento, verde = sotto la media o in calo."),12)}
   <div class="cvue-sw" role="tablist">${[["b",TC("Benzina")],["g",TC("Gasolio")]].map(([c,n])=>`<button type="button" data-carb="${c}" class="${c==k?"on":""}" aria-pressed="${c==k}">${T(n)}</button>`).join("")}</div>
   <div class="cvue-k">
    <div><small>${nome(sel)}</small><b>${fx(x[k],3)} <em>€/l</em></b><span>${T("# più cara su #").replace("#",ORD(pos)).replace("#",lista.length)}</span></div>
    <div><small>${T("Media UE")}</small><b>${fx(media,3)} <em>€/l</em></b><span class="${cls(dif)}">${nomeP(sel)} ${pct(dif/media*100)}</span></div>
    <div><small>${T("In 4 settimane")}</small><b class="${cls(x[k+"4"])}">${pct(x[k+"4"])}</b><span>${T("media UE")} <em class="${cls(U.ue[k+"4"])}">${pct(U.ue[k+"4"])}</em></span></div></div>
   <div class="cvue-l"><div class="cvue-r cvue-h"><span class="cvue-n">#</span><span class="cvue-p">${T("Paese")}</span><span class="cvue-b"></span><b class="cvue-v">€/l</b><span class="cvue-t">${T("Tasse")}</span><span class="cvue-c">${T("4 sett.")}</span><span class="cvue-c cvue-a">${T("1 anno")}</span></div>
    ${vis.map(riga).join("")}</div>
   ${lista.length>10?`<button type="button" class="cvue-tutti">${CARB_TUTTI?T("Mostra meno"):T("Mostra tutti")+" ("+lista.length+")"}</button>`:""}</div>`;}
 el.addEventListener("click",e=>{const b=e.target.closest(".cvue-sw [data-carb]"),t=e.target.closest(".cvue-tutti");if(!b&&!t)return;
  if(b){CARB=b.dataset.carb;try{localStorage.setItem("ebCarbUE",CARB);}catch(_){}}else CARB_TUTTI=!CARB_TUTTI;
  const box=el.querySelector(".cvue");if(box)box.outerHTML=carbUE();});
 // cambio paese e periodo del grafico: si ridisegna la scheda (la community segue il paese)
 el.addEventListener("click",e=>{const b=e.target.closest(".pa-ch [data-per]");if(!b)return;PER=b.dataset.per;try{localStorage.setItem("ebPerPA",PER);}catch(_){}disegna();});

 // v9.700 l'agente apre il Paese di cui sta parlando, senza cambiare la scelta salvata dall'utente (codice a 2 lettere; vuoto = quello proposto)
 window.ebCostoVedi=c=>{const k=c&&PA()[c]?c:SCELTO?PAESE:suggerito();if(!PA()[k])return false;PAESE=k;SCEGLI=false;disegna();return true;};
 function disegna(){
  if(!C||!C.carb){el.innerHTML=`<h2>${T("Potere d'acquisto")}</h2><p class="small">${T("Dati non disponibili: tornano con il prossimo aggiornamento.")}</p>`;return;}
  const c=C.carb,b=C.boll||{},f=C.fase,cot=C.cot||{},ep=C.episodi||[];
  const s1=c.serie||[],s2=b.serie||[];
  const FASI=[["espansione",T("Espansione")],["ferma",T("Crescita ferma")],["contrazione",T("Contrazione")],["recessione",T("Recessione")]];
  const fTesto=f?{espansione:T("Con l'economia in crescita la domanda di energia spinge i prezzi."),ferma:T("Con la crescita ferma la domanda di energia non spinge i prezzi: pesano gli shock di offerta."),
   contrazione:T("Con il PIL in calo la domanda di energia si raffredda."),recessione:T("In recessione bollette e carburanti in media scendono.")}[f.fase]:"";
  const cotR=(nome,x)=>x?`<span><b>${T(nome)}</b> ${T("indice")} <b>${x.idx}/100</b> · ${x.idx>=80?`<em class="su">${T("concentrazione acquisti")}</em>`:x.idx<=20?`<em class="giu">${T("concentrazione vendite")}</em>`:T("neutro")}</span>`:"";
  if(SCEGLI&&Object.keys(PA()).length>1){el.innerHTML=scelta();return;}          // v9.352 prima il paese, poi i dati
  const P0=PA()[PAESE];
  if(PAESE!="IT"&&P0){el.innerHTML=panoramica()+mutuoPaese(P0,PAESE)+carbUE();return;}
  el.innerHTML=`${P0?panoramica():`<h2>${T("Potere d'acquisto")}</h2>`}
   <h3 class="cvdet">${T("Carburanti e bollette in Italia")}</h3>
   <div class="cvtesta"><span class="cvpill"><i></i>${T("Carburanti al")} ${giorno(c.al)} · ${T("bollette a")} ${mese((b.luce||{}).al)}</span></div>
   <div class="cvspie">
    ${spiaCarb(TC("Benzina"),c.b,"benzina")}${spiaCarb(TC("Gasolio"),c.g,"gasolio")}${b.luce?spiaBoll("Bolletta luce",b.luce,b.gas_eu,"luce"):""}${b.gas?spiaBoll("Bolletta gas",b.gas,b.gas_eu,"gas"):""}
   </div>
   ${carbUE()}
   <div class="cvdue">
    <div class="cvbox"><h4>${T("Di cosa è fatto un litro")}${info("",1)}</h4>${infoT(T("Accisa fissa per legge (67,29 cent dal 2026, uguale per benzina e gasolio) e IVA al 22% sul totale. Petrolio = Brent della settimana in euro al litro. Il resto è raffinazione, trasporto, distribuzione e margini: sale quando il prodotto raffinato scarseggia."),1)}
     ${comp(TC("Benzina"),c.b)}<div style="height:12px"></div>${comp(TC("Gasolio"),c.g)}</div>
    <div class="cvbox"><h4>${T("Le regole misurate sui dati")}${info("",2)}</h4>${infoT(T("Misurate sui prezzi settimanali dal 2005 (carburanti) e mensili dal 1996 (bollette), con verifica separata dal 2016. L'etichetta delle spie usa questi ritardi: quanto del movimento recente deve ancora arrivare, meno quanto il prezzo è già sopra o sotto il livello spiegato."),2)}
     <div class="cvreg"><b class="n">+10 $</b><span>${T("di Brent al barile = circa")} <b>+6 ${T("cent")}</b> ${T("al litro, quasi tutto in")} <b>${T("2 settimane")}</b>.</span></div>
     <div class="cvreg"><b class="n">${T("Rialzi")}</b><span>${T("arrivano alla pompa in 1 settimana; i")} <b>${T("ribassi")}</b> ${T("in circa 3.")}</span></div>
     <div class="cvreg"><b class="n">${T("Gas +10%")}</b><span>${T("= bollette luce e gas circa")} <b>+${fx(2.5,1)}%</b> ${T("in un anno, oltre metà entro 3 mesi.")}</span></div>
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
   <details class="cvappro"><summary>${T("Approfondimenti: fase economica, grandi operatori, episodi storici")}</summary>
   <div class="cvdue">
    ${f?`<div class="cvbox"><h4>${T("Fase economica")} · ${T("Italia")}${info("",3)}</h4>${infoT(T("Dal PIL reale trimestrale (Eurostat): due trimestri in calo = Recessione; ultimo trimestre tra −0,1% e +0,1% = Crescita ferma; sopra = Espansione; sotto −0,1% = Contrazione."),3)}
     <div class="cvfase">${FASI.map(([k,n])=>`<span class="${k==f.fase?"on":""}">${n}</span>`).join("")}</div>
     <p class="cvp">${T("PIL del trimestre")} ${sg(f.c1,1)}% (${T("precedente")} ${sg(f.c2,1)}%). ${fTesto}</p></div>`:""}
    <div class="cvbox"><h4>${T("Grandi operatori")} (COT)${info("",4)}</h4>${infoT(T("Posizione netta degli speculatori (non commercial) su 3 anni: 0 = la più corta, 100 = la più lunga. Dato di contesto: nei test dal 1998 non anticipa il Brent delle 4 settimane dopo."),4)}
     <p class="cvp cvcot">${cotR("Petrolio WTI",cot.wti)}${cotR("Gasolio",cot.gasolio)}</p></div>
   </div>
   ${ep.length?`<div class="cvbox cvep"><h4>${T("Episodi a confronto")}${info("",5)}</h4>${infoT(T("Variazione dal primo all'ultimo mese di ogni episodio. Brent in dollari, gas europeo in euro, benzina e gasolio alla pompa (MASE), luce e gas di casa = indici dei prezzi in Italia. L'ultima riga arriva all'ultimo mese disponibile."),5)}
    <div class="cvtab"><table><tr><th>${T("Episodio")}</th><th>Brent</th><th>${T("Gas Europa")}</th><th>${TC("Benzina")}</th><th>${TC("Gasolio")}</th><th>${T("Luce")}</th><th>${T("Gas casa")}</th></tr>
    ${ep.map(e=>`<tr><td>${EN?e.en:T(e.n)} <small>${mese(e.a)} → ${mese(e.z)}</small></td>${["brent","gas","benzina","gasolio","luce_c","gas_c"].map(k=>`<td class="${cls(e[k])}">${e[k]==null?"—":sg(e[k],0)+"%"}</td>`).join("")}</tr>`).join("")}</table></div>
    <div class="cvepl">${ep.map(e=>`<div class="cvepr"><b>${EN?e.en:T(e.n)}</b><small>${mese(e.a)} → ${mese(e.z)}</small>
     <div>${[["brent","Brent"],["gas",T("Gas Europa")],["benzina",TC("Benzina")],["gasolio",TC("Gasolio")],["luce_c",T("Luce")],["gas_c",T("Gas casa")]].map(([k,n])=>`<span><i>${n}</i><em class="${cls(e[k])}">${e[k]==null?"—":sg(e[k],0)+"%"}</em></span>`).join("")}</div></div>`).join("")}</div></div>`:""}</details>`;}
 // v9.292 dopo ogni disegno la Community (44b_comunita.js) rimonta i suoi pezzi: "Anche per me" e la discussione
 const disegna0=disegna;disegna=function(){disegna0();try{window.ebComunita&&ebComunita.monta();}catch(e){console.error("[EdgeValor] community:",e);}};
 disegna();
 window.ebCosto={disegna:()=>disegna(),dati:()=>C,paese:()=>PAESE,nome:c=>nomeP(c||PAESE)};
}catch(e){console.error("[EdgeValor] costo della vita:",e);}})();
