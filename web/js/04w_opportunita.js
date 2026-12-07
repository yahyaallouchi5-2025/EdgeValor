/* ---------- 04w_opportunita.js - v9.281 CARD "OPPORTUNITA'" DELLA DASHBOARD (Ya, 07/12/2026) ----------
   "Un grafico sulla Dashboard grande quanto quello dei portafogli che mostra le opportunita': cosa comprare o vendere,
    su livelli precisi, e dove uscire in base alla regola." Mettila al posto dell'Azionario (vetrina #topaz).
   DATI: D.opp da cot_radar/ritracciamenti.py (regola di Connors sui 23 ETF azionari, solo dati Premium cifrati):
     etf[]     = indici con un'operazione aperta ("posizione") o vicini al livello di entrata ("vicino"), con
                 livello di entrata per la prossima chiusura (entra), livello di uscita (esci), statistiche dal 2016
                 (stat), ultimi ~6 mesi di chiusure (serie), media a 200 (s200s), RSI a 2 periodi (rsis) e segnali;
     neutri[]  = gli altri indici, lontani dai livelli;   studio = risultati della regola dal 2016 per lato;
     registro  = operazioni reali registrate dal 7/12/2026 (mai riscritte);   stato = raccolta / linea / verifica.
   VISIBILITA' (per ora): solo il fondatore (classe "eb-admin" su <html>, vedi stile.css). Per lui la card prende il
     posto della vetrina dell'Azionario; per tutti gli altri resta la vetrina. Basic/Premium: da decidere con Ya.
   COMANDI: Tutte / Compra / Vendi filtrano l'elenco; un clic su un indice ne apre il grafico a destra (sotto sul telefono).
   DEBUG (F12 -> Console): ebOpp.dati() restituisce D.opp; ebOpp.disegna() ridisegna la card. */
try{(function(){
 const box=$("dopp");if(!box)return;
 const O=D.opp;if(!O||!Array.isArray(O.etf))return;
 const EN=EB_LANG=="en";
 const COL={1:"#4fd6a3","-1":"#f2716b"};
 const VERBO=l=>l>0?T("COMPRA"):T("VENDI");
 const sg=(v,d=1)=>v==null?"—":(v>0?"+":v<0?"−":"")+fx(Math.abs(v),d);
 const MM=EN?["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]:["gen","feb","mar","apr","mag","giu","lug","ago","set","ott","nov","dic"];
 const MESI=EN?["January","February","March","April","May","June","July","August","September","October","November","December"]
  :["gennaio","febbraio","marzo","aprile","maggio","giugno","luglio","agosto","settembre","ottobre","novembre","dicembre"];
 const gg=d=>d?(EN?MM[+d.slice(5,7)-1]+" "+(+d.slice(8,10)):+d.slice(8,10)+" "+MM[+d.slice(5,7)-1]):"";
 const lungo=d=>d?(EN?MESI[+d.slice(5,7)-1]+" "+(+d.slice(8,10))+", "+d.slice(0,4):+d.slice(8,10)+" "+MESI[+d.slice(5,7)-1]+" "+d.slice(0,4)):"";
 const nome=x=>EN&&x.en?x.en:x.n;
 const info=t=>`<details class="info"><summary title="${T("Come si legge")}" aria-label="${T("Informazioni")}">i</summary><div>${t}</div></details>`;
 const prezzo=v=>v==null?"—":fx(v,v>=1000?0:2);
 let filtro="tutte",sel=null;

 // stato del vantaggio statistico (registro reale + verifica sugli ultimi 12 mesi)
 function statoTxt(){const r=O.registro||{},n=r.chiuse||0,min=O.min_chiuse||30;
  if(O.stato=="linea")return [T("In linea con lo studio"),"var(--b)"];
  if(O.stato=="verifica")return [T("In verifica"),"var(--s)"];
  return [T("In raccolta dati")+` · ${n}/${min}`,"var(--acc)"];}

 // una riga dell'elenco
 function riga(x){const c=COL[x.lato],ap=x.stato=="posizione";
  const pl=ap&&x.prezzo_in?x.lato*(x.c/x.prezzo_in-1)*100:null;
  const testo=ap?`${T(x.lato>0?"Esci se chiude sopra":"Esci se chiude sotto")} <b>${prezzo(x.esci)}</b>`
   :`${T(x.lato>0?"Compra se chiude sotto":"Vendi se chiude sopra")} <b>${prezzo(x.entra)}</b>`;
  const dist=((ap?x.esci:x.entra)/x.c-1)*100;
  return `<button type="button" class="or${x.t==sel?" on":""}" data-t="${x.t}" style="--c:${c}"><span class="onm">${esc(nome(x))} <small>${x.t}</small></span>
   ${ap?`<span class="opl ${pl>=0?"osu":"ogiu"}">${sg(pl,2)}%</span>`:`<span class="opil">${VERBO(x.lato)}</span>`}
   <span class="org">${ap?`<span class="opil">${VERBO(x.lato)}</span> `:""}${testo} <span class="odist">· ${sg(dist,1)}%</span></span>
   ${ap?`<span class="odt">${T("dal")} ${gg(x.dal)} ${T("a")} ${prezzo(x.prezzo_in)}</span>`:""}</button>`;}

 // grafico: prezzo con media a 200, livelli, segnali degli ultimi 6 mesi; sotto l'RSI a 2 periodi
 function grafico(el,x){const W=Math.max(280,el.clientWidth),tel=W<520,H1=tel?210:270,H2=tel?70:84,GAP=22,L0=tel?40:52,R=tel?80:100,T0=12,B=22;
  const s=x.serie,n=s.length-1;if(n<2){el.innerHTML="";return;}
  const X=i=>L0+i/n*(W-L0-R);
  const ap=x.stato=="posizione",liv=ap?x.esci:x.entra;
  const vals=s.map(p=>p[1]).concat(x.s200s,[liv]);if(ap&&x.prezzo_in)vals.push(x.prezzo_in);
  const mi=Math.min(...vals),ma=Math.max(...vals),pad=(ma-mi)*.06||1,a=mi-pad,b=ma+pad,Y=v=>T0+(b-v)/(b-a)*(H1-T0-8);
  const tk=[...Array(6)].map((_,k)=>a+(b-a)*k/5);
  const y0=H1+GAP,YR=v=>y0+(100-v)/100*(H2-B);
  const c=COL[x.lato],pts=s.map((p,i)=>`${X(i).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(" ");
  const idx=d=>s.findIndex(p=>p[0]==d);
  const segn=(x.segnali||[]).map(g=>{const i=idx(g[0]);if(i<0)return "";const j=g[1]?idx(g[1]):-1,cc=COL[g[2]];
   const tri=g[2]>0?`M${X(i)},${Y(g[3])+6}l-6,9h12z`:`M${X(i)},${Y(g[3])-6}l-6,-9h12z`;
   return `<path d="${tri}" fill="${cc}"/>${j>=0?`<line x1="${X(i)}" x2="${X(j)}" y1="${Y(g[3])}" y2="${Y(g[4])}" stroke="${cc}" stroke-width="1.2" stroke-dasharray="3 3"/><circle cx="${X(j)}" cy="${Y(g[4])}" r="4" fill="#0b0d11" stroke="${cc}" stroke-width="2"/>`:""}`;}).join("");
  const lab=(v,col,t,pieno,dy=0)=>`<line x1="${L0}" x2="${W-R}" y1="${Y(v)}" y2="${Y(v)}" stroke="${col}" stroke-width="1.3" stroke-dasharray="6 4"/>
   <rect x="${W-R+6}" y="${Y(v)-10+dy}" width="${R-10}" height="20" rx="5" fill="${pieno?col:"#1b1f27"}" stroke="${col}"/>
   <text x="${W-R+6+(R-10)/2}" y="${Y(v)+4+dy}" text-anchor="middle" style="fill:${pieno?"#0b0d11":col};font-weight:800;font-size:11px">${t}</text>`;
  // etichette distanziate se entrata e uscita sono vicine
  const yi=ap&&x.prezzo_in?Y(x.prezzo_in):null,yl=Y(liv);
  const dyE=yi!=null&&Math.abs(yi-yl)<22?(yi<=yl?-(22-(yl-yi)):22-(yi-yl)):0;
  const xi=[0,Math.round(n/3),Math.round(2*n/3),n];
  const etL=ap?(tel?"":T("Uscita")+" ")+prezzo(liv):(tel?"":T(x.lato>0?"Compra":"Vendi")+" ")+prezzo(liv);
  el.innerHTML=`<svg viewBox="0 0 ${W} ${H1+GAP+H2}" width="${W}" height="${H1+GAP+H2}" role="img" aria-label="${esc(nome(x))}">
   <defs><linearGradient id="oga" gradientUnits="userSpaceOnUse" x1="0" y1="${T0}" x2="0" y2="${H1}"><stop offset="0" stop-color="${c}" stop-opacity=".22"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient></defs>
   ${tk.map(v=>`<line x1="${L0}" x2="${W-R}" y1="${Y(v)}" y2="${Y(v)}" class="ogl"/><text x="${L0-7}" y="${Y(v)+4}" text-anchor="end">${fx(v,v>100?0:1)}</text>`).join("")}
   <path d="M${X(0)},${H1}L${pts.split(" ").join("L")}L${X(n)},${H1}Z" fill="url(#oga)"/>
   <polyline points="${x.s200s.map((v,i)=>`${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(" ")}" fill="none" stroke="#8a93a3" stroke-width="1.4" stroke-dasharray="2 4"/>
   <text x="${X(4)}" y="${Math.max(12,Y(x.s200s[4])-6)}" style="font-size:11px">${T("media 200 giorni")}</text>
   <polyline points="${pts}" fill="none" stroke="${c}" stroke-width="2.4" stroke-linejoin="round" style="filter:drop-shadow(0 0 4px ${c}88)"/>
   ${segn}
   ${yi!=null?lab(x.prezzo_in,"#8a93a3",(tel?"in ":T("Entrata")+" ")+prezzo(x.prezzo_in),false,dyE):""}
   ${lab(liv,ap?"#2ec4b6":c,etL,true)}
   <circle cx="${X(n)}" cy="${Y(x.c)}" r="4.5" fill="${c}" stroke="#0b0d11" stroke-width="2"/>
   <line x1="0" x2="${W}" y1="${H1+8}" y2="${H1+8}" stroke="var(--line)"/>
   <text x="${L0}" y="${y0-2}" style="fill:var(--ink2);font-weight:700;font-size:12px">${T("RSI a 2 periodi")}<tspan style="fill:var(--mute);font-weight:400"> · ${fx(x.rsi,1)} ${T("oggi")}</tspan></text>
   <rect x="${L0}" y="${YR(100)}" width="${W-L0-R}" height="${YR(95)-YR(100)}" fill="#f2716b" opacity=".12"/>
   <rect x="${L0}" y="${YR(5)}" width="${W-L0-R}" height="${YR(0)-YR(5)}" fill="#4fd6a3" opacity=".12"/>
   ${[5,95].map(v=>`<line x1="${L0}" x2="${W-R}" y1="${YR(v)}" y2="${YR(v)}" class="ogl"/><text x="${L0-7}" y="${YR(v)+4}" text-anchor="end">${v}</text>`).join("")}
   <polyline points="${x.rsis.map((v,i)=>`${X(i).toFixed(1)},${YR(v==null?50:v).toFixed(1)}`).join(" ")}" fill="none" stroke="#d2d7df" stroke-width="1.3" opacity=".8"/>
   ${xi.map(i=>`<text x="${X(i)}" y="${H1+GAP+H2-4}" text-anchor="${i==0?"start":i==n?"end":"middle"}">${s[i][0].slice(8,10)}/${s[i][0].slice(5,7)}</text>`).join("")}
  </svg>`;}

 // tessere: risultati della regola dal 2016 sull'indice scelto (o sull'insieme degli indici se non c'e' un indice)
 function tessere(st){st=st||{};
  return `<div class="otl">
   <div class="otile"><small>${T("Operazioni dal 2016")}</small><b>${st.n||0}</b></div>
   <div class="otile"><small>${T("Chiuse in guadagno")}</small><b class="${(st.vinte||0)>=50?"osu":"ogiu"}">${st.vinte!=null?st.vinte+"%":"—"}</b></div>
   <div class="otile"><small>${T("Risultato medio")}</small><b class="${(st.media||0)>=0?"osu":"ogiu"}">${sg(st.media,2)}%</b></div>
   <div class="otile"><small>${T("Giorni medi")}</small><b>${st.giorni!=null?fx(st.giorni,1):"—"}</b></div>
   <div class="otile"><small>${T("Scostamento peggiore (5% dei casi)")}</small><b class="ogiu">${sg(st.peggio,1)}%</b></div>
  </div>`;}

 function disegna(){
  const vis=O.etf.filter(x=>filtro=="tutte"||(filtro=="compra"?x.lato>0:x.lato<0));
  if(!vis.find(x=>x.t==sel))sel=(vis.find(x=>x.stato=="posizione")||vis[0]||{}).t||null;
  const x=O.etf.find(y=>y.t==sel),ap=vis.filter(y=>y.stato=="posizione"),vi=vis.filter(y=>y.stato=="vicino");
  const [st,stc]=statoTxt(),reg=O.registro||{};
  const regInfo=T("Ogni operazione viene registrata alla chiusura e non si modifica più.")+" "
   +T("Lo stato confronta i risultati reali con lo studio: si giudica da")+" "+(O.min_chiuse||30)+" "+T("operazioni chiuse.")
   +(reg.chiuse?` ${T("Operazioni chiuse")}: <b>${reg.chiuse}</b>, ${T("risultato medio")} <b>${sg(reg.media,2)}%</b>.`:"")
   +(O.anno?` ${T("Ultimi 12 mesi")}: ${O.anno.n} ${T("operazioni")}, ${T("risultato medio")} <b>${sg(O.anno.media,2)}%</b>.`:"");
  const studio=(O.studio||{})[x?String(x.lato):"1"]||{};
  const regola=T("Compra: indice sopra la media a 200 giorni con RSI a 2 periodi sotto 5. Vendi: sotto la media a 200 con RSI a 2 periodi sopra 95. Si esce alla prima chiusura oltre la media a 5 giorni. Entrata e uscita sulla chiusura.")
   +` ${T("Dal 2016 su")} ${O.n_etf||23} ${T("indici, costi inclusi")}: `
   +`${T("Compra")} ${(O.studio["1"]||{}).vinte||"—"}% ${T("chiuse in guadagno")}, ${sg((O.studio["1"]||{}).media,2)}% ${T("in media")}; `
   +`${T("Vendi")} ${(O.studio["-1"]||{}).vinte||"—"}%, ${sg((O.studio["-1"]||{}).media,2)}%.`;
  const nn=(O.neutri||[]).length;
  box.innerHTML=`<div class="ohd"><h3>${T("Opportunità")}</h3><span class="oagg"><i style="background:${stc}"></i><span class="otx"><span>${T("Registro dal")} ${lungo(reg.inizio||"2026-12-07")}</span> <span class="ost"><span class="osep">· </span>${st}</span></span>${info(regInfo)}</span></div>
  <div class="oc"><div class="otit"><b>${T("Ritracciamenti sugli indici")}</b>${info(regola)}
   <div class="ofl" role="tablist">${[["tutte","Tutte"],["compra","Compra"],["vendi","Vendi"]].map(([k,t])=>`<button type="button" class="ofb${filtro==k?" on":""}" data-f="${k}" aria-pressed="${filtro==k}">${T(t)}</button>`).join("")}</div></div>
   <div class="ogr"><div class="olst">
    ${ap.length?`<h6>${T("Aperte")} · ${ap.length}</h6>${ap.map(riga).join("")}`:""}
    ${vi.length?`<h6>${T("Vicine al livello")} · ${vi.length}</h6>${vi.map(riga).join("")}`:""}
    ${!vis.length?`<p class="onota">${T("Nessun indice vicino ai livelli oggi.")}</p>`:""}
    ${nn?`<p class="onota">${T("Altri")} ${nn} ${T("indici lontani dai livelli.")}</p>`:""}
   </div>
   <div class="ogx">${x?`<div class="ogh"><b>${esc(nome(x))}</b><span>${x.t} · ${prezzo(x.c)} ${T("alla chiusura del")} ${gg(x.d)} · ${T(x.sopra200?"sopra la media a 200 giorni":"sotto la media a 200 giorni")} (${prezzo(x.s200)})</span></div>
    <div class="ogbox" id="oppg"></div>`:`<div class="ogh"><b>${T("Risultati della regola dal 2016")}</b></div>`}
    ${tessere(x?x.stat:studio)}
    <p class="onota">${x?`▲ ▼ ${T("entrate degli ultimi 6 mesi")}, ○ ${T("uscite")}.`:""} ${T("Livelli validi per la prossima chiusura.")}</p>
   </div></div></div>`;
  box.classList.add("pieno");
  const g=$("oppg");if(x&&g)grafico(g,x);
  // sul telefono e sul tablet il grafico e' sotto l'elenco: dopo la scelta si scorre fino al grafico
  box.querySelectorAll(".or").forEach(b=>b.onclick=()=>{sel=b.dataset.t;disegna();
   const gx=box.querySelector(".ogx");if(gx&&innerWidth<=900)gx.scrollIntoView({behavior:"smooth",block:"start"});});
  box.querySelectorAll(".ofb").forEach(b=>b.onclick=()=>{filtro=b.dataset.f;disegna();});}

 disegna();
 // ridisegno del grafico quando cambia la larghezza (rotazione del telefono, barra laterale aperta/chiusa)
 let lw=box.clientWidth;
 if(window.ResizeObserver)new ResizeObserver(()=>{const w=box.clientWidth;if(w&&Math.abs(w-lw)>4){lw=w;const g=$("oppg"),x=O.etf.find(y=>y.t==sel);if(g&&x)grafico(g,x);}}).observe(box);
 window.ebOpp={dati:()=>O,disegna};
})();}catch(e){fail("Opportunità","dopp",e);}
