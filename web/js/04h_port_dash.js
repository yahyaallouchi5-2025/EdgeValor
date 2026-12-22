/* ---------- 04h_port_dash.js - v9.277 I PORTAFOGLI IN CIMA ALLA DASHBOARD (Ya, 06/12/2026: proposta C "stile terminale" + Metriche a tessere) ----------
   COSA MOSTRA (dati: D.port.reale_g, da portafogli.serie_reale: registro live in euro, acquisto prudente, costi inclusi):
     1) CARD "Andamento portafogli": in alto i pulsanti Conservativo / Moderato / Aggressivo / S&P 500 con il rendimento dal
        primo giorno del registro; sotto due pannelli con lo stesso asse delle date:
          - rendimento giorno per giorno (linee con area sfumata, S&P 500 in euro tratteggiato), valore di oggi in etichette colorate a destra;
          - drawdown giorno per giorno (distanza dal punto piu' alto raggiunto fino a quel giorno), a destra il peggiore di ognuno.
        CLIC su un pulsante = si vede solo quella linea (scala adattata); secondo clic sullo stesso = tutte di nuovo.
        Con un profilo scelto compare "Apri il portafoglio" (Premium) o l'invito corto a Premium (Basic).
        Mirino al passaggio del mouse: data, punti sulle linee e fumetto; sul telefono niente fumetto sopra il grafico,
        i valori del giorno compaiono nei pulsanti in alto (come TradingView).
     2) CARD "Metriche": 5 tessere con barre, calcolate dai rendimenti giornalieri del registro (nessun dato inventato):
        volatilita' annua, giorni in positivo, giorno migliore, giorno peggiore, recupero dal minimo.
        Rendimento e drawdown NON sono ripetuti qui: sono gia' nel grafico. La scelta del pulsante vale anche per le tessere.
   Le diciture "in euro, costi inclusi" e "dal 2 novembre, giorno per giorno" stanno nelle (i) (Ya, 06/12/2026).
   Il grafico si ridisegna alla larghezza vera della card (ResizeObserver): testo nitido su telefono, tablet e PC,
   e si disegna anche se la Dashboard era nascosta al primo caricamento.
   Nessun dato inventato: senza reale_g (registro non ancora partito) il riquadro resta vuoto.
   DEBUG (F12 -> Console): D.port.reale_g */
try{(function(){
 const box=$("pdash");if(!box||!D.port)return;
 const G=D.port.reale_g;
 if(!G){if(D.port.reale)box.innerHTML=ebBlocco(T("I portafogli giorno per giorno"),T("Andamento dal registro dei tre portafogli, in euro e con i costi."),{velo:true,righe:4,cls:"pdx-blk"});return;}
 // v9.194 (Ya) colori accesi: si riconoscono a colpo d'occhio (stessi in pulsanti, linee, etichette e barre)
 const COL={conservativo:"#1fe5cc",moderato:"#4f8fff",aggressivo:"#b46cff"},CSP="#8a93a3";
 const MM=["gennaio","febbraio","marzo","aprile","maggio","giugno","luglio","agosto","settembre","ottobre","novembre","dicembre"];
 const sg=(v,d=1)=>(v>0?"+":v<0?"−":"")+fx(Math.abs(v),d);
 // date nella lingua scelta (in inglese "November 2", "Nov 23 2026")
 const EN=typeof EB_LANG!="undefined"&&EB_LANG=="en",MEN=["January","February","March","April","May","June","July","August","September","October","November","December"];
 const dalTxt=EN?MEN[+G.dal.slice(5,7)-1]+" "+(+G.dal.slice(8,10)):+G.dal.slice(8,10)+" "+MM[+G.dal.slice(5,7)-1],
  gg=x=>EN?MEN[+x.slice(5,7)-1].slice(0,3)+" "+(+x.slice(8,10))+", "+x.slice(0,4):+x.slice(8,10)+" "+MM[+x.slice(5,7)-1].slice(0,3)+" "+x.slice(0,4),dx=x=>x.slice(8,10)+"/"+x.slice(5,7);
 const n=G.date.length-1;if(n<1)return;
 // curva del drawdown: distanza dal punto piu' alto raggiunto fino a quel giorno
 const uw=r=>{let pk=0;return r.map(v=>{pk=Math.max(pk,v);return (1+v/100)/(1+pk/100)*100-100;});};
 const S=(D.port.profili||[]).filter(p=>G.profili[p.id]).map(p=>({id:p.id,nome:p.nome,col:COL[p.id]||"var(--acc)",r:G.profili[p.id].r,dd:G.profili[p.id].dd}));
 if(!S.length)return;
 if(G.sp&&G.sp.r&&G.sp.r.length==n+1)S.push({id:"sp",nome:"S&P 500",nl:T("S&P 500 in euro"),col:CSP,r:G.sp.r,dd:G.sp.dd,sp:true});
 S.forEach(s=>{s.u=uw(s.r);
  // METRICHE dai rendimenti giornalieri (variazione da una chiusura alla successiva)
  const d=s.r.slice(1).map((v,i)=>((1+v/100)/(1+s.r[i]/100)-1)*100),m=d.reduce((a,b)=>a+b,0)/d.length;
  s.m={vol:d.length>1?Math.sqrt(d.reduce((a,x)=>a+(x-m)**2,0)/(d.length-1))*Math.sqrt(252):0,
   pos:d.filter(x=>x>0).length/d.length*100,pn:d.filter(x=>x>0).length,tot:d.length,
   best:Math.max(...d),worst:Math.min(...d),rec:((1+s.r[n]/100)/(1+Math.min(...s.r)/100)-1)*100};});
 const ult=s=>s.r[n];
 // v9.289 DASHBOARD SMART (Ya, 07/12/2026): il grafico e le Metriche stanno nella pagina Portafogli (#pdash dentro #port);
 //   in Dashboard resta la SINTESI: un riquadro nella riga in alto (#kpis, accanto a Clima, Posizioni estreme e Prossimo
 //   dato) con il rendimento dal primo giorno del registro di ogni profilo e dell'S&P 500. Stessi numeri del grafico.
 {const kp=$("kpis");
  if(kp&&!kp.querySelector(".kz5")){
   const ico='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19h16"/><path d="M5 15l4-4 3 3 6-7"/></svg>';
   const v=x=>`<b class="${x<0?"giu":x>0?"su":""}">${sg(x)}%</b>`;
   kp.insertAdjacentHTML("beforeend",`<a class="kz kz5" href="#port" data-vai="port" title="${T("Vai ai portafogli")}">
    <div class="kzt"><span class="kzico">${ico}</span><h3>${T("I portafogli")}<small class="kzper">${T("dal")} ${dalTxt}</small></h3><span class="kzvai" aria-hidden="true">&rsaquo;</span></div>
    <div class="kzpf">${S.filter(x=>!x.sp).map(x=>`<span style="--c:${x.col}"><i>${esc(x.nome)}</i>${v(ult(x))}</span>`).join("")}</div>
    ${S.find(x=>x.sp)?`<div class="kzn" title="${T("Dal")} ${dalTxt}">S&amp;P 500 ${T("in euro")} ${sg(ult(S.find(x=>x.sp)))}%</div>`:""}</a>`);}}
 let foco=null,primo=true;   // foco: la sola linea mostrata (null = tutte)
 const info=t=>`<details class="info"><summary title="${T("Come si legge")}" aria-label="${T("Informazioni")}">i</summary><div>${t}</div></details>`;
 const passo=(a,b,k)=>[0.5,1,2,5,10,20,25,50].find(x=>(b-a)/x<=k)||100;
 const tick=(mi,ma,p)=>{const t=[];for(let v=Math.ceil(mi/p)*p;v<=ma+1e-9;v+=p)t.push(+v.toFixed(2));return t;};

 /* ---------- grafico: due pannelli (rendimento e drawdown) con lo stesso asse delle date ---------- */
 function grafico(el){
  const W=Math.round(el.clientWidth);if(W<200)return;el.dataset.w=W;
  const tel=W<520,H1=tel?220:270,H2=tel?120:140,GAP=26,L=tel?34:44,R=tel?64:78,T0=14,B=24,X=i=>L+i/n*(W-L-R);
  const vis=foco?S.filter(s=>s.id==foco):S,prof=vis.filter(s=>!s.sp);
  // scala in alto: minimo e massimo veri delle linee visibili, piu' lo 0%
  const all=vis.flatMap(s=>s.r),mi=Math.min(...all,0)-.6,ma=Math.max(...all,0)+.6,Y=v=>T0+(ma-v)/(ma-mi)*(H1-T0-8);
  const tk=tick(mi,ma,passo(mi,ma,tel?4:6));
  // scala del drawdown (pannello sotto)
  const y0=H1+GAP,umi=Math.min(...vis.flatMap(s=>s.u))-.6,YU=v=>y0+8+(0-v)/(0-umi)*(H2-8-B),tku=tick(umi,0,passo(umi,0,tel?2:3));
  const H=y0+H2,fade=primo?" fade":"",draw=primo?" draw":"";
  const pl=(a,Yf)=>a.map((v,i)=>X(i).toFixed(1)+","+Yf(v).toFixed(1)).join(" ");
  const area=(a,yb,Yf)=>`M${X(0)},${yb}L${pl(a,Yf).split(" ").join("L")}L${X(n)},${yb}Z`;
  // sfumature: dal punto piu' alto della linea fino in fondo al pannello; piu' intense con una sola linea
  const fo=foco?.42:.15,uo=foco?.5:.2;
  const grad=prof.map(s=>`<linearGradient id="pxa-${s.id}" gradientUnits="userSpaceOnUse" x1="0" y1="${Y(Math.max(...s.r))}" x2="0" y2="${H1}"><stop offset="0" stop-color="${s.col}" stop-opacity="${fo}"/><stop offset=".5" stop-color="${s.col}" stop-opacity="${fo*.35}"/><stop offset="1" stop-color="${s.col}" stop-opacity="0"/></linearGradient>
   <linearGradient id="pxu-${s.id}" gradientUnits="userSpaceOnUse" x1="0" y1="${YU(0)}" x2="0" y2="${YU(Math.min(...s.u))}"><stop offset="0" stop-color="${s.col}" stop-opacity="0"/><stop offset="1" stop-color="${s.col}" stop-opacity="${uo}"/></linearGradient>`).join("");
  // etichette a destra distanziate se vicine, sempre dentro il loro pannello
  const sposta=(a,d,lo,hi)=>{a.sort((p,q)=>p.y-q.y);for(let i=1;i<a.length;i++)if(a[i].y-a[i-1].y<d)a[i].y=a[i-1].y+d;
   for(let i=a.length-1;i>=0;i--){const m=i==a.length-1?hi:a[i+1].y-d;if(a[i].y>m)a[i].y=m;}for(let i=0;i<a.length;i++){const m=i?a[i-1].y+d:lo;if(a[i].y<m)a[i].y=m;}return a;};
  const lab=sposta(vis.map(s=>({s,y:Y(ult(s))})),20,T0+8,H1-12),labU=sposta(vis.map(s=>({s,y:YU(s.dd)})),20,y0+10,H-B-12);
  const bw=R-10;
  const badge=(o,v,yv)=>{const c=o.s.col,sp=o.s.sp;return `${yv==null?"":`<path d="M${X(n)+5},${yv}L${W-R+4},${o.y}" stroke="${c}" stroke-width="1" opacity=".7"/>`}
   <rect x="${W-R+5}" y="${o.y-9.5}" width="${bw}" height="19" rx="5" fill="${sp?"#1b1f27":c}" stroke="${sp?c:"none"}"/>
   <text x="${W-R+5+bw/2}" y="${o.y+4}" text-anchor="middle" class="pxb${sp?" sp":""}">${sg(v)}%</text>`;};
  const xi=[0,Math.round(n/4),Math.round(n/2),Math.round(3*n/4),n].filter((v,i,a)=>a.indexOf(v)==i&&(!tel||i%2==0));
  el.innerHTML=`<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="pxg" role="img" aria-label="${T("Andamento portafogli")}">
   <defs>${grad}</defs>
   ${tk.map(v=>`<line x1="${L}" x2="${W-R}" y1="${Y(v)}" y2="${Y(v)}" class="${v==0?"z":"gl"}"/><text x="${L-8}" y="${Y(v)+4}" text-anchor="end">${v==0?"0%":sg(v,0)+"%"}</text>`).join("")}
   ${prof.map(s=>`<path class="${fade}" d="${area(s.r,H1,Y)}" fill="url(#pxa-${s.id})"/>`).join("")}
   ${vis.map(s=>s.sp?`<polyline class="ln${fade}" points="${pl(s.r,Y)}" stroke="${s.col}" stroke-width="${foco?2:1.5}" stroke-dasharray="5 4"/>`
     :`<polyline class="ln${draw}" points="${pl(s.r,Y)}" stroke="${s.col}" stroke-width="${foco?3:2.4}" style="filter:drop-shadow(0 0 4px ${s.col}88)"/>
       <circle class="${fade}" cx="${X(n)}" cy="${Y(ult(s))}" r="4.5" fill="${s.col}" stroke="#0b0d11" stroke-width="2"/>`).join("")}
   ${lab.map(o=>badge(o,ult(o.s),Y(ult(o.s)))).join("")}
   <line x1="0" x2="${W}" y1="${H1+6}" y2="${H1+6}" class="sep"/>
   <text x="${L}" y="${y0-2}" class="pxt">${T("Drawdown")}</text>
   ${tku.map(v=>`<line x1="${L}" x2="${W-R}" y1="${YU(v)}" y2="${YU(v)}" class="${v==0?"z":"gl"}"/><text x="${L-8}" y="${YU(v)+4}" text-anchor="end">${v==0?"0%":sg(v,0)+"%"}</text>`).join("")}
   ${prof.map(s=>`<path class="${fade}" d="${area(s.u,YU(0),YU)}" fill="url(#pxu-${s.id})"/>`).join("")}
   ${vis.map(s=>`<polyline class="ln${s.sp?fade:draw}" points="${pl(s.u,YU)}" stroke="${s.col}" stroke-width="${s.sp?(foco?2:1.4):foco?2.4:1.9}" ${s.sp?'stroke-dasharray="5 4"':""}/>`).join("")}
   ${labU.map(o=>badge(o,o.s.dd,null)).join("")}
   ${xi.map(i=>`<text class="xd" data-x="${X(i)}" x="${X(i)}" y="${H-5}" text-anchor="${i==0?"start":i==n?"end":"middle"}">${dx(G.date[i])}</text>`).join("")}
   <g class="mir" style="display:none"><line class="cx" y1="${T0}" y2="${H-B+4}"/>
    ${vis.map(s=>`<circle class="pr" data-s="${s.id}" r="4" fill="${s.col}" stroke="#0b0d11" stroke-width="2"/><circle class="pu" data-s="${s.id}" r="3" fill="${s.col}" stroke="#0b0d11" stroke-width="1.5"/>`).join("")}
    <rect class="dl" y="${H-19}" width="58" height="18" rx="5"/><text class="dt" y="${H-6}" text-anchor="middle"></text></g></svg>`;
  primo=false;
  // lunghezza vera delle linee per l'animazione di apertura
  el.querySelectorAll("polyline.draw").forEach(p=>{try{p.style.setProperty("--len",Math.ceil(p.getTotalLength()));}catch(e){}});
  // MIRINO: linea verticale su entrambi i pannelli, punti sulle linee, data in basso, fumetto (PC) o valori nei pulsanti (telefono)
  const svg=el.querySelector("svg"),mir=svg.querySelector(".mir"),tp=document.createElement("div");tp.className="pxtip";tp.hidden=true;el.appendChild(tp);
  const chips=()=>box.querySelectorAll(".pxc[data-p]");
  const ripristina=()=>chips().forEach(c=>{const q=S.find(s=>s.id==c.dataset.p),b=c.querySelector("b");b.textContent=sg(ult(q))+"%";b.className=ult(q)<0?"giu":"su";});
  const mv=e=>{const r=svg.getBoundingClientRect(),cx=(e.touches?e.touches[0].clientX:e.clientX)-r.left;
   let i=Math.round((cx-L)/(W-L-R)*n);i=Math.max(0,Math.min(n,i));const x=X(i);
   mir.style.display="";const ln=mir.querySelector(".cx");ln.setAttribute("x1",x);ln.setAttribute("x2",x);
   vis.forEach(s=>{const a=mir.querySelector(`.pr[data-s="${s.id}"]`),b=mir.querySelector(`.pu[data-s="${s.id}"]`);
    a.setAttribute("cx",x);a.setAttribute("cy",Y(s.r[i]));b.setAttribute("cx",x);b.setAttribute("cy",YU(s.u[i]));});
   const lx=Math.min(Math.max(x,L+29),W-R-29),dl=mir.querySelector(".dl"),dt=mir.querySelector(".dt");dl.setAttribute("x",lx-29);dt.setAttribute("x",lx);dt.textContent=dx(G.date[i]);
   svg.querySelectorAll(".xd").forEach(t=>t.style.opacity=Math.abs(+t.dataset.x-lx)<52?0:1);
   if(tel){chips().forEach(c=>{const q=S.find(s=>s.id==c.dataset.p),b=c.querySelector("b");b.textContent=sg(q.r[i])+"%";b.className=q.r[i]<0?"giu":"su";});return;}
   tp.innerHTML=`<b>${gg(G.date[i])}</b>`+[...vis].sort((a,b)=>b.r[i]-a.r[i]).map(s=>`<div><span><i style="background:${s.col}"></i>${esc(s.nl||s.nome)}</span><em class="${s.r[i]<0?"giu":s.r[i]>0?"su":""}">${sg(s.r[i],2)}%<small>dd ${sg(s.u[i])}%</small></em></div>`).join("");
   tp.hidden=false;const w=tp.offsetWidth;tp.style.left=(x+14+w>r.width?Math.max(4,x-w-14):x+14)+"px";};
  const via=()=>{tp.hidden=true;mir.style.display="none";svg.querySelectorAll(".xd").forEach(t=>t.style.opacity=1);ripristina();};
  svg.addEventListener("pointermove",mv);svg.addEventListener("pointerdown",mv);svg.addEventListener("touchmove",mv,{passive:true});
  svg.addEventListener("pointerleave",e=>{if(e.pointerType!="touch")via();});   // col dito il mirino resta 1,5 s dopo il tocco
  svg.addEventListener("touchend",()=>setTimeout(via,1500));
 }

 /* ---------- Metriche: 5 tessere con barre (stessa scelta del pulsante in alto) ---------- */
 const MET=[{k:"vol",n:"Volatilità annua",d:"oscillazione media",f:v=>fx(v,1)+"%"},
  {k:"pos",n:"Giorni in positivo",d:"sul totale",f:v=>fx(v,0)+"%",x:s=>s.m.pn+" "+T("su")+" "+s.m.tot},
  {k:"best",n:"Giorno migliore",d:"variazione in un giorno",f:v=>sg(v,2)+"%",c:1},
  {k:"worst",n:"Giorno peggiore",d:"variazione in un giorno",f:v=>sg(v,2)+"%",c:1},
  {k:"rec",n:"Recupero dal minimo",d:"dal punto più basso a oggi",f:v=>sg(v)+"%",c:1}];
 function metriche(){const vis=foco?S.filter(s=>s.id==foco):S;
  return MET.map(m=>{const mx=Math.max(...S.map(s=>Math.abs(s.m[m.k])))||1;   // scala comune a tutti: le barre restano confrontabili anche con un solo profilo
   return `<div class="pxm-t"><h5>${T(m.n)}</h5>${vis.map(s=>`<div class="pxm-b${s.sp?" sp":""}" style="--c:${s.col}" title="${esc(s.nl||s.nome)}${m.x?": "+m.x(s):""}">
    <span class="pxm-tr"><i style="width:${(Math.abs(s.m[m.k])/mx*100).toFixed(0)}%"></i></span><b class="${m.c?(s.m[m.k]<0?"giu":"su"):""}">${m.f(s.m[m.k])}</b></div>`).join("")}</div>`;}).join("");}

 // v9.548 da quante settimane esiste il registro: scritto accanto al titolo, e finche' sono poche lo diciamo
 const SETT=Math.max(1,Math.floor((Date.now()-new Date(G.dal))/6048e5));
 function disegna(){
  const sel=S.find(s=>s.id==foco&&!s.sp);
  box.innerHTML=`<div class="pdx"><div class="pdx-h"><h3>${T("Registro dal vivo")}</h3><span class="pdx-l"><i></i>${T("dal")} ${dalTxt}${EN?",":""} ${G.dal.slice(0,4)} · ${SETT} ${T(SETT==1?"settimana":"settimane")}</span></div>
   <p class="pdx-n">${T("Ogni mese registrato, anche quelli negativi.")}${SETT<26?" "+SETT+" "+T(SETT==1?"settimana è poca per un giudizio.":"settimane sono poche per un giudizio."):""}</p>
   <div class="pxc-card"><div class="pxc-h"><b>${T("Andamento portafogli")}</b>${info(T("In euro, costi inclusi. In alto il rendimento dal primo giorno del registro; sotto il drawdown, cioè quanto ogni portafoglio è sotto il suo punto più alto, e a destra il peggiore. Tocca un profilo per vedere solo quello, toccalo di nuovo per vederli tutti."))}
    ${/* v9.551 tolto "Apri il portafoglio": il registro e' gia' dentro la scheda Portafogli, il pulsante portava dove si era gia' */""}
    <div class="pxc-l">${S.map(s=>`<button type="button" class="pxc${s.sp?" sp":""}${foco==s.id?" on":foco?" off":""}" data-p="${s.id}" style="--c:${s.col}" aria-pressed="${foco==s.id}" title="${s.sp?T("S&P 500 in euro, stesso periodo"):T("Mostra solo")+" "+esc(s.nome)}"><i></i><span>${esc(s.nome)}</span><b class="${ult(s)<0?"giu":"su"}">${sg(ult(s))}%</b></button>`).join("")}</div></div>
    <div class="pxc-g"></div></div>
   ${EB_PREMIUM?"":`<div class="pdx-inv" hidden><span class="plk-ico">${LUCCHETTO}</span><span class="pdx-invt"><b></b><small>${T("È un investimento, non un abbonamento.")}</small></span><button type="button" class="plk-b" data-premium>${T("Passa a Premium")}</button></div>`}
   <div class="pxm"><div class="pxc-h"><b>${T("Metriche")}</b>${info(T("Dal")+" "+dalTxt+", "+T("giorno per giorno, sulle chiusure del registro.")+" "+T("Volatilità annua: quanto oscilla in media il valore, riportata a un anno. Giorni in positivo: quota di giorni chiusi in guadagno. Giorno migliore e peggiore: la variazione più ampia in un solo giorno. Recupero dal minimo: rendimento dal punto più basso a oggi."))}</div>
    <div class="pxm-g">${metriche()}</div></div></div>`;
  const g=box.querySelector(".pxc-g");grafico(g);
  // clic su un pulsante: solo quella linea; di nuovo sullo stesso: tutte
  box.querySelectorAll(".pxc[data-p]").forEach(b=>b.onclick=()=>{foco=foco==b.dataset.p?null:b.dataset.p;disegna();});
  // v9.254 Basic: "Apri il portafoglio" mostra l'invito corto a Premium; Premium: apre il profilo nella scheda Portafogli
  const ap=box.querySelector(".pxc-apri");if(ap)ap.onclick=()=>{const id=ap.dataset.apri,nm=(S.find(s=>s.id==id)||{}).nome||"";
   if(!EB_PREMIUM){const v=box.querySelector(".pdx-inv");if(v){v.hidden=!v.hidden;v.querySelector("b").textContent=T("Cosa comprare nel")+" "+nm+T(", quanto e quando");if(!v.hidden)v.scrollIntoView({block:"nearest",behavior:"smooth"});}return;}
   try{localStorage.setItem("ebProfilo",id);}catch(e){}
   if(window.ebPortScegli)ebPortScegli(id);try{go("port");}catch(e){}scrollTo({top:0,behavior:"smooth"});};
  // si ridisegna quando cambia la larghezza (rotazione, finestra, Dashboard mostrata dopo)
  if(window.ResizeObserver){if(box._ro)box._ro.disconnect();let t;box._ro=new ResizeObserver(()=>{clearTimeout(t);t=setTimeout(()=>{if(Math.round(g.clientWidth)!=+(g.dataset.w||0))grafico(g);},120);});box._ro.observe(g);}
 }
 disegna();
})();}catch(e){console.warn("[EdgeValor] portafogli in dashboard",e);}
