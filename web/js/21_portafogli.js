
/* ---------- portafogli modello ----------
   Dati da D.port (vedi cot_radar/portafogli.py): tre profili (conservativo, moderato, aggressivo), solo acquisti,
   rotazione il primo giorno di borsa di ogni mese. In alto un selettore a segmenti (Conservativo / Moderato /
   Aggressivo: "stesso motore, rischio diverso") e la CARD PRINCIPALE del profilo: rischio, descrizione, rendimento
   annuo, max drawdown, 10.000 euro dall'inizio dello storico, composizione per classe, le azioni scelte del mese
   e la spiegazione apribile della rotazione. Sotto, per il profilo scelto:
     1. "Portafoglio di <mese>" del profilo scelto: righe raggruppate per classe (Azionario, Obbligazionario,
        Materie prime, Cripto, Liquidita'), per ogni mercato lo strumento UCITS/ETC/ETP da comprare in Europa con
        ISIN copiabile, peso e importo in euro sul capitale scritto dall'utente; le azioni scelte elencate una per
        una (o l'ANTEPRIMA provvisoria del mese prossimo); esposizione al dollaro stimata;
        in alto il CONTO ALLA ROVESCIA al prossimo ribilanciamento (giorno di rotazione, 09:00 ora italiana);
     2. il rischio del MESE della rotazione (es. ottobre): la composizione di oggi tenuta in ogni ottobre dello
        storico, con rendimento e max drawdown dentro il mese anno per anno, esempio su 10.000 euro e
        stagionalita' del mese per ogni mercato (nessuna statistica per anno solare);
     3. la curva del capitale: storico, fuori campione (dal 2016) e live (dalla prima rotazione pubblicata),
        con il confronto S&P 500 (v8.52, prima 60/40); passando il mouse si leggono data e valore;
     4. tabella dei periodi, ultime rotazioni (entrati / usciti / tenuti) e mercati esclusi con il motivo.
   Il profilo scelto resta salvato nel browser (localStorage "ebProfilo"). */
try{(function(){const P=D.port,el=$("portc")||$("port");if(!el)return;   // v9.289 dentro #portc: sopra c'e' #pdash
 // v7.93 BASIC / PREMIUM: senza dati Premium (premium.py li toglie dalla pagina) composizione, pesi, rischio del mese,
 //   acquisto guidato, rotazioni e "Il mio conto" diventano lucchetti; andamento, statistiche e crisi restano a tutti.
 //   Le liste mancanti diventano vuote, cosi' le funzioni comuni (nomi, confronti) non si rompono.
 const PREM=EB_PREMIUM&&(P.profili||[]).every(p=>Array.isArray(p.composizione));
 if(!PREM)(P.profili||[]).forEach(p=>{["composizione","ammessi","base","esclusi","rotazioni"].forEach(k=>{if(!Array.isArray(p[k]))p[k]=[];});
  (p.mesi_chiusi||[]).forEach(m=>{if(!Array.isArray(m.asset))m.asset=[];});
  if(p.mese&&!Array.isArray(p.mese.mercati))p.mese.mercati=[];});
 if(!P||!P.profili||!P.profili.length){el.innerHTML=`<h2>Portafogli modello</h2><div class="sub psub">Tre profili di rischio in euro: solo acquisti, ribilanciamento una volta al mese.
   <details class="info"><summary title="Come funziona" aria-label="Come funziona">i</summary><div>Ogni profilo ha mercati e pesi fissi. Un mercato azionario resta finch&eacute; &egrave; sopra la media a 200 giorni, altrimenti va in liquidit&agrave;; Treasury e oro restano sempre. Numeri in euro, costi 0,10% a ogni rotazione.</div></details></div>`;return;}
 const CL={azioni:"var(--c1)","azioni singole":"var(--acc)",obbligazioni:"var(--c4)",metalli:"var(--warn)","materie prime":"var(--c2)",crypto:"var(--c5)",liquidita:"var(--c3)"};
 // nomi delle classi per la "composizione per classe" della card principale (ordine fisso di lettura)
 const CLN=[["azioni","Azionario (ETF)"],["azioni singole","Azioni singole"],["obbligazioni","Obbligazionario"],["metalli","Metalli preziosi"],["materie prime","Materie prime"],["crypto","Crypto"],["liquidita","Liquidità"]];
 // macro-classi per raggruppare le righe del portafoglio (azioni singole stanno nell'Azionario)
 const MACRO=[["Azionario",["azioni","azioni singole"]],["Obbligazionario",["obbligazioni"]],["Materie prime",["metalli","materie prime"]],["Crypto",["crypto"]],["Liquidità",["liquidita"]]];
 // borsa dal suffisso del ticker Yahoo; "ue:false" = di solito NON acquistabile dai broker europei per privati
 const BORSE={T:["Tokyo",1],NS:["India (NSE)",0],BO:["India (BSE)",0],SS:["Shanghai",0],SZ:["Shenzhen",0],HK:["Hong Kong",1],MI:["Milano",1],DE:["Xetra",1],PA:["Parigi",1],AS:["Amsterdam",1],L:["Londra",1],SW:["Svizzera",1],MC:["Madrid",1],BR:["Bruxelles",1],KS:["Corea",0],TW:["Taiwan",0],AX:["Australia",1],TO:["Toronto",1]};
 const borsa=t=>{const m=/\.([A-Z]+)$/.exec(t);return m?(BORSE[m[1]]||[m[1],1]):["USA",1];};
 const MESI=["gennaio","febbraio","marzo","aprile","maggio","giugno","luglio","agosto","settembre","ottobre","novembre","dicembre"];
 const SETT={tech:["Tecnologia"],tlc:["Comunicazione"],cdis:["Beni voluttuari"],cstap:["Prima necessità"],salute:["Salute"],fin:["Finanza"],ind:["Industria"],mat:["Materiali"],ener:["Energia"],util:["Servizi pubblici"],imm:["Immobiliare"]};
 // capitale per calcolare gli importi in euro di ogni riga (salvato nel browser)
 // v9.126 (Ya) CAPITALE MINIMO 10.000 EURO in tutta la scheda: sotto, alcuni ETF a quote intere non si comprano nel peso giusto
 const CAP_MIN=10000;
 // v9.191 (Ya: "ok") MESI CHIUSI IN EURO come la Traccia reale della home: registro live in euro (P.reale, titoli veri).
 // v9.836 (ispezione del 02/01/2027) nessuna riserva in un'altra valuta: P.chiusure e' la curva tecnica in dollari e a
 //   dicembre dava -0,9% dove il registro in euro dava +1,2%. Un mese che non e' nella traccia non si mostra ancora.
 const mcE=(x,id)=>{const R=P.reale,k=R&&R.mesi?R.mesi.indexOf(x.mese):-1,e=k>=0&&R.profili&&R.profili[id];
  return e&&e.r[k]!=null?{r:e.r[k],dd:(e.dm||[])[k]!=null?e.dm[k]:null}:null;};
 const chiusiE=id=>(P.chiusure||[]).filter(x=>x.profili&&x.profili[id]&&mcE(x,id));
 // v9.126 (Ya) accanto a "media dal 2006" il rendimento FUORI CAMPIONE (dal 2016, anni non usati per tarare le regole)
 const oosT=(p,testo)=>{const o=((p.stat_eur&&p.stat_eur.oos)||(p.stat&&p.stat.oos)||{}).cagr;if(o==null||!P.oos_dal)return "";
  const s=`fuori campione dal ${P.oos_dal.slice(0,4)}: ${pc(o)}`;return testo?` (${s})`:`<i class="poos">${s}</i>`;};   // v9.188 su una riga sua: sul telefono non esce dalla card
 let capitale=10000;try{const c=+localStorage.getItem("ebCapitale");if(c>0)capitale=Math.max(CAP_MIN,c);}catch(e){}
 // v6.100 SIMULATORE: capitale, orizzonte e leva scelti dall'utente (ricordati nel browser)
 let simCap=100000,simOrz="5",simLeva="1.0";
 try{const c=+localStorage.getItem("ebSimCap");if(c>0)simCap=c;simOrz=localStorage.getItem("ebSimOrz")||simOrz;simLeva=localStorage.getItem("ebSimLeva")||simLeva;}catch(e){}
 const RISK={conservativo:["Basso","r1"],moderato:["Medio","r2"],aggressivo:["Alto","r3"]};
 const pc=(v,d=1)=>{v=ebZ(v,d);return v==null?"n/d":(v>0?"+":"")+fx(v,d)+"%";};
 // v9.142 (Ya, 01/12/2026: "In apertura" ancora alle 22): la rotazione si esegue alle 09:00 italiane del suo giorno;
 //   da quel momento i testi passano al passato/presente anche se i prezzi del giorno non sono ancora arrivati
 const partita=ymd=>!!ymd&&Date.now()>=oraRoma(ymd,9).getTime();
 const siEsegue=ymd=>`${partita(ymd)?"eseguita":"si esegue"} all'apertura del ${gg(ymd)}`;
 // v7.36 migliaia SEMPRE con il punto: Intl it-IT non separa i numeri di 4 cifre ("5000 €" accanto a "10.000 €")
 // v9.10 migliaia con il separatore della lingua scelta: 10.000 in italiano, 10,000 in inglese (le caselle leggono solo le cifre)
 const mil=v=>{const n=Math.round(v),t=String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g,EB_LANG=="en"?",":".");return (n<0?"-":"")+t;};
 const eur=v=>v==null?"n/d":mil(v)+" €";
 const gg=d=>d?d.slice(8,10)+"/"+d.slice(5,7)+"/"+d.slice(0,4):"";
 const nomeK=k=>{for(const p of P.profili){const c=p.composizione.find(x=>x.k==k);if(c)return c.nome;const a=p.ammessi.find(x=>x.k==k);if(a)return a.nome;}return k=="AZ"?"Azioni scelte":k;};
 let sel=P.profili[1].id,per="tutto",tutteRot=false,hPer="tutto",azPag=0;   // azPag = pagina delle azioni scelte (v9.254)   // v9.249 hPer = periodo del grafico della testata
 // v7.9 la scheda in 3 sezioni (meno scorrimento, soprattutto da telefono): Oggi / Storico / Rotazioni (ricordata)
 // v7.64 "Il mio conto" diventa una sezione propria (prima era una card in "Oggi": rumore per chi non la usa)
 const VISTE=[["oggi","Oggi"],["storico","Storico"],["rotazioni","Rotazioni"],["conto","Il mio conto"]];
 // v7.64 "Acquisto diretto" si apre e si chiude (ricordato nel browser); chiuso di partenza: in "Oggi" resta il riassunto
 let acqAperto=false;try{acqAperto=localStorage.getItem("ebAcqAperto")=="1";}catch(e){}
 let vista="oggi";try{const v=localStorage.getItem("ebPortVista");if(VISTE.some(x=>x[0]==v))vista=v;}catch(e){}
 try{const s=localStorage.getItem("ebProfilo");if(s&&P.profili.some(p=>p.id==s))sel=s;}catch(e){}

 // --- ciambella dei pesi (SVG): un arco per mercato, colore = classe
 function ciambella(comp){const R=62,C=2*Math.PI*R;let off=0;
  const archi=comp.map(c=>{const l=C*c.peso/100,s=`<circle r="${R}" cx="80" cy="80" fill="none" stroke="${CL[c.classe]||"var(--c3)"}" stroke-width="22" stroke-dasharray="${Math.max(0,l-2)} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 80 80)"><title>${esc(c.nome)}: ${fx(c.peso,1)}%</title></circle>`;off+=l;return s;}).join("");
  const n=comp.filter(c=>c.k!="CASH").length;
  return `<svg viewBox="0 0 160 160" class="ptorta" role="img" aria-label="Composizione del portafoglio">${archi}<text x="80" y="76" text-anchor="middle" class="ptn">${n}</text><text x="80" y="96" text-anchor="middle" class="ptl">${n==1?"mercato":"mercati"}</text></svg>`;}

 // --- curva del capitale (SVG, scala logaritmica: le percentuali hanno la stessa altezza in ogni epoca)
 // v8.55 riferimento del profilo (p.bench_p: stessa quota di azioni) al posto di quello unico; se manca, quello generale
 const rifP=p=>p.bench_p||P.bench||{};
 /* v9.04 CURVA DEL CAPITALE RIFATTA (richiesta di Ya e di un collega, 23/11/2026):
      - disegnata alla larghezza VERA del riquadro (prima 900 px stirati: testi deformati, "LIVE" tagliato a destra);
      - griglia a passi uguali in scala logaritmica (x2: 50, 100, 200, 400, 800...): righe tutte alla stessa distanza;
      - tre fasi dichiarate in alto, separate da linee verticali tratteggiate: BACKTEST (regole scelte qui),
        VERIFICA (stesse regole su anni non usati per sceglierle, simulata) e LIVE (rotazioni registrate dal vivo);
        sotto ogni nome il rendimento annuo e il drawdown massimo della fase;
      - il drawdown peggiore di ogni fase e' segnato: due linee verticali tratteggiate (picco e minimo) con la fascia
        rossa leggera fra le due e il valore sul minimo;
      - Live in ambra (non piu' una seconda linea turchese uguale al portafoglio), con il pallino di oggi. */
 function fasiCurva(s,p){const f=[{k:"bt",n:"Backtest",da:s[0][0],a:P.oos_dal}];
  if(P.oos_dal&&P.oos_dal>s[0][0])f.push({k:"ver",n:"Verifica",da:P.oos_dal,a:p.live_dal||null});else Object.assign(f[0],{n:"Verifica",k:"ver",a:p.live_dal||null});   // vista "Dal 2016": tutta verifica
  if(p.live_dal)f.push({k:"live",n:"Live",da:p.live_dal,a:null});
  // v9.838 i numeri arrivano dal motore (p.fasi: chiusure giornaliere, live dal registro); qui restano solo le posizioni sul grafico
  const M=p.fasi||{};return f.map(x=>{const q=s.filter(v=>v[0]>=x.da&&(!x.a||v[0]<x.a));if(q.length<2)return null;
   let pk=q[0],dd=0,pkD=q[0],tr=q[0];for(const v of q){if(v[1]>pk[1])pk=v;const d=v[1]/pk[1]-1;if(d<dd){dd=d;pkD=pk;tr=v;}}
   const anni=(new Date(q[q.length-1][0])-new Date(q[0][0]))/315576e5;
   return Object.assign(x,{q,cagr:anni>=1?(Math.pow(q[q.length-1][1]/q[0][1],1/anni)-1)*100:null,tot:(q[q.length-1][1]/q[0][1]-1)*100,dd:dd*100,pk:pkD,tr},M[x.k]?{cagr:M[x.k].cagr!=null?M[x.k].cagr:null,tot:M[x.k].tot!=null?M[x.k].tot:null,dd:M[x.k].dd}:{});}).filter(Boolean);}
 function curva(p){const box=el.querySelector(".pgraf"),W=Math.max(320,Math.round(((box&&box.clientWidth)||el.clientWidth||960)-24)),
   tel=W<600,H=tel?260:330,L=tel?40:50,Rm=tel?10:16,T=14,B=28;
  let pts=p.curva,bench=rifP(p).curva||[];
  const dal=per=="oos"?P.oos_dal:per=="live"?(p.live_dal||P.oos_dal):null;
  if(dal){pts=pts.filter(x=>x[0]>=dal);if(per=="live"&&p.fasi&&p.fasi.live&&pts[0]&&pts[0][0]>dal)pts.unshift([dal,p.fasi.live.base]);bench=bench.filter(x=>x[0]>=dal);}
  if(pts.length<2)return `<div class="small" style="padding:30px;text-align:center">Dati non ancora sufficienti per questo periodo.</div>`;
  const b0=pts[0][1],bb0=(bench[0]||[0,1])[1];
  const s=pts.map(x=>[x[0],x[1]/b0*100]),sb=bench.map(x=>[x[0],x[1]/bb0*100]);
  const t0=+new Date(s[0][0]),t1=+new Date(s[s.length-1][0]);
  const tutti=s.concat(sb).map(x=>x[1]),lo=Math.log(Math.min(...tutti)*.95),hi=Math.log(Math.max(...tutti)*1.05);
  const X=d=>L+(+new Date(d)-t0)/(t1-t0||1)*(W-L-Rm),Y=v=>T+(hi-Math.log(v))/(hi-lo||1)*(H-T-B);
  const path=a=>a.map((x,i)=>(i?"L":"M")+X(x[0]).toFixed(1)+" "+Y(x[1]).toFixed(1)).join("");
  // griglia: raddoppi di 100 (stessa distanza in scala log); se il periodo e' corto anche i x1,5 (150, 300...)
  let passi=[12.5,25,50,100,200,400,800,1600,3200,6400].filter(v=>Math.log(v)>lo&&Math.log(v)<hi);
  if(passi.length<3)passi=passi.concat(passi.map(v=>v*1.5)).filter(v=>Math.log(v)>lo&&Math.log(v)<hi).sort((a,b)=>a-b);
  const righe=passi.map(v=>`<line x1="${L}" x2="${W-Rm}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" class="pgr${v==100?" p100":""}"/><text x="${L-7}" y="${(Y(v)+4).toFixed(1)}" text-anchor="end" class="pax">${fx(v,v%1?1:0)}</text>`).join("");
  const anni=[];for(let a=+s[0][0].slice(0,4)+1;a<=+s[s.length-1][0].slice(0,4);a++)anni.push(a);
  const passoA=Math.ceil(anni.length/(tel?6:11))||1;
  const etA=anni.filter((a,i)=>i%passoA==0).map(a=>`<text x="${X(a+"-01-01").toFixed(1)}" y="${H-8}" text-anchor="middle" class="pax">${a}</text>`).join("");
  // fasi: fondo, separatore tratteggiato, intestazione (nome + rendimento annuo + drawdown massimo)
  const F=fasiCurva(s,p),ult=s[s.length-1];
  // nel grafico solo il nome della fase (in alto a sinistra della sua fascia, se c'e' spazio); i numeri sono sopra, nei chip
  const fasi=F.map((f,i)=>{const x0=Math.max(L,X(f.da)),x1=f.a?X(f.a):W-Rm,w=x1-x0;
   return `<rect x="${x0.toFixed(1)}" y="${T}" width="${Math.max(0,w).toFixed(1)}" height="${H-T-B}" class="pfz ${f.k}"/>
    ${i?`<line x1="${x0.toFixed(1)}" x2="${x0.toFixed(1)}" y1="${T}" y2="${H-B}" class="pfsep"/>`:""}
    ${w>=(tel?64:84)?`<text x="${(x0+8).toFixed(1)}" y="${T+15}" class="pfet ${f.k}">${f.n.toUpperCase()}</text>`:""}`;}).join("");
  const chip=F.map(f=>`<span class="pfchip ${f.k}"><small></small><b>${f.n}</b><em>${f.k=="live"?"dal "+gg(f.da):f.k=="bt"?`${f.da.slice(0,4)}&ndash;${String(+f.a.slice(0,4)-1)}`:"dal "+f.da.slice(0,4)}</em>
   <span>${f.k=="live"?pc(f.tot):(f.cagr!=null?pc(f.cagr)+" l'anno":pc(f.tot))} &middot; DD <b class="down">${pc(f.dd)}</b></span></span>`).join("");
  // drawdown peggiore di ogni fase (solo se almeno -5%, e non per il Live appena nato)
  const dds=F.filter(f=>f.k!="live"&&f.dd<=-5).map(f=>{const xa=X(f.pk[0]),xb=X(f.tr[0]),yb=Y(f.tr[1]);
   return `<rect x="${xa.toFixed(1)}" y="${T}" width="${Math.max(1,xb-xa).toFixed(1)}" height="${H-T-B}" class="pddz"/>
    <line x1="${xa.toFixed(1)}" x2="${xa.toFixed(1)}" y1="${T}" y2="${H-B}" class="pddl"/><line x1="${xb.toFixed(1)}" x2="${xb.toFixed(1)}" y1="${T}" y2="${H-B}" class="pddl"/>
    <text x="${Math.min(W-Rm-44,xb+5).toFixed(1)}" y="${(H-B-7).toFixed(1)}" class="pddt">${pc(f.dd)}</text>`;}).join("");   // v9.630 in basso, fuori dalle curve
  const live=p.live_dal?s.filter(x=>x[0]>=p.live_dal):[];
  return `<div class="pfasi">${chip}</div><div class="ptip pread" aria-live="off"></div><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="pcurva" data-t0="${t0}" data-t1="${t1}" data-l="${L}" data-r="${Rm}" data-lo="${lo}" data-hi="${hi}" data-t="${T}" data-b="${B}">
   ${fasi}${righe}${dds}${etA}
   ${sb.length?`<path d="${path(sb)}" class="pbench"/>`:""}<path d="${path(s)}" class="plinea"/>${live.length>1?`<path d="${path(live)}" class="plivel"/>`:""}
   ${live.length?`<circle cx="${X(ult[0]).toFixed(1)}" cy="${Y(ult[1]).toFixed(1)}" r="4.5" class="pliveo"/>`:""}
   <line class="pcur" x1="0" x2="0" y1="${T}" y2="${H-B}" style="display:none"/><circle class="pcurb" r="3.5" style="display:none"/><circle class="pcurp" r="4.5" style="display:none"/></svg>
   <div class="pleg"><span><i class="lp"></i>Portafoglio ${esc(p.nome.toLowerCase())}</span><span><i class="lb"></i>${esc(rifP(p).nome||"S&P 500")}</span>${p.live_dal?'<span><i class="ll"></i>Live</span>':""}<span><i class="ld"></i>Drawdown peggiore della fase</span></div>`;}

 // --- una riga del portafoglio: nome, strumento UCITS da comprare (ISIN copiabile), motivo, peso, importo in euro.
 //     Per "Azioni scelte": elenco dei 5 titoli (registrati, oppure ANTEPRIMA provvisoria del mese prossimo).
 // v9.128 (Ya: "Acquisto diretto o lo cancelliamo o lo fondiamo, non si capisce cosa comprare"): le QUOTE da comprare stanno
 //   sulla riga di ogni mercato del Portafoglio del mese; la card "Acquisto diretto" non c'e' piu'. In fondo alla card: stato
 //   dei prezzi, investito / resta sul conto e "Come comprare su Scalable" (con la commissione del broker).
 let PIANO=null;
 const AZ_MIN=250;   // v9.270 euro minimi per azione scelta (sotto: la quota va nell'S&P 500, vedi piano)
 const quoteTxt=r=>!r?"":r.cash?`<b>${eur(r.obi)}</b> restano sul conto`:r.inSp?"nell'S&amp;P 500":r.q==null?"prezzo in arrivo":r.q===0?(r.az?"non acquistabile":"1 quota costa di pi&ugrave;"):`<b>${r.q} ${r.az?(r.q==1?"azione":"azioni"):(r.q==1?"quota":"quote")}</b> &middot; ${eur(r.q*r.prezzo)}${r.conAz?`<small class="pq-az">con le azioni scelte</small>`:""}`;
 const rigaPiano=k=>PIANO&&PIANO.righe.find(r=>!r.az&&r.k==k);
 // v9.797 distanza dalla media a 200 giorni: la parola dice il verso, il numero non ha segno ("15,7% sotto", mai "-15,7% sopra la media")
 const su200=v=>v==null?"n/d":fx(Math.abs(v),1)+"% "+(v<0?"sotto":"sopra")+" la media a 200 giorni";
 function riga(c,p){const col=CL[c.classe]||"var(--c3)";
  const mot=c.k=="CASH"?"Liquidit&agrave; fissa del profilo + pesi dei mercati in pausa."
   :c.k=="AZ"?`filtro di mercato: S&amp;P 500 ${su200(c.trend)}`
   :`prezzo ${su200(c.trend)} · volatilit&agrave; ${fx(c.vol,0)}% · COT ${c.score!=null?sg(c.score,0):"n/d"} (informativo)`;
  // v8.46 rischio tassi (per tutti dal 21/11/2026): di quanto si muove l'ETF se il rendimento sale di 1 punto, dai dati degli
  //   ultimi 3 anni (portafogli.duration_empirica, libro CFA Vol. 6)
  const du=(P.duration||{})[c.k];
  // v9.302 (Ya, 09/12/2026: "troppo rumore, mettila nella i") la nota del capitale piccolo delle azioni scelte va nella (i)
  const motSp=c.k=="AZ"&&PREM&&PIANO&&PIANO.azSp?`<br><b>Con ${eur(capitale)} ogni azione sarebbe sotto ${eur(AZ_MIN)}</b>: la quota delle azioni scelte (${eur(PIANO.azSp)}) si compra con l'ETF S&amp;P 500, come la contano i risultati in pagina. Da ${eur(PIANO.azDa)} si comprano le singole azioni.`:"";
  const motD=(du?mot+` · <span title="Stima dai movimenti degli ultimi 3 anni (duration empirica): con i tassi in discesa vale al contrario">se i tassi salgono di 1 punto &asymp; ${fx(du,1)}%</span>`:mot)+motSp;
  const ue=c.ue?`<div class="pue"><span class="pue-n">${esc(c.ue.nome)}</span><button class="pisin" data-isin="${esc(c.ue.isin)}" title="Copia l'ISIN da cercare nell'app del broker"><code>${esc(c.ue.isin)}</code><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg></button></div>`
   :`<span>${esc(c.strumento)}</span>`;
  let tit="";
  // v7.61 fino a 20 titoli. v9.254 (Ya, 05/12/2026: "Altre 15 azioni: sostituiscilo con uno switch, senza allungare la
  //   scheda") pagine da 5 con un selettore 1-5 | 6-10 | 11-15 | 16-20: le pagine stanno una sopra l'altra nella stessa
  //   casella, quindi l'altezza resta quella della pagina piu' alta e la scheda non si allunga
  if(c.k=="AZ"){const VISIBILI=5,reg=c.titoli&&c.titoli.length,an=c.anteprima,lista=reg?c.titoli:(an&&an.titoli)||[];
   const quota=lista.length?c.peso/lista.length:0;if(azPag>=Math.ceil(lista.length/VISIBILI))azPag=0;
   // v9.270 capitale piccolo: la quota delle azioni scelte si compra con l'ETF S&P 500 (vedi AZ_MIN in piano)
   const azSp="";   // v9.302 nota spostata nella (i) (motSp)
   // v9.461 ultimo mese delle azioni scelte: dalla rotazione di c.fino la quota passa all'ETF S&P 500 (costi degli ordini)
   const fino=c.fino&&reg?`<div class="paz-ante" title="Le azioni scelte fanno circa 300 ordini l'anno, l'S&amp;P 500 due: con le commissioni rendono meno dell'S&amp;P 500."><b>Ultimo mese</b> &middot; da ${MESI[+c.fino.slice(5,7)-1]} questa quota passa all'ETF S&amp;P 500: meno ordini e meno commissioni.</div>`:"";
   if(lista.length)tit=`<div class="paz">${azSp}${fino}${reg?"":`<div class="paz-ante"><b>Anteprima per ${MESI[+an.mese.slice(5,7)-1]}</b> &middot; calcolata il ${gg(an.al)} con i prezzi di oggi. La lista definitiva si fissa l'ultimo giorno di borsa dopo la chiusura ed entra il ${gg(P.prossima)}.</div>`}
    ${lista.map((x,ix)=>{const b=borsa(x.t),sett=(SETT[x.s]||[x.s||""])[0];return `<button class="paz-r clic" data-az="${esc(x.t)}" title="Apri nell'Azionario">
     <span class="paz-id"><b>${esc(x.t)}</b><span class="paz-n">${esc(x.n)}</span>${x.sost?`<span class="paz-sost" title="${esc(x.sost_n||x.sost)} (${esc(x.sost)}) non si compra su Scalable: sostituito dal candidato acquistabile successivo, stessi filtri">al posto di ${esc(x.sost_n||x.sost)}</span>`:""}<span class="paz-isin" data-isinaz="${esc(x.t)}" hidden></span></span><span class="paz-s">${esc(sett)}</span><span class="paz-b${b[1]?"":" no"}" title="${b[1]?"Borsa di quotazione":"Di solito non acquistabile dai broker europei per privati"}">${b[0]}</span><span class="paz-p"><b>${fx(quota,quota<1?2:1)}%</b><em data-peso="${quota}">${eur(capitale*quota/100)}</em>${PREM?`<span class="pq" data-tk="${esc(x.t)}">${quoteTxt(PIANO&&PIANO.righe.find(r=>r.az&&r.tk==x.t))}</span>`:""}</span></button>`;}).reduce((pg,r,ix)=>{(pg[Math.floor(ix/VISIBILI)]=pg[Math.floor(ix/VISIBILI)]||[]).push(r);return pg;},[]).map((r,k,tutte)=>
     tutte.length<2?r.join(""):`${k==0?`<div class="paz-nav" data-tot="${lista.length}" data-n="${tutte.length}" data-vis="${VISIBILI}"><button type="button" data-azv="-1" aria-label="Azioni precedenti"${azPag==0?" disabled":""}>&lsaquo;</button><span class="paz-nt"><b>${azPag*VISIBILI+1}–${Math.min(lista.length,(azPag+1)*VISIBILI)}</b> di ${lista.length}</span><button type="button" data-azv="1" aria-label="Azioni successive"${azPag>=tutte.length-1?" disabled":""}>&rsaquo;</button></div><div class="paz-pgs">`:""}<div class="paz-pg${k==azPag?" on":""}" data-pg="${k}">${r.join("")}</div>${k==tutte.length-1?"</div>":""}`).join("")}</div>`;
   else tit=`<div class="small paz-vuoto">Le azioni (fino a 20) si scelgono l'ultimo giorno di borsa del mese, dopo la chiusura, ed entrano con la rotazione del ${gg(P.prossima)}.</div>`;}
  // l'elenco dei titoli sta su una riga a parte della griglia, a tutta larghezza (leggibile anche su telefono)
  return `<div class="prow${c.k=="AZ"?" prow-az":""}"><i style="background:${col}"></i><div class="pnome"><b>${c.k=="CASH"&&P.tasso_bce>0?"Liquidit&agrave; in XEON":esc(c.nome)}<details class="info pmot"><summary title="Perch&eacute; &egrave; in portafoglio" aria-label="Perch&eacute; &egrave; in portafoglio">i</summary><div>${motD}${c.k=="CASH"?`<br>${notaLiq()}`:c.ue&&c.ue.nota?`<br>${esc(c.ue.nota)}`:""}</div></details></b>${ue}</div>
   <div class="ppeso${PREM&&c.k!="AZ"&&rigaPiano(c.k)&&(rigaPiano(c.k).cash||rigaPiano(c.k).q!=null)?" con-q":""}"><b>${fx(c.peso,1)}%</b><span class="peur">${eur(capitale*c.peso/100)}</span>${PREM&&c.k!="AZ"?`<span class="pq" data-k="${c.k}">${quoteTxt(rigaPiano(c.k))}</span>`:""}<span class="pbar"><i style="width:${Math.min(100,c.peso*2.5)}%;background:${col}"></i></span></div>${tit}</div>`;}

 // --- composizione del mese raggruppata per macro-classe (Azionario, Obbligazionario, Materie prime, Cripto, Liquidita')
 // v9.263 (Ya, 06/12/2026, studio "difesa dell'Aggressivo") stato della difesa: con la crescita USA in calo 10 punti degli
 //   indici azionari passano al Treasury 10 anni. Dati: p.difesa {attiva, punti, quota} (cot_radar/portafogli.py).
 // v9.268 FRENO TECNOLOGIA (tutti i profili): quando il Nasdaq-100 fa peggio dell'S&P 500 (rapporto sotto la sua media a
 //   200 giorni) la quota USA scende a meta', il resto in liquidita'. Dati: p.freno_tech {attivo, quota}.
 function frenoRiga(p){const f=p.freno_tech;if(!f)return "";
  return `<div class="pdif ${f.attivo?"on":"off"}"><span class="pdif-p"></span><span>Freno tecnologia <b>${f.attivo?"attivo &middot; USA a met&agrave;":"spento"}</b></span><span class="pdif-s">Nasdaq ${f.attivo?"sotto":"in linea con"} l'S&amp;P 500</span><details class="info"><summary title="Come funziona" aria-label="Come funziona">i</summary><div>Ogni mese si confronta il Nasdaq-100 con l'S&amp;P 500. Se il rapporto tra i due &egrave; sotto la sua media a 200 giorni (le grandi aziende tecnologiche perdono forza), la quota in S&amp;P 500 e Nasdaq-100 scende a met&agrave; e il resto va in liquidit&agrave;. Dal 2006 attivo nel ${f.quota}% dei mesi. Nel test fuori campione dal 2016 riduce il drawdown massimo su tutti e tre i profili.</div></details></div>`;}
 // v9.377 CICLO ECONOMICO (Conservativo e Moderato): a ogni rotazione fino a 10 punti si spostano in base alla fase USA.
 //   Dati: p.ciclo {fase, punti, attivo, dal} (cot_radar/portafogli.py). Prima di "dal" la riga dice da quando parte.
 // v9.377 la riga mostra lo spostamento VERO della rotazione (c.a = mercati che ricevono, c.da = mercati che cedono,
 //   in punti: cot_radar/portafogli.py), non quello teorico: se un mercato di arrivo e' in pausa la quota va in liquidita'
 //   e la riga lo dice; se non c'e' nulla da spostare dice "nessuno spostamento".
 const tC=x=>typeof T=="function"?T(x):x;
 const CICLO_AZ=["SP500","NASDAQ","EAFE","EM"],CICLO_N={US10Y:"Treasury",GOLD:"oro",COPPER:"rame",WTI:"petrolio",CASH:"liquidità"};
 const cicloNomi=l=>{const ks=l.map(x=>x[0]),az=ks.filter(k=>CICLO_AZ.includes(k)),altri=ks.filter(k=>!CICLO_AZ.includes(k)).map(k=>tC(CICLO_N[k]||k));
  const n=(az.length?[tC("azioni")]:[]).concat(altri);return n.length>1?n.slice(0,-1).join(", ")+" "+tC("e")+" "+n[n.length-1]:n[0]||"";};
 function cicloRiga(p){const c=p.ciclo;if(!c||!c.fase)return "";
  const on=!!c.attivo,a=c.a||[],da=c.da||[],pt=a.reduce((t,x)=>t+x[1],0);
  const sotto=!on?"dalla prossima rotazione":!a.length?tC("nessuno spostamento questo mese"):`+${fx(pt,pt%1?1:0)}% ${cicloNomi(a)}, ${tC("da")} ${cicloNomi(da)}`;
  return `<div class="pdif ${on&&a.length?"on":"off"}"><span class="pdif-p"></span><span>Ciclo economico <b>${on?c.fase:`dal ${gg(P.prossima&&P.prossima>=c.dal?P.prossima:c.dal)}`}</b></span><span class="pdif-s">${sotto}</span><details class="info"><summary title="Come funziona" aria-label="Come funziona">i</summary><div>A ogni rotazione fino a ${c.punti} punti si spostano in base alla fase dell'economia USA (crescita dalla produzione industriale, inflazione dalla variazione in 6 mesi; dati di 2 mesi prima). <b>Ripresa</b>: da liquidit&agrave; e Treasury alle azioni. <b>Espansione</b>: ${c.punti/2} punti a rame e petrolio. <b>Stagflazione</b>: dalle azioni all'oro. <b>Rallentamento</b>: dalle azioni al Treasury. Un mercato in pausa non riceve punti: la sua parte resta in liquidit&agrave;. Nel test dal 2006, anche fuori campione dal 2016, aumenta il rendimento e riduce il drawdown massimo.</div></details></div>`;}
 function difesaRiga(p){const f=frenoRiga(p),d=p.difesa,c=cicloRiga(p);if(!f&&!d&&!c)return "";
  // v9.268 le righe di stato in un contenitore: stessa larghezza (la piu' lunga), una sotto l'altra
  return `<div class="pdifs">${f}${d?difesaSola(d):""}${c}</div>`;}
 function difesaSola(d){
  return `<div class="pdif ${d.attiva?"on":"off"}"><span class="pdif-p"></span><span>Difesa Treasury <b>${d.attiva?`attiva &middot; +${d.punti}%`:"spenta"}</b></span><span class="pdif-s">crescita USA ${d.attiva?"in calo":"in aumento"}</span><details class="info"><summary title="Come funziona" aria-label="Come funziona">i</summary><div>Ogni mese si guarda la crescita annua della produzione industriale USA (dato di 2 mesi prima). Se è scesa rispetto a 3 mesi prima, ${d.punti} punti degli indici azionari passano al Treasury 10 anni; quando risale tornano agli indici. Dal 2006 attiva nel ${d.quota}% dei mesi. Nel test fuori campione dal 2016 riduce il drawdown massimo con un rendimento quasi uguale.</div></details></div>`;}
 // v9.268 PROFILO DI RISCHIO (Ya, 06/12/2026: "l'asimmetria e' il vero valore, mostrala"): quanta parte dei rialzi e dei
 //   ribassi dell'S&P 500 il portafoglio ha preso, guadagni/perdite, mesi positivi e liquidita' media, sull'intero storico.
 //   Dati: p.profilo_rischio (cot_radar/portafogli.py, profilo_rischio). La linea bianca sulle barre = 100% (S&P 500).
 function profiloRischio(p){const r=p.profilo_rischio;if(!r||r.su==null||r.giu==null)return "";
  const bar=(cls,lab,v)=>`<div class="prk-b ${cls}"><span class="prk-l">${lab}</span><div class="prk-t"><i style="width:${Math.max(2,Math.min(100,v))}%"></i><em></em></div><b>${v}%</b></div>`;
  const k=(lab,v,sub)=>`<div class="prk-k"><small>${lab}</small><b>${v}</b><em>${sub}</em></div>`;
  return `<div class="card prk"><div class="prk-h"><h3 class="vft">Profilo di rischio</h3><details class="info"><summary title="Come leggerlo" aria-label="Come leggerlo">i</summary><div>Mese per mese dal ${r.dal.slice(0,4)}, in euro. <b>Quando l'S&amp;P 500 sale</b>: quanta parte del suo rialzo il portafoglio ha preso. <b>Quando scende</b>: quanta parte del ribasso. Prendere meno dei ribassi che dei rialzi &egrave; l'asimmetria che protegge il capitale. <b>Guadagni &divide; perdite</b>: somma dei mesi positivi divisa per la somma dei mesi negativi (sopra 1 i guadagni superano le perdite). <b>Liquidit&agrave; media</b>: quota tenuta in liquidit&agrave; al tasso BCE quando un mercato &egrave; sotto la sua media a 200 giorni.</div></details><span class="small">rispetto all'S&amp;P 500</span></div>
   <div class="prk-bars">${bar("su","Quando l'S&amp;P 500 sale",r.su)}${bar("giu","Quando l'S&amp;P 500 scende",r.giu)}</div>
   <div class="prk-ks">${k("Guadagni &divide; perdite",fx(r.gp,2),"S&amp;P 500 "+fx(r.gp_sp,2))}${k("Mesi positivi",r.pos+"%","S&amp;P 500 "+r.pos_sp+"%")}${r.liq!=null?k("Liquidit&agrave; media",r.liq+"%","al tasso BCE"):""}</div></div>`;}
 function composizione(p){const mesi=MESI[+P.rotazione.slice(5,7)-1];PIANO=PREM?piano(p):null;
  const gruppi=MACRO.map(g=>({n:g[0],r:p.composizione.filter(c=>g[1].includes(c.classe))})).filter(g=>g.r.length);
  // esposizione al dollaro: mercati quotati in USD (indici USA, Treasury, oro, Bitcoin) + azioni USA tra le scelte
  const USD=["SP500","NASDAQ","DOW","RUSSELL","US10Y","USBOND","GOLD","SILVER","PLATINUM","BTC","ETH"];
  let usd=p.composizione.filter(c=>USD.includes(c.k)).reduce((a,c)=>a+c.peso,0);
  const az=p.composizione.find(c=>c.k=="AZ");if(az){const l=(az.titoli&&az.titoli.length?az.titoli:(az.anteprima||{}).titoli)||[];if(l.length)usd+=az.peso*l.filter(x=>borsa(x.t)[0]=="USA").length/l.length;}
  // v9.558 quota di rischio del gruppo (p.rischio_quote.quote, somma 100): prima stava nelle barre della card dello storico
  const RQg=p.rischio_quote&&p.rischio_quote.quote,rkGr=g=>{if(!RQg)return "";const v=Math.round(g.r.reduce((a,c)=>a+(RQg[c.k]||0),0));
   return g.r.every(c=>c.k=="CASH")?"":`<em class="pgrk" title="Quota delle oscillazioni del portafoglio dovuta a questo gruppo (ultimi ${p.rischio_quote.giorni} giorni)">rischio ${v}%</em>`;};
  return `<div class="card pcomp"><div class="ptesta"><div><h3>Cosa comprare e quanto <span class="pbprof">${mesi}</span></h3>
    <span class="small">${p.composizione.filter(c=>c.k!="CASH").length} mercati</span>
    </div>${ciambella(p.composizione)}</div>
   ${/* v9.273 (Ya, 06/12/2026: "sistema questo scarabocchio") freno e difesa su una riga a tutta larghezza SOTTO la
        testata: prima stavano nella colonna del titolo e, con la ciambella accanto, finivano sopra di lei o accanto al
        sottotitolo */""}${difesaRiga(p)}
   ${gruppi.map(g=>`<div class="pgrp"><div class="pgrp-t"><span>${g.n}</span>${rkGr(g)}<b>${fx(g.r.reduce((a,c)=>a+c.peso,0),1)}%</b></div>${g.r.map(c=>riga(c,p)).join("")}</div>`).join("")}
   ${PREM?`<div class="pesec-in"><div class="pesec-t">Esecuzione del mese</div><div id="pacqt">${acquistoTesta(p)}</div></div>`:""}</div>
   ${/* v9.254 (Ya, 05/12/2026: "vuoto sotto Liquidita'"): da comprare / resta sul conto / stato della borsa in fondo alla
        lista; qui sotto restano come comprare, costi del broker ed esposizione al dollaro (riquadro largo in fondo). */""}
   ${/* v9.251 (Ya, 05/12/2026: "vuoto a destra, a sinistra troppo") importi, stato della borsa, come comprare, costi del
        broker ed esposizione al dollaro in un riquadro a parte: sul PC a destra sotto il rischio del mese, sul telefono
        subito dopo la lista (vedi .pgrid in stile.css). Stessi id e classi di prima: aggiornamenti in diretta invariati. */""}
   <div class="card pesec"><h3 class="pesec-t">Come eseguire</h3>${PREM?`<div class="pacq-f" id="pacq">${acquistoPiede(p)}</div>`:""}
   <div class="pfx"><span>Esposizione al dollaro stimata <b>${fx(usd,0)}%</b></span><details class="info"><summary title="Valute e strumenti" aria-label="Valute e strumenti">i</summary><div><b>Cambio</b>: gli strumenti in euro su mercati USA si muovono anche con EUR/USD.<br><b>Strumenti</b>: ETF ed ETC acquistabili in Europa; cerca l'ISIN nell'app del broker.</div></details></div></div>`;}

 // --- v6.91 ACQUISTO DIRETTO A QUOTE INTERE (Scalable e gli altri broker: con l'ordine normale si comprano solo quote
 //     intere). Per ogni strumento: quote = parte intera di (obiettivo / prezzo di 1 quota, con 0,5% di margine perche'
 //     il prezzo e' quello di chiusura e durante il giorno si muove). Le azioni scelte: se 1 azione costa piu' della sua
 //     quota, al suo posto la prima RISERVA (stessa regola, punteggio successivo) che ci sta (fino a novembre 2026
 //     max 1 titolo per settore; v7.61 da dicembre nessun limite per settore, come la regola fino a 20 titoli).
 //     Quello che avanza resta sul conto. Il modello e il registro live non cambiano: e' solo come lo realizzi tu.
 const MARG=1.005;
 // --- v7.6 VERSIONE COMPATTA (capitali sotto P.compatto.sotto): Nasdaq unito all'S&P 500 (pesi calcolati dal backend,
 //     cot_radar/portafogli.py profilo_compatto) e S&P 500 comprato con l'ETF Vanguard (quota piu' piccola, stesso indice)
 const compatto=cap=>!!(P.compatto&&cap>0&&cap<P.compatto.sotto);
 function compAcq(p,cap){if(!compatto(cap)||!p.compatto)return p.composizione;const w=p.compatto.pesi;
  return p.composizione.filter(c=>w[c.k]!=null).map(c=>Object.assign({},c,{peso:w[c.k]}));}
 // strumento da comprare per un mercato: {lk (chiave dei prezzi live), nome, isin, prezzo}
 function strumentoAcq(c,cap){
  if(c.k=="SP500"&&compatto(cap)&&P.compatto.sp500)return Object.assign({lk:"SP500C"},P.compatto.sp500);
  return c.ue?Object.assign({lk:c.k},c.ue):null;}
 const prezzoLive=(lk,base)=>{const lv=window.ebLive&&ebLive.ue&&ebLive.ue[lk];return (lv&&lv.p)||base||null;};
 // v7.33: capitale come parametro (test del profilo); senza = il capitale scritto dall'utente
 // v9.270 (Gemini/Ya 06/12/2026) AZIONI SCELTE CON CAPITALE PICCOLO: se ogni azione avrebbe meno di AZ_MIN euro, la
 //   quota delle azioni scelte si compra con l'ETF S&P 500 (stessa misura dei risultati in pagina, che contano gia' le
 //   azioni scelte come S&P 500): niente ordini da 40-75 euro, meno commissioni e imposte sulle transazioni.
 //   Solo se nel portafoglio c'e' una riga S&P 500 da comprare. Il modello e il registro live non cambiano.
 function piano(p,cap){cap=cap||capitale;const righe=[];let spesa=0,xeon=0;
  const ordine=[];MACRO.forEach(g=>compAcq(p,cap).filter(c=>g[1].includes(c.classe)).forEach(c=>ordine.push(c)));
  const cAz=ordine.find(c=>c.k=="AZ"&&(c.titoli||[]).length),spOk=ordine.some(c=>c.k=="SP500"&&c.peso>0),
   nAz=cAz?cAz.titoli.length:0,azSp=cAz&&spOk&&cap*cAz.peso/100/nAz<AZ_MIN?cap*cAz.peso/100:0,
   azDa=cAz?Math.ceil(AZ_MIN*nAz*100/cAz.peso/1000)*1000:null;     // capitale da cui si comprano le singole azioni
  ordine.forEach(c=>{const obi=cap*c.peso/100+(c.k=="SP500"?azSp:0);
   if(c.k=="AZ"&&azSp){(c.titoli||[]).forEach(x=>righe.push({az:true,inSp:true,nome:x.n,tk:x.t,q:0,prezzo:x.eur,obi:0}));return;}
   if(c.k=="AZ"){const lista=c.titoli||[];if(!lista.length)return;const per=obi/lista.length,ris=(c.riserve||[]).slice(),settori=new Set(c.regola20?[]:lista.map(x=>x.s));
    lista.forEach(x=>{let t=x,nota=null;
     if(!x.eur||x.eur*MARG>per){                                // 1 azione costa piu' della quota (o prezzo mancante)
      settori.delete(x.s);const i=ris.findIndex(r=>r.eur*MARG<=per&&(c.regola20||!settori.has(r.s))&&!lista.some(y=>y.t==r.t));
      if(i>=0){t=ris.splice(i,1)[0];nota=`al posto di ${x.n}${x.eur?` (1 azione &asymp; ${eur(x.eur)})`:""}`;}else{t=null;nota=`${x.n}: 1 azione costa pi&ugrave; della quota e nessuna riserva ci sta, resta sul conto`;}
      if(t&&!c.regola20)settori.add(t.s);}
     if(!t){righe.push({az:true,nome:x.n,tk:x.t,q:0,prezzo:x.eur,obi:per,nota});return;}
     const q=Math.floor(per/(t.eur*MARG));spesa+=q*t.eur;righe.push({az:true,nome:t.n,tk:t.t,q,prezzo:t.eur,obi:per,nota});});
    return;}
   // v7.1 LIQUIDITA' SUL CONTO: niente ETF overnight da comprare, la quota resta sul conto del broker (interessi)
   // v7.5 regola BCE: tasso sui depositi sotto zero = niente XEON (perde ogni giorno), si resta sul conto a 0%
   // v9.270 (Ya, 06/12/2026: "mi confondo tra XEON e liquidita'") con il tasso BCE positivo la liquidita' del modello
   //   si COMPRA in quote di XEON (rende il tasso BCE come nei risultati); resta sul conto solo con il tasso negativo
   //   (o se il prezzo di XEON manca). Sul conto a 0% il rendimento e' piu' basso di quello mostrato.
   const t=P.tasso_bce,neg=t!=null&&t<=0,uX=c.k=="CASH"&&c.ue,prX=uX&&prezzoLive(c.k,uX.prezzo);
   if(c.k=="CASH"&&(neg||!prX)){
    righe.push({k:"CASH",cash:true,neg,nome:"Liquidità sul conto",obi,real:obi,q:null,prezzo:null,
     nota:t==null?null:neg?`tasso BCE ${fx(t,2)}%: niente XEON`:`tasso BCE ${fx(t,2)}%`});return;}
   if(c.k=="CASH"){const q=Math.floor(obi/(prX*MARG));xeon+=q*prX;
    righe.push({k:"CASH",xeon:true,nome:uX.nome,isin:uX.isin,q,prezzo:prX,obi,nota:q?null:`1 quota costa di pi&ugrave;: resta sul conto`});return;}
   const u=strumentoAcq(c,cap),pr=u&&prezzoLive(u.lk,u.prezzo);   // v7.1: intraday se c'e'
   if(!pr){righe.push({k:c.k,nome:u?u.nome:c.nome,isin:u&&u.isin,q:null,prezzo:null,obi});return;}
   const q=Math.floor(obi/(pr*MARG));spesa+=q*pr;
   righe.push({k:c.k,nome:u.nome,isin:u.isin,q,prezzo:pr,obi,conAz:c.k=="SP500"&&azSp?azSp:0,nota:q?null:`1 quota costa di pi&ugrave;: resta sul conto`});});
  const scost=righe.reduce((a,r)=>a+Math.abs((r.real??(r.q||0)*(r.prezzo||0))-r.obi),0)/2/(cap||1)*100;
  // spesa = mercati (XEON escluso); xeon = liquidita' in quote; resto = arrotondamenti e liquidita' non comprata
  return {righe,spesa,xeon,resto:cap-spesa-xeon,scost,azSp,azDa};}
 // v7.33 CAPITALE MINIMO di un profilo: il piu' piccolo importo (griglia sotto) con cui, a quote intere e ai prezzi di oggi,
 //     il conto resta entro SCOST_OK punti percentuali dal modello. Sotto, alcune quote non si comprano e restano sul conto.
 const SCOST_OK=5,GRIGLIA_CAP=[1000,2000,3000,4000,5000,6000,7500,10000,12500,15000,20000,25000,30000,40000,50000,75000,100000];
 // (da quel capitale in su lo scarto resta sempre entro la soglia: sopra i 10.000 euro si torna alla versione intera,
 //  con quote piu' care, e lo scarto puo' risalire)
 const minimoCap=p=>{let m=null;for(let i=GRIGLIA_CAP.length-1;i>=0;i--){if(piano(p,GRIGLIA_CAP[i]).scost<=SCOST_OK)m=GRIGLIA_CAP[i];else break;}return m;};
 window.__scostamento=(id,cap)=>{const p=P.profili.find(x=>x.id==id);return p?{scost:piano(p,cap).scost,minimo:minimoCap(p)}:null;};   // DEBUG
 function compattoHTML(p){const c=p.compatto,s=c&&c.stat.totale,t=p.stat.totale||{};
  return `<div class="pacq-cmp"><span class="small">Versione compatta: capitale sotto ${eur(P.compatto.sotto)}</span>
   <details class="info"><summary title="Cos'&egrave;" aria-label="Cos'&egrave;">i</summary><div>Con meno di ${eur(P.compatto.sotto)} alcune quote intere costano troppo: l'<b>S&amp;P 500</b> si compra con l'ETF Vanguard (stesso indice, quota pi&ugrave; piccola).${c?` Il <b>Nasdaq-100</b> &egrave; unito all'S&amp;P 500, che lo contiene gi&agrave;.`:""}</div></details></div>`;}
 // v7.25 STATO DEI PREZZI di "Acquisto diretto": verde a Xetra aperta con prezzi di oggi; rosso a borsa chiusa (con la
 // prossima apertura, festivita' comprese: 02b_mercati.js) e la data della chiusura usata. Mai un orario "nudo" vecchio.
 function statoPrezzi(ora,oggi,dt){const eu=window.ebMercati?ebMercati.stato("Europa"):null,aperta=eu?eu.aperto:!!oggi;
  if(aperta&&ora&&oggi)return `<span class="plive on" title="Prezzi intraday con il ritardo di borsa (circa 15-20 minuti)"><small></small>Xetra aperta &middot; prezzi delle ${ora} &middot; ritardo ~15 min</span>`;
  const quando=dt?(oggi?"di oggi":"del "+dt.toLocaleDateString(EB_LOC,{day:"2-digit",month:"2-digit"})):"dell'ultima seduta";
  if(aperta)return `<span class="plive" title="I prezzi di oggi arrivano entro pochi minuti"><small></small>Xetra aperta &middot; prezzi di chiusura ${quando}</span>`;
  const riapre=eu&&eu.prossima?` &middot; riapre ${ebMercati.oraIt(eu.prossima)}`:"";
  return `<span class="pacq-st"><span class="azmk off"><small></small>${eu&&eu.festivo?"Borse chiuse per festivit&agrave;":"Xetra chiusa"}${riapre}</span><span class="small">prezzi di chiusura ${quando}</span></span>`;}
 // piede della card del mese: stato dei prezzi, investito / resta sul conto, come comprare (con le commissioni)
 function acquistoTesta(p){const pi=PIANO||piano(p);if(!pi.righe.length)return "";
  const L=window.ebLive,tt=L&&L.ue?Math.max(0,...Object.values(L.ue).map(v=>v.t||0)):0,dt=tt?new Date(tt*1000):null,
   oggi=dt&&dt.toDateString()==new Date().toDateString(),
   ora=dt?(oggi?"":dt.toLocaleDateString(EB_LOC,{day:"2-digit",month:"2-digit"})+" ")+dt.toLocaleTimeString(EB_LOC,{hour:"2-digit",minute:"2-digit"}):null;
  return `<div class="pacq-tot"><span>Mercati <b>${eur(pi.spesa)}</b></span>${pi.xeon?`<span>XEON <b>${eur(pi.xeon)}</b></span>`:""}<span>Resta sul conto <b>${eur(pi.resto)}</b></span><details class="info pacq-ti"><summary title="Cosa comprende" aria-label="Cosa comprende">i</summary><div><b>Mercati</b>: ETF, ETC e azioni da comprare a quote intere.${pi.xeon?`<br><b>XEON</b>: la liquidit&agrave; del modello, in quote di un ETF monetario. Rende circa il tasso BCE sui depositi (oggi ${fx(P.tasso_bce,2)}%) e si vende in qualsiasi giorno di borsa, senza scadenza.`:""}<br><b>Resta sul conto</b>: avanzi delle quote intere${pi.xeon?"":" e liquidit&agrave;"}. Sul conto rende quanto paga il broker, spesso 0%.</div></details></div>
   <div class="pacq-stato">${statoPrezzi(ora,oggi,dt)}</div>`;}
 function acquistoPiede(p){const pi=PIANO||piano(p);if(!pi.righe.length)return "";
  const L=window.ebLive,tt=L&&L.ue?Math.max(0,...Object.values(L.ue).map(v=>v.t||0)):0,dt=tt?new Date(tt*1000):null,
   oggi=dt&&dt.toDateString()==new Date().toDateString(),
   ora=dt?(oggi?"":dt.toLocaleDateString(EB_LOC,{day:"2-digit",month:"2-digit"})+" ")+dt.toLocaleTimeString(EB_LOC,{hour:"2-digit",minute:"2-digit"}):null;
  return `<details class="pacq-come"><summary>Come comprare (esempio: Scalable)</summary><ol>
    <li>Copia l'<b>ISIN</b> della riga e cercalo.</li>
    <li><b>Acquista</b> &rarr; <b>Numero di titoli</b>: scrivi le quote della riga.</li>
    <li>Conferma in orario di borsa (09:00-17:30).</li></ol></details>
   ${commHTML(p,pi)?`<details class="pacq-come"><summary>Costi del broker</summary>${commHTML(p,pi)}</details>`:""}`;}

 // --- v8.30 COMMISSIONI DEL BROKER sul capitale dell'utente (Ya, 20/11/2026: con 5.000 euro le commissioni fisse
 //     da 1,50-2 euro a ordine pesano molto piu' dello 0,10% usato nel modello).
 //     ordini all'acquisto = righe con almeno 1 quota da comprare (azioni scelte comprese), dai prezzi di oggi;
 //     ordini l'anno = media dello storico (p.rischio_ext.ordini_anno, cot_radar/portafogli.py: strumenti con un cambio
 //     di peso di almeno 0,5 punti a ogni ribilanciamento). Costo in % = ordini l'anno x commissione / capitale.
 //     "In piu' del modello" = quella % meno il costo gia' tolto nei risultati (0,10% sullo scambiato): e' quanto
 //     abbassare il rendimento annuo pubblicato per avere una stima sul TUO conto. Commissione ricordata nel browser.
 let commissione=2;try{const c=localStorage.getItem("ebCommissione");if(c!=null&&!isNaN(+c))commissione=+c;}catch(e){}
 function commDati(p,pi){const E=p.rischio_ext||{},T=p.stat.totale||{};
  const ini=pi.righe.filter(r=>!r.cash&&r.q>0).length,anno=E.ordini_anno;
  if(anno==null||!(capitale>0))return null;
  const costoAnno=anno*commissione,perc=costoAnno/capitale*100,extra=Math.max(0,perc-(E.costo_anno||0));
  return {ini,anno,costoIni:ini*commissione,costoAnno,perc,extra,netto:T.cagr!=null?T.cagr-extra:null,cagr:T.cagr};}
 function commOut(d){if(!d)return "";const alto=d.perc>=1;
  return `<span>Acquisto: ${d.ini} ordini <b>${eur(d.costoIni)}</b></span><span>Poi ~${fx(d.anno,1)} ordini l'anno <b>${eur(d.costoAnno)}</b> <em>(${fx(d.perc,2)}% del capitale)</em></span>
   ${d.netto!=null?`<span>Rendimento annuo stimato sul tuo conto <b class="${alto?"down":""}">${pc(d.netto)}</b> <em>invece di ${pc(d.cagr)}</em></span>`:""}
   ${alto?`<p class="pcomm-avv">Con questo capitale le commissioni pesano: scegli un broker con commissioni basse o a zero, oppure aumenta il capitale.</p>`:""}`;}
 function commHTML(p,pi){const d=commDati(p,pi);if(!d)return "";
  return `<div class="pcomm"><div class="pcomm-t"><label>Commissione del broker <input type="text" inputmode="decimal" value="${fx(commissione,2)}" aria-label="Commissione per ordine in euro"> &euro; a ordine</label>
    <details class="info"><summary title="Come si calcola" aria-label="Come si calcola">i</summary><div><b>Commissione</b>: costo fisso del broker a ogni ordine (con commissioni zero scrivi 0).<br><b>Ordini l'anno</b>: media degli acquisti e delle vendite del profilo. <b>Rendimento sul tuo conto</b>: rendimento del modello meno le commissioni; spread e imposte esclusi.</div></details></div>
   <div class="pacq-tot pcomm-out">${commOut(d)}</div></div>`;}
 // eventi del campo commissione: aggiorna solo il riquadro dei risultati (il campo non perde il cursore)
 function commEventi(acq,p){acq.addEventListener("input",e=>{const i=e.target.closest(".pcomm input");if(!i)return;
   const v=+i.value.replace(/[^\d,.]/g,"").replace(",",".");commissione=isNaN(v)?0:Math.min(50,v);
   try{localStorage.setItem("ebCommissione",commissione);}catch(_){}
   const o=acq.querySelector(".pcomm-out");if(o)o.innerHTML=commOut(commDati(p,piano(p)));});
  acq.addEventListener("focusout",e=>{const i=e.target.closest(".pcomm input");if(i)i.value=fx(commissione,2);});}

 // --- RISCHIO DEL MESE della rotazione (v6.41): la composizione di oggi tenuta nello stesso mese di ogni anno dello storico.
 //     1) TERMOMETRO: drawdown peggiore del mese contro il limite del profilo (tacca bianca), verdetto in parole;
 //     2) HEAT MAP: una casella per anno con la %, verde = guadagno, rosso = perdita (piu' intenso = piu' grande);
 //        interruttore "Risultato del mese" / "Scenario peggiore" (drawdown dentro il mese); fumetto con i dettagli;
 //     3) quattro numeri chiave allineati (titoli su piu' righe non spostano i valori: CSS subgrid).
 let hmModo="r";                                         // modo della heat map, ricordato cambiando profilo
 function hmCelle(m,modo){
  // v9.312 la casella "peggiore" e' l'anno con il RISULTATO peggiore: la griglia mostra i risultati, non il drawdown
  //   (prima segnava l'anno del drawdown piu' profondo, che poteva chiudere in guadagno: "peggiore +1,7%" confondeva)
  const peg=m.anni.reduce((a,x)=>x.r<a.r?x:a,m.anni[0]),per={};m.anni.forEach(x=>per[x.a]=x);
  const d0=Math.floor(m.anni[0].a/10)*10,d1=Math.floor(m.anni[m.anni.length-1].a/10)*10;
  const col=x=>{const t=Math.min(1,Math.abs(x)/(modo=="dd"?6:5));return modo=="dd"||x<0?`rgba(242,113,107,${(.12+.78*t).toFixed(2)})`:`rgba(79,214,163,${(.12+.78*t).toFixed(2)})`;};
  let h="";
  for(let d=d0;d<=d1;d+=10){h+=`<div class="phmdec">${d==1990?"anni '90":"anni "+d}</div>`;
   for(let y=d;y<d+10;y++){const x=per[y];
    if(!x){h+=`<div class="phmc vuota" aria-hidden="true"></div>`;continue;}
    const v=modo=="r"?x.r:x.dd;
    h+=`<div class="phmc${x.a==peg.a?" peg":""}" tabindex="0" data-a="${y}" style="background:${col(v)}"><span>${y}</span><b>${pc(v)}</b></div>`;}}
  return h;}
 // v7.64 sulla legenda c'e' il CURSORE del mese in corso (pulsa): dove cade adesso il mese sulla stessa scala dei colori
 //  delle caselle (risultato: -5%..+5%, centro = 0; scenario peggiore: drawdown 0..-6%). Si aggiorna con il profilo,
 //  con il mese e con i prezzi di oggi (liveOggi). "Ora" = valore del mese in corso.
 const hmPos=(modo,v)=>modo=="r"?50+Math.max(-1,Math.min(1,v/5))*47:3+Math.min(1,Math.abs(v)/6)*94;
 // v9.592 il mese in corso con i prezzi di adesso: stesso numero della testata anche nei pannelli aperti dopo l'arrivo dei prezzi
 const corOra=c=>{const q=P.profili.find(x=>x.corrente===c),M=q&&window.ebMeseOra?ebMeseOra(q):null;return M?Object.assign({},c,{r:M.v}):c;};
 function hmCur(modo,c){if(!c||c.attesa||c.r==null)return "";c=corOra(c);const v=modo=="r"?c.r:c.dd;if(v==null)return "";
  return `<span class="pnow" style="left:${hmPos(modo,v).toFixed(1)}%" data-modo="${modo}" title="${modo=="r"?"Risultato del mese in corso":"Drawdown del mese in corso"}"><em>ora ${pc(v)}</em></span>`;}
 function hmLeg(modo,c){return modo=="r"
  ?`<span>perdita</span><i style="background:linear-gradient(90deg,rgba(242,113,107,.9),rgba(242,113,107,.12) 48%,rgba(79,214,163,.12) 52%,rgba(79,214,163,.9))">${hmCur(modo,c)}</i><span>guadagno</span>`
  :`<span>lieve</span><i style="background:linear-gradient(90deg,rgba(242,113,107,.12),rgba(242,113,107,.9))">${hmCur(modo,c)}</i><span>forte</span>`;}
 function contro(p){const m=p.mese,c=p.corrente,s=p.stat.totale||{},o=p.stat.oos||{},ddTot=Math.min(s.maxdd??0,o.maxdd??0);
  if(!m)return `<div class="card pcontro"><h3>Rischio del mese</h3><div class="small">Storico non ancora sufficiente.</div></div>`;
  const peg=m.anni.reduce((a,x)=>x.dd<a.dd?x:a,m.anni[0]),lim=-p.dd_rif,oltre=m.dd_max<lim,wr=Math.round(100*m.positivi/m.n);
  const altri=Math.min(...m.anni.filter(x=>x!==peg).map(x=>x.dd));
  // termometro: 0% a sinistra, fondo scala poco oltre il peggiore tra drawdown e limite
  const fondo=Math.min(m.dd_max,lim)*1.18,pos=v=>(v/fondo*100).toFixed(1);
  const k=(t,v,sub,cls="")=>`<div><span>${t}</span><b class="${cls}">${v}</b><em>${sub}</em></div>`;
  hmModo="r";
  return `<div class="card pcontro"><div class="pctesta"><h3>Rischio di ${m.mese}</h3><details class="info pci"><summary title="Come si legge" aria-label="Come si legge">i</summary><div>Questo portafoglio tenuto in ogni ${m.mese} dal ${m.anni[0].a} (${m.n} anni). Peggior caso: ${m.mese} ${peg.a}, con 10.000 &euro; il conto sarebbe sceso fino a ${eur(10000*(1+m.dd_max/100))} durante il mese. Negli altri anni il drawdown non ha superato il ${pc(altri)}.</div></details></div>
   <div class="ptermo-t"><span>Drawdown peggiore di ${m.mese}</span>${oltre?`<em class="pko">Oltre il limite di ${fx(Math.abs(m.dd_max-lim),1)} punti</em>`:""}</div>
   <div class="ptermo"><div class="ptermo-r" style="width:${pos(m.dd_max)}%"></div><span class="ptermo-l" style="left:${pos(lim)}%"></span>
    <span class="ptermo-e su" style="left:${pos(lim)}%">limite ${pc(lim,0)}</span>${pos(m.dd_max)>22?`<span class="ptermo-e giu" style="left:0;transform:none">0%</span>`:""}
    <span class="ptermo-e giu" style="left:${pos(m.dd_max)}%">${pc(m.dd_max)}</span>
    ${/* v7.67 tolto il cursore "ora" da qui: era un doppione di quello sotto la griglia, che segue l'interruttore
         (Risultato del mese -> risultato di adesso; Scenario peggiore -> drawdown di adesso). Un solo "ora" alla volta. */""}</div>
   <div class="phmtesta"><span>${m.mese[0].toUpperCase()+m.mese.slice(1)} anno per anno</span>${/* v9.550 perche' parte prima del 2006: sono i pesi di oggi, non la storia del modello */""}<em class="phmda">con i pesi di oggi, dal ${m.anni[0].a}</em>
    ${/* v9.268 (Ya) tolto l'interruttore Risultato / Scenario peggiore: la griglia mostra il risultato del mese e il
         drawdown di ogni anno resta nel fumetto della casella (tocco o passaggio del mouse), insieme al risultato */""}</div>
   <div class="phmbox"><div class="phm">${hmCelle(m,hmModo)}</div><div class="phmtip" hidden></div></div>
   <div class="phmleg">${hmLeg(hmModo,c)}</div>
   ${/* v9.568 media e anni positivi stanno qui, sotto gli anni da cui nascono: prima erano ripetuti in "Andamento portafoglio" */""}
   <div class="phmsint"><span>Media <b class="${m.media>=0?"up":"down"}">${pc(m.media)}</b></span><span>Positivi <b>${m.positivi} su ${m.n}</b></span></div>
   ${/* v9.74 (Ya, 28/11/2026: "niente doppioni") tolti i 4 riquadri in fondo: peggiore e media del mese sono sulla barra
        di "Andamento portafoglio", gli anni positivi nel suo terzo riquadro, il max drawdown tra i numeri in alto. */""}
   ${m.mercati.length?`<div class="pstag"><div class="pstag-t">${m.mese[0].toUpperCase()+m.mese.slice(1)} per mercato</div>${m.mercati.map(x=>`<div class="pstag-r"><span>${esc(nomeK(x.k))}</span><i><s class="${x.media>=0?"su":"giu"}" style="width:${Math.min(100,Math.abs(x.media)*8)}%"></s></i><b class="${x.media>=0?"up":"down"}">${pc(x.media)}</b><em><span>${x.pos}% positivi</span><span>${x.n} anni</span></em></div>`).join("")}</div>`:""}</div>`;}


 // --- MESE IN CORSO (v6.43): come sta andando adesso il portafoglio del profilo scelto, dalla rotazione a oggi.
 //     Prezzi a fine giornata (EOD), ingresso alla chiusura del giorno di rotazione (come nello storico e nel registro).
 //     Il risultato e' provvisorio fino a fine mese; i mesi chiusi dal live restano nel registro (chiusure_v3.json).
 // v6.98: prezzi "fermi" = l'ultima chiusura usata e' indietro di piu' di una seduta (giorni feriali, ora italiana)
 function fermi(al){if(!al)return false;const d=new Date(al+"T12:00:00"),o=new Date();let n=0;
  for(const x=new Date(d);x<o;x.setDate(x.getDate()+1)){const w=x.getDay();if(x>d&&w>0&&w<6)n++;}
  return n>2;}                                                          // oggi + ieri ancora "normali"
 function corso(p){const c=p.corrente;if(!c)return "";
  const z=v=>v==null?v:(Math.abs(v)<0.05?0:v);                       // niente "-0,0%": sotto 0,05 punti e' zero
  const r=z(c.r),rr=z(c.rr),m=p.mese,cl=r>0?"up":r<0?"down":"flat",MES=x=>x[0].toUpperCase()+x.slice(1);
  const chiusi=chiusiE(p.id).slice(-6).reverse();
  // v7.38 riquadro con 3 righe fisse: intestazione (etichetta a sinistra, etichetta di contesto a destra) | valore | piede
  //   stesse altezze e stessa dimensione del valore in tutti e tre, cosi' i testi sono allineati in orizzontale
  const tk=(lab,tag,val,cls,piede)=>`<div class="pk"><div class="pk-h"><span>${lab}</span>${tag?`<em>${tag}</em>`:""}</div><b class="pk-v ${cls||""}">${val}</b><div class="pk-f">${piede||""}</div></div>`;
  if(c.attesa)return `<div class="card pmc"><div class="pmc-t"><h3>Andamento portafoglio</h3>
</div>
   <div class="pmc-k pk3 pkm">
    ${/* v7.66 mese chiuso, il nuovo non e' ancora partito: stessi tre riquadri, al centro "In apertura" (lampeggia in bianco) */""}
    <div class="pk pk-m${partita(c.dal)?"":" pk-ap"}"><div class="pk-h"><span>${MES(c.mese)}</span><em>${partita(c.dal)?"In corso":"In apertura"}</em></div><b class="pk-v">${gg(c.dal)}</b><div class="pk-f">giorno di ingresso</div></div>
   </div>
   ${chiusi.length?`<div class="pmc-h"><div class="pmc-ht">Mesi chiusi (live)</div>${chiusi.map(x=>{const r=mcE(x,p.id);return `<div class="pmc-hr"><span>${MES(MESI[+x.mese.slice(5)-1])} ${x.mese.slice(0,4)}</span><b class="${r.r>=0?"up":"down"}">${pc(r.r)}</b><em>drawdown ${pc(r.dd)}</em></div>`;}).join("")}</div>`:""}</div>`;
  return `<div class="card pmc"><div class="pmc-t"><h3>Andamento portafoglio<details class="info pmci"><summary title="Come si legge" aria-label="Come si legge">i</summary><div><b>Risultato del mese</b>: dalla chiusura del ${gg(c.dal)} all'ultima chiusura (${gg(c.al)}); a borsa aperta include la variazione di oggi.</div></details></h3>
    ${c.live?"":`<span class="pmc-b sim">Simulazione &middot; il live parte il ${gg(P.prossima)}</span>`}</div>
   <div class="pmc-oggi" hidden></div>
   <div class="pmc-k pk3 pkm">
    ${/* v7.66 tre riquadri allineati: il risultato del mese sta in quello centrale (prima era un numero grande sopra);
         "In corso" e' l'etichetta del riquadro, non piu' un bollino a parte. data-chiusura: lo aggiorna liveOggi */""}
    ${tk("Drawdown","",pc(c.dd),"down","dal punto pi&ugrave; alto")}
    <div class="pk pk-m"><div class="pk-h"><span>${MES(c.mese)}</span>${/* v9.421 (Ya: "In corso lampeggiante e' un duplicato": il mese in corso e' gia' scritto nella testata e nella barra del mese) */""}</div><b class="pk-v ${cl}" data-chiusura="${c.r}">${pc(r)}</b><div class="pk-f">${fermi(c.al)?`<em class="pmc-al fermo" title="Prezzi non aggiornati: il risultato non include le ultime sedute">prezzi al ${gg(c.al)}</em>`:"da inizio mese"}</div></div>
   </div>
   ${chiusi.length?`<div class="pmc-h"><div class="pmc-ht">Mesi chiusi (live)</div>${chiusi.map(x=>{const r=mcE(x,p.id);return `<div class="pmc-hr"><span>${MES(MESI[+x.mese.slice(5)-1])} ${x.mese.slice(0,4)}</span><b class="${r.r>=0?"up":"down"}">${pc(r.r)}</b><em>drawdown ${pc(r.dd)}</em></div>`;}).join("")}</div>`:""}
</div>`;}

 // v9.122 (Ya: "voglio vederlo a grafico linea") GRAFICO DEL LIVE: portafoglio e S&P 500 giorno per giorno dalla prima
 //   rotazione pubblicata, mesi concatenati (serieTot: ogni mese riparte da dove e' finito il precedente). Stesso disegno
 //   e cursore del grafico delle Rotazioni. Senza serie giornaliere (piano senza dettaglio) non si mostra.
 function serieLive(p){const dal=p.live_dal||"9999";
  const mesi=(p.mesi_chiusi||[]).filter(m=>m.serie&&m.serie.length>1&&m.dal>=dal).sort((a,b)=>a.dal<b.dal?-1:1);
  const c=p.corrente;if(c&&!c.attesa&&c.serie&&c.serie.length>1&&!mesi.some(m=>m.dal==c.dal))mesi.push(c);
  return mesi.length?serieTot(mesi):[];}
 function graficoLive(p){const s=serieLive(p);if(s.length<3)return "";
  const box=el.querySelector(".pgraf"),W=Math.max(300,Math.round(((box&&box.clientWidth)||el.clientWidth||700)-28)),H=W<600?220:280;
  return `<div class="plr-g" data-w="${W}"><div class="pleg"><span><i class="lp"></i>Portafoglio ${esc(p.nome.toLowerCase())}</span><span><i class="lb"></i>S&amp;P 500</span></div>${graficoCfr(s,W,H)}</div>`;}
 // v9.109 REGISTRO LIVE (Ya, 30/11/2026: "aggiungi registro live, traccera' le mensilita' in live") vista "Live" dello
//   Storico: un mese per riga dalla prima rotazione pubblicata, mai riscritto. Mesi chiusi da P.chiusure (registro
//   chiusure del backend); il mese in corso da p.corrente (provvisorio fino a fine mese). In cima il totale composto.
//   Colonne: mese, risultato, drawdown del mese, S&P 500 nello stesso mese (quando c'e').
function registroLive(p){const MES=x=>x[0].toUpperCase()+x.slice(1);
 const righe=chiusiE(p.id).map(x=>{
  // v9.376 STESSI NUMERI IN EURO di "Mesi chiusi (live)" e della Traccia reale: prima questo registro mostrava la curva
  //   tecnica in dollari (novembre 2026: Aggressivo -6,4% qui e -2,8% nel riquadro accanto). Ora un mese ha un solo numero.
  const e=mcE(x,p.id),R=P.reale,k=R&&R.mesi?R.mesi.indexOf(x.mese):-1,spE=k>=0&&R.sp&&R.sp.r&&R.sp.r[k]!=null?R.sp.r[k]:null;
  return {nome:MES(MESI[+x.mese.slice(5)-1])+" "+x.mese.slice(0,4),r:e.r,dd:e.dd,sp:spE,corso:false};});
 const c=p.corrente;
 if(c&&c.live&&!righe.some(x=>x.nome.startsWith(MES(c.mese))&&x.nome.endsWith(c.al.slice(0,4))))
  righe.push({nome:MES(c.mese)+" "+c.al.slice(0,4),r:c.r,dd:c.dd,sp:c.sp&&c.sp.r!=null?c.sp.r:null,corso:true});
 if(!righe.length)return `<div class="small" style="padding:30px;text-align:center">Il registro live parte con la prima rotazione pubblicata.</div>`;
 const tot=(righe.reduce((a,x)=>a*(1+(x.r||0)/100),1)-1)*100,spOk=righe.every(x=>x.sp!=null),
  totSp=spOk?(righe.reduce((a,x)=>a*(1+x.sp/100),1)-1)*100:null,sg=v=>v==null?"&ndash;":pc(v),cl=v=>v==null?"":v>=0?"up":"down";
 return `<div class="plr">
  <div class="plr-tot"><span>Dal ${p.live_dal?gg(p.live_dal):"avvio"}</span><b class="${cl(tot)}">${pc(tot)}</b>${totSp!=null?`<em>S&amp;P 500 ${pc(totSp)}</em>`:""}</div>
  ${graficoLive(p)}
  <div class="plr-t"><div class="plr-r plr-h"><span>Mese</span><span class="num">Risultato</span><span class="num">Drawdown</span></div>
  ${righe.slice().reverse().map(x=>`<div class="plr-r"><span>${x.nome}${x.corso?` <em class="plr-c">In corso</em>`:""}</span><b class="num ${cl(x.r)}">${sg(x.r)}</b><span class="num down">${sg(x.dd)}</span></div>`).join("")}</div></div>`;}
// v9.168 (Ya, 03/12/2026: "solo rumore") tolta la colonna S&P dei mesi live: il confronto con l'S&P 500 resta nel totale
//   in alto e nella linea tratteggiata del grafico. Tolto anche il Simulatore dalla pagina (simulatoreHTML resta nel
//   codice, non piu' chiamato: i dati p.sim servono ancora al test del profilo).
// v9.158 (Ya, 02/12/2026) tolta la tabella "Risultati per periodo" dalla pagina: rendimento annuo e drawdown per fase
 //   sono gia' nel grafico e in cima alla scheda (doppione). Resta nel PDF (versione propria piu' sotto).
 // --- v7.8 DOPO LE TASSE (cot_radar/portafogli.py simula_tasse): regime amministrato italiano, dal primo ribilancio
 // v7.19 CONFRONTO dopo le tasse (portafogli.py tasse_profilo): profilo, meta' S&P 500 + meta' profilo, solo S&P 500.
 //     Tre numeri per riga (rendimento netto, drawdown peggiore con barra, tempo per tornare in pari): niente altro.

 /* v6.52: ogni rotazione mostra com'e' andato il mese (netto e drawdown) e, aprendo "Dettaglio", ogni mercato con
    peso, rendimento, contributo al totale (punti %) e drawdown; per le Azioni scelte anche i singoli titoli. */
 // v7.38 mese in corso: al posto della scritta "mese in corso" il risultato PROVVISORIO (stessi numeri del riquadro del mese)
 // v7.39 ogni mese chiuso dice da dove viene il numero: "Live" = mese seguito dal vivo (registro chiusure, i suoi
 //   numeri hanno la precedenza), "Simulato" = calcolato dal modello con le stesse regole e i prezzi reali.
 /* v8.54 CONFRONTO CON L'S&P 500 (richiesta di Ya): sotto il risultato di ogni mese una riga con l'indice nello
    stesso periodo, in cima un riepilogo dei mesi mostrati e un pulsante "Grafico" che apre una finestra con le due
    linee giorno per giorno. Dati da portafogli.py (confronto_sp, riepilogo_sp): stessa base del risultato del mese.
    Colori come il grafico dello Storico: portafoglio = linea turchese piena, S&P 500 = linea tratteggiata. */
 let cfrDati={};                                   // chiave -> dati della finestra (riempito da rotazioni())
 const ICO_GRAF='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17l5-5 4 3 8-8M15 7h5v5"/></svg>';
 // etichetta breve: mette in evidenza il dato in cui il portafoglio ha fatto meglio; se l'indice ha fatto meglio
 // su tutti e due lo dice (onesta': il confronto vale anche quando non conviene)
 function verdetto(m,sp){const dd=m.dd-sp.dd,r=m.r-sp.r;
  // v9.840 i due dati insieme quando vanno in direzioni opposte; "in linea" solo se lo e' anche il rendimento (novembre 2026: -2,8% contro +0,2%)
  if(dd>=0.5)return `<em class="pcf-v ok">drawdown ${fx(dd,1)} punti pi&ugrave; basso${r<=-0.5?`, rendimento ${fx(-r,1)} in meno`:""}</em>`;
  if(r>=0.5)return `<em class="pcf-v ok">${fx(r,1)} punti sopra l'indice</em>`;
  if(r<=-0.5)return `<em class="pcf-v">indice meglio di ${fx(-r,1)} punti</em>`;
  return `<em class="pcf-v">in linea con l'indice</em>`;}
 // risultato del mese: etichetta (In corso / Live / Simulato) e, se c'e' il dato dell'indice, una tabellina allineata
 //   Portafoglio / S&P 500 x Risultato / Drawdown, poi l'etichetta del confronto e il pulsante del grafico.
 //   Senza dato dell'indice resta la riga di prima (stessa struttura per mese in corso e mesi chiusi).
 // tabellina Portafoglio / S&P 500 (righe) x rendimento / drawdown (colonne): uguale nei mesi e nel riepilogo
 function tabCfr(p,sp,t1,t2){const r=(nome,cls,x)=>`<tr><th><i class="${cls}"></i>${nome}</th><td class="num"><b class="${x.r>=0?"up":"down"}">${pc(x.r)}</b></td><td class="num"><b class="down">${pc(x.dd)}</b></td></tr>`;
  return `<table class="pcmt"><tr><th></th><th class="num">${t1}</th><th class="num">${t2}</th></tr>${r("Portafoglio","lp",p)}${r("S&amp;P 500","lb",sp)}</table>`;}
 function risultato(tag,m,extra,k){
  if(!m.sp)return `<div class="prisul">${tag}<span>Risultato <b class="${m.r>=0?"up":"down"}">${pc(m.r)}</b></span><span>drawdown <b class="down">${pc(m.dd)}</b></span>${extra}</div>`;
  // v9.250 (Ya, 05/12/2026: "il grafico accanto, un clic in meno") grafico del mese DENTRO la riga: a destra su PC e
  //   tablet in orizzontale, sotto su telefono e tablet in verticale; tocco = grafico grande. Si disegna quando entra
  //   nello schermo (miniCfr). Senza serie giornaliera: solo la tabellina, niente riquadro vuoto.
  const g=m.serie&&m.serie.length>2;
  return `<div class="prisul pmcr${g?" pmcr-cg":""}"><div class="pmcr-sx"><div class="pmcr-h">${tag}${extra}</div>
   ${tabCfr(m,m.sp,"Risultato","Drawdown")}
   <div class="pmcr-b">${verdetto(m,m.sp)}</div></div>${g?miniBox(k):""}</div>`;}
 const miniBox=k=>`<div class="pmcr-g" data-k="${k}" role="button" tabindex="0" title="Apri il grafico grande" aria-label="Grafico: portafoglio e S&amp;P 500 nel periodo. Apri il grafico grande"><i class="sk pmcr-sk"></i></div>`;
 // disegna i grafici delle righe quando entrano nello schermo (alla loro larghezza vera); clic o Invio = grafico grande
 let miniIO=null;
 function miniCfr(){const boxes=[...el.querySelectorAll(".pmcr-g[data-k]:not([data-ok])")];if(!boxes.length)return;
  const disegna1=b=>{const d=cfrDati[b.dataset.k];if(!d||!b.isConnected){b.remove();return;}
   const W=Math.max(220,Math.round(b.clientWidth)),H=170;b.dataset.ok=W;b.innerHTML=graficoCfr(d.serie,W,H);cursoreCfr(b,d.serie,W);};
  boxes.forEach(b=>{b.onclick=()=>apriCfr(cfrDati[b.dataset.k]);b.onkeydown=e=>{if(e.key=="Enter"||e.key==" "){e.preventDefault();apriCfr(cfrDati[b.dataset.k]);}};});
  if(!window.IntersectionObserver){boxes.forEach(disegna1);return;}
  if(miniIO)miniIO.disconnect();
  miniIO=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){miniIO.unobserve(e.target);disegna1(e.target);}}),{rootMargin:"200px"});
  boxes.forEach(b=>miniIO.observe(b));}
 // finestra ridimensionata o telefono girato: i grafici gia' disegnati si rifanno alla nuova larghezza
 let miniRT=0;addEventListener("resize",()=>{clearTimeout(miniRT);miniRT=setTimeout(()=>{el.querySelectorAll(".pmcr-g[data-ok]").forEach(b=>{if(Math.abs(b.clientWidth-(+b.dataset.ok))>12)b.removeAttribute("data-ok");});miniCfr();},250);});
 // riepilogo dei mesi mostrati (dal piu' vecchio al mese in corso)
 function cfrTesta(p){const c=p.cfr_sp;if(!c)return "";
  // stessa griglia delle righe delle rotazioni (colonna della data a sinistra): le tabelline restano in colonna
  return `<div class="pcfs"><div class="pcfs-t"><b>Riepilogo ultimi ${c.n} mesi</b><span>contro l'S&amp;P 500</span><span class="pcfs-d">dal ${gg(c.dal)} <br>al ${gg(c.al)}</span></div>
   <div class="pcfs-c${cfrDati.tot?" pmcr-cg":""}"><div class="pmcr-sx">${tabCfr(c.port,c.sp,"Risultato","Drawdown")}
   <div class="pmcr-b"><p class="pcfs-n">Drawdown pi&ugrave; basso in <b>${c.meglio_dd} mesi su ${c.n}</b><br>Risultato pi&ugrave; alto in <b>${c.meglio_r} su ${c.n}</b></p></div></div>${cfrDati.tot?miniBox("tot"):""}</div></div>`;}
 // serie degli ultimi n mesi concatenati (ogni mese riparte dal valore a cui e' finito il precedente)
 function serieTot(mesi){const out=[];let vp=1,vs=1;
  mesi.forEach(m=>{const bp=vp,bs=vs;m.serie.forEach((x,i)=>{if(i==0&&out.length)return;vp=bp*(1+x[1]/100);vs=bs*(1+x[2]/100);out.push([x[0],(vp-1)*100,(vs-1)*100]);});});
  return out;}
 // grafico a linee (SVG): asse in % dall'inizio, griglia su valori tondi, etichette di fine linea, cursore al passaggio
 function graficoCfr(serie,W,H){const L=46,R=14,T=38,B=28;   // T alto: fascia libera per il riquadro del cursore   // W,H = misure reali in pixel: testo sempre leggibile
  const v=serie.flatMap(x=>[x[1],x[2]]).concat([0]),lo0=Math.min(...v),hi0=Math.max(...v),pad=Math.max(.6,(hi0-lo0)*.08),lo=lo0-pad,hi=hi0+pad;
  const n=serie.length,X=i=>L+i/(n-1)*(W-L-R),Y=y=>T+(hi-y)/(hi-lo)*(H-T-B);
  const passo=[.5,1,2,2.5,5,10,20,25,50].find(q=>(hi-lo)/q<=6)||100,righe=[];
  for(let y=Math.ceil(lo/passo)*passo;y<=hi;y+=passo)righe.push(y);
  const lin=c=>serie.map((x,i)=>(i?"L":"M")+X(i).toFixed(1)+" "+Y(x[c]).toFixed(1)).join("");
  const area=lin(1)+`L${X(n-1).toFixed(1)} ${Y(0).toFixed(1)}L${X(0).toFixed(1)} ${Y(0).toFixed(1)}Z`;
  const lungo=n>60,MB=["gen","feb","mar","apr","mag","giu","lug","ago","set","ott","nov","dic"];
  const ix=lungo?[0,.25,.5,.75,1].map(q=>Math.round(q*(n-1))):[0,Math.round((n-1)/2),n-1];
  const dt=d=>lungo?MB[+d.slice(5,7)-1]+" "+d.slice(2,4):gg(d).slice(0,5);
  return `<div class="pcfg"><svg viewBox="0 0 ${W} ${H}" class="pcfg-svg" role="img" aria-label="Portafoglio e S&amp;P 500 giorno per giorno">
   <defs><linearGradient id="pcfga" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--acc)" stop-opacity=".22"/><stop offset="1" stop-color="var(--acc)" stop-opacity="0"/></linearGradient></defs>
   ${righe.map(y=>`<line x1="${L}" x2="${W-R}" y1="${Y(y)}" y2="${Y(y)}" class="${Math.abs(y)<1e-9?"pcfg-0":"pcfg-g"}"/><text x="${L-8}" y="${Y(y)+4}" text-anchor="end" class="pax">${(y>0?"+":"")+fx(y,passo<1?1:0)}%</text>`).join("")}
   ${ix.map((i,j)=>`<text x="${X(i)}" y="${H-8}" text-anchor="${j==0?"start":j==ix.length-1?"end":"middle"}" class="pax">${dt(serie[i][0])}</text>`).join("")}
   <path d="${area}" fill="url(#pcfga)"/><path d="${lin(2)}" class="pcfg-s"/><path d="${lin(1)}" class="pcfg-p"/>
   <circle cx="${X(n-1)}" cy="${Y(serie[n-1][2])}" r="3.5" class="pcfg-ds"/><circle cx="${X(n-1)}" cy="${Y(serie[n-1][1])}" r="4" class="pcfg-dp"/>

   <line class="pcfg-c" x1="0" x2="0" y1="${T}" y2="${H-B}" style="display:none"/></svg><div class="pcfg-tip" hidden></div></div>`;}
 function apriCfr(d){if(!d)return;const prima=document.activeElement;
  // larghezza del grafico = larghezza della finestra (niente ridimensionamento del testo su telefono)
  const W=Math.round(Math.min(684,window.innerWidth-66)),H=window.innerWidth<600?230:280;
  const box=document.createElement("div");box.className="pmodal pcfm";box.setAttribute("role","dialog");box.setAttribute("aria-modal","true");box.setAttribute("aria-label",d.titolo);
  const mini=(et,x,cls)=>`<div class="${cls}"><span>${et}</span><b class="${x.r>=0?"up":"down"}">${pc(x.r)}</b><em>drawdown <b class="down">${pc(x.dd)}</b></em></div>`;
  box.innerHTML=`<div class="pcfm-box" tabindex="-1"><div class="pcfm-h"><div><b>${d.titolo}</b><span>${d.sotto}</span></div><button type="button" class="pcfm-x" aria-label="Chiudi">&times;</button></div>
   <div class="pleg pcfm-leg"><span><i class="lp"></i>${esc(d.nome)}</span><span><i class="lb"></i>S&amp;P 500</span></div>
   ${graficoCfr(d.serie,W,H)}
   <div class="pcfm-k">${mini("Portafoglio",d.port,"pcfm-p")}${mini("S&amp;P 500",d.sp,"pcfm-s")}</div>
   <p class="pcfm-n">Variazione dall'inizio del periodo. S&amp;P 500 comprato e tenuto, dividendi compresi; il portafoglio con i suoi costi. Risultati passati, non indicativi di quelli futuri.</p></div>`;
  document.body.appendChild(box);requestAnimationFrame(()=>box.classList.add("on"));
  const chiudi=()=>{box.classList.remove("on");document.removeEventListener("keydown",tasto);setTimeout(()=>box.remove(),200);if(prima&&prima.focus)prima.focus();};
  const tasto=e=>{if(e.key=="Escape")chiudi();};document.addEventListener("keydown",tasto);
  box.onclick=e=>{if(e.target==box)chiudi();};box.querySelector(".pcfm-x").onclick=chiudi;box.querySelector(".pcfm-box").focus();
  cursoreCfr(box,d.serie,W);}
 // cursore: data e valori del giorno piu' vicino al puntatore (mouse e dito). v9.122 funzione a parte: la usa anche il Live
 function cursoreCfr(box,serie,W){
  const svg=box.querySelector(".pcfg-svg"),tip=box.querySelector(".pcfg-tip"),cur=box.querySelector(".pcfg-c"),n=serie.length;if(!svg||n<2)return;
  const muovi=e=>{const r=svg.getBoundingClientRect(),px=((e.touches?e.touches[0].clientX:e.clientX)-r.left)/r.width*W;
   const i=Math.max(0,Math.min(n-1,Math.round((px-46)/(W-46-14)*(n-1)))),x=46+i/(n-1)*(W-46-14),s=serie[i];
   cur.setAttribute("x1",x);cur.setAttribute("x2",x);cur.style.display="";tip.hidden=false;
   tip.innerHTML=`<span>${gg(s[0])}</span><i class="lp"></i><b class="${s[1]>=0?"up":"down"}">${pc(s[1])}</b><i class="lb"></i><b class="${s[2]>=0?"up":"down"}">${pc(s[2])}</b>`;
   const xp=x/W*r.width;tip.style.left=Math.max(4,Math.min(r.width-tip.offsetWidth-4,xp-tip.offsetWidth/2))+"px";};
  const via=()=>{cur.style.display="none";tip.hidden=true;};
  svg.addEventListener("mousemove",muovi);svg.addEventListener("touchmove",muovi,{passive:true});svg.addEventListener("touchstart",muovi,{passive:true});svg.addEventListener("mouseleave",via);}
 
 function fonteMese(mese,pid){const x=(P.chiusure||[]).find(z=>z.mese==mese&&z.profili&&z.profili[pid]);return x?mcE(x,pid):null;}   // v9.376 in euro
 const tagFonte=live=>live?`<span class="pfonte live" title="Mese seguito dal vivo: rotazione e prezzi registrati in tempo reale">Live</span>`
  :`<span class="pfonte sim" title="Calcolato dal modello con le stesse regole e i prezzi reali, prima dell'avvio del live (novembre 2026)">Simulato</span>`;
 // v9.257 (Ya, 06/12/2026: "perche' XEON e non lasciarla liquida nel broker?") la (i) della Liquidita' dice con il dato
 //   di oggi cosa rende e quando conviene lasciarla sul conto. Il modello calcola la liquidita' al tasso BCE sui depositi
 //   (0% quando e' negativo, vedi tasso_liquidita in portafogli.py): XEON rende circa quel tasso meno il costo annuo.
 function notaLiq(breve){const t=P.tasso_bce;if(t==null)return "Liquidità al tasso BCE sui depositi, come l'ETF XEON.";
  if(t<=0)return `Tasso BCE sui depositi ${fx(t,2)}%: la liquidità resta sul conto a 0% (con il tasso negativo XEON perde ogni giorno).`;
  if(breve)return `Rende circa il tasso BCE sui depositi, oggi ${fx(t,2)}% l'anno. Se il broker paga almeno ${fx(t,2)}% sulla liquidità, puoi lasciarla sul conto.`;
  return `<b>Rende circa il tasso BCE sui depositi: oggi ${fx(t,2)}%</b> l'anno (XEON segue questo tasso, meno un piccolo costo annuo). Se il tuo broker paga almeno ${fx(t,2)}% sulla liquidità, puoi lasciarla sul conto: il risultato è lo stesso. Se paga meno, XEON mantiene il risultato del modello.`;}
 // v9.256 categorie del Dettaglio del mese (stesse della composizione)
 const CATM=[["Azionario",["SP500","NASDAQ","DOW","RUSSELL","EAFE","EM","AZ","NIKKEI"]],["Obbligazionario",["US10Y","USBOND","US2Y","US5Y","ULTRA"]],
  ["Materie prime",["GOLD","SILVER","PLATINUM","COPPER","WTI","BRENT","NATGAS"]],["Crypto",["BTC","ETH"]],["Liquidità",["CASH"]],["Altro",[]]];
 const CATK={};CATM.forEach(([n,ks])=>ks.forEach(k=>CATK[k]=n));
 function dettMese(m,cor,live,k){if(m&&live)m=Object.assign({},m,{r:live.r!=null?live.r:m.r,dd:live.dd!=null?live.dd:m.dd});
  if(!m){if(!cor||cor.attesa||cor.r==null)return `<div class="prisul small">mese in corso</div>`;
   return risultato(`<span class="pmc-b">In corso</span>`,corOra(cor),cor.gg&&cor.tot?`<span>giorno di borsa <b>${cor.gg}</b> di ${cor.tot}</span>`:"",k);}
  const riga=a=>`<tr><td>${esc(a.nome)}${a.titoli&&a.titoli.length?`<div class="ptit">${a.titoli.map(t=>`<span>${esc(t.n)} <em class="${t.r==null?"":t.r>=0?"up":"down"}">${t.r==null?"in corso":pc(t.r)}</em></span>`).join("")}</div>`:""}</td>
   <td class="num">${fx(a.w,0)}%</td>${a.attesa?`<td class="num small" colspan="3" title="I rendimenti delle azioni scelte di questo mese arrivano con il prossimo aggiornamento dell'Azionario">dati in arrivo</td>`:`<td class="num ${a.r>=0?"up":"down"}">${pc(a.r)}</td><td class="num ${a.c>=0?"up":"down"}">${a.c>0?"+":""}${fx(a.c,2)}</td><td class="num down">${pc(a.dd)}</td>`}</tr>`;
  // v9.256 (Ya, 06/12/2026: "deve dire solo, per categoria, cosa c'era e cosa hanno reso. Basta. Piccola") niente tabella
  //   larga, pesi, contributi, drawdown e titoli singoli: una riga per categoria con il rendimento della categoria
  //   (media pesata dei mercati) e accanto ogni mercato con il suo rendimento.
  const gruppi=CATM.map(([n,ks])=>{const L=m.asset.filter(a=>ks.includes(a.k)||(!CATK[a.k]&&n=="Altro"));if(!L.length)return null;
   const w=L.reduce((x,a)=>x+(a.w||0),0),ok=L.filter(a=>a.r!=null&&!a.attesa),wr=ok.reduce((x,a)=>x+(a.w||0),0);
   return {n,L,r:wr?ok.reduce((x,a)=>x+a.r*(a.w||0),0)/wr:null};}).filter(Boolean);
  const rr=v=>v==null?`<em class="small">in arrivo</em>`:`<b class="${v>=0?"up":"down"}">${pc(v)}</b>`;
  return `${risultato(tagFonte(!!live),m,"",k)}
   <details class="pdet"><summary>Dettaglio del mese</summary>
    <div class="pdc">${gruppi.map(g=>`<div class="pdc-r"><div class="pdc-c"><span>${g.n}</span>${rr(g.r)}</div>
     <div class="pdc-m">${g.L.length==1?(g.L[0].nome==g.n?"":`<span>${esc(g.L[0].nome)}</span>`)   // un solo mercato: il numero e' gia' quello della categoria
      :g.L.map(a=>`<span>${esc(a.nome)} ${rr(a.attesa?null:a.r)}</span>`).join("")}</div></div>`).join("")}</div></details>`;}
 // --- v6.100 SIMULATORE: cosa sarebbe successo al capitale partendo in OGNI mese dello storico (finestre mobili),
 //     sulla curva onesta del sito (euro, acquisto prudente, costi). Leva moderata con il costo del prestito.
 //     Dati da p.sim (cot_radar/portafogli.py, simulatore()). Testo breve in pagina, metodo nel fumetto (i).
 function simCorpo(p){const S=p.sim;if(!S)return "";const o=((S.leve||{})[simLeva]||{})[simOrz];
  if(!o)return `<div class="small">Storico troppo corto per questo orizzonte.</div>`;
  const anni=+simOrz,annuo=m=>pc((Math.pow(m,1/anni)-1)*100),v=m=>eur(simCap*m);
  const lo=o.p5,hi=o.p95,sp=(hi-lo)||1,x=m=>Math.max(0,Math.min(100,(m-lo)/sp*100)).toFixed(1);
  const pr=(S.prelievo||{})[simLeva];
  // v9.76 (Ya, 28/11/2026: "dopo 10 anni non l'ho capita; a leva 1,5 non so quanto pago") frase intera al posto di
  //   "dopo N anni" e riga dei costi gia' tolti dal risultato (prestito in euro quando c'e' la leva).
  const L=+simLeva,pres=simCap*(L-1),ti=S.tasso!=null?S.tasso+S.spread:null;
  const costi=`<div class="psim-costi"><span class="psim-ct">Gi&agrave; tolto dal risultato</span>
    <span>Compravendite: ${fx(S.costo!=null?S.costo:0.1,2)}% di ogni scambio</span>
    ${L>1?`<span>Prestito di ${eur(pres)}: interesse ${ti!=null?`${fx(ti,1)}% l'anno, circa <b>${eur(pres*ti/100)}</b> il primo anno`:`tasso BCE + ${fx(S.spread,1)} punti l'anno`}</span>`:""}
    <span class="psim-no">Non inclusi: tasse e commissioni fisse del broker</span></div>`;
  return `<div class="psim-g"><span class="small">Seguendo il portafoglio per ${anni} ${anni==1?"anno":"anni"}${L>1?` con ${eur(simCap)} tuoi e ${eur(pres)} in prestito, in met&agrave; dei casi il tuo capitale &egrave; diventato`:`, in met&agrave; dei casi ${eur(simCap)} sono diventati`}</span>
    <b class="${o.p50>=1?"up":"down"}">${v(o.p50)}</b><span class="small">${annuo(o.p50)} l'anno</span></div>
   <div class="psim-bar"><i style="left:${x(o.p25)}%;width:${(x(o.p75)-x(o.p25)).toFixed(1)}%"></i><s style="left:${x(o.p50)}%"></s>
    ${lo<1&&hi>1?`<u style="left:${x(1)}%" title="capitale iniziale"></u>`:""}</div>
   <div class="psim-bl"><span>${v(lo)}</span><span>9 casi su 10 tra questi valori</span><span>${v(hi)}</span></div>
   <div class="pmc-k psim-k"><div><small>Partenze in perdita</small><b class="${o.perdita>0?"down":"up"}">${fx(o.perdita,0)}%</b></div>
    <div><small>Drawdown mediano</small><b class="down">${pc(o.dd)}</b></div><div><small>Drawdown peggiore</small><b class="down">${pc(o.dd_peggiore)}</b></div></div>
   ${costi}
   ${pr?`<div class="psim-r"><span>Rendita annua sostenibile</span><b>${fx(pr.p50,1)}% l'anno &middot; ${eur(simCap*pr.p50/100)}</b><em>minimo ${fx(pr.p10,1)}% in 9 casi su 10</em></div>`:""}
`;}
 function simulatoreHTML(p){if(!p.sim)return "";
  const b=(arr,cur,attr,lab)=>`<div class="vfswitch psim-s">${arr.map(x=>`<button data-${attr}="${x}" class="${x==cur?"on":""}">${lab(x)}</button>`).join("")}</div>`;
  return `<details class="psez" data-sez="sim"${SEZ.sim?" open":""}><summary><h3 class="vft">Simulatore</h3><details class="info prinfo" onclick="event.stopPropagation()"><summary title="Come funziona" aria-label="Come funziona">i</summary><div>Valore finale se avessi seguito il profilo partendo in ogni mese dello storico: caso medio e fascia di 9 casi su 10. <b>Leva</b> 1,3&times; e 1,5&times;: con denaro in prestito (tasso BCE + ${fx(p.sim.spread,1)} punti). <b>Rendita</b>: prelievo annuo che lascia intatto il capitale in 10 anni.</div></details><span class="small">quanto sarebbe diventato il capitale</span></summary><div class="card psim" id="psim">
   <div class="psim-c"><div class="psim-f"><small>Capitale</small><label class="pcap"><input type="text" inputmode="numeric" value="${mil(simCap)}" aria-label="Capitale del simulatore in euro"> &euro;</label></div>
    <div class="psim-f"><small>Per quanto segui il portafoglio</small>${b(["1","3","5","10"],simOrz,"orz",x=>x+(x=="1"?" anno":" anni"))}</div>
    <div class="psim-f"><small>Denaro in prestito</small>${b(["1.0","1.3","1.5"],simLeva,"leva",x=>x=="1.0"?"Nessuno":"Leva "+x.replace(".",",")+"&times;")}</div></div>
   <div class="psim-b">${simCorpo(p)}</div></div></details>`;}
 function simEventi(p){const c=el.querySelector("#psim");if(!c)return;const corpo=()=>{c.querySelector(".psim-b").innerHTML=simCorpo(p);};
  const salva=(k,v)=>{try{localStorage.setItem(k,v);}catch(e){}};
  c.querySelectorAll("[data-orz]").forEach(x=>x.onclick=()=>{simOrz=x.dataset.orz;salva("ebSimOrz",simOrz);c.querySelectorAll("[data-orz]").forEach(y=>y.classList.toggle("on",y==x));corpo();});
  c.querySelectorAll("[data-leva]").forEach(x=>x.onclick=()=>{simLeva=x.dataset.leva;salva("ebSimLeva",simLeva);c.querySelectorAll("[data-leva]").forEach(y=>y.classList.toggle("on",y==x));corpo();});
  const ci=c.querySelector("input");ci.oninput=()=>{simCap=+ci.value.replace(/\D/g,"")||0;corpo();};
  ci.onblur=()=>{ci.value=mil(simCap);salva("ebSimCap",simCap);};}


 // --- v7.4 CRISI STORICHE (cot_radar/portafogli.py: crisi_profilo + crisi_mercati): per ogni grande crisi dal 2006
 //     il drawdown del profilo contro l'S&P 500 (in euro), chi ha difeso il portafoglio e quali mercati sono saliti.
 //     Una riga per crisi (la piu' recente in alto); il tocco apre il dettaglio sotto la riga (una alla volta).
 let crSel=null;
 function crDett(p,c){const x=(p.crisi||[]).find(y=>y.id==c.id);if(!x)return "";
  const ct=Object.entries(x.contrib||{}).filter(e=>Math.abs(e[1])>=0.1).sort((a,b)=>b[1]-a[1]),mx=Math.max(1,...ct.map(e=>Math.abs(e[1])));
  const mesi=n=>n==null?"non ancora":n+(n==1?" mese":" mesi");
  const m=c.mappa||[],su=m.slice(0,3),giu=m.slice(-3).reverse();
  const chip=y=>`<span class="pcr-ch ${y.r>=0?"up":"down"}">${esc(y.n)} <b>${pc(y.r,0)}</b></span>`;
  return `<div class="pcr-d">
   <div class="pcr-sz"><span class="pcr-lab">Contributo al risultato</span>${ct.map(e=>`<div class="pcr-c"><span>${esc(e[0])}</span>
     <i><em class="${e[1]>=0?"su":"giu"}" style="width:${(Math.abs(e[1])/mx*100).toFixed(0)}%"></em></i><b class="${e[1]>=0?"up":"down"}">${e[1]>0?"+":""}${fx(e[1],1)}</b></div>`).join("")}</div>
   <div class="pcr-sz"><span class="pcr-lab">Ritorno al valore di prima</span><div class="pcr-rec"><b>${mesi(x.rec)}</b><span>S&amp;P 500: ${mesi(c.sp.rec)}</span></div></div>
   <div class="pcr-sz"><span class="pcr-lab">Mercati in quella crisi</span><div class="pcr-chs">${su.map(chip).join("")}</div><div class="pcr-chs">${giu.map(chip).join("")}</div></div></div>`;}
 function crisiHTML(p){const C=(P.crisi||[]).slice().reverse();if(!C.length||!p.crisi)return "";
  if(!crSel||!C.some(c=>c.id==crSel))crSel=C[0].id;
  const mx=Math.max(1,...C.map(c=>Math.abs(c.sp.dd)));
  return `<details class="psez" data-sez="crisi"${SEZ.crisi?" open":""}><summary><h3 class="vft">Crisi storiche</h3><details class="info prinfo" onclick="event.stopPropagation()"><summary title="Come leggerlo" aria-label="Come leggerlo">i</summary><div>Le grandi crisi dal massimo al minimo dell'S&amp;P 500. <b>Numero grande</b>: drawdown del portafoglio, accanto quello dell'S&amp;P 500. <b>Contributo</b>: quanto ha guadagnato o perso ogni parte, in punti del capitale.</div></details><span class="small">come ha retto nelle grandi crisi</span></summary><div class="card pcr" id="pcr">
   <div class="pcr-l">${C.map(c=>{const x=(p.crisi||[]).find(y=>y.id==c.id)||{};
    return `<button type="button" class="pcr-r${c.id==crSel?" on":""}" data-cr="${c.id}" aria-expanded="${c.id==crSel}"><span class="pcr-n"><b>${esc(c.nome)}</b><small>${esc(c.id)} &middot; ${esc(c.motore)}</small></span>
     <span class="pcr-v"><small>Portafoglio</small><b class="${(x.dd||0)<0?"down":"up"}">${pc(x.dd)}</b><i><em style="width:${(Math.abs(x.dd||0)/mx*100).toFixed(1)}%"></em></i></span>
     <span class="pcr-v pcr-sp"><small>S&amp;P 500</small><b class="down">${pc(c.sp.dd)}</b><i><em style="width:${(Math.abs(c.sp.dd)/mx*100).toFixed(1)}%"></em></i></span></button>
     ${c.id==crSel?crDett(p,c):""}`;}).join("")}</div></div></details>`;}
 function crEventi(p){const c=el.querySelector("#pcr");if(!c)return;
  c.querySelectorAll("[data-cr]").forEach(b=>b.onclick=()=>{crSel=b.dataset.cr;const n=document.createElement("div");n.innerHTML=crisiHTML(p);
   c.querySelector(".pcr-l").replaceWith(n.querySelector(".pcr-l"));crEventi(p);});}

 // --- v7.6 IL MIO CONTO: le quote che l'utente ha davvero sul conto (salvate SOLO in questo browser, localStorage
 //     "ebConto"), confrontate con il profilo scelto: valore, risultato (se c'e' il prezzo di carico), distanza dal
 //     modello e ordini a quote intere per riallinearsi alla rotazione. Strumenti equivalenti (Vanguard S&P 500 = S&P 500)
 //     contano come lo stesso mercato: non si vende uno per comprare l'altro (costi e tasse inutili).
 // v8.37 flussi = versamenti dell'utente [{d:"AAAA-MM-GG", v:euro}] per il RENDIMENTO REALE (vedi rendHTML)
 let mioConto={righe:[],altri:[],liq:0,vers:0,flussi:[]},contoEdit=false,flAdd=false;
 try{const c=JSON.parse(localStorage.getItem("ebConto")||"null");if(c&&Array.isArray(c.righe))mioConto=Object.assign({righe:[],altri:[],liq:0,vers:0,flussi:[]},c);}catch(e){}
 const salvaConto=()=>{try{localStorage.setItem("ebConto",JSON.stringify(mioConto));}catch(e){}};
 const EQUIV={SP500C:"SP500",US10Y_H:"US10Y"};       // strumento -> mercato del modello (v9.175 Treasury coperti = stesso mercato)
 const strum=k=>(P.strumenti||{})[k]||null;
 const num=v=>{const x=ebNumero(v);return x>0?x:0;};   // v9.579 anche in inglese
 const SOGLIA_ORD=0.02;                               // ordini sotto il 2% del conto: scarto tollerato (niente micro-scambi)
 function contoCalc(p){
  const pos=mioConto.righe.filter(r=>r.k&&r.q>0).map(r=>{const s=strum(r.k)||{},pr=prezzoLive(r.k,s.prezzo);
   return Object.assign({},r,{nome:s.nome||r.k,pr,v:pr?r.q*pr:0,mk:EQUIV[r.k]||r.k});});
  const altri=mioConto.altri.filter(a=>a.v>0),vAltri=altri.reduce((a,x)=>a+x.v,0),liq=+mioConto.liq||0;
  const T=pos.reduce((a,x)=>a+x.v,0)+vAltri+liq;
  let cst=0,gain=0;
  pos.forEach(r=>{if(r.pm>0&&r.pr){cst+=r.q*r.pm;gain+=r.q*(r.pr-r.pm);}});
  altri.forEach(a=>{if(a.c>0){cst+=a.c;gain+=a.v-a.c;}});
  const comp=compAcq(p,T),haAZ=comp.some(c=>c.k=="AZ"),peso=k=>((comp.find(c=>c.k==k)||{}).peso||0)/100;
  // v7.17 i titoli singoli contano nella quota delle azioni scelte SOLO se sono tra quelle del modello (nome o ticker):
  //     gli altri (es. eBay quando esce dal modello) sono "fuori dal modello"
  const az=comp.find(c=>c.k=="AZ"),listaAZ=az?((az.titoli&&az.titoli.length?az.titoli:(az.anteprima||{}).titoli)||[]):[];
  const norm=x=>String(x||"").toLowerCase().replace(/[^a-z0-9]/g,"");
  const nelModello=a=>{const nn=norm(a.n);if(nn.length<2)return false;
   return listaAZ.some(x=>{const tk=norm(String(x.t).split(".")[0]),pr=norm((String(x.n||"").match(/[A-Za-z][A-Za-z&'-]{2,}/)||[""])[0]);
    return nn==tk||(pr.length>=3&&nn.includes(pr))||(nn.length>=3&&norm(x.n).includes(nn));});};
  altri.forEach(a=>{a.dentro=haAZ&&nelModello(a);});
  const tieni={};pos.forEach(r=>{tieni[r.mk]=(tieni[r.mk]||0)+r.v;});
  altri.forEach(a=>{const k=a.dentro?"AZ":"_fuori";tieni[k]=(tieni[k]||0)+a.v;});
  const investito=Object.values(tieni).reduce((a,b)=>a+b,0);
  let dist=Math.abs((T-investito)/(T||1)-peso("CASH"));
  new Set([...comp.map(c=>c.k),...Object.keys(tieni)]).forEach(k=>{if(k!="CASH")dist+=Math.abs((tieni[k]||0)/(T||1)-peso(k));});
  // v7.17 PRIMA L'ACQUISTO (deciso con Ya): il conto si riallinea comprando, non vendendo.
  //  1. sovrappeso nel modello: non si vende mai, si diluisce con gli acquisti dei mesi dopo
  //  2. fuori dal modello: si vende SOLO se e' in perdita o in pari (la perdita va nello zainetto e compensa guadagni futuri);
  //     se e' in guadagno si tiene (venderla costerebbe il 26%); senza costo inserito si tiene e si chiede il costo
  //  3. soldi da investire = liquidita' + versamento + vendite in perdita - liquidita' che il modello vuole tenere
  //  4. vanno ai mercati sotto il loro peso, in proporzione a quanto manca, a quote intere (acquisto diretto)
  const V=+mioConto.vers||0,Tt=T+V,ord=[],min=T*SOGLIA_ORD,TASSA=0.26;
  let venduto=0;
  const fuori=[];
  const gruppi={};pos.forEach(r=>(gruppi[r.mk]=gruppi[r.mk]||[]).push(r));
  Object.entries(gruppi).forEach(([mk,rr])=>{if(!peso(mk))rr.forEach(r=>{if(r.pr)fuori.push({nome:r.nome,v:r.v,g:r.pm>0?r.q*(r.pr-r.pm):null,q:r.q});});});
  altri.forEach(a=>{if(!a.dentro)fuori.push({nome:a.n||"Titolo",v:a.v,g:a.c>0?a.v-a.c:null});});
  fuori.forEach(f=>{
   if(f.g!=null&&f.g<1){ord.push({t:"v",tutto:true,nome:f.nome,v:f.v,perdita:Math.max(0,-f.g)});venduto+=f.v;}
   else ord.push({t:"t",nome:f.nome,v:f.v,tasse:f.g!=null?f.g*TASSA:null});});
  const D=liq+V+venduto-Tt*peso("CASH");
  if(D>=1){const mancano=[];
   comp.forEach(c=>{if(c.k=="CASH")return;const gap=Tt*c.peso/100-(tieni[c.k]||0);if(gap<min)return;
    if(c.k=="AZ"){mancano.push({c,gap,az:true});return;}
    const u=strumentoAcq(c,T),pr=u&&prezzoLive(u.lk,u.prezzo);if(pr)mancano.push({c,gap,u,pr});});
   const tot=mancano.reduce((a,x)=>a+x.gap,0);
   mancano.forEach(m=>{m.obi=tot>D?D*m.gap/tot:m.gap;m.q=m.az?0:Math.floor(m.obi/(m.pr*MARG));m.spesa=m.az?m.obi:m.q*m.pr*MARG;});
   let resto=D-mancano.reduce((a,m)=>a+m.spesa,0);
   // secondo giro: con il resto una quota in piu' dove manca di piu' (se ne manca almeno mezza)
   mancano.filter(m=>!m.az).sort((a,b)=>(b.gap-b.spesa)-(a.gap-a.spesa)).forEach(m=>{
    if(m.pr*MARG<=resto&&m.gap-m.spesa>=m.pr*0.5){m.q++;m.spesa+=m.pr*MARG;resto-=m.pr*MARG;}});
   mancano.forEach(m=>{if(m.az){if(m.obi>=1)ord.push({t:"c",az:true,nome:"Azioni del modello",v:m.obi});}
    else if(m.q>0)ord.push({t:"c",q:m.q,nome:m.u.nome,isin:m.u.isin,v:m.q*m.pr});});
   if(resto>=1)ord.push({t:"r",nome:"Resta sul conto",v:resto});}
  return {T,cst,gain,dist:dist/2*100,ord,haAZ,vAltri,comp,V,D};}
 function contoForm(){const S=Object.entries(P.strumenti||{});
  const opz=k=>S.map(([kk,x])=>`<option value="${kk}"${kk==k?" selected":""}>${esc(x.nome)}</option>`).join("");
  const val=v=>v?String(v).replace(".",","):"";
  const riga=r=>`<div class="pconto-fr" data-r><select aria-label="Strumento">${opz(r.k)}</select>
    <input inputmode="decimal" placeholder="quote" value="${val(r.q)}" aria-label="Quote"><input inputmode="decimal" placeholder="prezzo di carico €" value="${val(r.pm)}" aria-label="Prezzo medio di carico"><button type="button" class="pconto-x" aria-label="Togli la riga">&times;</button></div>`;
  const altro=a=>`<div class="pconto-fr" data-a><input placeholder="nome (es. eBay)" value="${esc(a.n||"")}" aria-label="Nome del titolo">
    <input inputmode="decimal" placeholder="valore oggi €" value="${val(a.v)}" aria-label="Valore oggi in euro"><input inputmode="decimal" placeholder="costo €" value="${val(a.c)}" aria-label="Costo in euro"><button type="button" class="pconto-x" aria-label="Togli la riga">&times;</button></div>`;
  return `<div class="pconto-f"><span class="pconto-lab">ETF ed ETC del modello</span><div class="pconto-fr pconto-h"><span>Strumento</span><span>Quote</span><span>Prezzo di carico &euro;</span></div><div class="pconto-g" data-g="r">${(mioConto.righe.length?mioConto.righe:[{}]).map(riga).join("")}</div>
   <button type="button" class="pconto-add" data-add="r">+ Aggiungi strumento</button>
   <span class="pconto-lab">Altri titoli</span><div class="pconto-fr pconto-h"><span>Nome</span><span>Valore oggi &euro;</span><span>Costo &euro;</span></div><div class="pconto-g" data-g="a">${mioConto.altri.map(altro).join("")}</div>
   <button type="button" class="pconto-add" data-add="a">+ Aggiungi titolo</button>
   <label class="pcap pconto-liq">Liquidit&agrave; sul conto <input inputmode="decimal" value="${val(mioConto.liq)}" aria-label="Liquidità sul conto in euro"> &euro;</label>
   <label class="pcap pconto-liq pconto-vers">Versamento (facoltativo) <input inputmode="decimal" value="${val(mioConto.vers)}" aria-label="Versamento in euro"> &euro;</label>
   <div class="pconto-b"><button type="button" class="pconto-ok">Salva</button><button type="button" class="pconto-no">Annulla</button></div>
   <template data-t="r">${riga({})}</template><template data-t="a">${altro({})}</template></div>`;}
 // --- v8.37 RENDIMENTO REALE (libro CFA Vol. 1, cap. 1: rendimento ponderato per il denaro).
 //   Il tuo conto: tasso r che rende uguali i versamenti (con le loro date) al valore di oggi del conto (TIR / XIRR).
 //   Modello: STESSI versamenti investiti nel profilo alle stesse date (curva settimanale del sito, euro, costi
 //   inclusi), poi stesso calcolo. Cosi' il confronto e' alla pari: la differenza sono commissioni, quote intere,
 //   prezzi e date reali d'acquisto. Sotto un anno si mostra il rendimento DEL PERIODO (il libro avverte di non
 //   annualizzare periodi brevi): (1+r)^(giorni/365)-1. I versamenti restano solo nel browser (come le quote).
 const GG=d=>Date.parse(d+"T12:00:00Z")/864e5;
 function tir(fl,valore,oggi){                 // fl=[{d,v}] versamenti; risolve sum(v*(1+r)^((oggi-t)/365)) = valore
  const f=r=>fl.reduce((a,x)=>a+x.v*Math.pow(1+r,(oggi-GG(x.d))/365),0)-valore;
  let lo=-0.99,hi=10;if(f(lo)>0||f(hi)<0)return null;
  for(let i=0;i<200;i++){const m=(lo+hi)/2;if(f(m)>0)hi=m;else lo=m;}return (lo+hi)/2;}
 function rendCalc(p,valore){const fl=(mioConto.flussi||[]).filter(x=>x.d&&x.v>0).sort((a,b)=>a.d<b.d?-1:1);
  if(!fl.length||!(valore>0)||!p.curva||!p.curva.length)return null;
  const oggi=Math.floor(Date.now()/864e5),gg=oggi-GG(fl[0].d);if(gg<7)return {pochi:true,dal:fl[0].d};
  const cv=p.curva,ult=cv[cv.length-1][1],alla=d=>{let x=cv[0][1];for(const q of cv){if(q[0]>d)break;x=q[1];}return x;};
  const mod=fl.reduce((a,x)=>a+x.v*ult/alla(x.d),0);           // valore di oggi dei versamenti nel modello
  const rt=tir(fl,valore,oggi),rm=tir(fl,mod,oggi);if(rt==null||rm==null)return null;
  const per=r=>gg<365?(Math.pow(1+r,gg/365)-1)*100:r*100;
  return {dal:fl[0].d,anno:gg>=365,tuo:per(rt),mod:per(rm),fl};}
 function rendHTML(p,valore){const fl=(mioConto.flussi||[]).slice().sort((a,b)=>a.d<b.d?-1:1),R=rendCalc(p,valore);
  const gd=d=>d.slice(8,10)+"/"+d.slice(5,7)+"/"+d.slice(0,4);
  const k=(t,v,sotto)=>`<div><small>${t}</small><b class="${v>=0?"up":"down"}">${pc(v)}</b><span class="prr-s">${sotto}</span></div>`;
  // v9.410 (Ya, 15/12/2026) nella (i) il fatto "versare subito": aspettare un calo del 10% ha battuto il PAC 2 volte su 10
  //   (studi/pac_vs_attesa_test.py, S&P 500 dal 1970, 552 periodi di 10 anni)
  return `<div class="prr"><div class="prr-t"><h4>Rendimento reale</h4><details class="info"><summary title="Come si calcola" aria-label="Come si calcola">i</summary><div><b>Il tuo conto</b>: rendimento reale dei tuoi soldi, con date e importi dei versamenti. <b>Modello</b>: gli stessi versamenti nel profilo. <b>Differenza</b>: costi, quote intere e date d'acquisto. I versamenti restano solo in questo browser.<br><b>Versare subito</b>: aspettare un calo del 10% prima di investire ha battuto il versamento mensile solo 2 volte su 10 (S&amp;P 500, periodi di 10 anni dal 1970).</div></details></div>
   <div class="prr-v">${fl.map((x,i)=>`<span class="prr-c">${gd(x.d)} <b>${eur(x.v)}</b><button type="button" class="prr-del" data-i="${mioConto.flussi.indexOf(x)}" aria-label="Togli il versamento del ${gd(x.d)}">&#x2715;</button></span>`).join("")}
    ${flAdd?`<span class="prr-f"><input type="date" class="prr-fd" aria-label="Data del versamento" max="${new Date().toISOString().slice(0,10)}"><input type="text" inputmode="decimal" class="prr-fv" placeholder="importo €" aria-label="Importo del versamento in euro"><button type="button" class="prr-ok">Aggiungi</button><button type="button" class="prr-no" aria-label="Annulla">&#x2715;</button></span>`
     :`<button type="button" class="prr-add">+ ${fl.length?"Aggiungi versamento":"Inserisci il primo versamento"}</button>`}</div>
   ${R&&R.pochi?`<p class="small">Il calcolo parte una settimana dopo il primo versamento.</p>`
    :R?`<div class="pmc-k prr-k">${k("Il tuo conto",R.tuo,(R.anno?"l'anno ":"")+"dal "+gd(R.dal))}${k("Modello",R.mod,"stessi versamenti")}
      <div><small>Differenza</small><b class="${R.tuo-R.mod>=0?"up":"down"}">${(R.tuo-R.mod>=0?"+":"&minus;")+fx(Math.abs(R.tuo-R.mod),1)}</b><span class="prr-s">punti &middot; costi e date</span></div></div>`:""}</div>`;}
 function rendEventi(box,p,ridis){
  box.querySelectorAll(".prr-del").forEach(b=>b.onclick=()=>{mioConto.flussi.splice(+b.dataset.i,1);salvaConto();ridis();});
  const a=box.querySelector(".prr-add");if(a)a.onclick=()=>{flAdd=true;ridis();const d=box.querySelector(".prr-fd");if(d)d.focus();};
  const no=box.querySelector(".prr-no");if(no)no.onclick=()=>{flAdd=false;ridis();};
  const ok=box.querySelector(".prr-ok");if(ok)ok.onclick=()=>{const d=box.querySelector(".prr-fd").value,v=num(box.querySelector(".prr-fv").value);
   if(!d||!v||d>new Date().toISOString().slice(0,10)){box.querySelector(".prr-fv").focus();return;}
   (mioConto.flussi=mioConto.flussi||[]).push({d,v});flAdd=false;salvaConto();ridis();};
  const fv=box.querySelector(".prr-fv");if(fv)fv.onkeydown=e=>{if(e.key=="Enter")ok.click();};}

 function contoHTML(p){const vuoto=!mioConto.righe.length&&!mioConto.altri.length&&!(+mioConto.liq);
  const testa=`<div class="pconto-t"><h3>Il mio conto</h3>
   <details class="info"><summary title="Come funziona" aria-label="Come funziona">i</summary><div>Inserisci le quote del tuo conto (restano <b>solo in questo browser</b>). <b>Distanza dal modello</b>: parte del conto diversa dal modello (0% = identico). Il riallineamento compra i mercati sotto peso; un titolo fuori dal modello si vende solo se in perdita.</div></details>
   ${!vuoto&&!contoEdit?`<button type="button" class="pconto-mod">Modifica</button>`:""}</div>`;
  if(contoEdit)return testa+contoForm();
  if(vuoto)return testa+`<p class="small pconto-v">Inserisci le quote che hai sul conto: vedi quanto sei lontano dal modello e cosa comprare o vendere.</p><button type="button" class="pconto-ins">Inserisci le quote</button>`;
  const c=contoCalc(p),perc=c.cst?c.gain/c.cst*100:null;
  return testa+`<div class="pmc-k pconto-k"><div><small>Valore del conto</small><b>${eur(c.T)}</b></div>
    <div><small>Risultato</small><b class="${c.gain>=0?"up":"down"}">${c.cst?(c.gain>=0?"+":"&minus;")+eur(Math.abs(c.gain))+` <em>${pc(perc)}</em>`:"n/d"}</b></div>
    <div><small>Distanza dal modello</small><b class="${c.dist<=5?"up":c.dist<=15?"":"down"}">${fx(c.dist,0)}%</b></div></div>
   ${rendHTML(p,c.T)}
   <span class="pconto-lab">${c.ord.some(o=>o.t=="c"||o.t=="v")?"Ordini &middot; prima l'acquisto":"Nessun ordine da fare"}</span>
   ${c.ord.length?`<div class="pconto-o">${c.ord.sort((a,b)=>"vctr".indexOf(a.t)-"vctr".indexOf(b.t)).map(o=>{
    const cl={v:"ven",c:"com",t:"tie",r:""}[o.t],et={v:"Vendi",c:"Compra",t:"Tieni",r:"Conto"}[o.t];
    const nota=o.t=="v"?(o.perdita>=1?`fuori dal modello &middot; in perdita: ${eur(o.perdita)} nello zainetto`:"fuori dal modello &middot; in pari: nessuna tassa")
     :o.t=="t"?(o.tasse==null?"fuori dal modello &middot; inserisci il costo per decidere":`fuori dal modello &middot; in guadagno: venderla costerebbe &asymp; ${eur(o.tasse)} di tasse`)
     :o.t=="r"?"avanzo: non basta per 1 quota":o.az?"scegli i titoli nell'acquisto diretto":(o.isin?"ISIN "+esc(o.isin):"");
    const qt=o.t=="v"?"tutto":o.t=="c"&&!o.az?o.q+(o.q==1?" quota":" quote"):"";
    return `<div class="pconto-or ${cl}"><span class="pconto-ot">${et}</span><span class="pconto-on"><b>${esc(o.nome)}</b><small>${nota}</small></span>
     <span class="pconto-oq">${qt?`<b>${qt}</b><small>&asymp; ${eur(o.v)}</small>`:`<b>${eur(o.v)}</b>`}</span></div>`;}).join("")}</div>`:""}
`;}
 function contoEventi(p){const box=el.querySelector("#pconto");if(!box)return;
  const ridis=()=>{box.innerHTML=contoHTML(p);contoEventi(p);};
  const b=sel=>box.querySelector(sel);
  if(b(".pconto-ins"))b(".pconto-ins").onclick=()=>{contoEdit=true;ridis();};
  if(b(".pconto-mod"))b(".pconto-mod").onclick=()=>{contoEdit=true;ridis();};
  if(!contoEdit){rendEventi(box,p,ridis);return;}           // v8.37 versamenti del rendimento reale
  box.querySelectorAll("[data-add]").forEach(x=>x.onclick=()=>{const t=b(`template[data-t="${x.dataset.add}"]`),g=b(`[data-g="${x.dataset.add}"]`);
   g.appendChild(t.content.firstElementChild.cloneNode(true));lega();});
  const lega=()=>box.querySelectorAll(".pconto-x").forEach(x=>x.onclick=()=>x.parentElement.remove());lega();
  b(".pconto-no").onclick=()=>{contoEdit=false;ridis();};
  b(".pconto-ok").onclick=()=>{
   mioConto.righe=[...box.querySelectorAll('[data-g="r"] [data-r]')].map(r=>{const i=r.querySelectorAll("input");return {k:r.querySelector("select").value,q:num(i[0].value),pm:num(i[1].value)};}).filter(r=>r.q>0);
   mioConto.altri=[...box.querySelectorAll('[data-g="a"] [data-a]')].map(r=>{const i=r.querySelectorAll("input");return {n:i[0].value.trim().slice(0,40),v:num(i[1].value),c:num(i[2].value)};}).filter(a=>a.v>0);
   mioConto.liq=num(b(".pconto-liq input").value);mioConto.vers=num(b(".pconto-vers input").value);salvaConto();contoEdit=false;ridis();};}

 // v7.38 riga di una rotazione: data | gruppi (Entrati / Usciti / Restano, etichetta a parole in colonna fissa) | liquidita'
 //   sotto: risultato del mese (chiuso) o provvisorio (mese in corso, solo la prima riga)
 function rotazioni(p){const ch=k=>`<span class="pchip" title="${esc(nomeK(k))}">${esc(nomeK(k))}</span>`;
  const gr=(cls,et,v)=>v.length?`<div class="pgr ${cls}"><span class="pgl">${et}</span><div class="pgc">${v.map(ch).join("")}</div></div>`:"";
  const perMese={};(p.mesi_chiusi||[]).forEach(m=>perMese[m.mese]=m);
  // v8.54 dati delle finestre del grafico: un mese chiuso, il mese in corso, il riepilogo
  const nomeP="Portafoglio "+p.nome.toLowerCase(),titM=ym=>{const t=MESI[+ym.slice(5,7)-1];return t[0].toUpperCase()+t.slice(1)+" "+ym.slice(0,4);};
  cfrDati={};
  (p.mesi_chiusi||[]).forEach(m=>{if(m.serie)cfrDati[m.mese]={titolo:titM(m.mese),sotto:`${gg(m.dal)} &ndash; ${gg(m.al)} &middot; mese chiuso`,nome:nomeP,serie:m.serie,port:m,sp:m.sp};});
  const cor=p.corrente;if(cor&&cor.serie)cfrDati.cor={titolo:titM(cor.dal.slice(0,7)),sotto:`dal ${gg(cor.dal)} &middot; in corso`,nome:nomeP,serie:cor.serie,port:cor,sp:cor.sp};
  if(p.cfr_sp){const ms=p.rotazioni.slice().reverse().map(r=>r.attesa?null:(r===p.rotazioni[0]&&cor&&cor.serie?cor:perMese[r.data.slice(0,7)])).filter(m=>m&&m.serie);
   if(ms.length>1)cfrDati.tot={titolo:`Ultimi ${p.cfr_sp.n} mesi`,sotto:`${gg(p.cfr_sp.dal)} &ndash; ${gg(p.cfr_sp.al)}`,nome:nomeP,serie:p.cfr_sp.serie||serieTot(ms),port:p.cfr_sp.port,sp:p.cfr_sp.sp};}
  // v9.08 (Ya: "guardo novembre, voglio novembre"): in alto la rotazione in vigore con il mese in corso contro
  //   l'S&P 500 e il suo grafico; il riepilogo degli ultimi 12 mesi va IN FONDO, dopo l'elenco dei mesi
  return `<div class="prot${tutteRot?" aperta":""}">${p.rotazioni.map((r,i)=>`<div class="protr${i>=3?" pextra":""}"><b>${gg(r.data)}</b><div class="pgrs">
   ${gr("pin","Entrati",r.entrati)}${gr("pout","Usciti",r.usciti)}${gr("pten","Restano",r.tenuti)}${!r.entrati.length&&!r.usciti.length&&!r.tenuti.length?'<div class="small">tutto in liquidit&agrave;</div>':""}</div>
   <span class="pliq${r.liquidita?"":" zero"}" title="Quota tenuta in liquidit&agrave; in questa rotazione">liquidit&agrave; ${r.liquidita||0}%</span>${r.attesa?`<div class="prisul small"><span class="pmc-b">${siEsegue(r.data)}</span></div>`:dettMese(perMese[r.data.slice(0,7)],i==0?p.corrente:null,fonteMese(r.data.slice(0,7),p.id),perMese[r.data.slice(0,7)]?r.data.slice(0,7):"cor")}</div>`).join("")}
   ${p.rotazioni.length>3?`<button class="ptutte">${tutteRot?"Mostra meno":`Mostra tutte (${p.rotazioni.length})`}</button>`:""}</div>${cfrTesta(p)}`;}

 // --- CONFRONTO DEI 3 PROFILI mese per mese (v6.56): stessi mesi chiusi delle rotazioni, i tre profili affiancati,
 //     con rischio (volatilita' annua e drawdown sul periodo), mesi negativi, peggior mese, correlazione e la spiegazione
 //     automatica di ogni mese negativo (il mercato che ha pesato di piu'). Interruttore: profilo in evidenza.
 let cfrSel=null;
 // v7.64 sezioni apribili dello Storico: lo stato aperto/chiuso resta quando la pagina si ridisegna (prima, cambiando
 //  profilo nel confronto, tutta la scheda si ridisegnava e "Confronto dei 3 profili" si richiudeva con uno scatto)
 // v8.55 (richiesta di Ya: meno rumore) tutte le sezioni dello Storico partono CHIUSE: l'utente apre quella che gli interessa
 const SEZ={rischio:false,confronto:false,sim:false,crisi:false,tasse:false};
 function legaSez(){el.querySelectorAll("details.psez[data-sez]").forEach(d=>d.addEventListener("toggle",()=>{SEZ[d.dataset.sez]=d.open;}));}
 // interruttore del profilo in evidenza nei due confronti: ridisegna SOLO le due tabelle, nessun salto di pagina
 function rifaiCfr(){el.querySelectorAll(".card.pcfr").forEach(c=>{const t=document.createElement("div");t.innerHTML=c.classList.contains("prcfr")?rischioCfr():confronto();
    const n=t.querySelector(".card.pcfr");if(n)c.replaceWith(n);});
   try{if(typeof etichetteInfo=="function")etichetteInfo(el);}catch(e){}
   legaCfr();}
 function legaCfr(){el.querySelectorAll(".pcfsw button").forEach(b=>b.onclick=()=>{if(cfrSel==b.dataset.c)return;cfrSel=b.dataset.c;rifaiCfr();});
  // v9.260 anno del confronto e riga "Perche'" sotto i mesi negativi (tocco o Invio)
  el.querySelectorAll(".pcfy button").forEach(b=>b.onclick=()=>{if(cfrAnno==b.dataset.y)return;cfrAnno=b.dataset.y;rifaiCfr();});
  // v9.647 con 11 anni la riga degli anni scorre in orizzontale: l'anno scelto resta in vista
  el.querySelectorAll(".pcfy").forEach(y=>{const on=y.querySelector("button.on");if(on)y.scrollLeft=Math.max(0,on.offsetLeft-y.clientWidth/2+on.offsetWidth/2);});
  el.querySelectorAll("tr.pcfneg").forEach(t=>{const apri=()=>{const d=el.querySelector(`tr.pcfdet[data-d="${t.dataset.m}"]`);if(!d)return;
    d.hidden=!d.hidden;t.setAttribute("aria-expanded",String(!d.hidden));t.classList.toggle("on",!d.hidden);};
   t.onclick=e=>{if(e.target.closest("details.info"))return;apri();};t.onkeydown=e=>{if(e.key=="Enter"||e.key==" "){e.preventDefault();apri();}};});}
 // --- v7.51 RISCHIO E COSTI A CONFRONTO: i 3 profili affiancati sullo storico intero (euro, acquisto prudente).
 //     Dati: p.stat.totale (rendimento, drawdown, recupero, Calmar) e p.rischio_ext (Sortino, peggiori 12 mesi,
 //     asimmetria, capitale scambiato e costo annuo: cot_radar/portafogli.py, rischio_esteso). In verde il migliore
 //     di ogni riga. Spiegazioni nel fumetto (i), testi brevi in pagina.
 function rischioCfr(){const PR=P.profili;if(!PR.some(x=>x.rischio_ext))return "";
  // v7.56 colonna di riferimento "S&P 500" (tutto in azioni USA, comprato e tenuto): non partecipa al "migliore"
  const SP=P.sp500&&P.sp500.rischio_ext?P.sp500:null;
  const evid=cfrSel||sel,T=x=>x.stat.totale||{},E=x=>x.rischio_ext||{};
  // righe: [etichetta, valore numerico, testo, "alto"/"basso" = quale e' migliore, nota breve]
  const R=[["Rendimento annuo",x=>T(x).cagr,x=>pc(T(x).cagr),"alto","media dal "+(T(PR[0]).dal||"").slice(0,4)],
   ["Max drawdown",x=>T(x).maxdd,x=>pc(T(x).maxdd),"alto","dal picco al minimo"],
   ["Mesi per recuperare",x=>T(x).recupero_mesi,x=>T(x).recupero_mesi??"in corso","basso","dal drawdown peggiore"],
   ["Peggiori 12 mesi",x=>E(x).peggiori12&&E(x).peggiori12[0],x=>E(x).peggiori12?`<span title="da fine ${E(x).peggiori12[1]} a fine ${E(x).peggiori12[2]}">${pc(E(x).peggiori12[0])}</span><small class="prper">${E(x).peggiori12[2].slice(0,4)}</small>`:"n/d","alto","peggiori 12 mesi di fila, con qualsiasi mese di partenza"],
   ["Drawdown in 1 anno su 10",x=>E(x).dd_1su10,x=>E(x).dd_1su10!=null?pc(E(x).dd_1su10):"n/d","alto","nei 12 mesi, anno brutto"],
   ["Media dei mesi peggiori",x=>E(x).cvar_mese,x=>E(x).cvar_mese!=null?pc(E(x).cvar_mese):"n/d","alto","il 5% dei mesi peggiori"],
   ["Sortino",x=>E(x).sortino,x=>E(x).sortino!=null?fx(E(x).sortino,2):"n/d","alto","oltre la liquidit&agrave; / ribassi"],
   ["Calmar",x=>T(x).calmar,x=>T(x).calmar!=null?fx(T(x).calmar,2):"n/d","alto","rendimento / drawdown"],
   // v8.51 beta e alfa contro l'S&P 500 (libro CFA Vol. 9): quanto rischio di borsa prende il profilo e quanto rende in piu'
   ["Beta",x=>E(x).beta,x=>E(x).beta!=null?fx(E(x).beta,2):"n/d","","rischio S&amp;P 500 preso"],
   ["Alfa",x=>E(x).alfa,x=>E(x).alfa!=null?`<span title="affidabilit&agrave; t ${E(x).alfa_t!=null?fx(E(x).alfa_t,1):"n/d"} (sopra 2 = difficilmente un caso)">${E(x).alfa>0?"+":""}${fx(E(x).alfa,1)}%</span>`:"n/d","alto","in pi&ugrave; l'anno, oltre il beta"],
   // v7.58 riga "Asimmetria" tolta: il +1,33 dell'Aggressivo veniva da 2 mesi di Bitcoin (studio 12/11/2026), ingannava
   ["Capitale scambiato l'anno",x=>E(x).scambiato_anno,x=>E(x).scambiato_anno!=null?E(x).scambiato_anno+"%":"n/d","basso","somma delle rotazioni"],
   ["Costo annuo stimato",x=>E(x).costo_anno,x=>E(x).costo_anno!=null?(E(x).costo_anno?"&minus;"+fx(E(x).costo_anno,2)+"%":"0%"):"n/d","basso","0,10% sullo scambiato"]];
  const riga=([nome,val,txt,meglio,nota])=>{const v=PR.map(val),ok=v.filter(z=>z!=null),
    top=ok.length>1&&meglio?(meglio=="alto"?Math.max(...ok):Math.min(...ok)):null;
   return `<tr><td>${nome}</td>${PR.map((x,i)=>`<td class="num${x.id==evid?" ev":""}${v[i]!=null&&v[i]===top?" prbest":""}">${txt(x)}</td>`).join("")}${SP?`<td class="num prsp">${txt(SP)}</td>`:""}<td class="pcfw small">${nota}</td></tr>`;};
  return `<div class="card pcfr prcfr">
   <div class="tablewrap"><table class="compatta pcft"><tr><th>Misura</th>${PR.map(x=>`<th class="num${x.id==evid?" ev":""}"><span class="pcl">${x.nome}</span><span class="pcs">${x.nome.slice(0,4)}.</span></th>`).join("")}${SP?`<th class="num prsp" title="Tutto in S&amp;P 500, comprato una volta e tenuto"><span class="pcl">S&amp;P 500</span><span class="pcs">S&amp;P</span></th>`:""}<th class="pcfw"></th></tr>
    ${R.map(riga).join("")}</table></div>
   <p class="small pcfnota">In verde il migliore dei 3 profili.${SP?" S&amp;P 500 = tutto in azioni USA, comprato e tenuto: il riferimento da battere.":""} Storico in euro dal ${esc((T(PR[0]).dal||"").slice(0,4))}, acquisto prudente, costi inclusi.</p></div>`;}
 // --- v9.260 CONFRONTO DEI 3 PROFILI PER ANNO SOLARE (Ya, 06/12/2026): righe da gennaio a dicembre dell'anno scelto,
 //   niente colonna "Perche' negativo" (il motivo si apre toccando il mese), sotto il riepilogo dell'anno (si ricalcola a
 //   ogni mese chiuso) e il test fuori campione dal 2016 (p.stat.oos). Righe "5 titoli" e "In dollari" tolte (vecchie).
 //   Dati: p.anni {"2025":[12 valori]} se il backend li manda, altrimenti p.mesi_chiusi (ultimi 12); il mese del
 //   registro live (P.reale) vince sempre sulla simulazione.
 let cfrAnno=null;
 function confronto(){const PR=P.profili;
  const evid=cfrSel||sel,pe=PR.find(p=>p.id==evid)||PR[0];
  // rendimento in euro del mese k ("AAAA-MM") per il profilo p: registro live > anni dal backend > mesi chiusi
  const rE=(p,k)=>{const R=P.reale,i=R&&R.mesi?R.mesi.indexOf(k):-1;
   if(i>=0&&R.profili[p.id]&&R.profili[p.id].r[i]!=null)return R.profili[p.id].r[i];
   const a=p.anni&&p.anni[k.slice(0,4)];if(a&&a[+k.slice(5)-1]!=null)return a[+k.slice(5)-1];
   const m=(p.mesi_chiusi||[]).find(z=>z.mese==k);return m?(m.re!=null?m.re:m.r):null;};
  // anni disponibili: quelli con almeno un mese chiuso
  //   (senza p.anni dal backend solo l'anno piu' recente: un anno con un mese solo ingannerebbe)
  const mc=[...new Set(PR.flatMap(p=>(p.mesi_chiusi||[]).map(m=>m.mese.slice(0,4))))].sort();
  const anni=PR.some(p=>p.anni)?[...new Set(PR.flatMap(p=>Object.keys(p.anni||{}).filter(a=>(p.anni[a]||[]).some(v=>v!=null))))].sort():mc.slice(-1);
  if(!anni.length)return "";
  const Y=anni.includes(cfrAnno)?cfrAnno:anni[anni.length-1];
  const mesi=MESI.map((_,i)=>Y+"-"+String(i+1).padStart(2,"0"));
  // v9.647 anni dal 2016: i mesi prima del registro dal vivo sono simulati, e si dice (etichetta accanto all'anno)
  const vivoDa=(P.reale&&P.reale.mesi&&P.reale.mesi[0])||"9999-99",nSim=mesi.filter(k=>k<vivoDa&&PR.some(p=>rE(p,k)!=null)).length,nTot=mesi.filter(k=>PR.some(p=>rE(p,k)!=null)).length;
  const simY=!nSim?"":nSim>=nTot?"Simulato":"Simulato fino a "+MESI[+vivoDa.slice(5)-2>=0?+vivoDa.slice(5)-2:0].slice(0,3);
  const serie=p=>mesi.map(k=>rE(p,k));
  const st=p=>{const v=serie(p).filter(x=>x!=null);if(!v.length)return null;
   let cap=1,max=1,dd=0;v.forEach(r=>{cap*=1+r/100;max=Math.max(max,cap);dd=Math.min(dd,cap/max-1);});
   const med=v.reduce((a,b)=>a+b,0)/v.length,sd=Math.sqrt(v.reduce((a,b)=>a+(b-med)**2,0)/Math.max(1,v.length-1));
   const peg=Math.min(...v),ipeg=serie(p).indexOf(peg);
   // v9.840 totale, volatilita' e drawdown dell'anno dalle chiusure giornaliere (periodi.anni*): a fine mese il drawdown 2026 dell'Aggressivo risultava -3,8% invece di -11,2%
   const g=p.periodi||{},G=(k,x)=>g[k]&&g[k][Y]!=null?g[k][Y]:x;
   return {tot:G("anni_r",(cap-1)*100),neg:v.filter(r=>r<0).length,n:v.length,peg,mpeg:ipeg>=0?MESI[ipeg].slice(0,3):"",vol:G("anni_vol",v.length>2?sd*Math.sqrt(12):null),dd:G("anni",dd*100)};};
  const corr=(a,b)=>{const x=serie(a),y=serie(b),c=x.map((v,i)=>[v,y[i]]).filter(q=>q[0]!=null&&q[1]!=null);if(c.length<4)return null;
   const ma=c.reduce((s,q)=>s+q[0],0)/c.length,mb=c.reduce((s,q)=>s+q[1],0)/c.length;let sab=0,sa=0,sb=0;
   c.forEach(q=>{sab+=(q[0]-ma)*(q[1]-mb);sa+=(q[0]-ma)**2;sb+=(q[1]-mb)**2;});return sa&&sb?sab/Math.sqrt(sa*sb):null;};
  const S=PR.map(st);
  // motivo di un mese negativo: i 2 mercati che hanno tolto di piu' (contributo peso x rendimento), solo se ci sono i dati
  const perche=(p,k)=>{const m=(p.mesi_chiusi||[]).find(z=>z.mese==k);if(!m||!m.asset)return "";
   return [...m.asset].filter(a=>a.c!=null&&a.c<0).sort((a,b)=>a.c-b.c).slice(0,2).map(a=>`<span>${esc(a.nome)} <b>${pc(a.r)}</b></span>`).join("");};
  const ev=x=>x.id==evid?" ev":"";
  const cel=(x,v)=>(v=v==null?null:(Math.round(v*10)/10||0),v==null)?`<td class="num${ev(x)}"><span class="pcf-vuoto">&ndash;</span></td>`:`<td class="num${ev(x)}"><span class="pcf ${v>=0?"su":"giu"}" style="--a:${Math.min(1,Math.abs(v)/6)}">${pc(v)}</span></td>`;
  const oggi=new Date().toISOString().slice(0,7);
  const righe=mesi.map((k,i)=>{const vv=PR.map(x=>rE(x,k)),neg=PR.some((x,j)=>vv[j]!=null&&vv[j]<0&&perche(x,k));
   const nome=`<span class="pcl">${MESI[i][0].toUpperCase()+MESI[i].slice(1)}</span><span class="pcs">${MESI[i][0].toUpperCase()+MESI[i].slice(1,3)}</span>`;
   const stato=vv.every(v=>v==null)?(k==oggi?'<small class="pcf-ic">in corso</small>':""):"";
   return `<tr class="${neg?"pcfneg":""}"${neg?` data-m="${k}" tabindex="0" aria-expanded="false"`:""}><td>${nome}${neg?'<svg class="pcf-chv" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>':""}${stato}</td>${PR.map((x,j)=>cel(x,vv[j])).join("")}</tr>`+
    (neg?`<tr class="pcfdet" data-d="${k}" hidden><td class="small">Perch&eacute;</td>${PR.map((x,j)=>`<td class="num${ev(x)}">${vv[j]!=null&&vv[j]<0?perche(x,k)||"&ndash;":"&ndash;"}</td>`).join("")}</tr>`:"");}).join("");
  const O=x=>(x.stat&&x.stat.oos)||{},dalO=(P.oos_dal||"2016").slice(0,4);
  const iI=t=>`<details class="info"><summary aria-label="Cosa misura">i</summary><div>${t}</div></details>`;
  // v9.647 etichetta con fumetto: l'ultima parola e la (i) restano sulla stessa riga (su telefono la (i) andava a capo da sola)
  const etI=(txt,info)=>{const i=txt.lastIndexOf(" ");return (i<0?"":txt.slice(0,i)+" ")+`<span class="pcf-nb">${txt.slice(i+1)}${iI(info)}</span>`;};
  const r=(lab,f,cls="")=>`<tr${cls?` class="${cls}"`:""}><td>${lab}</td>${PR.map((x,i)=>`<td class="num${ev(x)}">${f(x,i)}</td>`).join("")}</tr>`;
  return `<p class="small pcfr-per">Rendimento di ogni mese in euro, costi inclusi. Tocca un mese negativo per vedere il perch&eacute;.</p>
   <div class="card pcfr pcfa">
    <div class="pcf-bar"><div class="vfswitch pcfsw" role="tablist" aria-label="Profilo in evidenza">${PR.map(x=>`<button data-c="${x.id}" class="${x.id==evid?"on":""}">${x.nome}</button>`).join("")}</div>
     ${anni.length>1?`<div class="vfswitch pcfy" role="tablist" aria-label="Anno">${anni.map(a=>`<button data-y="${a}" class="${a==Y?"on":""}">${a}</button>`).join("")}</div>`:`<span class="pcf-anno">${Y}</span>`}
     ${simY?`<span class="pfonte sim" title="Mesi calcolati con le regole di oggi sui prezzi di allora (test fuori campione), non registrati dal vivo.">${simY}</span>`:""}</div>
    <div class="tablewrap"><table class="compatta pcft pcfa-t"><colgroup><col class="pcf-c0">${PR.map(()=>"<col>").join("")}</colgroup>
     <tr><th>Mese</th>${PR.map(x=>`<th class="num${ev(x)}"><span class="pcl">${x.nome}</span><span class="pcs">${x.nome.slice(0,4)}.</span></th>`).join("")}</tr>
     ${righe}
     <tr class="pcftot"><td>${vivoDa.slice(0,4)==Y&&PR[0].live_dal?etI("Anno "+Y,`Dall'ultima chiusura dell'anno prima. ${MESI[+PR[0].live_dal.slice(5,7)-1][0].toUpperCase()+MESI[+PR[0].live_dal.slice(5,7)-1].slice(1)} parte dal ${+PR[0].live_dal.slice(8)}, giorno della prima rotazione registrata.`):"Anno "+Y}${S.some(v=>v&&v.n<12)?` <small>${Math.max(...S.map(v=>v?v.n:0))} mesi su 12</small>`:""}</td>${S.map((v,i)=>`<td class="num${ev(PR[i])} ${v&&v.tot>=0?"up":"down"}"><b>${v?pc(v.tot):"n/d"}</b></td>`).join("")}</tr>
     ${r("Mesi negativi",(x,i)=>S[i]?`${S[i].neg} su ${S[i].n}`:"n/d")}
     ${r("Peggior mese",(x,i)=>S[i]?`<span class="down">${pc(S[i].peg)}</span> <small>${S[i].mpeg}</small>`:"n/d")}
     ${r(etI("Volatilit&agrave; annua","Quanto oscilla il portafoglio in un anno, calcolata dalle chiusure giornaliere."),(x,i)=>S[i]&&S[i].vol!=null?fx(S[i].vol,1)+"%":"n/d")}
     ${r(etI("Drawdown dell'anno","Il calo pi&ugrave; ampio dal punto pi&ugrave; alto dell'anno, sulle chiusure giornaliere."),(x,i)=>S[i]?`<span class="down">${pc(S[i].dd)}</span>`:"n/d")}
     ${r(etI(`Correlazione con ${esc(pe.nome)}`,"1 = si muovono allo stesso modo, 0 = indipendenti. Calcolata sui mesi dell'anno."),x=>{const c=x.id==pe.id?1:corr(x,pe);return c==null?"n/d":fx(c,2);})}
     <tr class="pcfsez"><td colspan="${PR.length+1}">Test fuori campione &middot; dal ${dalO} ${iI(`Regole fissate sui dati 2006-${dalO-1} (backtest) e verificate dal ${dalO} a oggi su dati mai usati per sceglierle. Si aggiorna ogni settimana.${pe.live_dal?` Dal ${gg(pe.live_dal)} i mesi sono reali.`:""}`)}</td></tr>
     ${r("Rendimento annuo",x=>`<span class="up">${pc(O(x).cagr)}</span>`)}
     ${r("Max drawdown",x=>`<span class="down">${pc(O(x).maxdd)}</span>`)}
     ${r("Mesi positivi",x=>O(x).mesi_pos!=null?O(x).mesi_pos+"%":"n/d")}
     ${r(etI("Sopra la liquidit&agrave;","Rendimento annuo meno quello della liquidit&agrave; in euro (tasso BCE): quanto rende in pi&ugrave; ogni anno rispetto a lasciare il capitale fermo."),x=>O(x).oltre_liq!=null?pc(O(x).oltre_liq):"n/d")}
     ${r(etI("Recupero dal drawdown","Mesi che sono serviti per tornare al massimo precedente dopo il drawdown peggiore. Non riguarda i singoli mesi negativi."),x=>O(x).recupero_mesi!=null?O(x).recupero_mesi+" mesi":"in corso")}
    </table></div></div>`;}

 // --- AVVISO DATI NON AGGIORNATI (P.avviso dal backend): solo il popup comune di manutenzione (manutenzione.js),
 //     nessuna barra fissa. Data e ora dell'anomalia arrivano dal backend (P.avviso.quando).
 if(P.avviso)ebManutenzione({scheda:"port",codice:P.avviso.codice,quando:P.avviso.quando,dal:P.avviso.dal});

 // --- CARD PRINCIPALE del profilo scelto: rischio, descrizione, numeri chiave, composizione per classe, azioni scelte
 // v7.2 un solo fumetto (i) accanto al nome: descrizione, come si misura, numeri secondari (niente righe tecniche fisse)
 function infoProfilo(p,t){const usd=p.stat_usd&&p.stat_usd.totale;
  return `<details class="info phi"><summary title="Il profilo" aria-label="Il profilo">i</summary><div>${esc(p.descr)}<br>Numeri in euro, costi 0,10% inclusi.${t.recupero_mesi!=null?` Recupero dal drawdown peggiore: <b>${t.recupero_mesi} mesi</b>.`:""}</div></details>`;}
 // --- v9.249 TESTATA A COLPO D'OCCHIO (Ya, 05/12/2026, anteprima approvata: "a primo impatto mi crea perdita"): prima
 //   la crescita di lungo periodo, poi i numeri chiave e il mese in corso in una riga. Dati: p.curva (curva del capitale),
 //   rifP(p).curva (benchmark del profilo), p.stat.totale, P.sp500.stat.totale, p.cfr_sp (ultimi 12 mesi), p.corrente.
 //   Il grafico ha 4 periodi (1 anno, 5 anni, dal 2016, tutto): cambia solo il disegno, niente ridisegno della scheda.
 const HPER=[["1a","1 anno"],["5a","5 anni"],["oos","Dal 2016"],["tutto","Tutto"]];
 function hDal(p,k){const c=p.curva||[];if(!c.length)return null;const ul=c[c.length-1][0];
  if(k=="oos")return P.oos_dal||null;if(k=="tutto")return null;
  const d=new Date(ul+"T12:00Z");d.setUTCFullYear(d.getUTCFullYear()-(k=="1a"?1:5));return d.toISOString().slice(0,10);}
 // v9.840 I PUNTI DI UN PERIODO: la curva ha un punto a settimana; il primo e' la chiusura d'inizio periodo data dal motore (periodi[k].dal/base)
 function hPunti(x,k,dal){const c=((x&&x.curva)||[]).filter(z=>!dal||z[0]>=dal),g=((x&&x.periodi)||{})[k];return dal&&g&&g.base&&c.length&&c[0][0]>g.dal?[[g.dal,g.base]].concat(c):c;}
 function hGraf(p){const box=el.querySelector(".phg"),W=Math.max(300,Math.round((box&&box.clientWidth)||(el.clientWidth||900)-40)),tel=W<560,
   H=tel?200:240,L=4,T=10,B=22,dal=hDal(p,hPer),R=Math.max(tel?48:58,mil(capitale*12).length*7+14);
  let pts=hPunti(p,hPer,dal),bn=hPunti(rifP(p),hPer,dal);
  if(pts.length<2)return {svg:"",r:null};
  const b0=pts[0][1],bb0=bn.length?bn[0][1]:1,s=pts.map(x=>[x[0],x[1]/b0*capitale]),sb=bn.map(x=>[x[0],x[1]/bb0*capitale]);
  const t0=+new Date(s[0][0]),t1=+new Date(s[s.length-1][0]),tutti=s.concat(sb).map(x=>x[1]);
  const lo=Math.log(Math.min(...tutti)),hi=Math.log(Math.max(...tutti)),X=d=>L+(+new Date(d)-t0)/(t1-t0||1)*(W-L-R),Y=v=>T+(hi-Math.log(v))/(hi-lo||1)*(H-T-B);
  const linea=a=>a.map((x,i)=>(i?"L":"M")+X(x[0]).toFixed(1)+" "+Y(x[1]).toFixed(1)).join("");
  const dp=linea(s),db=sb.length>1?linea(sb):"";
  // v9.627 (analisi del 25/12/2026: "il report dei Portafogli e' sufficiente?") FASCIA DEL DRAWDOWN sotto la curva, sullo
  //   stesso asse del tempo: in ogni momento quanto il portafoglio stava sotto il suo massimo precedente (area rossa) e,
  //   tratteggiato, lo stesso per il riferimento. Il numero "Drawdown massimo" in alto diventa visibile: quando e' successo,
  //   quanto e' durato, quanto spesso. La scala e' a passi tondi (2, 5, 10, 20%) e contiene tutte e due le linee.
  const sott=a=>{let mx=-1/0;return a.map(x=>{mx=Math.max(mx,x[1]);return [x[0],(x[1]/mx-1)*100];});},ds=sott(s),dsb=sb.length>1?sott(sb):[];
  const dmin=Math.min(-0.5,...ds.map(x=>x[1]),...dsb.map(x=>x[1])),passo=dmin>-6?2:dmin>-15?5:dmin>-30?10:20,fondo=Math.floor(dmin/passo)*passo;
  const DT=H-B+26,DH=tel?48:60,HT=DT+DH+22,Yd=v=>DT+(v/fondo)*DH,lineaD=a=>a.map((x,i)=>(i?"L":"M")+X(x[0]).toFixed(1)+" "+Yd(x[1]).toFixed(1)).join("");
  const xa=X(s[0][0]).toFixed(1),xb=X(s[s.length-1][0]).toFixed(1);
  const fascia=`<line class="phg-d0" x1="${xa}" x2="${xb}" y1="${DT}" y2="${DT}"/><path class="phg-da" d="${lineaD(ds)}L${xb} ${DT}L${xa} ${DT}Z"/>${dsb.length?`<path class="phg-db" d="${lineaD(dsb)}"/>`:""}<path class="phg-dl" d="${lineaD(ds)}"/>
   <text x="${L+2}" y="${DT-7}" class="phg-ax">Drawdown</text><text x="${W-R+6}" y="${DT+4}" class="phg-ax">0%</text><text x="${W-R+6}" y="${DT+DH+4}" class="phg-ax">−${Math.abs(fondo)}%</text>`;
  // asse del tempo: anni (o mesi nel periodo di 1 anno), mai sovrapposti
  let ax="",ult=-99;const ny=(t1-t0)/315576e5;
  s.forEach((x,i)=>{if(!i)return;const k=ny<=1.2?x[0].slice(0,7):x[0].slice(0,4),kp=ny<=1.2?s[i-1][0].slice(0,7):s[i-1][0].slice(0,4);if(k==kp)return;
   const xx=X(x[0]);if(xx-ult<(tel?44:60)||xx>W-R-20||xx<18)return;ult=xx;   // v9.627 un'etichetta attaccata al bordo sinistro usciva tagliata ("022")
   ax+=`<text x="${xx.toFixed(1)}" y="${HT-5}" class="phg-ax" text-anchor="middle">${ny<=1.2?MESI[+x[0].slice(5,7)-1].slice(0,3):x[0].slice(0,4)}</text>`;});
  const vy=[Math.exp(hi),Math.exp((hi+lo)/2),Math.exp(lo)].map(v=>`<text x="${W-R+6}" y="${(Y(v)+4).toFixed(1)}" class="phg-ax">${mil(v)}</text>`).join("");
  const svg=`<svg class="phg-s" width="${W}" height="${HT}" viewBox="0 0 ${W} ${HT}" role="img" aria-label="Valore di 10.000 euro nel periodo e drawdown"><defs><linearGradient id="phga" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--acc)" stop-opacity=".28"/><stop offset="1" stop-color="var(--acc)" stop-opacity="0"/></linearGradient></defs>
   <path d="${dp}L${X(s[s.length-1][0]).toFixed(1)} ${H-B}L${X(s[0][0]).toFixed(1)} ${H-B}Z" fill="url(#phga)"/>${db?`<path d="${db}" class="phg-b"/>`:""}<path d="${dp}" class="phg-p"/>${fascia}${ax}${vy}<g class="phg-mir" style="display:none"><line class="phg-ml" y1="${T}" y2="${DT+DH}"/><circle class="phg-mb" r="3.5"/><circle class="phg-mp" r="4.5"/><circle class="phg-md" r="3.5"/><rect class="phg-mr" x="${W-R+2}" width="${R-2}" height="18" rx="4"/><text class="phg-mt" x="${W-R+6}"></text></g></svg>`;
  // v9.629 MIRINO (Ya, 26/12/2026: "la linea verticale che mi segue e mi mostra periodo, prezzo e altri dati, asse
  //   preciso"): i dati dell'ultimo disegno restano qui; il mirino (hMirino) li legge senza ridisegnare il grafico.
  hMir={s,sb,ds,dsb,t0,t1,L,R,W,T,DT,DH,fondo,lo,hi,H,B,nome:p.nome,rif:rifP(p).corto||rifP(p).nome||"Riferimento"};
  return {svg,r:(s[s.length-1][1]/capitale-1)*100,da:s[0][0]};}
 // v9.629 MIRINO DEL GRAFICO "SIMULATO": un solo ascolto su tutta la scheda (il grafico si ridisegna spesso: periodo,
 //   capitale, larghezza). Col mouse segue il puntatore e sparisce all'uscita; col dito segue la pressione (lo scorrimento
 //   verticale della pagina resta libero: touch-action pan-y) e resta sull'ultimo punto finche' non si tocca fuori.
 //   Il punto e' sempre un giorno vero della serie (il piu' vicino): data, valore, riferimento e drawdown di quel giorno.
 var hMir=null,hMirRaf=0,hMirEv=null;      // var: hGraf puo' essere chiamata prima di questa riga
 const hMirVia=()=>{const g=el.querySelector(".phg-mir"),t=el.querySelector(".phg-tip");if(g)g.style.display="none";if(t)t.hidden=true;};
 function hMirino(){hMirRaf=0;const e=hMirEv,M=hMir;if(!e||!M)return;const sv=el.querySelector(".phg-s"),box=sv&&sv.closest(".phg");if(!sv||!box)return;
  const r=sv.getBoundingClientRect(),k=r.width/M.W||1,x=(e.clientX-r.left)/k,t=M.t0+(Math.max(M.L,Math.min(M.W-M.R,x))-M.L)/(M.W-M.L-M.R)*(M.t1-M.t0);
  // giorno piu' vicino (ricerca binaria sulle date)
  let a=0,b=M.s.length-1;while(b-a>1){const m=(a+b)>>1;if(+new Date(M.s[m][0])<t)a=m;else b=m;}
  const i=Math.abs(+new Date(M.s[a][0])-t)<=Math.abs(+new Date(M.s[b][0])-t)?a:b,P0=M.s[i],d=P0[0];
  const X=M.L+(+new Date(d)-M.t0)/(M.t1-M.t0||1)*(M.W-M.L-M.R),Y=v=>M.T+(M.hi-Math.log(v))/(M.hi-M.lo||1)*(M.H-M.T-M.B),Yd=v=>M.DT+(v/M.fondo)*M.DH;
  let j=-1;if(M.sb.length){let a2=0,b2=M.sb.length-1;while(b2-a2>1){const m=(a2+b2)>>1;if(M.sb[m][0]<=d)a2=m;else b2=m;}j=M.sb[b2][0]<=d?b2:a2;}
  const g=sv.querySelector(".phg-mir");if(!g)return;g.style.display="";
  const set=(q,o)=>{const n=g.querySelector(q);for(const k2 in o)n.setAttribute(k2,o[k2]);return n;};
  set(".phg-ml",{x1:X.toFixed(1),x2:X.toFixed(1)});set(".phg-mp",{cx:X.toFixed(1),cy:Y(P0[1]).toFixed(1)});set(".phg-md",{cx:X.toFixed(1),cy:Yd(M.ds[i][1]).toFixed(1)});
  const mb=g.querySelector(".phg-mb");if(j>=0){mb.style.display="";set(".phg-mb",{cx:X.toFixed(1),cy:Y(M.sb[j][1]).toFixed(1)});}else mb.style.display="none";
  const yy=Math.max(M.T+9,Math.min(M.H-M.B-9,Y(P0[1])));set(".phg-mr",{y:(yy-9).toFixed(1)});set(".phg-mt",{y:(yy+4).toFixed(1)}).textContent=mil(P0[1]);
  let tip=box.querySelector(".phg-tip");if(!tip){tip=document.createElement("div");tip.className="phg-tip";box.appendChild(tip);}
  const D=new Date(d+"T12:00:00Z").toLocaleDateString(EB_LOC=="en-US"?"en-GB":EB_LOC,{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}),dd=v=>v>-0.05?"0,0%":npPc(v);
  tip.innerHTML=`<b>${D}</b><span class="p"><small></small>${esc(M.nome)}<em>${eur(P0[1])}</em></span>${j>=0?`<span class="b"><small></small>${esc(M.rif)}<em>${eur(M.sb[j][1])}</em></span>`:""}<span class="d"><small></small>Drawdown<em>${dd(M.ds[i][1])}</em></span>${j>=0&&M.dsb.length?`<span class="db"><small></small>Drawdown ${esc(M.rif)}<em>${dd(M.dsb[j][1])}</em></span>`:""}`;
  tip.hidden=false;const tw=tip.offsetWidth,px=X*k,sin=px+14+tw>r.width-M.R*k;tip.style.transform=`translate(${Math.round(Math.max(0,sin?px-14-tw:px+14))}px,6px)`;}
 const hMirMuovi=e=>{const sv=e.target&&e.target.closest&&e.target.closest(".phg-s");if(!sv){if(e.pointerType!="touch"||e.type=="pointerdown")hMirVia();return;}
  hMirEv={clientX:e.clientX};if(!hMirRaf)hMirRaf=requestAnimationFrame(hMirino);};
 if(!el._mirino){el._mirino=1;el.addEventListener("pointermove",hMirMuovi);el.addEventListener("pointerdown",hMirMuovi);el.addEventListener("pointerleave",e=>{if(e.pointerType!="touch")hMirVia();});
  document.addEventListener("pointerdown",e=>{if(!(e.target&&e.target.closest&&e.target.closest(".phg-s,.np-g")))hMirVia();},true);}
 // v9.307 (Ya, 09/12/2026: "1 anno, 5 anni, tutto... mi confonde, non so quali percentuali") TUTTA LA TESTATA SEGUE IL
 //   PERIODO SCELTO: il selettore sta in alto, poi capitale -> valore finale con la % del periodo, la riga "investiti il ..."
 //   e i 4 numeri (rendimento annuo, drawdown, volatilita', mesi positivi) sullo stesso periodo, col riferimento accanto.
 //   "Tutto" usa le statistiche del backend (con la verifica fuori campione); gli altri periodi si calcolano dalla curva
 //   in euro del sito (stessi costi). Tolta la riga "Ultimi 12 mesi": e' il periodo "1 anno".
 function hStat(p,k){const dal=hDal(p,k),c=hPunti(p,k,dal);if(c.length<3)return null;
  // anni del periodo: 1 e 5 esatti per "1 anno" e "5 anni" (la curva e' settimanale: 52 settimane non sono 1,00 anni
  //   e il rendimento annuo uscirebbe diverso dalla % del periodo), reali per "Dal 2016"
  const f=((p.periodi||{})[k]||{}).f||c[c.length-1][1]/c[0][1],anni=k=="1a"?1:k=="5a"?5:(new Date(c[c.length-1][0])-new Date(c[0][0]))/315576e5;
  const dd=a=>{let mx=-1/0,m=0;a.forEach(x=>{mx=Math.max(mx,x[1]);m=Math.min(m,x[1]/mx-1);});return m*100;};
  const vol=a=>{const r=[];for(let i=1;i<a.length;i++)r.push(Math.log(a[i][1]/a[i-1][1]));if(r.length<4)return null;
   const gg=(new Date(a[a.length-1][0])-new Date(a[0][0]))/864e5/r.length,mu=r.reduce((s,x)=>s+x,0)/r.length;
   return Math.sqrt(r.reduce((s,x)=>s+(x-mu)**2,0)/(r.length-1)*365.25/gg)*100;};
  const mesi=a=>{const fm={};a.forEach(x=>{fm[x[0].slice(0,7)]=x[1];});const v=Object.values(fm),m0=a[0][0].slice(0,7);let n=0,pos=0;if(a.filter(x=>x[0].slice(0,7)==m0).length>1){n++;if(v[0]>a[0][1])pos++;}   // v9.797 conta anche il primo mese, dal primo valore (come portafogli.statistiche)
   for(let i=1;i<v.length;i++){n++;if(v[i]>v[i-1])pos++;}return n?{n,pos:Math.round(pos/n*100)}:null;};
  const b=hPunti(rifP(p),k,dal);
  // v9.838 drawdown e volatilita' del periodo arrivano dal motore, sulle chiusure giornaliere (rischio_periodi): la curva ha un punto
  //   a settimana e non vede i minimi a meta' settimana. Il calcolo sulla curva resta solo se il file e' di una versione precedente.
  const g=(p.periodi||{})[k]||{},gb=(rifP(p).periodi||{})[k]||{};
  return {f,r:(f-1)*100,da:c[0][0],anni,cagr:(Math.pow(f,1/Math.max(anni,.01))-1)*100,dd:g.dd!=null?g.dd:dd(c),ddDa:g.da,ddA:g.a,vol:g.vol!=null?g.vol:vol(c),m:mesi(c),
   bdd:gb.dd!=null?gb.dd:b.length>2?dd(b):null,bvol:gb.vol!=null?gb.vol:b.length>4?vol(b):null};}
 // dicitura del periodo: "in 5 anni", "dal 2016", "dal 2006"
 const hPerTxt=(k,S,anno)=>k=="1a"?"in 1 anno":k=="5a"?"in 5 anni":k=="oos"?"dal "+String(P.oos_dal||"").slice(0,4):"dal "+anno;
 function hNum(p,t,anno){const S=hStat(p,hPer),tutto=hPer=="tutto"||!S,RN=rifP(p).corto||"Riferimento",RB=((rifP(p).stat||{}).totale)||{};
  const cagr=tutto?t.cagr:S.cagr,dd=tutto?t.maxdd:S.dd,vo=tutto?t.vol:S.vol,mp=tutto?t.mesi_pos:(S.m||{}).pos;
  const bdd=tutto?RB.maxdd:S.bdd,bvo=tutto?RB.vol:S.bvol,per=hPerTxt(hPer,S,anno);
  return `<div class="phnum"><div><em>Rendimento annuo</em><b class="${cagr>=0?"up":"down"}">${pc(cagr)}</b><span>media ${per}${tutto?oosT(p):""}</span></div>
    <div><em>Max drawdown</em><b class="down">${pc(dd)}</b><span>${bdd!=null?esc(RN)+": "+pc(bdd):"dal picco al minimo"}</span></div>
    <div><em>Volatilit&agrave;</em><b>${vo!=null?fx(vo,1)+"%":"—"}</b><span>l'anno${bvo!=null?" &middot; "+esc(RN)+": "+fx(bvo,1)+"%":""}</span></div>
    <div><em>Mesi positivi</em><b>${mp!=null?mp+"%":"—"}</b><span>${tutto?"su tutti i mesi":"su "+S.m.n+" mesi"}</span></div></div>`;}
 // valore finale, % e riga sotto per il periodo scelto
 function hFin(p,t,anno){const S=hStat(p,hPer),tutto=hPer=="tutto"||!S;
  const te=p.stat_eur&&p.stat_eur.totale,ftu=te&&te.totale!=null?1+te.totale/100:t.totale!=null?1+t.totale/100:null;
  const f=tutto?ftu:S.f,r=f!=null?(f-1)*100:null;
  return {f,r,per:hPerTxt(hPer,S,anno),riga:tutto?`investiti nel ${anno}`:`investiti il ${gg(S.da)}`};}
 function hTesta(p,t,finale,anno){const g=hGraf(p),cf=p.cfr_sp,co=p.corrente,SP=((P.sp500||{}).stat||{}).totale||{},
  RB=((rifP(p).stat||{}).totale)||{},RN=rifP(p).corto||"Riferimento";
  const zz=v=>v==null?v:(Math.abs(v)<0.05?0:v),MES=x=>x?x[0].toUpperCase()+x.slice(1):"",m=p.mese;
  // v9.253 (Ya, 05/12/2026: "i 10.000 euro di partenza personalizzabili, e il profitto finale sul capitale inserito")
  //   primo numero = campo del capitale (minimo CAP_MIN, salvato nel browser come prima); valore finale = capitale x
  //   fattore della curva in euro dall'inizio (finale/10.000: stessa crescita composta, nessun arrotondamento intermedio)
  const F=hFin(p,t,anno);
  return `<div class="phper" role="tablist" aria-label="Periodo">${HPER.map(([k,n])=>`<button type="button" role="tab" data-hp="${k}" aria-selected="${hPer==k}" class="${hPer==k?"on":""}">${n}</button>`).join("")}</div>
   <div class="phbig"><b><label class="pcap phcap" title="Il tuo capitale"><input type="text" inputmode="numeric" value="${mil(capitale)}" aria-label="Il tuo capitale in euro"><span>€</span><svg class="phcap-ed" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/></svg><em class="phcap-t" aria-hidden="true">Il tuo capitale</em></label><span class="pcap-min" hidden>Minimo ${eur(CAP_MIN)}</span> <span aria-hidden="true">&rarr;</span> <span class="phfin" data-f="${F.f??""}">${F.f!=null?eur(capitale*F.f):"—"}</span></b>${F.r!=null?`<em class="phpct ${F.r>=0?"up":"down"}">${pc(F.r,F.r>=100?0:1)} <small>${F.per}</small></em>`:""}</div>
   <div class="phbs"><span class="phcap-s">${eur(capitale)}</span> <span class="phbs-r">${F.riga}</span> seguendo il portafoglio, ribilanciato ogni mese</div>
   <div class="phg">${g.svg}</div>
   <div class="phg-leg"><span><i class="lp"></i>${esc(p.nome)}</span>${(rifP(p).curva||[]).length?`<span><i class="lb"></i>${esc(rifP(p).corto||rifP(p).nome||"Riferimento")}${rifP(p).nome&&rifP(p).corto?` (${esc(rifP(p).nome)})`:""}</span>`:""}</div>
   ${hNum(p,t,anno)}
   ${/* v9.558 tolta la riga "mese in corso": doppione della card "Andamento portafoglio" */""}`;}
 function hLega(p){el.querySelectorAll(".phper [data-hp]").forEach(b=>b.onclick=()=>{hPer=b.dataset.hp;
   el.querySelectorAll(".phper [data-hp]").forEach(x=>{const on=x.dataset.hp==hPer;x.classList.toggle("on",on);x.setAttribute("aria-selected",on);});
   const g=hGraf(p),box=el.querySelector(".phg");if(box)box.innerHTML=g.svg;
   const t=p.stat.totale||{},anno=(t.dal||"").slice(0,4),F=hFin(p,t,anno),fin=el.querySelector(".phfin"),pe=el.querySelector(".phpct"),
    rg=el.querySelector(".phbs-r"),nu=el.querySelector(".phnum");
   if(fin){fin.dataset.f=F.f??"";fin.textContent=F.f!=null?eur(capitale*F.f):"—";}
   if(pe&&F.r!=null){pe.className="phpct "+(F.r>=0?"up":"down");pe.innerHTML=`${pc(F.r,F.r>=100?0:1)} <small>${F.per}</small>`;}
   const dm=el.querySelector(".np-ddm"),St=hStat(p,hPer);if(dm){const vd=hPer=="tutto"||!St?t.maxdd:St.dd;dm.textContent=npPc(vd);dm.className="np-ddm "+npCl(vd);const dq=el.querySelector(".np-ddq");if(dq)dq.textContent=npQuandoDD(p,St,t);}   // v9.592 drawdown del periodo scelto
   if(rg)rg.textContent=F.riga;if(nu)nu.outerHTML=hNum(p,t,anno);});
  const m=el.querySelector("[data-vai-mese]");if(m)m.onclick=()=>{const c=el.querySelector(".pmc");if(c)c.scrollIntoView({behavior:"smooth",block:"start"});};
  // il grafico si ridisegna alla larghezza vera del riquadro: primo disegno, scheda aperta dopo (prima era nascosta e
  //   misurava 0: v9.253, Ya "all'ingresso il grafico e' stretto, si sistema solo cambiando periodo"), finestra o telefono girato
  const box=el.querySelector(".phg");if(!box)return;hP=p;
  const giusta=()=>{if(!box.isConnected||!box.clientWidth)return;const sv=box.querySelector("svg");if(!sv||Math.abs(+sv.getAttribute("width")-box.clientWidth)>8)box.innerHTML=hGraf(hP).svg;};
  giusta();if(window.ResizeObserver){if(hRO)hRO.disconnect();hRO=new ResizeObserver(()=>giusta());hRO.observe(box);}}
 let hRO=null,hP=null;
 function hero(p){const t=p.stat.totale||{},rk=RISK[p.id]||["",""];
  const cl={};p.composizione.forEach(c=>{cl[c.classe]=(cl[c.classe]||0)+c.peso;});
  // v7.41 QUOTA DI RISCHIO per classe (p.rischio_quote dal backend: quanto rischio porta ogni mercato, somma 100).
  //   Accanto al peso: "rischio X%" e una barra sottile sotto quella del peso. Senza dati la riga resta com'era.
  const RQ=p.rischio_quote,rk_cl={};if(RQ&&RQ.quote)p.composizione.forEach(c=>{rk_cl[c.classe]=(rk_cl[c.classe]||0)+(RQ.quote[c.k]||0);});
  const azR=RQ?Math.round((rk_cl["azioni"]||0)+(rk_cl["azioni singole"]||0)):null,azP=Math.round((cl["azioni"]||0)+(cl["azioni singole"]||0));
  const rkTag=k=>{if(!RQ)return "";const v=Math.round(rk_cl[k]||0);return `<em class="phrk${v>=cl[k]+5?" su":""}" title="Quota del rischio del portafoglio portata da questa classe">rischio ${v}%</em>`;};
  const rkBar=k=>RQ?`<u><s style="width:${Math.max(0,Math.min(100,rk_cl[k]||0))}%"></s></u>`:"";
  // v7.57 TRE NUMERI DI RISCHIO al posto della frase: volatilita', mese difficile (1 su 20, in % e in euro sul
  //   capitale scritto dall'utente), rischio dal cambio. Spiegazioni solo nel fumetto (i). Dati: p.rischio_quote.
  const mEur=RQ&&RQ.mese95!=null?eur(Math.round(capitale*RQ.mese95/100)):null;
  // v9.249 la volatilita' sta nei numeri della testata (stesso periodo dell'S&P 500): qui niente doppione
  const rkNota=RQ?`<div class="phrk3">
    ${RQ.mese95!=null?`<div><em>Mese difficile</em><b class="${RQ.mese95<0?"down":""}">${pc(RQ.mese95)}</b><span>${mEur} &middot; 1 mese su 20</span>${RQ.es95!=null&&RQ.es95<RQ.mese95?`<span>peggiori <i class="down">${pc(RQ.es95)}</i></span>`:""}</div>`:""}
    ${RQ.cambio!=null?`<div><em>Rischio dal cambio</em><b>${RQ.cambio}%</b><span>euro / dollaro</span></div>`:""}
    <details class="info"><summary title="Come leggere" aria-label="Come leggere">i</summary><div>Le azioni sono il ${azP}% del capitale e il ${azR}% del rischio (ultimi ${RQ.giorni} giorni).${RQ.mese95!=null?`<br><b>Mese difficile</b>: 1 mese su 20 chiude peggio di ${pc(RQ.mese95)} (${mEur}), calcolo sugli ultimi 3 anni.${RQ.es95!=null?` <b>Peggiori</b>: media dei mesi oltre la soglia, ${pc(RQ.es95)}.`:""}`:""}${RQ.cambio!=null?`<br><b>Rischio dal cambio</b>: quota delle oscillazioni dovuta al dollaro (ultimi ${RQ.giorni} giorni); sotto zero = il dollaro le riduce. Gli ETF quotati in euro seguono comunque il dollaro: lo toglie solo una classe «EUR Hedged».`:""}</div></details></div>`:"";
  const te=p.stat_eur&&p.stat_eur.totale,finale=te&&te.totale!=null?10000*(1+te.totale/100):t.totale!=null?10000*(1+t.totale/100):null   /* v6.57: 10.000 EURO -> si usa la curva in euro */,anno=(t.dal||"").slice(0,4);
  return `<div class="card phero"><div class="phtesta"><h3>${esc(p.nome)}${infoProfilo(p,t)}</h3><div class="phazioni"><span class="prisk ${rk[1]}">Rischio ${rk[0].toLowerCase()}</span>${PREM&&window.ebPdf?ebPdf.bottone():""}</div></div>
   <div class="phk"><b>Dal ${anno}, con le stesse regole</b><span>costi inclusi</span></div>
   ${hTesta(p,t,finale,anno)}
   ${/* v9.558 tolte le barre "Composizione del mese": gli stessi pesi sono in "Cosa comprare e quanto", dove ora sta anche la quota di rischio */""}${PREM?`<div class="phcomp phsolo">${rkNota}</div>`:ebBlocco("Composizione e rischio del mese","Pesi di ogni mercato, volatilità e mese difficile.",{cls:"phlk"})}
   ${/* v7.35 tolto il riquadro "Le 5 azioni del mese": doppione (i titoli sono gia' nelle righe del portafoglio e in
       Acquisto diretto, con quote e importi) e rumore nella card principale */""}
</div>`;}

 // --- v6.78 PDF DEL PORTAFOGLIO (generatore in 01b_pdf.js): gli stessi dati della pagina su un foglio chiaro, pensato
 //     per la stampa. Pagina 1: rischio, numeri chiave, composizione (ciambella + classi) e righe del portafoglio con
 //     strumento, ISIN, peso e importo sul capitale scritto dall'utente (azioni scelte comprese, con ISIN). Poi: curva del
 //     capitale (periodo scelto nella pagina), risultati per periodo, rischio del mese, ultime rotazioni.
 const COLP={azioni:"#3b7de0","azioni singole":"#1a9e93",obbligazioni:"#12a874",metalli:"#c98a14","materie prime":"#e0820f",crypto:"#9b59d0",liquidita:"#8793a6"};
 const txt=s=>String(s==null?"":s).replace(/&middot;/g,"·").replace(/&amp;/g,"&").replace(/&[a-z]+;/g,"").replace(/<[^>]+>/g,"");
 const motivo=c=>c.k=="CASH"?"Liquidità fissa del profilo + pesi dei mercati in pausa."
  :c.k=="AZ"?`Filtro di mercato: S&P 500 ${su200(c.trend)}.`
  :`Prezzo ${su200(c.trend)} · volatilità ${fx(c.vol,0)}% · COT ${c.score!=null?sg(c.score,0):"n/d"} (informativo)`;
 async function pdfPort(){const E=window.ebPdf;if(!E)return;const p=P.profili.find(x=>x.id==sel),C=E.C;
  const az=p.composizione.find(c=>c.k=="AZ"),reg=!!(az&&az.titoli&&az.titoli.length),lista=az?((reg?az.titoli:(az.anteprima||{}).titoli)||[]):[];
  // ISIN delle azioni scelte: stessi file della pagina; massimo 5 secondi di attesa, poi il PDF esce comunque
  const isin={};await Promise.race([Promise.all(lista.map(x=>isinDi(x.t).then(v=>{isin[x.t]=v;}))),new Promise(r=>setTimeout(r,5000))]);
  const d=E.Doc();d.pagina();const {M,PW}=d,LW=PW-2*M,T="Portafoglio "+p.nome,mese=MESI[+P.rotazione.slice(5,7)-1];
  const t=p.stat.totale||{},rk=RISK[p.id]||["",""],anno=(t.dal||"").slice(0,4),nM=p.composizione.filter(c=>c.k!="CASH").length;
  let y=E.testata(d,T,`Rotazione del ${gg(P.rotazione)} · prossimo ribilanciamento ${gg(P.prossima)} · importi calcolati su ${eur(capitale)}`);
  // rischio del profilo (etichetta colorata) e descrizione
  const rc={r1:C.up,r2:C.warn,r3:C.down}[rk[1]]||C.mute,rt="Rischio "+rk[0].toLowerCase(),rw=d.larghezza(rt,9,true)+22;
  d.rett(M,y-12,rw,18,{f:E.chiaro(rc,.12),s:rc,r:9});d.testo(M+rw/2,y+1,rt,{s:9,b:true,c:rc,a:"c"});
  y+=22;y+=d.paragrafo(M,y,txt(p.descr),LW,{s:9.5})+6;
  // v9.797 la descrizione dice che cosa il profilo PUO' tenere; questa riga dice che cosa tiene adesso, e perche' (regola dei 200 giorni)
  {const liq=p.composizione.find(c=>c.k=="CASH"),att=p.composizione.filter(c=>c.k!="CASH"&&c.peso>0).sort((a,b)=>b.peso-a.peso),en=EB_LANG=="en",tr=x=>window.ebTr?ebTr(x):x,aa=P.rotazione.slice(0,4),l=liq?fx(liq.peso,1)+"%":"0%",nomi=att.map(c=>`${tr(txt(c.nome))} ${fx(c.peso,1)}%`).join(", ");
   y+=d.paragrafo(M,y,en?`In ${new Date(P.rotazione+"T12:00:00Z").toLocaleDateString("en-GB",{month:"long"})} ${aa} cash is at ${l}${nomi?`, the rest is in ${nomi}`:""}. 200-day rule: a market enters only when its price is above its 200-day average; otherwise its share stays in cash until the next rotation.`:`A ${mese.toLowerCase()} ${aa} la liquidità è al ${l}${nomi?`, il resto in ${nomi}`:""}. Regola dei 200 giorni: un mercato entra solo se il prezzo è sopra la sua media a 200 giorni; altrimenti la sua quota resta in liquidità fino alla rotazione successiva.`,LW,{s:9.5,b:true})+6;}
  // v9.257 (Ya, 05/12/2026: "nel PDF voglio vedere la bellezza del grafico, stesse metriche: monitoro mese per mese")
  //   la testata del PDF e' la stessa della pagina: capitale -> valore di oggi, grafico in euro con il riferimento
  //   (periodo scelto nella pagina: 1 anno, 5 anni, dal 2016, tutto), 4 numeri con l'S&P 500, ultimi 12 mesi, mese in corso.
  const te=p.stat_eur&&p.stat_eur.totale,fin=te&&te.totale!=null?10000*(1+te.totale/100):t.totale!=null?10000*(1+t.totale/100):null;
  const SPt=((P.sp500||{}).stat||{}).totale||{},cf=p.cfr_sp,co=p.corrente,mz=p.mese;
  {const a1=eur(capitale),a2=fin!=null?eur(capitale*fin/10000):"n/d";y+=8;
   d.testo(M,y+20,a1,{s:24,b:true});const w1=d.larghezza(a1,24,true);{const fx0=M+w1+10,fy=y+12;d.linea(fx0,fy,fx0+16,fy,{c:C.mute,lw:1.8});d.poli([[fx0+13,fy-5],[fx0+20,fy],[fx0+13,fy+5]],{f:C.mute});}   // v9.674 freccia disegnata (prima due caratteri: trattino e maggiore)
   d.testo(M+w1+38,y+20,a2,{s:24,b:true,c:C.up});y+=34;
   d.testo(M,y,`${a1} investiti nel ${anno} seguendo il portafoglio, ribilanciato ogni mese`,{s:8.8,c:C.mute});y+=14;}
  // grafico in euro: portafoglio (turchese, area) e riferimento (grigio tratteggiato), scala logaritmica, valori a destra
  {const dal=hDal(p,hPer),pts=hPunti(p,hPer,dal),bn=hPunti(rifP(p),hPer,dal);
   if(pts.length>1){const perN=(HPER.find(x=>x[0]==hPer)||["",""])[1],gx=M,gw=LW-58,gy=y+18,gh=170,passo=q=>q.filter((_,i)=>i%Math.max(1,Math.ceil(q.length/600))==0||i==q.length-1);
    const b0=pts[0][1],bb0=bn.length?bn[0][1]:1,sv=passo(pts).map(x=>[x[0],x[1]/b0*capitale]),sb=passo(bn).map(x=>[x[0],x[1]/bb0*capitale]);
    const t0=+new Date(sv[0][0]),t1=+new Date(sv[sv.length-1][0]),tutti=sv.concat(sb).map(x=>x[1]),lo=Math.log(Math.min(...tutti)*.98),hi=Math.log(Math.max(...tutti)*1.02);
    const X=q=>gx+(+new Date(q)-t0)/(t1-t0||1)*gw,Y=v=>gy+(hi-Math.log(v))/(hi-lo||1)*gh,rP=(sv[sv.length-1][1]/capitale-1)*100;
    d.testo(M,y+6,"Periodo: "+perN,{s:8.5,b:true});if(hPer!="tutto")d.testo(PW-M,y+6,`${rP>=0?"+":""}${fx(rP,1)}% dal ${gg(sv[0][0])}`,{s:8.5,b:true,c:rP>=0?C.up:C.down,a:"r"});
    [Math.exp(hi),Math.exp((hi+lo)/2),Math.exp(lo)].forEach(v=>{d.linea(gx,Y(v),gx+gw,Y(v),{c:"#e6ebf2",lw:.5});d.testo(gx+gw+6,Y(v)+2.5,mil(v)+" €",{s:6.8,c:C.mute});});
    d.poli(sv.map(x=>[X(x[0]),Y(x[1])]).concat([[X(sv[sv.length-1][0]),gy+gh],[X(sv[0][0]),gy+gh]]),{f:"#e3f4f2"});
    if(sb.length>1)d.poli(sb.map(x=>[X(x[0]),Y(x[1])]),{s:"#8793a6",lw:1,tratt:[3,2]});
    d.poli(sv.map(x=>[X(x[0]),Y(x[1])]),{s:C.acc,lw:1.6});d.linea(gx,gy+gh,gx+gw,gy+gh,{c:"#c3ccd8",lw:.6});
    const ny=(t1-t0)/315576e5;let ult=-99;sv.forEach((x,i)=>{if(!i)return;const k=ny<=1.2?x[0].slice(0,7):x[0].slice(0,4),kp=ny<=1.2?sv[i-1][0].slice(0,7):sv[i-1][0].slice(0,4);if(k==kp)return;
     const xx=X(x[0]);if(xx-ult<40||xx>gx+gw-16)return;ult=xx;d.testo(xx,gy+gh+11,ny<=1.2?MESI[+x[0].slice(5,7)-1].slice(0,3):x[0].slice(0,4),{s:6.8,c:C.mute,a:"c"});});
    y=gy+gh+24;let lx=M;const leg=(col,et,tr)=>{d.linea(lx,y-3,lx+18,y-3,{c:col,lw:tr?1:2,tratt:tr?[3,2]:null});lx+=24;lx+=d.testo(lx,y,et,{s:8,c:C.mute})+18;};
    leg(C.acc,p.nome);if(sb.length>1)leg("#8793a6",rifP(p).corto||rifP(p).nome||"Riferimento",true);y+=10;}}
  // quattro numeri come nella pagina (con l'S&P 500 accanto)
  const K=[["Rendimento annuo",pc(t.cagr),"media dal "+anno,C.up],["Max drawdown",pc(t.maxdd),SPt.maxdd!=null?"S&P 500: "+pc(SPt.maxdd):"dal picco al minimo",C.down],
   ["Volatilità",t.vol!=null?fx(t.vol,1)+"%":"n/d","l'anno"+(SPt.vol!=null?" · S&P 500: "+fx(SPt.vol,1)+"%":""),C.ink],["Mesi positivi",(t.mesi_pos??"n/d")+"%","su tutti i mesi",C.ink]];
  const bw=(LW-24)/4;K.forEach((k,i)=>{const x=M+i*(bw+8);d.rett(x,y,bw,56,{f:C.soft,r:7});
   d.testo(x+11,y+16,k[0],{s:7.8,c:C.mute});d.testo(x+11,y+36,k[1],{s:15,b:true,c:k[3]});d.testo(x+11,y+48,d.taglia(k[2],bw-16,7.2),{s:7.2,c:C.mute});});
  y+=56;
  // ultimi 12 mesi e mese in corso (una riga ciascuno)
  if(cf&&cf.port&&cf.sp){y+=16;d.testo(M,y,"Ultimi 12 mesi",{s:8.5,b:true});let lx=M+86;
   const pz=(et,v,col)=>{lx+=d.testo(lx,y,et,{s:8.5,c:C.mute})+4;lx+=d.testo(lx,y,v,{s:8.5,b:true,c:col})+12;};
   pz(p.nome,pc(cf.port.r),cf.port.r>=0?C.up:C.down);pz("drawdown",pc(cf.port.dd),C.down);pz("S&P 500",pc(cf.sp.r),cf.sp.r>=0?C.up:C.down);pz("drawdown",pc(cf.sp.dd),C.down);}
  if(co&&!co.attesa&&co.r!=null){y+=14;const MES=x=>x?x[0].toUpperCase()+x.slice(1):"";
   d.testo(M,y,MES(co.mese)+" in corso",{s:8.5,b:true});let lx=M+86;lx+=d.testo(lx,y,pc(co.r),{s:8.5,b:true,c:co.r>=0?C.up:C.down})+12;
   if(mz&&mz.media!=null)d.testo(lx,y,`media di ${mz.mese||co.mese} negli anni passati: ${pc(mz.media)}`,{s:8.5,c:C.mute});}
  // v6.87: stessa misura prudente della pagina (euro, acquisto alla chiusura del giorno di rotazione, azioni scelte = S&P 500)
  {const sel=p.stat_sel&&p.stat_sel.totale,usd=p.stat_usd&&p.stat_usd.totale;y+=16;
   d.testo(M,y,`${p.valuta=="EUR"?"In euro":"In dollari"} · oltre la liquidità ${t.oltre_liq!=null?pc(t.oltre_liq):"n/d"} l'anno · Calmar ${t.calmar!=null?fx(t.calmar,2):"n/d"} · recupero ${t.recupero_mesi!=null?t.recupero_mesi+" mesi":"in corso"}`,{s:8.5,c:C.mute});
   y+=12;y+=d.paragrafo(M,y,`Numeri prudenti: acquisto alla chiusura del giorno di rotazione, costi inclusi, azioni scelte contate come l'S&P 500 (lo storico usa i titoli di oggi).${sel?` Con la selezione vera: ${pc(sel.cagr)} l'anno.`:""}${usd?` In dollari: ${pc(usd.cagr)} l'anno.`:""}`,LW,{s:7.8,c:C.mute});}
  // v9.674 (revisione dei PDF) DAL VIVO al posto della ciambella della composizione: i pesi per classe sono gia'
  //   nella tabella "Portafoglio di <mese>" (riga di ogni classe), mentre nel PDF mancava la card "Dal vivo" della pagina:
  //   rendimento registrato dal giorno di avvio contro l'S&P 500, le due linee, il drawdown e il confronto con il Simulato.
  //   Stessi dati e stesse funzioni della pagina (npSerie, npDD, npVerdetto): nessun calcolo nuovo. Senza registro non esce.
  {const S=npSerie(p.id);if(S&&S.p.length>1){const u=a=>a[a.length-1],V=npVerdetto(p,S.d[0]),dp=npDD(S.p),ds=npDD(S.sp),sg=v=>(v>=0?"+":"\u2212")+fx(Math.abs(v),1)+"%";
    y=d.serve(y,190,T);y=E.sezione(d,y+30,"Dal vivo",`rotazioni registrate dal ${gg(S.d[0])} al ${gg(u(S.d))}`);
    const bw3=(LW-16)/3,KV=[[p.nome,sg(u(S.p)),u(S.p)>=0?C.up:C.down,"drawdown "+sg(Math.min(...dp))],["S&P 500",sg(u(S.sp)),u(S.sp)>=0?C.up:C.down,"drawdown "+sg(Math.min(...ds))],
     ["Rispetto al Simulato",V?{norma:"Nella norma",limite:"Vicino al limite",bassa:"Sotto la norma",fuori:"Fuori intervallo"}[V.st]:"n/d",V?{norma:C.up,limite:C.warn,bassa:C.warn,fuori:C.down}[V.st]:C.mute,
      V?(V.nd<=V.nr?`drawdown più ampio in ${V.nd} su ${V.n.toLocaleString(EB_LOC)} periodi`:`rendimento più basso in ${V.nr} su ${V.n.toLocaleString(EB_LOC)} periodi`):"registro ancora breve"]];
    KV.forEach((k,i)=>{const x=M+i*(bw3+8);d.rett(x,y,bw3,50,{f:C.soft,r:7});d.testo(x+11,y+15,k[0],{s:7.8,c:C.mute});
     d.testo(x+11,y+33,k[1],{s:i==2?11.5:15,b:true,c:k[2]});d.testo(x+11,y+44,d.taglia(k[3],bw3-18,7),{s:7,c:C.mute});});y+=62;
    const gx=M,gw=LW,gh=74,tt=S.p.concat(S.sp,[0]),lo=Math.min(...tt),hi=Math.max(...tt),X=i=>gx+i/(S.p.length-1)*gw,Y=v=>y+gh-(v-lo)/((hi-lo)||1)*gh;
    d.linea(gx,Y(0),gx+gw,Y(0),{c:"#c3ccd8",lw:.6});d.poli(S.sp.map((v,i)=>[X(i),Y(v)]),{s:"#8793a6",lw:1,tratt:[3,2]});d.poli(S.p.map((v,i)=>[X(i),Y(v)]),{s:C.acc,lw:1.6});
    y+=gh+12;let lx=M;const leg=(col,et,tr)=>{d.linea(lx,y-3,lx+18,y-3,{c:col,lw:tr?1:2,tratt:tr?[3,2]:null});lx+=24;lx+=d.testo(lx,y,et,{s:8,c:C.mute})+18;};
    leg(C.acc,p.nome);leg("#8793a6","S&P 500",true);d.testo(PW-M,y,V?`confronto con tutti i periodi di ${V.L} settimane del Simulato`:"",{s:7.5,c:C.mute,a:"r"});y+=6;}}
  // righe del portafoglio per classe: strumento UCITS da comprare con ISIN, peso e importo
  const xP=PW-M-92,xI=PW-M-8,wN=xP-60-(M+20);
  const testaTab=()=>{d.rett(M,y,LW,19,{f:C.navy,r:4});d.testo(M+10,y+12.5,"Mercato e strumento da comprare",{s:8,b:true,c:C.bianco});
   d.testo(xP,y+12.5,"Peso",{s:8,b:true,c:C.bianco,a:"r"});d.testo(xI,y+12.5,"Importo",{s:8,b:true,c:C.bianco,a:"r"});y+=23;};
  const spazio=h=>{const y0=y;y=d.serve(y,h,T);if(y<y0)testaTab();};
  y=d.serve(y,90,T);y=E.sezione(d,y+22,`Portafoglio di ${mese}`,`importi su ${eur(capitale)}`);testaTab();
  MACRO.map(g=>({n:g[0],r:p.composizione.filter(c=>g[1].includes(c.classe))})).filter(g=>g.r.length).forEach(g=>{
   spazio(60);d.rett(M,y,LW,18,{f:C.soft,r:3});d.testo(M+10,y+12.5,g.n,{s:8.5,b:true});
   d.testo(xP,y+12.5,fx(g.r.reduce((s,c)=>s+c.peso,0),1)+"%",{s:8.5,b:true,a:"r"});y+=22;
   g.r.forEach(c=>{const nota=c.k=="CASH"?notaLiq(true):c.ue&&c.ue.nota,h=40+(nota?10:0);spazio(h);
    d.cerchio(M+10,y+8.5,3.2,COLP[c.classe]||C.mute);d.testo(M+20,y+12,d.taglia(c.nome,wN,9.5,true),{s:9.5,b:true});
    d.testo(xP,y+12,fx(c.peso,1)+"%",{s:9.5,b:true,a:"r"});d.testo(xI,y+12,eur(capitale*c.peso/100),{s:9.5,a:"r"});
    const str=c.ue?`${c.ue.nome}  ·  ISIN ${c.ue.isin}`:txt(c.strumento);
    d.testo(M+20,y+24,d.taglia(str,xP-M-30,8,!!c.ue),{s:8,b:!!c.ue,c:c.ue?C.acc:C.ink});let yr=y+24;
    if(nota){yr+=10;d.testo(M+20,yr,d.taglia(txt(nota),xP-M-30,7.2),{s:7.2,c:C.mute});}
    d.testo(M+20,yr+11,d.taglia(motivo(c),xP-M-30,7.2),{s:7.2,c:C.mute});y=yr+18;
    // le azioni scelte, una per riga, con ISIN, borsa, quota e importo
    if(c.k=="AZ"){const q=lista.length?c.peso/lista.length:0;
     if(!lista.length){spazio(16);y+=d.paragrafo(M+20,y+2,`Le azioni (fino a 20) si scelgono l'ultimo giorno di borsa del mese, dopo la chiusura, ed entrano con la rotazione del ${gg(P.prossima)}.`,xP-M-30,{s:7.8,c:C.mute})+4;}
     else{if(!reg){spazio(28);y+=d.paragrafo(M+20,y+2,`Anteprima per ${MESI[+az.anteprima.mese.slice(5,7)-1]}, calcolata il ${gg(az.anteprima.al)} con i prezzi di quel giorno: la lista definitiva si fissa l'ultimo giorno di borsa ed entra il ${gg(P.prossima)}.`,xP-M-30,{s:7.8,c:C.warn})+4;}
      lista.forEach(x=>{spazio(26);const b=borsa(x.t),st=(SETT[x.s]||[x.s||""])[0];
       d.rett(M+20,y,LW-28,22,{f:"#fafbfd",s:C.line,lw:.4,r:4});
       d.testo(M+28,y+9.5,x.t,{s:8.2,b:true});d.testo(M+28+d.larghezza(x.t,8.2,true)+6,y+9.5,d.taglia(x.n+(x.sost?" (al posto di "+(x.sost_n||x.sost)+")":""),xP-M-110,8.2),{s:8.2});
       d.testo(M+28,y+18.5,[st,b[0]+(b[1]?"":" (di solito non acquistabile in Europa)"),isin[x.t]?"ISIN "+isin[x.t]:""].filter(Boolean).join("  ·  "),{s:7,c:isin[x.t]?C.acc:C.mute});
       d.testo(xP,y+14,fx(q,1)+"%",{s:8.5,b:true,a:"r"});d.testo(xI,y+14,eur(capitale*q/100),{s:8.5,a:"r"});y+=26;});}}
    d.linea(M+20,y-3,PW-M,y-3,{c:C.line,lw:.4});});});
  // esposizione al dollaro e nota sugli strumenti
  const USD=["SP500","NASDAQ","DOW","RUSSELL","US10Y","USBOND","GOLD","SILVER","PLATINUM","BTC","ETH"];
  let usd=p.composizione.filter(c=>USD.includes(c.k)).reduce((s,c)=>s+c.peso,0);if(az&&lista.length)usd+=az.peso*lista.filter(x=>borsa(x.t)[0]=="USA").length/lista.length;
  y=d.serve(y,40,T);y+=8;
  y+=d.paragrafo(M,y,`Valute: nessuna posizione diretta. Esposizione al dollaro stimata ${fx(usd,0)}% (gli strumenti UCITS in euro seguono comunque il cambio EUR/USD).`,LW,{s:8,c:C.mute});
  y+=d.paragrafo(M,y,"Strumenti UCITS / ETC / ETP acquistabili da un conto europeo: cerca l'ISIN nell'app del tuo broker.",LW,{s:8,c:C.mute});

  // v9.257 il grafico del capitale e' in alto (testata, in euro): niente doppione base 100 qui

  // risultati per periodo (come la tabella della pagina)
  const st=p.stat,R=rifP(p),bs=R.stat||{};
  const col=[["Storico",st.storico,"fino al 2015"],["Verifica",st.oos,"dal 2016"]].concat(st.live?[["Live",st.live,p.live_dal?"dal "+gg(p.live_dal):"dall'avvio"]]:[]).concat([[R.corto?"Riferimento "+R.corto:"S&P 500",bs.oos,"dal 2016"]]);
  const RIG=[["Rendimento annuo",x=>x.cagr==null?pc(x.totale)+" tot.":pc(x.cagr)],["Volatilità",x=>fx(x.vol,1)+"%"],["Max drawdown",x=>pc(x.maxdd),C.down],["Peggior mese",x=>x.peggior_mese?pc(x.peggior_mese[1]):"n/d"],["Win rate mensile",x=>(x.mesi_pos??"n/d")+"%"]];
  y=d.serve(y,185,T);y=E.sezione(d,y+26,"Risultati per periodo");   // v9.674 185 = tabella + nota (prima 150: la nota finiva sul piede)
  const c0=150,cw=(LW-c0)/col.length;d.rett(M,y,LW,28,{f:C.navy,r:4});
  col.forEach((c,i)=>{const x=M+c0+cw*i+cw-10;d.testo(x,y+12,c[0],{s:8.2,b:true,c:C.bianco,a:"r"});d.testo(x,y+22,c[2],{s:6.8,c:"#a9b8d0",a:"r"});});
  y+=28;RIG.forEach((r,j)=>{if(j%2)d.rett(M,y,LW,19,{f:C.soft});d.testo(M+10,y+13,r[0],{s:8.5});
   col.forEach((c,i)=>d.testo(M+c0+cw*i+cw-10,y+13,c[1]?r[1](c[1]):"n/d",{s:8.5,b:j==2,c:r[2]||C.ink,a:"r"}));y+=19;});
  // v8.55 (CFA, Standard III(D)): un documento che circola da solo deve dire quali risultati sono simulati
  y+=8;y+=d.paragrafo(M,y,"Storico e Verifica sono risultati simulati: il modello applicato ai prezzi reali di quegli anni, con costi e cambi. Live = rotazioni registrate in tempo reale"+(p.live_dal?" dal "+gg(p.live_dal):"")+". "+(R.corto?"Riferimento "+R.corto+" = stessa quota di azioni del profilo in azioni mondiali e Treasury 10 anni. ":"")+"Risultati passati, non indicativi di quelli futuri.",LW,{s:7.5,c:C.mute});

  // rischio del mese della rotazione: termometro del drawdown, anno per anno, numeri chiave, stagionalita'
  const m=p.mese;if(m&&m.anni&&m.anni.length){
   const peg=m.anni.reduce((q,x)=>x.dd<q.dd?x:q,m.anni[0]),lim=-p.dd_rif,oltre=m.dd_max<lim,s0=p.stat.totale||{},o0=p.stat.oos||{},ddTot=Math.min(s0.maxdd??0,o0.maxdd??0);
   y=d.serve(y,330,T);y=E.sezione(d,y+28,"Rischio di "+m.mese,`questa composizione tenuta in ogni ${m.mese} dal ${m.anni[0].a} (${m.n} anni)`);
   d.testo(M,y+4,"Drawdown peggiore di "+m.mese,{s:8.5,b:true});
   d.testo(PW-M,y+4,oltre?`Oltre il limite di ${fx(Math.abs(m.dd_max-lim),1)} punti`:"Dentro il limite del profilo",{s:8.5,b:true,c:oltre?C.down:C.up,a:"r"});
   const fondo=Math.min(m.dd_max,lim)*1.18,pos=v=>M+LW*v/fondo;y+=24;
   d.rett(M,y,LW,10,{f:C.soft,r:5});d.rett(M,y,pos(m.dd_max)-M,10,{f:C.down,r:5});
   d.linea(pos(lim),y-4,pos(lim),y+14,{c:C.ink,lw:1.4});d.testo(pos(lim),y-7,"limite "+pc(lim,0),{s:7,c:C.ink,a:"c"});
   d.testo(M,y+22,"0%",{s:7,c:C.mute});d.testo(pos(m.dd_max),y+22,pc(m.dd_max),{s:7,b:true,c:C.down,a:"c"});y+=34;
   y+=d.paragrafo(M,y,`Peggior caso: ${m.mese} ${peg.a}. Con 10.000 € il conto sarebbe sceso fino a ${eur(10000*(1+m.dd_max/100))} durante il mese.`,LW,{s:8.5,c:C.mute})+6;
   // anno per anno: una riga per decennio, verde = guadagno, rosso = perdita (piu' intenso = piu' grande)
   const per={};m.anni.forEach(x=>per[x.a]=x);const d0=Math.floor(m.anni[0].a/10)*10,d1=Math.floor(m.anni[m.anni.length-1].a/10)*10,cw2=(LW-58)/10;
   for(let dc=d0;dc<=d1;dc+=10){y=d.serve(y,30,T);d.testo(M,y+16,dc==1990?"anni '90":"anni "+dc,{s:7.5,c:C.mute});
    for(let a2=dc;a2<dc+10;a2++){const x=per[a2],xc=M+58+(a2-dc)*cw2;if(!x)continue;const tt=Math.min(1,Math.abs(x.r)/5);
     d.rett(xc+1.5,y,cw2-3,26,{f:E.chiaro(x.r<0?"#e0524c":"#2bb383",.14+.7*tt),r:4,s:x.a==peg.a?C.ink:null,lw:1});
     d.testo(xc+cw2/2,y+10,String(a2),{s:6.5,c:C.mute,a:"c"});d.testo(xc+cw2/2,y+21,pc(x.r),{s:7.8,b:true,a:"c"});}
    y+=30;}
   const wr=Math.round(100*m.positivi/m.n),Mz=m.mese[0].toUpperCase()+m.mese.slice(1);
   const K2=[["Peggior "+m.mese,pc(m.peggiore[1]),String(m.peggiore[0]),C.down],[Mz+" medio",pc(m.media),"su "+m.n+" anni",m.media>=0?C.up:C.down],["Anni positivi",`${m.positivi} su ${m.n}`,"win rate "+wr+"%",C.ink]];
   // v9.76 (Ya: "niente doppioni") tolto "Max drawdown storico": e' gia' tra i quattro numeri in alto del PDF
   const bw3=(LW-16)/3;y=d.serve(y,62,T);y+=6;K2.forEach((k,i)=>{const x=M+i*(bw3+8);d.rett(x,y,bw3,50,{f:C.soft,r:7});
    d.testo(x+11,y+15,k[0],{s:7.6,c:C.mute});d.testo(x+11,y+32,k[1],{s:13,b:true,c:k[3]});d.testo(x+11,y+43,k[2],{s:7,c:C.mute});});y+=50;
   if(m.mercati&&m.mercati.length){y=d.serve(y,40,T);d.testo(M,y+22,`Stagionalità di ${m.mese} per mercato (informativa)`,{s:8.5,b:true});y+=30;
    m.mercati.forEach(x=>{y=d.serve(y,16,T);d.testo(M,y+9,d.taglia(nomeK(x.k),170,8),{s:8});const bx=M+180,bl=LW-300,w=Math.min(1,Math.abs(x.media)/12.5)*bl/2;
     d.rett(bx,y+3,bl,6,{f:C.soft,r:3});d.linea(bx+bl/2,y+1,bx+bl/2,y+11,{c:"#c3ccd8",lw:.5});
     d.rett(x.media>=0?bx+bl/2:bx+bl/2-w,y+3,Math.max(1,w),6,{f:x.media>=0?C.up:C.down,r:3});
     d.testo(PW-M-60,y+9,pc(x.media),{s:8,b:true,c:x.media>=0?C.up:C.down,a:"r"});d.testo(PW-M,y+9,x.pos+"% positivi",{s:7.5,c:C.mute,a:"r"});y+=16;});}}

  // ultime rotazioni: entrati / usciti / rimasti e risultato del mese chiuso
  if(p.rotazioni&&p.rotazioni.length){const perMese={};(p.mesi_chiusi||[]).forEach(q=>perMese[q.mese]=q);
   y=d.serve(y,80,T);y=E.sezione(d,y+28,"Ultime rotazioni","+ entrati · − usciti · = restano");
   // v9.674 le rotazioni non aprono piu' una pagina nuova da sole: dalla terza in poi si scrivono solo se entrano nella
   //   pagina (prima l'Aggressivo finiva con una quarta pagina quasi vuota). Le prime due ci sono sempre.
   let basta=false;
   p.rotazioni.slice(0,6).forEach((r,ir)=>{const L=[];
    if(r.entrati.length)L.push(["+ "+r.entrati.map(nomeK).join(", "),C.up]);if(r.usciti.length)L.push(["− "+r.usciti.map(nomeK).join(", "),C.down]);
    if(r.tenuti.length)L.push(["= "+r.tenuti.map(nomeK).join(", "),C.ink]);if(!L.length)L.push(["tutto in liquidità",C.mute]);
    const mm=perMese[r.data.slice(0,7)],ris=r.attesa?siEsegue(r.data):mm?`${fonteMese(r.data.slice(0,7),p.id)?"Live":"Simulato"} · risultato ${pc((fonteMese(r.data.slice(0,7),p.id)||mm).r)} · drawdown ${pc((fonteMese(r.data.slice(0,7),p.id)||mm).dd)}`:(p.corrente&&!p.corrente.attesa&&p.corrente.r!=null&&r===p.rotazioni[0])?`In corso ${pc(p.corrente.r)} · drawdown ${pc(p.corrente.dd)}`:"mese in corso";
    const righe=L.flatMap(l=>d.righe(l[0],LW-70-185,8).map(t2=>[t2,l[1]])),h=Math.max(16,righe.length*11)+10;
    if(basta||(ir>=2&&y+h>d.PH-46)){basta=true;return;}
    y=d.serve(y,h,T);d.testo(M,y+10,gg(r.data),{s:8.5,b:true});righe.forEach((q,i)=>d.testo(M+70,y+10+i*11,q[0],{s:8,c:q[1]}));
    d.testo(PW-M,y+10,ris,{s:7.6,c:mm?(mm.r>=0?C.up:C.down):C.mute,a:"r",b:!!mm});if(r.liquidita)d.testo(PW-M,y+21,`liquidità ${r.liquidita}%`,{s:7,c:C.mute,a:"r"});
    y+=h;d.linea(M,y-4,PW-M,y-4,{c:C.line,lw:.4});});}
  d.salva(E.nomeFile("Portafoglio "+p.nome),T+" - EdgeValor",(n,tot)=>E.piede(d,n,tot,"Portafogli modello EdgeValor"));}

 // ridisegna mantenendo la posizione della pagina (v6.52: prima ogni tocco riportava in cima)
 // v6.58: la pagina NON deve muoversi al clic. Due cause del "salto": (1) mentre si riscrive la scheda l'altezza
 //   cala per un istante e il browser accorcia lo scorrimento; (2) html{scroll-behavior:smooth} faceva ANIMARE il
 //   ritorno (sfarfallio). Soluzione: si blocca l'altezza durante il ridisegno e si riporta il pulsante cliccato
 //   esattamente dov'era (ancora), con scorrimento istantaneo.
 function ridisegna(ancora){const a=ancora&&el.querySelector(ancora),y0=a?a.getBoundingClientRect().top:null,sy=window.scrollY;
  el.style.minHeight=el.offsetHeight+"px";disegna();
  // i sottotitoli diventano subito "(i)" chiusi (01_base.js): senza questa riga lo farebbe un attimo DOPO,
  // accorciando la pagina di ~200 px dopo il riposizionamento = il salto che si vedeva
  try{if(typeof etichetteInfo=="function")etichetteInfo(el);}catch(e){}
  const b=ancora&&el.querySelector(ancora);
  if(b&&y0!=null)window.scrollTo({top:window.scrollY+b.getBoundingClientRect().top-y0,behavior:"instant"});
  else window.scrollTo({top:sy,behavior:"instant"});
  requestAnimationFrame(()=>{el.style.minHeight="";});}

 // --- v7.33 TEST DEL PROFILO (onboarding, 3 domande). Ogni domanda decide qualcosa con i DATI del modello, niente
 //     punteggi a sensazione:
 //   D1 CAPITALE   -> versione compatta sotto P.compatto.sotto e importi in euro delle domande dopo;
 //   D2 ORIZZONTE  -> finestre storiche del simulatore (p.sim.leve["1.0"][anni]): un profilo e' compatibile se in
 //                    quella durata e' finito in perdita in non piu' del 5% dei periodi (meno di 2 anni = finestra di 1);
 //   D3 PERDITA    -> drawdown massimo storico di ogni profilo IN EURO sul capitale scritto: compatibili i profili
 //                    con un drawdown non piu' ampio di quello accettato.
 //   Profilo finale = il PIU' PRUDENTE tra i due limiti (regola MiFID). "Non accetto perdite" = solo liquidita'.
 //   Esito salvato SOLO in questo browser (localStorage "ebTest"). DEBUG: F12 -> Console -> localStorage.ebTest
 // v9.126 (Ya) orizzonte in 4 fasce; il numero e' la durata della simulazione usata (sim.leve["1.0"]: 1, 3, 5, 10 anni)
 const ORZ=[[1,"Meno di 2 anni","con la rotazione mensile potresti dover vendere in perdita"],[3,"Da 2 a 3 anni",""],[5,"Da 3 a 5 anni",""],[10,"Oltre 5 anni",""]];
 let test={passo:0};try{const t=JSON.parse(localStorage.getItem("ebTest")||"null");if(t)test=Object.assign({passo:t.esito?4:0},t);}catch(e){}
 const salvaTest=()=>{try{localStorage.setItem("ebTest",JSON.stringify(test));}catch(e){}};
 const statT=(p,cap)=>{const c=compatto(cap)&&p.compatto&&p.compatto.stat&&p.compatto.stat.totale;return c||((p.stat_eur||{}).totale)||p.stat.totale;};
 const simT=(p,anni)=>(((p.sim||{}).leve||{})["1.0"]||{})[String(anni)]||null;
 function esitoTest(){const prof=P.profili,cap=test.cap;
  if(test.tol<0)return {liq:true};
  if(test.anni<=1)return {liq:true,breve:true};      // v9.126 (Ya) meno di 2 anni: nessun portafoglio
  // limite dell'orizzonte: il profilo piu' rischioso con perdita <= 5% dei periodi in quella durata
  let lo=-1;prof.forEach((p,i)=>{const s=simT(p,test.anni);if(s&&s.perdita!=null&&s.perdita<=5)lo=i;});
  const i=Math.min(lo<0?0:lo,test.tol);
  return {p:prof[i],breve:lo<0,limite:lo<0||lo<test.tol?"orizzonte":test.tol<prof.length-1?"perdita":null};}
 function testHTML(){const prof=P.profili,cap=test.cap||capitale,nP=3;
  const info=`<details class="info"><summary title="Come funziona" aria-label="Come funziona">i</summary><div>Tre risposte confrontate con lo storico di ogni portafoglio: <b>capitale</b> (minimo ${eur(CAP_MIN)}), <b>orizzonte</b> e <b>perdita temporanea</b> che accetti. Orizzonte: profilo pi&ugrave; rischioso con risultato negativo in non oltre il 5% dei periodi di quella durata. Vale il limite pi&ugrave; prudente.</div></details>`;
  const dots=`<div class="ptest-dots" aria-hidden="true">${[1,2,3].map(n=>`<i class="${Math.max(1,test.passo)>=n?"on":""}"></i>`).join("")}</div>`;
  const testa=(t)=>`<div class="ptest-t"><span class="ptest-k" id="ptest-tit">Trova il tuo profilo</span>${test.passo<=nP?`<span class="ptest-n">${Math.max(1,test.passo)} di ${nP}</span>`:""}${info}<button type="button" class="ptest-x" data-t="chiudi" aria-label="Chiudi">&times;</button></div>${test.passo<=nP?dots:""}<h3>${t}</h3>`;
  const piede=`<div class="ptest-b">${test.passo>1&&test.passo<=nP?`<button type="button" class="ptest-ind" data-t="ind">&larr; Indietro</button>`:"<span></span>"}<button type="button" class="ptest-salta" data-t="chiudi">${test.passo>nP?"Chiudi":"Esci"}</button></div>`;
  if(test.passo<=1){const ch=[10000,15000,25000,50000];
   return `<div class="ptest">${testa("Quanto vuoi investire?")}<div class="ptest-o c4">${ch.map(v=>`<button type="button" data-cap="${v}" class="${cap==v?"on":""}">${eur(v)}</button>`).join("")}</div>
    <label class="ptest-lib">Altro importo <input type="text" inputmode="numeric" value="${ch.includes(cap)?"":mil(cap)}" placeholder="es. 30.000" aria-label="Altro importo in euro"> &euro;<button type="button" class="ptest-ok" data-t="cap">Avanti</button></label>
    <p class="ptest-min" hidden>Minimo ${eur(CAP_MIN)}</p>${piede}</div>`;}
  if(test.passo==2)
   return `<div class="ptest">${testa("Per quanto tempo puoi lasciare questi soldi investiti senza toccarli?")}<div class="ptest-o">${ORZ.map(o=>{
     const per=prof.map(p=>{const s=simT(p,o[0]);return s&&s.perdita!=null?`${esc(p.nome)} ${fx(s.perdita,0)}%`:null;}).filter(Boolean);
     return `<button type="button" data-anni="${o[0]}" class="${test.anni==o[0]?"on":""}"><b>${o[1]}</b><small>${o[2]?o[2]+" &middot; ":""}${!per.length?"":prof.every(p=>{const s=simT(p,o[0]);return s&&s.perdita===0;})?"nessun portafoglio in perdita su queste durate dal 2006":"in perdita: "+per.join(" &middot; ")}</small></button>`;}).join("")}</div>${piede}</div>`;
  if(test.passo==3){
   return `<div class="ptest">${testa(`Se il conto da ${eur(cap)} scende, fino a quale perdita temporanea resti investito senza vendere?`)}
    <div class="ptest-o">${prof.map((p,i)=>{const dd=statT(p,cap).maxdd;return `<button type="button" data-tol="${i}" class="${test.tol==i?"on":""}"><b>&minus;${eur(Math.abs(dd)/100*cap).replace(" €","")} &euro;</b><small>&minus;${fx(Math.abs(dd),1)}%: il drawdown peggiore del profilo ${esc(p.nome)}</small></button>`;}).join("")}
     <button type="button" data-tol="-1" class="${test.tol==-1?"on":""}"><b>Nessuna perdita</b><small>nessun portafoglio: i soldi restano in liquidit&agrave;</small></button></div>${piede}</div>`;}
  // RISULTATO
  const r=esitoTest();
  if(r.liq)return `<div class="ptest esito">${testa("Nessun portafoglio compatibile con le tue risposte")}<p class="ptest-p">${r.breve
   ?`Con meno di 2 anni ogni portafoglio &egrave; stato in perdita in circa 1 periodo su 8, e la rotazione mensile pu&ograve; costringere a vendere in perdita.`
   :`Tutti i portafogli hanno avuto periodi in perdita.`} Senza oscillazioni restano il conto deposito o un ETF monetario, che rende circa il tasso BCE.</p><div class="ptest-b"><button type="button" class="ptest-ind" data-t="rifai">Rifai il test</button><button type="button" class="ptest-salta" data-t="chiudi">Chiudi</button></div></div>`;
  const p=r.p,st=statT(p,cap),sm=simT(p,test.anni),orz=ORZ.find(o=>o[0]==test.anni);
  const motivo=r.breve?`Con un orizzonte sotto i 2 anni ogni profilo ha chiuso in perdita in circa 1 anno su 8: per i soldi che ti servono a breve &egrave; pi&ugrave; adatta la liquidit&agrave; (XEON).`
   :r.limite=="orizzonte"?`Deciso dall'<b>orizzonte</b>: con ${orz[1].toLowerCase()} i profili pi&ugrave; rischiosi hanno chiuso in perdita in oltre il 5% dei periodi di quella durata.`
   :r.limite=="perdita"?`Deciso dalla <b>perdita che accetti</b>: i profili pi&ugrave; rischiosi hanno avuto drawdown pi&ugrave; ampi.`:`Compatibile sia con il tuo orizzonte sia con la perdita che accetti.`;
  return `<div class="ptest esito">${testa(`Profilo compatibile con le tue risposte: <span class="ptest-pr">${esc(p.nome)}</span>`)}
   <div class="ptest-r">
    <div><small>Drawdown peggiore</small><b class="down">&minus;${fx(Math.abs(st.maxdd),1)}%</b><span>&minus;${eur(Math.abs(st.maxdd)/100*cap)} su ${eur(cap)}${st.recupero_mesi?` &middot; recuperato in ${fx(st.recupero_mesi,st.recupero_mesi%1?1:0)} mesi`:""}</span></div>
    ${sm?`<div><small>Dopo ${test.anni==1?"1 anno":test.anni+" anni"}</small><b>${eur(sm.p5*cap)}</b><span>nel 5% dei casi peggiori &middot; in perdita nel ${fx(sm.perdita,0)}% dei periodi</span></div>`:""}
    <div><small>Rendimento medio annuo</small><b class="up">${pc(st.cagr)}</b><span>dal ${String(st.dal||"").slice(0,4)}, costi inclusi</span></div></div>
   <p class="ptest-p">${motivo}${compatto(cap)?` Con ${eur(cap)} si usa la <b>versione compatta</b>.`:""}</p>${avvisoCap(p,cap)}
   <p class="ptest-edu">Esempio didattico del modello, uguale per tutti.</p>
   <div class="ptest-b"><button type="button" class="ptest-ind" data-t="rifai">Rifai il test</button><button type="button" class="ptest-usa" data-t="usa">Usa questo profilo</button></div></div>`;}
 // avviso se con quel capitale, a quote intere e ai prezzi di oggi, il conto si allontana troppo dal modello
 function avvisoCap(p,cap){const sc=piano(p,cap).scost;if(sc<=SCOST_OK)return "";
  const min=minimoCap(p),alt=P.profili.slice(0,P.profili.indexOf(p)).reverse().find(x=>piano(x,cap).scost<=SCOST_OK);
  return `<p class="ptest-avv"><b>Attenzione al capitale.</b> Con ${eur(cap)}, a quote intere e ai prezzi di oggi, il conto si discosta dal modello del <b>${fx(sc,1)}%</b>: alcune quote costano pi&ugrave; del loro peso e restano sul conto.${min?` Per replicarlo bene servono almeno <b>${eur(min)}</b>.`:""}${alt?` Con questo capitale si replica bene il profilo <b>${esc(alt.nome)}</b>.`:""}</p>`;}
 // --- v7.36 POPUP DEL TEST: si apre dal bottone nella barra in alto ("Trova il tuo profilo" / "Rifai il test"),
 //     l'utente vede solo il questionario; con "Usa questo profilo" si chiude, si sceglie il profilo e la pagina scorre
 //     alla sua card (che si illumina un attimo). Esc, clic fuori o X chiudono. La pagina sotto non scorre.
 let modale=null;
 function apriTest(nuovo){if(nuovo||!test.passo||test.passo>4||test.passo<1)test={passo:1,cap:test.cap||capitale};salvaTest();
  chiudiTest();modale=document.createElement("div");modale.className="ptmod";
  modale.innerHTML=`<div class="ptmod-box" role="dialog" aria-modal="true" aria-labelledby="ptest-tit"><div id="ptestbox">${testHTML()}</div></div>`;
  document.body.appendChild(modale);document.documentElement.classList.add("ptmod-on");
  requestAnimationFrame(()=>modale.classList.add("on"));
  modale.addEventListener("mousedown",e=>{if(e.target===modale)chiudiTest();});
  testEventi();const f=modale.querySelector(".ptest-o button,.ptest-usa");if(f)f.focus({preventScroll:true});}
 function chiudiTest(){if(!modale)return;const m=modale;modale=null;m.classList.remove("on");
  document.documentElement.classList.remove("ptmod-on");setTimeout(()=>m.remove(),220);}
 // v7.64 RESET e aggiornamento immediato della card "Il tuo profilo" (senza ricaricare la pagina)
 function resetTest(){test={passo:0};try{localStorage.removeItem("ebTest");}catch(e){}}
 function legaProfilo(){
  {const b=el.querySelector(".ptest-apri");if(b)b.onclick=()=>apriTest(!!test.esito||test.passo>3);}   // concluso: si riparte da capo
  {const b=el.querySelector(".ptest-reset");if(b)b.onclick=resetTest;}}
 document.addEventListener("keydown",e=>{if(e.key=="Escape"&&modale)chiudiTest();});
 function testEventi(){const box=modale&&modale.querySelector("#ptestbox");if(!box)return;
  const vai=n=>{test.passo=n;salvaTest();box.innerHTML=testHTML();testEventi();box.scrollTop=0;
   const f=box.querySelector(".ptest-o button,.ptest-usa");if(f)f.focus({preventScroll:true});};
  // scelta: il bottone si illumina, poi (180 ms) si passa alla domanda dopo: si vede cosa si e' scelto
  const scegli=(b,fn)=>{box.querySelectorAll(".ptest-o button").forEach(x=>x.classList.toggle("on",x===b));setTimeout(fn,180);};
  box.querySelectorAll("[data-cap]").forEach(b=>b.onclick=()=>scegli(b,()=>{test.cap=+b.dataset.cap;vai(2);}));
  box.querySelectorAll("[data-anni]").forEach(b=>b.onclick=()=>scegli(b,()=>{test.anni=+b.dataset.anni;vai(3);}));
  box.querySelectorAll("[data-tol]").forEach(b=>b.onclick=()=>scegli(b,()=>{test.tol=+b.dataset.tol;vai(4);}));
  box.querySelectorAll("[data-t]").forEach(b=>b.onclick=()=>{const t=b.dataset.t;
   if(t=="cap"){const i=box.querySelector(".ptest-lib input"),v=+String(i.value).replace(/\D/g,"");if(v>=CAP_MIN){test.cap=v;vai(2);}else{i.classList.add("err");const m=box.querySelector(".ptest-min");if(m)m.hidden=false;i.focus();}}
   else if(t=="ind")vai(Math.max(1,test.passo-1));
   else if(t=="chiudi")chiudiTest();
   else if(t=="reset"){resetTest();chiudiTest();}
   else if(t=="rifai"){test={passo:1,cap:test.cap||capitale};vai(1);}
   else if(t=="usa"){const r=esitoTest();if(!r.p)return;test.esito=r.p.id;test.passo=5;salvaTest();
    sel=r.p.id;capitale=test.cap;try{localStorage.setItem("ebProfilo",sel);localStorage.setItem("ebCapitale",capitale);}catch(e){}
    chiudiTest();vista="oggi";disegna();try{if(typeof etichetteInfo=="function")etichetteInfo(el);}catch(e){}
    const h=el.querySelector(".phero");if(h){h.scrollIntoView({behavior:"smooth",block:"start"});h.classList.add("pglow");setTimeout(()=>h.classList.remove("pglow"),1800);}}});
  const inp=box.querySelector(".ptest-lib input");if(inp){inp.onkeydown=e=>{if(e.key=="Enter")box.querySelector('[data-t="cap"]').click();};
   // mentre si scrive: rosso e "Avanti" spento sotto il minimo
   const ctl=()=>{const v=+inp.value.replace(/\D/g,""),ko=inp.value.trim()!=""&&v<CAP_MIN;inp.classList.toggle("err",ko);
    const m=box.querySelector(".ptest-min");if(m)m.hidden=!ko;const b=box.querySelector('[data-t="cap"]');if(b)b.disabled=ko||!v;};inp.oninput=ctl;ctl();}}
 // v7.37 BARRA IN ALTO: ogni cella ha 3 righe ad altezza fissa (etichetta 16px | valore 52px | piede 36px, vedi .pcell in stile.css)
 //   cosi' etichette, valori e piedi delle 3 celle stanno sulla stessa linea. Ogni cella riempie la sua larghezza:
 //   rotazione = data + barra dei giorni di borsa, ribilanciamento = 4 riquadri del conto alla rovescia, profilo = nome + pulsanti.
 // v7.64 conto alla rovescia SENZA riquadri: numeri sulla riga dei valori (data e "Scegli un portafoglio"),
 //  unita' sulla riga dei piedi (barra dei giorni di borsa e bottone del test) -> tutto allineato in orizzontale.
 // v9.123 (Ya) tolta la cella "Nuova rotazione / Rotazione in corso": ripeteva il conto alla rovescia. Restano
 //   il conto alla rovescia e il questionario; la scelta del portafoglio sta sopra, come prima cosa della pagina.
 // v9.127 (Ya) data della rotazione accanto all'etichetta del conto alla rovescia: "lun 04/01 · 09:00"
 const dataRot=ymd=>{if(!ymd)return "";const [y,m,d]=ymd.split("-");return `<em class="pcd">${giorno(ymd).slice(0,3)} ${d}/${m} &middot; 09:00</em>`;};
 function testa(){
  // v9.568 (Ya, 22/12/2026: la prossima rotazione si leggeva in Dashboard E qui, "tra 13 giorni" contro "12 giorni 10 ore")
  //   La data sta in Dashboard. Qui il conto alla rovescia compare solo quando serve: portafoglio nuovo gia' deciso e
  //   ordini da eseguire alle 09:00 (di solito l'ultima sera del mese). Negli altri giorni il riquadro non c'e'.
  if(!(P.attesa&&!P.partita&&P.prossima&&oraRoma(P.prossima,9)>Date.now()))return "";
  return `<div class="ptop"><div class="pcell"><span class="pdl">Si esegue tra${dataRot(P.prossima)}</span>
    <div class="pcv pcount pcnum" data-t="${P.prossima||""}" title="${gg(P.prossima)} all'apertura delle borse europee (09:00 ora italiana)">${'<b class="pcn">--</b>'.repeat(4)}</div>
    <div class="pcpiede pcunit" aria-hidden="true"><span>giorni</span><span>ore</span><span>min</span><span>sec</span></div></div></div>`;}
 // nome del giorno della settimana ("lunedi'") di una data AAAA-MM-GG
 function giorno(ymd){try{const [y,m,d]=ymd.split("-").map(Number);return ["domenica","lunedì","martedì","mercoledì","giovedì","venerdì","sabato"][new Date(Date.UTC(y,m-1,d)).getUTCDay()];}catch(e){return "";}}
 function disegna(){const p=P.profili.find(x=>x.id==sel);
  // v9.592 nuova pagina; se si rompe torna questa da sola, e l'errore va nel Registro anomalie
  if(npOn())try{return disegnaN(p);}catch(e){npRotta=true;npPan=null;document.documentElement.classList.remove("np-aperto");console.error("[EdgeValor] portafogli: nuova pagina non disegnata, torna quella di prima",e);try{ebErrore("Portafogli: nuova pagina",e);}catch(_){}}
  // v9.548 il registro dal vivo (#pdash) sta DENTRO la vista "Oggi", dopo lo storico: lo stacco prima di riscrivere
  //   la pagina (altrimenti innerHTML lo cancellerebbe) e lo rimetto al segnaposto .pdash-qui; nelle altre viste e' nascosto (v9.568: stava sopra il titolo della pagina).
  const pd=$("pdash");if(pd&&el.contains(pd)&&el.parentNode)el.parentNode.insertBefore(pd,el);
  el.dataset.vista=vista;
  el.innerHTML=`<h2>Portafogli modello</h2><p class="sub">Tre profili di rischio, solo acquisti, controllo ogni mese. Numeri in euro, costi inclusi. Come funziona: Guida, sezione 9.</p>
   <div class="pseg-lab" id="pseg-lab">Seleziona un portafoglio</div>
   <div class="pseg" role="tablist" aria-labelledby="pseg-lab">${P.profili.map(x=>`<button role="tab" aria-selected="${x.id==sel}" class="${x.id==sel?"on":""}" data-p="${x.id}">${x.nome}</button>`).join("")}</div>
   ${vista=="oggi"?"":testa()}
   <div class="ptool"><div class="pvista" role="tablist" aria-label="Sezione della scheda">${VISTE.map(v=>`<button role="tab" aria-selected="${vista==v[0]}" class="${vista==v[0]?"on":""}" data-v="${v[0]}">${v[1]}</button>`).join("")}</div>
   ${/* v9.253 il capitale si scrive nella testata del profilo (primo numero di "X € → Y €"): niente doppione qui */""}</div>
   ${vista=="oggi"?`
   ${/* v9.249 rotazione e questionario dopo la testata; l'andamento del mese in corso dopo cosa comprare */""}
   ${PREM?`
   <div class="pgrid pgrid3">${composizione(p)}${contro(p)}${corso(p)}</div>`:`${/* v9.424 (Ya: "quel vuoto sembra rotto") Basic con la STESSA griglia del Premium: al posto della lista il riquadro
     velato con il lucchetto (colonna sinistra, tutta l'altezza), a destra rischio del mese e andamento: nessun buco */""}
   <div class="pgrid pgrid3 plkgrid3">${ebBlocco("Cosa comprare e quanto","Ogni mercato del portafoglio con peso, ISIN e importo sul tuo capitale.",{velo:true,righe:14,cls:"pcomp"})}${contro(p)}${corso(p)}</div>`}
   ${/* v9.548 dopo "cosa comprare": rotazione e questionario, lo storico, poi il registro dal vivo */""}${testa()}
   ${hero(p)}
   <div class="pdash-qui"></div>`:""}
   ${vista=="conto"?(PREM?`<div class="card pconto" id="pconto">${contoHTML(p)}</div>`:ebBlocco("Il mio conto","Confronta i tuoi investimenti con il portafoglio modello.",{velo:true,righe:5})):""}
   ${vista=="storico"?`<h3 class="vft">Andamento del capitale <details class="info"><summary title="Come leggerlo" aria-label="Come leggerlo">i</summary><div><b>Backtest</b>: regole provate sugli anni usati per sceglierle. <b>Verifica</b>: stesse regole sugli anni dopo, con costi e cambi. <b>Live</b> (ambra): rotazioni registrate in tempo reale. Zona rossa: drawdown peggiore di ogni fase.</div></details></h3>
   <div class="vfswitch pper">${[["tutto","Tutto"],["oos","Dal 2016"]].concat(p.live_dal||(p.corrente&&p.corrente.live)?[["live","Live"]]:[]).map(x=>`<button data-per="${x[0]}" class="${per==x[0]?"on":""}">${x[1]}</button>`).join("")}</div>
   <div class="card pgraf">${per=="live"?registroLive(p):curva(p)}</div>
   ${profiloRischio(p)}
   ${crisiHTML(p)}
   ${/* v9.134 (Ya, 01/12/2026) tolta la sezione "Rischio e costi a confronto" */""}
   <details class="psez" data-sez="confronto"${SEZ.confronto?" open":""}><summary><h3 class="vft">Confronto dei 3 profili</h3><span class="small">mese per mese, da gennaio</span></summary>${confronto()}</details>`:""}
   ${vista=="rotazioni"?`<div class="pbasso"><h3 class="vft">Ultime rotazioni<details class="info"><summary title="Come leggerle" aria-label="Come leggerle">i</summary><div><b>Entrati</b>: comprati nella rotazione. <b>Usciti</b>: venduti. <b>Restano</b>: tenuti dal mese prima. <b>Live</b>: mese seguito dal vivo; <b>Simulato</b>: calcolato con le stesse regole. <b>S&amp;P 500</b>: l'indice nello stesso periodo.</div></details></h3>${PREM?rotazioni(p):ebBlocco("Rotazioni del portafoglio","Mercati entrati, usciti e tenuti a ogni controllo mensile.",{velo:true,righe:5})}</div>`:""}`;
  {const q=el.querySelector(".pdash-qui");if(q&&pd){q.replaceWith(pd);console.log("[EdgeValor] portafogli: registro dal vivo dopo lo storico");}if(pd)pd.hidden=vista!="oggi";}
  lega(p);}
 // v9.592 comandi di una riga dell'elenco (azioni scelte, ISIN): anche per le righe aperte nella nuova pagina
 function legaRighe(el){
  el.querySelectorAll("[data-az]").forEach(b=>b.onclick=()=>{if(window.ebApriTitolo)window.ebApriTitolo(b.dataset.az);});   // apre la scheda nell'Azionario
  // v9.302 (Ya, 09/12/2026: "un modello piu' snello") frecce < 1–5 di 20 > al posto dei 4 pulsanti 1-5 | 6-10 | 11-15 | 16-20
  el.querySelectorAll(".paz-nav [data-azv]").forEach(b=>b.onclick=e=>{e.stopPropagation();const nv=b.closest(".paz-nav"),w=b.closest(".paz"),n=+nv.dataset.n,tot=+nv.dataset.tot,V=+nv.dataset.vis;
   azPag=Math.max(0,Math.min(n-1,azPag+ +b.dataset.azv));
   nv.querySelector(".paz-nt b").textContent=`${azPag*V+1}–${Math.min(tot,(azPag+1)*V)}`;
   nv.querySelector('[data-azv="-1"]').disabled=azPag==0;nv.querySelector('[data-azv="1"]').disabled=azPag>=n-1;
   w.querySelectorAll(".paz-pg").forEach(x=>x.classList.toggle("on",+x.dataset.pg==azPag));});
  // copia dell'ISIN: feedback "Copiato" per 1,5 secondi
  el.querySelectorAll(".pisin").forEach(b=>b.onclick=async()=>{try{await navigator.clipboard.writeText(b.dataset.isin);}catch(e){}
   b.classList.add("ok");b.querySelector("code").textContent="Copiato";setTimeout(()=>{b.classList.remove("ok");b.querySelector("code").textContent=b.dataset.isin;},1500);});
  isinAzioni(el);}
 // v9.592 comandi della scheda, uguali per la pagina di prima e per quella nuova (disegnaN)
 function lega(p){
  legaProfilo();   // v7.37 azzera il profilo   // v7.36 test nel popup
  el.querySelectorAll(".pvista button").forEach(b=>b.onclick=()=>{vista=b.dataset.v;try{localStorage.setItem("ebPortVista",vista);}catch(e){}ridisegna(".pvista");});
  el.querySelectorAll(".pseg button").forEach(b=>b.onclick=()=>{sel=b.dataset.p;try{localStorage.setItem("ebProfilo",sel);}catch(e){}ridisegna(".pseg");});
  // v9.191 la Dashboard (04h_port_dash.js) apre il profilo toccato
  // v9.557 la Dashboard apre il questionario da qui (prima cliccava il pulsante del riquadro, ora tolto)
  window.ebPortTest=()=>{console.log("[EdgeValor] portafogli: questionario aperto dalla Dashboard");apriTest(!!test.esito||test.passo>3);return true;};
  window.ebPortScegli=id=>{if(!P.profili.some(p=>p.id==id))return;sel=id;try{localStorage.setItem("ebProfilo",sel);}catch(e){}ridisegna(".pseg");};
  el.querySelectorAll(".pper button").forEach(b=>b.onclick=()=>{per=b.dataset.per;ridisegna(".pper");});
  {const g=el.querySelector(".plr-g");if(g&&p)cursoreCfr(g,serieLive(p),+g.dataset.w);}   // v9.122 cursore del grafico Live
  legaCfr();legaSez();miniCfr();
  legaRighe(el);
  const bt=el.querySelector(".ptutte");if(bt)bt.onclick=()=>{tutteRot=!tutteRot;ridisegna(".ptutte");};
  el.querySelectorAll(".pcf-apri").forEach(b=>b.onclick=()=>apriCfr(cfrDati[b.dataset.k]));   // v8.54 grafico del confronto
  // v6.78 pulsante "Scarica PDF" del profilo scelto (01b_pdf.js)
  const pb=el.querySelector(".phero .pdfbtn");if(pb)pb.onclick=()=>ebPdf.avvia(pb,pdfPort);
  // capitale: ricalcola gli importi in euro mentre si scrive (solo cifre), salvato nel browser
  const ci=el.querySelector(".phcap input")||el.querySelector(".pcap input");if(ci){const mm=el.querySelector(".pcap-min");
   // larghezza del campo = larghezza vera del testo scritto (misurata col font del campo), niente spazio vuoto prima di "€"
   const cnv=document.createElement("canvas").getContext("2d");
   const larga=()=>{try{const cs=getComputedStyle(ci);cnv.font=cs.fontWeight+" "+cs.fontSize+" "+cs.fontFamily;ci.style.width=Math.ceil(cnv.measureText(ci.value||"0").width+6)+"px";}catch(_){ci.style.width=Math.max(4,ci.value.length+.6)+"ch";}};larga();ci.addEventListener("input",larga);
   // v9.126 sotto 10.000 il campo diventa rosso e i calcoli restano sull'ultimo capitale valido; uscendo dal campo torna valido
   ci.oninput=()=>{const v=+ci.value.replace(/\D/g,""),ko=v<CAP_MIN;ci.classList.toggle("err",ko);if(mm)mm.hidden=!ko;
    if(!ko){capitale=v;aggiornaEuro(p);}};
   ci.onblur=()=>{ci.classList.remove("err");if(mm)mm.hidden=true;ci.value=mil(capitale);larga();try{localStorage.setItem("ebCapitale",capitale);}catch(e){}};
   ci.onkeydown=e=>{if(e.key=="Enter")ci.blur();};}
  simEventi(p);
  crEventi(p);
  contoEventi(p);
  const acq=el.querySelector("#pacq");
  if(acq)commEventi(acq,p);                                // v8.30 commissione del broker
  hLega(p);   // v9.249 periodi del grafico della testata e rimando al mese in corso
  liveOggi(p);
  tipMesi(el.querySelector(".pcontro"),p);
  conto();
  curvaGiusta(p);}
 // v9.04 la curva si ridisegna alla larghezza vera del riquadro: subito dopo il disegno e quando la finestra cambia
 let curvaP=null,curvaW=0,curvaRO=null;
 function curvaGiusta(p){curvaP=p;const g=el.querySelector(".pgraf");if(!g)return;
  // larghezza attesa = quella che usa curva(); se l'SVG disegnato e' diverso (primo disegno, finestra cambiata) si rifa'
  const giusta=g2=>{const sv=g2.querySelector("svg.pcurva");return !sv||+sv.getAttribute("width")==Math.max(320,Math.round(g2.clientWidth-24));};
  if(g.clientWidth&&!giusta(g))g.innerHTML=curva(p);
  curvaW=g.clientWidth;suggerimento(g,p);
  if(!curvaRO&&window.ResizeObserver){curvaRO=new ResizeObserver(()=>{const g2=el.querySelector(".pgraf");
   if(g2&&curvaP&&g2.clientWidth&&Math.abs(g2.clientWidth-curvaW)>8&&!giusta(g2)){curvaW=g2.clientWidth;g2.innerHTML=curva(curvaP);suggerimento(g2,curvaP);}});curvaRO.observe(el);}}
 // --- v6.73 ISIN DELLE AZIONI SCELTE: dal profilo dell'azienda (Wikidata, cot_radar/profili.py), per cercare il titolo
 //     nell'app del broker anche quando il ticker di Yahoo (es. 2801.T) non c'e'. Tocco = copia (non apre la scheda).
 const ISIN_AZ={};
 // ISIN di un titolo (una sola richiesta per titolo, ricordata): usato dalla pagina e dal PDF
 const isinDi=t=>ISIN_AZ[t]||(ISIN_AZ[t]=fetch("../azioni/profili/"+encodeURIComponent(t.replace("^","_"))+".json",{cache:"no-cache"})
  .then(r=>r.ok?r.json():null).then(premJ).catch(()=>null).then(x=>x&&x.isin));
 function isinAzioni(el){el.querySelectorAll("[data-isinaz]").forEach(sp=>{const t=sp.dataset.isinaz;
  const p=isinDi(t);
  p.then(isin=>{if(!isin||!sp.isConnected)return;sp.hidden=false;sp.title="Copia l'ISIN da cercare nell'app del broker";
   sp.innerHTML=`ISIN <code>${esc(isin)}</code><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>`;
   sp.onclick=async e=>{e.stopPropagation();try{await navigator.clipboard.writeText(isin);}catch(_){}
    const c=sp.querySelector("code");sp.classList.add("ok");c.textContent="Copiato";setTimeout(()=>{sp.classList.remove("ok");c.textContent=isin;},1500);};});});}
 // --- CONTO ALLA ROVESCIA al prossimo ribilanciamento: primo giorno di borsa del mese alle 09:00 ora italiana
 //     (apertura di Xetra/Borsa Italiana, dove si comprano gli strumenti UCITS). Un solo timer per tutta la pagina,
 //     fermo quando la scheda del browser non e' visibile; se la data manca o e' passata mostra un testo fisso.
 let timer=0;
 function oraRoma(ymd,h){// Date per "ymd hh:00" a Roma, con ora legale/solare corretta (senza librerie)
  const [y,m,d]=ymd.split("-").map(Number),g=Date.UTC(y,m-1,d,h);
  const parti=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Rome",hour:"2-digit",hourCycle:"h23"}).formatToParts(new Date(g));
  const hr=+parti.find(x=>x.type=="hour").value;return new Date(g-((hr-h+24)%24)*3600e3);}
 function conto(){clearInterval(timer);const box=el.querySelector(".pcount");if(!box||!box.dataset.t)return;
  let fine;try{fine=oraRoma(box.dataset.t,9);}catch(e){return;}
  const q=[...box.querySelectorAll(".pcn")],z=n=>String(n).padStart(2,"0");
  const tick=()=>{if(!document.body.contains(box)){clearInterval(timer);return;}
   const ms=fine-Date.now();
   if(ms<=0){clearInterval(timer);const q=box.closest(".ptop");if(q)q.remove();return;}   // v9.568 borse aperte: niente piu' da aspettare
   const t=Math.floor(ms/1000),v=[Math.floor(t/86400),Math.floor(t%86400/3600),Math.floor(t%3600/60),t%60];
   v.forEach((n,i)=>{if(q[i])q[i].textContent=z(n);});};
  tick();timer=setInterval(()=>{if(!document.hidden)tick();},1000);}
 // importi in euro senza ridisegnare tutto (il campo resta a fuoco mentre si scrive)
 // v7.1 VARIAZIONE DI OGGI del portafoglio (prezzi Xetra in euro, ritardo di borsa): somma di peso x variazione
 //     dall'ultima chiusura di ogni ETF; liquidita' = 0. Si mostra solo se la seduta di oggi non e' gia' nella chiusura.
 function liveOggi(p){const box=el.querySelector(".pmc-oggi"),L=window.ebLive,c=p.corrente;if(!box||!L||!L.ue||!c||c.attesa)return;
  if(box.querySelector("details[open]"))return;                    // v7.30 fumetto aperto: non si ridisegna
  const M=ebMeseOra(p);if(!M||M.oggi==null){box.hidden=true;return;}   // v9.568 calcolo unico con la Dashboard (01_base.js)
  const r=M.oggi,mese=M.v,ora=new Date(M.t*1000).toLocaleTimeString(EB_LOC,{hour:"2-digit",minute:"2-digit"});
  box.hidden=false;box.innerHTML=`<span class="plive on"><small></small>Oggi alle ${ora}</span><b class="${r>=0?"up":"down"}">${pc(r,2)}</b>`;
  // v7.64 il numero grande del mese include oggi (prima: due numeri del mese diversi, "-2,0%" e "mese stimato -3,2%")
  const g=el.querySelector(".pmc-k [data-chiusura]");if(g){g.textContent=pc(Math.abs(mese)<0.05?0:mese);g.className="pk-v "+(mese>0.05?"up":mese<-0.05?"down":"flat");}
  // i cursori del mese in corso seguono il numero di oggi
  const hc=el.querySelector('.phmleg .pnow[data-modo="r"]');if(hc){hc.style.left=hmPos("r",mese).toFixed(1)+"%";hc.querySelector("em").textContent="ora "+pc(mese);}}
 // v9.607 il calendario delle borse arriva dopo la pagina: "riapre ..." si riscrive con le festivita' (prima restava "ven 25/12")
 window.addEventListener("eb-mercati",()=>{if(npOn()&&!npPan)try{disegna();}catch(e){console.warn("[EdgeValor] portafogli: calendario delle borse",e);}});
 window.addEventListener("eb-live",()=>{const p=P.profili.find(x=>x.id==sel);if(!p)return;if(npOn()){try{npVivi(p);}catch(e){console.warn("[EdgeValor] portafogli: prezzi del giorno",e);}}aggiornaEuro(p);liveOggi(p);
  // v7.30 se l'utente sta leggendo un fumetto (i) del conto non si ridisegna (prima si chiudeva da solo all'arrivo dei prezzi)
  const b=el.querySelector("#pconto");if(b&&!contoEdit&&!b.querySelector("details[open]")){b.innerHTML=contoHTML(p);contoEventi(p);}});
 function aggiornaEuro(p){const pesi=[];
  {const f=el.querySelector(".phfin"),sc=el.querySelector(".phcap-s"),g=el.querySelector(".phg");   // v9.253 testata
   if(f&&f.dataset.f)f.textContent=eur(capitale*(+f.dataset.f));if(sc)sc.textContent=eur(capitale);if(g)g.innerHTML=hGraf(p).svg;}MACRO.forEach(g=>p.composizione.filter(c=>g[1].includes(c.classe)).forEach(c=>pesi.push(c.peso)));
  el.querySelectorAll(".pcomp .peur").forEach((e,i)=>{e.textContent=eur(capitale*(pesi[i]||0)/100);});
  el.querySelectorAll(".paz-p em").forEach(e=>{e.textContent=eur(capitale*(+e.dataset.peso||0)/100);});
  if(!PREM)return;PIANO=piano(p);
  el.querySelectorAll(".pcomp .pq[data-k]").forEach(e=>{const r=rigaPiano(e.dataset.k);e.innerHTML=quoteTxt(r);
   if(e.parentElement)e.parentElement.classList.toggle("con-q",!!r&&(r.cash||r.q!=null));});   // con le quote l'importo teorico si nasconde
  el.querySelectorAll(".pcomp .pq[data-tk]").forEach(e=>{e.innerHTML=quoteTxt(PIANO.righe.find(r=>r.az&&r.tk==e.dataset.tk));});
  const a=el.querySelector("#pacq");if(a&&!a.contains(document.activeElement)){const aperti=[...a.querySelectorAll("details")].map(d=>d.open);a.innerHTML=acquistoPiede(p);   // v6.91
   a.querySelectorAll("details").forEach((d,i)=>{d.open=!!aperti[i];});}
  const at=el.querySelector("#pacqt");if(at)at.innerHTML=acquistoTesta(p);}
 // tooltip del grafico del rischio del mese: anno, rendimento, max drawdown
 function tipMesi(card,p){if(!card||!p.mese)return;const m=p.mese,box=card.querySelector(".phmbox"),tip=card.querySelector(".phmtip");if(!box)return;
  // interruttore Risultato del mese / Scenario peggiore: ridisegna solo la griglia
  card.querySelectorAll(".phmsw button").forEach(b=>b.onclick=()=>{hmModo=b.dataset.m;
   card.querySelectorAll(".phmsw button").forEach(x=>{x.classList.toggle("on",x===b);x.setAttribute("aria-selected",x===b);});
   box.querySelector(".phm").innerHTML=hmCelle(m,hmModo);card.querySelector(".phmleg").innerHTML=hmLeg(hmModo,p.corrente);tip.hidden=true;});
  // fumetto: mouse, tastiera e tocco
  const mostra=e=>{const c=e.target.closest(".phmc[data-a]");if(!c){tip.hidden=true;return;}
   const x=m.anni.find(q=>q.a==c.dataset.a),r=box.getBoundingClientRect(),cb=c.getBoundingClientRect();
   tip.innerHTML=`<b>${m.mese[0].toUpperCase()+m.mese.slice(1)} ${x.a}</b><span>Risultato del mese <b class="${x.r>=0?"up":"down"}">${pc(x.r)}</b></span><span>Drawdown nel mese <b class="down">${pc(x.dd)}</b></span><span>10.000 € &rarr; ${eur(10000*(1+x.r/100))} a fine mese</span>`;
   tip.hidden=false;const w=tip.offsetWidth,h=tip.offsetHeight;
   tip.style.left=Math.max(0,Math.min(r.width-w,cb.left-r.left+cb.width/2-w/2))+"px";
   tip.style.top=(cb.top-r.top-h-8<0?cb.bottom-r.top+8:cb.top-r.top-h-8)+"px";};
  box.addEventListener("mouseover",mostra);box.addEventListener("focusin",mostra);box.addEventListener("click",mostra);
  box.addEventListener("mouseleave",()=>tip.hidden=true);}

 // --- passando il mouse sulla curva: linea verticale, punto e valore della settimana
 // v9.630 (Ya, 26/12/2026, finestra "Simulato": "sistemare questa finestra, grafico fluido e preciso al tocco, errori di
 //   layout") MIRINO DEL GRAFICO DI DETTAGLIO, riscritto:
 //   - prima ascoltava solo il mouse (col dito non seguiva) e il riquadro stava in alto, sopra i chip delle fasi, e
 //     usciva dal pannello a destra; il punto era cercato lungo il tracciato (22 passi a ogni movimento);
 //   - ora: eventi puntatore (mouse e dito), un disegno per fotogramma, il punto e' un giorno vero della serie (ricerca
 //     binaria) alle sue coordinate esatte, e i valori stanno in una RIGA DI LETTURA fissa tra i chip e il grafico
 //     (data, portafoglio, riferimento, drawdown): non copre mai la curva ne' i chip, e ha altezza fissa (la pagina non
 //     si sposta). Senza puntatore mostra l'ultimo giorno. Col dito il mirino resta finche' non si tocca fuori; un
 //     gesto orizzontale non fa scorrere la pagina, uno verticale si' (touch-action pan-y).
 function suggerimento(box,p){const svg=box&&box.querySelector("svg.pcurva");if(!svg)return;const tip=box.querySelector(".ptip");
  const lin=svg.querySelector(".pcur"),pt=svg.querySelector(".pcurp"),pb=svg.querySelector(".pcurb");if(!tip||!lin||!pt)return;
  const dal=per=="oos"?P.oos_dal:per=="live"?(p.live_dal||P.oos_dal):null,R0=rifP(p);
  const s=p.curva.filter(x=>!dal||x[0]>=dal),bn=(R0.curva||[]).filter(x=>!dal||x[0]>=dal);if(s.length<2)return;
  const b0=s[0][1],bb0=bn.length?bn[0][1]:1,ts=s.map(q=>+new Date(q[0])),vb=svg.viewBox.baseVal,W=vb.width,H=vb.height;
  const L=+svg.dataset.l||52,Rm=+svg.dataset.r||14,T=+svg.dataset.t||14,B=+svg.dataset.b||28,lo=+svg.dataset.lo,hi=+svg.dataset.hi,t0=+svg.dataset.t0,t1=+svg.dataset.t1;
  const X=t=>L+(t-t0)/(t1-t0||1)*(W-L-Rm),Y=v=>T+(hi-Math.log(v))/(hi-lo||1)*(H-T-B);
  // drawdown del portafoglio giorno per giorno (dal massimo precedente), calcolato una volta
  const dd=[];let mx=0;for(const q of s){if(q[1]>mx)mx=q[1];dd.push((q[1]/mx-1)*100);}
  let raf=0,ult=null;
  const leggi=i=>{const q=s[i],v=q[1]/b0*100;let j=-1;if(bn.length){let a2=0,b2=bn.length-1;while(b2-a2>1){const m=(a2+b2)>>1;if(bn[m][0]<=q[0])a2=m;else b2=m;}j=bn[b2][0]<=q[0]?b2:a2;}
   const vr=j>=0?bn[j][1]/bb0*100:null,D=new Date(q[0]+"T12:00:00Z").toLocaleDateString(EB_LOC=="en-US"?"en-GB":EB_LOC,{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"});
   tip.innerHTML=`<b>${D}</b><span class="p"><small></small>${esc(p.nome)}<em>${fx(v,1)}</em><u class="${v>=100?"up":"down"}">${pc(v-100)}</u></span>${vr!=null?`<span class="b"><small></small>${esc(R0.corto||R0.nome||"Riferimento")}<em>${fx(vr,1)}</em><u class="${vr>=100?"up":"down"}">${pc(vr-100)}</u></span>`:""}<span class="d"><small></small>Drawdown<em>${dd[i]>-0.05?"0,0%":pc(dd[i])}</em></span>`;
   return [v,vr];};
  const via=()=>{ult=null;lin.style.display="none";pt.style.display="none";if(pb)pb.style.display="none";leggi(s.length-1);};
  const disegna=()=>{raf=0;if(ult==null)return;const r=svg.getBoundingClientRect(),k=r.width/W||1,x=Math.max(L,Math.min(W-Rm,(ult-r.left)/k)),t=t0+(x-L)/(W-L-Rm)*(t1-t0);
   let a=0,b=ts.length-1;while(b-a>1){const m=(a+b)>>1;if(ts[m]<t)a=m;else b=m;}
   const i=Math.abs(ts[a]-t)<=Math.abs(ts[b]-t)?a:b,q=s[i],v=q[1]/b0*100,px=X(ts[i]);
   const vr=leggi(i)[1];
   lin.setAttribute("x1",px.toFixed(1));lin.setAttribute("x2",px.toFixed(1));lin.style.display="";pt.setAttribute("cx",px.toFixed(1));pt.setAttribute("cy",Y(v).toFixed(1));pt.style.display="";
   if(pb){if(vr!=null){pb.setAttribute("cx",px.toFixed(1));pb.setAttribute("cy",Y(vr).toFixed(1));pb.style.display="";}else pb.style.display="none";}};
  leggi(s.length-1);
  const muovi=e=>{ult=e.clientX;if(!raf)raf=requestAnimationFrame(disegna);};
  svg.addEventListener("pointerdown",muovi);svg.addEventListener("pointermove",e=>{if(e.pointerType=="touch"||e.buttons>=0)muovi(e);});
  svg.addEventListener("pointerleave",e=>{if(e.pointerType!="touch")via();});
  let p0=null,asse=0;
  svg.addEventListener("touchstart",e=>{const t=e.touches[0];p0=t?{x:t.clientX,y:t.clientY}:null;asse=0;},{passive:true});
  svg.addEventListener("touchmove",e=>{const t=e.touches[0];if(!p0||!t)return;if(!asse){const dx=Math.abs(t.clientX-p0.x),dy=Math.abs(t.clientY-p0.y);if(dx>5&&dx>=dy)asse=1;else if(dy>8)asse=-1;}if(asse==1&&e.cancelable)e.preventDefault();},{passive:false});
  box._viaCurva=via;if(!el._curvaFuori){el._curvaFuori=1;document.addEventListener("pointerdown",e=>{if(e.target&&e.target.closest&&e.target.closest("svg.pcurva"))return;document.querySelectorAll(".pgraf").forEach(g=>g._viaCurva&&g._viaCurva());},true);}}
 /* ---------- v9.592 NUOVA PAGINA PORTAFOGLI (Ya, 24/12/2026, anteprima approvata: "solo l'essenziale") ----------
    Dall'alto: 1) PROFILO e tre numeri (mese in corso, drawdown contro il limite, rendimento annuo); 2) ASSET ALLOCATION sul
    capitale dell'utente, ogni riga si apre su ETF, quote e ISIN; 3) DAL VIVO (registro) e SIMULATO (curva del modello);
    4) sei pulsanti. Tutto il resto della scheda NON e' tolto: si apre in un pannello, con le stesse funzioni di prima
    (contro, rotazioni, crisiHTML, confronto, contoHTML, curva...). NESSUN CALCOLO NUOVO: stessi dati e stesse funzioni.
    INTERRUTTORE: NP_TUTTI=false -> solo il fondatore. Se il disegno si rompe torna la pagina di prima da sola e l'errore
    va nel Registro anomalie. Le metriche sono controllate una per una in 50_controlli.js.
    DEBUG (F12 -> Console): ebPortNuovo.stato(), ebPortNuovo.usa(false) = pagina di prima fino alla ricarica. */
 const NP_TUTTI=true;let npRotta=false,npPan=null,npAp=null,npScorri=0;
 const npOn=()=>!npRotta&&(NP_TUTTI||document.documentElement.classList.contains("eb-admin"));
 const npPc=(v,d=1)=>v==null||isNaN(v)?"—":pc(Math.abs(v)<.5/10**d?0:v,d).replace("-","−"),npCl=v=>v>=.05?"up":v<=-.05?"down":"";
 const npMai=t=>t?t[0].toUpperCase()+t.slice(1):"";
 // serie giornaliere del registro (P.reale_g, in euro, costi inclusi: le vedono tutti i piani), da una data in poi, base zero
 function npSerie(id,dal){const R=P.reale_g||{},a=((R.profili||{})[id]||{}).r,s=(R.sp||{}).r,d=R.date||[];if(!a||!s||d.length<2)return null;
  let i=0;if(dal)for(let k=0;k<d.length;k++)if(d[k]<dal)i=k;                  // base = ultima chiusura prima della rotazione
  if(!i)return {d,p:a,sp:s};                                                 // dall'inizio: i valori del registro, senza ricalcoli
  const b=v=>v.slice(i).map(x=>((1+x/100)/(1+v[i]/100)-1)*100);return {d:d.slice(i),p:b(a),sp:b(s)};}
 // linee senza assi: [valori, classe, area]; si adatta alla larghezza da solo (niente ridisegni)
 function npLinee(L,H,zero){const t=L.flatMap(x=>x[0]).concat(zero?[0]:[]),lo=Math.min(...t),hi=Math.max(...t),Y=v=>(H-4-(v-lo)/((hi-lo)||1)*(H-8)).toFixed(1);
  return `<svg viewBox="0 0 400 ${H}" preserveAspectRatio="none" aria-hidden="true">${zero?`<line class="z" x1="0" x2="400" y1="${Y(0)}" y2="${Y(0)}"/>`:""}${L.map(([v,c,a])=>{const d=v.map((y,i)=>(i?"L":"M")+(i/(v.length-1)*400).toFixed(1)+" "+Y(y)).join("");return (a?`<path class="${c} a" d="${d}L400 ${H}L0 ${H}Z"/>`:"")+`<path class="${c}" d="${d}"/>`;}).join("")}</svg>`;}
 // --- 1) profilo e tre numeri
 function npTre(p){const c=p.corrente||{},t=p.stat.totale||{},M=window.ebMeseOra?ebMeseOra(p):null,m=M?M.v:c.r,anno=(t.dal||"").slice(0,4);
  const col=(k,q,fig,v,cl,s)=>`<div class="np-col" data-np="${k}"><span class="np-q">${q}</span><span class="np-fig">${fig}</span><b class="${cl}">${v}</b><small>${s}</small></div>`;
  const S=npSerie(p.id,c.dal),spm=c.sp&&c.sp.r!=null?c.sp.r:S?S.sp[S.sp.length-1]:null;
  const cu=(p.curva||[]).filter((_,i,a)=>i%8==0||i==a.length-1).map(x=>Math.log(x[1])),lim=p.dd_rif||20,pos=c.dd==null?100:Math.max(0,Math.min(100,(1-Math.abs(c.dd)/lim)*100));
  const mese=c.attesa?col("mese",npMai(c.mese),"",new Date(c.dal+"T12:00:00Z").toLocaleDateString(EB_LOC=="en-US"?"en-GB":EB_LOC,{day:"numeric",month:"short",timeZone:"UTC"}),"",partita(c.dal)?"in corso":"giorno di ingresso")   /* v9.794 "4 gen": la data intera usciva dalla colonna a 390 px */
   :col("mese",npMai(c.mese),S&&S.p.length>2?`<span class="np-l">${npLinee([[S.sp,"b"],[S.p,"p"]],62)}</span>`:"",npPc(m),npCl(m),fermi(c.al)?`prezzi al ${gg(c.al)}`:spm!=null?`S&amp;P 500 ${npPc(spm)}`:"da inizio mese");
  return mese+col("dd","Drawdown",`<span class="np-dd"><i style="left:${pos.toFixed(1)}%"></i><u>−${lim}%</u><u>0%</u></span>`,c.attesa||c.dd==null?"—":npPc(c.dd),c.attesa||c.dd==null?"":npCl(c.dd),`limite −${lim}%`)   /* v9.644 color coding: il drawdown del mese e' un numero negativo, in rosso come gli altri */
   +col("anno",`Dal ${anno}`,cu.length>2?`<span class="np-l">${npLinee([[cu,"p",1]],62)}</span>`:"",npPc(t.cagr),npCl(t.cagr),"l'anno, costi inclusi");}
 // --- 2) asset allocation. Con un capitale piccolo la quota delle azioni scelte si compra con l'ETF S&P 500 (piano.azSp):
 //   allora e' UNA riga sola, S&P 500, con il peso delle due. Importo = quote intere x prezzo; il resto va nella riga in fondo.
 function npRighe(p){const pi=PIANO=piano(p),R=[];
  MACRO.forEach(g=>p.composizione.filter(c=>g[1].includes(c.classe)&&c.peso>0).forEach(c=>{
   if(c.k=="AZ"&&pi.azSp)return;const az=p.composizione.find(x=>x.k=="AZ"),peso=c.peso+(c.k=="SP500"&&pi.azSp&&az?az.peso:0);
   // v9.615 ogni riga dice se il suo importo e' COMPRATO (quote intere x prezzo) o TEORICO (obiettivo del modello: liquidita'
   //   sul conto, prezzo in arrivo, azioni che non ci stanno). Gli importi teorici sono ancora dentro l'avanzo del conto.
   if(c.k=="AZ"){const r=pi.righe.filter(x=>x.az),comp=r.reduce((a,x)=>a+(x.q||0)*(x.prezzo||0),0);R.push({c,peso,eur:comp||capitale*peso/100,teorico:!comp});return;}
   const r=pi.righe.find(x=>x.k==c.k),comprato=!!(r&&!r.cash&&r.q!=null&&r.prezzo);
   R.push({c,peso,r,con:c.k=="SP500"&&!!pi.azSp,eur:comprato?r.q*r.prezzo:r&&r.obi!=null?r.obi:capitale*peso/100,teorico:!comprato});}));
  const Q=npQuadra(R,pi.resto),scarto=Q.totale+Q.resto-capitale;
  // controllo di quadratura a ogni disegno: righe + avanzo = capitale. Se non torna si vede in console e nel Registro anomalie
  if(Math.abs(scarto)>Math.max(1,capitale*0.0005)){console.warn("[EdgeValor] portafogli: gli importi non quadrano",{profilo:p.id,capitale,totale:Q.totale,resto:Q.resto,scarto});
   window.ebErrore&&window.ebErrore("portafogli quadratura",`profilo ${p.id}, capitale ${capitale}: righe ${Math.round(Q.totale)} + avanzo ${Math.round(Q.resto)}, scarto ${Math.round(scarto)}`);}
  return {R,resto:Q.resto,totale:Q.totale};}
 // v9.615 QUADRATURA degli importi (Ya, 25/12/2026: "la somma dei controvalori deve coincidere con il capitale").
 //   avanzo = capitale - quote comprate (dal piano). Le righe TEORICHE mostrano soldi che sono ancora in quell'avanzo:
 //   si tolgono una volta sola, cosi' righe + avanzo del conto = capitale. Prima si toglievano solo le righe senza
 //   quote del piano: le azioni scelte che non ci stavano (e un mercato senza riga) comparivano due volte.
 function npQuadra(R,avanzo){const doppi=R.reduce((a,x)=>a+(x.teorico?x.eur:0),0);
  return {doppi,resto:Math.max(0,avanzo-doppi),totale:R.reduce((a,x)=>a+x.eur,0)};}
 const NP_COL={azioni:"#5b9bff","azioni singole":"var(--acc)",obbligazioni:"#4fd6a3",metalli:"#e9b44c","materie prime":"#f08a3c",crypto:"#a876ff",liquidita:"#566072"};
 function npDett(x,p){const c=x.c;
  if(c.k=="AZ"){const d=document.createElement("div");d.innerHTML=riga(c,p);const z=d.querySelector(".paz,.paz-vuoto");return z?`<div class="np-d pcomp">${z.outerHTML}</div>`:"";}
  const r=x.r||{},u=c.ue,q=r.cash?"resta sul conto del broker":r.q!=null?`${r.q} ${r.q==1?"quota":"quote"}${r.prezzo?` da ${fx(r.prezzo,2)} €`:""}`:"";
  const perche=c.k=="CASH"?(P.tasso_bce>0?`rende circa il tasso BCE, oggi ${fx(P.tasso_bce,2)}%`:""):c.trend!=null?`${pc(c.trend).replace("-","−")} dalla media a 200 giorni`:"";
  return `<div class="np-d"><p><b>${esc(r.nome||(u&&u.nome)||c.strumento||"")}</b><small>${[q,x.con?"compresa la quota delle azioni scelte":"",perche].filter(Boolean).join(" · ")}</small>${u&&u.nota&&c.k!="CASH"?`<small>${esc(u.nota)}</small>`:""}</p>${(r.isin||(u&&u.isin))&&!r.cash?`<button type="button" class="pisin" data-isin="${esc(r.isin||u.isin)}"><code>${esc(r.isin||u.isin)}</code><u>Copia</u></button>`:""}</div>`;}
 function npBorsa(){const e=window.ebMercati?ebMercati.stato("Europa"):null;if(!e)return "";
  return e.aperto?"Borsa aperta.":`${e.festivo?"Borsa chiusa per festività":"Borsa chiusa"}${e.prossima?`, riapre ${ebMercati.oraIt(e.prossima)}`:""}.`;}
 // v9.837 (Ya, 02/01/2027: "guardavo l'asset allocation ma non comprendevo che fosse per gennaio") DUE MOMENTI, MAI MESCOLATI.
 //   Tra l'ultimo prezzo del mese e la rotazione la pagina ha due composizioni: quella IN VIGORE (mese chiuso, p.mesi_chiusi[0])
 //   e quella DECISA che parte il giorno della rotazione. Un selettore le separa e una riga dice sempre che cosa si sta guardando.
 //   Fuori da quei giorni la composizione e' una sola: niente selettore, resta la riga con la data.
 let npQuale="ora";const NP_CL={SP500:"azioni",NASDAQ:"azioni",EAFE:"azioni",EM:"azioni",AZ:"azioni",GOLD:"metalli",COPPER:"metalli",WTI:"materie prime",US10Y:"obbligazioni",BTC:"crypto",CASH:"liquidita"};
 const npDue=p=>{const c=p.corrente||{},m=(p.mesi_chiusi||[])[0];return c.attesa&&!partita(c.dal)&&m&&(m.asset||[]).length?m:null;};
 const npGio1=d=>new Date(d+"T12:00:00Z").toLocaleDateString(EB_LOC,{day:"numeric",month:"long",timeZone:"UTC"}),npIni=x=>x.charAt(0).toUpperCase()+x.slice(1),npGio=d=>new Date(d+"T12:00:00Z").toLocaleDateString(EB_LOC,{weekday:"long",day:"numeric",month:"long",timeZone:"UTC"}),npMese=d=>new Date(d+"T12:00:00Z").toLocaleDateString(EB_LOC,{month:"long",timeZone:"UTC"});
 function npQuando(p){const en=typeof EB_LANG!="undefined"&&EB_LANG=="en",m=npDue(p),d=P.rotazione,r=(p.rotazioni||[])[0]||{},nm=k=>k=="AZ"?(en?"Selected stocks":"Azioni scelte"):esc(nomeK(k));
  if(!m)return `<div class="np-stato viva"><i></i><span>${en?`<b>In force</b> · since ${npGio1(d)}`:`<b>In vigore</b> · composizione di ${npMese(d)}`}</span></div>`;
  const ora=npQuale=="ora",usc=(r.usciti||[]).map(nm).join(en?" and ":" e "),ent=(r.entrati||[]).map(nm).join(" e ");
  return `<div class="np-due-m" role="tablist" aria-label="${en?"Which allocation":"Quale composizione"}">${[["ora",npIni(npMese(m.dal))],["poi",en?`From ${npGio1(d)}`:`A partire ${/^(?:8|11) /.test(npGio1(d))?"dall'":"dal "}${npGio1(d)}`]].map(x=>`<button type="button" role="tab" data-npq="${x[0]}" aria-selected="${npQuale==x[0]}" class="${npQuale==x[0]?"on":""}">${x[1]}</button>`).join("")}</div>
   <div class="np-stato ${ora?"viva":"poi"}"><i></i><span>${ora?(en?`<b>In force until ${npGio(d)}, at the open</b>${usc?` · then out: ${usc}`:""}${ent?` · in: ${ent}`:""}`:`<b>In vigore fino all'apertura di ${npGio(d)}</b>${usc||ent?` · poi ${[usc?`${(r.usciti||[]).length>1?"escono":"esce"} ${usc}`:"",ent?`${(r.entrati||[]).length>1?"entrano":"entra"} ${ent}`:""].filter(Boolean).join(", ")}`:""}`):(en?`<b>Not in force yet</b> · to be executed at the open on ${npGio(d)}`:`<b>Non ancora in vigore</b> · si esegue all'apertura di ${npGio(d)}`)}</span></div>`;}
 // v9.840 (Ya, 02/01/2027: "perche' quelli di dicembre non hanno l'ISIN?") anche la composizione in vigore si apre: strumento, ISIN da copiare,
 //   e per le azioni scelte i titoli comprati. Lo strumento e' quello di quel mese: P.strumenti.US10Y = Treasury senza copertura del cambio (la classe coperta parte da gennaio 2027)
 function npDettPrima(a,r){const en=typeof EB_LANG!="undefined"&&EB_LANG=="en",d=P.rotazione,esce=(r.usciti||[]).includes(a.k),quando=esce?(en?`leaves on ${npGio1(d)}`:`esce ${/^(?:8|11) /.test(npGio1(d))?"l'":"il "}${npGio1(d)}`):"";
  if(a.k=="AZ"){const T=(a.titoli||[]).filter(t=>t&&t.t);return `<div class="np-d"><p><b>${T.length} ${en?"companies, equal weight":"aziende, peso uguale"}</b><small>${T.map(t=>esc(t.n||t.t)).join(", ")}</small>${quando?`<small>${quando}</small>`:""}</p></div>`;}
  const u=a.k=="CASH"?(P.profili.flatMap(x=>x.composizione||[]).find(x=>x.k=="CASH")||{}).ue:(P.strumenti||{})[a.k];if(!u||!u.isin)return "";
  const nota=a.k=="CASH"&&P.tasso_bce>0?(en?`earns about the ECB rate, now ${fx(P.tasso_bce,2)}%`:`rende circa il tasso BCE, oggi ${fx(P.tasso_bce,2)}%`):quando;
  return `<div class="np-d"><p><b>${esc(u.nome||"")}</b>${nota?`<small>${nota}</small>`:""}</p><button type="button" class="pisin" data-isin="${esc(u.isin)}"><code>${esc(u.isin)}</code><u>${en?"Copy":"Copia"}</u></button></div>`;}
 function npPrima(p,m){const R=m.asset.filter(a=>a.w>0).sort((a,b)=>(a.k=="CASH")-(b.k=="CASH")||b.w-a.w),c=a=>NP_COL[NP_CL[a.k]]||"#566072";
  return npQuando(p)+`<div class="np-bar" aria-hidden="true">${R.map(a=>`<i style="flex:${a.w};background:${c(a)}"></i>`).join("")}</div>
   <div class="np-righe">${R.map(a=>{const d=npDettPrima(a,(p.rotazioni||[])[0]||{}),on=npAp==a.k&&!!d;return `<div class="np-r${on?" on":""}"><button type="button" data-npr="${a.k}" aria-expanded="${on}"><i style="background:${c(a)}"></i><b>${esc(a.nome)}</b><em>${fx(a.w,1)}%</em><strong>${eur(capitale*a.w/100)}</strong><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>${on?d:""}</div>`;}).join("")}</div>`;}
 function npAlloc(p){const m0=npDue(p);if(m0&&npQuale=="ora")return npPrima(p,m0);const A=npRighe(p);
  return npQuando(p)+`<div class="np-bar" aria-hidden="true">${A.R.map(x=>`<i style="flex:${x.peso};background:${NP_COL[x.c.classe]||"#566072"}"></i>`).join("")}</div>
   <div class="np-righe">${A.R.map(x=>{const on=npAp==x.c.k;return `<div class="np-r${on?" on":""}"><button type="button" data-npr="${x.c.k}" aria-expanded="${on}"><i style="background:${NP_COL[x.c.classe]||"#566072"}"></i><b>${esc(x.c.nome)}</b><em data-npp="${x.peso}">${fx(x.peso,1)}%</em><strong>${eur(x.eur)}</strong><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>${on?npDett(x,p):""}</div>`;}).join("")}</div>
   <p class="np-no" data-npresto="${Math.round(A.resto)}">${A.resto>=1?`Restano sul conto ${eur(A.resto)}, avanzo delle quote intere. `:""}${npBorsa()}</p>${npPausa(p)}`;}
 // v9.836 perche' c'e' tanta liquidita': i mercati in pausa (sotto la media a 200 giorni) e quanto valgono insieme. Sotto il 10% non si scrive
 function npPausa(p){const X=(p.esclusi||[]).filter(e=>e&&e.base>0),q=X.reduce((a,e)=>a+e.base,0);if(q<10)return "";const en=typeof EB_LANG!="undefined"&&EB_LANG=="en",N=X.map(e=>esc((en?typeof NOMI_EN!="undefined"&&NOMI_EN[e.k]:"")||((p.base||[]).find(b=>b.k==e.k)||{}).nome||e.k)).join(", ");
  return `<p class="np-ordine" data-npausa="${q.toFixed(1)}">${en?`${N}: below their 200-day average, so their ${fx(q,0)}% stays in cash until the price is back above.`:`${N}: sotto la media a 200 giorni, quindi il loro ${fx(q,0)}% resta in liquidità finché il prezzo non torna sopra.`}</p>`;}
 const npTesta=(t,dx,ap)=>`<header><h3>${t}</h3>${dx||""}${ap?`<button type="button" class="np-ap" data-npan="${ap}" aria-label="Apri il dettaglio: ${t}">›</button>`:""}</header>`;
 // v9.648 (Ya, 26/12/2026: spazio vuoto sotto il grafico "Dal vivo", accanto al Simulato che ha la striscia del drawdown)
 //   DRAWDOWN DAL VIVO: per ogni giorno, quanto il portafoglio (area rossa) e l'S&P 500 (tratteggio) stanno sotto il loro
 //   massimo toccato dall'inizio del registro. Stessa lettura della striscia del Simulato, sugli stessi giorni del grafico
 //   sopra. Serie in %: dal rendimento cumulato r si ricava il valore (1 + r/100), il suo massimo progressivo (mai sotto
 //   il valore di partenza) e la distanza dal massimo. Sotto 5 giorni di registro la striscia non si mostra.
 // v9.660 ATTENZIONE: i numeri del drawdown NON portano "data-npv". Quel marcatore e' riservato ai due rendimenti in
 //   testa alla card (profilo e S&P 500): il controllo "Portafogli, dal vivo" (50_controlli.js) li legge tutti e li
 //   confronta col dato. Con data-npv anche sul drawdown il Registro anomalie segnalava "atteso -1,2% +3,4%, mostrato
 //   -1,2% +3,4% -8,6% -8,3%" a ogni giro (dal 26/12/2026 alle 22, v9.648).
 const npDD=a=>{let m=1;return a.map(r=>{const v=1+r/100;if(v>m)m=v;return (v/m-1)*100;});};
 function npVivoDD(S,id){if(S.p.length<5)return "";const dp=npDD(S.p),ds=npDD(S.sp),RG=(P.reale_g||{}),vp=((RG.profili||{})[id]||{}).dd,vs=(RG.sp||{}).dd,lo=Math.min(...dp,...ds,-0.5),H=50,Y=v=>(2+v/lo*(H-6)).toFixed(1),n=dp.length-1,
   d=v=>v.map((y,i)=>(i?"L":"M")+(i/n*400).toFixed(1)+" "+Y(y)).join(""),mp=vp!=null?vp:Math.min(...dp),ms=vs!=null?vs:Math.min(...ds);   // v9.840 il numero e' quello del motore (dalle % arrotondate usciva -5,5% invece di -5,4%)
  return `<div class="np-ddv"><div class="np-ddh"><span>Drawdown</span><span class="np-ddn"><b class="${npCl(mp)}">${npPc(mp)}</b><small>S&amp;P 500 <b>${npPc(ms)}</b></small></span></div>
   <div class="np-ddg"><svg viewBox="0 0 400 ${H}" preserveAspectRatio="none" aria-hidden="true"><path class="a" d="${d(dp)}L400 2L0 2Z"/><path class="b" d="${d(ds)}"/><path class="p" d="${d(dp)}"/></svg><i hidden></i></div></div>`;}
 // v9.649 (Ya, 26/12/2026: "da analista, cosa manca") VERDETTO: il dal vivo si sta comportando come il Simulato?
 //   Stessa misura sui due lati: la curva settimanale del profilo (p.curva), che contiene sia la storia simulata sia le
 //   settimane dal vivo. Si prendono le L settimane dal vivo e si confrontano con TUTTI i periodi di L settimane della
 //   storia simulata: in quanti il drawdown e' stato uguale o peggiore, in quanti il rendimento uguale o piu' basso.
 //   Soglie: meno dell'1% dei periodi = fuori intervallo; meno del 5% = sotto la norma; meno del 10% = vicino al limite; altrimenti nella norma.
 //   Servono almeno 4 settimane dal vivo e 100 periodi di storia, altrimenti la riga non compare.
 function npVerdetto(p,dal){const c=p.curva||[];let k0=-1;for(let k=0;k<c.length;k++)if(c[k][0]<dal)k0=k;const L=c.length-1-k0;
  if(k0<0||L<4||k0-L<100)return null;
  const mdd=(a,b)=>{let m=c[a][1],d=0;for(let k=a;k<=b;k++){const v=c[k][1];if(v>m)m=v;if(v/m-1<d)d=v/m-1;}return d;};
  const rl=c[c.length-1][1]/c[k0][1]-1,dl=mdd(k0,c.length-1);let n=0,nd=0,nr=0;
  for(let k=L;k<=k0;k++){n++;if(mdd(k-L,k)<=dl+1e-12)nd++;if(c[k][1]/c[k-L][1]-1<=rl+1e-12)nr++;}
  const q=Math.min(nd,nr)/n,st=q<.01?"fuori":q<.05?"bassa":q<.1?"limite":"norma";   // v9.801 (ispezione del 01/01/2027) tra 5 e 10 su 100: 59 su 1078 non e' "nella norma" verde
  console.log("[portafogli] verdetto dal vivo",p.id,{settimane:L,periodi:n,dd_vivo:+(dl*100).toFixed(2),dd_peggiori:nd,rend_vivo:+(rl*100).toFixed(2),rend_inferiori:nr,stato:st});
  return {L,n,nd,nr,dl:dl*100,rl:rl*100,st};}
 function npVerdettoHTML(p,dal){const V=npVerdetto(p,dal);if(!V)return "";
  const T={norma:["Nella norma","up"],limite:["Vicino al limite","mid"],bassa:["Sotto la norma","mid"],fuori:["Fuori intervallo","down"]}[V.st],m=x=>String(x).replace(/\B(?=(\d{3})+$)/g,EB_LOC=="en-US"?",":".");   // 1.079: il separatore delle migliaia anche a 4 cifre
  const usaDD=V.nd<=V.nr,riga=usaDD?`Drawdown uguale o più ampio in <b>${m(V.nd)} su ${m(V.n)}</b> periodi di ${V.L} settimane`:`Rendimento uguale o più basso in <b>${m(V.nr)} su ${m(V.n)}</b> periodi di ${V.L} settimane`;
  return `<div class="np-vd ${T[1]}"><span class="np-vdl">Rispetto al Simulato<details class="info"><summary title="Come si legge" aria-label="Informazioni">i</summary><div>Confronta le ${V.L} settimane dal vivo con tutti i periodi di ${V.L} settimane del Simulato, su chiusure settimanali. Nella norma: è successo in almeno 10 periodi su 100. Vicino al limite: tra 5 e 10 su 100. Sotto la norma: tra 1 e 5 su 100. Fuori intervallo: in meno di 1 su 100.</div></details></span><b>${T[0]}</b><small>${riga}</small></div>`;}
 // --- 3) dal vivo e simulato
 function npVivo(p){const S=npSerie(p.id);if(!S)return "";const u=a=>a[a.length-1],D=d=>new Date(d+"T12:00:00Z").toLocaleDateString(EB_LOC=="en-US"?"en-GB":EB_LOC,{day:"numeric",month:"short",timeZone:"UTC"});
  return `<div class="np-c np-vivo">${npTesta("Dal vivo",`<em class="np-pil">dal ${D(S.d[0])}</em>`,"registro")}
   <div class="np-num"><span class="p"><small>${esc(p.nome)}</small><b data-npv="p" class="${npCl(u(S.p))}">${npPc(u(S.p))}</b></span><span class="b"><small>S&amp;P 500</small><b data-npv="b" class="${npCl(u(S.sp))}">${npPc(u(S.sp))}</b></span></div>
   <div class="np-g">${npLinee([[S.sp,"b"],[S.p,"p",1]],170,1)}<i hidden></i><b class="np-pt b" hidden></b><b class="np-pt p" hidden></b><div class="np-tip" hidden></div></div>${npVivoDD(S,p.id)}<div class="np-x"><span>${D(S.d[0])}</span><span class="np-gi"></span><span>${D(u(S.d))}</span></div>${npVerdettoHTML(p,S.d[0])}</div>`;}
 // v9.801 quanto pesa il Bitcoin sul passato del profilo: riga visibile (prima stava solo nel fumetto). Dati: p.senza_btc, la stessa storia con quella quota in liquidita'
 function npBtc(p){const b=p.senza_btc,t=p.stat.totale||{};if(!b||b.cagr==null||t.cagr==null)return "";
  return `<div class="np-vd np-btc"><span class="np-vdl">Senza Bitcoin<details class="info"><summary title="Come si legge" aria-label="Informazioni">i</summary><div>La stessa storia dal ${(t.dal||"").slice(0,4)} con la quota di Bitcoin (${fx(b.quota,1)}%) lasciata in liquidità. Drawdown massimo ${npPc(b.maxdd)}, contro ${npPc(t.maxdd)} con il Bitcoin.</div></details></span><b class="${npCl(b.cagr)}">${npPc(b.cagr)} l'anno</b><small>Il ${fx(b.quota,1)}% di Bitcoin vale <b>${fx(t.cagr-b.cagr,1)} punti su ${fx(t.cagr,1)}</b> di rendimento annuo</small></div>`;}
 // v9.840 QUANDO e' successo il drawdown mostrato: due periodi con lo stesso numero si capiscono (e' lo stesso momento)
 function npQuandoDD(p,S,t){const d=hPer=="tutto"||!S?t.maxdd_data:S.ddA;return /^\d{4}-\d\d-\d\d$/.test(d||"")?new Date(d+"T12:00:00Z").toLocaleDateString(EB_LOC,{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}):"";}
 function npSim(p){const t=p.stat.totale||{},anno=(t.dal||"").slice(0,4),F=hFin(p,t,anno),S=hStat(p,hPer),dd=hPer=="tutto"||!S?t.maxdd:S.dd,B=rifP(p);
  return `<div class="np-c np-sim">${npTesta("Simulato",`<div class="phper np-per" role="tablist" aria-label="Periodo">${HPER.map(([k,n])=>`<button type="button" role="tab" data-hp="${k}" aria-selected="${hPer==k}" class="${hPer==k?"on":""}">${n}</button>`).join("")}</div>`,"storico")}
   <div class="np-num"><span class="p"><small><span class="phcap-s">${eur(capitale)}</span> diventano</small><b class="phfin" data-f="${F.f??""}">${F.f!=null?eur(capitale*F.f):"—"}</b></span><span class="d"><small>Drawdown massimo</small><b class="np-ddm ${npCl(dd)}">${npPc(dd)}</b><small class="np-ddq">${npQuandoDD(p,S,t)}</small></span></div>
   <div class="phg">${hGraf(p).svg}</div>${(B.curva||[]).length?`<p class="np-leg"><small></small>${esc(B.nome||B.corto||"Riferimento")}</p>`:""}${npBtc(p)}</div>`;}
 // --- 4) pulsanti e pannelli: le sezioni di prima, con le stesse funzioni
 const NP_ICO={rotazioni:"M4 7h13l-3-3M20 17H7l3 3",rischio:"M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z",crisi:"M3 17l6-6 4 4 8-8",confronto:"M5 20V10M12 20V4M19 20v-7",conto:"M3 7h18v12H3zM3 11h18M16 15h2",piano:"M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2",pdf:"M12 4v11M7 11l5 5 5-5M5 20h14"};
 const NP_VOCI=[["rotazioni","Rotazioni"],["rischio","Rischio del mese"],["crisi","Crisi storiche"],["confronto","Confronto profili"],["conto","Il mio conto"],["piano","Piano personale"],["pdf","Scarica PDF"]];
 const NP_TIT={rotazioni:"Rotazioni",rischio:"Rischio del mese",crisi:"Crisi storiche",confronto:"Confronto profili",conto:"Il mio conto",registro:"Dal vivo",storico:"Simulato"};
 function npCorpo(p,k){
  if(k=="rotazioni")return PREM?`<div class="pbasso">${rotazioni(p)}</div>`:ebBlocco("Rotazioni del portafoglio","Mercati entrati, usciti e tenuti a ogni controllo mensile.",{velo:true,righe:5});
  if(k=="rischio"){const q=p.rischio_quote;return contro(p)+(PREM?`<div class="card np-risk">${difesaRiga(p)}${npNota(p)}${q&&q.quote?`<div class="np-quote"><small>Da dove viene il rischio</small>${p.composizione.filter(c=>c.k!="CASH"&&q.quote[c.k]!=null).sort((a,b)=>q.quote[b.k]-q.quote[a.k]).map(c=>`<div><span>${esc(c.nome)}</span><i><s style="width:${Math.max(0,Math.min(100,q.quote[c.k]))}%"></s></i><b>${Math.round(q.quote[c.k])}%</b></div>`).join("")}</div>`:""}</div>`:"");}
  if(k=="crisi"){SEZ.crisi=true;return crisiHTML(p)+profiloRischio(p);}
  if(k=="confronto")return confronto();
  if(k=="conto")return PREM?`<div class="card pconto" id="pconto">${contoHTML(p)}</div><div class="card pesec np-come"><h3 class="pesec-t">Come eseguire</h3><div class="pacq-f" id="pacq">${acquistoPiede(p)}</div></div>`:ebBlocco("Il mio conto","Confronta i tuoi investimenti con il portafoglio modello.",{velo:true,righe:5});
  if(k=="storico"){const t=p.stat.totale||{};return `<div class="card">${hNum(p,t,(t.dal||"").slice(0,4))}</div><div class="vfswitch pper">${[["tutto","Tutto"],["oos","Dal 2016"]].map(x=>`<button data-per="${x[0]}" class="${per==x[0]?"on":""}">${x[1]}</button>`).join("")}</div><div class="card pgraf">${curva(p)}</div>`;}
  if(k=="registro")return `<div class="pdash-qui"></div>`;
  return "";}
 // mese difficile e rischio dal cambio (prima stavano nella card dello storico)
 function npNota(p){const Q=p.rischio_quote;if(!Q)return "";
  return `<div class="phrk3">${Q.mese95!=null?`<div><em>Mese difficile</em><b class="${Q.mese95<0?"down":""}">${pc(Q.mese95)}</b><span>${eur(Math.round(capitale*Q.mese95/100))} &middot; 1 mese su 20</span></div>`:""}${Q.cambio!=null?`<div><em>Rischio dal cambio</em><b>${Q.cambio}%</b><span>euro / dollaro</span></div>`:""}</div>`+npOrdine();}
 // v9.836 (ispezione del 02/01/2027) quando l'Aggressivo oscilla meno del Conservativo la scheda dice il perche': le sue
 //   azioni sono sotto la media a 200 giorni e quella quota e' in liquidita'. La riga sparisce da sola quando l'ordine torna normale.
 function npOrdine(){const v=id=>{const p=P.profili.find(x=>x.id==id);return p&&p.rischio_quote&&p.rischio_quote.vol!=null?p.rischio_quote.vol:null;},c=v("conservativo"),m=v("moderato"),a=v("aggressivo");
  if(c==null||m==null||a==null||a>=c)return "";const en=typeof EB_LANG!="undefined"&&EB_LANG=="en",f=x=>fx(x,1)+"%";
  return `<p class="np-ordine" data-noT>${en?`Estimated volatility this month: Conservative ${f(c)}, Moderate ${f(m)}, Aggressive ${f(a)}. The order is reversed because the Aggressive stocks are in cash (200-day filter).`:`Volatilità stimata questo mese: Conservativo ${f(c)}, Moderato ${f(m)}, Aggressivo ${f(a)}. L'ordine è invertito perché le azioni dell'Aggressivo sono in liquidità (filtro a 200 giorni).`}</p>`;}
 function disegnaN(p){const pd=$("pdash");if(pd&&el.contains(pd)&&el.parentNode)el.parentNode.insertBefore(pd,el);if(pd)pd.hidden=true;
  if(npPan=="storico"&&per=="live")per="tutto";
  const vp=el.querySelector(".np-pan"),sy=vp&&vp.dataset.k==npPan?vp.scrollTop:0;el.dataset.vista="nuova";
  el.innerHTML=`<div class="np">
   <div class="np-c np-hero"><div class="np-top"><h2>Portafogli <details class="info"><summary title="Come funziona" aria-label="Come funziona">i</summary><div>${esc(p.descr||"")}<br>Una rotazione al mese, solo acquisti. Numeri in euro.<br><b>Costi inclusi</b>: 0,10% su ogni acquisto e vendita, già tolto dai risultati. Le commissioni del tuo broker si aggiungono in «Il mio conto».<br><b>Limite</b>: il drawdown massimo previsto per il profilo.</div></details></h2>
     <div class="pseg np-seg" role="tablist" aria-label="Profilo">${P.profili.map(x=>`<button role="tab" aria-selected="${x.id==sel}" class="${x.id==sel?"on":""}" data-p="${x.id}">${x.nome}</button>`).join("")}</div></div>
    <div class="np-tre">${npTre(p)}</div></div>${testa()}
   ${PREM?`<div class="np-c np-all">${npTesta("Asset allocation",`<label class="np-cap" title="Il tuo capitale"><input type="text" inputmode="numeric" value="${mil(capitale)}" aria-label="Il tuo capitale in euro"><span>€</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg></label>`)}<p class="np-min" hidden>Minimo ${eur(CAP_MIN)}</p><div class="np-allq">${npAlloc(p)}</div></div>`
    :ebBlocco("Asset allocation","Ogni mercato del portafoglio con peso, ISIN e importo sul tuo capitale.",{velo:true,righe:8})}
   <div class="np-due">${npVivo(p)}${npSim(p)}</div>
   <div class="np-al">${NP_VOCI.filter(v=>v[0]!="pdf"||PREM&&window.ebPdf).map(([k,t])=>`<button type="button" data-npan="${k}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${NP_ICO[k]}"/></svg><b>${t}</b><span aria-hidden="true">›</span></button>`).join("")}</div></div>
   ${npPan?`<div class="np-velo"></div><div class="np-pan" data-k="${npPan}" role="dialog" aria-modal="true" aria-label="${NP_TIT[npPan]}"><div class="np-pt"><h3>${NP_TIT[npPan]}</h3><button type="button" class="np-x-ch" aria-label="Chiudi">✕</button></div>${npCorpo(p,npPan)}</div>`:""}`;
  document.documentElement.classList.toggle("np-aperto",!!npPan);
  const q=el.querySelector(".pdash-qui");if(q&&pd){q.replaceWith(pd);pd.hidden=false;window.dispatchEvent(new Event("resize"));}
  lega(p);npLega(p);const pan=el.querySelector(".np-pan");if(pan)pan.scrollTop=sy;}
 function npApri(k){if(k=="pdf")return;npScorri=scrollY;npPan=k;console.info("[EdgeValor] portafogli: aperto",k);ridisegna();}
 function npChiudi(){if(!npPan)return;npPan=null;ridisegna();scrollTo({top:npScorri,behavior:"instant"});}
 function npLega(p){
  el.querySelectorAll("[data-npan]").forEach(b=>b.onclick=()=>{if(b.dataset.npan=="piano"){if(window.ebPiano)ebPiano.apri();return;}if(b.dataset.npan=="pdf"){const l=b.querySelector("b");if(window.ebPdf&&!b.disabled){b.disabled=true;l.textContent="Preparo il PDF…";Promise.resolve().then(pdfPort).catch(e=>{console.warn("[EdgeValor] portafogli: PDF",e);try{ebErrore("Portafogli: PDF",e);}catch(_){}}).finally(()=>{b.disabled=false;l.textContent="Scarica PDF";});}return;}npApri(b.dataset.npan);});
  const v=el.querySelector(".np-velo"),x=el.querySelector(".np-x-ch");if(v)v.onclick=npChiudi;if(x)x.onclick=npChiudi;
  npLegaR(p);
  // capitale: le righe e il grafico si ricalcolano mentre si scrive; sotto il minimo restano sull'ultimo valore valido
  const ci=el.querySelector(".np-cap input"),mi=el.querySelector(".np-min");
  if(ci){const larga=()=>{ci.style.width=Math.max(5,ci.value.length)+"ch";};larga();
   ci.oninput=()=>{const n=+ci.value.replace(/\D/g,""),ko=n<CAP_MIN;larga();ci.classList.toggle("err",ko);mi.hidden=!ko;if(!ko){capitale=n;npSoldi(p);}};
   ci.onblur=()=>{ci.classList.remove("err");mi.hidden=true;ci.value=mil(capitale);larga();try{localStorage.setItem("ebCapitale",capitale);}catch(e){}};
   ci.onkeydown=e=>{if(e.key=="Enter")ci.blur();};}
  // lettura sul grafico "Dal vivo": giorno e valori al posto dei totali
  const g=el.querySelector(".np-g"),S=g&&npSerie(p.id);
  if(g&&S){const c=g.querySelector("i"),D=el.querySelector(".np-gi"),V=k=>el.querySelector(`[data-npv="${k}"]`),n=S.d.length-1;
   // v9.628 (Ya, 25/12/2026: -5,0% letto in bianco accanto a una linea verde acqua) i due numeri hanno il colore del
   //   segno, come nel resto del terminale: verde sopra zero, rosso sotto. Vale anche mentre si scorre il grafico.
   const metti=i=>{V("p").textContent=npPc(S.p[i]);V("p").className=npCl(S.p[i]);V("b").textContent=npPc(S.sp[i]);V("b").className=npCl(S.sp[i]);};
   // v9.629 (Ya, 26/12/2026: "la linea verticale mi segue e mi mostra periodo, prezzo e altri dati, asse preciso"): oltre
   //   alla linea, un punto su ciascuna delle due curve nel giorno scelto, un riquadro con data, i due rendimenti e la
   //   differenza in punti, e la data scritta sotto la linea (non piu' al centro). Stessa scala di npLinee (170, con lo zero).
   const tutti=S.p.concat(S.sp,[0]),lo=Math.min(...tutti),hi=Math.max(...tutti),yPc=v=>(170-4-(v-lo)/((hi-lo)||1)*(170-8))/170*100;
   const DDp=npDD(S.p),DDs=npDD(S.sp),cd=el.querySelector(".np-ddg i"),gd=el.querySelector(".np-ddg");   // v9.648 striscia del drawdown
   const pp=g.querySelector(".np-pt.p"),pb=g.querySelector(".np-pt.b"),tip=g.querySelector(".np-tip"),punti=v=>(v>=0?"+":"−")+Math.abs(v).toFixed(1).replace(".",",")+" punti";
   let raf=0,ult=null;
   const disegna=()=>{raf=0;if(!ult)return;const r=g.getBoundingClientRect(),i=Math.max(0,Math.min(n,Math.round((ult-r.left)/r.width*n))),x=i/n*100;
    c.hidden=pp.hidden=pb.hidden=tip.hidden=false;c.style.left=x+"%";pp.style.left=pb.style.left=x+"%";pp.style.top=yPc(S.p[i])+"%";pb.style.top=yPc(S.sp[i])+"%";metti(i);
    D.textContent=gg(S.d[i]);D.style.left=Math.max(34,Math.min(r.width-34,x/100*r.width))+"px";D.classList.add("on");
    const df=S.p[i]-S.sp[i];tip.innerHTML=`<b>${gg(S.d[i])}</b><span class="p"><small></small>${esc(p.nome)}<em class="${npCl(S.p[i])}">${npPc(S.p[i])}</em></span><span class="b"><small></small>S&amp;P 500<em class="${npCl(S.sp[i])}">${npPc(S.sp[i])}</em></span><span><small></small>Differenza<em class="${npCl(df)}">${punti(df)}</em></span>${cd?`<span class="d"><small></small>Drawdown<em class="${npCl(DDp[i])}">${npPc(DDp[i])}</em></span><span class="db"><small></small>Drawdown S&amp;P 500<em>${npPc(DDs[i])}</em></span>`:""}`;
    if(cd){cd.hidden=false;cd.style.left=x+"%";}
    const tw=tip.offsetWidth,px=x/100*r.width,sin=px+14+tw>r.width;tip.style.transform=`translate(${Math.round(Math.max(0,sin?px-14-tw:px+14))}px,4px)`;};
   const mv=e=>{ult=e.clientX;if(!raf)raf=requestAnimationFrame(disegna);};
   const via=()=>{ult=null;c.hidden=pp.hidden=pb.hidden=tip.hidden=true;if(cd)cd.hidden=true;D.textContent="";D.classList.remove("on");metti(n);};
   // col mouse sparisce all'uscita; col dito resta sull'ultimo giorno finche' non si tocca fuori dal grafico
   g.addEventListener("pointermove",mv);g.addEventListener("pointerdown",mv);g.addEventListener("pointerleave",e=>{if(e.pointerType!="touch")via();});
   if(gd){gd.addEventListener("pointermove",mv);gd.addEventListener("pointerdown",mv);gd.addEventListener("pointerleave",e=>{if(e.pointerType!="touch")via();});}   // v9.648 il mirino segue anche sulla striscia
   g._via=via;if(!el._vivoFuori){el._vivoFuori=1;document.addEventListener("pointerdown",e=>{const gg2=el.querySelector(".np-g");if(gg2&&gg2._via&&!(e.target&&e.target.closest&&e.target.closest(".np-g,.np-ddg")))gg2._via();},true);}}}
 function npLegaR(p){el.querySelectorAll("[data-npq]").forEach(b=>b.onclick=()=>{npQuale=b.dataset.npq;npSoldi(p,true);});el.querySelectorAll("[data-npr]").forEach(b=>b.onclick=()=>{npAp=npAp==b.dataset.npr?null:b.dataset.npr;npSoldi(p,true);});}
 // righe dell'allocazione: ridisegnate da sole quando cambiano capitale, prezzi del giorno o riga aperta
 function npSoldi(p,riga_){const a=el.querySelector(".np-allq");if(a&&PREM){a.innerHTML=npAlloc(p);npLegaR(p);legaRighe(a);}
  if(riga_)return;const f=el.querySelector(".np-sim .phfin"),s=el.querySelector(".np-sim .phcap-s"),g=el.querySelector(".np-sim .phg");
  if(f&&f.dataset.f)f.textContent=eur(capitale*(+f.dataset.f));if(s)s.textContent=eur(capitale);if(g)g.innerHTML=hGraf(p).svg;}
 // prezzi del giorno arrivati: si aggiornano mese e importi, senza toccare il pannello aperto
 function npVivi(p){const t=el.querySelector(".np-tre");if(t)t.innerHTML=npTre(p);const c=el.querySelector(".np-cap input");if(c!==document.activeElement)npSoldi(p);}
 addEventListener("keydown",e=>{if(e.key=="Escape"&&npPan&&!document.querySelector(".cmodal"))npChiudi();});
 {const sz=el.closest("section");if(sz)new MutationObserver(()=>{if(npPan&&!sz.classList.contains("on"))npChiudi();}).observe(sz,{attributes:true,attributeFilter:["class"]});}
 {let era=npOn();new MutationObserver(()=>{const o=npOn();if(o!==era){era=o;disegna();}}).observe(document.documentElement,{attributes:true,attributeFilter:["class"]});}
 window.ebPortNuovo={usa:v=>{npRotta=!v;npPan=null;document.documentElement.classList.remove("np-aperto");disegna();},apri:k=>npOn()&&(npApri(k),true),stato:()=>{const p=P.profili.find(x=>x.id==sel),A=PREM?npRighe(p):null;
  return {nuova:npOn(),profilo:sel,mese:(M=>M?M.v:null)(window.ebMeseOra&&ebMeseOra(p)),dd:(p.corrente||{}).dd,attesa:!!(p.corrente||{}).attesa,cagr:(p.stat.totale||{}).cagr,righe:A&&A.R.length,pesi:A&&A.R.reduce((a,x)=>a+x.peso,0),soldi:A&&A.totale+A.resto,capitale,vivo:(S=>S?[S.p[S.p.length-1],S.sp[S.sp.length-1]]:null)(npSerie(sel))};}};
 disegna();
})();}catch(e){fail('Portafogli','port',e);}
