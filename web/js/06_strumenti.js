/* ---------- 06_strumenti.js - v9.597 PAGINA REPORT COT (Ya, 24/12/2026: anteprima approvata, "pulito e ordinato, niente duplicati") ----------
   Prima: card "Dove scommettono", poi un gruppo di card girevoli per settore e in fondo il grafico dei settori (stessi dati tre volte).
   Ora, dall'alto in basso:
     1. #ctesta  quanti mercati i grandi investitori comprano, vendono o lasciano neutri (soglia: punteggio +15 / -15);
     2. #ctesta  "Piu' acquisti" e "Piu' vendite": i 5 piu' forti per lato, la freccia li mostra tutti; un tocco apre il grafico;
     3. #alist   "Settori": una riga per settore (media, quanti comprano e vendono); un tocco apre i suoi mercati,
                 un tocco sul mercato apre i suoi numeri e il pulsante "Grafico";
     4. #scr     "Segnali attivi" (04_dashboard.js), solo Premium.
   DEBUG (F12): ebCot.conta() = i conteggi; ebCot.stato() = righe aperte; drawAssets() ridisegna; selS("Metalli") apre un settore. */
try{
// nomi semplici: chi non conosce le sigle capisce subito (gli altri restano con il nome italiano del terminale)
const NOMI_S={EAFE:"Azioni Europa e Asia",EM:"Azioni emergenti",VIX:"Volatilità (VIX)",USBOND:"Treasury 30 anni",ULTRA:"Treasury ultra lungo",
 US10Y:"Treasury 10 anni",US5Y:"Treasury 5 anni",US2Y:"Treasury 2 anni",NASDAQ:"Nasdaq",SP500:"S&P 500",DOW:"Dow Jones",RUSSELL:"Russell 2000",NIKKEI:"Nikkei 225",
 FEDFUNDS:"Tassi Fed",SOFR:"Tasso SOFR",WTI:"Petrolio WTI",BRENT:"Petrolio Brent",NATGAS:"Gas naturale",HEATOIL:"Gasolio",GASOLINE:"Benzina",
 GOLD:"Oro",SILVER:"Argento",COPPER:"Rame",PLATINUM:"Platino",PALLADIUM:"Palladio",CORN:"Mais",SOY:"Soia",SOYOIL:"Olio di soia",SOYMEAL:"Farina di soia",
 WHEAT:"Grano",KCWHEAT:"Grano duro",RICE:"Riso",SUGAR:"Zucchero",COFFEE:"Caffè",COCOA:"Cacao",COTTON:"Cotone",OJ:"Succo d'arancia",
 CATTLE:"Bovini",FEEDER:"Vitelli",HOGS:"Suini",MILK:"Latte",BTC:"Bitcoin",ETH:"Ether",DXY:"Dollaro USA"};
// in inglese nomi brevi equivalenti (gli altri: il nome originale del contratto)
const NOMI_EN={EAFE:"Europe & Asia stocks",EM:"Emerging stocks",VIX:"Volatility (VIX)",USBOND:"Treasury 30Y",ULTRA:"Ultra Treasury",US10Y:"Treasury 10Y",
 US5Y:"Treasury 5Y",US2Y:"Treasury 2Y",FEDFUNDS:"Fed rates",SOFR:"SOFR rate",WTI:"WTI oil",BRENT:"Brent oil",NATGAS:"Natural gas",HEATOIL:"Heating oil",
 SOY:"Soybeans",SOYOIL:"Soybean oil",SOYMEAL:"Soybean meal",KCWHEAT:"Hard wheat",OJ:"Orange juice",CATTLE:"Live cattle",FEEDER:"Feeder cattle",
 HOGS:"Lean hogs",MILK:"Milk",ETH:"Ether",DXY:"US dollar",RICE:"Rice",COTTON:"Cotton",WHEAT:"Wheat",CORN:"Corn",COCOA:"Cocoa",COFFEE:"Coffee",SUGAR:"Sugar",
 GASOLINE:"Gasoline",SP500:"S&P 500",NASDAQ:"Nasdaq",DOW:"Dow Jones",RUSSELL:"Russell 2000",NIKKEI:"Nikkei 225",GOLD:"Gold",SILVER:"Silver",COPPER:"Copper",PLATINUM:"Platinum",PALLADIUM:"Palladium",BTC:"Bitcoin"};
const EN_S=typeof EB_LANG!="undefined"&&EB_LANG=="en";
const nomeS=a=>EN_S?(NOMI_EN[a.key]||a.name):NOMI_S[a.key]||(typeof accenti=="function"?accenti(a.it||a.name):(a.it||a.name));
// cinque livelli dal punteggio: classe colore, parola, freccia
const livello=s=>s>=40?[5,"Pressione in acquisto","su"]:s>=15?[4,"Comprano","su"]:s>-15?[3,"Neutri","piatto"]:s>-40?[2,"Vendono","giu"]:[1,"Pressione in vendita","giu"];
// cosa vuol dire, in parole (per tassi e VIX "comprare" non e' intuitivo)
// v9.397 (Ya: "riduci il rumore") la frase resta solo dove la parola non basta (tassi, VIX): "Comprano" + "scommettono sul
//   rialzo" diceva due volte la stessa cosa
function significato(a,c){if(c==3)return "";const su=c>3;
 if(a.group=="Tassi USA")return su?"scommettono su tassi in calo":"scommettono su tassi in rialzo";
 if(a.key=="VIX")return su?"si aspettano più volatilità":"si aspettano mercati calmi";
 return "";}
const FC_ICO={su:'<path d="M12 19V5M5 12l7-7 7 7"/>',giu:'<path d="M12 5v14M5 12l7 7 7-7"/>',piatto:'<path d="M5 12h14"/>',
 gira:'<path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3"/><path d="M18 3v4h-4M6 21v-4h4"/>',graf:'<path d="M4 19V5M4 19h16M8 15l3-4 3 2 5-6"/>'};
const fcIco=k=>`<svg viewBox="0 0 24 24" aria-hidden="true">${FC_ICO[k]}</svg>`;
window.fcIco=fcIco;
// un tocco gira la card (e la rigira); il pulsante "Grafico" sul retro apre il grafico (12_grafico.js) senza girare
if(!window.fcGira){window.fcGira=1;document.addEventListener("click",e=>{if(e.target.closest("[data-tv],a,select,input"))return;
 const f=e.target.closest(".fc");if(f){f.classList.toggle("on");f.setAttribute("aria-pressed",f.classList.contains("on"));}});
 document.addEventListener("keydown",e=>{if((e.key=="Enter"||e.key==" ")&&e.target.classList&&e.target.classList.contains("fc")){e.preventDefault();e.target.click();}});}

// v9.593 il conteggio sta in una funzione sola: lo usa anche la card COT della pagina Mercati (41_hub_mercati.js)
function contaCot(){const L=Object.values(D.assets).filter(a=>a.key!="USD"&&!a.composite&&a.score!=null).sort((a,b)=>b.score-a.score);
 const SU=L.filter(a=>a.score>=15),GIU=L.filter(a=>a.score<=-15).reverse();return {L,SU,GIU,neu:L.length-SU.length-GIU.length};}
// cosa e' aperto in questo momento: lato "su"/"giu" per intero, settori, un mercato alla volta
const COT={tutti:{su:false,giu:false},settori:new Set(),mercato:null};
window.ebCot={conta:()=>{const c=contaCot();return {su:c.SU.length,giu:c.GIU.length,neu:c.neu,n:c.L.length};},stato:()=>COT,nome:nomeS};
const coloreCot=s=>s>=15?ebMz.V:s<=-15?ebMz.R:ebMz.G,classeCot=s=>s>=15?"up":s<=-15?"dn":"mu";

function testata(){const {L,SU,GIU,neu}=contaCot();
 const data=L.map(a=>a.date).filter(Boolean).sort().pop(),gg=data?new Date(data+"T12:00Z").toLocaleDateString(EB_LOC,{day:"numeric",month:"long"}):"";
 const pr=(D.sources||[])[0]||{};                          // prossimo report: sta nella (i), prima era un conto alla rovescia accanto al titolo
 const riga=a=>`<button type="button" class="mz-r mz-r3" data-tv="a:${a.key}" title="Apri il grafico"><b>${esc(nomeS(a))}</b><span class="mz-b" aria-hidden="true"><i style="left:0;width:${Math.min(100,Math.abs(a.score)).toFixed(0)}%;background:${coloreCot(a.score)}"></i></span><em class="${classeCot(a.score)}">${ebMz.segno(a.score)}</em></button>`;
 const lato=(k,tit,l)=>{const ap=COT.tutti[k];return `<div class="mz-c" data-lato="${k}"><div class="mz-t"><h3>${tit}</h3>${l.length>5?`<button type="button" class="mz-v${ap?" su":""}" data-lt="${k}" aria-expanded="${ap}" title="${ap?"Mostra meno":"Mostra tutti"}" aria-label="${ap?"Mostra meno":"Mostra tutti"}"></button>`:""}</div>
   ${l.length?(ap?l:l.slice(0,5)).map(riga).join(""):`<p class="mz-vuoto">Nessuno questa settimana</p>`}</div>`;};
 const col=(k,t,n,cl,ic)=>`<div data-cot="${k}"><span>${t}</span><b class="${cl}">${n}${ic?` <i>${ic}</i>`:""}</b><small>${n==1?"mercato":"mercati"}</small></div>`;
 $("ctesta").className="mz";
 $("ctesta").innerHTML=`<div class="mz-c mz-h"><div class="mz-t"><h2>Report COT ${ebMz.info(`${ebMz.L("<b>COT</b>: le posizioni sui future dichiarate ogni settimana dai grandi investitori. <b>Comprano</b> = puntano sul rialzo, <b>vendono</b> = sul ribasso. Il punteggio va da &minus;100 a +100: da +15 comprano, da &minus;15 vendono, in mezzo sono neutri.","<b>COT</b>: the futures positions large investors report every week. <b>Buying</b> = betting on a rise, <b>selling</b> = on a fall. The score runs from &minus;100 to +100: from +15 they are buying, from &minus;15 selling, in between neutral.")}${pr.next?`<br><span>Prossimo report</span>: <b>${esc(pr.next)}</b>`:""}`)}</h2>${gg?`<span class="mz-p">${gg}</span>`:""}</div>
  <div class="mz-col" style="--n:3">${col("su","Comprano",SU.length,"up","&#9650;")}${col("neu","Neutri",neu,"","")}${col("giu","Vendono",GIU.length,"dn","&#9660;")}</div>
  <div class="mz-seg" aria-hidden="true">${[[SU.length,ebMz.V],[neu,"#3a4250"],[GIU.length,ebMz.R]].map(([n,c])=>n?`<i style="flex:${n};background:${c}"></i>`:"").join("")}</div></div>
  <div class="mz-due">${lato("su","Più acquisti",SU)}${lato("giu","Più vendite",GIU)}</div>`;}

// i numeri di un mercato: si aprono sotto la sua riga (prima erano sul retro delle card)
function numeriCot(a){const kv=[["Livello sui 3 anni",a.idx!=null?a.idx+"/100":null],["Netto",a.pct_oi!=null?(a.pct_oi>0?"+":"")+fx(a.pct_oi,1)+"%":null],
  ["In 4 settimane",a.d_net4!=null?`<span class="${a.d_net4>0?"up":a.d_net4<0?"dn":""}">${fmt(a.d_net4)}</span>`:null],["Produttori e banche",a.comm?a.comm.idx+"/100":null],
  ["Segnali giusti",a.affid?`${a.affid.hit}% su ${a.affid.n}`:null]].filter(x=>x[1]!=null),c=livello(a.score),sg=significato(a,c[0]);
 return `<div class="mz-num"><div class="mz-stato"><strong class="${classeCot(a.score)}">${c[1]}</strong>${sg?`<span>${sg}</span>`:""}${a.crowded?`<span class="mz-p" title="${RECORD_NOTA}">${recordCOT(a.idx)}</span>`:""}</div>
  <dl>${kv.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl><button type="button" class="mz-g" data-tv="a:${a.key}">${fcIco("graf")}Grafico</button></div>`;}
function settoriCot(){const {L}=contaCot(),per={};L.forEach(a=>(per[a.group]=per[a.group]||[]).push(a));
 return `<div class="mz-c"><div class="mz-t"><h3>Settori ${ebMz.info(ebMz.L("La barra &egrave; la media dei punteggi del settore: a destra comprano, a sinistra vendono. Tocca un settore per vedere i suoi mercati, poi un mercato per i suoi numeri.","The bar is the sector's average score: buying to the right, selling to the left. Tap a sector to see its markets, then a market for its numbers."))}</h3></div>
  ${SEC.filter(g=>per[g]).map(g=>{const l=per[g],m=l.reduce((x,a)=>x+a.score,0)/l.length,su=l.filter(a=>a.score>=15).length,giu=l.filter(a=>a.score<=-15).length,ap=COT.settori.has(g);
   return `<button type="button" class="mz-r mz-r4" data-set="${esc(g)}" aria-expanded="${ap}"><b><span>${esc(g)}</span>&nbsp;<small>${l.length}</small></b>${ebMz.barra(m,Math.abs(m)>=15?coloreCot(m):m>0?"#3f8d72":"#94504d",60)}<em>${su?`<span class="up">${su} &#9650;</span>`:""}${giu?`<span class="dn">${giu} &#9660;</span>`:""}${!su&&!giu?`<span class="mu">neutri</span>`:""}</em><span class="mz-v giu${ap?" su":""}"></span></button>
    ${ap?`<div class="mz-ap">${l.map(a=>{const on=COT.mercato==a.key;return `<button type="button" class="mz-r mz-r4" data-mer="${a.key}" aria-expanded="${on}"><b>${esc(nomeS(a))}</b>${ebMz.barra(a.score,coloreCot(a.score))}<em class="${classeCot(a.score)}">${ebMz.segno(a.score)}</em><span class="mz-v giu${on?" su":""}"></span></button>${on?numeriCot(a):""}`;}).join("")}</div>`:""}`;}).join("")}</div>`;}
function drawAssets(){testata();$("alist").className="mz";$("alist").innerHTML=settoriCot();}
// apre un settore (e solo quello) e ci porta sopra
function selS(g){COT.settori=new Set(byS[g]?[g]:[]);COT.mercato=null;drawAssets();const r=document.querySelector(`#alist [data-set="${g}"]`);if(r)r.scrollIntoView({block:"center",behavior:"smooth"});}
// un solo ascolto per tutta la pagina: le righe si ridisegnano, i tocchi restano
$("assets").addEventListener("click",e=>{const x=e.target.closest("[data-lt],[data-set],[data-mer]");if(!x)return;const d=x.dataset;
 // su PC le due card sono affiancate: si aprono insieme, cosi' non resta un vuoto accanto; sul telefono una alla volta
 if(d.lt){const ap=!COT.tutti[d.lt];for(const k of innerWidth>760?["su","giu"]:[d.lt])COT.tutti[k]=ap;}
 else if(d.set){COT.settori.has(d.set)?COT.settori.delete(d.set):COT.settori.add(d.set);COT.mercato=null;}
 else COT.mercato=COT.mercato==d.mer?null:d.mer;
 console.log("[COT] aperto:",d.lt||d.set||d.mer);drawAssets();
 const f=document.querySelector(d.lt?`#ctesta [data-lt="${d.lt}"]`:d.set?`#alist [data-set="${d.set}"]`:`#alist [data-mer="${d.mer}"]`);if(f)f.focus({preventScroll:true});});
drawAssets();
}catch(e){fail('Strumenti','assets',e);}
