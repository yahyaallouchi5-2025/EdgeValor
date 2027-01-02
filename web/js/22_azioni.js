
/* ---------- AZIONI per settore ----------
   Dati da ../azioni/indice.json (scritto ogni sera da cot_radar/azioni.py, ramo "azioni"): ~630 titoli di
   S&P 500, Nasdaq-100, FTSE MIB, DAX 40 ed Euro Stoxx 50, divisi negli 11 settori GICS.
   - il file si scarica SOLO quando si apre la scheda (il terminale resta leggero), con lo scheletro di attesa;
   - il dettaglio di un titolo (grafico + stagionalita') arriva da ../azioni/titoli/<TICKER>.json al clic;
   - filtri: listino, settore (le card), ricerca per nome o ticker; colonne ordinabili;
   - se l'aggiornamento della sera non e' riuscito (indice.anomalia) o il file non arriva: popup comune di
     manutenzione (manutenzione.js) con giorno e ora dell'anomalia, e la scheda mostra gli ultimi dati validi.
   DEBUG: F12 -> Console -> window.__azioni (dati caricati). */
// v7.61 nomi corti dei settori nelle card (il nome lungo andava a capo e disallineava la riga di card)
const NOME_CARD={cstap:"Prima necessità"};
try{(function(){const el=$("azioni");if(!el)return;
 // v9.550 ANNO DI FONDAZIONE coerente con il testo: se la descrizione dichiara una fondazione precedente a quella dei
 //   dati strutturati (holding: anno della capogruppo, es. Ferrari N.V. 2013 ma "fondata da Enzo Ferrari nel 1947"), vale
 //   quella. Solo frasi esplicite ("fondata ... nel AAAA", "founded ... in AAAA") e solo se l'anno e' piu' vecchio.
 const annoFond=p=>{if(!p)return "";const w=+p.fondata||null,d=p.desc||{},tx=(d.trad||"")+" "+(d.testo||"");
  const an=[...tx.matchAll(/(?:fondat[ao]|founded|established|costituita)\b[^.;]{0,40}?\b(?:nel|in)\s+(1[6-9]\d\d|20[0-2]\d)\b/gi)].map(x=>+x[1]);
  const m=an.length?Math.min(...an):null;
  if(m&&(!w||m<w)){if(w)console.log("[EdgeValor] azioni: fondazione dal testo",m,"al posto di",w,p.t||"");return String(m);}
  return p.fondata||"";};
 const BASE="../azioni/",PAG=50;                       // titoli per pagina della tabella
 const ST={dati:null,list:"tutti",set:"tutti",ord:"pt",dir:-1,cerca:"",pag:1,per:"1a",tit:null};
 // v9.132 SCREENER (Ya, 01/12/2026): un pulsante "Filtri" con i criteri calcolati ogni sera da cot_radar/azioni.py
 //   (nessuna API esterna). Una scelta per gruppo; un secondo tocco la toglie. Sostituisce "Solo trend rialzista"
 //   (che diventa Trend > Rialzista: chi lo aveva acceso lo ritrova acceso).
 const FILTRI=[
  ["tr","Trend",[["su","Rialzista",t=>t.tr==1],["lat","Laterale",t=>t.tr==0],["giu","Ribassista",t=>t.tr==-1]]],
  ["fz","Forza",[["forte","Forte",t=>t.pt>=65],["neutro","Neutro",t=>t.pt>=35&&t.pt<65],["debole","Debole",t=>t.pt!=null&&t.pt<35]]],
  ["dy","Dividendo",[["2","Da 2%",t=>t.dy>=2],["4","Da 4%",t=>t.dy>=4]]],
  ["dm","Dal massimo",[["vic","Entro il 10%",t=>t.sdo!=null&&t.sdo>=-10],["sc","Oltre il 30%",t=>t.sdo!=null&&t.sdo<=-30]]],
  ["a1","1 anno",[["pos","Positivo",t=>t.v1a>0],["neg","Negativo",t=>t.v1a<0]]]];
 ST.f={};
 try{const s=JSON.parse(localStorage.getItem("ebAzioni2")||"{}");if(s.list)ST.list=s.list;if(s.ord){ST.ord=s.ord=="sd"?"sdo":s.ord;ST.dir=s.ord=="sd"?1:(s.dir||-1);}
  if(s.f&&typeof s.f=="object")ST.f=s.f;else if(s.soloSu)ST.f={tr:"su"};}catch(e){}
 const salva=()=>{try{localStorage.setItem("ebAzioni2",JSON.stringify({list:ST.list,ord:ST.ord,dir:ST.dir,f:ST.f}));}catch(e){}};
 const nFiltri=()=>FILTRI.filter(g=>ST.f[g[0]]).length;
 const passaF=t=>FILTRI.every(([k,,op])=>{const v=ST.f[k];if(!v)return true;const o=op.find(x=>x[0]==v);return !o||o[2](t);});
 const gg=d=>d?d.slice(8,10)+"/"+d.slice(5,7)+"/"+d.slice(0,4):"";
 // v7.27 STATO DEL TITOLO (cot_radar/eventi_titoli.py): tolto dalla borsa, prezzi fermi, frazionamento recente
 const evChip=t=>t.ev=="dl"?` <em class="azdq azevc dl" title="Tolto dalla borsa: prezzi fermi al ${gg(t.data)}">Delistato</em>`
  :t.ev=="fermo"?` <em class="azdq azevc fermo" title="Nessun prezzo nuovo dal ${gg(t.data)}">Prezzi fermi</em>`:"";
 function evAvviso(t){
  const r=t.spl&&t.spl.r.split(":"),fr=r&&+r[0]>+r[1];
  const righe=[];
  if(t.ev=="dl")righe.push(["dl","Tolto dalla borsa",`ultimo prezzo del ${gg(t.data)}. Escluso da vetrina e portafogli.`,
   `Il titolo non &egrave; pi&ugrave; quotato (di solito per acquisizione o fusione): non si pu&ograve; pi&ugrave; comprare. Chi lo aveva in portafoglio riceve il prezzo dell'offerta o le azioni della societ&agrave; che l'ha acquistato, secondo i termini dell'operazione. Grafico e statistiche restano come archivio.`]);
  else if(t.ev=="fermo")righe.push(["fermo","Prezzi fermi",`nessuno scambio dal ${gg(t.data)}. Escluso da vetrina e portafogli finch&eacute; non riprende.`,
   `Gli altri titoli della stessa borsa hanno prezzi pi&ugrave; recenti: di solito &egrave; una sospensione delle contrattazioni (notizia in arrivo, operazione straordinaria) oppure l'uscita dalla borsa. Prima di comprare o vendere verifica lo stato del titolo presso il tuo broker.`]);
  if(r)righe.push(["spl",fr?"Frazionamento "+t.spl.r:"Raggruppamento "+t.spl.r,`dal ${gg(t.spl.data)}. Storico gi&agrave; rettificato.`,
   fr?`Ogni azione &egrave; diventata ${esc(r[0])} azioni (${esc(t.spl.r)}): il prezzo per azione si &egrave; diviso per ${esc(r[0])}, il valore dell'investimento non cambia. I prezzi prima di quella data sono divisi allo stesso modo, cos&igrave; grafico, variazioni e drawdown sono confrontabili.`
     :`Ogni ${esc(r[1])} azioni ne &egrave; rimasta una (${esc(t.spl.r)}): il prezzo per azione si &egrave; moltiplicato per ${esc(r[1])}, il valore dell'investimento non cambia. I prezzi prima di quella data sono rettificati allo stesso modo.`]);
  return righe.map(([c,tit,txt,info])=>`<div class="azev ${c}"><i aria-hidden="true"></i><span><b>${tit}</b>: ${txt}</span><details class="info"><summary title="Cosa significa" aria-label="Cosa significa">i</summary><div>${info}</div></details></div>`).join("");}
 const pc=(v,d=1)=>{v=ebZ(v,d);return v==null?'<span class="flat">n/d</span>':`<span class="${v>0?"up":v<0?"down":"flat"}">${v>0?"+":""}${fx(v,d)}%</span>`;};
 const SIMB={USD:"$",EUR:"€",GBP:"£",CHF:"CHF ",JPY:"¥",HKD:"HK$",CNY:"CN¥",INR:"₹",CAD:"C$",AUD:"A$"};
 const prezzo=(v,val)=>v==null?"n/d":(SIMB[val]||"")+Number(v).toLocaleString(EB_LOC,{minimumFractionDigits:2,maximumFractionDigits:2,useGrouping:"always"});
 // dove e' quotato il titolo, dal suffisso del ticker di Yahoo (senza suffisso = Stati Uniti)
 const BORSE={MI:"Borsa italiana (Milano)",DE:"Borsa tedesca (Xetra)",PA:"Borsa di Parigi",AS:"Borsa di Amsterdam",MC:"Borsa di Madrid",BR:"Borsa di Bruxelles",HE:"Borsa di Helsinki",T:"Borsa di Tokyo",HK:"Borsa di Hong Kong",SS:"Borsa di Shanghai",SZ:"Borsa di Shenzhen",NS:"Borsa indiana (NSE)",L:"Borsa di Londra",TO:"Borsa di Toronto",AX:"Borsa australiana (Sydney)"};
 const borsa=tk=>{const m=String(tk).match(/\.([A-Z]+)$/);return m?(BORSE[m[1]]||"Borsa estera"):"Borsa USA";};
 const nomeSet=id=>((ST.dati&&ST.dati.settori.find(s=>s.id==id))||{}).nome||id;
 const nomeList=id=>((ST.dati&&ST.dati.listini.find(s=>s.id==id))||{}).nome||id;

 // --- scheletro di attesa (blocchi grigi che "respirano" al posto dei contenuti)
 const sk=(w,h,extra="")=>`<i class="sk" style="width:${w};height:${h}px;${extra}"></i>`;
 function scheletro(){el.innerHTML=`<h2>Azionario</h2><p class="sub">Caricamento dei titoli in corso&hellip;</p>
  <div class="azbar">${sk("240px",38,"border-radius:99px")}${sk("320px",38,"border-radius:99px")}</div>
  <div class="azidx">${Array(6).fill(`<div class="card azsk">${sk("60%",14)}${sk("80%",26)}${sk("50%",12)}</div>`).join("")}</div>
  <div class="azset">${Array(11).fill(`<div class="azsc azsk">${sk("70%",14)}${sk("45%",24)}${sk("100%",6)}</div>`).join("")}</div>
  <div class="tablewrap" style="padding:14px">${Array(8).fill(`<div class="azskr">${sk("28%",14)}${sk("12%",14)}${sk("10%",14)}${sk("10%",14)}${sk("18%",22)}</div>`).join("")}</div>`;}

 // --- caricamento (una sola volta, quando la scheda diventa visibile)
 let caricato=null;
 function carica(){if(caricato)return caricato;scheletro();
  return caricato=ebElencoAz().then(premJ)
   // v9.300 UNA SOLA "DISTANZA DAL MASSIMO": tabella, filtri, ordinamento e PDF usano la stessa del riquadro "Dal massimo"
   //   della scheda (dmax, chiusure giornaliere dell'ultimo anno). Prima la tabella usava sdo (chiusure mensili): due numeri diversi.
   .then(d=>{(d.titoli||[]).forEach(t=>{if(t.dmax!=null)t.sdo=t.dmax;});ST.dati=d;window.__azioni=d;disegna();leggiLive();
    if(d.anomalia)ebManutenzione({scheda:"azioni",codice:d.anomalia.codice,quando:d.anomalia.quando,dal:d.aggiornato});})
   .catch(e=>{console.error("[EdgeValor] azioni non caricate:",e);
    el.innerHTML=`<h2>Azionario</h2><div class="card azvuoto"><span class="pav-i grande" aria-hidden="true">!</span><h3>Dati azionari momentaneamente non disponibili</h3><p class="small">La scheda torna appena il servizio &egrave; di nuovo regolare.</p></div>`;
    if(/^https?:/.test(location.protocol)){const n=new Date(),z=x=>String(x).padStart(2,"0");
     ebManutenzione({scheda:"azioni",codice:"503",quando:`${n.getFullYear()}-${z(n.getMonth()+1)}-${z(n.getDate())} ${z(n.getHours())}:${z(n.getMinutes())}`});}});}
 // la sezione vuota e' alta 0 px (l'IntersectionObserver non sempre la vede): si carica al clic sulla scheda
 // o subito se la pagina si apre gia' su "Azioni" (link #azioni)
 const nb=document.querySelector('#nav button[data-t=azioni]');if(nb)nb.addEventListener("click",()=>setTimeout(carica,0));
 setTimeout(()=>{if(el.classList.contains("on")||el.offsetParent!==null)carica();},0);

 // --- v7.22 PREZZI LIVE (cot_radar/live.py -> live_az.json nel ramo "live", ogni 15 minuti a borsa aperta, ritardo
 //     ~15 min): prezzo e variazione di oggi accanto a ogni titolo e nella scheda, con un lampo quando cambiano.
 //     Si rilegge ogni minuto SOLO se la scheda Azionario o il dettaglio di un titolo sono visibili.
 const LIVE=EB_RAW+"live/live_az.json";
 const LV={p:{},quando:0};
 const lv=t=>{const v=LV.p[t.t];if(!v||!v[0])return null;
  if(t.data&&v[2]&&new Date(v[2]*1000).toISOString().slice(0,10)<t.data)return null;   // piu' vecchio della chiusura
  return {p:v[0],g:v[1]?(v[0]/v[1]-1)*100:null,ora:v[2]?new Date(v[2]*1000).toLocaleTimeString(EB_LOC,{hour:"2-digit",minute:"2-digit"}):"",gg:v[2]?new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Rome"}).format(new Date(v[2]*1000)):""};};
 const prezzoCella=t=>{const l=lv(t);return l?`<span class="azlv" title="Prezzo con ~15 min di ritardo, ore ${l.ora}"><i></i>${prezzo(l.p,t.val)}</span>`:prezzo(t.p,t.val);};
 const varCella=t=>{const l=lv(t);return pc(l&&l.g!=null?l.g:t.v1g,2);};
 // v9.110 CARD DEGLI INDICI: valore e "oggi" dal prezzo live (live_az.json) quando c'e', altrimenti dalla chiusura
 const valIdx=i=>{const l=lv(i);return Number(l?l.p:i.p).toLocaleString(EB_LOC,{maximumFractionDigits:0,useGrouping:"always"});};
 const varIdx=i=>{const l=lv(i);return pc(l&&l.g!=null?l.g:i.v1g,2);};
 // v9.613 (Ya: "non sapevo che erano i prezzi") etichetta della variazione giornaliera: "Oggi" solo se il dato e' di oggi
 //   (prezzo live o chiusura con la data di oggi a Roma); a mercato chiuso o in un festivo dice il giorno vero ("24 dic")
 const MESI_B=T("gen feb mar apr mag giu lug ago set ott nov dic").split(" ");
 // v9.831 l'anno del rendimento e' quello dell'ultima chiusura DI QUELL'INDICE: il 1° gennaio Mumbai ha scambiato (2027), Wall Street no (2026)
 const annoIdx=(i,d)=>{const a=String(i.data||d.aggiornato||"").slice(0,4);return /^20\d\d$/.test(a)&&a<String(new Date().getFullYear())?(EB_LANG=="en"?"In ":"Nel ")+a:T("Da gennaio");};
 const giornoIdx=i=>{const l=lv(i),og=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Rome"}).format(new Date());
  const gd=l&&l.g!=null?l.gg||og:i.data;if(!gd||gd==og)return T("Oggi");const q=gd.split("-");   /* v9.798 anche il prezzo live porta il suo giorno: l'1 gennaio, a borsa chiusa, scriveva "Oggi" sul dato del 31 dicembre */return (+q[2])+" "+MESI_B[+q[1]-1];};
 function aggiornaLive(){document.querySelectorAll("[data-lvi]").forEach(c=>{const i=ST.dati&&(ST.dati.indici||[]).find(x=>x.t==c.dataset.lvi);if(!i)return;
   const nuovo=c.dataset.k=="g"?varIdx(i):c.dataset.k=="e"?giornoIdx(i):valIdx(i);if(c.innerHTML!==nuovo)c.innerHTML=nuovo;});
  document.querySelectorAll("[data-lv]").forEach(c=>{const t=ST.dati&&ST.dati.titoli.find(x=>x.t==c.dataset.lv);if(!t)return;
   if(c.querySelector("details[open]"))return;      // v7.30 fumetto (i) aperto (stato dei mercati): non si ridisegna, si chiuderebbe
   const nuovo=c.dataset.k=="g"?varCella(t):c.dataset.k=="h"?testaPrezzo(t):prezzoCella(t);
   if(c.innerHTML!==nuovo){const l=lv(t),prima=parseFloat(c.dataset.v||"NaN");c.innerHTML=nuovo;
    if(l&&!isNaN(prima)&&l.p!==prima){c.classList.remove("azsu","azgiu");void c.offsetWidth;c.classList.add(l.p>prima?"azsu":"azgiu");}
    if(l)c.dataset.v=l.p;}});}
 async function leggiLive(){const det=document.querySelector(".azdett.on");if(document.hidden||(el.offsetParent===null&&!det))return;
  try{const r=await fetch(LIVE+"?t="+Date.now(),{cache:"no-store"});if(!r.ok)return;const d=await r.json();
   if(!d||!d.quando||d.quando===LV.quando||Date.now()/1000-d.quando>20*3600)return;
   LV.p=d.p||{};LV.quando=d.quando;aggiornaLive();dispatchEvent(new Event("eb-liveaz"));}catch(e){}}   // v9.301 avvisa il grafico della scheda
 setInterval(leggiLive,60000);document.addEventListener("visibilitychange",leggiLive);
 // v7.47 ETICHETTA DEL PREZZO LIVE: "LIVE" solo a borsa aperta. A borsa chiusa: "Chiusura" se l'ultimo prezzo e' quello
 //     della chiusura, altrimenti "Ultimo prezzo ... borsa chiusa" (es. giro dopo la chiusura non ancora arrivato).
 function statoLive(t){const st=window.ebMercati?ebMercati.stato(gruppoMkt(t.t)):null,ts=LV.p[t.t]&&LV.p[t.t][2];
  return st&&!st.aperto?(ebMercati.allaChiusura(gruppoMkt(t.t),ts)?"chiusura":"ultimo"):"live";}
 function etiLive(t,l){const s=statoLive(t);
  return s=="live"?`<span class="azlv azlvt"><i></i>LIVE &middot; ore ${l.ora} &middot; ritardo ~15 min</span>`
   :s=="chiusura"?`<span class="azlvt azchiuso">Chiusura &middot; ore ${l.ora}</span>`
   :`<span class="azlvt azchiuso">Ultimo prezzo &middot; ore ${l.ora} &middot; borsa chiusa</span>`;}
 // intestazione della scheda: prezzo grande (live se c'e') + variazione + orario
 function testaPrezzo(t){const l=lv(t);
  return l?`<b>${prezzo(l.p,t.val)}</b>${pc(l.g,2)}${etiLive(t,l)}`
   :`<b>${prezzo(t.p,t.val)}</b>${pc(t.v1g,2)}<span class="small">chiusura del ${gg(t.data)}</span><span class="azmkw" data-mk>${mercatiHTML()}</span>`;}

 // --- v7.22c STATO DEI MERCATI (rosso lampeggiante = chiusi, verde = aperti). v7.25: logica e festivita' in
 //     02b_mercati.js (window.ebMercati), condivisa con i Portafogli.
 // v9.215 (Ya, 05/12/2026: "due (i) cosi' vicine mi irritano") una sola (i) in testata: prima come si legge la Forza,
 //   poi lo stato dei mercati
 let AZ_I="";const mercatiHTML=p=>window.ebMercati?ebMercati.html(p||AZ_I):"";
 function aggiornaMercati(){document.querySelectorAll(".azmkw[data-mk]").forEach(c=>{if(c.querySelector("details[open]"))return;const h=mercatiHTML();if(c.innerHTML!==h)c.innerHTML=h;});}
 setInterval(aggiornaMercati,60000);window.addEventListener("eb-mercati",aggiornaMercati);   // v7.25 calendario arrivato

 // --- titoli dopo i filtri (listino + ricerca); il settore si applica alla tabella, non alle card
 function filtrati(conSettore){const q=ST.cerca.trim().toLowerCase();
  return ST.dati.titoli.filter(t=>(ST.list=="tutti"||t.l.includes(ST.list))&&(!conSettore||ST.set=="tutti"||t.s==ST.set)
   &&(!q||t.t.toLowerCase().includes(q)||(t.n||"").toLowerCase().includes(q))
   &&(!conSettore||passaF(t)));}          // v9.132 filtri dello screener (solo tabella, non i settori)
 const media=a=>{const x=a.filter(v=>v!=null);return x.length?x.reduce((s,v)=>s+v,0)/x.length:null;};

 function spark(sp,cls){if(!sp||sp.length<2)return "";const W=96,H=28;
  const pts=sp.map((v,i)=>`${(i/(sp.length-1)*W).toFixed(1)},${(H-2-v/99*(H-4)).toFixed(1)}`).join(" ");
  return `<svg class="azsp ${cls}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}"/></svg>`;}

 // pulsanti delle pagine: 1 2 3 ... 12 (sempre prima, ultima e le due vicine a quella aperta)
 function pagine(tot){const n=Math.ceil(tot/PAG);if(n<2)return "";const p=ST.pag,v=[];
  for(let i=1;i<=n;i++)if(i==1||i==n||Math.abs(i-p)<=2)v.push(i);else if(v[v.length-1]!="…")v.push("…");
  return `<nav class="azpag" aria-label="Pagine"><button data-pg="${p-1}" ${p<=1?"disabled":""} aria-label="Pagina precedente">&lsaquo;</button>
   ${v.map(i=>i=="…"?`<span>&hellip;</span>`:`<button data-pg="${i}" class="${i==p?"on":""}" ${i==p?'aria-current="page"':""}>${i}</button>`).join("")}
   <button data-pg="${p+1}" ${p>=n?"disabled":""} aria-label="Pagina successiva">&rsaquo;</button><em>${(p-1)*PAG+1}&ndash;${Math.min(tot,p*PAG)} di ${tot}</em></nav>`;}
 // punteggio 0-100 come barra + numero (verde forte sopra 75)
 // v7.28 cella della forza: barra + numero (scala unica, forzaLiv in 01_base.js)
 // v9.636 MENO RUMORE (Ya, 26/12/2026): tolta la parola Forte/Neutro/Debole ripetuta su ogni riga. Il livello lo dice gia' il
 //   colore di numero e barra (verde, azzurro, rosso) e resta nel fumetto al passaggio e per i lettori di schermo.
 const forza=v=>{const l=forzaLiv(v);if(!l)return '<span class="flat">n/d</span>';
  return `<span class="azpt fz${l[0]}" title="Forza ${v} su 100: ${l[1]}" aria-label="Forza ${v} su 100: ${l[1]}"><span class="azptb"><i style="width:${v}%"></i></span><b>${v}</b></span>`;};
 // blocco della forza nella scheda del titolo: etichetta, punteggio, posizione in classifica e (i)
 const MESI=["gennaio","febbraio","marzo","aprile","maggio","giugno","luglio","agosto","settembre","ottobre","novembre","dicembre"];

 // --- v6.78 PDF DELL'AZIONARIO (generatore in 01b_pdf.js): quello che si vede con i filtri attivi (listino, settore,
 //     ricerca) e lo stesso ordinamento della tabella, ma con TUTTI i titoli filtrati (non solo la pagina aperta).
 //     A4 orizzontale: indici, settori, poi la classifica con punteggio, sconto dal massimo, prezzo, rendimenti,
 //     stagionalita' del mese, distanza dalla media a 200 giorni e mini grafico dell'ultimo anno.
 // v9.665 AMPIEZZA USA: riga sotto gli indici, SOLO quando il dato informa (studi/ampiezza_usa.py, 2010-2025, dentro e
 //   fuori campione). Quota di titoli USA sopra la propria media a 200 giorni: sotto 30% "compressa", 30-50% "in
 //   deterioramento", sopra 50% nessuna riga (li' il dato vale come un giorno qualsiasi, quindi non si mostra).
 //   E' un <div> e non un <p>: dentro c'e' il fumetto (i), che in un <p> verrebbe spinto fuori dal browser.
 //   DEBUG (F12 -> Console): ebAmpiezza() = {q: quota %, n: titoli contati, stato}.
 const AMP_MIN=300;                                      // sotto questo numero di titoli il dato non e' affidabile: niente riga
 function ampiezzaUSA(tit){const us=(tit||[]).filter(x=>x.t&&x.t.indexOf(".")<0&&x.t200!=null);
  if(us.length<AMP_MIN){console.log("[EdgeValor] ampiezza USA: solo",us.length,"titoli, riga non mostrata");return null;}
  const q=Math.round(100*us.filter(x=>x.t200>0).length/us.length),stato=q<30?"compressa":q<50?"deter":"";
  console.log("[EdgeValor] ampiezza USA:",q+"% di",us.length,"titoli sopra la media a 200 giorni, stato:",stato||"nessuna riga");
  return {q,n:us.length,stato};}
 function ampiezzaHTML(tit){const a=ampiezzaUSA(tit);window.ebAmpiezza=()=>a;if(!a||!a.stato)return "";
  const C=a.stato=="compressa",
   info=C?"Quota di titoli USA sopra la propria media a 200 giorni. Sotto il 30%: nei 3 mesi successivi l'S&amp;P 500 ha chiuso in rialzo 87 volte su 100, in media +9,1% (2010-2025, pochi episodi)."
         :"Quota di titoli USA sopra la propria media a 200 giorni. Tra 30% e 50%: nei 3 mesi successivi il drawdown medio dell'S&amp;P 500 &egrave; stato &minus;6,8%, contro &minus;4,4% di un giorno qualsiasi (2010-2025).";
  return `<div class="az-amp ${C?"az-amp-c":"az-amp-d"}"><i aria-hidden="true"></i><b>${C?"Ampiezza compressa":"Ampiezza in deterioramento"}</b><span>${a.q}% dei titoli USA sopra la media a 200 giorni</span><details class="info"><summary title="Come leggere" aria-label="Informazioni">i</summary><div>${info}</div></details></div>`;}

 function ordinati(righe){return [...righe].sort((a,b)=>{const k=ST.ord;if(k=="n")return ST.dir*String(a.n).localeCompare(String(b.n));
  const x=a[k],y=b[k];if(x==null)return 1;if(y==null)return -1;return ST.dir*(x-y);});}
 function pdfAz(){const E=window.ebPdf,d0=ST.dati;if(!E||!d0)return;const C=E.C,mese=MESI[oggiRoma().m],Mz=mese[0].toUpperCase()+mese.slice(1);
  // v9.674 (revisione dei PDF, 28/12/2026) il PDF dell'elenco usciva di 66 pagine e 5 MB con tutti i 1.900 titoli: nessuno
  //   lo legge e sul telefono pesa. Ora porta i primi PDF_MAX titoli dell'ordine e dei filtri scelti (6 pagine) e lo dice
  //   nel sottotitolo: per vederne altri si filtra per listino o settore prima di scaricare. tutte = quanti erano.
  // v9.797 "da gennaio" senza l'anno, scaricato il 1° gennaio, sembrava il rendimento dell'anno nuovo: l'anno e' quello dell'ultima chiusura
  const ANNOD=String(d0.aggiornato||"").slice(0,4),DAG=/^20\d\d$/.test(ANNOD)?"nel "+ANNOD:"da gennaio";
  const PDF_MAX=200,base=filtrati(false),tutteR=ordinati(filtrati(true)),righe=tutteR.slice(0,PDF_MAX),T="Azionario";
  console.info("[EdgeValor] pdf azionario:",righe.length,"titoli su",tutteR.length);   // v9.408 (Ya: "Azionario per settore diventa Azionario")
  const NOMI_ORD={rk:"posizione",n:"nome",pt:"forza",sdo:"sconto dal massimo",p:"prezzo",v1g:"1 giorno",v1m:"1 mese",v3m:"3 mesi",vytd:DAG,v1a:"1 anno",st_pos:"stagionalità",t200:"media 200 giorni"};
  const filtri=[ST.list!="tutti"?"Listino: "+nomeList(ST.list):"Tutti i listini",ST.set!="tutti"?"Settore: "+nomeSet(ST.set):"Tutti i settori",
   ST.cerca?`Ricerca: «${ST.cerca.trim()}»`:"",...FILTRI.filter(g=>ST.f[g[0]]).map(([k,n,op])=>n+": "+(op.find(x=>x[0]==ST.f[k])||[,""])[1]),`ordinati per ${NOMI_ORD[ST.ord]||ST.ord} (${ST.dir>0?"crescente":"decrescente"})`].filter(Boolean).join(" · ");
  const d=E.Doc({land:true});d.pagina();const {M,PW}=d,LW=PW-2*M;
  const pct=v=>{v=ebZ(v,1);return v==null?"n/d":(v>0?"+":"")+fx(v,1)+"%";},colV=v=>v==null?C.mute:v>0?C.up:v<0?C.down:C.mute;
  const SP={USD:"$",EUR:"€",GBP:"£",JPY:"¥",CHF:"CHF ",HKD:"HK$",CNY:"CNY ",INR:"INR "};   // simboli che il PDF sa scrivere
  const prz=(v,val)=>v==null?"n/d":(SP[val]||"")+Number(v).toLocaleString(EB_LOC,{minimumFractionDigits:2,maximumFractionDigits:2,useGrouping:"always"});
  let y=E.testata(d,T,`Dati al ${gg(d0.aggiornato)} · ${tutteR.length>righe.length?`primi ${righe.length} di ${tutteR.length.toLocaleString(EB_LOC)} titoli`:`${righe.length} titoli`} · ${filtri}`);
  // indici (riquadri come in pagina)
  // v9.674 con 12 indici su una riga "da gennaio" e la percentuale si sovrapponevano: oltre 8 indici si va su due righe
  const I=d0.indici||[];if(I.length){const perR=I.length>8?Math.ceil(I.length/2):I.length,iw=(LW-8*(perR-1))/perR,y00=y;
   // riquadro: nome, valore, poi "oggi" e "da gennaio" su due righe (stanno anche con 9 indici affiancati)
   I.forEach((i,k)=>{const x=M+(k%perR)*(iw+8),on=ST.list==i.l;y=y00+Math.floor(k/perR)*66;const r=(et,v,yy)=>{d.testo(x+9,yy,et,{s:6.8,c:C.mute});d.testo(x+iw-9,yy,pct(v),{s:6.8,b:true,c:colV(v),a:"r"});};
    d.rett(x,y,iw,58,{f:on?E.chiaro(C.acc,.12):C.soft,s:on?C.acc:null,r:7});
    d.testo(x+9,y+13,d.taglia(i.n,iw-18,7.8),{s:7.8,c:C.mute});d.testo(x+9,y+29,Number(i.p).toLocaleString(EB_LOC,{maximumFractionDigits:0}),{s:12,b:true});
    r("oggi",i.v1g,y+41);r(DAG,i.vytd,y+51);});y+=58;}
  // settori: media dei titoli del listino scelto (rendimento da gennaio, ultimo mese, quota sopra la media a 200 giorni)
  const S=d0.settori.map(s=>{const t=base.filter(x=>x.s==s.id);if(!t.length)return null;const md=a=>{const q=a.filter(v=>v!=null);return q.length?q.reduce((u,v)=>u+v,0)/q.length:null;};
   const n2=t.filter(x=>x.t200!=null).length;return {s,n:t.length,y:md(t.map(x=>x.vytd)),m:md(t.map(x=>x.v1m)),sopra:Math.round(100*t.filter(x=>x.t200!=null&&x.t200>0).length/Math.max(1,n2))};}).filter(Boolean);
  if(S.length){y=E.sezione(d,y+28,"Settori",ST.list!="tutti"?"media dei titoli del "+nomeList(ST.list):"media dei titoli");
   const cw=(LW-12)/2,rh=17,meta=Math.ceil(S.length/2);
   [0,1].forEach(cc=>{const x=M+cc*(cw+12);let yy=y;d.rett(x,yy,cw,17,{f:C.navy,r:4});
    [["Settore",x+8,"l"],["Titoli",x+cw*.42,"r"],[DAG[0].toUpperCase()+DAG.slice(1),x+cw*.56,"r"],["1 mese",x+cw*.68,"r"],["Sopra media 200g",x+cw-8,"r"]].forEach(h=>d.testo(h[1],yy+11.5,h[0],{s:7.4,b:true,c:C.bianco,a:h[2]}));
    yy+=17;S.slice(cc*meta,cc*meta+meta).forEach((q,j)=>{const on=ST.set==q.s.id;if(on||j%2)d.rett(x,yy,cw,rh,{f:on?E.chiaro(C.acc,.14):C.soft});
     d.testo(x+8,yy+11.5,d.taglia(q.s.nome,cw*.32,8),{s:8,b:on});d.testo(x+cw*.42,yy+11.5,String(q.n),{s:8,a:"r"});
     d.testo(x+cw*.56,yy+11.5,pct(q.y),{s:8,b:true,c:colV(q.y),a:"r"});d.testo(x+cw*.68,yy+11.5,pct(q.m),{s:8,c:colV(q.m),a:"r"});
     const bl=cw*.18,bx=x+cw-8-bl-30;d.rett(bx,yy+6,bl,4.5,{f:"#e3e8ef",r:2});d.rett(bx,yy+6,Math.max(1,bl*q.sopra/100),4.5,{f:C.acc,r:2});
     d.testo(x+cw-8,yy+11.5,q.sopra+"%",{s:8,a:"r"});yy+=rh;});});
   y+=17+meta*rh;}
  // classifica: tutte le righe filtrate, intestazione ripetuta a ogni pagina
  const COL=[["#",22,"r"],["Titolo",150,"l"],["Ticker",58,"l"],["Forza",66,"l"],["Dal massimo",50,"r"],["Prezzo",64,"r"],["1G",40,"r"],["1M",40,"r"],["3M",40,"r"],
   [ANNOD&&DAG!="da gennaio"?ANNOD:"Da gen.",44,"r"],["1 anno",44,"r"],[Mz,58,"r"],["vs 200g",46,"r"],["12 mesi",0,"l"]];
  const fisso=COL.reduce((u,c)=>u+c[1],0);COL[COL.length-1][1]=LW-fisso;const xs=[];let xx=M;COL.forEach(c=>{xs.push(xx);xx+=c[1];});
  const ax=(i)=>COL[i][2]=="r"?xs[i]+COL[i][1]-5:xs[i]+5;
  const testaT=()=>{d.rett(M,y,LW,18,{f:C.navy,r:4});COL.forEach((c,i)=>d.testo(ax(i),y+12,c[0],{s:7.4,b:true,c:C.bianco,a:c[2]}));y+=18;};
  y=d.serve(y,90,T);y=E.sezione(d,y+28,ST.set=="tutti"?"Classifica":nomeSet(ST.set),tutteR.length>righe.length?`primi ${righe.length} di ${tutteR.length.toLocaleString(EB_LOC)} · filtra per listino o settore per vedere gli altri`:`${righe.length} titoli`);testaT();
  const RH=15.5;
  righe.forEach((t,j)=>{const y0=y;y=d.serve(y,RH,T);if(y<y0)testaT();if(j%2)d.rett(M,y,LW,RH,{f:C.soft});const b=y+10.6;
   d.testo(ax(0),b,String(t.rk??""),{s:7.6,c:C.mute,a:"r"});d.testo(ax(1),b,d.taglia(t.n,COL[1][1]-10,7.8,true),{s:7.8,b:true});
   d.testo(ax(2),b,d.taglia(t.t,COL[2][1]-8,7.4),{s:7.4,c:C.mute});
   if(t.pt!=null){const bx=xs[3]+5,bl=COL[3][1]-30,cc=t.pt>=FORZA_SOGLIE[0]?C.up:t.pt<FORZA_SOGLIE[1]?C.down:C.acc;d.rett(bx,y+5.5,bl,4.5,{f:"#e3e8ef",r:2});d.rett(bx,y+5.5,Math.max(1,bl*t.pt/100),4.5,{f:cc,r:2});
    d.testo(xs[3]+COL[3][1]-5,b,String(t.pt),{s:7.8,b:true,a:"r"});}else d.testo(ax(3),b,"n/d",{s:7.6,c:C.mute});
   d.testo(ax(4),b,t.sdo==null?"n/d":fx(Math.min(0,t.sdo),1)+"%",{s:7.8,a:"r",c:t.sdo==null?C.mute:C.ink});
   d.testo(ax(5),b,prz(t.p,t.val),{s:7.8,a:"r"});
   [["v1g",6],["v1m",7],["v3m",8],["vytd",9],["v1a",10],["t200",12]].forEach(q=>d.testo(ax(q[1]),b,pct(t[q[0]]),{s:7.8,a:"r",c:colV(t[q[0]])}));
   d.testo(ax(11),b,t.st_pos==null?"n/d":`${t.st_pos}%  ${pct(t.st_media)}`,{s:7.4,a:"r",c:t.st_pos==null?C.mute:C.ink});
   // mini grafico dell'ultimo anno (valori 0-99 come nella pagina)
   const sp=t.sp;if(sp&&sp.length>1){const gx=xs[13]+5,gw=COL[13][1]-10;d.poli(sp.map((v,i)=>[gx+i/(sp.length-1)*gw,y+RH-3-v/99*(RH-6)]),{s:(t.v1a||0)>=0?C.up:C.down,lw:.8});}
   y+=RH;});
  if(!righe.length)d.testo(M+LW/2,y+20,"Nessun titolo con questi filtri.",{s:9,c:C.mute,a:"c"});
  y=d.serve(y,40,T);y+=d.paragrafo(M,y+16,`Forza 0-100 ricalcolata ogni sera: rendimento degli ultimi 12 e 3 mesi, posizione rispetto alla media a 200 giorni e stagionalità di ${mese}. Forte da 65, Debole sotto 35, Neutro in mezzo. Smart Discount 0-100: quanto il titolo è scontato rispetto alla sua storia. Colonna ${Mz}: anni positivi e rendimento medio del mese.`,LW,{s:7.6,c:C.mute});
  d.salva(E.nomeFile("Azionario"+(ST.list!="tutti"?" "+nomeList(ST.list):"")+(ST.set!="tutti"?" "+nomeSet(ST.set):"")),T+" - EdgeValor",(n,tot)=>E.piede(d,n,tot,"Azionario EdgeValor"));}

 // v9.300 (Ya, 08/12/2026: "al click su Forza la scheda salta in cima") disegna() rifa' tutta la sezione: i riquadri sopra
 //   la tabella (grandi investitori, insider di gruppo...) ripartono vuoti e si riempiono dopo, cosi' la tabella si spostava.
 //   fermo() tiene l'intestazione toccata allo stesso punto dello schermo per 3 secondi (finche' i riquadri sopra si
 //   riempiono); se l'utente scorre da solo, smette subito.
 function fermo(sel,vecchio,fn){const y0=vecchio.getBoundingClientRect().top;fn();let stop=false;const t0=Date.now();
  const basta=()=>{stop=true;};["wheel","touchstart","keydown"].forEach(e=>addEventListener(e,basta,{once:true,passive:true}));
  const giro=()=>{if(stop)return;const n=el.querySelector(sel);if(n){const d=n.getBoundingClientRect().top-y0;if(Math.abs(d)>1)scrollBy({top:d,behavior:"instant"});}
   if(Date.now()-t0<3000)requestAnimationFrame(giro);else["wheel","touchstart","keydown"].forEach(e=>removeEventListener(e,basta));};giro();}
 function disegna(){const d=ST.dati,base=filtrati(false),righe=filtrati(true),mese=MESI[oggiRoma().m];
  const COL=[["rk","#",1],["n","Titolo",0],["pt","Forza",0],["sdo","Dal massimo",1],["p","Prezzo",1],["v1g","1G",1],["v1m","1M",1],["v3m","3M",1,"azh"],["vytd","Da gennaio",1,"azh azh4"],["v1a","1 anno",1],["dy","Div.",1,"azh"],["st_pos",mese[0].toUpperCase()+mese.slice(1),1,"azh"],["t200","Trend",1,"azh azh3"],["sp","Ultimo anno",0,"azh2"]];
  const ord=ordinati(righe);
  const np=Math.max(1,Math.ceil(ord.length/PAG));if(ST.pag>np)ST.pag=np;
  const vis=ord.slice((ST.pag-1)*PAG,ST.pag*PAG);
  AZ_I=`<b>Forza 0-100</b>: confronto serale con tutti i titoli (rendimento a 12 e 3 mesi, trend, stagionalit&agrave; di ${mese}). <b>Forte</b> da 65, <b>Debole</b> sotto 35.`;
  el.innerHTML=`<div class="aztesta"><h2>Azionario</h2></div>
   <div class="azbar"><span class="azmkw" data-mk>${mercatiHTML(AZ_I)}</span>
    <div class="azcw"><label class="azcerca"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input type="search" placeholder="${T("Cerca titolo, ticker o mercato")}" value="${esc(ST.cerca)}" aria-label="${T("Cerca titolo, ticker o mercato")}" autocomplete="off" autocapitalize="off" spellcheck="false" role="combobox" aria-expanded="false" aria-controls="azsg"></label><div class="azsg" id="azsg" role="listbox" hidden></div></div>
    <div class="filters azlist">${/* v9.406 (Ya: "chip e card degli indici sembrano duplicati") i listini che hanno gia' la card dell'indice
     si scelgono dalla card (clic = filtro, secondo clic = Tutti): nei chip restano solo Tutti e i gruppi senza card */""}${[["tutti","Tutti"]].concat(d.listini.filter(l=>!(d.indici||[]).some(i=>i.l==l.id)).map(l=>[l.id,l.nome])).map(x=>`<button data-l="${x[0]}" class="${ST.list==x[0]?"on":""}">${x[1]}</button>`).join("")}</div></div>
   <div class="azidx">${d.indici.map(i=>`<div class="card azi${ST.list==i.l?" on":""}" data-l="${i.l}" role="button" tabindex="0"><span title="${esc(i.n)}">${esc(i.n.replace(/ Composite$/,i.n.length>16?"":" Composite"))}</span>
    <b><span data-lvi="${esc(i.t)}">${valIdx(i)}</span><small>${T("punti")}</small></b>${spark(i.sp,(i.v1a||0)>=0?"su":"giu")}
    <dl><div><dt data-lvi="${esc(i.t)}" data-k="e">${giornoIdx(i)}</dt><dd data-lvi="${esc(i.t)}" data-k="g">${varIdx(i)}</dd></div>
     <div><dt>${annoIdx(i,d)}</dt><dd>${pc(i.vytd)}</dd></div><div><dt>${T("1 anno")}</dt><dd>${pc(i.v1a)}</dd></div></dl></div>`).join("")}</div>
   ${ampiezzaHTML(d.titoli)}
   <div class="m7w" data-m7></div><div class="m7w" data-gi></div><div class="m7w" data-ig></div>${/* v9.01 Magnifiche 7 (22b_mag7.js), prima solo per il fondatore */""}
   <h3 class="vft">Settori${ST.list!="tutti"?` <span class="small">${esc(nomeList(ST.list))}</span>`:""} <details class="info"><summary title="Come leggere i settori" aria-label="Informazioni">i</summary><div><b>Numero grande</b>: rendimento da inizio anno del settore. <b>Barra</b>: quota dei titoli del settore in trend rialzista (prezzo e SMA 50 sopra la SMA 200); piena = 100%. <b>Utili sopra stima</b>: quota delle aziende del settore che nell'ultimo trimestre (conti degli ultimi 100 giorni) hanno superato la stima degli analisti sull'utile per azione; con almeno 3 aziende.<br><b>Beni voluttuari</b>: spese che si possono rimandare (auto, viaggi, lusso, ristoranti). <b>Prima necessità</b>: spese di tutti i giorni (cibo, bevande, igiene, supermercati).</div></details></h3>
   ${/* v7.61 nome corto nella card (una riga per tutte, card allineate); il nome intero resta nel title */""}
   <div class="azset"><button class="azsc${ST.set=="tutti"?" on":""}" data-s="tutti"><span>Tutti i settori</span><b>${base.length.toLocaleString(EB_LOC,{useGrouping:"always"})}</b><em>titoli</em></button>
    ${d.settori.map(s=>{const t=base.filter(x=>x.s==s.id);if(!t.length)return "";const y=media(t.map(x=>x.vytd)),m=media(t.map(x=>x.v1m)),
     sopra=Math.round(100*t.filter(x=>x.t200!=null&&x.t200>0).length/Math.max(1,t.filter(x=>x.t200!=null).length)),
     // v9.275 EARNINGS PER SETTORE: conti dell'ultimo trimestre (x.us = sorpresa % sulla stima, azioni.sorpresa_recente)
     cu=t.filter(x=>x.us!=null),cs=cu.filter(x=>x.us>0).length,cm=cu.length?media(cu.map(x=>x.us)):null;
     return `<button class="azsc${ST.set==s.id?" on":""}" data-s="${s.id}" title="${esc(s.nome)}"><span><i>${esc(NOME_CARD[s.id]||s.nome)}</i><small>${t.length}</small></span><b class="${y>=0?"up":"down"}">${y==null?"n/d":(y>0?"+":"")+fx(y,1)+"%"}</b>
      <em>1 mese ${m==null?"n/d":(m>0?"+":"")+fx(m,1)+"%"}</em><span class="azbr" title="${sopra}% dei titoli sopra la media a 200 giorni"><i style="width:${sopra}%"></i></span><small class="azbrt">${sopra}% in trend rialzista</small>${cu.length>=3?`<small class="azcu" title="Ultimi conti: ${cs} aziende su ${cu.length} sopra la stima · sorpresa media ${cm>0?"+":""}${fx(cm,1)}%"><b class="${cs>=cu.length/2?"up":"down"}">${Math.round(100*cs/cu.length)}%</b> utili sopra stima</small>`:""}</button>`;}).join("")}</div>
   <div class="azclt"${EB_PREMIUM?"":" hidden"}><h3 class="vft azcl">${ST.set=="tutti"?"Classifica":esc(nomeSet(ST.set))} <span class="small">${righe.length.toLocaleString(EB_LOC,{useGrouping:"always"})} titoli${ST.cerca?" per &laquo;"+esc(ST.cerca)+"&raquo;":""}</span></h3>
    ${EB_PREMIUM?`<div class="azfw"><button type="button" class="azfb${nFiltri()?" on":""}" aria-expanded="${!!ST.fOpen}" aria-haspopup="true"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg><span>Filtri</span><i class="azfn">${nFiltri()||""}</i></button>
     <div class="azfp" ${ST.fOpen?"":"hidden"} role="dialog" aria-label="Filtri">${FILTRI.map(([k,nome,op])=>`<div class="azfg"><span class="azft">${nome}</span><div class="azfc">${op.map(([v,t])=>`<button type="button" data-fk="${k}" data-fv="${v}" class="${ST.f[k]==v?"on":""}" aria-pressed="${ST.f[k]==v}">${t}</button>`).join("")}</div></div>`).join("")}
      <div class="azff"><span><b>${righe.length.toLocaleString(EB_LOC)}</b> titoli</span><button type="button" class="azfz0" ${nFiltri()?"":"disabled"}>Azzera</button></div></div></div>${window.ebPdf?ebPdf.bottone():""}`:""}</div>
   ${EB_PREMIUM?`<div class="tablewrap"><table class="aztab"><tr>${COL.map(c=>`<th class="${c[2]?"num":""} ${c[3]||""}${c[0]!="sp"?" azo":""}${ST.ord==c[0]?" on":""}" ${c[0]!="sp"?`data-o="${c[0]}"`:""}${c[0]=="sdo"?` title="Distanza dal prezzo pi&ugrave; alto dell'ultimo anno (chiusure giornaliere). Nei nostri dati (892 titoli dal 2004) lo sconto da solo non ha reso di pi&ugrave;."`:""}${c[0]=="st_pos"?` title="Stagionalit&agrave; di ${mese}: quota di anni positivi e rendimento medio del mese"`:""}${c[0]=="t200"?` title="Distanza dalla media a 200 giorni: positivo = trend rialzista"`:""}${c[0]=="pt"?` title="Punteggio 0-100: forza 12 e 3 mesi, trend e stagionalit&agrave; del mese"`:""}>${c[1]}${ST.ord==c[0]?(ST.dir>0?" &uarr;":" &darr;"):""}</th>`).join("")}</tr>
    ${vis.map(t=>`<tr class="clic" data-t="${esc(t.t)}" tabindex="0"><td class="num azrk">${t.rk}</td><td class="aznome">${ebLista.stella("az",t.t)}<b><i class="aznm">${esc(t.n)}</i>${trIcon(t.tr)}</b><span><i class="aztk">${esc(t.t)} &middot; ${t.l.map(nomeList).join(", ")}</i>${t.dq?` <em class="azdq" title="Seconda quotazione della stessa societ&agrave; (principale: ${esc(t.dq)})">2&ordf; quot.</em>`:""}${evChip(t)}${statoChip(t)}</span></td>
     <td>${forza(t.pt)}</td><td class="num">${sdCella(t)}</td><td class="num" data-lv="${esc(t.t)}">${prezzoCella(t)}</td><td class="num" data-lv="${esc(t.t)}" data-k="g">${varCella(t)}</td><td class="num">${pc(t.v1m)}</td><td class="num azh">${pc(t.v3m)}</td><td class="num azh azh4">${pc(t.vytd)}</td>
     <td class="num">${pc(t.v1a)}</td><td class="num azh">${t.dy?`<b class="azdy">${fx(t.dy,1)}%</b>`:t.dy==null?`<span class="flat" title="${T("Dato non disponibile")}">${T("n.d.")}</span>`:`<span class="flat" title="${T("Nessun dividendo negli ultimi 12 mesi")}">&ndash;</span>`}</td><td class="num azh azst">${t.st_pos==null?'<span class="flat">n/d</span>':`<b>${t.st_pos}%</b> ${pc(t.st_media)}`}</td><td class="num azh azh3">${pc(t.t200)}</td><td class="azh2">${spark(t.sp,(t.v1a||0)>=0?"su":"giu")}</td></tr>`).join("")}
    ${!righe.length?`<tr><td colspan="14" class="small" style="text-align:center;padding:28px">Nessun titolo con questi filtri.</td></tr>`:""}</table></div>
   ${pagine(ord.length)}`:ebBlocco("Azionario completo","",{velo:true,righe:8,cls:"plk-tutto",voci:[`Classifica di ${righe.length.toLocaleString(EB_LOC,{useGrouping:"always"})} titoli con forza e trend`,"Magnifiche 7: chi muove l'indice","Grandi investitori: titoli più comprati e più venduti","Insider: tutti gli acquisti di gruppo"]})}`;
  // eventi
  /* SUGGERIMENTI MENTRE SCRIVI: da 1 lettera, per nome o ticker (senza maiuscole/accenti), massimo 6 righe.
     Ordine: ticker esatto > ticker che inizia > nome che inizia > una parola del nome che inizia > contiene.
     Tocco/Invio su una riga = si apre direttamente la scheda del titolo (la stessa del clic in tabella).
     L'ultima riga "Mostra tutti" applica il filtro alla tabella. Frecce su/giu', Invio, Esc dalla tastiera. */
  const inp=el.querySelector(".azcerca input"),sg=el.querySelector(".azsg");let lis=[],sel=-1,tot=0;
  const nz=x=>String(x||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  const evid=(x,k)=>{const i=nz(x).indexOf(k);return i<0?esc(x):esc(x.slice(0,i))+"<em>"+esc(x.slice(i,i+k.length))+"</em>"+esc(x.slice(i+k.length));};
  const chiudiSg=()=>{sg.hidden=true;inp.setAttribute("aria-expanded","false");};
  const trova=k=>{const r=[];for(const t of ST.dati.titoli){const n=nz(t.n),tk=nz(t.t),tb=tk.split(".")[0];let p=0;
    if(tb==k||tk==k)p=100;else if(tk.startsWith(k))p=80;else if(n.startsWith(k))p=70;else if(n.split(/[\s,.()&-]+/).some(w=>w.startsWith(k)))p=60;else if(n.includes(k)||tk.includes(k))p=30;
    if(p)r.push([p-(t.rk||0)/1e4,t]);}
   r.sort((a,b)=>b[0]-a[0]);tot=r.length;return r.slice(0,6).map(x=>x[1]);};
  // v9.280 (Ya, 07/12/2026: ricerca globale) sotto i titoli anche gli ALTRI MERCATI del terminale (Bitcoin, oro, indici,
  //   paesi, forex): stesso motore della ricerca in alto (ebLista.cercaAltro), il tocco apre il loro grafico o la loro riga
  let gl=[];
  const rigaG=(g,i)=>`<div class="azsr azsg-g" role="option" data-g="${i}"><span class="n">${esc(g.nome)}<span class="t">${esc(g.det)}</span></span><span class="p"><em class="le le-${g.cl}">${esc(g.eti)}</em></span></div>`;
  const mostra=()=>{const k=nz(inp.value.trim());if(!k){chiudiSg();return;}lis=trova(k);sel=-1;
   gl=k.length>=2&&window.ebLista&&ebLista.cercaAltro?ebLista.cercaAltro(inp.value,4):[];
   if(!lis.length&&gl.length){sg.innerHTML=`<div class="azsgh">${T("Altri mercati del terminale")}</div>`+gl.map(rigaG).join("");sg.hidden=false;inp.setAttribute("aria-expanded","true");return;}
   sg.innerHTML=lis.length?lis.map((t,i)=>`<div class="azsr" role="option" data-i="${i}"><span class="n">${evid(t.n,k)}<span class="t">${esc(t.t)}</span></span>
     <span class="p">${prezzo(t.p,t.val)}<small class="${t.v1g>0?"up":t.v1g<0?"down":"flat"}">${t.v1g==null?"":(t.v1g>0?"+":"")+fx(t.v1g,2)+"%"}</small></span>
     <span class="d">${esc(nomeSet(t.s))} &middot; ${t.l.map(nomeList).map(esc).join(", ")} &middot; ${esc(borsa(t.t))}${t.dq?` <em class="azdq">2&ordf; quot.</em>`:""}${evChip(t)}</span></div>`).join("")
     +(tot>lis.length?`<div class="azsr azpiu" role="option" data-i="tutti">Mostra tutti i ${tot} risultati in tabella</div>`:"")
     +(gl.length?`<div class="azsgh">${T("Altri mercati del terminale")}</div>`+gl.map(rigaG).join(""):""):`<div class="aznulla">Nessun titolo trovato per &laquo;${esc(inp.value.trim())}&raquo;.</div>`;
   sg.hidden=false;inp.setAttribute("aria-expanded","true");};
  const scegli=i=>{if(i=="tutti"){chiudiSg();ST.cerca=inp.value;ST.pag=1;disegna();return;}
   if(typeof i=="string"&&i[0]=="g"){const g=gl[+i.slice(1)];if(!g)return;chiudiSg();inp.value="";inp.blur();if(ST.cerca){ST.cerca="";ST.pag=1;disegna();}ebLista.vai(g.tp,g.id);return;}
   const t=lis[i];if(!t)return;chiudiSg();inp.value="";inp.blur();if(ST.cerca){ST.cerca="";ST.pag=1;disegna();}apri(t.t);};
  inp.addEventListener("input",()=>{if(!inp.value&&ST.cerca){ST.cerca="";ST.pag=1;disegna();return;}mostra();});
  inp.addEventListener("focus",()=>{if(inp.value.trim())mostra();
   if(innerWidth<760)setTimeout(()=>{try{el.querySelector(".azcw").scrollIntoView({block:"start",behavior:"smooth"});}catch(e){}},300);});   // su telefono: il campo sale in alto, la tendina resta sopra la tastiera
  inp.addEventListener("keydown",e=>{const righe=[...sg.querySelectorAll(".azsr")],n=righe.length;
   if(e.key=="Escape"){chiudiSg();return;}
   if(sg.hidden||!n){if(e.key=="Enter"&&inp.value.trim()){ST.cerca=inp.value;ST.pag=1;disegna();}return;}
   if(e.key=="ArrowDown"){sel=(sel+1)%n;e.preventDefault();}else if(e.key=="ArrowUp"){sel=(sel-1+n)%n;e.preventDefault();}
   else if(e.key=="Enter"){const r=righe[sel<0?0:sel];scegli(r.dataset.g!=null?"g"+r.dataset.g:r.dataset.i=="tutti"?"tutti":+r.dataset.i);e.preventDefault();return;}else return;
   sg.querySelectorAll(".azsr").forEach((r,i)=>r.classList.toggle("on",i==sel));const o=sg.querySelector(".azsr.on");if(o)o.scrollIntoView({block:"nearest"});});
  sg.addEventListener("mousedown",e=>{const r=e.target.closest(".azsr");if(r){e.preventDefault();scegli(r.dataset.g!=null?"g"+r.dataset.g:r.dataset.i=="tutti"?"tutti":+r.dataset.i);}});   // mousedown: scatta prima che il campo perda il fuoco
  document.addEventListener("click",e=>{if(!e.target.closest(".azcw"))chiudiSg();});
  el.querySelectorAll(".azlist button,.azi").forEach(b=>{const f=()=>{ST.list=ST.list==b.dataset.l&&b.classList.contains("azi")?"tutti":b.dataset.l;ST.pag=1;salva();disegna();};b.onclick=f;b.onkeydown=e=>{if(e.key=="Enter")f();};});
  // v9.132 pannello Filtri: si apre/chiude dal pulsante, con un clic fuori o con Esc; resta aperto mentre si sceglie
  const fb=el.querySelector(".azfb"),fp=el.querySelector(".azfp");
  if(fb){fb.onclick=e=>{e.stopPropagation();ST.fOpen=!ST.fOpen;fp.hidden=!ST.fOpen;fb.setAttribute("aria-expanded",String(ST.fOpen));};
   fp.addEventListener("click",e=>{e.stopPropagation();const b=e.target.closest("[data-fk]");
    if(b){const k=b.dataset.fk;ST.f[k]=ST.f[k]==b.dataset.fv?"":b.dataset.fv;}else if(e.target.closest(".azfz0"))ST.f={};else return;
    ST.pag=1;salva();disegna();});
   if(!ST.fEv){ST.fEv=1;document.addEventListener("pointerdown",e=>{if(ST.fOpen&&!e.target.closest(".azfw")){ST.fOpen=false;const p=document.querySelector(".azfp"),b=document.querySelector(".azfb");if(p)p.hidden=true;if(b)b.setAttribute("aria-expanded","false");}},true);
    addEventListener("keydown",e=>{if(e.key=="Escape"&&ST.fOpen){ST.fOpen=false;const p=document.querySelector(".azfp"),b=document.querySelector(".azfb");if(p)p.hidden=true;if(b){b.setAttribute("aria-expanded","false");b.focus();}}});}}
  el.querySelectorAll(".azsc").forEach(b=>b.onclick=()=>{ST.set=b.dataset.s;ST.pag=1;disegna();el.querySelector(".azcl").scrollIntoView({behavior:"smooth",block:"start"});});
  el.querySelectorAll("th.azo").forEach(h=>h.onclick=()=>{const k=h.dataset.o;if(ST.ord==k)ST.dir=-ST.dir;else{ST.ord=k;ST.dir=(k=="n"||k=="rk"||k=="sdo")?1:-1;}ST.pag=1;salva();fermo(`th[data-o="${k}"]`,h,disegna);});
  // v9.217 riga unica degli indici (telefono): l'indice scelto resta in vista dopo ogni ridisegno
  {const rl=el.querySelector(".azlist"),on=rl&&rl.querySelector("button.on");if(on&&rl.scrollWidth>rl.clientWidth)rl.scrollLeft=Math.max(0,on.offsetLeft-rl.offsetLeft-(rl.clientWidth-on.offsetWidth)/2);}
  el.querySelectorAll(".aztab tr[data-t]").forEach(r=>{r.onclick=()=>apri(r.dataset.t);r.onkeydown=e=>{if(e.key=="Enter")apri(r.dataset.t);};});
  // v6.78 "Scarica PDF": tutti i titoli filtrati, stesso ordinamento della tabella (01b_pdf.js)
  const pb=el.querySelector(".azclt .pdfbtn");if(pb)pb.onclick=()=>ebPdf.avvia(pb,pdfAz);
  try{window.ebMag7&&ebMag7.monta(el.querySelector("[data-m7]"));}catch(e){console.warn("[EdgeValor] mag7",e);}
  try{window.ebGrandi&&ebGrandi.monta(el.querySelector("[data-gi]"));}catch(e){console.warn("[EdgeValor] grandi",e);}
  try{window.ebInsiderGruppo&&ebInsiderGruppo.monta(el.querySelector("[data-ig]"));}catch(e){console.warn("[EdgeValor] insider di gruppo",e);}   // v9.233   // v9.186 grandi investitori (22c_miliardari.js)
  el.querySelectorAll(".azpag button[data-pg]").forEach(b=>b.onclick=()=>{ST.pag=+b.dataset.pg;disegna();el.querySelector(".azcl").scrollIntoView({behavior:"smooth",block:"start"});});}

 // ingresso dalla vetrina della Dashboard: apre la scheda e il dettaglio del titolo
 window.ebHaTitolo=tk=>!!(ST.dati&&ST.dati.titoli.some(x=>x.t==tk));   // v9.186 il titolo e' nel terminale? (22c_miliardari.js)
 window.ebApriTitolo=tk=>{try{go("azioni");}catch(e){}const p=carica();(p&&p.then?p:Promise.resolve()).then(()=>{if(ST.dati)apri(tk);});};

 // --- DETTAGLIO di un titolo (v6.54c: PAGINA INTERA con barra "Indietro" in alto): grafico, bilancio, trimestrali,
 //     azienda, stagionalita'. Si chiude con il pulsante Indietro, il tasto Esc o il tasto indietro del telefono/browser
 //     (alla apertura si aggiunge una voce alla cronologia, cosi' "indietro" chiude la scheda invece di lasciare il sito).
 // ---------- v8.04 STATO DEL TITOLO (cot_radar/stato_titolo.py): v8.83 aperto a tutti dopo la prova del fondatore ----------
 //   eu = Euforia (spia di bolla: +100% oltre l'S&P 500 in 24 mesi, prezzo che accelera, volatilita' in salita)
 //   sc / ss = Sconto con / senza cassa (-60% dal massimo dei 24 mesi; flusso di cassa libero positivo o negativo)
 // I numeri storici vengono da studi/risultati_bolle_sconti.txt (azioni USA anche uscite dalla borsa, 1997-2024).
 // v9.350 (Ya, 11/12/2026: "Sconto senza cassa difficile da comprendere") nomi che dicono il fatto: forte calo dal massimo + segno della cassa libera
 const STT={eu:["Euforia","eu"],sc:["Forte calo · cassa positiva","sc"],ss:["Forte calo · cassa negativa","ss"]};
 const statoChip=t=>STT[t.stt]?` <em class="az-st ${STT[t.stt][1]}">${STT[t.stt][0]}</em>`:"";
 // v8.79 STATO DEL TITOLO SEMPLIFICATO (richiesta di Ya: "troppo rumore, un'alternativa parametrica"):
 //   una riga con il fatto che fa scattare l'etichetta + UNA barra di rischio storico (fascia dei casi, con il
 //   segno del confronto). Le condizioni, il titolo tipico dopo 2 anni e le fonti dei numeri vanno nella (i).
 //   Barra: 0-100% dei casi (senza etichette agli estremi: meno rumore); .fill = fascia osservata nei due periodi dello studio; .rif = il termine di confronto.
 const barra=(tit,lo,hi,val,rif,rifTxt,cl)=>`<div class="azrb"><div class="azrb-t"><span>${tit}</span><b class="${cl}">${val}</b></div>
   <div class="azrb-tr" role="img" aria-label="${tit}: ${val}; ${rifTxt}"><i class="fill ${cl}" style="left:${lo}%;width:${Math.max(2,hi-lo)}%"></i><i class="rif" style="left:${rif}%"></i></div>
   <div class="azrb-n"><span class="rift" style="left:${rif}%">${rifTxt}</span></div></div>`;
 // v9.356 QUADRO A 3 MESI (Ya, 11/12/2026, anteprima approvata). Dati dal server (cot_radar/quadro3m.py, campo "q3" del
 //   file del titolo): stato, due frequenze storiche e i dati che pesano. Se "q3" manca (azienda non USA, bilancio non
 //   recente, storia corta) non si mostra nulla di inventato: resta l'etichetta di prima, se c'e'.
 //   Regole e numeri: studi/studio_giudizio.py (verifica 2018-2026). Etichette: solo i dati a favore o contro.
 const Q3S={fav:[T("Favorevole"),"fav"],neu:[T("Neutro"),"neu"],sfa:[T("Sfavorevole"),"sfa"]};
 const Q3V={trend:[T("Trend in salita"),T("Trend in discesa")],forza:[T("Forza a 12 mesi alta"),T("Forza a 12 mesi bassa")],
  vol:[T("Volatilità bassa"),T("Volatilità alta")],stag:[T("Stagionalità favorevole"),T("Stagionalità sfavorevole")],
  utile:[T("Utile positivo"),T("Utile negativo")],az:[T("Riacquisto azioni"),T("Nuove azioni emesse")]};
 // v9.359 termine di confronto sotto i due numeri: TUTTE le azioni USA nello stesso periodo di verifica (2018-2026):
 //   55,1% positivi a 3 mesi (6 su 10) e 15,1% con perdita oltre il 15% (1 su 7). Fonte: studi/risultati_giudizio.txt,
 //   riga "TUTTI I TITOLI (base)" del periodo di verifica. Si aggiorna solo se si rifa' lo studio (come ESITI in quadro3m.py).
 const Q3BASE=["6 su 10","1 su 7"];
 function quadroBox(c,q){const S=Q3S[q.st];if(!S||!q.e||!q.v)return false;
  // v9.360 azioni non USA: il server manda il suo confronto (campo "b") e la (i) dice da quale studio vengono i numeri
  const mondo=Array.isArray(q.b)&&q.b.length==2,base=mondo?q.b:Q3BASE;
  const chip=Object.keys(Q3V).filter(k=>q.v[k]==1||q.v[k]==-1).sort((a,b)=>q.v[b]-q.v[a])
   .map(k=>`<span class="${q.v[k]>0?"su":"giu"}">${q.v[k]>0?"&#9650;":"&#9660;"} ${Q3V[k][q.v[k]>0?0:1]}</span>`).join("");
  console.log("[EdgeValor] quadro a 3 mesi:",q.st,"punti",q.pt,JSON.stringify(q.v));
  c.insertAdjacentHTML("afterbegin",`<div class="azq ${S[1]}"><div class="azq-a"><div class="azq-t"><small>${T("QUADRO A 3 MESI")}</small><b>${S[0]}</b>
    <details class="info"><summary title="${T("Come si legge")}" aria-label="${T("Come si legge")}">i</summary><div>${mondo?T("Come sono andate, nei 3 mesi successivi, le azioni fuori dagli USA che avevano gli stessi dati di questa (Europa, Giappone, Cina, India, Canada e Australia, 2023-2026, azioni oggi negli indici). «Positivi»: quante hanno chiuso i 3 mesi in rialzo. «Perdita oltre il 15%»: quante hanno perso più del 15%. Sotto, lo stesso dato per tutte le azioni. Tra i tre stati cambia soprattutto il rischio di perdita: il quadro misura il rischio storico, non prevede il prezzo. Forza e volatilità si confrontano con le azioni della stessa area. Utile e azioni in circolazione vengono dall'ultimo bilancio annuale della società. Si aggiorna ogni giorno."):T("Come sono andate, nei 3 mesi successivi, le azioni USA che avevano gli stessi dati di questa (2018-2026). «Positivi»: quante hanno chiuso i 3 mesi in rialzo. «Perdita oltre il 15%»: quante hanno perso più del 15%. Sotto, lo stesso dato per tutte le azioni. Tra i tre stati cambia soprattutto il rischio di perdita: il quadro misura il rischio storico, non prevede il prezzo. Dati usati: trend, forza a 12 mesi, volatilità, stagionalità, utile e azioni in circolazione. Si aggiorna ogni giorno.")}</div></details></div>
   <div class="azq-n"><div><small>${T("Positivi a 3 mesi")}</small><b>${esc(q.e[0])}</b><i>${T("tutte le azioni")}: <span>${esc(base[0])}</span></i></div>
    <div><small>${T("Perdita oltre il 15% in 3 mesi")}</small><b class="k">${esc(q.e[1])}</b><i>${T("tutte le azioni")}: <span>${esc(base[1])}</span></i></div></div></div>
   ${chip?`<div class="azq-c">${chip}</div>`:""}</div>`);return true;}
 function statoBox(ov,x){const c=ov.querySelector(".azcorpo");
  let q=false;try{q=!!(c&&x&&x.q3&&quadroBox(c,x.q3));}catch(e){console.warn("[EdgeValor] quadro a 3 mesi",e);}
  const s=x&&x.stato;if(!s||!STT[s.k]||!c)return;
  let fatto,rischio,info,breve;
  if(s.k=="eu"){
   fatto=`+${s.rel}% oltre l'S&amp;P 500 in 2 anni`;
   rischio=barra("Drawdown del 40% entro 2 anni",50,65,"5-6 su 10",25,"tutti i titoli: 2-3 su 10","down");
   breve=["Drawdown del 40% entro 2 anni","5-6 su 10","down"];
   info="Spia di bolla: si accende quando ci sono tutte e tre le condizioni. 1) Il titolo ha fatto almeno il 100% in pi&ugrave; dell'S&amp;P 500 in 24 mesi. 2) Il prezzo accelera: pi&ugrave; di met&agrave; del rialzo &egrave; arrivata negli ultimi 6 mesi. 3) La volatilit&agrave; dei rendimenti mensili &egrave; salita di oltre il 30%. Nella storia delle azioni USA (anche quelle uscite dalla borsa) dopo questi segnali il titolo ha avuto un drawdown del 40% entro 2 anni nel 50% dei casi nel 1997-2010 e nel 65% nel 2011-2024, contro il 20-30% della media di tutti i titoli. Il titolo mediano, dopo 2 anni, ha fatto dal 28% al 70% in meno del mercato. Non dice quando: il picco pu&ograve; arrivare dopo.";
  }else{const f=v=>(Math.abs(v)>=1e9?fx(v/1e9,1)+" mld":fx(v/1e6,0)+" mln")+" $",con=s.k=="sc";
   fatto=`&minus;${Math.abs(s.dd)}% dal massimo dei 2 anni &middot; cassa libera <b class="${s.fcf>0?"up":"down"}" style="white-space:nowrap">${s.fcf<0?"&minus;":"+"}${f(Math.abs(s.fcf))}</b>`;
   rischio=con?barra("Un altro &minus;50% entro 2 anni",29,33,"3 su 10",47,"con cassa negativa: 5 su 10","up")
              :barra("Un altro &minus;50% entro 2 anni",46,48,"5 su 10",31,"con cassa positiva: 3 su 10","down");
   breve=["Un altro &minus;50% entro 2 anni",con?"3 su 10":"5 su 10",con?"up":"down"];
   info=(con?"Il titolo ha perso almeno il 60% dal massimo dei 2 anni, ma l'ultimo bilancio mostra un flusso di cassa libero positivo (cassa operativa meno investimenti): l'azienda si finanzia da sola. Nella storia (2010-2024) questi casi hanno fatto come il mercato e solo 3 su 10 sono scesi di un altro 50%. &Egrave; il filtro che separa lo sconto dalla trappola."
              :"Il titolo ha perso almeno il 60% dal massimo dei 2 anni e l'ultimo bilancio mostra un flusso di cassa libero negativo: l'azienda brucia cassa. Nella storia (2010-2024) il titolo mediano ha fatto dal 20% al 24% in meno del mercato nell'anno dopo e 5 su 10 sono scesi di un altro 50% entro 2 anni.")
    +" Solo aziende USA con bilancio SEC recente; banche e assicurazioni escluse.";}
  // v9.359 con il Quadro a 3 mesi lo stato del titolo diventa una riga in fondo al Quadro (stessi dati e stessa (i)):
  //   etichetta, il fatto che la fa scattare e il rischio storico in una riga; la barra resta solo nel riquadro vecchio.
  const qb=q&&c.querySelector(".azq");
  if(qb){console.log("[EdgeValor] quadro a 3 mesi: stato del titolo",s.k);
   qb.insertAdjacentHTML("beforeend",`<div class="azq-s ${STT[s.k][1]}"><em class="az-st ${STT[s.k][1]}">${STT[s.k][0]}</em><span class="azq-sf">${fatto}</span>
    <span class="azq-sr">${breve[0]}: <b class="${breve[2]}">${breve[1]}</b></span>
    <details class="info"><summary title="Cosa significa" aria-label="Cosa significa">i</summary><div>${info}</div></details></div>`);return;}
  c.insertAdjacentHTML("afterbegin",`<div class="azstato"><div class="azsth"><em class="az-st ${STT[s.k][1]} big">${STT[s.k][0]}</em>
   <details class="info"><summary title="Cosa significa" aria-label="Cosa significa">i</summary><div>${info}</div></details></div><p class="azs-f">${fatto}</p>${rischio}</div>`);}
 window.ebStatoBox=statoBox;                          // DEBUG e anteprima: ebStatoBox(riquadro, {stato:{k:"eu",rel:140}})

 function apri(tk){const t=ST.dati.titoli.find(x=>x.t==tk);if(!t)return;
  let ov=document.querySelector(".azdett");if(!ov){ov=document.createElement("div");ov.className="azdett";document.body.appendChild(ov);
   ov.addEventListener("click",e=>{if(e.target.closest(".azx"))chiudi();});
   // v9.301 (Ya, 09/12/2026: "togliendo lo schermo intero del grafico torno all'Azionario") l'uscita dallo schermo intero
   //   del grafico fa history.back() e si torna alla voce della scheda (azTitolo): la scheda resta aperta
   window.addEventListener("popstate",()=>{if(ov.classList.contains("on")&&!(history.state&&history.state.azTitolo))chiudi(true);});}
  if(!ov.classList.contains("on")){try{history.pushState({azTitolo:tk},"");}catch(e){}}   // una sola voce anche se si passa da un titolo all'altro
  const chiudi=daCronologia=>{if(!ov.classList.contains("on"))return;
   if(!daCronologia){try{if(history.state&&history.state.azTitolo){history.back();return;}}catch(e){}}   // il popstate richiama chiudi(true)
   ov.classList.remove("on");document.documentElement.classList.remove("azaperto");document.removeEventListener("keydown",tasto);setTimeout(()=>{if(!ov.classList.contains("on"))ov.innerHTML="";},250);};
  const tasto=e=>{if(e.key=="Escape"&&!document.documentElement.classList.contains("vfcaperto"))chiudi();};   // v9.301 Esc a schermo intero chiude solo lo schermo intero
  // v9.555 a capo: queste istruzioni erano finite dentro il commento qui sopra e Esc non chiudeva la pagina
  document.removeEventListener("keydown",ov._tasto||(()=>{}));ov._tasto=tasto;document.addEventListener("keydown",tasto);
  document.documentElement.classList.add("azaperto");                                  // blocca lo scorrimento della pagina sotto
  try{dispatchEvent(new CustomEvent("eb-titolo",{detail:tk}));}catch(e){}   // v9.753 l'agente racconta la notizia recente che ha mosso il titolo (web/agente/5_volto.js)
  ov.dataset.tit=tk;                                    // v9.363 il selettore dei mercati (13e_selettore.js) sa quale azione e' aperta
  // v9.300 (Ya, 08/12/2026: "piu' spazio, piu' pulizia") testata Premium: nome, ticker e stellina; sotto i prossimi conti
  //   e il PDF sulla stessa riga. Prezzo e orario sono gia' sul grafico; la Forza scende sopra i rendimenti.
  const NUOVA=!!(EB_PREMIUM&&window.ebCandele);
  const dqBtn=t=>{const p=t.dq&&ST.dati.titoli.find(x=>x.t==t.dq);return p?`<button type="button" class="azdqv" data-t="${esc(p.t)}">Seconda quotazione: la principale &egrave; <b>${esc(p.n)} &middot; ${esc(p.t)}</b><span aria-hidden="true">&rarr;</span></button>`:"";};
  ov.innerHTML=`<div class="azpan" role="dialog" aria-modal="true" aria-label="${esc(t.n)}">
   <div class="azbarra"><button class="azx" aria-label="Torna all'elenco dei titoli"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>Indietro</button>
    <span class="azbt${EB_PREMIUM?" azbt-sel":""}"${EB_PREMIUM?` role="button" tabindex="0" title="${T("Cambia mercato")}"`:""}><b>${esc(t.n)}</b><small>${esc(t.t)}</small></span></div>
   <div class="azwrap">
   ${NUOVA?`<div class="aztesta azt2"><h3>${esc(t.n)} <small>${esc(t.t)}</small>${ebLista.stella("az",t.t)}</h3>${dqBtn(t)}${evAvviso(t)}
    <div class="azhr"><span class="azccs"></span><span class="azisin"></span>${EB_PREMIUM&&window.ebPdf?ebPdf.bottone("azpdf"):""}</div></div>`:`<div class="aztesta"><span class="small azsez">${esc(nomeSet(t.s))} &middot; ${t.l.map(nomeList).join(", ")} &middot; ${esc(borsa(t.t))}<span class="azisin"></span></span><h3>${esc(t.n)} <small>${esc(t.t)}</small>${ebLista.stella("az",t.t)}</h3><div class="azfzr">${EB_PREMIUM&&window.ebPdf?ebPdf.bottone("azpdf"):""}</div>${(()=>{const p=t.dq&&ST.dati.titoli.find(x=>x.t==t.dq);   // v7.24 seconda quotazione: rimando alla principale
     return p?`<button type="button" class="azdqv" data-t="${esc(p.t)}">Seconda quotazione: la principale &egrave; <b>${esc(p.n)} &middot; ${esc(p.t)}</b><span aria-hidden="true">&rarr;</span></button>`:"";})()}${evAvviso(t)}
    <div class="azprz" data-lv="${esc(t.t)}" data-k="h">${testaPrezzo(t)}</div></div>`}
   <div class="azcorpo">${sk("100%",230,"border-radius:14px")}<div class="azmini">${Array(6).fill(`<div>${sk("60%",11)}${sk("70%",18)}</div>`).join("")}</div>${sk("100%",150,"border-radius:14px;margin-top:18px")}</div></div></div>`;
  ST.tit=null;                                                                           // il PDF non deve mai usare i dati del titolo aperto prima
  ov.scrollTop=0;leggiLive();
  const dqv=ov.querySelector(".azdqv");if(dqv)dqv.onclick=()=>apri(dqv.dataset.t);
  // v9.429 PDF = fotografia della scheda (grafico compreso, fino alla stagionalita' mensile); se la cattura non riesce,
  //   il PDF disegnato di prima
  const pb=ov.querySelector(".azpdf");if(pb)pb.onclick=()=>ebPdf.avvia(pb,()=>ebPdf.foto(ov.querySelector(".azwrap"),{nome:t.t,titolo:(t.n||t.t)+" · "+t.t})
   .catch(e=>{console.warn("[EdgeValor] foto pdf non riuscita, PDF disegnato",e);return pdfTit(t);}));
  requestAnimationFrame(()=>ov.classList.add("on"));ov.querySelector(".azx").focus({preventScroll:true});
  try{window.ebStat&&ebStat.ev("azione",{ticker:tk});}catch(e){}
  // v7.93 Basic: testata della scheda (nome, settore, prezzo) e lucchetto al posto di grafico, forza, bilanci e notizie
  if(!EB_PREMIUM){const c=ov.querySelector(".azcorpo");if(c)c.innerHTML=ebBlocco("Scheda completa dell'azienda","Grafico, forza, stagionalità, bilanci, dividendi e notizie.",{velo:true,righe:7});return;}
  fetch(BASE+"titoli/"+encodeURIComponent(tk.replace("^","_"))+".json",{cache:"no-cache"}).then(r=>{if(!r.ok)throw new Error("HTTP "+r.status);return r.json();}).then(premJ)
   .then(x=>{if(!ov.querySelector(".azcorpo"))return;ST.tit=x;corpo(ov,t,x);statoBox(ov,x);})
   .catch(e=>{console.error("[EdgeValor] scheda titolo:",e);const c=ov.querySelector(".azcorpo");if(c)c.innerHTML=`<div class="card azvuoto"><h3>Dettaglio non disponibile</h3><p class="small">Riprova tra qualche minuto.</p></div>`;});}

 // ---------- v9.300 (Ya, 08/12/2026) PAGINA AZIENDA RINNOVATA ----------
 //   Grafico = lo stesso dei Mercati (13c_candele.js): assi trascinabili, schermo intero, giornaliero / settimanale /
 //   mensile, strumenti di disegno e profilo salvato. Le E dei conti sono linee con la sigla in cima (passate e la
 //   prossima con la data); al tocco: stima, effettivo, scarto e reazione del prezzo. Sotto il grafico la card "Conti":
 //   prossima uscita, mossa tipica del titolo ai conti e quante volte e' salito, misurate sulle uscite del file utili.
 // candele [data, o, h, l, c] da x.d (chiusure rettificate) e x.cd (rapporti di apertura, massimo e minimo)
 // v9.388 sesto valore = volume del giorno (x.vo, dal ramo azioni); null se manca: il grafico accende Volume, OBV, MFI e VWAP
 function d1Di(x){const V=new Map((x.vo||[]).map(r=>[r[0],r[1]])),v=g=>V.has(g)?V.get(g):null;
  const c=candele(x.d,x.cd,false);if(c)return c.map(r=>[r[0],r[2],r[3],r[4],r[1],v(r[0])]);return x.d.map(p=>[p[0],p[1],p[1],p[1],p[1],v(p[0])]);}
 // v9.481 STORIA LUNGA DEL TITOLO (Ya, 19/12/2026: "allunga lo storico anche sull'azionario"): al grafico dei 2 anni si
 //   mettono davanti le candele piu' vecchie del file lunghi/<TICKER>.json (ramo "azioni", cot_radar/azioni.py), riportate
 //   sulla scala dei 2 anni nel primo giorno in comune (un dividendo o un frazionamento recente non crea scalini).
 //   Senza file, o se la scala non si aggancia, il grafico resta di 2 anni. Le candele vecchie non hanno il volume.
 function unisciLunga(d1,L,tk){try{if(!d1||!d1.length||!L||!L.d||!L.d.length)return d1;const g0=d1[0][0],M=new Map(L.d.map(r=>[r[0],r]));let k=null;
   for(const r of d1.slice(0,60)){const v=M.get(r[0]);if(v&&v[4]>0&&r[4]>0){k=r[4]/v[4];break;}}
   if(k==null||!(k>.02&&k<50)){console.warn("[EdgeValor] azioni: storia lunga di",tk,"non agganciata (nessun giorno in comune)");return d1;}
   const V=L.d.filter(r=>r[0]<g0&&r[1]>0&&r[4]>0).map(r=>[r[0],r[1]*k,r[2]*k,r[3]*k,r[4]*k,null]);
   console.log("[EdgeValor] azioni: storia lunga di",tk,"+"+V.length,"candele dal",V.length?V[0][0]:"-","· scala",k.toFixed(4));return V.concat(d1);}catch(e){console.warn("[EdgeValor] azioni: storia lunga",e);return d1;}}
 // reazione del prezzo a un'uscita: dopo la chiusura = giorno dopo sulla chiusura del giorno; prima dell'apertura =
 //   giorno stesso sulla chiusura del giorno prima; orario ignoto = dal giorno prima al giorno dopo
 function reazione(d1,o){const i=d1.findIndex(r=>r[0]>=o.d);if(i<1)return null;const c=k=>d1[k]&&d1[k][4];
  const [a,b]=o.quando=="dopo"?[i,i+1]:o.quando=="prima"?[i-1,i]:[i-1,i+1];if(!c(a)||!c(b))return null;return (c(b)/c(a)-1)*100;}
 // mossa normale del titolo nello stesso intervallo (mediana dei giorni, o dei 2 giorni se l'orario non c'e')
 function normale(d1,due){const v=[];for(let i=due?2:1;i<d1.length;i++)v.push(Math.abs(d1[i][4]/d1[i-(due?2:1)][4]-1)*100);v.sort((p,q)=>p-q);return v.length?v[Math.floor(v.length/2)]:null;}
 // ora dei conti in UTC: prima dell'apertura ~ 8:00 di New York, dopo la chiusura ~ 16:05 (ora legale USA dal calendario)
 function oraConti(P){const [y,m,d]=P.d.split("-").map(Number),hh=P.quando=="prima"?8:P.quando=="dopo"?16:12,mm=P.quando=="dopo"?5:0;
  const prova=Date.UTC(y,m-1,d,hh+5,mm),ny=new Date(prova).toLocaleString("en-US",{timeZone:"America/New_York",hour:"numeric",hour12:false});
  return prova-((+ny%24)-hh)*36e5;}
 function traQuanto(t){const ms=t-Date.now();if(ms<=0)return T("in uscita");const h=Math.floor(ms/36e5),g=Math.floor(h/24);
  return g>=2?T("tra # giorni").replace("#",g):g==1?(h-24?T("tra 1 giorno e # h").replace("#",h-24):T("tra 1 giorno")):h>=1?T("tra # h").replace("#",h):T("tra # min").replace("#",Math.max(1,Math.round(ms/6e4)));}
 // chip piccolo in testata: prossimi conti entro 30 giorni (campanella se il titolo e' nella lista: avviso attivo)
 function chipConti(ov,t,u){const P=u&&u.p;if(!P||!P.d)return;const tt=oraConti(P);if(tt-Date.now()>30*864e5||tt-Date.now()<-12*36e5)return;
  const b=ov.querySelector(".azccs")||ov.querySelector(".azprz");if(!b||ov.querySelector(".azcc"))return;const mia=window.ebLista&&(ebLista.conAlert?ebLista.conAlert("az",t.t):ebLista.ha&&ebLista.ha("az",t.t));   // v9.305 Basic: solo le prime 2
  b.insertAdjacentHTML(b.classList.contains("azccs")?"afterbegin":"afterend",`<div class="azcc" title="${T("Prossimi conti")}"><i class="azcc-e">E</i><b>${T("Conti")} ${traQuanto(tt)}</b><span>${gg(P.d).slice(0,5)}${QUANDO[P.quando]?" · "+T(QUANDO[P.quando]):""}${P.st!=null?" · "+T("stima")+" "+fx(P.st,2):""}</span>${mia?`<em class="azcc-n" title="${T("Avviso attivo: il titolo è nella tua lista")}">${BELLA}</em>`:""}</div>`);}
 const BELLA='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>';
 // card "Conti" sotto il grafico: prossimi conti, mossa tipica, quante volte al rialzo, sopra le attese -> al rialzo
 function cardConti(box,t,u,d1){const U=(u.u||[]).filter(o=>o.d&&o.d>=d1[0][0]),P=u.p;
  const R=U.map(o=>({o,r:reazione(d1,o)})).filter(z=>z.r!=null);
  if(!R.length&&!P){box.hidden=true;return;}
  const med=a=>{const v=[...a].sort((p,q)=>p-q);return v.length?v[Math.floor(v.length/2)]:null;};
  const mt=med(R.map(z=>Math.abs(z.r))),nd=normale(d1,R.some(z=>!z.o.quando)),su=R.filter(z=>z.r>0).length;
  const bt=R.filter(z=>z.o.sorp>0),bts=bt.filter(z=>z.r>0).length,ms=R.filter(z=>z.o.sorp<0),mss=ms.filter(z=>z.r<0).length;
  const tt=P&&P.d?oraConti(P):null;
  const info=`<details class="info"><summary title="${T("Come si legge")}" aria-label="${T("Informazioni")}">i</summary><div>${T("<b>Reazione</b>: variazione del prezzo dalla chiusura prima dei conti alla chiusura dopo (dopo la chiusura: il giorno dopo; prima dell'apertura: il giorno stesso). <b>Mossa tipica</b>: reazione mediana in valore assoluto e quante volte un giorno normale del titolo. <b>Sopra le attese</b>: utile per azione sopra la stima degli analisti. Sono frequenze delle uscite passate, non probabilità future. Le E sul grafico mostrano ogni uscita: toccale per stima, effettivo e reazione.")}</div></details>`;
  const tile=(et,v,n)=>`<div><span>${et}</span><b>${v}</b><small>${n||"&nbsp;"}</small></div>`;
  box.innerHTML=`<h4 class="aztit">${T("Conti")} ${info}</h4><div class="azmini azcnt">
   ${tile(T("Prossimi conti"),tt?traQuanto(tt):"&ndash;",P&&P.d?`${gg(P.d).slice(0,5)}${QUANDO[P.quando]?" · "+T(QUANDO[P.quando]):""}${P.st!=null?" · "+T("stima")+" "+fx(P.st,2):""}`:T("data non ancora annunciata"))}
   ${tile(T("Mossa tipica ai conti"),mt!=null?"±"+fx(mt,1)+"%":"&ndash;",mt!=null&&nd?`${fx(mt/nd,1)}× ${T("un giorno normale")}`:"")}
   ${tile(T("In rialzo dopo i conti"),R.length?`<span class="${su>=R.length/2?"up":"down"}">${T("# su #").replace("#",su).replace("#",R.length)}</span>`:"&ndash;",R.length?T("uscite degli ultimi 2 anni"):"")}
   ${tile(T("Sopra le attese"),bt.length?`<span class="${bts>=bt.length/2?"up":"down"}">${T("# su #").replace("#",bts).replace("#",bt.length)}</span>`:"&ndash;",bt.length?T("in rialzo con utile sopra la stima"):"")}</div>
   ${R.length?`<p class="azrzt">${T("Reazione del prezzo a ogni uscita dei conti")}</p><div class="azrz" role="img" aria-label="${T("Reazione del prezzo alle ultime uscite")}">${R.slice().reverse().map(z=>`<div title="${gg(z.o.d)}"><b class="${z.r>=0?"up":"down"}">${z.r>0?"+":"&minus;"}${fx(Math.abs(z.r),1)}%</b><span class="azub"><i class="${z.r>=0?"su":"giu"}" style="height:${Math.max(4,Math.min(100,Math.abs(z.r)/Math.max(...R.map(q=>Math.abs(q.r)))*100))}%"></i></span><em>${esc(trim(z.o.per))||gg(z.o.d).slice(3)}</em></div>`).join("")}</div>`:""}`;
  box.hidden=false;}
 // eventi E per il grafico (calendario dei conti di 13c_candele.js)
 // v9.427 (Ya, 16/12/2026: "JBL e' uscita alle 13 e non vedo l'esito") conti usciti oggi: l'esito arriva dal server ogni
 //   10 minuti (window.ebEsitiConti, 04e_settimana.js) prima del giro notturno; la E del giorno diventa "uscita" con i numeri.
 function conEsito(u){const E=window.ebEsitiConti&&ebEsitiConti.di(u.t);if(!E||E.a==null||!u.p||u.p.d!=E.d||(u.u||[]).some(o=>o.d==E.d))return u;
  console.info("[EdgeValor] conti: esito di oggi sul grafico",u.t,E);
  return Object.assign({},u,{u:[{d:E.d,per:u.p.per,st:E.e,ef:E.a,sorp:E.p,quando:u.p.quando}].concat(u.u||[]),p:null});}
 function calConti(u,d1){u=conEsito(u);const L=(u.u||[]).filter(o=>o.d).map(o=>({t:Date.parse(o.d+"T12:00Z"),f:"conti",s:"E",p:"",per:trim(o.per),a:o.ef,e:o.st,sp:o.sorp,q:QUANDO[o.quando]?T(QUANDO[o.quando]):"",rz:reazione(d1,o)}));
  if(u.p&&u.p.d)L.push({t:Date.parse(u.p.d+"T12:00Z"),f:"conti",s:"E",p:"",per:trim(u.p.per),a:null,e:u.p.st,q:QUANDO[u.p.quando]?T(QUANDO[u.p.quando]):""});
  return L.filter(e=>!isNaN(e.t));}
 function corpo(ov,t,x){const c=ov.querySelector(".azcorpo");
  // v9.300 grafico dei Mercati (giornaliero, settimanale, mensile) al posto dei periodi Oggi / 5 giorni / 1 anno / 2 anni / Storico
  const NUOVO=!!(window.ebCandele&&x.d&&x.d.length>=60);let d1=NUOVO?d1Di(x):null;
  const PER=(haIntra(t)?[["oggi","Oggi"],["5g","5 giorni"]]:[]).concat([["1a","1 anno"],["2a","2 anni"],["max","Storico"]]);
  if(!PER.some(p=>p[0]==ST.per))ST.per="1a";
  const intra=ST.per=="oggi"||ST.per=="5g";
  const serie=()=>{if(ST.per=="max")return x.m.map(p=>[p[0]+"-01",p[1]]);const lim=new Date(x.d[x.d.length-1][0]);lim.setFullYear(lim.getFullYear()-(ST.per=="1a"?1:2));
   const l=lim.toISOString().slice(0,10);return x.d.filter(p=>p[0]>=l);};
  const MESI=["Gen","Feb","Mar","Apr","Mag","Giu","Lug","Ago","Set","Ott","Nov","Dic"],mc=oggiRoma().m;
  const stag=x.stag?(()=>{const v=x.stag.mesi,mx=Math.max(1,...v.filter(Boolean).map(m=>Math.abs(m.media)));
   return `<h4 class="aztit">Stagionalit&agrave; mensile <details class="info"><summary title="Come leggere la stagionalit&agrave;" aria-label="Informazioni">i</summary><div>Dal ${x.stag.dal}. <b>Numero in alto</b>: rendimento medio del mese. <b>Sotto</b>: quota di anni in cui il mese &egrave; stato positivo. In evidenza il mese in corso.</div></details></h4>
    <div class="azstag">${v.map((m,i)=>`<div class="${i==mc?"cur":""}" title="${m?`${MESI[i]}: media ${m.media>0?"+":""}${fx(m.media,2)}% · mediana ${m.mediana>0?"+":""}${fx(m.mediana,2)}% · positivo ${m.pos}% (${m.n} anni)`:"n/d"}">
     <span class="azsb"><i class="${m&&m.media>=0?"su":"giu"}" style="height:${m?Math.max(2,Math.abs(m.media)/mx*50):0}%;${m&&m.media<0?"top:50%":"bottom:50%"}"></i></span>
     <b class="${m&&m.media>=0?"up":"down"}">${m?(m.media>0?"+":"")+fx(m.media,1):"–"}</b><small>${m?m.pos+"%":""}</small><em>${MESI[i]}</em></div>`).join("")}</div>`;})():"";
  // v9.270 (Ya, 06/12/2026) CANDELE: 1 anno = candele giornaliere, 2 anni = settimanali (dai rapporti x.cd sulla chiusura
  //   rettificata). Senza abbastanza candele (titolo nuovo, dati in arrivo) resta la linea. Storico: linea mensile.
  // v9.272 senza candele (dati in arrivo) 1 e 2 anni restano a linea ma con le E dei conti: serie a "candele piatte"
  const cand=()=>{if(ST.per!="1a"&&ST.per!="2a")return null;const c=candele(serie(),x.cd,ST.per=="2a");if(c)return c;
   const s=serie();if(s.length<20)return null;const l=s.map(p=>[p[0],p[1],p[1],p[1],p[1]]);l.linea=true;return l;};
  c.innerHTML=`<div class="azgrid"><div class="azsx">${NUOVO?`<div class="azgc"></div><div class="azcnt-b" hidden></div>`:`<div class="vfswitch azper">${PER.map(p=>`<button data-p="${p[0]}" class="${ST.per==p[0]?"on":""}">${p[1]}</button>`).join("")}</div>
   <div class="azgraf">${intra?`<div class="azgsk">${sk("100%",230,"border-radius:14px")}</div>`:cand()?graficoC(cand(),t.val,null,ST.per=="2a"&&!cand().linea):grafico(serie(),ST.per=="max",t.val)}</div>`}
   ${""/* v9.510 (Ya, 20/12/2026: "dammi un motivo per non cancellare FORTE") tolta la riga "FORTE 91/100" sotto il grafico: ripeteva "Forza a 12 mesi alta" del Quadro a 3 mesi; la forza resta nella tabella dei titoli, dove serve per ordinare */}<div class="azmini azrend"><div><span>1 mese</span>${pc(t.v1m)}</div><div><span>3 mesi</span>${pc(t.v3m)}</div><div><span>Da inizio anno</span>${pc(t.vytd)}</div>
    <div><span>1 anno</span>${pc(t.v1a)}</div><div title="Distanza dal prezzo pi&ugrave; alto dell'ultimo anno (chiusure giornaliere)"><span>Dal massimo</span>${pc(t.dmax)}</div><div title="Distanza dalla media dei prezzi degli ultimi 200 giorni: sopra = trend al rialzo"><span>Su media 200g</span>${pc(t.t200)}</div></div>
   ${tecBlocco(x,t)}
   <div class="azbil">${sk("40%",16)}${sk("100%",140,"border-radius:14px;margin-top:10px")}</div>
   <div class="aznews" hidden></div></div>
   <div class="azdx">
   <div class="azdiv" hidden></div>
   <div class="azdiv azins" hidden></div>
   <div class="azdiv azutl" hidden></div>
   <div class="azdiv azsen" hidden></div>
   <div class="azprof">${sk("30%",16)}${sk("100%",14,"margin-top:12px")}${sk("90%",14,"margin-top:8px")}<div class="azmini">${Array(4).fill(`<div>${sk("60%",11)}${sk("70%",16)}</div>`).join("")}</div></div></div></div>
   ${stag}<p class="small azfonte">${esc(x.borsa||"")}${x.val?" &middot; prezzi in "+esc(x.val):""}</p>`;
  c.querySelectorAll(".azper button").forEach(b=>b.onclick=()=>{ST.per=b.dataset.p;corpo(ov,t,x);});
  bilancio(c.querySelector(".azbil"),t);profilo(c.querySelector(".azprof"),t);notizie(c.querySelector(".aznews"),t);dividendi(c.querySelector(".azdiv:not(.azins)"),t);insider(c.querySelector(".azins"),t);utili(NUOVO?null:c.querySelector(".azutl"),c.querySelector(".azsen"),t);
  if(NUOVO){const g=c.querySelector(".azgc"),parti=u=>{if(!g.isConnected||g.dataset.ok)return;g.dataset.ok=1;
    ebCandele(g,{id:"az",strumento:"AZ:"+t.t,generato:new Date().toISOString(),opz:{scheda:true,pop:"az:"+t.t,sym:t.t,nota:"",nome:t.n+" · "+t.t,valute:["USD"],val:x.val||"",d1,cal:u?calConti(u,d1):[],
     aperto:()=>{const st=window.ebMercati?ebMercati.stato(gruppoMkt(t.t)):null;return st?st.aperto:false;},
     prezzo:()=>{const v=LV.p[t.t];return v&&v[0]&&v[2]?{p:v[0],t:v[2],prev:v[1]>0?v[1]:0}:null;}}});
    if(u){cardConti(c.querySelector(".azcnt-b"),t,u,d1);chipConti(ov,t,u);}};
   // il grafico aspetta il file dei conti al massimo 1,5 secondi (le E arrivano insieme alle candele, un solo disegno)
   // v9.481 prima arriva (al massimo 1,2 secondi) la storia lunga, poi i conti nel tempo che resta degli 1,5 secondi
   const t0=Date.now(),uP=utiliJ(t),lunga=typeof EB_RAW=="undefined"?Promise.resolve(null):fetch(EB_RAW+"azioni/lunghi/"+encodeURIComponent(t.t.replace(/[\^\/]/g,"_"))+".json").then(r=>r.ok?r.json():null).catch(()=>null);
   Promise.race([lunga,new Promise(r=>setTimeout(()=>r(null),1200))]).then(L=>{d1=unisciLunga(d1,L,t.t);
    const tm=setTimeout(()=>parti(null),Math.max(100,1500-(Date.now()-t0)));uP.then(u=>{clearTimeout(tm);if(!g.dataset.ok)parti(u);else if(u){cardConti(c.querySelector(".azcnt-b"),t,u,d1);chipConti(ov,t,u);}});});
   return;}
  if(intra)disegnaIntra(c.querySelector(".azgraf"),t,ST.per);
  else if(cand()){const g=c.querySelector(".azgraf"),cs=cand(),sett=ST.per=="2a"&&!cs.linea;tooltipC(g,cs,t.val,null,sett);
   // segni E dei conti (EODHD, file utili): il grafico si ridisegna quando arriva il file, con la prossima uscita a destra
   utiliJ(t).then(u=>{if(!u||!g.isConnected||!c.contains(g))return;const ev=eventiE(cs,u,sett);if(!ev.l.length)return;
    g.innerHTML=graficoC(cs,t.val,ev,sett);tooltipC(g,cs,t.val,ev,sett);});}
  else tooltip(c.querySelector(".azgraf"),serie(),t.val,ST.per=="max");}

 // --- v7.74 PDF DELLA SCHEDA DI UN TITOLO (generatore in 01b_pdf.js, come il PDF dei Portafogli).
 //     Una pagina A4 verticale (due se servono) con gli STESSI numeri della pagina: prezzo e Forza, grafico dell'ultimo
 //     anno, rendimenti, analisi tecnica, sconto dal massimo, bilancio (solo USA), dividendi, azienda, stagionalita' mensile.
 //     Bilancio, dividendi e profilo si rileggono dai loro file (il browser li ha gia' in memoria: e' immediato).
 //     DEBUG: se una sezione manca nel PDF, manca anche il suo file (es. bilanci/<T>.json solo per le aziende USA).
 function pdfTit(t){const E=window.ebPdf,x=ST.tit;if(!E||!x||!x.d)return Promise.resolve();
  const nf=encodeURIComponent(t.t.replace("^","_"))+".json",js=u=>fetch(u).then(r=>r.ok?r.json():null).then(premJ).catch(()=>null);
  return Promise.all([js(BASE+"bilanci/"+nf),js(BASE+"dividendi/"+nf),js(BASE+"profili/"+nf)]).then(([bil,dv,pr])=>{window.ebBilOk&&ebBilOk(bil);
   const C=E.C,d=E.Doc();d.pagina();const {M,PW}=d,LW=PW-2*M,T=`${t.n} (${t.t})`;
   const SP={USD:"$",EUR:"€",GBP:"£",JPY:"¥",CHF:"CHF ",HKD:"HK$",CNY:"CNY ",INR:"INR ",CAD:"C$",AUD:"A$"};   // simboli che il PDF sa scrivere
   const prz=v=>v==null?"n/d":(SP[t.val]||"")+Number(v).toLocaleString(EB_LOC,{minimumFractionDigits:2,maximumFractionDigits:2,useGrouping:"always"});
   const pct=(v,n)=>{v=ebZ(v,n==null?1:n);return v==null?"n/d":(v>0?"+":"")+fx(v,n==null?1:n)+"%";},colV=v=>v==null?C.mute:v>0?C.up:v<0?C.down:C.mute;
   const dl=v=>{if(v==null)return "n/d";const a=Math.abs(v),g=v<0?"-":"";return a>=1e9?g+fx(a/1e9,a>=1e11?0:1)+" mld $":a>=1e6?g+fx(a/1e6,0)+" mln $":g+fx(a,0)+" $";};
   // riquadro "etichetta sopra, valore sotto" (come le caselle della pagina)
   const casella=(x0,y0,w,h,et,val,col,sotto)=>{d.rett(x0,y0,w,h,{f:C.soft,r:6});d.testo(x0+8,y0+12,d.taglia(et.toUpperCase(),w-16,6.6,true),{s:6.6,b:true,c:C.mute});
    d.testo(x0+8,y0+27,d.taglia(val,w-16,11.5,true),{s:11.5,b:true,c:col||C.ink});if(sotto)d.testo(x0+8,y0+38,d.taglia(sotto,w-16,7),{s:7,c:C.mute});};
   let y=E.testata(d,t.n,`${t.t} · ${nomeSet(t.s)} · ${t.l.map(nomeList).join(", ")} · ${x.borsa||borsa(t.t)}${t.val?" · prezzi in "+t.val:""} · dati al ${gg(t.data)}`);
   // --- prezzo e Forza
   const l=lv(t),px=l?l.p:t.p,g1=l?l.g:t.v1g;
   const wp=d.testo(M,y+14,prz(px),{s:22,b:true});d.testo(M+wp+10,y+14,pct(g1,2),{s:12,b:true,c:colV(g1)});
   d.testo(M,y+28,l?"prezzo in ritardo di circa 15 minuti":"chiusura del "+gg(t.data),{s:8,c:C.mute});
   const fl=forzaLiv(t.pt);
   if(fl){const fc={f:C.up,n:C.acc,d:C.down}[fl[0]],bw=178,bx=PW-M-bw;d.rett(bx,y-4,bw,36,{s:fc,r:8,lw:1});
    const we=d.larghezza(fl[1].toUpperCase(),8,true)+14;d.rett(bx+8,y+5,we,18,{f:fc,r:9});d.testo(bx+8+we/2,y+17.5,fl[1].toUpperCase(),{s:8,b:true,c:C.bianco,a:"c"});
    d.testo(bx+we+16,y+13,`Forza ${t.pt}/100`,{s:10.5,b:true});
    if(t.rk)d.testo(bx+we+16,y+25,`${t.rk.toLocaleString(EB_LOC)}º di ${ST.dati.titoli.length.toLocaleString(EB_LOC)} titoli`,{s:7.6,c:C.mute});}
   y+=46;
   // --- grafico dell'ultimo anno (chiusure giornaliere)
   const lim=new Date(x.d[x.d.length-1][0]);lim.setFullYear(lim.getFullYear()-1);const S=x.d.filter(p=>p[0]>=lim.toISOString().slice(0,10));
   if(S.length>2){y=E.sezione(d,y+8,"Ultimo anno",`dal ${gg(S[0][0])} al ${gg(S[S.length-1][0])}`);
    const gh=140,gx=M,gw=LW-46,vs=S.map(p=>p[1]),lo0=Math.min(...vs),hi0=Math.max(...vs),pad=(hi0-lo0||hi0*.01)*.08,lo=lo0-pad,hi=hi0+pad;
    const X=i=>gx+i/(S.length-1)*gw,Y=v=>y+6+(hi-v)/(hi-lo)*(gh-22),su=S[S.length-1][1]>=S[0][1],col=su?C.up:C.down;
    [0,.25,.5,.75,1].forEach(k=>{const v=lo+(hi-lo)*k;d.linea(gx,Y(v),gx+gw,Y(v),{c:C.line,lw:.4});
     d.testo(gx+gw+6,Y(v)+2.5,Number(v).toLocaleString(EB_LOC,{maximumFractionDigits:v<10?2:v<1000?1:0}),{s:7,c:C.mute});});
    const pts=S.map((p,i)=>[X(i),Y(p[1])]);
    d.poli(pts.concat([[X(S.length-1),Y(lo)],[gx,Y(lo)]]),{f:E.chiaro(col,.10)});d.poli(pts,{s:col,lw:1.3});
    const MB=["gen","feb","mar","apr","mag","giu","lug","ago","set","ott","nov","dic"];let pm="";
    S.forEach((p,i)=>{const m=p[0].slice(0,7);if(m!=pm){pm=m;if(+p[0].slice(5,7)%3==1&&i>8&&i<S.length-8)d.testo(X(i),y+gh-4,MB[+p[0].slice(5,7)-1]+" "+p[0].slice(2,4),{s:7,c:C.mute,a:"c"});}});
    y+=gh+4;}
   // --- rendimenti
   {const R=[["1 mese",t.v1m],["3 mesi",t.v3m],["Da inizio anno",t.vytd],["1 anno",t.v1a],["Dal massimo",t.dmax],["Su media 200g",t.t200]],cw=(LW-5*6)/6;
    R.forEach((r,i)=>casella(M+i*(cw+6),y,cw,34,r[0],pct(r[1]),colV(r[1])));y+=34;}
   // --- analisi tecnica (4 caselle)
   const k=x.tec;
   if(k){y=E.sezione(d,y+24,"Analisi tecnica","trend, RSI, ATR e range a 52 settimane");const cw=(LW-3*6)/4,TR={"1":["Rialzista",C.up],"0":["Laterale",C.mute],"-1":["Ribassista",C.down]}[k.tr]||["n/d",C.mute];
    casella(M,y,cw,44,"Trend · SMA 50/200",TR[0],TR[1],`SMA 50 ${prz(k.sma50)} · SMA 200 ${prz(k.sma200)}`);
    casella(M+cw+6,y,cw,44,"RSI 14",k.rsi==null?"n/d":fx(k.rsi,0),null,k.rsi==null?"":k.rsi>=70?"Ipercomprato (sopra 70)":k.rsi<=30?"Ipervenduto (sotto 30)":"Neutro (tra 30 e 70)");
    casella(M+2*(cw+6),y,cw,44,"ATR 14",k.atr==null?"n/d":fx(k.atr,1)+"% al giorno",null,k.atr!=null&&t.p?`circa ${prz(t.p*k.atr/100)} per azione`:"");
    casella(M+3*(cw+6),y,cw,44,"Range 52 settimane",k.pos52==null?"n/d":k.pos52+"%",null,`min ${prz(k.min52)} · max ${prz(k.max52)}`);y+=44;}
   // v9.300 (Ya, 08/12/2026) tolto "Sconto dal massimo" (rarita' e 12 mesi dopo senza vantaggio nello studio; la distanza dal massimo e' gia' nei rendimenti)
   // --- bilancio (aziende USA, fonte SEC)
   if(bil&&bil.anni&&bil.anni.length){const A=bil.anni.slice(-5),u=A[A.length-1],GC={"SOLIDA":C.up,"NELLA MEDIA":C.warn,"INDEBITATA":C.down}[bil.giudizio]||C.mute;
    y=d.serve(y,60+24+A.length*15+50,T);y=E.sezione(d,y+24,"Bilancio",`${bil.anni.length} anni`);
    const wg=d.larghezza(String(bil.giudizio||""),8,true)+14;d.rett(M,y,wg,17,{f:GC,r:8.5});d.testo(M+wg/2,y+11.8,String(bil.giudizio||""),{s:8,b:true,c:C.bianco,a:"c"});
    d.testo(M+wg+8,y+11.8,d.taglia((bil.motivo||"")+(bil.lynch?` · ${bil.lynch.tipo}: ${bil.lynch.motivo||""}`:""),LW-wg-8,8.5),{s:8.5,c:C.mute});y+=25;
    const cw=(LW-3*6)/4;
    casella(M,y,cw,44,u.ricavi>0?"Ricavi "+u.a:"Patrimonio netto "+u.a,u.ricavi>0?dl(u.ricavi):u.pn!=null?dl(u.pn):"–",null,bil.crescita!=null?`${pct(bil.crescita)} l'anno`:"");
    casella(M+cw+6,y,cw,44,"Utile netto "+u.a,dl(u.utile),colV(u.utile),u.ricavi?`margine ${fx(u.utile/u.ricavi*100,1)}%`:"");
    casella(M+2*(cw+6),y,cw,44,"Anni in perdita",`${bil.perdite} su ${bil.anni.length}`,bil.perdite?C.down:C.up);
    casella(M+3*(cw+6),y,cw,44,u.dn!=null&&u.dn<0?"Liquidità netta":"Debito netto",u.dn==null?"n/d":dl(Math.abs(u.dn)),null,"");y+=52;
    d.rett(M,y,LW,16,{f:C.navy,r:4});[["Anno",M+8,"l"],["Ricavi",M+LW*.4,"r"],["Utile netto",M+LW*.7,"r"],["Margine",M+LW-8,"r"]].forEach(h=>d.testo(h[1],y+11,h[0],{s:7.4,b:true,c:C.bianco,a:h[2]}));y+=16;
    A.forEach((a,j)=>{if(j%2)d.rett(M,y,LW,15,{f:C.soft});d.testo(M+8,y+10.5,String(a.a),{s:8.2});d.testo(M+LW*.4,y+10.5,a.ricavi>0?dl(a.ricavi):"–",{s:8.2,a:"r"});
     d.testo(M+LW*.7,y+10.5,dl(a.utile),{s:8.2,b:true,c:colV(a.utile),a:"r"});d.testo(M+LW-8,y+10.5,a.ricavi>0?fx(a.utile/a.ricavi*100,1)+"%":"–",{s:8.2,a:"r"});y+=15;});}
   // --- dividendi
   if(dv&&(dv.u12||dv.anni)){y=d.serve(y,80,T);y=E.sezione(d,y+24,"Dividendi","importi rettificati per i frazionamenti");const cw=(LW-3*6)/4,u0=(dv.ultimi||[])[0];
    const FQ={1:"Annuale",2:"Semestrale",4:"Trimestrale",12:"Mensile"};
    casella(M,y,cw,44,"Rendimento 12 mesi",dv.u12&&px?fx(dv.u12/px*100,2)+"%":"n/d",null,dv.u12?`${prz(dv.u12)} per azione`:"");
    casella(M+cw+6,y,cw,44,"Ultimo stacco",u0?gg(u0.d):"n/d",null,u0?prz(u0.v):"");
    casella(M+2*(cw+6),y,cw,44,"Frequenza",FQ[dv.freq]||(dv.freq?dv.freq+" volte l'anno":"n/d"),null,dv.cagr5!=null?`crescita 5 anni ${pct(dv.cagr5)} l'anno`:"");
    casella(M+3*(cw+6),y,cw,44,"Anni di aumenti",dv.aumenti==null?"n/d":String(dv.aumenti),null,`con dividendo da ${dv.anni||0} ${dv.anni==1?"anno":"anni"}`);y+=44;}
   // --- stagionalita' mensile
   if(x.stag&&x.stag.mesi){const v=x.stag.mesi,MB=["Gen","Feb","Mar","Apr","Mag","Giu","Lug","Ago","Set","Ott","Nov","Dic"],mc=oggiRoma().m,cw=(LW-11*4)/12;
    y=d.serve(y,84,T);y=E.sezione(d,y+24,"Stagionalità mensile",`dal ${x.stag.dal} · sopra il rendimento medio, sotto in quanti anni il mese è stato positivo`);
    v.forEach((m,i)=>{const x0=M+i*(cw+4);d.rett(x0,y,cw,44,{f:i==mc?E.chiaro(C.acc,.14):C.soft,s:i==mc?C.acc:null,r:5});
     d.testo(x0+cw/2,y+12,MB[i],{s:7.2,b:true,c:C.mute,a:"c"});d.testo(x0+cw/2,y+26,m?(m.media>0?"+":"")+fx(m.media,1)+"%":"n/d",{s:8.6,b:true,c:m?colV(m.media):C.mute,a:"c"});
     d.testo(x0+cw/2,y+37,m?m.pos+"% anni":"",{s:6.6,c:C.mute,a:"c"});});y+=44;}
   // --- l'azienda
   {const desc=pr&&pr.desc&&pr.desc.testo?String(pr.desc.testo):"",fatti=[];
    if(pr&&!pr.vuoto){if(annoFond(pr))fatti.push("Fondata: "+annoFond(pr));const sede=[pr.sede,pr.paese].filter(Boolean).join(", ");if(sede)fatti.push("Sede: "+sede);
     if((pr.ceo||[]).length)fatti.push("Amministratore delegato: "+pr.ceo.join(", "));if(pr.dipendenti)fatti.push("Dipendenti: "+Number(pr.dipendenti.n).toLocaleString(EB_LOC)+(pr.dipendenti.anno?` (${pr.dipendenti.anno})`:""));}
    if(desc||fatti.length){const testo=desc.length>700?desc.slice(0,700).replace(/\s+\S*$/,"")+"…":desc,rg=testo?d.righe(testo,LW,8.6).length:0;
     y=d.serve(y,40+rg*11.9+(fatti.length?14:0),T);y=E.sezione(d,y+24,"L'azienda","");
     if(testo)y+=d.paragrafo(M,y+2,testo,LW,{s:8.6,c:C.ink})+4;
     if(fatti.length)y+=d.paragrafo(M,y+4,fatti.join("  ·  "),LW,{s:8.2,c:C.mute});}}
   d.salva(E.nomeFile(t.t.replace(/[^A-Za-z0-9]+/g,"-")),T,(n,tot)=>E.piede(d,n,tot));
   try{window.ebStat&&ebStat.ev("pdf",{scheda:"titolo",ticker:t.t});}catch(e){}});}

 // --- v7.26 GRAFICI INTRADAY "Oggi" e "5 giorni" (cot_radar/intraday.py)
 //     5 giorni = barre a 5 minuti (../azioni/intraday/<T>.json, una volta al giorno); Oggi = un punto ogni 15 minuti dal
 //     ciclo dei prezzi live (ramo "live", oggi/<T>.json). Se le barre non hanno ancora la seduta di oggi si aggiungono
 //     i punti live. Sedute separate dal giorno UTC di (ora + 2 ore), come nel backend (Sydney resta intera).
 //     Tokyo, Hong Kong, Cina, India: niente intraday nel piano -> nessuna linguetta.
 const INTRA_SUF=["","TO","L","AX","DE","PA","AS","MC","BR","HE","MI"];
 const sufT=tk=>{const m=/\.([A-Z]+)$/.exec(tk);return m?m[1]:"";};
 const haIntra=t=>!t.t.startsWith("^")&&INTRA_SUF.includes(sufT(t.t));
 const gruppoMkt=tk=>({"":"USA",TO:"Canada",L:"Londra",AX:"Australia"})[sufT(tk)]||"Europa";
 const RAWL=EB_RAW+"live/oggi/";
 const CINTRA={};
 const giornoS=ts=>new Date((ts+7200)*1000).toISOString().slice(0,10);
 const oraIt=ts=>new Date(ts*1000).toLocaleTimeString(EB_LOC,{timeZone:"Europe/Rome",hour:"2-digit",minute:"2-digit"});
 const giornoIt=ts=>new Date(ts*1000).toLocaleDateString(EB_LOC,{timeZone:"Europe/Rome",weekday:"short",day:"2-digit",month:"2-digit"});
 function datiIntra(t){const f=encodeURIComponent(t.t.replace("^","_"))+".json";
  if(!CINTRA[t.t])CINTRA[t.t]=Promise.all([
   fetch(BASE+"intraday/"+f,{cache:"no-cache"}).then(r=>r.ok?r.json():null).then(premJ).catch(()=>null),
   fetch(RAWL+f+"?t="+Math.floor(Date.now()/6e4),{cache:"no-store"}).then(r=>r.ok?r.json():null).catch(()=>null)
  ]).then(([b,o])=>{const barre=(b&&b.b)||[],ult=barre.length?barre[barre.length-1][0]:0;
   return barre.concat((Array.isArray(o)?o:[]).filter(p=>p[0]>ult));});
  return CINTRA[t.t];}
 function disegnaIntra(box,t,per){datiIntra(t).then(all=>{if(!box.isConnected)return;
  const giorni=[...new Set(all.map(p=>giornoS(p[0])))];
  if(!all.length||!giorni.length){box.innerHTML=`<div class="azgvuoto">Grafico intraday non ancora disponibile per questo titolo: arriva con il giro di stasera.</div>`;return;}
  const g5=giorni.slice(-5),ultimoG=giorni[giorni.length-1],seduta=all.filter(p=>giornoS(p[0])==ultimoG),prec=all.filter(p=>giornoS(p[0])<ultimoG);
  const oggiG=giornoS(Date.now()/1000),eOggi=ultimoG==oggiG,st=window.ebMercati?ebMercati.stato(gruppoMkt(t.t)):null;
  const s=per=="oggi"?seduta:all.filter(p=>g5.includes(giornoS(p[0]))),base=per=="oggi"?(prec.length?prec[prec.length-1][1]:(lv(t)&&LV.p[t.t]&&LV.p[t.t][1])||seduta[0][1]):s[0][1];
  const ult=s[s.length-1],vs=s.map(p=>p[1]),mx=Math.max(...vs),mn=Math.min(...vs),var_=(ult[1]/base-1)*100;
  const titolo=per=="oggi"?(eOggi?`Oggi${st&&st.aperto?` <span class="azlv azlvt"><i></i>LIVE</span>`:` &middot; seduta chiusa`}`:`Ultima seduta &middot; ${giornoIt(ult[0])}`)
   :`${g5.length} ${g5.length==1?"seduta":"sedute"} &middot; dal ${giornoIt(s[0][0])}`;
  const nota=per=="oggi"&&!eOggi&&st?`<span class="azgnota">${st.festivo?`Oggi borsa chiusa per festivit&agrave; (${esc(st.festivo)})`:`La seduta di oggi non &egrave; ancora iniziata`}${st.prossima?` &middot; apre ${ebMercati.oraIt(st.prossima)}`:""}</span>`:"";
  box.innerHTML=`<div class="azgint"><div class="azgh"><b>${titolo}</b>${nota}</div>${graficoIntra(s,base,t.val,per,box.clientWidth<520)}
   <div class="azistat"><span>Ultimo <b>${prezzo(ult[1],t.val)}</b> <em class="${var_>=0?"up":"down"}">${var_>0?"+":""}${fx(var_,2)}%</em></span>
    <span>Max <b>${prezzo(mx,t.val)}</b></span><span>Min <b>${prezzo(mn,t.val)}</b></span>
    <span class="azist-t">${per=="oggi"?`ore ${oraIt(ult[0])} &middot; ${st&&!st.aperto&&eOggi?(ebMercati.allaChiusura(gruppoMkt(t.t),ult[0])?"chiusura":"ultimo dato, borsa chiusa"):"ritardo ~15 min"}`:`barre a 5 minuti`}</span></div></div>`;
  tooltip(box,s,t.val,i=>(per=="oggi"?"":giornoIt(s[i][0])+" ")+oraIt(s[i][0]),base);});}
 function graficoIntra(s,base,val,per,stretto){if(s.length<2)return `<div class="azgvuoto">Ancora pochi punti: il grafico si riempie ogni 15 minuti durante la seduta.</div>`;
  const W=640,H=240,L=8,R=58,T=12,B=26,v=s.map(p=>p[1]).concat(per=="oggi"?[base]:[]),lo=Math.min(...v),hi=Math.max(...v),pad=(hi-lo||hi*0.01)*0.08;
  const lo2=lo-pad,hi2=hi+pad,X=i=>L+i/(s.length-1)*(W-L-R),Y=z=>T+(hi2-z)/(hi2-lo2)*(H-T-B);
  const path=s.map((p,i)=>(i?"L":"M")+X(i).toFixed(1)+" "+Y(p[1]).toFixed(1)).join("");
  const su=s[s.length-1][1]>=base,tick=[0,.25,.5,.75,1].map(k=>lo2+(hi2-lo2)*k);
  const et=[];let prevK="";s.forEach((p,i)=>{const k=per=="oggi"?oraIt(p[0]).slice(0,2):giornoS(p[0]);
   if(k!=prevK){if(i>0||per!="oggi")et.push([i,per=="oggi"?k+":00":(stretto?giornoIt(p[0]).slice(-5):giornoIt(p[0])),i>0&&per!="oggi"]);prevK=k;}});
  const passo=per=="oggi"?Math.max(1,Math.ceil(et.length/(stretto?4:7))):1;
  return `<svg viewBox="0 0 ${W} ${H}" class="azsvg ${su?"su":"giu"}" preserveAspectRatio="none">
   <defs><linearGradient id="azgri" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".28"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>
   ${tick.map(z=>`<line x1="${L}" x2="${W-R}" y1="${Y(z)}" y2="${Y(z)}" class="pgr"/><text x="${W-R+6}" y="${Y(z)+4}" class="pax">${Number(z).toLocaleString(EB_LOC,{maximumFractionDigits:z<10?2:z<1000?1:0})}</text>`).join("")}
   ${et.filter((e,k)=>k%passo==0).map(e=>`${e[2]?`<line x1="${X(e[0])}" x2="${X(e[0])}" y1="${T}" y2="${H-B}" class="azgsep"/>`:""}<text x="${Math.min(W-R-14,Math.max(L+14,X(e[0])+(per=="oggi"?0:18)))}" y="${H-7}" text-anchor="middle" class="pax">${e[1]}</text>`).join("")}
   ${per=="oggi"?`<line x1="${L}" x2="${W-R}" y1="${Y(base)}" y2="${Y(base)}" class="azgbase"/><text x="${W-R+6}" y="${Y(base)-5}" class="pax azgbt">prec.</text>`:""}
   <path d="${path}L${X(s.length-1)} ${H-B}L${L} ${H-B}Z" fill="url(#azgri)"/><path d="${path}" class="azlin"/>
   <line class="pcur" x1="0" x2="0" y1="${T}" y2="${H-B}" style="display:none"/><circle class="pcurp" r="4" style="display:none"/></svg><div class="ptip" hidden></div>`;}

 // --- v7.7 ANALISI TECNICA (cot_radar/azioni.py tecnica(): SMA 50/200, RSI 14, ATR 14, range 52 settimane) e icona
 //     del trend accanto al nome in tabella (indice.json "tr": 1 rialzista, 0 laterale, -1 ribassista)
 const TRN={"1":["su","Rialzista"],"0":["lat","Laterale"],"-1":["giu","Ribassista"]};
 function trIcon(tr){if(tr==null)return "";const m=TRN[tr];
  return `<span class="aztr ${m[0]}" title="Trend ${m[1].toLowerCase()} (prezzo e SMA 50 rispetto alla SMA 200)" aria-label="Trend ${m[1].toLowerCase()}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${tr==1?"M6 17L17 6M10 6h7v7":tr==-1?"M6 7l11 11M17 11v7h-7":"M4 12h15M15 8l4 4-4 4"}"/></svg></span>`;}
 function tecBlocco(x,t){const k=x.tec;if(!k)return "";const m=TRN[k.tr]||["lat","n/d"],val=t.val;
  const rl=k.rsi==null?"":k.rsi>=70?"Ipercomprato":k.rsi<=30?"Ipervenduto":"Neutro";
  return `<div class="aztec"><h4 class="aztit">Analisi tecnica <details class="info"><summary title="Come leggerla" aria-label="Informazioni">i</summary><div><b>Trend</b>: rialzista se prezzo e SMA 50 sono sopra la SMA 200. <b>RSI</b>: sopra 70 ipercomprato, sotto 30 ipervenduto. <b>ATR</b>: escursione media giornaliera a 14 sedute. <b>Range 52 settimane</b>: 0% = minimo, 100% = massimo dell'anno.</div></details></h4>
   <div class="aztec-g">
    <div class="aztec-c"><span>Trend &middot; SMA 50/200</span><b class="aztec-${m[0]}">${trIcon(k.tr)}${m[1]}</b><small>${k.tr_gg!=null?`da ${k.tr_gg} ${k.tr_gg==1?"giorno":"giorni"} &middot; `:""}SMA 50 ${prezzo(k.sma50,val)} &middot; SMA 200 ${prezzo(k.sma200,val)}</small></div>
    <div class="aztec-c"><span>RSI 14</span><b>${k.rsi==null?"n/d":fx(k.rsi,0)} <em>${rl}</em></b><i class="aztec-bar aztec-rsi"><em style="left:${Math.max(0,Math.min(100,k.rsi||0))}%"></em></i><small class="aztec-sc"><span>0</span><span>30</span><span>70</span><span>100</span></small></div>
    <div class="aztec-c"><span>ATR 14</span><b>${k.atr==null?"n/d":fx(k.atr,1)+"%"} <em>al giorno</em></b><small>${k.atr!=null&&t.p?`&asymp; ${prezzo(t.p*k.atr/100,val)} per azione`:""}</small></div>
    <div class="aztec-c"><span>Range 52 settimane</span><b>${k.pos52}%</b><i class="aztec-bar"><em style="left:${k.pos52}%"></em></i><small class="aztec-sc2"><span>${prezzo(k.min52,val)}</span><span>${prezzo(k.max52,val)}</span></small></div>
   </div></div>`;}

 // --- SCONTO DAL MASSIMO (v7.79; i numeri arrivano da cot_radar/sconto.py). Prima era lo "Smart Discount" con un
 //     punteggio 0-100 e le etichette Caro/Scontato. Lo studio studi/studio_smart_discount.py (892 titoli dal 2004,
 //     punteggio ricalcolato mese per mese senza dati del futuro, 12 mesi dopo) ha mostrato che NON da' vantaggio:
 //     i titoli "Scontati" hanno reso meno dei "Cari", e rarita' e qualita' storica non distinguono nulla.
 //     Quindi via punteggio ed etichette: restano TRE FATTI, ognuno con la sua barra.
 //       1) sdo = quanto e' sotto il massimo dell'anno (barra di calore, scala 0 / -50%; il colore dipende da DOVE
 //          arriva la barra sulla scala intera: per questo "background-size" allarga la sfumatura a tutta la pista)
 //       2) sdr = quanto e' raro per quel titolo (% dei mesi della sua storia con uno sconto meno profondo)
 //       3) sdv = dopo 12 mesi era in guadagno nel X% dei casi, contro sdb = di norma (trattino bianco).
 //          Verde se almeno 5 punti sopra la norma, rossa se almeno 5 sotto, grigia in mezzo. Solo da -10% in giu'.
 function sdCella(t){if(t.sdo==null)return '<span class="flat">n/d</span>';const v=Math.min(0,t.sdo);
  return `<span class="sdpc" title="Sotto il massimo dell'ultimo anno"><b>${v<=-0.05?"&minus;"+fx(Math.abs(v),1):"0"}%</b><i><em style="width:${Math.min(100,Math.abs(v)*2).toFixed(0)}%"></em></i></span>`;}

 // --- BILANCIO (aziende USA, fonte SEC: vedi cot_radar/fondamentali.py): ricavi, utile, anni in perdita, debito netto
 //     e giudizio SOLIDA / NELLA MEDIA / INDEBITATA. File pubblico/bilanci/<T>.json; assente = azienda non USA.
 const GIU={"SOLIDA":["ok","Solida"],"NELLA MEDIA":["med","Nella media"],"INDEBITATA":["ko","Indebitata"]};
 function dollari(v){if(v==null)return "n/d";const a=Math.abs(v),s=v<0?"&minus;":"";
  return a>=1e9?s+fx(a/1e9,a>=1e11?0:1)+" mld $":a>=1e6?s+fx(a/1e6,0)+" mln $":s+fx(a,0)+" $";}
 // --- v9.384 BILANCIO DELLE AZIENDE SENZA DEPOSITO SEC (Ya, 13/12/2026, urgente: "applica per tutte le aziende fuori USA")
 //     FLUSSO: 1) cot_radar/bilanci_mondo.py scarica ogni settimana i conti annuali (ultimi 4 anni) nel ramo azioni,
 //        bilanci_mondo/<T>.json = {val, agg, anni:[{a, fine, ricavi?, utile, fcf?, debito?, cassa?, pn?, attivo?}]}
 //     2) qui si leggono solo se manca il file SEC  3) stessa scheda delle aziende USA, nella valuta dei conti.
 //     Solo fatti: niente giudizio ne' tipo di Lynch (le soglie sono tarate sui bilanci SEC). Un campo assente resta "n/d".
 //     Banche, assicurazioni e immobiliare: patrimonio netto al posto del debito netto (per loro il debito non e' confrontabile).
 //     DEBUG (F12): fetch(EB_RAW+"azioni/bilanci_mondo/QBE.AX.json").then(r=>r.json()).then(console.log)
 function soldi(v,val){if(v==null||!isFinite(v))return "n/d";const a=Math.abs(v),s=v<0?"&minus;":"",u=" "+((SIMB[val]||val||"")+"").trim();   // SIMB: simboli delle valute, definiti in cima al file
  const n=(x,d)=>x.toLocaleString(EB_LOC,{minimumFractionDigits:d,maximumFractionDigits:d,useGrouping:"always"});   // 3.848 mld ¥: il punto delle migliaia anche a 4 cifre
  return a>=1e9?s+n(a/1e9,a>=1e11?0:1)+" mld"+u:a>=1e6?s+n(a/1e6,0)+" mln"+u:s+n(a,0)+u;}
 // v9.385 (Ya, 13/12/2026: "barre troppo larghe") il grafico del Bilancio si disegna alla larghezza vera del riquadro
 //   (niente stiramento: barre e anni restano proporzionati) con barre al massimo 22 px (26 px se c'e' solo l'utile).
 //   Se il riquadro cambia larghezza di oltre 30 px (telefono ruotato, finestra ridimensionata) si ridisegna.
 const bLarg=box=>Math.max(260,Math.round(box.clientWidth||440));
 function bBarre(bw,due){const w=Math.min(bw*(due?.32:.4),due?22:26),g=due?3:0;return {w,a:bw/2-(due?w+g:w/2),b:bw/2+g-(due?0:w/2)};}   // a = ricavi, b = utile (x dentro l'anno)
 // etichette delle card alte come la piu' alta (una riga se tutte ci stanno, due se una va a capo): valori sulla stessa linea
 function bAllinea(box){const L=[...box.querySelectorAll(".bmini>div>span:first-child")];if(!L.length)return;L.forEach(e=>e.style.minHeight="");
  const h=Math.max(...L.map(e=>e.offsetHeight));if(h)L.forEach(e=>e.style.minHeight=h+"px");}
 function bRidisegna(box,fn){if(box._ro)box._ro.disconnect();if(typeof ResizeObserver=="undefined")return;bAllinea(box);let w0=box.clientWidth;
  const ro=new ResizeObserver(()=>{const w=box.clientWidth;if(!box.isConnected){ro.disconnect();return;}bAllinea(box);if(w&&Math.abs(w-w0)>30){w0=w;ro.disconnect();console.debug("[EdgeValor] bilancio ridisegnato a",w,"px");fn();}});ro.observe(box);box._ro=ro;}
 function bilancioMondo(box,t){const vuoto=()=>{box.innerHTML=`<h4 class="aztit">Bilancio</h4><p class="small">Conti non disponibili per questa azienda.</p>`;};
  fetch(EB_RAW+"azioni/bilanci_mondo/"+encodeURIComponent(t.t.replace("^","_"))+".json",{cache:"no-cache"}).then(r=>r.ok?r.json():null).catch(e=>{console.warn("[EdgeValor] bilancio non USA non letto:",t.t,e);return null;}).then(m=>{window.ebRicaviOk&&ebRicaviOk(m);
   if(!box.isConnected)return;const A=((m&&m.anni)||[]).filter(y=>y&&y.utile!=null).slice(-5);if(!A.length){console.info("[EdgeValor] bilancio non USA assente:",t.t);vuoto();return;}
   const val=m.val||"",u=A[A.length-1],S=v=>soldi(v,val),haR=A.some(y=>y.ricavi>0),fin=t.s=="fin"||t.s=="imm",perd=A.filter(y=>y.utile<0).length;
   const dn=u.debito!=null&&u.cassa!=null?u.debito-u.cassa:null,p0=A.find(y=>y.ricavi>0),nA=p0?u.a-p0.a:0;
   const cres=haR&&p0&&nA>0&&A.every(y=>y.ricavi>0)?(Math.pow(u.ricavi/p0.ricavi,1/nA)-1)*100:null;
   const mx=Math.max(1,...A.map(y=>Math.abs(haR?y.ricavi||0:y.utile||0))),W=bLarg(box),H=160,T=10,B=22,bw=W/A.length,K=bBarre(bw,haR);
   const Y0=T+(H-T-B)*0.78,Ys=v=>Math.min(Y0-T,(Math.abs(v)/mx)*(Y0-T)),Yn=v=>Math.min(H-B-Y0-4,(Math.abs(v)/mx)*(Y0-T));
   const barre=A.map((y,i)=>{const x=i*bw,r=Ys(y.ricavi||0),uu=y.utile>=0?Ys(y.utile):Yn(y.utile);
    return (haR?`<rect x="${(x+K.a).toFixed(1)}" y="${(Y0-r).toFixed(1)}" width="${K.w.toFixed(1)}" height="${r.toFixed(1)}" rx="3" class="bric"/>`:"")+
     `<rect x="${(x+K.b).toFixed(1)}" y="${(y.utile>=0?Y0-uu:Y0).toFixed(1)}" width="${K.w.toFixed(1)}" height="${Math.max(1,uu).toFixed(1)}" rx="3" class="${y.utile>=0?"butu":"bper"}"/>
     <text x="${(x+bw/2).toFixed(1)}" y="${H-6}" text-anchor="middle" class="pax">${y.a}</text>`;}).join("");
   box.innerHTML=`<h4 class="aztit">Bilancio <span class="small">${A.length} anni</span>
     <details class="info"><summary title="Da dove arrivano i dati" aria-label="Informazioni">i</summary><div>Conti annuali pubblicati dall'azienda nel suo paese, nella valuta del bilancio: <b>${esc(val||"n/d")}</b>. Si aggiornano ogni settimana. Semestrali e trimestrali non incluse.</div></details></h4>
    <div class="azmini bmini">${haR?`<div><span>Ricavi ${u.a}</span><b>${S(u.ricavi)}</b>${cres!=null?`<em class="${cres>=0?"up":"down"}">${cres>0?"+":""}${fx(cres,1)}% l'anno</em>`:""}</div>`:`<div><span>Flusso di cassa libero ${u.a}</span><b class="${u.fcf==null?"":u.fcf>=0?"up":"down"}">${S(u.fcf)}</b></div>`}
     <div><span>Utile netto ${u.a}</span><b class="${u.utile>=0?"up":"down"}">${S(u.utile)}</b>${u.ricavi>0?`<em>margine ${fx(u.utile/u.ricavi*100,1)}%</em>`:""}</div>
     <div><span>Anni in perdita</span><b class="${perd?"down":"up"}">${perd} su ${A.length}</b></div>
     ${fin?`<div><span>Patrimonio netto</span><b>${S(u.pn)}</b></div>`:`<div><span>${dn!=null&&dn<0?"Liquidit&agrave; netta":"Debito netto"}</span><b>${dn==null?"n/d":S(Math.abs(dn))}</b><em>${dn!=null&&u.utile>0&&dn>0?fx(dn/u.utile,1)+" anni di utile":""}</em></div>`}</div>
    <div class="bbox"><svg viewBox="0 0 ${W} ${H}" class="bsvg" preserveAspectRatio="none" role="img" aria-label="${haR?"Ricavi e utile per anno":"Utile per anno"}"><line x1="0" x2="${W}" y1="${Y0}" y2="${Y0}" class="pm0"/>${barre}
     ${A.map((y,i)=>`<rect x="${(i*bw).toFixed(1)}" y="0" width="${bw.toFixed(1)}" height="${H}" class="bzona" data-i="${i}"/>`).join("")}</svg><div class="btip" hidden></div></div>
    <div class="pmasse bleg">${haR?`<span><i class="bric"></i>ricavi</span>`:""}<span><i class="butu"></i>utile</span><span><i class="bper"></i>perdita</span></div>`;
   const bb=box.querySelector(".bbox"),tip=bb.querySelector(".btip");
   const mostra=e=>{const z=e.target.closest(".bzona");if(!z)return;const y=A[+z.dataset.i];
    bb.querySelectorAll(".bzona").forEach(q=>q.classList.toggle("on",q===z));
    tip.innerHTML=`<b>${y.a}</b>${y.ricavi>0?`<span>Ricavi <b>${S(y.ricavi)}</b></span>`:""}<span>${y.utile>=0?"Utile":"Perdita"} <b class="${y.utile>=0?"up":"down"}">${S(y.utile)}</b></span>${y.ricavi>0?`<span>Margine <b>${fx(y.utile/y.ricavi*100,1)}%</b></span>`:""}${y.fcf!=null?`<span>Flusso di cassa libero <b class="${y.fcf>=0?"up":"down"}">${S(y.fcf)}</b></span>`:""}`;
    tip.hidden=false;const r=bb.getBoundingClientRect(),zr=z.getBoundingClientRect(),w=tip.offsetWidth;
    tip.style.left=Math.max(0,Math.min(r.width-w,zr.left-r.left+zr.width/2-w/2))+"px";};
   bb.addEventListener("pointerover",mostra);bb.addEventListener("click",mostra);bRidisegna(box,()=>bilancioMondo(box,t));
   console.info("[EdgeValor] bilancio non USA:",t.t,val,A.length,"anni, ricavi",haR,"aggiornato",m.agg);});}
 function bilancio(box,t){if(!box)return;
  fetch(BASE+"bilanci/"+encodeURIComponent(t.t.replace("^","_"))+".json",{cache:"no-cache"}).then(r=>r.ok?r.json():null).then(premJ).catch(()=>null).then(async b=>{window.ebBilOk&&ebBilOk(b);await utiliJ(t);   // v9.836 la data dei prossimi conti arriva dal calendario
   if(!box.isConnected)return;
   if(!b||!b.anni||!b.anni.length){bilancioMondo(box,t);return;}   // v9.384 senza bilancio SEC: conti annuali pubblicati dall'azienda nel suo paese
   const A=b.anni,u=A[A.length-1],g=GIU[b.giudizio]||["med",b.giudizio];
   const haR=A.some(y=>y.ricavi>0);   // v9.836 banche e assicurazioni senza una voce di ricavi coerente: si mostra l'utile
   const mx=Math.max(1,...A.map(y=>Math.abs(haR?y.ricavi||0:y.utile||0))),W=bLarg(box),H=160,T=10,B=22,bw=(W/A.length),K=bBarre(bw,haR);
   const Y0=T+(H-T-B)*0.78,Ys=v=>Math.min(Y0-T,(Math.abs(v)/mx)*(Y0-T)),Yn=v=>Math.min(H-B-Y0-4,(Math.abs(v)/mx)*(Y0-T));   // zero al 78%: le perdite scendono sotto
   const barre=A.map((y,i)=>{const x=i*bw,r=Ys(y.ricavi||0),uu=y.utile>=0?Ys(y.utile):Yn(y.utile);
    return `${y.ricavi>0?`<rect x="${(x+K.a).toFixed(1)}" y="${(Y0-r).toFixed(1)}" width="${K.w.toFixed(1)}" height="${r.toFixed(1)}" rx="3" class="bric"><title>${y.a}: ricavi ${dollari(y.ricavi).replace("&minus;","-")}</title></rect>`:""}
     <rect x="${(x+K.b).toFixed(1)}" y="${(y.utile>=0?Y0-uu:Y0).toFixed(1)}" width="${K.w.toFixed(1)}" height="${Math.max(1,uu).toFixed(1)}" rx="3" class="${y.utile>=0?"butu":"bper"}"><title>${y.a}: utile ${dollari(y.utile).replace("&minus;","-")}</title></rect>
     <text x="${(x+bw/2).toFixed(1)}" y="${H-6}" text-anchor="middle" class="pax">${y.a}</text>`;}).join("");
   box.innerHTML=`<h4 class="aztit">Bilancio <span class="small">${A.length} anni</span>
     <details class="info"><summary title="Da dove arrivano i dati" aria-label="Informazioni">i</summary><div>Bilanci annuali ufficiali (10-K): arrivano 2-3 mesi dopo la chiusura dell'anno fiscale e qui si aggiornano ogni settimana. I giudizi seguono soglie fisse, indicate nella (i) di ogni riquadro.</div></details></h4>
    <div class="bgiu ${g[0]}"><b>${g[1]}</b><span>${esc(b.motivo||"")}</span></div>${b.lynch?`<div class="blyn"><span class="blynt">${esc(b.lynch.tipo)}</span><span>${esc(b.lynch.motivo||"")}</span>
     <details class="info"><summary title="I tipi di Peter Lynch" aria-label="Informazioni">i</summary><div>Tipo di azienda secondo Peter Lynch, dalla crescita annua composta dell'utile: <b>In calo</b> sotto zero, <b>Crescita lenta</b> sotto il 10%, <b>Solida</b> dal 10% al 20%, <b>Crescita rapida</b> dal 20%. <b>Ciclica</b>: settori materiali ed energia. <b>In ripresa</b>: utile positivo nell'ultimo anno dopo una perdita in uno dei 2 anni prima.</div></details></div>`:""}
    <div class="azmini bmini"><div><span>${u.ricavi>0?"Ricavi":"Patrimonio netto"} ${u.a}</span><b>${u.ricavi>0?dollari(u.ricavi):u.pn!=null?dollari(u.pn):"–"}</b>${u.ricavi>0&&b.crescita!=null?`<em class="${b.crescita>=0?"up":"down"}">${b.crescita>0?"+":""}${fx(b.crescita,1)}% l'anno</em>`:""}</div>
     <div><span>Utile netto ${u.a}</span><b class="${u.utile>=0?"up":"down"}">${dollari(u.utile)}</b>${u.ricavi>0?`<em>margine ${fx(u.utile/u.ricavi*100,1)}%</em>`:""}</div>
     <div><span>Anni in perdita</span><b class="${b.perdite?"down":"up"}">${b.perdite} su ${A.length}</b></div>
     <div><span>${u.dn!=null&&u.dn<0?"Liquidit&agrave; netta":"Debito netto"}</span><b>${u.dn==null?"n/d":dollari(Math.abs(u.dn))}</b>${""/* v9.836 gli anni di utile sono gia' nella riga del giudizio, sulla media: qui facevano un secondo numero */}</div></div>
    <div class="bbox"><svg viewBox="0 0 ${W} ${H}" class="bsvg" preserveAspectRatio="none" role="img" aria-label="Ricavi e utile per anno"><line x1="0" x2="${W}" y1="${Y0}" y2="${Y0}" class="pm0"/>${barre}
     ${A.map((y,i)=>`<rect x="${(i*bw).toFixed(1)}" y="0" width="${bw.toFixed(1)}" height="${H}" class="bzona" data-i="${i}"/>`).join("")}</svg><div class="btip" hidden></div></div>
    <div class="pmasse bleg">${haR?`<span><i class="bric"></i>ricavi</span>`:""}<span><i class="butu"></i>utile</span><span><i class="bper"></i>perdita</span></div>${dupont(A,t)}${trimestrali(b)}`;
   /* v6.52: tocco (telefono) o passaggio del mouse su un anno = fumetto con ricavi, utile e margine di quell'anno */
   const bb=box.querySelector(".bbox"),tip=bb.querySelector(".btip");
   const mostra=e=>{const z=e.target.closest(".bzona");if(!z)return;const y=A[+z.dataset.i];
    bb.querySelectorAll(".bzona").forEach(q=>q.classList.toggle("on",q===z));
    tip.innerHTML=`<b>${y.a}</b>${y.ricavi>0?`<span>Ricavi <b>${dollari(y.ricavi)}</b></span>`:""}<span>${y.utile>=0?"Utile":"Perdita"} <b class="${y.utile>=0?"up":"down"}">${dollari(y.utile)}</b></span>${y.ricavi?`<span>Margine <b>${fx(y.utile/y.ricavi*100,1)}%</b></span>`:""}`;
    tip.hidden=false;const r=bb.getBoundingClientRect(),zr=z.getBoundingClientRect(),w=tip.offsetWidth;
    tip.style.left=Math.max(0,Math.min(r.width-w,zr.left-r.left+zr.width/2-w/2))+"px";};
   bb.addEventListener("pointerover",mostra);bb.addEventListener("click",mostra);bRidisegna(box,()=>bilancio(box,t));
   bb.addEventListener("pointerleave",e=>{if(e.pointerType=="mouse"){tip.hidden=true;bb.querySelectorAll(".bzona").forEach(q=>q.classList.remove("on"));}});});}

 // --- v8.43 DA DOVE VIENE IL ROE (scomposizione DuPont, libro CFA Vol. 4 cap. 11). Solo lettura, nessun giudizio.
 //     ROE = margine (utile/ricavi) x rotazione dell'attivo (ricavi/attivo) x leva (attivo/patrimonio netto).
 //     Per tutti dal 21/11/2026 (approvato da Ya). Esclusi banche e immobiliari.
 function dupont(A,t){if(t.s=="fin"||t.s=="imm")return "";
  const ok=y=>y&&y.attivo>0&&y.pn>0&&y.ricavi>0&&y.utile!=null;const u=A[A.length-1];if(!ok(u))return "";
  const p=A.slice(0,-1).reverse().find(ok);                       // anno prima utile per il confronto
  const m=y=>y.utile/y.ricavi*100,r=y=>y.ricavi/y.attivo,l=y=>y.attivo/y.pn,roe=y=>y.utile/y.pn*100;
  const pz=(nome,val,sotto,prima)=>`<div><span>${nome}</span><b>${val}</b>${prima||""}<small>${sotto}</small></div>`;
  return `<div class="bdup"><h5>Da dove viene il ROE <span class="small">${u.a}</span>
   <details class="info"><summary title="Come si legge" aria-label="Informazioni">i</summary><div><b>ROE</b> = utile sul patrimonio, scomposto in margine &times; rotazione dell'attivo &times; leva. Un ROE alto dovuto alla leva (debiti) &egrave; pi&ugrave; fragile. Confronto con ${p?p.a:"l'anno prima"}.</div></details></h5>
   <div class="bdupr"><div class="bdroe"><span>ROE</span><b class="${roe(u)>=0?"up":"down"}">${fx(roe(u),1)}%</b>${p?`<em class="${roe(u)>=roe(p)?"up":"down"}">${roe(u)>=roe(p)?"&#9650;":"&#9660;"} da ${fx(roe(p),1)}%</em>`:""}</div><i>=</i>
    ${pz("Margine",fx(m(u),1)+"%","utile su ricavi",p?`<em class="${m(u)>=m(p)?"up":"down"}">${m(u)>=m(p)?"&#9650;":"&#9660;"} da ${fx(m(p),1)}%</em>`:"")}<i>&times;</i>
    ${pz("Rotazione",fx(r(u),2),"ricavi su attivo",p?`<em class="${r(u)>=r(p)?"up":"down"}">${r(u)>=r(p)?"&#9650;":"&#9660;"} da ${fx(r(p),2)}</em>`:"")}<i>&times;</i>
    ${pz("Leva",fx(l(u),2),"attivo su patrimonio",p?`<em class="${Math.abs(l(u)-l(p))<.02?"mute":l(u)>l(p)?"down":"up"}" title="Più leva = più debito e più rischio">${Math.abs(l(u)-l(p))<.02?"&#9654;":l(u)>l(p)?"&#9650;":"&#9660;"} da ${fx(l(p),2)}</em>`:"")}</div></div>`;}

 // --- RISULTATI TRIMESTRALI (v6.54, cot_radar/fondamentali.py): ultimi 4 trimestri dai 10-Q/10-K della SEC con la
 //     variazione sullo stesso trimestre dell'anno prima, data degli ultimi conti e stima dei prossimi (dagli 8-K).
 const MB=["gen","feb","mar","apr","mag","giu","lug","ago","set","ott","nov","dic"];
 const dataIt=d=>{const x=new Date(d+"T12:00:00");return x.getDate()+" "+MB[x.getMonth()]+" "+x.getFullYear();};
 const nomeTrim=q=>{const a=new Date(q.ini+"T12:00:00"),b=new Date(q.fine+"T12:00:00");      // es. "Lug–Set 2026"
  const M=m=>MB[m][0].toUpperCase()+MB[m].slice(1);return M(a.getMonth())+"&ndash;"+M(b.getMonth())+" "+b.getFullYear();};
 function trimestrali(b){const T=b.trim||[];if(!T.length)return "";
  const prima=q=>T.find(z=>{const g=(new Date(q.fine)-new Date(z.fine))/864e5;return g>=350&&g<=380;});   // stesso trimestre, anno prima
  const var_=(v,o)=>v==null||o==null||!o?"":(v<0)!=(o<0)?(v<0?`<em class="down">in perdita</em>`:`<em class="up">torna in utile</em>`):(()=>{const p=(v-o)/Math.abs(o)*100;if(Math.abs(p)>=1000)return `<em class="${p>=0?"up":"down"}" title="${p>0?"+":""}${fx(p,0)}%">${p>0?"&times;"+fx(v/o,0)+" vs anno prima":"&minus;"+fx(Math.abs(p),0)+"%"}</em>`;
   return `<em class="${p>=0?"up":"down"}">${p>0?"+":""}${fx(p,1)}%</em>`;})();   /* base minuscola: la % non si legge, meglio il multiplo */
  /* var_: se cambia segno (utile -> perdita) la percentuale non ha senso: si scrive a parole */
  const eps=v=>v==null?"n/d":(v<0?"&minus;":"")+fx(Math.abs(v),2)+" $";
  const righe=T.slice(-4).reverse().map(q=>{const o=prima(q)||{};
   return `<tr><td>${nomeTrim(q)}${q.r4?"<sup>*</sup>":""}</td><td>${q.ricavi>0?`<b>${dollari(q.ricavi)}</b>${var_(q.ricavi,o.ricavi)}`:"–"}</td>
    <td class="tut"><b class="${q.utile>=0?"up":"down"}">${dollari(q.utile)}</b>${var_(q.utile,o.utile)}</td><td><b>${eps(q.eps)}</b>${var_(q.eps,o.eps)}</td></tr>`;}).join("");
  const c=b.conti,oggi=new Date().toISOString().slice(0,10);
  // v9.836 UNA DATA SOLA: quella del calendario dei conti (file utili, la stessa della testata e della card Conti); la stima dalla SEC
  //   resta solo se il calendario non ha niente, e mai nel passato da piu' di 20 giorni
  const cal=window.__ebProssimi&&window.__ebProssimi[b.t],ps=cal||(c&&c.prossimo&&(Date.now()-Date.parse(c.prossimo))<20*864e5?c.prossimo:"");
  const pross=ps?(ps<=oggi?`<b>attesi a breve</b>`:`<b>${cal?"":"~ "}${dataIt(ps)}</b>`):"",recente=c&&c.ultimo&&Date.now()-Date.parse(c.ultimo)<300*864e5;
  return `<h4 class="aztit tritit">Risultati trimestrali
    <details class="info"><summary title="Come leggere la tabella" aria-label="Informazioni">i</summary><div>Ricavi, utile netto ed EPS dai bilanci trimestrali SEC, con la variazione sullo stesso trimestre dell'anno prima. (*) 4&deg; trimestre = anno intero meno i primi tre.</div></details></h4>
   ${recente||pross?`<div class="tconti">${recente?`<span>Ultimi conti <b>${dataIt(c.ultimo)}</b></span>`:""}${pross?`<span class="prox" data-prox="${esc(b.t||"")}">Prossimi conti${cal?"":" (stima)"} ${pross}</span>`:""}</div>`:""}
   <div class="ttab"><table><thead><tr><th>Trimestre</th><th>Ricavi</th><th class="tut">Utile netto</th><th>EPS</th></tr></thead><tbody>${righe}</tbody></table></div>`;}

 // --- PROFILO DELL'AZIENDA (v6.52, cot_radar/profili.py): cosa fa, fondazione, sede, CEO, dipendenti, borse,
 //     eventuale acquisizione negli ultimi 10 anni. Fonti: Wikidata e Wikipedia. File pubblico/profili/<T>.json.
 // --- v7.15 ULTIME NOTIZIE del titolo (cot_radar/notizie_az.py, EODHD): titolo, fonte, data e tono stimato.
 //     Solo titoli coperti da EODHD; senza file (Milano, Asia) il riquadro resta nascosto.
 function notizie(box,t){if(!box)return;
  fetch(BASE+"notizie/"+encodeURIComponent(t.t.replace("^","_"))+".json",{cache:"no-cache"}).then(r=>r.ok?r.json():null).then(premJ).catch(()=>null).then(x=>{
   if(!box.isConnected||!x||!(x.n||[]).length)return;
   const tono=v=>v==null?["neu","tono non stimato"]:v>=0.25?["pos","tono positivo"]:v<=-0.25?["neg","tono negativo"]:["neu","tono neutro"];
   const data=d=>{const g=new Date(d+"T12:00:00");return g.toLocaleDateString(EB_LOC,{day:"numeric",month:"short"});};
   box.innerHTML=`<h4 class="aztit">Ultime notizie <details class="info"><summary title="Da dove arrivano" aria-label="Informazioni">i</summary><div>Notizie degli ultimi 30 giorni, in inglese: tocca per aprire l'articolo. Pallino = tono: verde positivo, rosso negativo, grigio neutro.</div></details></h4>
    <div class="aznl">${x.n.map(n=>{const s=tono(n.tono);return `<a class="azn" href="${esc(n.link)}" target="_blank" rel="noopener noreferrer"><i class="aznt ${s[0]}" title="${s[1]}"></i><span class="azn-t">${esc(n.titolo)}</span><small>${esc(n.fonte||"")} &middot; ${data(n.d)}</small></a>`;}).join("")}</div>`;
   box.hidden=false;});}
 // v7.7 quando manca la descrizione: una riga con quello che sappiamo (settore e borsa) e la ricerca su Wikipedia
 const cercaWiki=t=>`https://it.wikipedia.org/w/index.php?search=${encodeURIComponent(String(t.n||"").replace(/[,.]?\s+(inc|corp|corporation|co|company|ltd|limited|plc|s\.?p\.?a|ag|sa|se|n\.?v)\.?$/i,""))}`;
 const descBase=t=>`<p class="azdesc">${esc(t.n)}: azienda del settore ${esc(nomeSet(t.s).toLowerCase())}, quotata alla ${esc(borsa(t.t))}. <a href="${cercaWiki(t)}" target="_blank" rel="noopener">Cerca su Wikipedia</a></p>`;
 // --- v7.22 DIVIDENDI (cot_radar/dividendi.py -> dividendi/<TICKER>.json, EODHD): rendimento sugli ultimi 12 mesi,
 //     ultimo stacco, frequenza, crescita a 5 anni, anni consecutivi e barre degli ultimi 10 anni. Senza file: nascosto.
 // v7.51 COPERTURA DEL DIVIDENDO (solo titoli USA, bilanci SEC: bilanci/<T>.json -> "dividendo", vedi
 //       cot_radar/fondamentali.py copertura_dividendo): quanto dell'utile e del flusso di cassa libero va in dividendi.
 function copertura(c){if(!c||!c.giudizio)return "";const u=(c.anni||[]).slice(-1)[0]||{},CL={"COPERTO":"ok","ATTENZIONE":"warn","A RISCHIO":"ko"};
  const parti=[u.pu!=null?`<b>${u.pu}%</b> dell'utile`:"",u.pf!=null?`<b>${u.pf}%</b> del flusso libero`:""].filter(Boolean).join(" &middot; ");
  return `<div class="azcop" title="${esc(c.motivo||"")}"><span class="azcopb ${CL[c.giudizio]||""}">${esc(c.giudizio)}</span><span>Payout ${u.a||""}: ${parti||"n/d"}</span></div>`;}
 function dividendi(box,t){if(!box)return;
  const nf=encodeURIComponent(t.t.replace("^","_"))+".json",js=u=>fetch(u,{cache:"no-cache"}).then(r=>r.ok?r.json():null).then(premJ).catch(()=>null);
  Promise.all([js(BASE+"dividendi/"+nf),js(BASE+"bilanci/"+nf)]).then(([d,bil])=>{
   if(!box.isConnected||!d)return;
   const cop=copertura(bil&&bil.dividendo);
   const val=d.valuta||t.val,l=lv(t),px=l?l.p:t.p,dy=d.u12&&px?d.u12/px*100:0;
   const FREQ={1:"Annuale",2:"Semestrale",4:"Trimestrale",12:"Mensile"},fq=FREQ[d.freq]||(d.freq?d.freq+" volte l'anno":"&ndash;");
   const S=d.storia||[],mx=Math.max(...S.map(x=>x[1]),0)||1,u=(d.ultimi||[])[0];
   const info=`<details class="info"><summary title="Come si legge" aria-label="Informazioni">i</summary><div><b>Rendimento</b>: dividendi degli ultimi 12 mesi sul prezzo. <b>Anni di aumenti</b>: anni di fila con dividendo in crescita (da 25 = aristocratico). <b>Copertura</b>: dividendi su utile e flusso di cassa; sopra il 75% = attenzione.</div></details>`;
   if(!d.u12&&!d.anni){box.innerHTML=`<h4 class="aztit">Dividendi ${info}</h4><p class="small">Nessun dividendo negli ultimi anni.</p>`;box.hidden=false;return;}
   box.innerHTML=`<h4 class="aztit">Dividendi ${info}</h4>
    <div class="azdvt"><b>${fx(dy,2)}%</b><span>rendimento ultimi 12 mesi<br><em>${prezzo(d.u12,val)} per azione</em></span></div>${cop}
    <div class="azmini azdvm"><div><span>${u&&u.d>new Date().toISOString().slice(0,10)?"Prossimo stacco":"Ultimo stacco"}</span><b>${u?gg(u.d):"&ndash;"}</b><small>${u?prezzo(u.v,val)+(u.pag?" &middot; pagato "+gg(u.pag):""):""}</small></div>
     <div><span>Frequenza</span><b>${fq}</b></div>
     <div><span>Crescita 5 anni</span>${d.cagr5==null?'<b class="flat">n/d</b>':`<b class="${d.cagr5>=0?"up":"down"}">${d.cagr5>0?"+":""}${fx(d.cagr5,1)}% <em>l'anno</em></b>`}</div>
     <div><span>Anni di aumenti</span><b>${d.aumenti??"&ndash;"}${(d.aumenti||0)>=25?' <i class="azarist" title="Dividendo aumentato ogni anno da almeno 25 anni">ARISTOCRATICO</i>':""}</b><small>con dividendo da ${d.anni||0} ${d.anni==1?"anno":"anni"}</small></div></div>
    <div class="azdvb" role="img" aria-label="Dividendi degli ultimi 10 anni">${S.map((x,i)=>`<div title="${x[0]}: ${prezzo(x[1],val)}${i==S.length-1?" (anno in corso)":""}"><i class="${i==S.length-1?"parz":""}" style="height:${Math.max(x[1]?4:0,x[1]/mx*100)}%"></i><em>${String(x[0]).slice(2)}</em></div>`).join("")}</div>`;
   box.hidden=false;});}

 // --- v9.89 INSIDER (cot_radar/insider_az.py -> insider/<TICKER>.json, EODHD, moduli Form 4 della SEC): acquisti e
 //     vendite sul mercato di dirigenti, consiglieri e grandi azionisti. Solo titoli USA; senza file: nascosto.
 function insider(box,t){if(!box)return;   // v9.144 dati dai moduli Form 4 della SEC (insider_sec.py)
  fetch(BASE+"insider/"+encodeURIComponent(t.t.replace("^","_"))+".json",{cache:"no-cache"}).then(r=>r.ok?r.json():null).then(premJ).catch(()=>null).then(x=>{
   if(!box.isConnected||!x||!x.r)return;
   const r=x.r["90"]||{},r6=x.r["180"]||{},ra=x.r["365"],U=(x.u||[]).slice(0,5);
   // v9.95 vendite rispetto al solito: valore venduto negli ultimi 90 giorni contro la media di 90 giorni dell'anno
   const solito=ra&&ra.v_ven>0?(r.v_ven||0)/(ra.v_ven/4):null;
   const giud=solito==null?null:solito>=1.5?["sopra la media annua","down"]:solito<=.67?["sotto la media annua","up"]:["in linea con la media annua","flat"];
   const info=`<details class="info"><summary title="Come si legge" aria-label="Informazioni">i</summary><div>Acquisti e vendite di azioni di dirigenti e grandi azionisti (Form 4 SEC). <b>Vendite</b>: valore venduto negli ultimi 90 giorni diviso la media trimestrale degli ultimi 12 mesi; da 1,5&times; sopra la media, fino a 0,67&times; sotto. Tocca un nome per il modulo SEC.</div></details>`;
   const tot=(r.v_acq||0)+(r.v_ven||0),qa=tot?Math.round((r.v_acq||0)/tot*100):0;
   if(!r6.acq&&!r6.ven){box.innerHTML=`<h4 class="aztit">Insider ${info}</h4><p class="small">Nessun acquisto o vendita sul mercato negli ultimi 6 mesi.</p>`;box.hidden=false;return;}
   // v9.95 quota = parte della partecipazione venduta/comprata (es. "8% della quota"); il nome apre il modulo SEC ufficiale
   const quota=o=>o.quota==null?"":`<small>${fx(o.quota,o.quota<10?1:0)}% della quota</small>`;
   const riga=o=>`<div class="azinr"><span class="azint ${o.tipo=="P"?"up":"down"}">${o.tipo=="P"?"Acquisto":"Vendita"}</span>
     <span class="azinn"><b>${esc(o.nome||"&ndash;")}</b>${"" /* v9.257 niente link al modulo SEC (Ya: terminale professionale) */}<small>${esc(o.ruolo||"")}</small></span>
     <span class="azinv"><b>${o.val!=null?dollari(o.val):"&ndash;"}</b><small>${gg(o.d)}</small>${quota(o)}</span></div>`;
   box.innerHTML=`<h4 class="aztit">Insider ${info}</h4>
    <div class="azmini azinm"><div><span>Acquisti 90 giorni</span><b class="${r.acq?"up":"flat"}">${r.acq||0}</b><small>${r.acq?dollari(r.v_acq)+(r.chi_acq>1?" &middot; "+r.chi_acq+" persone":""):"nessuno"}</small></div>
     <div><span>Vendite 90 giorni</span><b class="${r.ven?"down":"flat"}">${r.ven||0}</b><small>${r.ven?dollari(r.v_ven)+(r.chi_ven>1?" &middot; "+r.chi_ven+" persone":""):"nessuna"}</small></div></div>
    ${giud&&r.ven?`<p class="azinx">Vendite <b class="${giud[1]}">${giud[0]}</b> <span>(${fx(solito,1)}&times; la media dell'anno)</span></p>`:""}
    ${tot?`<div class="azinb" role="img" aria-label="Acquisti ${qa}% del valore scambiato dagli insider"><i style="width:${qa}%"></i></div>`:""}
    ${U.length?`<div class="azinl">${U.map(riga).join("")}</div>`:""}`;
   box.hidden=false;});}

 // --- v9.93 UTILI RISPETTO ALLE ATTESE e TONO DELLE NOTIZIE (cot_radar/utili_az.py -> utili/<TICKER>.json, EODHD).
 // u = ultime uscite [{d data conti, per fine trimestre, st stima, ef effettivo, sorp % sulla stima, quando}],
 // p = prossima uscita {d, st, quando} | null, s = tono giornaliero [[data, tono -1..+1, articoli]].
 // Ogni card compare solo se ha dati: niente riquadri vuoti. DEBUG: F12 -> Network -> utili/<TICKER>.json
 const UTC={};   // v9.270 un solo download del file utili per titolo: card "Utili e attese" e segni E del grafico
 // v9.668 (controllo del 28/12/2026 sui file dei conti) una "prossima data" gia' passata da piu' di 2 giorni senza il
 //   risultato registrato non e' piu' affidabile: per alcune borse europee il piano dati non porta i risultati nuovi
 //   (es. ITX.MC: prossimi conti 02/12, mai arrivati). Si scarta qui, in un punto solo, cosi' scheda, card "Utili e
 //   attese" e grafico non mostrano una data scaduta come se fosse in arrivo. I 2 giorni lasciano il tempo al giro
 //   notturno di registrare il risultato. DEBUG: nella Console compare il titolo scartato.
 const contiValidi=j=>{try{if(j&&j.p&&j.p.d&&Date.parse(j.p.d+"T23:59:00Z")<Date.now()-2*864e5){
   console.info("[EdgeValor] conti: prossima data scaduta, non mostrata",j.t,j.p.d);return Object.assign({},j,{p:null});}}catch(e){}return j;};
 const utiliJ=t=>UTC[t.t]||(UTC[t.t]=fetch(BASE+"utili/"+encodeURIComponent(t.t.replace("^","_"))+".json",{cache:"no-cache"}).then(r=>r.ok?r.json():null).then(premJ).then(contiValidi).then(j=>{if(j&&j.p&&j.p.d)(window.__ebProssimi=window.__ebProssimi||{})[t.t]=j.p.d;return j;}).catch(()=>null));
 function utili(boxU,boxS,t){if(!boxU&&!boxS)return;
  utiliJ(t).then(x=>{
   if(!x)return;
   if(boxU&&boxU.isConnected)cardUtili(boxU,x);
   if(boxS&&boxS.isConnected)cardTono(boxS,x.s||[]);});}

 // trimestre dalla data di fine periodo: "2025-09-30" -> "T3 25" (anno fiscale = anno solare della chiusura)
 const trim=d=>d&&d.length>=7?"T"+Math.ceil(+d.slice(5,7)/3)+" "+d.slice(2,4):"";
 const QUANDO={prima:"prima dell'apertura",dopo:"dopo la chiusura"};

 function cardUtili(box,x){
  const U=(x.u||[]).filter(o=>o.sorp!=null).slice(0,8).reverse(),P=x.p;   // dal piu' vecchio al piu' recente
  if(!U.length&&!P)return;
  if(!P&&U.length&&(Date.now()-new Date(U[U.length-1].d+"T12:00:00Z"))/864e5>200)return;   // ultimi conti di oltre 200 giorni fa e nessuna data nuova: dato fermo, niente card
  const sopra=U.filter(o=>o.sorp>0).length;
  const info=`<details class="info"><summary title="Come si legge" aria-label="Informazioni">i</summary><div>Utile per azione di ogni trimestre contro la stima degli analisti: <b>verde</b> sopra le attese, <b>rosso</b> sotto, con lo scarto in %.</div></details>`;
  const mx=Math.max(5,...U.map(o=>Math.min(40,Math.abs(o.sorp))));           // scala: al massimo 40% (gli estremi non schiacciano le altre)
  const col=o=>{const h=Math.max(3,Math.min(40,Math.abs(o.sorp))/mx*100),su=o.sorp>=0;
   return `<div class="azuc" title="${esc(trim(o.per))}: stima ${fx(o.st,2)} &middot; effettivo ${fx(o.ef,2)} (${o.sorp>0?"+":""}${fx(o.sorp,1)}%) &middot; conti del ${gg(o.d)}">
    <b class="${su?"up":"down"}">${Math.abs(o.sorp)>=100?"&gt;99":(su?"+":"&minus;")+fx(Math.abs(o.sorp),Math.abs(o.sorp)>=10?0:1)}%</b><span class="azub"><i class="${su?"su":"giu"}" style="height:${h}%"></i></span><em>${esc(trim(o.per))}</em></div>`;};
  box.innerHTML=`<h4 class="aztit">Utili e attese ${info}</h4>
   <div class="azmini azinm">${P?`<div><span>Prossimi conti</span><b>${gg(P.d)}</b><small>${[P.stim?"data stimata":"",QUANDO[P.quando],P.st!=null?"stima "+fx(P.st,2):""].filter(Boolean).join(" &middot; ")||"&nbsp;"}</small></div>`:`<div><span>Prossimi conti</span><b class="flat">&ndash;</b><small>data non ancora annunciata</small></div>`}
    <div><span>Sopra le attese</span><b class="${U.length&&sopra>=U.length/2?"up":U.length?"down":"flat"}">${U.length?sopra+" su "+U.length:"&ndash;"}</b><small>${U.length>1?"ultimi "+U.length+" trimestri":U.length?"ultimo trimestre":"nessun dato"}</small></div></div>
   ${U.length?`<div class="azuts" role="img" aria-label="Scarto dell'utile dalla stima negli ultimi ${U.length} trimestri">${U.map(col).join("")}</div>`:""}`;
  box.hidden=false;}

 function cardTono(box,S){
  S=S.filter(r=>r[2]>0);if(S.length<5)return;                                   // meno di 5 giorni con notizie: niente card
  const media=(a)=>{const n=a.reduce((z,r)=>z+r[2],0);return n?a.reduce((z,r)=>z+r[1]*r[2],0)/n:0;};  // media pesata sugli articoli
  const ult=S.slice(-7),v=media(ult),tutto=media(S),art=S.reduce((z,r)=>z+r[2],0);
  // il tono delle notizie finanziarie e' quasi sempre positivo (0,5-0,9): il giudizio e' rispetto alla media del titolo
  const diff=v-tutto,giudizio=Math.abs(diff)<.05?["in linea con la media 45 giorni","flat"]:diff>0?["sopra la media 45 giorni","up"]:["sotto la media 45 giorni","down"];
  const info=`<details class="info"><summary title="Come si legge" aria-label="Informazioni">i</summary><div>Tono medio delle notizie sul titolo, da &minus;1 a +1. Ogni barra &egrave; un giorno: <b>verde</b> sopra la media dei 45 giorni, <b>rossa</b> sotto.</div></details>`;
  const g=new Map(S.map(r=>[r[0],r])),fine=new Date(S[S.length-1][0]+"T12:00:00Z"),gior=[];
  for(let i=44;i>=0;i--){const d=new Date(fine-i*864e5).toISOString().slice(0,10);gior.push(g.get(d)||[d,null,0]);}   // 45 giorni, anche quelli senza notizie
  // barre = scarto del giorno dalla media del titolo (sopra la linea: piu' positivo del solito), scala sul giorno piu' lontano
  // scala robusta: il 90esimo percentile degli scarti (un solo giorno estremo non schiaccia gli altri; le barre oltre si fermano al bordo)
  const sc=S.map(r=>Math.abs(r[1]-tutto)).sort((p,q)=>p-q),mxd=Math.max(.1,sc[Math.floor(sc.length*.9)]||0);
  const bar=r=>r[1]==null?`<span class="vuoto" title="${gg(r[0])}: nessuna notizia"></span>`:
   `<span title="${gg(r[0])}: tono ${r[1]>0?"+":""}${fx(r[1],2)} &middot; ${r[2]} ${r[2]==1?"articolo":"articoli"}"><i class="${r[1]>=tutto?"su":"giu"}" style="height:${Math.max(4,Math.min(1,Math.abs(r[1]-tutto)/mxd)*50)}%"></i></span>`;
  box.innerHTML=`<h4 class="aztit">Tono delle notizie ${info}</h4>
   <div class="azmini azinm"><div><span>Ultimi 7 giorni</span><b class="${giudizio[1]}">${v>0?"+":""}${fx(v,2)}</b><small>${giudizio[0]}</small></div>
    <div><span>Articoli</span><b>${art.toLocaleString(EB_LOC)}</b><small>ultimi 45 giorni</small></div></div>
   <div class="azsent" role="img" aria-label="Tono giornaliero delle notizie negli ultimi 45 giorni">${gior.map(bar).join("")}</div>`;
  box.hidden=false;}

 function profilo(box,t){if(!box)return;
  fetch(BASE+"profili/"+encodeURIComponent(t.t.replace("^","_"))+".json",{cache:"no-cache"}).then(r=>r.ok?r.json():null).then(premJ).catch(()=>null).then(p=>{
   if(!box.isConnected)return;
   if(!p||p.vuoto){box.innerHTML=`<h4 class="aztit">L'azienda</h4>${descBase(t)}<div class="azmini azfatti"><div><span>Settore</span><b>${esc(nomeSet(t.s))}</b></div><div><span>Quotata su</span><b>${esc(t.l.map(nomeList).join(", "))}</b></div></div>`;return;}   // v7.7: mai vuota
   const f=(et,v)=>v?`<div><span>${et}</span><b>${v}</b></div>`:"";
   /* v9.510 (Ya: "non so cosa fa questa azienda") descrizione da Wikipedia in inglese: in italiano si apre gia' tradotta
      (campo "trad" preparato dal server); il pulsante mostra l'originale */
   const IT0=!!(p.desc&&p.desc.lingua!="it"&&p.desc.trad&&!(typeof EB_LANG!="undefined"&&EB_LANG=="en"));
   const dip=p.dipendenti?Number(p.dipendenti.n).toLocaleString(EB_LOC)+(p.dipendenti.anno?` <em>(${p.dipendenti.anno})</em>`:""):"";
   const acq=(p.acquisita_da||[])[0];
   /* v9.518 (Ya, 20/12/2026: "un ETF e' un paniere") per gli ETF la scheda parla del fondo: titolo, anno di quotazione
      e gestore al posto di "Fondata" e "Sede" */
   const FONDO=t.s=="ETF";
   box.innerHTML=`<h4 class="aztit">${FONDO?"Il fondo":"L'azienda"}</h4>
    ${!p.desc?descBase(t):""}${p.desc?`<p class="azdesc"><span class="dtesto">${esc(IT0?p.desc.trad:p.desc.testo)}</span>${p.desc.lingua!="it"?` <button type="button" class="trad" aria-pressed="${IT0?"true":"false"}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h9M8.5 3v2M6 5c.6 3.4 2.6 6 6 7.5M11 5c-.8 3.6-3.3 6.6-7 8M13 21l4.5-10L22 21M14.5 18h6"/></svg>${IT0?"Originale in inglese":"Traduci"}</button>`:""}</p>`:""}
    <div class="azmini azfatti">${f("Settore",esc(nomeSet(t.s)))}${f(FONDO?"Quotato dal":"Fondata",esc(FONDO?(p.fondata||""):annoFond(p)))}${FONDO?"":f("Sede",esc([p.sede,p.paese].filter(Boolean).join(", ")))}
     ${f((p.ceo||[]).length>1?"Amministratori delegati":"Amministratore delegato",esc((p.ceo||[]).join(", ")))}${f("Dipendenti",dip)}
     ${f("Quotata su",esc((p.borse||[]).join(", ")||t.l.map(nomeList).join(", ")))}${acq?f("Acquisita da",esc(acq.nome)+` <em>(${acq.anno})</em>`):""}
</div>
    ${(p.desc&&p.desc.url)||p.sito?`<p class="small azfonte">${[p.desc&&p.desc.url?`<a href="${esc(p.desc.url)}" target="_blank" rel="noopener">Leggi su Wikipedia</a>`:"",p.sito?`<a href="${esc(p.sito)}" target="_blank" rel="noopener">Sito ufficiale</a>`:""].filter(Boolean).join(" &middot; ")}</p>`:""}`;
   // v6.73: ISIN copiabile (per cercare il titolo nell'app del broker). v7.22: nella riga in alto accanto al settore
   const slot=document.querySelector(".azdett.on .azisin");
   if(slot&&p.isin)slot.innerHTML=`<button type="button" class="pisin" title="Copia l'ISIN da cercare nell'app del broker">ISIN <code>${esc(p.isin)}</code><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg></button>`;
   const bi=slot&&slot.querySelector(".pisin");if(bi)bi.onclick=async()=>{try{await navigator.clipboard.writeText(p.isin);}catch(e){}
    const c=bi.querySelector("code");bi.classList.add("ok");c.textContent="Copiato";setTimeout(()=>{bi.classList.remove("ok");c.textContent=p.isin;},1500);};
   /* v6.54c: "Traduci" al posto di "(da Wikipedia in inglese)": un tocco mostra l'italiano, un altro torna all'originale */
   const bt=box.querySelector(".trad"),dt=box.querySelector(".dtesto");
   if(bt)bt.onclick=()=>{const on=bt.getAttribute("aria-pressed")=="true",et=bt.lastChild;
    if(on){dt.textContent=p.desc.testo;et.textContent="Traduci";bt.setAttribute("aria-pressed","false");return;}
    const metti=it=>{if(!it){et.textContent="Traduzione non disponibile";setTimeout(()=>{et.textContent="Traduci";},2500);return;}
     dt.textContent=it;et.textContent="Originale in inglese";bt.setAttribute("aria-pressed","true");};
    if(p.desc.trad){metti(p.desc.trad);return;}
    et.textContent="Traduco\u2026";tradBrowser(p.desc).then(metti);};});}

 /* v6.54c: traduzione automatica nel browser (solo se il file non la contiene ancora). Prima Google (gratuito, senza
    chiave), poi MyMemory; risultato memorizzato sul dispositivo per non richiederlo a ogni apertura. */
 function tradBrowser(d){const k="ebTrad:"+d.url;let c=null;try{c=localStorage.getItem(k);}catch(e){}
  if(c)return Promise.resolve(c);
  const q=encodeURIComponent(d.testo);
  return fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=${d.lingua||"auto"}&tl=it&dt=t&q=${q}`).then(r=>r.json()).then(j=>j[0].map(x=>x[0]).join("").trim())
   .catch(()=>fetch(`https://api.mymemory.translated.net/get?langpair=${d.lingua||"en"}|it&q=${q}`).then(r=>r.json()).then(j=>(j.responseData||{}).translatedText||""))
   .catch(()=>"").then(it=>{if(it){try{localStorage.setItem(k,it);}catch(e){}}return it;});}

 function grafico(s,logar,val){if(s.length<2)return `<div class="small" style="padding:40px;text-align:center">Dati insufficienti.</div>`;
  const W=640,H=240,L=8,R=58,T=12,B=26,v=s.map(p=>p[1]),f=logar?Math.log:(z=>z),lo=f(Math.min(...v)),hi=f(Math.max(...v));
  const X=i=>L+i/(s.length-1)*(W-L-R),Y=z=>T+(hi-f(z))/(hi-lo||1)*(H-T-B);
  const path=s.map((p,i)=>(i?"L":"M")+X(i).toFixed(1)+" "+Y(p[1]).toFixed(1)).join("");
  const su=v[v.length-1]>=v[0],tick=[0,.25,.5,.75,1].map(k=>logar?Math.exp(lo+(hi-lo)*k):lo+(hi-lo)*k);
  const anni=[];let ult="";s.forEach((p,i)=>{const k=logar?p[0].slice(0,4):p[0].slice(0,7);if(k!=ult&&(logar?+k%5==0:+p[0].slice(5,7)%3==1)&&i>0)anni.push([i,logar?k:p[0].slice(5,7)+"/"+p[0].slice(2,4)]);ult=k;});
  return `<svg viewBox="0 0 ${W} ${H}" class="azsvg ${su?"su":"giu"}" preserveAspectRatio="none">
   <defs><linearGradient id="azgr" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".28"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>
   ${tick.map(z=>`<line x1="${L}" x2="${W-R}" y1="${Y(z)}" y2="${Y(z)}" class="pgr"/><text x="${W-R+6}" y="${Y(z)+4}" class="pax">${Number(z).toLocaleString(EB_LOC,{maximumFractionDigits:z<10?2:0})}</text>`).join("")}
   ${anni.map(a=>`<text x="${X(a[0])}" y="${H-7}" text-anchor="middle" class="pax">${a[1]}</text>`).join("")}
   <path d="${path}L${X(s.length-1)} ${H-B}L${L} ${H-B}Z" fill="url(#azgr)"/><path d="${path}" class="azlin"/>
   <line class="pcur" x1="0" x2="0" y1="${T}" y2="${H-B}" style="display:none"/><circle class="pcurp" r="4" style="display:none"/></svg><div class="ptip" hidden></div>`;}

 // --- v9.270 CANDELE e SEGNI E (Ya, 06/12/2026: "voglio vedere le candele, e le E dei conti come su TradingView").
 // candele(s, cd, sett): s = [[data, chiusura rettificata]], cd = [[data, massimo/c, minimo/c, apertura/c]] (azioni.py,
 //   rapporti sulla chiusura NON rettificata: moltiplicati per la chiusura rettificata danno la candela rettificata).
 //   -> [[data, chiusura, apertura, massimo, minimo]]; sett = settimanali (apertura del primo giorno, chiusura dell'ultimo).
 //   null se meno dell'80% dei giorni ha la candela (si resta sulla linea).
 function candele(s,cd,sett){if(!cd||!cd.length||s.length<20)return null;const m=new Map(cd.map(r=>[r[0],r]));
  let ok=0;const g=s.map(p=>{const r=m.get(p[0]),c=p[1];if(r)ok++;return r?[p[0],c,c*r[3],c*r[1],c*r[2]]:[p[0],c,c,c,c];});
  if(ok<s.length*.8)return null;if(!sett)return g;
  const out=[];let w=null,k="";
  g.forEach(r=>{const d=new Date(r[0]+"T12:00:00Z"),lun=new Date(d-((d.getUTCDay()+6)%7)*864e5).toISOString().slice(0,10);
   if(lun!=k){if(w)out.push(w);k=lun;w=[r[0],r[1],r[2],r[3],r[4]];}else{w[0]=r[0];w[1]=r[1];w[3]=Math.max(w[3],r[3]);w[4]=Math.min(w[4],r[4]);}});
  if(w)out.push(w);return out;}
 // eventiE(cs, u, sett): uscite dei conti dentro il grafico + la prossima (entro 100 giorni) a destra dell'ultima candela.
 //   -> {l: [{i, tipo "su"|"giu"|"pari"|"pros", o}], extra: candele vuote a destra per la prossima}
 function eventiE(cs,u,sett){const l=[],d0=cs[0][0],dN=cs[cs.length-1][0];
  (u.u||[]).forEach(o=>{if(!o.d||o.d<d0||o.d>dN)return;const i=cs.findIndex(r=>r[0]>=o.d);if(i<0)return;
   l.push({i,tipo:o.sorp==null?"pari":o.sorp>0?"su":o.sorp<0?"giu":"pari",o});});
  let extra=0;const P=u.p;
  if(P&&P.d>dN){const gg=(new Date(P.d+"T12:00:00Z")-new Date(dN+"T12:00:00Z"))/864e5;
   if(gg<=100){extra=Math.max(1,sett?Math.ceil(gg/7):Math.round(gg*5/7));l.push({i:cs.length-1+extra,tipo:"pros",o:P});}}
  return {l,extra};}
 function graficoC(cs,val,ev,sett){const W=640,H=240,L=8,R=58,T=12,B=26,BE=ev&&ev.l.length?20:0,N=cs.length-1+((ev&&ev.extra)||0);
  const lo=Math.min(...cs.map(r=>r[4])),hi=Math.max(...cs.map(r=>r[3])),pad=(hi-lo)*.04||1,a=lo-pad,b=hi+pad;
  const X=i=>L+(i+.5)/(N+1)*(W-L-R),Y=z=>T+(b-z)/(b-a)*(H-T-B-BE),cw=Math.max(.8,(W-L-R)/(N+1)*.62);
  const tick=[0,.25,.5,.75,1].map(k=>a+(b-a)*k),su=cs[cs.length-1][1]>=cs[0][1];
  const mesi=[];let ult="";cs.forEach((r,i)=>{const k=r[0].slice(0,7);if(k!=ult&&i>0&&(sett?+r[0].slice(5,7)%3==1:true))mesi.push([i,r[0].slice(5,7)+"/"+r[0].slice(2,4)]);ult=k;});
  const passo=Math.ceil(mesi.length/7),mm=mesi.filter((x,j)=>j%passo==0);
  const corpo=cs.linea?`<path class="azlin" d="${cs.map((r,i)=>(i?"L":"M")+X(i).toFixed(1)+" "+Y(r[1]).toFixed(1)).join("")}"/>`:cs.map((r,i)=>{const x=X(i),up=r[1]>=r[2],y1=Y(Math.max(r[1],r[2])),y2=Y(Math.min(r[1],r[2]));
   return `<g class="${up?"azc-u":"azc-d"}"><line x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${Y(r[3]).toFixed(1)}" y2="${Y(r[4]).toFixed(1)}"/><rect x="${(x-cw/2).toFixed(1)}" y="${y1.toFixed(1)}" width="${cw.toFixed(1)}" height="${Math.max(.8,y2-y1).toFixed(1)}"/></g>`;}).join("");
  // segni E in HTML sopra l'SVG (l'SVG si deforma in larghezza: un cerchio diventerebbe un'ellisse); linea guida nell'SVG
  const yE=H-B-9,righeE=ev?ev.l.map(e=>`<line class="aze-g aze-g-${e.tipo}" x1="${X(e.i).toFixed(1)}" x2="${X(e.i).toFixed(1)}" y1="${T}" y2="${yE-9}"/>`).join(""):"",
   segni=ev?`<div class="aze-w">${ev.l.map((e,j)=>`<button type="button" class="aze aze-${e.tipo}" data-e="${j}" style="left:${(X(e.i)/W*100).toFixed(2)}%;top:${yE}px" aria-label="${e.tipo=="pros"?"Prossimi conti":"Conti"} ${gg(e.o.d)}">E</button>`).join("")}</div>`:"";
  return `<svg viewBox="0 0 ${W} ${H}" class="azsvg azcand ${su?"su":"giu"}" preserveAspectRatio="none" data-n="${N}">
   ${tick.map(z=>`<line x1="${L}" x2="${W-R}" y1="${Y(z)}" y2="${Y(z)}" class="pgr"/><text x="${W-R+6}" y="${Y(z)+4}" class="pax">${Number(z).toLocaleString(EB_LOC,{maximumFractionDigits:z<10?2:0})}</text>`).join("")}
   ${mm.map(x=>`<text x="${X(x[0])}" y="${H-7}" text-anchor="middle" class="pax">${x[1]}</text>`).join("")}
   ${corpo}${righeE}<line class="pcur" x1="0" x2="0" y1="${T}" y2="${H-B}" style="display:none"/></svg>${segni}<div class="ptip" hidden></div>`;}
 function tooltipC(box,cs,val,ev,sett){const svg=box&&box.querySelector("svg");if(!svg)return;const tip=box.querySelector(".ptip"),lin=svg.querySelector(".pcur");
  const W=640,L=8,R=58,N=+svg.dataset.n||cs.length-1,X=i=>L+(i+.5)/(N+1)*(W-L-R),f=v=>prezzo(v,val);
  const mostra=(html,cx,r)=>{tip.hidden=false;tip.innerHTML=html;tip.style.left=Math.min(r.width-200,Math.max(0,cx+12))+"px";};
  const testoE=e=>{const o=e.o;if(e.tipo=="pros")return `<b>Prossimi conti ${gg(o.d)}</b>${o.quando&&QUANDO[o.quando]?" &middot; "+QUANDO[o.quando]:""}<br>stima utile per azione ${o.st!=null?fx(o.st,2):"n/d"}`;
   return `<b>Conti del ${gg(o.d)}</b>${o.per?" &middot; "+esc(trim(o.per)):""}<br>stima ${o.st!=null?fx(o.st,2):"n/d"} &middot; effettivo ${o.ef!=null?fx(o.ef,2):"n/d"}${o.sorp!=null?` &middot; <span class="${o.sorp>=0?"up":"down"}">sorpresa ${o.sorp>0?"+":""}${fx(o.sorp,1)}%</span>`:""}`;};
  let fissoE=null;
  svg.addEventListener("mousemove",e=>{if(fissoE!=null)return;const r=svg.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*W,i=Math.round((x-L)/(W-L-R)*(N+1)-.5);
   if(i<0||i>=cs.length){lin.style.display="none";tip.hidden=true;return;}const q=cs[i],xx=X(i);
   lin.setAttribute("x1",xx);lin.setAttribute("x2",xx);lin.style.display="";
   mostra(cs.linea?`<b>${gg(q[0])}</b> ${f(q[1])} <span>(${q[1]>=cs[0][1]?"+":""}${fx((q[1]/cs[0][1]-1)*100,1)}%)</span>`
    :`<b>${sett?"settimana al "+gg(q[0]):gg(q[0])}</b> ${f(q[1])} <span>(${q[1]>=q[2]?"+":""}${fx((q[1]/q[2]-1)*100,2)}%)</span><br><small>apertura ${f(q[2])} &middot; massimo ${f(q[3])} &middot; minimo ${f(q[4])}</small>`,e.clientX-r.left,r);});
  svg.addEventListener("mouseleave",()=>{if(fissoE!=null)return;lin.style.display="none";tip.hidden=true;});
  // tocco o clic su una E: dettaglio dei conti (resta aperto finche' non si tocca altrove)
  if(ev)box.querySelectorAll(".aze").forEach(g=>{g.addEventListener("click",z=>{z.stopPropagation();const e=ev.l[+g.dataset.e],r=svg.getBoundingClientRect();fissoE=+g.dataset.e;lin.style.display="none";
    mostra(testoE(e),X(e.i)/W*r.width,r);});});
  box.addEventListener("click",z=>{if(fissoE!=null&&!z.target.closest(".aze")){fissoE=null;tip.hidden=true;}});}

 function tooltip(box,s,val,mensile,base){const lab=typeof mensile=="function"?mensile:null,b0=base||(s[0]&&s[0][1]);   /* v7.26 etichetta e base per l'intraday */const svg=box&&box.querySelector("svg");if(!svg||s.length<2)return;const tip=box.querySelector(".ptip"),lin=svg.querySelector(".pcur"),pt=svg.querySelector(".pcurp");
  const W=640,L=8,R=58;
  svg.addEventListener("mousemove",e=>{const r=svg.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*W,i=Math.max(0,Math.min(s.length-1,Math.round((x-L)/(W-L-R)*(s.length-1))));
   const X=L+i/(s.length-1)*(W-L-R);
   const path=svg.querySelector(".azlin").getAttribute("d").split(/[ML]/).filter(Boolean)[i].trim().split(" ");
   lin.setAttribute("x1",X);lin.setAttribute("x2",X);lin.style.display="";pt.setAttribute("cx",path[0]);pt.setAttribute("cy",path[1]);pt.style.display="";
   tip.hidden=false;tip.innerHTML=`<b>${lab?lab(i):mensile?fd(s[i][0].slice(0,7)):gg(s[i][0])}</b> ${prezzo(s[i][1],val)} <span>(${(s[i][1]/b0-1)>0?"+":""}${fx((s[i][1]/b0-1)*100,lab?2:1)}%)</span>`;
   tip.style.left=Math.min(r.width-190,Math.max(0,e.clientX-r.left+12))+"px";});
  svg.addEventListener("mouseleave",()=>{lin.style.display="none";pt.style.display="none";tip.hidden=true;});}
})();}catch(e){fail('Azioni','azioni',e);}
