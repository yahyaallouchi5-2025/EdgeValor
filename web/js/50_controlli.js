/* ---------- 50_controlli.js - v9.589 AUTOCONTROLLO DELLE METRICHE (Ya, 23/12/2026) ----------
   PERCHE': "se un dato arriva dal back-end ma nel front-end per qualche modo si rompe" la sorveglianza oraria (che guarda i
   dati) non se ne accorge. Qui la pagina confronta OGNI METRICA mostrata con il dato ricevuto.
   COME: ogni riga di METRICHE = [nome, atteso, mostrato]. "atteso" legge il dato (D...), "mostrato" legge la pagina.
     - atteso null  = il dato non c'e' per questo piano o in questo momento: la metrica non si controlla;
     - mostrato diverso dall'atteso (o assente) = metrica rotta.
   In piu', a ogni scheda aperta si cercano i testi che non devono mai comparire (NaN, undefined, [object Object]).
   DOVE FINISCE: ebErrore("Metrica: <nome>", ...) -> tabella errori_terminale -> sorveglianza oraria -> Registro anomalie ed
   email al fondatore; nel Registro (14b_anomalie.js) la metrica rotta si vede subito, con i tasti per ripartire.
   PER AGGIUNGERE UNA METRICA: una riga in METRICHE. Mai testo che dipende dalla lingua: numeri, conteggi, o T(...).
   DEBUG (F12 -> Console): ebControlli.tabella() stampa metrica, atteso, mostrato, esito; ebControlli.stato(). */
(function(){try{
 const q=s=>document.querySelector(s),tx=s=>{const e=q(s);return e?e.textContent.replace(/\s+/g," ").trim():null;};
 const nd=()=>document.documentElement.classList.contains("nd");          // nuova Dashboard accesa (35_dashboard.js)
 const num=(v,d=1)=>{const r=Math.abs(v)<.5/10**d?0:v;return (r>0?"+":r<0?"−":"")+fx(Math.abs(r),d)+"%";};
 const np=()=>{const s=window.ebPortNuovo&&ebPortNuovo.stato();return s&&s.nuova?s:null;},pcN=v=>{const r=Math.abs(v)<.05?0:v;return (r>0?"+":r<0?"−":"")+fx(Math.abs(r),1)+"%";};   // nuova pagina Portafogli
 const hx=k=>tx(`#mercati [data-hx="${k}"]`),cifre=k=>((hx(k)||"").match(/\d+/g)||[]).join(" ");                                  // numeri delle card di Mercati
 const hub=k=>{const m=q("#mercati.on .hx");return m&&window.ebHub?(k?!!q(`#mercati [data-hx="${k}"]`):true):false;};
 const eco=()=>(D.economie&&D.economie.economie)||[];
 const estremi=()=>Object.values(D.assets||{}).filter(a=>a.idx!=null&&a.key!="USD"&&a.crowded);
 const METRICHE=[
  // --- Dashboard: regime di mercato
  ["Clima, ultime 4 settimane",()=>nd()&&D.market&&D.market.risk!=null?T(D.market.risk>=30?"Fiducia":D.market.risk<=-30?"Paura":"Neutro"):null,()=>tx('[data-nd="clima"]>b')],
  ["Rischio di drawdown, prossimi 3 mesi",()=>{const m=nd()&&D.economie&&D.economie.ambiente;return m&&m.stato?m.freq[["SFAVOREVOLE","NEUTRO","FAVOREVOLE"].indexOf(m.stato)]+"%":null;},()=>tx('[data-nd="rischio"] .nd-ba u')],
  ["Rischio di drawdown, dato fresco",()=>{const m=D.economie&&D.economie.ambiente;return m&&m.data?"entro 7 giorni":null;},()=>{const g=(Date.now()-Date.parse(D.economie.ambiente.data+"T12:00:00Z"))/864e5;return g<=7?"entro 7 giorni":Math.round(g)+" giorni";}],
  ["Ciclo economico, economie mostrate",()=>nd()&&eco().length?eco().map(x=>x.id).sort().join(" "):null,()=>[...document.querySelectorAll('.nd-ci [data-id]')].map(b=>b.dataset.id).sort().join(" ")],
  ["Ciclo economico, fase giusta",()=>nd()&&eco().length?eco().map(x=>x.id+":"+T(x.regime=="Recessione"?"Rallentamento":x.regime)).sort().join(" "):null,
   ()=>[...document.querySelectorAll(".nd-fasi>div")].flatMap(d=>[...d.querySelectorAll("[data-id]")].map(b=>b.dataset.id+":"+d.querySelector("b").textContent)).sort().join(" ")],
  // --- Dashboard: portafoglio, indici, speculatori, calendario
  ["Portafoglio in Dashboard",()=>D.port&&(D.port.profili||[]).length?"presente":null,()=>q(".kzbv .kzb-t")?"presente":"assente"],
  ["Indici USA, distanza dalla media",()=>{const N=nd()&&D.opp&&!(D.opp.etf||[]).length&&(D.opp.neutri||[]).filter(y=>y[5]!=null);return N&&N.length?N.map(y=>num(y[5])).sort().join(" "):null;},()=>[...document.querySelectorAll(".nd-righe em")].map(e=>e.textContent).sort().join(" ")],
  ["Indici USA, segnali mostrati",()=>nd()&&D.opp&&D.opp.etf?String(D.opp.etf.length):null,()=>String(document.querySelectorAll(".nd-seg").length)],
  ["Speculatori agli estremi",()=>nd()&&Object.keys(D.assets||{}).length?String(Math.min(6,estremi().length)):null,()=>String(document.querySelectorAll(".nd-nomi button:not(.nd-piu)").length)],
  ["Calendario, dati mostrati",()=>nd()&&window.ebDash?String(ebDash.stato().eventi):null,()=>String(document.querySelectorAll(".nd-cal .nd-ev:not(.nd-fe)").length)],
  // un dato uscito da piu' di 3 ore deve avere il suo valore
  ["Calendario, esito dei dati usciti",()=>nd()&&window.ebEventi?"tutti":null,()=>{const S=ebDash.stato().esiti,g=new Date().toDateString();const m=ebEventi().filter(e=>{const t=Date.parse(e.utc);return new Date(t).toDateString()==g&&Date.now()-t>108e5&&!S[e.codice+"|"+e.utc];});return m.length?"manca "+m.map(e=>e.nome).join(", "):"tutti";}],
  // --- Dashboard di prima (finche' e' accesa per qualcuno)
  ["Clima, card di prima",()=>!nd()&&D.market&&D.market.risk!=null?"presente":null,()=>q("#kpis .kz2 .kzago")?"presente":"assente"],
  ["Quadro economico, economie",()=>eco().length?String(eco().length):null,()=>String(document.querySelectorAll("#quadro .qe-card").length)],
  // --- altre schede: quante voci arrivano e quante se ne vedono
  // --- Report COT (06_strumenti.js): conteggi, primi della lista, settori
  ["Report COT, comprano neutri vendono",()=>window.ebCot&&ebCot.conta().n?(c=>c.su+" "+c.neu+" "+c.giu)(ebCot.conta()):null,()=>[...document.querySelectorAll("#ctesta [data-cot]>b")].map(b=>b.textContent.replace(/\D/g,"")).join(" ")],
  ["Report COT, più acquisti e più vendite",()=>{if(!window.ebCot||!ebCot.conta().n)return null;const c=ebCot.conta(),t=ebCot.stato().tutti;return (t.su?c.su:Math.min(5,c.su))+" "+(t.giu?c.giu:Math.min(5,c.giu));},()=>["su","giu"].map(k=>document.querySelectorAll(`#ctesta [data-lato="${k}"] .mz-r`).length).join(" ")],
  ["Report COT, settori",()=>window.ebCot&&ebCot.conta().n?String(new Set(Object.values(D.assets).filter(a=>a.key!="USD"&&!a.composite&&a.score!=null).map(a=>a.group)).size):null,()=>String(document.querySelectorAll("#alist [data-set]").length)],
  ["Report COT fresco",()=>window.ebCot&&ebCot.conta().n?"entro 14 giorni":null,()=>{const d=Object.values(D.assets).map(a=>a.date).filter(Boolean).sort().pop(),g=(Date.now()-Date.parse(d+"T12:00:00Z"))/864e5;return g<=14?"entro 14 giorni":Math.round(g)+" giorni";}],
  ["Segnali attivi, quanti",()=>EB_PREMIUM&&window.ebScreener&&!ebScreener.stato.aperto?String(ebScreener.righe.length):null,()=>tx("#scr .scapri small")],
  // --- Macro (07_macro.js), solo Premium
  ["Macro, verdetto",()=>window.ebMacro?ebMacro.stato().verdetto:null,()=>tx("#mtop .mz-verd>b")],
  ["Macro, valori degli indicatori",()=>window.ebMacro?ebMacro.stato().indicatori.map(x=>x[1]+" "+x[2]).join(" | "):null,()=>[...document.querySelectorAll("#mtop [data-drv]")].map(r=>[...r.querySelectorAll("em")].map(e=>e.textContent).join(" ")).join(" | ")],
  ["Macro, prezzo e macro a confronto",()=>window.ebMacro?ebMacro.stato().strumenti.map(x=>x[0]+ebMz.segno(x[1])).join(" "):null,()=>[...document.querySelectorAll("#mtop [data-str]")].map(r=>r.dataset.str+r.querySelector("em").textContent).join(" ")],
  ["Macro, Fed",()=>window.ebMacro&&ebMacro.stato().fed?String(ebMacro.stato().fed.length):null,()=>String([...document.querySelectorAll("#mtop [data-fed] .mz-fed>b")].filter(b=>/\d/.test(b.textContent)).length)],
  // --- Crypto (38b_onchain.js e 42_crypto.js)
  ["Crypto, ciclo (MVRV)",()=>D.onchain&&D.onchain.mvrv!=null?"MVRV "+fx(D.onchain.mvrv,2):null,()=>tx('#btc [data-cy="ciclo"]>small')],
  ["Crypto, sentiment",()=>D.btcsent&&D.btcsent.fng?String(D.btcsent.fng.v):null,()=>(tx('#btc [data-cy="sentiment"]>small')||"").split(" ")[0]],
  ["Crypto, fattori macro",()=>EB_PREMIUM&&D.btcmacro&&D.btcmacro.fattori?String(D.btcmacro.punteggio):null,()=>(tx('#btc [data-cy="macro"]>small')||"").split(" ")[0]],
  ["Crypto, monete in rialzo",()=>window.ebCrypto&&ebCrypto.stato?(c=>c.su+" "+c.n)(ebCrypto.stato()):null,()=>(tx("#btc .mz-sotto>b")||"").replace(/\D+/g," ").trim()],
  // --- Portafogli, pagina nuova (21_portafogli.js): numeri mostrati contro quelli del modello
  ["Portafogli, mese in corso",()=>{const s=np();return s&&!s.attesa&&s.mese!=null?pcN(s.mese):null;},()=>tx('.np-col[data-np="mese"]>b')],
  ["Portafogli, drawdown",()=>{const s=np();return s&&!s.attesa&&s.dd!=null?pcN(s.dd):null;},()=>tx('.np-col[data-np="dd"]>b')],
  ["Portafogli, rendimento annuo",()=>{const s=np();return s&&s.cagr!=null?pcN(s.cagr):null;},()=>tx('.np-col[data-np="anno"]>b')],
  ["Portafogli, righe dell'allocazione",()=>{const s=np();return s&&s.righe!=null?String(s.righe):null;},()=>String(document.querySelectorAll(".np-r").length)],
  ["Portafogli, pesi che sommano 100",()=>{const s=np();return s&&s.righe!=null?"100":null;},()=>{const t=[...document.querySelectorAll("[data-npp]")].reduce((a,e)=>a+ +e.dataset.npp,0);return Math.abs(t-100)<=.5?"100":fx(t,1);}],
  ["Portafogli, importi più avanzo = capitale",()=>{const s=np();return s&&s.righe!=null?String(s.capitale):null;},()=>{const s=np();return Math.abs(s.soldi-s.capitale)<=2?String(s.capitale):fx(s.soldi,0);}],
  ["Portafogli, stesso numero in ogni punto",()=>D.port&&D.port.coerenza?"0":null,()=>String(D.port.coerenza.length?D.port.coerenza.join(" ; "):0)],   // v9.840 elenco da portafogli.coerenza()
  ["Portafogli, dal vivo",()=>{const s=np();return s&&s.vivo?s.vivo.map(pcN).join(" "):null;},()=>q(".np-g i:not([hidden])")?np().vivo.map(pcN).join(" "):[...document.querySelectorAll("[data-npv]")].map(e=>e.textContent).join(" ")],
  // --- Mercati (41_hub_mercati.js): il numero di ogni card contro il dato. "hx" = numeri della card, null se la pagina non e' aperta
  ["Mercati, card presenti",()=>hub()?"tutte":null,()=>document.querySelectorAll("#mercati .hx-c").length>=7?"tutte":"poche"],
  // v9.662 dalla v9.646 la card mostra la sigla (QT, QE, Stabile), non il regime per esteso: l'atteso usa la stessa regola
  //   di 41_hub_mercati.js (mkt). Con il regime per esteso il controllo sarebbe scattato appena la Fed fosse tornata in
  //   QT o QE ("atteso QT (bilancio in riduzione), mostrato QT"); oggi il regime e' "Stabile" e per questo non si vedeva.
  ["Mercati, liquidità della Fed",()=>hub("mkt")&&D.fed&&D.fed.regime?T(/^QT/.test(D.fed.regime)?"QT":/^Espansione/.test(D.fed.regime)?"QE":D.fed.regime.split(" (")[0]):null,()=>hx("mkt")],
  ["Mercati, grandi investitori",()=>hub("assets")&&window.ebCot?(c=>c.su+" "+c.giu)(ebCot.conta()):null,()=>cifre("assets")],
  ["Mercati, stagionalità S&P 500",()=>{const x=hub("stag")&&D.stag&&D.stag.SP500&&(D.stag.SP500.mesi||[])[new Date().getMonth()];return x&&x.n?x.su+" "+x.n:null;},()=>cifre("stag")],
  ["Mercati, oscillazione S&P 500",()=>{const v=hub("volat")&&ebHub.stato().vix;return v?"±"+fx(v.v/16,1)+"%":null;},()=>hx("volat")],
  ["Mercati, dato VIX fresco",()=>hub()&&ebHub.stato().vix?"entro 6 giorni":null,()=>{const g=(Date.now()-Date.parse(ebHub.stato().vix.g+"T12:00:00Z"))/864e5;return g<=6?"entro 6 giorni":Math.round(g)+" giorni";}],
  // v9.629 (Registro anomalie del 25/12/2026: "atteso 49.342 $, mostrato Sottovalutato", ogni ora dalle 18): dalla v9.627
  //   il valore grande della card e' la ZONA on-chain (stesse soglie MVRV di 41_hub_mercati.js) e il prezzo sta nella riga
  //   piccola: il controllo confrontava ancora il prezzo. Ora attende la zona; senza dati on-chain, il prezzo come prima.
  ["Mercati, Bitcoin",()=>{const m=hub("btc")&&((D.crypto||{}).monete||[]).find(x=>x.s=="BTC");if(!m)return null;const O=D.onchain;
    return O&&O.mvrv>0?T(O.mvrv<1?"Sottovalutato":O.mvrv<2.4?"Neutro":O.mvrv<3.5?"Caro":"Molto caro"):fx(m.p,0)+" $";},()=>hx("btc")],
  ["Mercati, economie in crescita",()=>{const P=hub("paesi")&&(D.paesi||{}).paesi;return P&&P.length?P.filter(x=>x.stato=="crescita").length+" "+P.length:null;},()=>cifre("paesi")],
  ["Portafogli, profili",()=>D.port&&(D.port.profili||[]).length?"presenti":null,()=>{const s=q("#port");return s&&s.children.length?"presenti":"assenti";}],
  ["Bitcoin, dati on-chain freschi",()=>D.onchain&&D.onchain.al?"entro 5 giorni":null,()=>{const g=(Date.now()-Date.parse(D.onchain.al+"T12:00:00Z"))/864e5;return g<=5?"entro 5 giorni":Math.round(g)+" giorni";}]
 ];
 const RIS=new Map();                                                     // nome -> {atteso, mostrato, ok}
 function controlla(){let ko=0,n=0;
  for(const [nome,att,most] of METRICHE){let a=null,m=null,ok=true;
   try{a=att();if(a==null||a===false){RIS.delete(nome);continue;}m=most();ok=String(a)===String(m);}catch(e){m="errore: "+(e&&e.message);ok=false;}
   n++;RIS.set(nome,{atteso:a,mostrato:m,ok});
   if(!ok){ko++;console.warn("[EdgeValor] metrica rotta:",nome,"| atteso",a,"| mostrato",m);try{ebErrore("Metrica: "+nome,`atteso ${a}, mostrato ${m}`);}catch(_){}}}
  console.info("[EdgeValor] autocontrollo:",n,"metriche,",ko?ko+" rotte":"tutte a posto");
  try{window.dispatchEvent(new Event("eb-controlli"));}catch(_){}return ko;}
 // testi che non devono comparire mai, nella scheda aperta (niente campi di scrittura e niente commenti degli utenti)
 const RE=/(^|[^\w])(NaN|undefined|Infinity|\[object \w+\])(?![\w])/;
 function testi(){const s=q(".wrap>section.on");if(!s||s.id=="idee"||s.id=="costo")return;const w=document.createTreeWalker(s,NodeFilter.SHOW_TEXT);let t;
  while(t=w.nextNode()){const m=RE.exec(t.nodeValue);if(!m)continue;const p=t.parentElement;if(!p||p.closest("script,style,textarea")||!p.offsetParent)continue;
   const c=p.closest(".card,.nd-c,[id]"),dove=s.id+(c&&c.id&&c.id!=s.id?" › "+c.id:""),k="Testo rotto: "+dove;
   RIS.set(k,{atteso:"testo leggibile",mostrato:t.nodeValue.trim().slice(0,80),ok:false});console.warn("[EdgeValor]",k,t.nodeValue);
   try{ebErrore("Metrica: testo rotto in "+dove,t.nodeValue.trim().slice(0,120));}catch(_){}window.dispatchEvent(new Event("eb-controlli"));return;}
  RIS.forEach((v,k)=>{if(k.startsWith("Testo rotto: "+s.id))RIS.delete(k);});}
 // quando: 9 secondi dopo l'apertura (dati e account letti), 3 secondi dopo ogni cambio di scheda, poi ogni 10 minuti
 let at=0;const presto=ms=>{clearTimeout(at);at=setTimeout(()=>{if(document.hidden)return;controlla();testi();},ms);};
 presto(9000);const wr=q(".wrap");
 if(wr)new MutationObserver(m=>{if(m.some(x=>x.target.parentElement===wr&&x.target.tagName=="SECTION"&&x.target.classList.contains("on")))presto(3000);}).observe(wr,{subtree:true,attributes:true,attributeFilter:["class"]});
 setInterval(()=>presto(10),6e5);
 window.ebControlli={controlla,rotte:()=>[...RIS].filter(([,v])=>!v.ok).map(([nome,v])=>({nome,...v})),stato:()=>({n:RIS.size,rotte:[...RIS.values()].filter(v=>!v.ok).length}),
  tabella:()=>{controlla();testi();console.table(Object.fromEntries(RIS));return RIS.size;}};
}catch(e){console.warn("[EdgeValor] autocontrollo non avviato",e);try{ebErrore("Autocontrollo",e);}catch(_){}}})();
