/* 34_quadro.js - v7.21 QUADRO ECONOMICO nella Dashboard (solo informativo, NON un segnale operativo)
   Dati: D.economie da cot_radar/economie.py = {economie:[{id, nome, regime, cresce, sale, tipo_infl, mese, cli, cli3,
   infl, infl6, disoc, sahm, allarme, valuta, curva (solo USA)}], storico:{fase:{sp|tr|oro:[media annua %, mesi]}}}
   + ../azioni/top.json "economie" (azioni.py economie_borsa): per USA, Eurozona e Giappone i settori di borsa
   (titoli in trend rialzista e punteggio medio) e gli indici.
   FLUSSO: una fila di card con la bandiera (una fase per economia) -> clic -> dettaglio sotto: mappa delle 4 fasi,
   indicatori, ciambelle dei settori (% di titoli in trend), indici e ciambelle COT di valuta e mercati collegati.
   Spiegazioni solo nelle (i). Senza dati la sezione non compare. */
try{(function(){
 const el=$("quadro");if(!el)return;
 const E=D.economie;
 if(!E||!E.economie||!E.economie.length){el.innerHTML="";return;}
 const MESI=["gennaio","febbraio","marzo","aprile","maggio","giugno","luglio","agosto","settembre","ottobre","novembre","dicembre"];
 const meseIt=m=>m?MESI[+m.slice(5,7)-1]+" "+m.slice(0,4):"";
 const pc=(v,d=1)=>{v=ebZ(v,d);return v==null?"n/d":(v>0?"+":"")+fx(v,d)+"%";};
 // le 4 fasi: frase breve, classe colore, nome internazionale ("Investment Clock")
 // v9.107 (Ya, 30/11/2026: "etichette basilari, per chiunque") il 4o elemento e' la MICRO-ETICHETTA dentro il riquadro della mappa
 const FASI={Ripresa:["cresce, inflazione in calo","qe-esp","Recovery","Economia in crescita, inflazione in calo o stabile"],Espansione:["cresce, inflazione in salita","qe-rec","Overheat","Economia in crescita, inflazione in salita"],
             Rallentamento:["rallenta, inflazione sotto il 3%","qe-sta","Reflation","Economia che frena, inflazione sotto il 3%"],Stagflazione:["rallenta, inflazione dal 3% in su","qe-sur","Stagflation","Economia che frena, inflazione dal 3% in su"]};
 // v9.375 la regola di Sahm e' verificata come segnale di recessione solo sugli USA: per le altre economie l'avviso
 //   dice quello che misura ("Allarme disoccupazione")
 const ALL=x=>x.id=="usa"?"Allarme recessione":"Allarme disoccupazione";
 const ORD=["Ripresa","Espansione","Rallentamento","Stagflazione"];   // v9.68 "Rallentamento" si chiamava "Recessione"           // in alto: crescita su; a destra: inflazione su
 // mercati collegati a ogni economia (punteggio COT della Dashboard: D.assets[chiave].score da -100 a +100)
 const COLLEGATI={usa:["DXY","SP500","US10Y"],eur:["EUR","EAFE"],jpn:["JPY"],gbr:["GBP"],aus:["AUD","COPPER","GOLD"],can:["CAD","WTI"]};
 const NOMI={DXY:"Indice del dollaro",SP500:"S&P 500",US10Y:"Treasury 10 anni",EUR:"Euro",EAFE:"Azioni Europa e Asia",JPY:"Yen",
             GBP:"Sterlina",AUD:"Dollaro australiano",COPPER:"Rame",GOLD:"Oro",CAD:"Dollaro canadese",WTI:"Petrolio WTI"};
 // BANDIERE (SVG semplificati, 3:2)
 const BAND={
  usa:`<rect width="30" height="20" fill="#fff"/>${[0,2,4,6,8,10,12].map(i=>`<rect y="${i*20/13}" width="30" height="${20/13}" fill="#b22234"/>`).join("")}<rect width="13" height="${20*7/13}" fill="#3c3b6e"/>${[[2.5,2],[6.5,2],[10.5,2],[4.5,4.5],[8.5,4.5],[2.5,7],[6.5,7],[10.5,7],[4.5,9.5],[8.5,9.5]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r=".7" fill="#fff"/>`).join("")}`,
  eur:`<rect width="30" height="20" fill="#003399"/>${Array.from({length:12},(_,i)=>{const a=i*Math.PI/6;return `<circle cx="${(15+6*Math.sin(a)).toFixed(2)}" cy="${(10-6*Math.cos(a)).toFixed(2)}" r="1" fill="#ffcc00"/>`;}).join("")}`,
  jpn:`<rect width="30" height="20" fill="#fff"/><circle cx="15" cy="10" r="6" fill="#bc002d"/>`,
  gbr:`<rect width="30" height="20" fill="#012169"/><path d="M0 0L30 20M30 0L0 20" stroke="#fff" stroke-width="4"/><path d="M0 0L30 20M30 0L0 20" stroke="#c8102e" stroke-width="1.5"/><path d="M15 0V20M0 10H30" stroke="#fff" stroke-width="6"/><path d="M15 0V20M0 10H30" stroke="#c8102e" stroke-width="3.4"/>`,
  aus:`<rect width="30" height="20" fill="#012169"/><path d="M0 0L15 10M15 0L0 10" stroke="#fff" stroke-width="2"/><path d="M7.5 0V10M0 5H15" stroke="#fff" stroke-width="3"/><path d="M7.5 0V10M0 5H15" stroke="#c8102e" stroke-width="1.6"/>${[[7.5,15,1.6],[22.5,4,1],[19,9,1],[26,8.5,1],[22.5,16,1],[24,12,.6]].map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/>`).join("")}`,
  can:`<rect width="30" height="20" fill="#fff"/><rect width="7.5" height="20" fill="#d52b1e"/><rect x="22.5" width="7.5" height="20" fill="#d52b1e"/><path d="M15 4l1.2 2.4 1.6-.6-.4 3 2-1.4.3 1.4 1.6-.3-1 2.2.8.6-3.4 2.4.3 1.2H15.6V16h-1.2v-1.8h-2.4l.3-1.2-3.4-2.4.8-.6-1-2.2 1.6.3.3-1.4 2 1.4-.4-3 1.6.6z" fill="#d52b1e"/>`};
 const bandiera=id=>`<svg class="qe-flag" viewBox="0 0 30 20" aria-hidden="true">${BAND[id]||""}</svg>`;window.ebBandiera=bandiera;   // v9.588 anche per la nuova Dashboard (35_dashboard.js)
 // freccia di tendenza. tipo: "bene" = salire e' una buona notizia, "male" = cattiva, "neu" = solo direzione
 // v7.64 freccia SEMPRE coerente con la fase: il verso viene dal calcolo del server ("dir" = cresce/sale) quando c'e';
 //  se la variazione e' minima (sotto 0,05) la freccia resta nel suo verso ma GRIGIA ("lieve"): prima compariva "=",
 //  che contraddiceva la fase (es. Giappone "Stagflazione" = crescita in calo, ma freccia "stabile").
 const fr=(ora,prima,tipo,dir)=>{if(ora==null||prima==null)return `<i class="qe-fr flat" title="Dato non disponibile">&#9654;</i>`;
  const su=dir==null?ora>prima:!!dir,lieve=Math.abs(ora-prima)<0.05;
  if(dir==null&&lieve)return `<i class="qe-fr flat" title="Stabile">&#9654;</i>`;
  // v8.99 regola di Ya (23/11/2026): una freccia GRIGIA non punta mai in alto o in basso (sembrerebbe un errore di
  //   colore), ma A DESTRA, per dare il senso di neutralita'. Quindi: variazione minima -> grigia orizzontale;
  //   verso netto -> verde o rossa, in alto o in basso. Il verso fine resta nel fumetto ("In lieve discesa").
  if(lieve||tipo=="neu")return `<i class="qe-fr flat" title="${lieve?(su?"Stabile, in lieve salita":"Stabile, in lieve discesa"):(su?"In salita":"In discesa")}">&#9654;</i>`;
  const cl=(tipo=="bene")==su?"up":"down";
  return `<i class="qe-fr ${cl}" title="${su?"In salita":"In discesa"}">${su?"&#9650;":"&#9660;"}</i>`;};
 // CIAMBELLA: v da 0 a 100 (riempimento), colore per soglie (>=60 verde, 40-60 giallo, sotto rosso) o forzato
 const ciambella=(v,testo,cl)=>{const C=2*Math.PI*20,p=Math.max(0,Math.min(100,v||0));
  const c=cl||(p>=60?"up":p>=40?"mid":"down");
  return `<svg class="qe-don ${c}" viewBox="0 0 50 50" aria-hidden="true"><circle cx="25" cy="25" r="20" class="bg"/><circle cx="25" cy="25" r="20" class="fg" stroke-dasharray="${(C*p/100).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 25 25)"/><text x="25" y="29" text-anchor="middle">${testo}</text></svg>`;};
 const info=(t,cl="")=>`<details class="info ${cl}"><summary title="Come si legge" aria-label="Come si legge">i</summary><div>${t}</div></details>`;
 const st=E.storico,cel=x=>x?`<td class="num ${x[0]>=0?"up":"down"}">${pc(x[0])}</td>`:`<td class="num">n/d</td>`;
 const tab=st?`<table class="qe-tab"><tr><th>Fase</th><th class="num">S&amp;P 500</th><th class="num">Treasury</th><th class="num">Oro</th></tr>${ORD.filter(r=>st[r]).map(r=>`<tr><td>${r}</td>${cel(st[r].sp)}${cel(st[r].tr)}${cel(st[r].oro)}</tr>`).join("")}</table>`:"";
 const infoSez=info(`<b>Crescita</b>: in salita se l'anticipatore OCSE supera di almeno 0,1 punti il dato di 3 mesi prima. USA, Eurozona, Regno Unito e Canada: decide la maggioranza di 3 indicatori (anticipatore OCSE, produzione industriale, vendite al dettaglio o PIL mensile). <b>Inflazione</b>: in salita se supera di 0,3 punti il dato di 6 mesi prima.<br>
   <b>Ripresa</b>: crescita in salita, inflazione in calo o stabile sotto il 3%. <b>Espansione</b>: crescita in salita, inflazione in salita o stabile dal 3%. <b>Rallentamento</b>: crescita in calo, inflazione sotto il 3%. <b>Stagflazione</b>: crescita in calo, inflazione dal 3% in su.<br>
   <b>Allarme recessione</b> (USA) e <b>Allarme disoccupazione</b>: disoccupazione salita di 0,5 punti dal minimo dell'ultimo anno (regola di Sahm, verificata sulle recessioni USA).<br>
   <b>PIL stimato</b> (USA): crescita del trimestre in corso stimata in tempo reale (GDPNow, Fed di Atlanta).<br>
   ${tab?`<b>USA, com'&egrave; andata</b>: rendimento medio annuo del mese dopo, per fase.${tab}`:""}
   Le fasi non entrano nei punteggi.`,"qe-is");
 // v7.40 CICLO DEL DEBITO (solo USA): E.debito da cot_radar/debito.py = {fase, da, debito, deb3, deb1, rata, rata_media,
 //   reale, fed, infl, spread, stress, storia:[[trimestre, indice fase]], storico:{fase:[media annua %, trimestri, % positivi]}}
 //   Riga con le 5 fasi in ordine (v7.64: quella di oggi ha un bordo al neon che gira e una freccina sopra, senza "oggi";
 //   si sposta da sola quando cambia la fase calcolata dal server), 4 riquadri di dati e la striscia degli ultimi 15 anni.
 const CD=["Espansione","Bolla","Picco","Crisi","Riduzione del debito"],CDC=["cd-e","cd-b","cd-p","cd-c","cd-r"];
 const CDF=["il debito cresce in linea con il reddito","il debito cresce pi&ugrave; del reddito","la Fed stringe: curva piatta o invertita",
            "il credito &egrave; sotto stress","il debito scende rispetto al reddito"];
 const trimIt=q=>q?`${["1&deg;","2&deg;","3&deg;","4&deg;"][+q.slice(6)-1]} trim. ${q.slice(0,4)}`:"";
 function debitoHTML(){const d=E.debito;if(!d||!d.fase)return "";
  const k=CD.indexOf(d.fase),seg=(v,u="")=>(v>0?"+":"")+fx(v,1)+u;
  const t=d.storico,tabD=t?`<table class="qe-tab"><tr><th>Fase</th><th class="num">S&amp;P 500</th><th class="num">Positivi</th><th class="num">Trimestri</th></tr>${CD.filter(f=>t[f]).map(f=>`<tr><td>${f}</td><td class="num ${t[f][0]>=0?"up":"down"}">${pc(t[f][0])}</td><td class="num">${t[f][2]}%</td><td class="num">${t[f][1]}</td></tr>`).join("")}</table>`:"";
  const tile=(n,v,s)=>`<div class="qe-i"><small>${n}</small><b>${v}</b><span>${s}</span></div>`;
  const tiles=[tile("Debito privato / PIL",fx(d.debito,0)+"%",`${seg(d.deb3)} punti in 3 anni &middot; ${seg(d.deb1)} in 1 anno`),
   d.rata!=null?tile("Rata delle famiglie",fx(d.rata,1)+"%",`del reddito &middot; media dal ${d.rata_dal} ${fx(d.rata_media,1)}%`):"",
   tile("Tasso reale della Fed",seg(d.reale,"%"),`tasso ${fx(d.fed,2)}% meno inflazione ${fx(d.infl,1)}%`),
   tile("Spread aziende Baa",fx(d.spread,2),d.stress?`<em class="qe-ti down">credito sotto stress</em>`:"credito calmo &middot; stress sopra 3,5")].join("");
  const str=(d.storia||[]),striscia=str.length>8?`<div class="cd-str" role="img" aria-label="Fasi degli ultimi ${Math.round(str.length/4)} anni">${str.map(s=>`<i class="${CDC[s[1]]}" title="${trimIt(s[0]).replace(/&deg;/g,"°")}: ${CD[s[1]]}"></i>`).join("")}</div>
    <div class="cd-anni"><span>${str[0][0].slice(0,4)}</span><span>${str[Math.floor(str.length/2)][0].slice(0,4)}</span><span>oggi</span></div>`:"";
  return `<div class="qe-sez"><div class="qe-st"><h4>Ciclo del debito</h4>${info(`Dal modello di Ray Dalio: il debito si muove in <b>5 fasi</b> che si leggono dai dati. Regole fisse, in quest'ordine:<br>
    <b>Crisi</b>: spread delle obbligazioni aziendali Baa sopra 3,5 punti, o salito di oltre 0,6 in 6 mesi.<br>
    <b>Picco</b>: curva 10-2 anni sotto 0,25 con tasso reale della Fed positivo (o Fed salita di oltre 1,5 punti in un anno).<br>
    <b>Riduzione del debito</b>: debito di famiglie e aziende sul PIL pi&ugrave; basso di un anno prima.<br>
    <b>Bolla</b>: debito sul PIL salito di oltre 5 punti in 3 anni e di oltre 1 nell'ultimo anno.<br>
    <b>Espansione</b>: tutti gli altri casi.<br><br>
    Il debito esce ogni 3 mesi con circa 10 settimane di ritardo (ultimo: ${trimIt(d.trimestre)}); tassi e spread sono di questo trimestre.<br><br>
    ${tabD?`<b>Com'&egrave; andata dal ${d.storico_dal}</b>: rendimento medio annuo dell'S&amp;P 500 nel trimestre dopo, quota di trimestri positivi e numero di casi.${tabD}`:""}
    <b>Non entra nei punteggi</b>: le differenze tra le fasi sono piccole rispetto ai casi contati e il rendimento medio &egrave; positivo in tutte. I portafogli seguono il filtro di trend sui prezzi.`)}
    <span class="cd-da">${d.fase} dal ${trimIt(d.da)}</span></div>
   <div class="cd-fasi" role="img" aria-label="Fase del ciclo del debito: ${d.fase}">${CD.map((f,i)=>`<div class="cd-f ${CDC[i]}${i==k?" on":""}"><b>${f}</b>${i==k?'<i class="cd-fr" aria-hidden="true">&#9660;</i>':""}</div>`).join("")}</div>
   <p class="cd-frase"><b class="${CDC[k]}">${d.fase}</b>: ${CDF[k]}.</p>
   <div class="qe-ind cd-ind">${tiles}</div>${striscia}</div>`;}
 // v9.586 AMBIENTE DI MERCATO (solo USA, al posto della "Modalita' di mercato": leggevano entrambe il trend dell'S&P 500).
 //   E.ambiente da cot_radar/ambiente.py = {stato, punti, da, conf, prima, attesa, n, voci:{misura:+1/0/-1}, val, freq:[%,%,%],
 //   g:{dal, p:[prezzo di ogni settimana], s:"0..2" (stato di ogni settimana)}}. Dall'alto: i 3 stati con la loro
 //   percentuale (oggi acceso), il grafico dell'S&P 500 colorato per stato, le 7 misure. Nessun numero gia' presente altrove.
 const AM=["SFAVOREVOLE","NEUTRO","FAVOREVOLE"],AMN=["Sfavorevole","Neutro","Favorevole"],AMC=["am-s","am-n","am-f"];
 const ggm=d=>`${d.slice(8,10)}/${d.slice(5,7)}/${d.slice(0,4)}`;
 function ambienteHTML(){const m=E.ambiente;if(!m||!m.stato)return "";
  const k=AM.indexOf(m.stato),v=m.voci||{},z=m.val||{},tre=(x,a,b,c)=>x>0?a:x<0?c:b,sg=x=>(x>0?"+":"")+fx(x,1)+"%";
  // testo di ogni misura: cosa si vede oggi, in poche parole
  const R=[["trend","Trend dell'S&amp;P 500",tre(v.trend,"media a 50 giorni sopra quella a 200","","media a 50 giorni sotto quella a 200")],
   ["prezzo_tassi","Prezzo e tassi a 3 mesi",`${z.sopra12?"prezzo sopra la media a 12 mesi":"prezzo sotto la media a 12 mesi"}, ${tre(z.tassi,"tassi in aumento","tassi stabili","tassi in calo")}`],
   ["credito","Rendimento delle obbligazioni aziendali",z.credito==null?"":`${sg(z.credito)} in 6 mesi`],
   ["tasso10","Treasury 10 anni",tre(v.tasso10,"sotto la sua tendenza","in linea con la sua tendenza","sopra la sua tendenza")],
   ["materie","Materie prime",z.materie==null?"":`${sg(z.materie)} in un anno`],
   ["finanziari","Titoli finanziari",tre(v.finanziari,"sopra la media a 200 giorni","vicini alla media a 200 giorni","sotto la media a 200 giorni")],
   ["vix","Volatilit&agrave; attesa (VIX)",tre(v.vix,"alta rispetto all'ultimo anno","nella norma dell'ultimo anno","bassa rispetto all'ultimo anno")]]
   .filter(r=>v[r[0]]!=null);
  const righe=R.map(r=>{const c=v[r[0]]+1;return `<div class="am-r ${AMC[c]}"><i title="${AMN[c]}"></i><b>${r[1]}</b><span>${r[2]}</span></div>`;}).join("");
  const nuovo=m.prima&&(Date.now()-new Date(m.conf+"T12:00:00"))/864e5<=14?`<span class="stnuovo" title="Prima: ${AMN[AM.indexOf(m.prima)]}"><i></i>Nuovo dal ${ggm(m.da).slice(0,5)}</span>`:"";
  const attesa=m.attesa?`<p class="stattesa">Oggi ${AMN[AM.indexOf(m.attesa.stato)].toLowerCase()} da ${m.attesa.giorni} ${m.attesa.giorni==1?"giorno":"giorni"} di borsa: l'ambiente cambia dopo ${m.n||7} di fila.</p>`:"";
  return `<div class="qe-sez am"><div class="qe-st"><h4>Ambiente di mercato</h4>${info(`<b>Cos'&egrave;</b>: sette misure su prezzo, tassi, credito, materie prime e volatilit&agrave;, sommate in un solo stato. Il trend vale doppio.<br>
    <b>A cosa serve</b>: dice quanto &egrave; probabile un drawdown ampio dell'S&amp;P 500, non dove andr&agrave; il prezzo.<br>
    <b>Percentuali</b>: quante volte, dal 1973, l'S&amp;P 500 ha perso oltre il 10% nei 3 mesi dopo.<br>
    <b>Limite</b>: gli shock improvvisi, come marzo 2020, non si vedono in anticipo.<br>
    Uno stato nuovo vale dopo ${m.n||7} giorni di borsa di fila.`)}
    ${nuovo}<span class="cd-da">${AMN[k]} dal ${ggm(m.da)}</span></div>
   <div class="cd-fasi am-fasi" role="img" aria-label="Ambiente di mercato: ${AMN[k]}">${AMN.map((n,i)=>`<div class="cd-f ${AMC[i]}${i==k?" on":""}"><b>${n}</b><strong>${m.freq[i]}%</strong>${i==k?'<i class="cd-fr" aria-hidden="true">&#9660;</i>':""}</div>`).join("")}</div>
   <p class="am-l">Probabilit&agrave; di un drawdown oltre il 10% nei 3 mesi dopo</p>${attesa}${amGraf(m.g)}<div class="am-v">${righe}</div></div>`;}
 // grafico: una linea per ogni tratto con lo stesso stato, sfondo tenue dello stesso colore; si adatta alla larghezza
 function amGraf(g){if(!g||!g.p||g.p.length<20)return "";
  const n=g.p.length-1,H=100,l=g.p.map(Math.log),mn=Math.min(...l),mx=Math.max(...l),Y=v=>(H-5-(v-mn)/((mx-mn)||1)*(H-10)).toFixed(2);
  let h="";for(let i=0;i<n;){const c=g.s[i+1];let j=i+1;while(j<n&&g.s[j+1]==c)j++;   // tratto i..j nel colore della settimana di arrivo
   h+=`<g class="${AMC[+c]}"><rect x="${i}" y="0" width="${j-i}" height="${H}"/><polyline points="${l.slice(i,j+1).map((v,q)=>`${i+q},${Y(v)}`).join(" ")}"/></g>`;i=j;}
  const t0=new Date(g.dal+"T12:00:00Z"),a0=+g.dal.slice(0,4),anni=[];
  for(let a=a0+(g.dal.slice(5)>"01-10"?1:0);;a+=2){const x=(Date.UTC(a,0,4)-t0)/6048e5/n*100;if(x>97)break;anni.push(`<span style="${x>88&&innerWidth<600||x>95?"right:0":`left:${Math.max(0,x).toFixed(1)}%`}">${a}</span>`);}
  return `<div class="am-g"><div class="am-gt"><span>S&amp;P 500</span><b class="am-let" aria-live="polite"></b></div><div class="am-gb"><svg viewBox="0 0 ${n} ${H}" preserveAspectRatio="none" aria-hidden="true">${h}</svg><i class="am-cur" hidden></i></div><div class="am-a">${anni.join("")}</div></div>`;}
 // lettura sul grafico: passando il mouse o il dito compaiono settimana, prezzo e stato (un solo ascoltatore per tutta la sezione)
 function amLeggi(e){const b=e.target.closest&&e.target.closest(".am-gb"),g=E.ambiente&&E.ambiente.g;if(!b||!g)return;
  const r=b.getBoundingClientRect(),n=g.p.length-1,i=Math.max(0,Math.min(n,Math.round((e.clientX-r.left)/r.width*n))),d=new Date(Date.parse(g.dal+"T12:00:00Z")+i*6048e5).toISOString().slice(0,10);
  const c=b.querySelector(".am-cur"),t=b.parentElement.querySelector(".am-let");c.hidden=false;c.style.left=i/n*100+"%";
  t.className="am-let "+AMC[+g.s[i]];t.textContent=`${ggm(d)} · ${g.p[i].toLocaleString(EB_LOC,{useGrouping:"always"})} · ${T(AMN[+g.s[i]])}`;}
 el.addEventListener("pointermove",amLeggi);el.addEventListener("pointerdown",amLeggi);
 el.addEventListener("pointerout",e=>{const b=e.target.closest&&e.target.closest(".am-gb");if(b&&!b.contains(e.relatedTarget)){b.querySelector(".am-cur").hidden=true;b.parentElement.querySelector(".am-let").textContent="";}});
 // v7.22d: il dettaglio (mappa, indicatori, ciambelle) si apre SOLO al click su una card; un secondo click lo chiude
 let sel=null;
 let borsa=null;                                           // top.json "economie": arriva dopo, se c'e'
 // v9.67 PROVENIENZA della fase (registro unico dei cambi di stato, cot_radar/stati.py -> D.stati): accanto alla fase
 //   "prima Stagflazione" (al passaggio del mouse: da quando). Solo se la fase confermata del registro e' quella mostrata.
 const prima=x=>{const s=D.stati&&D.stati.stati&&D.stati.stati["ciclo:"+x.id];if(!s||!s.prima||s.stato!=x.regime)return `<small class="qe-da"></small>`;   // v9.69 riga vuota: su telefono tutte le card restano alte uguali
  const d=s.dal||"";return `<small class="qe-da" title="${T("Fase confermata dal")} ${d.slice(8,10)}/${d.slice(5,7)}/${d.slice(0,4)}">${T("era")} ${esc(T(s.prima))}</small>`;};   /* v9.464 "era" al posto di "prima": stato precedente, senza equivoci */
 // v9.72 MESE DEL DATO accanto a ogni numero ("ott", "set"): i dati macro escono con ritardo e non tutti insieme;
 //   cosi' si vede che e' l'ultimo pubblicato dalla fonte, non un dato fermo. Nel dettaglio il mese e' con l'anno.
 const MS=["gen","feb","mar","apr","mag","giu","lug","ago","set","ott","nov","dic"];
 const ms=m=>m?`<em class="qe-me">${T(MS[+m.slice(5,7)-1]||"")}</em>`:"",msa=m=>m?`${T(MS[+m.slice(5,7)-1]||"")} ${m.slice(0,4)} &middot; `:"";
 const card=x=>{if(x.regime=="Recessione")x.regime="Rallentamento";const f=FASI[x.regime];
  return `<button type="button" class="qe-card${x.id==sel?" on":""}" data-id="${x.id}" aria-expanded="${x.id==sel}" aria-controls="qe-det" title="${x.id==sel?"Chiudi il dettaglio":"Apri il dettaglio"}">
   <span class="qe-cn">${bandiera(x.id)}<b>${esc(x.nome)}</b>${x.allarme?`<i class="qe-dot" title="${ALL(x)}"></i>`:""}<svg class="qe-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></span>
   <span class="qe-riga"><span class="qe-chip ${f[1]}">${x.regime}</span>${prima(x)}</span>
   <span class="qe-cs"><span>Crescita ${frV(x.cresce)}${ms(x.mese_cli)}</span>${x.infl==null?"":`<span>Inflazione ${fx(x.infl,1)}% ${x.infl_ferma?`<i class="qe-fr flat" title="Stabile">&#9654;</i>`:fr(x.infl,x.infl6,"male",x.sale)}${ms(x.mese_cpi)}</span>`}</span></button>`;};
 // v9.374 CRESCITA A MAGGIORANZA (USA, Eurozona, Regno Unito, Canada): x.voti = {su, tot, ind:[{k, su, mese, var}]}.
 //   k = "cli" (anticipatore OCSE), "ip" (produzione industriale), "ret" (vendite al dettaglio), "pil" (PIL mensile);
 //   var = variazione % della media a 3 mesi rispetto a 6 mesi prima. La freccia della riga segue il voto.
 // v9.379 (controllo "a primo impatto sembra un errore?") FRECCE COERENTI: la riga "Crescita" mostra sempre la direzione
 //   usata per la fase (verde su, rossa giu'); la scheda "Anticipatore OCSE" mostra il dato: se si e' mosso meno della
 //   soglia (x.ferma, 0,1 punti in 3 mesi) la freccia e' grigia orizzontale, perche' per la regola quel dato e' fermo
 //   e resta la direzione di prima. Prima: Eurozona con anticipatore "in salita" verde e crescita rossa; Australia con
 //   crescita grigia e fase "Stagflazione".
 // v9.379 Regno Unito: la disoccupazione ufficiale e' la media di tre mesi centrata sul mese indicato (es. agosto =
 //   luglio-settembre): l'etichetta mostra il trimestre vero, cosi' non sembra un dato vecchio di un mese
 const tri=m=>{const i=+m.slice(5,7)-1,a=+m.slice(0,4),p=(i+11)%12,d=(i+1)%12;return `${T(MS[p]||"")}&ndash;${T(MS[d]||"")} ${d<i?a+1:a} &middot; `;};
 const frV=su=>`<i class="qe-fr ${su?"up":"down"}" title="${su?"In salita":"In discesa"}">${su?"&#9650;":"&#9660;"}</i>`;
 const ATT={ip:"Produzione industriale",ret:"Vendite al dettaglio",pil:"PIL mensile"};
 function dettaglio(x){const f=FASI[x.regime],b=borsa&&borsa.economie&&borsa.economie[x.id],nomiS=(borsa&&borsa.settori)||{};
  const ind=(nome,val,sotto,freccia)=>`<div class="qe-i"><small>${nome}</small><b>${val}${freccia||""}</b><span>${sotto}</span></div>`;
  const mappa=`<div class="qe-mappa" role="img" aria-label="Fase: ${x.regime}"><span class="qe-ax qe-ay">Crescita &#9650;</span>
    ${ORD.map(r=>`<div class="qe-c ${FASI[r][1]}${r==x.regime?" on":""}"><b>${r}</b><small class="qe-cm">${FASI[r][3]}</small>${r==x.regime?'<i class="cd-fr" aria-hidden="true">&#9660;</i>':""}</div>`).join("")}
    <span class="qe-ax qe-ax2">Inflazione &#9654;</span></div>`;
  // v7.64 "100 = media" spostato nel fumetto (i) dell intestazione: le schede non vanno a capo
  const tiles=[ind("Anticipatore OCSE",fx(x.cli,1),`${msa(x.mese_cli)}3 mesi fa ${fx(x.cli3,1)}`,x.ferma?`<i class="qe-fr flat" title="Stabile: variazione entro 0,1 punti">&#9654;</i>`:fr(x.cli,x.cli3,"bene")),
   ...((x.voti&&x.voti.ind)||[]).filter(v=>ATT[v.k]&&v.var!=null).map(v=>ind(ATT[v.k],(v.var>0?"+":"")+fx(v.var,v.var&&Math.abs(v.var)<0.05?2:1)+"%",`${msa(v.mese)}variazione in 6 mesi`,frV(v.su))),
   // v9.71 un numero vuoto non si mostra mai ("n/d"): la riga sparisce e l'anomalia arriva all'amministratore (controlli.schede)
   x.infl==null?"":ind("Inflazione",fx(x.infl,1)+"%",`${msa(x.mese_cpi)}<em class="qe-ti">${x.tipo_infl}</em> &middot; 6 mesi fa ${fx(x.infl6,1)}%`,x.infl_ferma?`<i class="qe-fr flat" title="Stabile">&#9654;</i>`:fr(x.infl,x.infl6,"male"))];
  if(x.disoc!=null)tiles.push(ind("Disoccupazione",fx(x.disoc,1)+"%",(x.id=="gbr"&&x.mese_disoc?tri(x.mese_disoc):msa(x.mese_disoc))+(x.sahm!=null?`Sahm ${fx(x.sahm,2)} su 0,50`:""),""));
  // v9.259 (Ya, 06/12/2026) PENDENZA DELLA CURVA per tutte e 6 le economie, stessa misura: rendimento del titolo di Stato
  //   a 10 anni meno tasso a 3 mesi (OCSE via FRED, mensile; Eurozona = Germania; Regno Unito: tasso a breve overnight).
  //   Sotto zero = curva invertita. Mini grafico degli ultimi 5 anni con lo zero. Sostituisce la "Curva 10-2" solo USA.
  const C3=x.c3m;
  if(C3){const sv=C3.serie||[],W=120,H=30,mn=Math.min(0,...sv.map(q=>q[1])),mx=Math.max(0,...sv.map(q=>q[1])),Y=v=>(H-2-(v-mn)/((mx-mn)||1)*(H-4)).toFixed(1),
    pts=sv.map((q,i)=>`${(i/(Math.max(1,sv.length-1))*W).toFixed(1)},${Y(q[1])}`).join(" ");
   tiles.push(`<div class="qe-i qe-c3"><small>Curva 10 anni &ndash; 3 mesi</small><b class="${C3.v<0?"down":"up"}">${C3.v>0?"+":""}${fx(C3.v,2)}</b>
    <div class="qe-c3p"><span>${msa(C3.mese)}${C3.v<0?"invertita":"normale"} &middot; 1 anno fa ${C3.anno>0?"+":""}${fx(C3.anno,2)}</span>
    ${sv.length>2?`<svg viewBox="0 0 ${W} ${H}" class="qe-c3g" preserveAspectRatio="none" aria-hidden="true"><line x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}"/><polyline points="${pts}"/></svg><em class="qe-c3d">5 anni${C3.ult_inv?` &middot; ultima inversione ${meseIt(C3.ult_inv)}`:""}</em>`:""}</div></div>`);}
  else if(x.curva!=null)tiles.push(ind("Curva 10-2 anni",(x.curva>0?"+":"")+fx(x.curva,2),x.curva<0?"invertita":"normale",""));
  // v8.35 GDPNow (solo USA): stima in tempo reale del PIL del trimestre in corso; spiegazione nel fumetto (i) in alto
  if(x.gdpnow)tiles.push(ind("PIL stimato",(x.gdpnow.v>0?"+":"")+fx(x.gdpnow.v,1)+"%",`${esc(x.gdpnow.trim)} &middot; GDPNow`,""));
  // settori di borsa: % di titoli in trend rialzista (ciambella), sotto il numero di titoli
  // v9.267 (Ya, 06/12/2026) solo i settori con almeno MIN_SET titoli: con meno titoli un solo titolo sposta la quota di
  //   oltre 12 punti e il colore sarebbe casuale. I settori esclusi si contano nel fumetto (i).
  const MIN_SET=8,tuttiS=b&&b.settori?Object.entries(b.settori).filter(([,s])=>s.n):[];
  const sett=tuttiS.filter(([,s])=>s.n>=MIN_SET).sort((p,q)=>q[1].su/q[1].n-p[1].su/p[1].n),nasc=tuttiS.length-sett.length;
  const notaS="Per ogni settore, la quota di titoli dell'Azionario di questa economia in <b>trend rialzista</b> (prezzo e SMA 50 sopra la SMA 200). Verde da 60% in su, giallo tra 40 e 60%, rosso sotto il 40%. Dice <b>dove si muove il denaro</b>: i settori verdi stanno guidando, quelli rossi sono evitati. Si mostrano solo i settori con almeno "+MIN_SET+" titoli"+(nasc?": qui "+nasc+(nasc==1?" settore escluso":" settori esclusi")+" perch&eacute; con meno titoli il dato non &egrave; solido":"")+". L'immobiliare &egrave; uno dei settori.";
  const settHTML=sett.length?`<div class="qe-sez"><div class="qe-st"><h4>Borsa per settore</h4>${info(notaS)}</div>
   <div class="qe-dons">${sett.map(([id,s])=>{const v=Math.round(s.su/s.n*100);return `<div class="qe-d" title="${esc(nomiS[id]||id)}: ${s.su} titoli su ${s.n} in trend rialzista, punteggio medio ${s.pt}">${ciambella(v,v+"%")}<b>${esc(nomiS[id]||id)}</b><small>${s.n} titol${s.n==1?"o":"i"}</small></div>`;}).join("")}</div></div>`:"";
  const idx=b&&b.indici&&b.indici.length?`<div class="qe-sez"><div class="qe-st"><h4>Indici</h4>${info("Freccia del trend (prezzo e SMA 50 contro SMA 200) e rendimento degli ultimi 3 mesi e 12 mesi.")}</div><div class="qe-idx">${b.indici.map(i=>`<div class="qe-ix"><b>${esc(i.n)}</b><span>${i.tr==1?'<i class="qe-fr up">&#9650;</i>':i.tr==-1?'<i class="qe-fr down">&#9660;</i>':'<i class="qe-fr flat" title="Laterale">&#9654;</i>'} 3 mesi <em class="${(i.v3m||0)>=0?"up":"down"}">${pc(i.v3m)}</em> &middot; 12 mesi <em class="${(i.v1a||0)>=0?"up":"down"}">${pc(i.v1a)}</em></span></div>`).join("")}</div></div>`:"";
  const col=(COLLEGATI[x.id]||[]).filter(k=>D.assets&&D.assets[k]).map(k=>Object.assign({},D.assets[k],{name:NOMI[k]||D.assets[k].name}));
  const cot=col.length?`<div class="qe-sez"><div class="qe-st"><h4>Valuta e mercati collegati</h4>${info("Punteggio finale della Dashboard (COT e mercato) da &minus;100 a +100: verde comprato, rosso venduto, grigio neutro. La ciambella &egrave; piena a +100 e vuota a &minus;100. Per l'Australia contano rame e oro, per il Canada il petrolio: sono le materie prime che muovono la loro economia e la valuta.")}</div>
   <div class="qe-dons">${col.map(a=>{const l=a.label||"NEUTRO",c=/BUY/.test(l)?"up":/SELL/.test(l)?"down":"neu";return `<div class="qe-d" title="${esc(a.name)}: ${eti(l)}">${ciambella((a.score+100)/2,(a.score>0?"+":"")+Math.round(a.score),c)}<b>${esc(a.name)}</b><small>${eti(l)}</small></div>`;}).join("")}</div></div>`:"";
  // v7.64 intestazione senza rumore: fase e bandiera; descrizione, mese dei dati e allarme nel fumetto (i).
  //  L'avviso in pagina compare SOLO se c'e' un allarme recessione (informazione che serve vedere subito).
  return `<div class="qe-dh">${bandiera(x.id)}<b class="${f[1]}">${x.regime}</b>${x.allarme?`<span class="qe-al on">${ALL(x)}</span>`:""}
    <span class="qe-dhi">${info(`<b>${esc(x.nome)}</b>: ${f[3].toLowerCase()}. Dati di ${meseIt(x.mese)}.${x.allarme?` <b>${ALL(x)}</b> attivo.`:""}${x.voti?` <b>Crescita</b>: ${x.voti.su} su ${x.voti.tot} indicatori in aumento.`:""}<br><b>Anticipatore OCSE</b>: sopra 100 la crescita &egrave; sopra la media. <b>Inflazione</b>: prezzi al consumo in 12 mesi. <b>Disoccupazione</b>: quota della forza lavoro senza impiego.`)}</span></div>
   <div class="qe-main">${mappa}<div class="qe-ind qe-n${tiles.filter(Boolean).length}">${tiles.join("")}</div></div>${x.id=="usa"?ambienteHTML()+debitoHTML():""}${curvaHTML(x.id)}${settHTML}${idx}${cot}`;}
 /* v9.96 CURVA DEI TITOLI DI STATO (titoli_stato.py -> E.curve[id] = {paese, oggi:{3M,2Y,5Y,10Y,30Y}, anno:{...}, data, it?}).
    Grafico: rendimento per scadenza, oggi (linea piena) e un anno fa (tratteggio); per l'Eurozona Germania e Italia.
    Accanto: pendenza 10-2 anni (non per gli USA: c'e' gia' la scheda "Curva 10-2 anni" da FRED) e spread BTP-Bund.
    Senza dati la sezione non compare. DEBUG: D.economie.curve */
 const SC=["3M","2Y","5Y","10Y","30Y"],SCN={"3M":"3 mesi","2Y":"2 anni","5Y":"5 anni","10Y":"10 anni","30Y":"30 anni"};
 const NPAESE={DE:"Germania",IT:"Italia",US:"USA",JP:"Giappone",UK:"Regno Unito",AU:"Australia",CA:"Canada"};
 function curvaHTML(id){const C=E.curve&&E.curve[id];if(!C)return "";
  const sc=SC.filter(k=>C.oggi[k]!=null),serie=[[C.oggi,"oggi",NPAESE[C.paese]||C.paese],[C.anno,"anno",(C.it?(NPAESE[C.paese]||C.paese)+" ":"")+"1 anno fa"]];
  if(C.it)serie.splice(1,0,[C.it,"it","Italia"]);
  const tutti=serie.flatMap(([o])=>sc.map(k=>o[k]).filter(v=>v!=null));if(sc.length<3||!tutti.length)return "";
  // larghezza reale in px (testo sempre a 10-11 px, mai ingrandito o rimpicciolito dal viewBox); griglia a passi tondi
  const solo=id=="usa";                                // USA: nessuna scheda accanto (la curva 10-2 e' gia' in alto) -> grafico largo
  const W=Math.round(Math.max(260,Math.min(solo?1500:1000,(el.clientWidth||600)*(innerWidth>700?(solo?.97:.68):1)-(innerWidth>700?0:40)))),H=170,L=38,R=14,T=12,B=26;
  const passo=Math.max(...tutti)-Math.min(...tutti)>2?1:.5,mn=Math.floor(Math.min(...tutti)/passo)*passo,mx=Math.ceil(Math.max(...tutti)/passo)*passo,rg=Math.max(passo,mx-mn);
  const X=i=>L+(W-L-R)*i/(sc.length-1),Y=v=>T+(H-T-B)*(1-(v-mn)/rg);
  const linea=(o,cl)=>{const p=sc.map((k,i)=>o[k]==null?null:[X(i),Y(o[k])]).filter(Boolean);
   return `<path class="qe-yc ${cl}" d="${p.map((q,i)=>(i?"L":"M")+q[0].toFixed(1)+" "+q[1].toFixed(1)).join("")}"/>${cl=="anno"?"":p.map(q=>`<circle class="qe-ycp ${cl}" cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="3"/>`).join("")}`;};
  const griglia=[];for(let v=mn;v<=mn+rg+1e-9;v+=passo)griglia.push(`<line class="qe-ycg" x1="${L}" x2="${W-R}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}"/><text class="qe-ycy" x="${L-6}" y="${(Y(v)+3.5).toFixed(1)}">${fx(v,v%1?1:0)}%</text>`);
  const asse=sc.map((k,i)=>`<text class="qe-ycx" x="${X(i).toFixed(1)}" y="${H-8}">${k.replace("Y","a").replace("M","m")}</text>`).join("");
  const tip=sc.map((k,i)=>`<rect class="qe-ych" x="${Math.max(L,X(i)-(W-L-R)/(sc.length-1)/2).toFixed(1)}" y="${T}" width="${(Math.min(W-R,X(i)+(W-L-R)/(sc.length-1)/2)-Math.max(L,X(i)-(W-L-R)/(sc.length-1)/2)).toFixed(1)}" height="${H-T-B}"><title>${SCN[k]}: ${serie.filter(([o])=>o[k]!=null).map(([o,,n])=>n+" "+fx(o[k],2)+"%").join(" · ")}</title></rect>`).join("");
  const svg=`<svg class="qe-ycs" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Curva dei rendimenti dei titoli di Stato">${griglia.join("")}${asse}${serie.slice().reverse().map(([o,cl])=>linea(o,cl)).join("")}${tip}</svg>`;
  const leg=`<div class="qe-ycl">${serie.map(([,cl,n])=>`<span class="${cl}"><i></i>${esc(n)}</span>`).join("")}</div>`;
  const ind=(nome,val,sotto,cl)=>`<div class="qe-i"><small>${nome}</small><b class="${cl||""}">${val}</b><span>${sotto}</span></div>`,t=[];
  if(id!="usa"&&C.oggi["10Y"]!=null&&C.oggi["2Y"]!=null){const p=C.oggi["10Y"]-C.oggi["2Y"],pa=C.anno["10Y"]!=null&&C.anno["2Y"]!=null?C.anno["10Y"]-C.anno["2Y"]:null;
   t.push(ind("Pendenza 10-2 anni",(p>0?"+":"")+fx(p,2),(p<0?"invertita":"normale")+(pa!=null?` &middot; 1 anno fa ${pa>0?"+":""}${fx(pa,2)}`:""),p<0?"down":""));}
  const S=E.curve.spread_it_de;
  if(id=="eur"&&S&&S.length>1){const v=S[S.length-1][1],v0=S[0][1],sm=Math.min(...S.map(r=>r[1])),sx=Math.max(...S.map(r=>r[1])),sr=Math.max(.05,sx-sm);
   const sp=`<svg class="qe-ycsp" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true"><path d="${S.map((r,i)=>(i?"L":"M")+(i/(S.length-1)*100).toFixed(1)+" "+(22-(r[1]-sm)/sr*20).toFixed(1)).join("")}"/></svg>`;
   t.push(`<div class="qe-i"><small>Spread BTP-Bund 10 anni</small><b>${fx(v*100,0)} pb</b><span>1 anno fa ${fx(v0*100,0)} pb</span>${sp}</div>`);}
  const testo=`Rendimento dei titoli di Stato per scadenza, dalla pi&ugrave; corta (3 mesi) alla pi&ugrave; lunga (30 anni). <b>Curva normale</b> (sale verso destra): il mercato si aspetta crescita. <b>Curva invertita</b> (il breve sopra il lungo): il mercato prevede tagli dei tassi, spesso prima di un rallentamento. Il tratteggio &egrave; la curva di un anno fa.${id=="eur"?" Per l'Eurozona la curva &egrave; quella tedesca (Bund) con l'Italia (BTP) accanto: lo <b>spread</b> &egrave; quanto rende in pi&ugrave; il BTP, in punti base (100 pb = 1%).":""}`;
  return `<div class="qe-sez"><div class="qe-st"><h4>Titoli di Stato</h4>${info(testo)}<small class="qe-ycd">dati del ${C.data.slice(8,10)}/${C.data.slice(5,7)}</small></div>
   <div class="qe-ycw${t.length?"":" solo"}"><div class="qe-ycg2">${svg}${leg}</div>${t.length?`<div class="qe-ind qe-yci">${t.join("")}</div>`:""}</div></div>`;}
 function disegna(){const x=E.economie.find(e=>e.id==sel);
  el.innerHTML=`<div class="qe-sec"><div class="qe-h"><h2>Quadro economico</h2>${infoSez}</div>
   <div class="qe-row${x?" qe-scelta":""}">${E.economie.map(card).join("")}</div>
   ${x?`<div class="card qe-det" id="qe-det">${dettaglio(x)}</div>`:""}</div>`;
  el.querySelectorAll(".qe-card").forEach(b=>b.onclick=()=>{const apri=sel!=b.dataset.id;sel=apri?b.dataset.id:null;disegna();
   if(apri){const d=el.querySelector(".qe-det");if(d&&d.getBoundingClientRect().top>innerHeight*.75)d.scrollIntoView({behavior:"smooth",block:"start"});}});}
 disegna();
 ebLeggi("../azioni/top.json",EB_TEMPI.elenco).then(premJ).then(d=>{if(d&&d.economie){borsa=d;disegna();}}).catch(()=>{});
})();}catch(e){console.error("quadro economico",e);}
