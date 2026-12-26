/* ---------- 41_hub_mercati.js - v9.593 PAGINA "MERCATI": OTTO CARD CON IL DATO DI ADESSO ----------
   Ya, 24/12/2026: anteprima approvata ("Applica subito Mercati"), piu' Community e Grafico EdgeValor a meta' nell'ultima riga.
   Prima le card avevano solo un disegno: ora ognuna mostra UN numero, UNA riga e UNA figura, presi dagli stessi dati della
   scheda che apre (nessun calcolo nuovo, cosi' i due numeri non possono divergere):
     mkt     liquidita' della Fed       D.fed.regime, nl4, spark_nl
     assets  grandi investitori         ebCot.conta() (06_strumenti.js: stesse soglie +-15 della testata del Report COT)
     stag    S&P 500 nel mese in corso  D.stag.SP500.mesi[mese].su / n
     volat   oscillazione S&P 500       VIX / 16 (ebVolRischio.vix(), 13d_vol_rischio.js)
     btc     Bitcoin                    D.crypto.monete
     paesi   economie in crescita       D.paesi.paesi[].stato
     idee    ultima idea pubblicata     rpc idee_lista (44d_idee.js, ebIdee.ultime)
     grafico ultimo grafico aperto      localStorage "ebUltimoGrafico" (12_grafico.js), candele giornaliere pubbliche
   Dato assente: la card resta e apre la scheda, con un trattino. Scheda chiusa al Basic: lucchetto e cosa contiene, nessun numero.
   v8.95 RIORDINO COME LE APP DEL TELEFONO: tenendo premuta una card per 0,5 s le prime sei traballano e si trascinano; si esce
     con "Fine", un tocco fuori, Esc o dopo 8 secondi. L'ordine resta nel browser ("ebOrdineHub") e nel profilo (liste.ordine).
   AUTOCONTROLLO: 50_controlli.js confronta i numeri mostrati ([data-hx]) con i dati.
   DEBUG: ebHub.disegna(); ebHub.stato() dati usati; ebHub.ordine(); ebHub.modifica(true) entra in modifica. */
(function(){try{
 const el=document.getElementById("mercati");if(!el)return;
 const TIT={mkt:"Macro",assets:"COT",stag:"Stagionalità",volat:"Volatilità",btc:"Crypto",paesi:"Paesi"};
 // cosa c'e' dentro, per le schede chiuse al Basic (una riga, senza numeri)
 const DENTRO={mkt:"Driver del mercato e liquidità della Fed",stag:"Come si muove ogni mercato, mese per mese",volat:"Quanto si muove ogni mercato e con chi",grafico:"Candele, indicatori e disegni"};
 const V="#4fd6a3",R="#f2716b",G="#3a4250",LUC='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
 const chiusa=k=>typeof EB_PREMIUM!="undefined"&&!EB_PREMIUM&&(k=="grafico"||(window.EB_CHIUSE||[]).includes(k));
 const sg=(v,d=1)=>{v=ebZ(v,d);return (v>0?"+":v<0?"−":"")+fx(Math.abs(v),d)+"%";},ombra=v=>{v=ebZ(v,1);return v>0?"up":v<0?"down":"";};
 // ---- figure (SVG o barre): nessuna libreria
 const linea=(a,c)=>{if(!a||a.length<3)return "";const lo=Math.min(...a),hi=Math.max(...a),k=(hi-lo)||1;
  return `<svg viewBox="0 0 120 34" preserveAspectRatio="none"><path d="${a.map((v,i)=>(i?"L":"M")+(i/(a.length-1)*120).toFixed(1)+" "+(31-(v-lo)/k*28).toFixed(1)).join("")}" style="stroke:${c}"/></svg>`;};
 const barra=P=>`<span class="hx-b">${P.filter(x=>x[0]>0).map(([v,c])=>`<i style="flex:${v};background:${c}"></i>`).join("")}</span>`;
 const candele=(L,n)=>{const a=L.slice(-n);if(a.length<5)return "";const lo=Math.min(...a.map(r=>r[3])),hi=Math.max(...a.map(r=>r[2])),y=v=>(33-(v-lo)/((hi-lo)||1)*32).toFixed(1),p=240/a.length;
  return `<svg class="hx-ca" viewBox="0 0 240 34" preserveAspectRatio="none">${a.map((r,i)=>{const x=(i+.5)*p,su=r[4]>=r[1];return `<g class="${su?"up":"down"}"><line x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${y(r[2])}" y2="${y(r[3])}"/><rect x="${(x-p*.3).toFixed(1)}" width="${(p*.6).toFixed(1)}" y="${y(Math.max(r[1],r[4]))}" height="${Math.max(.8,Math.abs(y(r[1])-y(r[4]))).toFixed(1)}"/></g>`;}).join("")}</svg>`;};
 // ---- dati che arrivano dopo: si leggono una volta, poi la card si ridisegna
 const X={vix:null,idee:null,graf:null,spec:null,grafSpec:null,ko:{vix:false,graf:false}};let ideeAl=0;
 // v9.625 (Ya, 25/12/2026, foto da Safari: "Volatilita' sembra un bug", la card mostrava solo un trattino e il Grafico solo
 //   "Apri"): i due dati arrivano DOPO la pagina (file dei prezzi giornalieri). Ora:
 //     1) l'ultimo valore letto resta salvato nel browser (ebHubDati): alla visita dopo la card e' piena da subito;
 //     2) mentre il dato arriva la card mostra una sagoma in movimento (hx-sk) e la figura-modello, non un trattino;
 //     3) se la lettura non riesce si riprova una volta dopo 4 secondi; se manca ancora: "non disponibile ora".
 const KD="ebHubDati",SK='<i class="hx-sk" aria-hidden="true"></i>';
 try{const c=JSON.parse(localStorage.getItem(KD)||"null");if(c&&c.vix&&c.vix.v>0)X.vix=c.vix;if(c&&c.graf&&c.graf.L&&c.graf.L.length>5&&c.spec){X.graf=c.graf;X.grafSpec=c.spec;}}catch(e){}
 const ricorda=()=>{try{localStorage.setItem(KD,JSON.stringify({vix:X.vix,spec:X.grafSpec,graf:X.graf?{L:X.graf.L.slice(-60)}:null,al:Date.now()}));}catch(e){}};
 // v9.607 Bitcoin: numero e linea sullo stesso periodo (60 giorni) e stesso colore. Prima il numero era di oggi (+0,1% verde)
 //   e la linea di 60 giorni (rossa): sembrava un errore. La variazione di oggi sta in cima alla scheda Crypto.
 const btcSotto=m=>{const a=(m.spark||[]).slice(-60),v=a.length>2&&a[0]>0?(m.p/a[0]-1)*100:null;
  return v==null?"":`<em class="${ombra(v)}">${sg(v)}</em> in ${a.length} giorni`;};
 // ---- ogni card: [riga piccola, valore, riga sotto, figura]; null = dato non disponibile
 const CARD={
  // v9.646 (giro completo dell'interfaccia): il regime per esteso ("QT (bilancio in riduzione)") non entra nello spazio del
  //   numero grande e veniva troncato ("QT (bilanci…"). Nella card va la sigla (QT, QE, Stabile); la variazione sotto prende
  //   il colore del segno come nelle altre card. Il regime per esteso resta nella scheda Macro.
  mkt(){const F=D.fed;if(!F||!F.regime)return null;const breve=/^QT/.test(F.regime)?"QT":/^Espansione/.test(F.regime)?"QE":F.regime.split(" (")[0];
   return ["Liquidità della Fed",esc(breve),`<em class="${ombra(F.nl4)}">${sg(F.nl4)}</em> in 4 settimane`,linea((F.spark_nl||[]).slice(-25),"var(--acc)")];},
  assets(){const c=window.ebCot&&ebCot.conta();return c&&c.n?["Grandi investitori",`<u class="up">${c.su} ▲</u> <u class="down">${c.giu} ▼</u>`,`${c.neu} mercati neutri`,barra([[c.su,V],[c.neu,G],[c.giu,R]])]:null;},
  stag(){const m=new Date().getMonth(),S=((D.stag||{}).SP500||{}).mesi,x=S&&S[m];if(!x||!x.n)return null;const mx=Math.max(...S.map(v=>v&&v.n?v.su/v.n:0))||1;
   return [`S&amp;P 500 a ${["gennaio","febbraio","marzo","aprile","maggio","giugno","luglio","agosto","settembre","ottobre","novembre","dicembre"][m]}`,`${x.su} su ${x.n}`,"anni in rialzo",`<span class="hx-m">${S.map((v,i)=>`<i${i==m?' class="on"':""} style="height:${Math.max(8,(v&&v.n?v.su/v.n:0)/mx*100).toFixed(0)}%"></i>`).join("")}</span>`];},
  volat(){const v=X.vix,scala='<span class="hx-e"><span>calma</span><span>agitata</span></span>';
   return v?["S&amp;P 500, oscillazione",`±${fx(v.v/16,1)}%`,"al giorno",`<span class="hx-s"><i style="left:${Math.max(3,Math.min(97,(v.v-10)/25*100)).toFixed(1)}%"></i></span>${scala}`]
    :["S&amp;P 500, oscillazione",X.ko.vix?"—":SK,X.ko.vix?"non disponibile ora":"in aggiornamento",`<span class="hx-s hx-tpl"></span>${scala}`];},
  // v9.626 (Ya, 25/12/2026: "su crypto avresti messo l'on-chain? con valori reali ancora meglio") la card Crypto mostra la
  //   VALUTAZIONE ON-CHAIN di Bitcoin (D.onchain, la stessa della scheda Crypto): la zona di oggi con il suo colore, da
  //   quanti giorni dura e dove cade sulla scala delle 4 zone; il prezzo e la variazione a 60 giorni stanno nella riga
  //   piccola. Zone del rapporto MVRV (onchain.py): sotto 1 sottovalutato, 1-2,4 neutro, 2,4-3,5 caro, oltre molto caro.
  //   Senza dati on-chain resta la card di prima (prezzo e linea a 60 giorni).
  btc(){const m=((D.crypto||{}).monete||[]).find(x=>x.s=="BTC"),O=D.onchain;if(!m||!m.p)return null;
   if(!O||!(O.mvrv>0))return ["Bitcoin",`${fx(m.p,0)} $`,btcSotto(m),linea((m.spark||[]).slice(-60),(m.spark||[]).slice(-60)[0]>m.p?R:V)];
   const Z=[[1,"Sottovalutato","up",V],[2.4,"Neutro","",G],[3.5,"Caro","hx-ar","#e9b44c"],[Infinity,"Molto caro","down",R]],i=Z.findIndex(z=>O.mvrv<z[0]),z=Z[i],MAX=4.5;
   const seg=Z.map((x,k)=>`<i style="flex:${(Math.min(x[0],MAX)-(k?Z[k-1][0]:0)).toFixed(2)};background:${x[3]}${k==i?"":";opacity:.32"}"></i>`).join("");
   return [`Bitcoin · ${fx(m.p,0)} $ · ${btcSotto(m).replace(/ giorni$/," g")}`,`<u class="${z[2]}">${z[1]}</u>`,
    `on-chain${O.gz>1?` · da ${O.gz} giorni`:""}`,
    `<span class="hx-z">${seg}<b style="left:${Math.max(2,Math.min(98,O.mvrv/MAX*100)).toFixed(1)}%"></b></span><span class="hx-e"><span>sottovalutato</span><span>molto caro</span></span>`];},
  paesi(){const P=(D.paesi||{}).paesi||[],n=P.length,c=P.filter(x=>x.stato=="crescita").length;return n?["Economie in crescita",`${c} su ${n}`,`PIL ${D.paesi.anno}`,barra([[c,V],[n-c,R]])]:null;}};
 // sagome grigie per le schede chiuse: solo forma, nessun dato (un'onda, barre in fila, una scala, candele inventate)
 const VELO={mkt:linea([...Array(25)].map((_,i)=>Math.sin(i/2.4)+Math.sin(i/5)),"#6b7482"),stag:`<span class="hx-m">${[...Array(12)].map((_,i)=>`<i style="height:${45+(i*37)%50}%"></i>`).join("")}</span>`,volat:'<span class="hx-s"></span>',
  grafico:candele([...Array(40)].map((_,i)=>{const a=10+Math.sin(i/4)*2,b=10+Math.sin((i+1)/4)*2;return [0,a,Math.max(a,b)+.4,Math.min(a,b)-.4,b];}),40)};
 const testa=(t,k)=>`<span class="hx-t"><b>${t}</b>${chiusa(k)?`<span class="hblk hx-lk" title="Premium">${LUC}</span>`:'<span class="hx-fr" aria-hidden="true">›</span>'}</span>`;
 const dentro=(k,d)=>chiusa(k)?`<span class="hx-dn">${DENTRO[k]||""}</span><span class="hx-f hx-velo" aria-hidden="true">${VELO[k]||""}</span>`:`<small>${d?d[0]:"&nbsp;"}</small><strong data-hx="${k}">${d?d[1]:"—"}</strong><span class="hx-p">${d?d[2]:"non disponibile ora"}</span><span class="hx-f">${d?d[3]:""}</span>`;
 const sicura=k=>{try{return CARD[k]?CARD[k]():null;}catch(e){console.error("[EdgeValor] Mercati, card",k,e);try{ebErrore("Mercati: "+k,e);}catch(_){}return null;}};
 // Community: l'ultima idea pubblicata (titolo, autore, quando). Spenta per l'account = la card non c'e' e il grafico prende la riga
 function comunita(){if(!window.ebIdeeOn)return "";const L=X.idee,x=L&&L[0];
  return `<button type="button" class="hx-c hx-l hx-id" data-vai="idee">${testa("Community","idee")}${x?`<small>Ultima idea</small><strong data-noi18n>${esc(x.titolo||"")}</strong><span class="hx-p"><span data-noi18n>${esc(x.nick||"")}</span> · <span>${ebIdee.fa(x.creata)}</span></span><span class="hx-f"><span class="hx-av" data-noi18n>${[...new Set(L.map(y=>y.nick))].slice(0,5).map(n=>ebIdee.avatar(n)).join("")}</span></span>`
   :`<small>Le idee degli utenti</small><strong>${L?"Pubblica la prima":"&nbsp;"}</strong><span class="hx-p"></span><span class="hx-f"></span>`}</button>`;}
 // Grafico EdgeValor: riapre l'ultimo grafico guardato (la prima volta l'S&P 500)
 const spec=()=>{let s="";try{s=localStorage.getItem("ebUltimoGrafico")||"";}catch(e){}return /^[a-z]:[\w.\-^=]{1,24}$/i.test(s)?s:"a:SP500";};
 function grafico(){const g=X.graf&&X.grafSpec==spec()?X.graf:null,u=g&&g.L[g.L.length-1],p=g&&g.L[g.L.length-2],v=u&&p?(u[4]/p[4]-1)*100:null;let n="";try{n=tvInfo(spec()).nome||"";}catch(e){}if(spec()=="a:SP500")n="S&P 500";
  return `<button type="button" class="hx-c hx-l hx-gr" data-grafico>${testa(innerWidth>760?"Grafico EdgeValor":"Grafico","grafico")}${dentro("grafico",[esc(n),u?u[4].toLocaleString(EB_LOC,(c=>({useGrouping:"always",minimumFractionDigits:c,maximumFractionDigits:c}))(u[4]>=1000?0:u[4]>=10?2:4)):X.ko.graf?"Apri":SK,v==null?"":`<em class="${ombra(v)}">${sg(v)}</em> ${u[0]==new Date().toISOString().slice(0,10)?"oggi":"ultima seduta"}`,g?candele(g.L,innerWidth>760?48:26):`<span class="hx-tpl">${VELO.grafico}</span>`])}</button>`;}   // senza dati: la figura-modello delle candele
 // v8.62 ordine di base; v9.423 schede unite: le seconde (Notizie, Live, Potere d'acquisto) non hanno una card
 const BASE=["mkt","assets","stag","volat","btc","paesi","corr","pairs","verifica","notizie","costo","registro"],KO="ebOrdineHub";
 // v8.95 ordine dell'utente: le schede nuove (non ancora nel suo ordine) vanno in coda nell'ordine di base
 let ORD=BASE.slice();
 function applica(o){if(!Array.isArray(o))return false;const v=o.filter(t=>BASE.includes(t));if(!v.length)return false;
  ORD=v.concat(BASE.filter(t=>!v.includes(t)));return true;}
 try{applica(JSON.parse(localStorage.getItem(KO)||"null"));}catch(e){}
 function disegna(){
  //   Si riordinano anche i bottoni del menu nascosto, cosi' l'ordine e' lo stesso ovunque.
  const pos=t=>{const i=ORD.indexOf(t);return i<0?99:i;};
  const menu=document.querySelector('#nav .nghub .ngm');
  if(menu){const tutti=[...menu.querySelectorAll('button[data-t]')].sort((x,y)=>pos(x.dataset.t)-pos(y.dataset.t));tutti.forEach(x=>x.parentElement.appendChild(x));}
  const bt=[...document.querySelectorAll('#nav .nghub .ngm button[data-t]')].map(b=>b.style.display=="none"?null:b.dataset.t).filter(t=>TIT[t]).sort((x,y)=>pos(x)-pos(y));
  const c=comunita();
  el.innerHTML=`<h2>Mercati</h2>
   <p class="sub">Un dato per ogni scheda, aggiornato: tocca la card per aprirla. Tieni premuta una card per spostarla dove vuoi, poi tocca <b>Fine</b>: l'ordine resta salvato nel tuo profilo.</p>
   <div class="hbedit" role="toolbar" aria-label="Riordino delle schede"><span>Trascina le card per riordinarle</span>
    <button type="button" class="hbrip">Ripristina</button><button type="button" class="hbfine">Fine</button></div>
   <div class="hbgrid hx">${bt.map(k=>`<button type="button" class="hbcard hx-c" data-vai="${k}">${testa(TIT[k],k)}${dentro(k,sicura(k))}</button>`).join("")}</div>
   <div class="hx hx-due${c?"":" sola"}">${c}${grafico()}</div>`;
  modifica(false);leggiDopo();}
 // il resto dei dati (VIX, ultime idee, candele): solo a pagina aperta, si ridisegna quando arrivano (mai durante il riordino)
 let inCorso=false;
 // Al massimo 2 letture per dato a ogni apertura della pagina (la seconda dopo 4 secondi): disegna() richiama leggiDopo()
 //   a ogni disegno, quindi senza questo tetto un file che non risponde farebbe leggere e ridisegnare all'infinito.
 const N={vix:0,graf:{}};let attesa=null;
 function leggiDopo(riprova){if(inCorso||(attesa&&!riprova)||!el.classList.contains("on"))return;const f=[],s=spec();
  if(!X.vixLetto&&N.vix<2&&!chiusa("volat")&&window.ebVolRischio&&ebVolRischio.vix)f.push((N.vix++,ebVolRischio.vix()).then(v=>{if(v){X.vix=v;X.vixLetto=true;X.ko.vix=false;}else if(!X.vix)X.ko.vix=!!riprova;return !!v;}));
  if(window.ebIdeeOn&&window.ebIdee&&ebIdee.ultime&&Date.now()-ideeAl>12e4){ideeAl=Date.now();   // v9.627 l'ora si segna PRIMA della lettura: se fallisce (server giu', senza rete) si riprova tra 2 minuti.
   //   Prima restava a zero: ogni disegno rilanciava la lettura e ogni lettura fallita ridisegnava, all'infinito (pagina bloccata).
   f.push(ebIdee.ultime(12).then(l=>{X.idee=l;return true;}));}
  if(X.spec!=s&&(N.graf[s]||0)<2&&!chiusa("grafico")){N.graf[s]=(N.graf[s]||0)+1;const ck=typeof chiaveCandele=="function"?chiaveCandele(s):null,sy=ck&&(ck.sym||(ebCandele.simbolo(ck.k)||[])[0]);
   if(sy)f.push(fetch(EB_RAW+"orari/pubblico/d1/"+encodeURIComponent(sy)+".json",{cache:"no-cache"}).then(r=>r.ok?r.json():null).then(d=>{const L=((d&&d.d)||[]).filter(r=>r&&r[4]>0);
     if(L.length>5){X.graf={L};X.grafSpec=s;X.spec=s;X.ko.graf=false;return true;}if(X.grafSpec!=s)X.ko.graf=!!riprova;return false;})
    .catch(e=>{if(X.grafSpec!=s)X.ko.graf=!!riprova;throw e;}));
   else{X.spec=s;X.ko.graf=true;}}
  if(!f.length){if(riprova&&((!X.vix&&!chiusa("volat")&&!X.ko.vix)||(X.grafSpec!=s&&!chiusa("grafico")&&!X.ko.graf))){fermo();if(!inModifica&&!P)disegna();}return;}
  inCorso=true;
  Promise.all(f.map(p=>p.catch(e=>{console.warn("[EdgeValor] Mercati: dato non letto",e);return false;}))).then(r=>{inCorso=false;ricorda();
   const manca=(!X.vix&&!chiusa("volat"))||(X.grafSpec!=spec()&&!chiusa("grafico")&&!X.ko.graf);
   console.log("[EdgeValor] Mercati: dati letti dopo",{volatilita:!!X.vix,candele:X.graf&&X.grafSpec==spec()?X.graf.L.length:0,riprova:!!riprova,manca});
   // prima si decide (riprova tra 4 secondi oppure "non disponibile"), poi si disegna: disegna() richiama leggiDopo()
   if(manca&&!riprova){clearTimeout(attesa);attesa=setTimeout(()=>{attesa=null;leggiDopo(true);},4000);}
   else if(manca)fermo();
   if(!inModifica&&!P)disegna();});}
 // dopo l'ultima lettura fallita: le card dicono "non disponibile ora" (figura-modello) invece di restare in attesa
 function fermo(){if(!X.vix)X.ko.vix=true;if(X.grafSpec!=spec())X.ko.graf=true;}

 /* ---------- v8.95 modalita' modifica, trascinamento e salvataggio ---------- */
 const PRESSIONE=500,SOGLIA=8,RIPOSO=8000;            // ms per la pressione lunga, px di tolleranza, ms prima dell'uscita da sola
 let inModifica=false,riposo=null,lungo=null,P=null,salvaT=null,ignoraClick=false,sblocco=null;
 const griglia=()=>el.querySelector(".hbgrid"),carte=()=>[...el.querySelectorAll(".hbcard")];
 function modifica(si){inModifica=si;const g=griglia();if(!g)return;
  if(si){const q=el.querySelector(".hbguida-ok");if(q)q.click();}
  g.classList.toggle("hbjig",si);el.classList.toggle("hbmod",si);
  // ogni card traballa con un ritmo leggermente diverso (come le icone di iPhone)
  carte().forEach((c,i)=>{c.style.setProperty("--jd",(-(i*97)%280)+"ms");c.setAttribute("aria-grabbed",si?"false":"");if(!si)c.removeAttribute("aria-grabbed");});
  clearTimeout(riposo);if(si)aspetta();}
 const aspetta=()=>{clearTimeout(riposo);riposo=setTimeout(()=>{if(!P)modifica(false);},RIPOSO);};
 const ordineDom=()=>carte().map(c=>c.dataset.vai);
 // salvataggio: subito nel browser, nel profilo dopo 0,8 s (piu' spostamenti di fila = una sola scrittura)
 function salva(o){ORD=o.concat(BASE.filter(t=>!o.includes(t)));
  try{localStorage.setItem(KO,JSON.stringify(ORD));}catch(e){}
  const menu=document.querySelector('#nav .nghub .ngm');                 // stesso ordine anche nel menu nascosto
  if(menu)ORD.forEach(t=>{const b=menu.querySelector(`button[data-t="${t}"]`);if(b)b.parentElement.appendChild(b);});
  clearTimeout(salvaT);salvaT=setTimeout(()=>{try{window.ebAccount&&ebAccount.ordine&&ebAccount.ordine.salva(ORD).catch(()=>{});}catch(e){}},800);}
 // FLIP: le card che cambiano posto scorrono dalla posizione vecchia alla nuova (la posizione "vecchia" e' quella
 // visibile in quel momento, anche a meta' di un'animazione: niente scatti se si scambia in fretta)
 function sposta(fn){const ce=carte().filter(c=>!c.classList.contains("hbph")),prima=new Map(ce.map(c=>[c,c.getBoundingClientRect()]));fn();
  ce.forEach(c=>{const a=prima.get(c);c.style.transition="none";c.style.transform="";const b=c.getBoundingClientRect(),dx=a.left-b.left,dy=a.top-b.top;
   if(Math.abs(dx)<1&&Math.abs(dy)<1)return;
   c.style.transform=`translate(${dx}px,${dy}px)`;c.getBoundingClientRect();     // forza il ricalcolo prima dell'animazione
   c.style.transition="transform .3s cubic-bezier(.2,.8,.2,1)";c.style.transform="";});}

 /* TRASCINAMENTO (v8.95b, rifatto dopo la prova di Ya: "sparisce e sfarfalla"):
    - la card toccata resta nella griglia come POSTO VUOTO (segnaposto tratteggiato) e sotto il dito si muove una sua
      COPIA fissata allo schermo: la copia non dipende dalla griglia, quindi non salta quando le altre si spostano;
    - la card di destinazione si cerca con le posizioni DI GRIGLIA (offsetLeft/Top, non toccate dalle animazioni):
      prima si usavano quelle animate e la card andava avanti e indietro tra due posti (lo sfarfallio);
    - la cattura del puntatore sta sulla sezione, che non si sposta mai (spostare la card toccata la faceva perdere);
    - vicino al bordo alto o basso dello schermo la pagina scorre da sola (telefono: card in fondo alla lista). */
 function inizia(){const c=P.c,r=c.getBoundingClientRect();P.drag=true;P.ox=P.x-r.left;P.oy=P.y-r.top;
  const k=c.cloneNode(true);k.classList.add("hbclone");k.removeAttribute("data-vai");k.setAttribute("aria-hidden","true");
  Object.assign(k.style,{left:r.left+"px",top:r.top+"px",width:r.width+"px",height:r.height+"px",transform:"",transition:""});
  document.body.appendChild(k);P.k=k;c.classList.add("hbph");c.setAttribute("aria-grabbed","true");
  try{el.setPointerCapture(P.id);}catch(_){}clearTimeout(riposo);
  try{navigator.vibrate&&navigator.vibrate(8);}catch(_){}
  P.giro=requestAnimationFrame(scorri);}
 // posizione di griglia di ogni card (in coordinate dello schermo) e card sotto al punto x,y
 function sotto(x,y){const g=griglia().getBoundingClientRect();
  return carte().find(k=>{const l=g.left+k.offsetLeft,t=g.top+k.offsetTop;return x>=l&&x<=l+k.offsetWidth&&y>=t&&y<=t+k.offsetHeight;});}
 function trascina(x,y){P.cx=x;P.cy=y;
  P.k.style.transform=`translate(${x-P.x}px,${y-P.y}px) scale(1.05)`;          // la copia segue il dito
  const s=sotto(x,y),c=P.c;if(!s||s===c)return;
  const L=carte(),i=L.indexOf(c),j=L.indexOf(s);
  sposta(()=>{j>i?s.after(c):s.before(c);});}
 // scorrimento automatico vicino ai bordi (40 px/s per ogni px dentro la fascia, al massimo ~18 px per fotogramma)
 function scorri(){if(!P||!P.drag)return;const y=P.cy==null?P.y:P.cy,F=80;
  const v=y<F?-(F-y)/F*18:y>innerHeight-F?(y-(innerHeight-F))/F*18:0;
  if(v){window.scrollBy(0,v);trascina(P.cx==null?P.x:P.cx,y);}
  P.giro=requestAnimationFrame(scorri);}
 function lascia(){clearTimeout(lungo);if(!P)return;const {c,drag,k,id,lungo:fuLungo}=P;cancelAnimationFrame(P.giro);P=null;
  // il clic che segue la pressione lunga o il trascinamento non deve aprire la scheda: si blocca solo per 400 ms
  if(drag||fuLungo){ignoraClick=true;clearTimeout(sblocco);sblocco=setTimeout(()=>{ignoraClick=false;},400);}
  try{el.hasPointerCapture&&el.hasPointerCapture(id)&&el.releasePointerCapture(id);}catch(_){}
  if(!drag){if(inModifica)aspetta();return;}
  // la copia vola al posto nuovo, poi sparisce e ricompare la card vera
  const r=c.getBoundingClientRect(),q=k.getBoundingClientRect();
  k.style.transition="transform .22s cubic-bezier(.2,.8,.2,1),box-shadow .22s";
  k.style.transform=`translate(${r.left-parseFloat(k.style.left)}px,${r.top-parseFloat(k.style.top)}px) scale(1)`;
  const fine=()=>{k.remove();c.classList.remove("hbph");c.setAttribute("aria-grabbed","false");};
  setTimeout(fine,q?230:0);
  salva(ordineDom());aspetta();}
 el.addEventListener("pointerdown",e=>{const c=e.target.closest(".hbcard");if(!c||e.button>0||P)return;
  P={c,id:e.pointerId,x:e.clientX,y:e.clientY,tipo:e.pointerType,drag:false};
  if(inModifica){aspetta();return;}
  clearTimeout(lungo);
  lungo=setTimeout(()=>{if(!P||P.c!==c)return;modifica(true);P.lungo=true;
   try{navigator.vibrate&&navigator.vibrate(12);}catch(_){}},PRESSIONE);});
 el.addEventListener("pointermove",e=>{if(!P||e.pointerId!==P.id)return;const dx=e.clientX-P.x,dy=e.clientY-P.y;
  if(!inModifica){if(Math.hypot(dx,dy)>SOGLIA){clearTimeout(lungo);P=null;}return;}     // si sta scorrendo la pagina
  if(!P.drag){if(Math.hypot(dx,dy)<SOGLIA)return;inizia();}
  e.preventDefault();trascina(e.clientX,e.clientY);});
 // sul documento: il dito o il mouse possono essere lasciati anche fuori dalla griglia
 document.addEventListener("pointerup",e=>{if(P&&e.pointerId==P.id)lascia();});
 document.addEventListener("pointercancel",e=>{if(P&&e.pointerId==P.id)lascia();});
 // telefono: durante la modifica il dito trascina la card e non fa scorrere la pagina
 el.addEventListener("touchmove",e=>{if(inModifica&&P)e.preventDefault();},{passive:false});
 // niente menu del tasto destro / fumetto del telefono sulla pressione lunga
 el.addEventListener("contextmenu",e=>{if(e.target.closest(".hbcard"))e.preventDefault();});
 // in modifica (e subito dopo la pressione lunga) il tocco non apre la scheda: si ferma prima dell'ascoltatore globale
 // v9.593 il grafico si apre da qui
 el.addEventListener("click",e=>{const g=e.target.closest("[data-grafico]");if(inModifica||ignoraClick)return;
  if(g){try{apriGrafico(spec());}catch(er){fail("Grafico",null,er);}return;}});
 el.addEventListener("click",e=>{if(e.target.closest(".hbfine")){modifica(false);return;}
  if(e.target.closest(".hbrip")){sposta(()=>{const g=griglia();BASE.forEach(t=>{const c=g.querySelector(`.hbcard[data-vai="${t}"]`);if(c)g.appendChild(c);});});
   salva(ordineDom());aspetta();return;}
  if((inModifica||ignoraClick)&&e.target.closest(".hbcard")){e.preventDefault();e.stopPropagation();}},true);
 // un tocco fuori dalle card (e fuori dalla barra) chiude la modifica, come su iPhone
 document.addEventListener("pointerdown",e=>{if(inModifica&&!e.target.closest(".hbcard,.hbedit"))modifica(false);});
 // tastiera: Esc esce; le frecce spostano la card che ha il fuoco
 el.addEventListener("keydown",e=>{if(!inModifica)return;if(e.key=="Escape"){modifica(false);return;}
  const c=e.target.closest(".hbcard");if(!c)return;const L=carte(),i=L.indexOf(c);
  const passo={ArrowLeft:-1,ArrowUp:-1,ArrowRight:1,ArrowDown:1}[e.key];if(!passo)return;e.preventDefault();
  const j=i+passo;if(j<0||j>=L.length)return;sposta(()=>{passo>0?L[j].after(c):L[j].before(c);});c.focus();salva(ordineDom());aspetta();});

 disegna();
 // l'ordine salvato nel profilo vince su quello del browser (stesso account su piu' dispositivi): letto una volta
 let letto=false;
 function dalProfilo(){if(letto||!window.ebAccount||!ebAccount.ordine)return;const s=ebAccount.stato&&ebAccount.stato();if(!s||!s.sessione)return;letto=true;
  ebAccount.ordine.leggi().then(o=>{if(o&&JSON.stringify(o)!=JSON.stringify(ORD)&&applica(o)){try{localStorage.setItem(KO,JSON.stringify(ORD));}catch(e){}if(!inModifica)disegna();}})
   .catch(()=>{letto=false;});}
 setTimeout(dalProfilo,2500);
 // ogni volta che si apre la pagina si ridisegna (es. "Registro" compare solo dopo l'accesso admin)
 const t=document.querySelector('#nav button[data-t="mercati"]');if(t)t.addEventListener("click",()=>{disegna();dalProfilo();setTimeout(guida,450);});

 /* ---------- v8.97 GUIDA AL PRIMO INGRESSO (Ya, 23/11/2026: "un tutorial leggerissimo, una volta sola") ----------
    La prima volta che si apre Mercati la prima card "mima" il gesto: un cerchio come un dito la preme, la card traballa
    e scivola un po' di lato, come se la si spostasse. Sotto, un fumetto con una riga e "Ho capito".
    Si chiude con "Ho capito" o con qualsiasi tocco (anche iniziando davvero a spostare una card) e non torna piu':
    localStorage "ebGuidaHub". Non compare a chi ha gia' un ordine suo (sa gia' come si fa).
    DEBUG: localStorage.removeItem("ebGuidaHub") e riaprire Mercati la fa rivedere; ebHub.guida() la mostra subito. */
 // v9.241 chiave nuova (ebGuidaHub2): con la vecchia regola un qualsiasi tocco la chiudeva subito, quindi molti non
 //   l'hanno mai letta. Si rivede una volta, anche da chi ha gia' un ordine suo.
 const KG="ebGuidaHub2";
 const vista=()=>{try{return localStorage.getItem(KG)=="1";}catch(e){return true;}};
 function guida(forza){if(!forza&&(window.ebVisite||0)<3)return;   // v9.545 non al primo accesso: dalla terza visita
  if((!forza&&vista())||inModifica||el.querySelector(".hbguida"))return;
  const g=griglia(),c=g&&g.querySelector(".hbcard");if(!c||!el.classList.contains("on")&&!forza)return;
  c.classList.add("hbdemo");
  const dito=document.createElement("span");dito.className="hbdito";dito.setAttribute("aria-hidden","true");
  dito.style.left=(c.offsetLeft+c.offsetWidth/2)+"px";dito.style.top=(c.offsetTop+c.offsetHeight*.42)+"px";dito.style.setProperty("--dx",Math.round(c.offsetWidth*.26)+"px");   // il "dito" scivola quanto la card
  const f=document.createElement("div");f.className="hbguida";f.setAttribute("role","dialog");f.setAttribute("aria-label","Come riordinare le schede");
  f.innerHTML=`<b>Metti prima le schede che usi di più</b><span>Tieni premuta una card finché non traballa, poi trascinala dove vuoi.</span>
   <button type="button" class="hbguida-ok">Ho capito</button>`;
  f.style.left=c.offsetLeft+"px";f.style.top=(c.offsetTop+c.offsetHeight+12)+"px";
  g.append(dito,f);
  const chiudi=()=>{try{localStorage.setItem(KG,"1");}catch(e){}c.classList.remove("hbdemo");dito.remove();
   f.classList.add("via");setTimeout(()=>f.remove(),220);document.removeEventListener("pointerdown",fuori,true);};
  // v9.241 (Ya: "la guida non arriva piu'") si chiude solo con "Ho capito" o iniziando davvero a spostare una card
  //   (modifica() preme "Ho capito"): prima ogni tocco la chiudeva, anche quello per scorrere la pagina sul telefono.
  const fuori=()=>{};
  f.querySelector(".hbguida-ok").onclick=chiudi;}
 // v9.241 la guida parte OGNI volta che la pagina Mercati diventa attiva (finche' non e' stata vista): prima partiva solo
 //   dal pulsante nascosto #nav [data-t=mercati], mentre la barra delle schede e il menu' aprono Mercati con go(), quindi
 //   la guida non compariva piu' a nessuno.
 let eraOn=el.classList.contains("on");
 new MutationObserver(()=>{const on=el.classList.contains("on");if(on&&!eraOn)setTimeout(guida,600);eraOn=on;}).observe(el,{attributes:true,attributeFilter:["class"]});
 // aperta direttamente su Mercati (es. indirizzo con #mercati): la guida parte quando la pagina e' pronta
 setTimeout(()=>{if(el.classList.contains("on"))guida();},1200);
 // a pagina appena aperta si leggono i dati che mancano; chiudendo un grafico la card mostra quello
 new MutationObserver(()=>{if(el.classList.contains("on"))leggiDopo();}).observe(el,{attributes:true,attributeFilter:["class"]});
 {const m=document.getElementById("tvmodal");if(m)new MutationObserver(()=>{if(m.hidden&&el.classList.contains("on")&&X.spec!=spec()){X.ko.graf=false;disegna();leggiDopo();}}).observe(m,{attributes:true,attributeFilter:["hidden"]});}
 window.ebHub={disegna,stato:()=>({vix:X.vix,idee:X.idee&&X.idee.length,spec:spec(),candele:X.graf&&X.graf.L.length}),ordine:()=>ORD.slice(),modifica,guida:()=>guida(true)};
}catch(e){console.error("[EdgeValor] hub mercati:",e);}})();
