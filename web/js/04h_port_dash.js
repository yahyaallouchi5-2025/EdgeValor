/* ---------- 04h_port_dash.js - v9.191 I PORTAFOGLI IN CIMA ALLA DASHBOARD (Ya, 04/12/2026: "stupendo, per tutti i Premium") ----------
   COSA MOSTRA (dati: D.port.reale_g, da portafogli.serie_reale: registro live in euro, acquisto prudente, costi inclusi):
     1) TRE CARD, una per profilo, con il suo colore (verde acqua, blu, viola): rendimento dal primo giorno del registro
        a oggi e la linea giorno per giorno. Toccandole si apre il profilo nella scheda Portafogli;
     2) GRAFICO "Andamento dal registro": le tre linee, lo 0% tratteggiato, il valore di oggi a destra;
     3) RIQUADRO "Registro": drawdown massimo di ogni profilo e dell'S&P 500 in euro sullo stesso tratto.
   BASIC (v9.254): reale_g e' pubblico; il clic su una card apre l'invito corto a Premium (.pdx-inv) invece della scheda.
   Nessun dato inventato: senza reale_g (registro non ancora partito) il riquadro resta vuoto.
   DEBUG (F12 -> Console): D.port.reale_g */
try{(function(){
 const box=$("pdash");if(!box||!D.port)return;
 const G=D.port.reale_g;
 if(!G){if(D.port.reale)box.innerHTML=ebBlocco(T("I portafogli giorno per giorno"),T("Andamento dal registro dei tre portafogli, in euro e con i costi."),{velo:true,righe:4,cls:"pdx-blk"});return;}
 // v9.194 (Ya) colori accesi: si riconoscono a colpo d'occhio (stessi in card, linee e drawdown)
 const COL={conservativo:"#1fe5cc",moderato:"#4f8fff",aggressivo:"#b46cff"},RIS={conservativo:"basso",moderato:"medio",aggressivo:"alto"};
 const MM=["gennaio","febbraio","marzo","aprile","maggio","giugno","luglio","agosto","settembre","ottobre","novembre","dicembre"];
 const sg=(v,d=1)=>(v>0?"+":v<0?"−":"")+fx(Math.abs(v),d);
 const dalTxt=+G.dal.slice(8,10)+" "+MM[+G.dal.slice(5,7)-1];
 const prof=(D.port.profili||[]).filter(p=>G.profili[p.id]).map(p=>({id:p.id,nome:p.nome,col:COL[p.id]||"var(--acc)",r:G.profili[p.id].r,dd:G.profili[p.id].dd}));
 if(!prof.length)return;
 const ult=s=>s.r[s.r.length-1];
 // linea piccola della card (con lo 0% tratteggiato)
 function spark(s){const W=110,H=36,v=s.r,mi=Math.min(...v,0),ma=Math.max(...v,0),k=(ma-mi)||1,n=Math.max(1,v.length-1);
  const p=v.map((y,i)=>`${(i/n*W).toFixed(1)},${(H-3-(y-mi)/k*(H-6)).toFixed(1)}`),z=(H-3-(0-mi)/k*(H-6)).toFixed(1);
  return `<svg viewBox="0 0 ${W} ${H}" class="pdx-sp" aria-hidden="true"><line x1="0" x2="${W}" y1="${z}" y2="${z}" class="z"/>
   <defs><linearGradient id="pg-${s.id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.col}" stop-opacity=".38"/><stop offset="1" stop-color="${s.col}" stop-opacity="0"/></linearGradient></defs>
   <path d="M${p.join("L")}L${W},${H}L0,${H}Z" fill="url(#pg-${s.id})"/><polyline points="${p.join(" ")}" stroke="${s.col}"/></svg>`;}
 const cards=prof.map(s=>`<button type="button" class="pdx-c" data-p="${s.id}" style="--pc:${s.col}" title="${T("Apri il portafoglio")}">
  <span class="pdx-ct"><b>${esc(s.nome)}</b><em>${T("Rischio "+RIS[s.id])}</em></span>
  <span class="pdx-cb"><span><b class="pdx-v ${ult(s)<0?"giu":"su"}">${sg(ult(s))}%</b><small>${T("dal")} ${dalTxt}</small></span>${spark(s)}</span></button>`).join("");
 // grafico grande: 5 date sull'asse, valore di oggi a destra (etichette distanziate se vicine)
 function grafico(){const tel=innerWidth<=640,GW=tel?360:640,GH=tel?230:210,L=tel?36:42,R=tel?132:150,   // v9.258 a destra nome + valore   // telefono: disegno piu' stretto, scritte leggibili
  Tp=12,B=26,n=Math.max(1,G.date.length-1),all=prof.flatMap(s=>s.r),
   mi=Math.floor(Math.min(...all,0))-0.5,ma=Math.ceil(Math.max(...all,0))+0.5,X=i=>L+i/n*(GW-L-R),Y=v=>Tp+(ma-v)/(ma-mi)*(GH-Tp-B);
  // v9.194 (Ya) SCALA AUTOMATICA: minimo e massimo veri delle tre linee (piu' 0%), passo rotondo per circa 5 righe
  const passo=[1,2,5,10,20,25,50,100].find(x=>(ma-mi)/x<=6)||200,tk=[];
  for(let v=Math.ceil(mi/passo)*passo;v<=ma+1e-9;v+=passo)tk.push(Math.round(v));
  const xi=[...new Set([0,Math.round(n/4),Math.round(n/2),Math.round(3*n/4),n])];
  const lab=prof.map(s=>({s,y:Y(ult(s))})).sort((a,b)=>a.y-b.y);for(let i=1;i<lab.length;i++)if(lab[i].y-lab[i-1].y<15)lab[i].y=lab[i-1].y+15;
  const d=x=>x.slice(8,10)+"/"+x.slice(5,7);
  return `<svg viewBox="0 0 ${GW} ${GH}" class="pdx-g" role="img" aria-label="${T("Andamento dal registro")}">
   ${tk.map(v=>`<line x1="${L}" x2="${GW-R}" y1="${Y(v)}" y2="${Y(v)}" class="${v==0?"z":"gl"}"/><text x="${L-8}" y="${Y(v)+4}" text-anchor="end">${v==0?"0%":sg(v,0)+"%"}</text>`).join("")}
   ${xi.map(i=>`<text x="${X(i)}" y="${GH-6}" text-anchor="middle">${d(G.date[i])}</text>`).join("")}
   ${prof.map(s=>`<polyline class="ln" points="${s.r.map((v,i)=>X(i).toFixed(1)+","+Y(v).toFixed(1)).join(" ")}" stroke="${s.col}" style="--c:${s.col}"/><circle cx="${X(n)}" cy="${Y(ult(s))}" r="3.5" fill="${s.col}"/>`).join("")}
   ${lab.map(o=>`<text x="${GW-R+9}" y="${o.y+4}" class="el" fill="${o.s.col}">${sg(ult(o.s))}% <tspan class="eln">${esc(o.s.nome)}</tspan></text>`).join("")}</svg>`;}
 // v9.194 (Ya: "non l'ho capita") DRAWDOWN MASSIMO spiegato in una riga + barra del colore del profilo; numeri in bianco
 const mxDD=Math.max(0.1,...prof.map(s=>Math.abs(s.dd)));
 const rDD=(nome,col,v,cl)=>`<div class="pdx-r${cl||""}"><span><i style="background:${col}"></i>${nome}</span><em class="pdx-ddb"><i style="width:${(Math.abs(v)/mxDD*100).toFixed(0)}%;background:${col}"></i></em><b>${sg(v)}%</b></div>`;
 const reg=`<div class="pdx-s"><h4>${T("Metriche")}<details class="info"><summary title="${T("Come si legge")}" aria-label="${T("Informazioni")}">i</summary><div>${T("Drawdown: distanza massima dal punto più alto raggiunto in precedenza. Esempio: −3,9% = nel momento peggiore il portafoglio valeva il 3,9% in meno del suo massimo.")}</div></details></h4>
  <p class="pdx-sub">${T("La perdita più ampia dal punto più alto, dal")} ${dalTxt}</p>
  ${prof.map(s=>rDD(esc(s.nome),s.col,s.dd,`" data-p="${s.id}" role="button" tabindex="0`)).join("")}</div>`;
 box.innerHTML=`<div class="pdx"><div class="pdx-h"><h3>${T("I portafogli")}</h3><span class="pdx-l"><i></i>${T("Registro dal")} ${dalTxt} ${G.dal.slice(0,4)}</span></div>
  ${/* v9.258 (Ya, 06/12/2026: "i colori mi confondono, doppione sopra e sotto") tolte le 3 card in alto: il grafico ha
       nome e valore di ogni profilo a destra, "Metriche" il drawdown; un clic su un profilo apre il portafoglio */""}

  <div class="pdx-gr"><div class="pdx-gc"><div class="pdx-gh"><b>${T("Andamento portafogli")}</b><span>${T("in euro, costi inclusi")}</span></div>${grafico()}</div>${reg}</div>
  ${EB_PREMIUM?"":`<div class="pdx-inv" hidden><span class="plk-ico">${LUCCHETTO}</span><span class="pdx-invt"><b></b><small>${T("È un investimento, non un abbonamento.")}</small></span><button type="button" class="plk-b" data-premium>${T("Passa a Premium")}</button></div>`}</div>`;
 // v9.254 (Ya, 05/12/2026) Basic: i portafogli si vedono; il clic su un profilo apre un invito corto a Premium sotto le card
 box.querySelectorAll(".pdx-r[data-p]").forEach(b=>b.onclick=b.onkeydown=e=>{if(e.type=="keydown"&&e.key!="Enter")return;if(!EB_PREMIUM){const v=box.querySelector(".pdx-inv");if(v){v.hidden=!v.hidden&&v.dataset.p==b.dataset.p;v.dataset.p=b.dataset.p;
   v.querySelector("b").textContent=T("Cosa comprare nel")+" "+b.querySelector("span").textContent.trim()+T(", quanto e quando");if(!v.hidden)v.scrollIntoView({block:"nearest",behavior:"smooth"});}return;}
  try{localStorage.setItem("ebProfilo",b.dataset.p);}catch(e){}
  if(window.ebPortScegli)ebPortScegli(b.dataset.p);try{go("port");}catch(e){}scrollTo({top:0,behavior:"smooth"});});
})();}catch(e){console.warn("[EdgeValor] portafogli in dashboard",e);}
