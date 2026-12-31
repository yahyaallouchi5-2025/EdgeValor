/* ---------- 44b_notizie.js - SCHEDA "NOTIZIE" (Mercati > Notizie, Premium; il Basic vede il lucchetto) ----------
   v9.140 VERSIONE ESSENZIALE (Ya, 01/12/2026: "guarda quante parole... ripetuto 2-3 volte"): per ogni mercato
   le notizie che lo muovono di piu', QUANTO lo muovono e QUANDO escono. Tolti: frase in alto, dollaro forte/debole
   (lo sai solo dopo: non aiuta a decidere prima), "prosegue dopo" (47-58% contro il 49% del caso: nessun vantaggio),
   mappa dei 20 mercati, grafico orario e registro.
   PEZZI, dall'alto:
     1. mercati: 8 bottoni + "Altri mercati" (sul telefono i bottoni scorrono su una riga, la tendina va sotto);
     2. una riga per notizia che muove (almeno 1,4 volte un'ora normale), dalla piu' forte: nome e riga di
        spiegazione, 4 tacche, "4,7x" con la mossa tipica, data e ora della prossima uscita (arancione entro 7 giorni);
     3. una riga finale con le notizie sotto 1,4x ("si muove come in un'ora normale con: ...").
   DATI: ramo "orari" (impatto.py, ogni notte): pubblico/impatto/indice.json (sim = elenco strumenti) e
     <SIMBOLO>.json -> st = [{n notizia, casi, r1 mossa tipica %, x volte un'ora normale, dal}].
     Prossime uscite: D.annunci_pros = {notizia: "AAAA-MM-GGTHH:MMZ"} (pagina.py, date ufficiali, ogni giro del sito).
   DEBUG: ebNotizieMacro.stato (strumento scelto, dati letti) */
(function(){try{
 const el=$("notizie"),bt=document.querySelector('#nav button[data-t="notizie"]');if(!el)return;
 const BASE=EB_RAW+"orari/pubblico/impatto/",SOGLIA=1.4;   // sotto 1,4 volte un'ora normale la notizia non muove
 const cache={},leggi=u=>cache[u]||(cache[u]=fetch(u).then(r=>r.ok?r.json():null).catch(()=>null));
 const S={s:"GLD.US",I:null,X:null};
 const PROS=(typeof D!="undefined"&&D.annunci_pros)||{};
 const GG=new Intl.DateTimeFormat(EB_LOC,{timeZone:"Europe/Rome",weekday:"short",day:"2-digit",month:"2-digit"});
 const HH=new Intl.DateTimeFormat(EB_LOC,{timeZone:"Europe/Rome",hour:"2-digit",minute:"2-digit"});
 const GRUPPI=[["Cambi",s=>s.endsWith(".FOREX")&&!/^X(AU|AG)/.test(s)],["Metalli",s=>/^X(AU|AG)/.test(s)],["Indici",s=>s.endsWith(".INDX")],
  ["ETF USA",s=>s.endsWith(".US")],["Crypto",s=>s.endsWith(".CC")]];
 // v9.551 nomi leggibili nella tendina "Altri mercati": prima comparivano le sigle grezze (GSPC, GDAXI, XLK...)
 const NOMI_MK={"GSPC":"S&P 500","NDX":"Nasdaq 100","DJI":"Dow Jones","GDAXI":"DAX","FCHI":"CAC 40","STOXX50E":"Euro Stoxx 50","FTSE":"FTSE 100","FTSEMIB":"FTSE MIB","VIX":"VIX","XAU/USD":"Oro (XAU/USD)","XAG/USD":"Argento (XAG/USD)","DIA":"Dow Jones (DIA)","IWM":"Russell 2000 (IWM)","EFA":"Sviluppati ex USA (EFA)","EEM":"Emergenti (EEM)","FXI":"Cina (FXI)","EWJ":"Giappone (EWJ)","EWG":"Germania (EWG)","XLK":"Tecnologia (XLK)","XLF":"Finanza (XLF)","XLE":"Energia (XLE)","XLV":"Salute (XLV)","XLI":"Industria (XLI)","XLY":"Consumi discrezionali (XLY)","XLP":"Prima necessità (XLP)","XLU":"Utility (XLU)","XLB":"Materiali (XLB)","XLRE":"Immobiliare (XLRE)","XLC":"Comunicazioni (XLC)","IEF":"Treasury 7-10 anni (IEF)","SHY":"Treasury 1-3 anni (SHY)","HYG":"Obbligazioni ad alto rendimento (HYG)","LQD":"Obbligazioni societarie (LQD)","SLV":"Argento (SLV)","UNG":"Gas naturale (UNG)","DBA":"Materie prime agricole (DBA)","CPER":"Rame (CPER)","UUP":"Dollaro (UUP)","BNO":"Petrolio Brent (BNO)","CORN":"Mais (CORN)","SOYB":"Soia (SOYB)","WEAT":"Grano (WEAT)","CANE":"Zucchero (CANE)","UGA":"Benzina (UGA)"};
 const etichetta=s=>{const b=s.split(".")[0],e=s.endsWith(".FOREX")&&b.length==6?b.slice(0,3)+"/"+b.slice(3):b.replace("-USD","");return NOMI_MK[e]||e;};
 // strumento con lo storico orario fermo da oltre 4 mesi (es. oro e argento a pronti): si dice nel menu
 const vecchio=x=>x.al&&Date.now()-Date.parse(x.al)>120*864e5;
 // nome chiaro e una riga di spiegazione per ogni notizia
 const NOME={"NFP USA":"Occupazione USA (NFP)","CPI USA":"Inflazione USA (CPI)","Fed":"Fed","Vendite USA":"Vendite al dettaglio USA",
  "PPI USA":"Prezzi alla produzione USA (PPI)","PCE USA":"Inflazione PCE USA","PIL USA":"PIL USA","JOLTS USA":"Offerte di lavoro USA (JOLTS)",
  "BCE":"BCE","BoE":"Bank of England","BoJ":"Bank of Japan","BoC":"Bank of Canada","RBA":"Banca centrale australiana","RBNZ":"Banca centrale neozelandese","SNB":"Banca nazionale svizzera"};
 const BREVE={"NFP USA":"Nuovi posti di lavoro negli USA.","CPI USA":"Inflazione dei prezzi al consumo USA.","Fed":"Decisione sui tassi della banca centrale USA.",
  "Vendite USA":"Quanto spendono i consumatori USA.","PPI USA":"Prezzi pagati dalle aziende USA.","PCE USA":"L'inflazione preferita dalla Fed.",
  "PIL USA":"Crescita dell'economia USA nel trimestre.","JOLTS USA":"Offerte di lavoro aperte negli USA.",
  "BCE":"Decisione sui tassi della Banca centrale europea.","BoE":"Decisione sui tassi della banca centrale inglese.","BoJ":"Decisione sui tassi della banca centrale giapponese.",
  "BoC":"Decisione sui tassi della banca centrale canadese.","RBA":"Decisione sui tassi della banca centrale australiana.",
  "RBNZ":"Decisione sui tassi della banca centrale neozelandese.","SNB":"Decisione sui tassi della banca centrale svizzera."};
 const nomeN=n=>NOME[n]||n;
 // mercati in evidenza: solo nomi che tutti conoscono
 const TOP=[["GLD.US","Oro"],["EURUSD.FOREX","Euro/Dollaro"],["SPY.US","S&P 500"],["QQQ.US","Nasdaq"],["BTC-USD.CC","Bitcoin"],["USO.US","Petrolio"],["USDJPY.FOREX","Dollaro/Yen"],["TLT.US","Treasury 20 anni"]];
 const tacche=x=>x>=3?4:x>=2?3:x>=1.4?2:1;
 const quando=u=>{const t=Date.parse(u);return `${GG.format(t)} · ${HH.format(t)}`;};

 function struttura(){
  // v9.723 due viste: i dati economici (questo file) e le mosse delle aziende (44f_mosse.js)
  el.innerHTML=`<div class="nz-vs" role="group" aria-label="Notizie"><button type="button" class="on" data-nz="eco">Economia</button><button type="button" data-nz="az">${EB_LANG=="en"?"Companies":"Aziende"}</button></div><div class="nz-az" hidden></div><div class="nz-eco"><div class="nz-h"><h2>Notizie</h2>
    <details class="info"><summary title="Come si legge" aria-label="Come si legge">i</summary><div><b>Moltiplicatore</b> (es. 2×): variazione del prezzo nell'ora dell'annuncio divisa per la variazione mediana della stessa ora nei 30 giorni precedenti; valore mediano su tutte le uscite registrate. <b>Mediana</b>: variazione assoluta mediana nell'ora dell'annuncio. Ora dell'annuncio: candela oraria che contiene l'uscita; per gli annunci alle :30 comprende i 30 minuti prima. In elenco le notizie da 1,4×. Orari italiani.</div></details></div>
   <p class="sub nz-sub">Le notizie che muovono di più ogni mercato e quando escono.</p>
   <div class="nz-mw"><div class="nm-mk" role="group" aria-label="Mercato"></div><span class="nz-sw"></span></div>
   <div class="card nz-list"></div>
   <p class="nz-alt"></p></div>`;
  el.querySelector(".nz-vs").addEventListener("click",e=>{const b=e.target.closest("button[data-nz]");if(!b)return;const az=b.dataset.nz=="az";el.querySelectorAll(".nz-vs button").forEach(x=>x.classList.toggle("on",x==b));
   el.querySelector(".nz-eco").hidden=az;el.querySelector(".nz-az").hidden=!az;if(az&&window.ebMosse)ebMosse.monta(el.querySelector(".nz-az"));});
  const cambia=s=>{if(!s)return;S.s=s;bottoni();strumento();};
  el.querySelector(".nm-mk").addEventListener("click",e=>{const b=e.target.closest("button[data-s]");if(b)cambia(b.dataset.s);});
  el.addEventListener("change",e=>{if(e.target.matches(".nm-sel"))cambia(e.target.value);});}

 // 1) mercati: 8 bottoni + "Altri mercati" (tendina in fondo alla riga su PC, sotto la riga sul telefono)
 function bottoni(){const L=S.I.sim,ci=new Set(L.map(x=>x.s)),top=TOP.filter(t=>ci.has(t[0])),inTop=top.some(t=>t[0]==S.s);
  const sel=`<select class="nm-sel${inTop?"":" on"}" aria-label="Altri mercati"><option value="">${inTop?"Altri mercati":esc(etichetta(S.s))}</option>`+
   GRUPPI.map(([g,f])=>{const q=L.filter(x=>f(x.s)&&!top.some(t=>t[0]==x.s));
    return q.length?`<optgroup label="${g}">${q.map(x=>`<option value="${esc(x.s)}">${esc(etichetta(x.s))}${vecchio(x)?` (fino al ${x.al.slice(0,4)})`:""}</option>`).join("")}</optgroup>`:"";}).join("")+`</select>`;
  el.querySelector(".nm-mk").innerHTML=top.map(([s,n])=>`<button type="button" data-s="${s}" class="${s==S.s?"on":""}">${n}</button>`).join("");
  el.querySelector(".nz-sw").innerHTML=sel;}

 function strumento(){const box=el.querySelector(".nz-list");box.innerHTML=ebSk(4,48,false);el.querySelector(".nz-alt").textContent="";
  leggi(BASE+S.s+".json").then(X=>{if(!X||!X.st){box.innerHTML=`<p class="small nz-vuoto">Dati non disponibili per questo mercato.</p>`;return;}
   S.X=X;righe();});}

 // 2) una riga per notizia che muove, dalla piu' forte; 3) le altre in una riga sola
 function righe(){const T=S.X.st.slice().sort((a,b)=>b.x-a.x),forti=T.filter(d=>d.x>=SOGLIA),deboli=T.filter(d=>d.x<SOGLIA),ora=Date.now();
  el.querySelector(".nz-list").innerHTML=forti.length?forti.map(d=>{const q=PROS[d.n],k=tacche(d.x),vic=q&&Date.parse(q)-ora<7*864e5;
   return `<div class="nz-r"><div class="nz-n"><b>${esc(nomeN(d.n))}</b><small>${esc(BREVE[d.n]||"")}</small></div>
    <div class="nz-t" role="img" aria-label="${k} su 4">${[1,2,3,4].map(i=>`<i class="${i<=k?"on":""}"></i>`).join("")}</div>
    <div class="nz-x"><b>${fx(d.x,1)}×</b><small>mediana ${fx(d.r1,2)}%</small></div>
    <div class="nz-p">${q?`<span class="${vic?"vic":""}">${quando(q)}</span>`:""}</div></div>`;}).join("")
   :`<p class="small nz-vuoto">Nessuna notizia con moltiplicatore di almeno 1,4×.</p>`;
  // v9.238 (Ya, 05/12/2026: "si muove come in un'ora normale: che vuol dire?") frase chiara: queste notizie non lo muovono
  el.querySelector(".nz-alt").innerHTML=deboli.length?`<b>Sotto 1,4×:</b> ${esc(deboli.map(d=>nomeN(d.n)).join(", "))}.`:"";}

 // si disegna alla prima apertura della scheda (i dati si scaricano solo allora); il Basic vede il lucchetto (45_chiuse.js)
 let fatto=false;
 function apri(){if(fatto||!EB_PREMIUM)return;fatto=true;struttura();
  leggi(BASE+"indice.json").then(I=>{if(!I||!I.sim||!I.sim.length){el.querySelector(".nz-list").innerHTML=`<p class="small nz-vuoto">Il registro delle notizie arriva con il prossimo aggiornamento notturno.</p>`;return;}
   S.I=I;if(!I.sim.some(x=>x.s==S.s))S.s=I.sim[0].s;bottoni();strumento();});}
 if(bt)bt.addEventListener("click",apri);
 if(el.classList.contains("on"))apri();
 window.ebNotizieMacro={stato:S,apri};
}catch(e){console.warn("[EdgeValor] notizie",e);}})();
