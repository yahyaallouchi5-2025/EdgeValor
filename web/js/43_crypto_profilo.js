
/* ---------- 43_crypto_profilo.js - v8.01 PROFILO DI UNA MONETA (scheda Crypto) ----------
   Usato da 42_crypto.js quando si tocca una riga della tabella: ebCryptoProfilo.html(m, aiuti) disegna il profilo
   (descrizione, numeri chiave, supply) e ebCryptoProfilo.grafico(box, m, aiuti) il grafico settimanale di 3 anni
   con la linea del massimo storico. "aiuti" = formati in comune (prezzo, %, colori, grandi numeri, data, icona).
   Separato da 42_crypto.js solo per tenere piccoli i file. DEBUG: ebCryptoProfilo */
try{(function(){
 function html(m,A){const {pr,pc,cl,gr,gg,ico}=A;
  // v9.597 drawdown dal massimo, volatilita' e volume di 24 ore tornano qui: la riga della tabella ora ha solo prezzo e
  //   variazioni. Per Bitcoin, sotto il grafico, il ciclo dell'halving (v9.03)
  const adm=true;                                          // v9.09 aperto a tutti (ok di Ya, 24/11/2026)
  const fatti=[["Massimo storico",`${pr(m.ath)}`,gg(m.ath_d)],...(m.atl!=null?[["Minimo storico",`${pr(m.atl)}`,gg(m.atl_d)]]:[]),["Drawdown dal massimo",`<span class="${cl(m.dd)}">${pc(m.dd)}</span>`,""],
   ["Ultimi 12 mesi",`<span class="${cl(m.v1a)}">${pc(m.v1a)}</span>`,""],["Da inizio anno",`<span class="${cl(m.vytd)}">${pc(m.vytd)}</span>`,""],
   ["Volatilit&agrave; 30 giorni",m.vol30==null?"&ndash;":fx(m.vol30,0)+"%","annua"],["Volume 24 ore",gr(m.volu,"&nbsp;$"),""],["Volume medio 30 giorni",gr(m.volm,"&nbsp;$"),"al giorno"],
   ...(m.mcap?[["Capitalizzazione",gr(m.mcap,"&nbsp;$"),m.quota!=null?fx(m.quota,1)+"% della tabella":""]]:[])];
  const sup=m.circ||m.max?`<div class="cysup"><div><small>In circolazione</small><b>${m.circ?(m.circ_stima?"&asymp;&nbsp;":"")+gr(m.circ):"&ndash;"}</b></div>
    <div><small>Massima</small><b>${m.max?gr(m.max):"Senza tetto"}</b></div>
    ${m.circ_pct!=null?`<i class="cybar"><i style="width:${Math.min(100,m.circ_pct)}%"></i></i><span>${fx(m.circ_pct,1)}% gi&agrave; in circolazione</span>`:""}</div>`:"";
  return `<div class="cyprof" data-p="${esc(m.s)}">
   <p class="cydesc"><span class="cytag">${esc(m.cat)} &middot; nata nel ${m.anno}</span>${esc(EB_LANG=="en"&&m.desc_en||m.desc)}${m.chi?`<span class="cychi"><b>${T("Chi c'è dietro")}</b>: ${esc(EB_LANG=="en"&&m.chi_en||m.chi)}</span>`:""}<button type="button" class="cygbtn" onclick="event.stopPropagation();apriGrafico('${D.assets&&D.assets[m.s]?"a":"c"}:${esc(m.s)}')">${T("Apri il grafico a candele")}</button></p>
   <div class="cypcorpo"><div class="cysx"><div class="cygraf" data-g="${esc(m.s)}"><div class="cygtip"></div><svg role="img" aria-label="Prezzo di ${esc(m.n)}, ultimi 3 anni"></svg></div>${adm&&m.ciclo?halving(m.ciclo,A):""}</div>
    <div class="cyfatti">${fatti.map((f,i)=>`<div${i==fatti.length-1&&fatti.length%2?' class="largo"':""}><small>${f[0]}</small><b>${f[1]}</b>${f[2]?`<span>${f[2]}</span>`:""}</div>`).join("")}${sup}</div></div>${studioDD(m,A)}</div>`;}
 /* v9.205 STUDIO DEI DRAWDOWN (Ya, 04/12/2026: "ogni volta che hanno subito un drawdown dal massimo del X%, quanto hanno
      reso e in quanto tempo, per capire quanto sono volatili"). Dati: m.dd_st e D.crypto.dd_tutte (cot_radar/crypto.py,
      sintesi_dd). Una riga per soglia: volte, rendimento mediano a 3 e 12 mesi, quante volte positivo a 12 mesi,
      drawdown ulteriore mediano prima di tornare al massimo, tempo mediano per tornarci. Evidenziata la riga di oggi
      (la soglia piu' profonda gia' superata dal drawdown attuale). Interruttore: questa moneta / tutte le cripto. */
 let DDS="m";                                            // "m" = questa moneta, "t" = tutte le cripto insieme
 function studioDD(m,A){const tutte=(typeof D!="undefined"&&D.crypto&&D.crypto.dd_tutte)||null,st=DDS=="t"&&tutte?tutte:m.dd_st;
  if(!m.dd_st||!Object.keys(m.dd_st).length)return "";
  const {pc,cl}=A,K=Object.keys(st).map(Number).sort((a,b)=>a-b),ora=K.filter(k=>-m.dd>=k).pop();
  const mesi=g=>g==null?"–":g<60?g+" "+T("giorni"):Math.round(g/30.4)+" "+T("mesi");
  const cella=(v,l)=>v==null?`<td class="flat" data-l="${l}">–</td>`:`<td data-l="${l}"><b class="${cl(v)}">${pc(v,0)}</b></td>`;
  const righe=K.map(k=>{const x=st[k];return `<tr${k==ora?' class="ora"':""}><td><b class="down">−${k}%</b>${k==ora?`<small>${T("oggi")}</small>`:""}</td><td data-l="${T("Casi")}">${x.n}</td>${cella(x.r3,T("3 mesi dopo"))}${cella(x.r12,T("12 mesi dopo"))}
   <td data-l="${T("In rialzo dopo 12 mesi")}">${x.n12?`<span class="dds-pos"><i style="width:${(x.pos12/x.n12*100).toFixed(0)}%"></i></span>${x.pos12}/${x.n12}`:"–"}</td>${cella(x.fondo,T("Ulteriore drawdown"))}<td data-l="${T("Ritorno al massimo")}">${x.rec==null?'<span class="flat">'+T("mai")+"</span>":mesi(Math.round(x.rec))}${x.nrec<x.n?`<small>${x.nrec}/${x.n}</small>`:""}</td></tr>`;}).join("");
  return `<div class="dds"><div class="dds-h"><h4>${T("Dopo i grandi drawdown")} <details class="info"><summary title="${T("Come si legge")}" aria-label="${T("Informazioni")}">i</summary><div>${T("Ogni riga conta le volte in cui il prezzo è sceso almeno di quella percentuale dal massimo raggiunto fino a quel giorno (una volta per ciclo). Si contano i casi da quando la moneta ha scambi medi di almeno 10 milioni di dollari al giorno. Rendimenti mediani dalla chiusura di quel giorno: metà dei casi ha fatto meglio, metà peggio. «Ulteriore drawdown» = quanto è sceso ancora prima di tornare al massimo; «Ritorno al massimo» = tempo mediano per tornarci, con quante volte ci è tornata.")}</div></details></h4>
   ${tutte?`<div class="dds-sw" role="group"><button type="button" data-dds="m" class="${DDS=="m"?"on":""}">${esc(m.s)}</button><button type="button" data-dds="t" class="${DDS=="t"?"on":""}">${T("Tutte le cripto")}</button></div>`:""}</div>
   <p class="dds-oggi">${T("Oggi")}: <b class="${cl(m.dd)}">${pc(m.dd,1)}</b> ${T("dal massimo storico")}${DDS!="t"&&m.dd_dal?` · ${T("casi contati dal")} ${m.dd_dal.slice(5,7)}/${m.dd_dal.slice(0,4)}`:""}</p>
   <div class="dds-t"><table><thead><tr><th>${T("Drawdown")}</th><th>${T("Casi")}</th><th>${T("3 mesi dopo")}</th><th>${T("12 mesi dopo")}</th><th>${T("In rialzo dopo 12 mesi")}</th><th>${T("Ulteriore drawdown")}</th><th>${T("Ritorno al massimo")}</th></tr></thead><tbody>${righe}</tbody></table></div></div>`;}
 // interruttore questa moneta / tutte le cripto (delegato: il profilo si ridisegna spesso)
 document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-dds]");if(!b)return;e.stopPropagation();DDS=b.dataset.dds;
  const box=b.closest(".dds"),pr=b.closest(".cyprof"),m=pr&&((D.crypto||{}).monete||[]).find(x=>x.s==pr.dataset.p);
  if(box&&m)box.outerHTML=studioDD(m,{pc:(v,d=1)=>v==null?"–":(v>0?"+":v<0?"−":"")+fx(Math.abs(v),d)+"%",cl:v=>v>0?"up":v<0?"down":""});},true);
 /* v9.03 CICLO DELL'HALVING (solo Bitcoin, dati da cot_radar/crypto.py -> ciclo_halving):
      barra = punto del ciclo di oggi (giorno N su ~1.458, prossimo halving stimato a 10 minuti per blocco);
      tabella = gli stessi N giorni nei cicli 2012, 2016, 2020 e in quello attuale: rendimento dal giorno
      dell'halving, distanza dal massimo del ciclo fino a quel giorno, giorni fino al picco dell'intero ciclo.
      Solo confronto descrittivo: i cicli sono pochi, la (i) lo dice. */
 // v9.597 data del prossimo halving: la stessa della card in alto (D.onchain, dai blocchi veri); prima qui c'era una seconda
 //   stima (aprile invece di maggio 2028) e le due non coincidevano
 function halving(c,A){const O=(D.onchain||{}).halv;if(O&&O.data&&O.ult)c={...c,prossimo:O.data,durata:Math.round((Date.parse(O.data)-Date.parse(O.ult))/864e5)};
  const {pc,cl}=A,q=Math.min(100,c.giorno/c.durata*100),mese=new Date(c.prossimo+"T12:00:00").toLocaleDateString(EB_LOC,{month:"short",year:"numeric"});
  const pct=v=>v==null?"&ndash;":`<span class="${cl(v)}">${pc(v,0)}</span>`;
  return `<div class="cyhv"><div class="cyhvt"><b>Ciclo dell'halving</b><details class="info"><summary title="Cos'&egrave;" aria-label="Informazioni">i</summary><div>Ogni 210.000 blocchi (circa 4 anni) il premio dei miner si dimezza. La tabella confronta lo <b>stesso giorno</b> dopo l'halving nei cicli passati: rendimento, distanza dal massimo e giorni al picco. Solo 3 cicli completi.</div></details><span title="Bitcoin nuovi per ogni blocco">${fx(c.premio,3)} BTC/blocco</span></div>
   <div class="cyhvb" role="img" aria-label="Giorno ${c.giorno} di circa ${c.durata}"><i style="width:${q.toFixed(1)}%"></i><em style="left:${q.toFixed(1)}%"></em></div>
   <div class="cyhvl"><span>giorno <b>${c.giorno.toLocaleString(EB_LOC)}</b> di ~${c.durata.toLocaleString(EB_LOC)}</span><span>prossimo &asymp; ${mese}</span></div>
   <table class="cyhvtab"><tr><th>Ciclo</th><th title="Rendimento dal giorno dell'halving a oggi (stesso giorno del ciclo)">Dall'halving</th><th title="Distanza dal massimo del ciclo raggiunto fino a quel giorno">Dal max</th><th title="Giorni dall'halving al massimo dell'intero ciclo">Picco</th></tr>
    ${c.cicli.map((x,i)=>`<tr${i==c.cicli.length-1?' class="ora"':""}><td>${x.anno}${i==c.cicli.length-1?" <small>oggi</small>":""}</td><td>${pct(x.rend)}</td><td>${pct(x.dd)}</td><td>${x.picco_g==null?'<span class="flat">&ndash;</span>':x.picco_g+"&nbsp;g"}</td></tr>`).join("")}</table></div>`;}
 // grafico settimanale 3 anni con la linea del massimo storico; mouse/dito = data e prezzo di quella settimana
 function grafico(box,m,A){const {pr,gg}=A;const g=box.querySelector(`.cygraf[data-g="${m.s}"]`);if(!g||!m.sett||m.sett.length<2)return;
  const svg=g.querySelector("svg"),tip=g.querySelector(".cygtip"),W=Math.max(260,Math.round(g.clientWidth)),H=W<520?170:210,L=4,R=56,B=22,vmax=Math.max(...m.sett.map(x=>x[1])),fuori=m.ath>vmax*1.5,T=fuori?28:12;
  // v9.205 (Ya: grafico di Polkadot schiacciato in basso) se il massimo storico e' oltre 1,5 volte il massimo dei 3 anni,
  //   la scala segue solo i 3 anni e il massimo storico resta come scritta in alto ("max 53,88 $ ↑"), senza linea
  const v=m.sett.map(x=>x[1]),hi0=fuori?vmax:Math.max(...v,m.ath),lo0=Math.min(...v),pad=(hi0-lo0)*0.06,hi=hi0+pad,lo=Math.max(0,lo0-pad);
  const X=i=>L+i*(W-L-R)/(v.length-1),Y=x=>T+(hi-x)/(hi-lo)*(H-T-B);
  const linea=v.map((x,i)=>(i?"L":"M")+X(i).toFixed(1)+","+Y(x).toFixed(1)).join("");
  const anni=[];m.sett.forEach((x,i)=>{if(i&&x[0].slice(0,4)!=m.sett[i-1][0].slice(0,4))anni.push([i,x[0].slice(0,4)]);});
  const su=v[v.length-1]>=v[0];
  svg.setAttribute("viewBox",`0 0 ${W} ${H}`);svg.style.height=H+"px";
  svg.innerHTML=`<defs><linearGradient id="cyg-${m.s}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--${su?"b":"s"})" stop-opacity=".32"/><stop offset="1" stop-color="var(--${su?"b":"s"})" stop-opacity="0"/></linearGradient></defs>
   ${anni.map(([i,a])=>`<line x1="${X(i).toFixed(1)}" x2="${X(i).toFixed(1)}" y1="${T}" y2="${H-B}" class="cygan"/><text x="${(X(i)+4).toFixed(1)}" y="${H-7}" class="cyax">${a}</text>`).join("")}
   <path d="${linea}L${X(v.length-1).toFixed(1)},${H-B}L${X(0).toFixed(1)},${H-B}Z" fill="url(#cyg-${m.s})"/>
   ${fuori?`<text x="${W-R}" y="14" text-anchor="end" class="cyax cyaxath">max ${A.pr(m.ath)} ↑</text>`
    :`<line x1="${L}" x2="${W-R}" y1="${Y(m.ath).toFixed(1)}" y2="${Y(m.ath).toFixed(1)}" class="cyath"/>
   <text x="${W-R+6}" y="${(Y(m.ath)+4).toFixed(1)}" class="cyax cyaxath">max</text>`}
   <path d="${linea}" class="cyln ${su?"up":"down"}"/>
   <line class="cycur" x1="-9" x2="-9" y1="${T}" y2="${H-B}"/><circle class="cypt" r="4.5" cx="${X(v.length-1).toFixed(1)}" cy="${Y(v[v.length-1]).toFixed(1)}"/>
   <rect x="${L}" y="0" width="${W-L-R}" height="${H-B}" fill="transparent" class="cyhit"/>`;
  const cur=svg.querySelector(".cycur"),pt=svg.querySelector(".cypt"),hit=svg.querySelector(".cyhit");
  const mostra=ev=>{const r=svg.getBoundingClientRect(),x=((ev.touches?ev.touches[0].clientX:ev.clientX)-r.left)*W/r.width;
   const i=Math.max(0,Math.min(v.length-1,Math.round((x-L)/(W-L-R)*(v.length-1))));
   cur.setAttribute("x1",X(i));cur.setAttribute("x2",X(i));pt.setAttribute("cx",X(i));pt.setAttribute("cy",Y(v[i]));
   tip.innerHTML=`<small>${gg(m.sett[i][0])}</small><b>${pr(v[i])}</b>`;tip.classList.add("on");};
  const via=()=>{cur.setAttribute("x1",-9);cur.setAttribute("x2",-9);pt.setAttribute("cx",X(v.length-1));pt.setAttribute("cy",Y(v[v.length-1]));tip.classList.remove("on");};
  hit.onmousemove=mostra;hit.onmouseleave=via;hit.ontouchstart=hit.ontouchmove=mostra;hit.ontouchend=()=>setTimeout(via,1500);}
 window.ebCryptoProfilo={html,grafico};
})();}catch(e){console.error("[EdgeValor] profilo crypto:",e);}
