// v9.450 GIORNO VERO DEL REPORT COT (Ya, 18/12/2026: "report del 17, oggi giovedì: è un errore?"):
//   di norma il dato e' del martedi' e la CFTC lo pubblica il venerdi' (+3 giorni); con le festivita' la CFTC sposta
//   il calendario (es. dato di lunedi' 14/12/2026 pubblicato mercoledi' 16/12). Le etichette usano il giorno reale del dato.
function cotGiorno(d){try{return ["domenica","luned\u00ec","marted\u00ec","mercoled\u00ec","gioved\u00ec","venerd\u00ec","sabato"][new Date(Date.parse(d+"T12:00Z")).getUTCDay()];}catch(e){return "";}}
function cotUscita(d){try{const t=Date.parse(d+"T12:00Z"),g=new Date(t).getUTCDay();return new Date(t+(g==1?2:3)*864e5).toISOString().slice(0,10);}catch(e){return d;}}
/* ---------- grafico a candele (TradingView) ----------
   Clic su una scheda, una riga di tabella o uno strumento -> si apre un pannello con il grafico a candele.
   Il widget gratuito di TradingView si carica SOLO al primo clic (la dashboard resta veloce e funziona offline).
   Timeframe: D (giornaliero), H4, H1, W. Pulsante "Schermo intero" e link per aprire il grafico su tradingview.com.
   Simboli: config.py -> TV_SYMBOLS (strumenti) e TV_PAIRS (coppie speciali); le altre coppie usano "FX:NOME". */
try{
var TV={spec:null,iv:"D",caricato:null};
/* v9.55 SIMBOLI PER IL GRAFICO INCORPORATO (controllati uno per uno il 27/11/2026): il widget gratuito di TradingView
   NON mostra i future di CBOT, CME, NYMEX, COMEX e ICE ("simbolo non valido": serve l'abbonamento ai dati di borsa).
   Qui il CFD equivalente che il widget mostra (stesse unita' del future dove possibile: centesimi per caffe', cotone, zucchero).
   [simbolo, quotato al contrario]. null = nessun simbolo incorporabile: messaggio e link al grafico su TradingView.
   Il pulsante "TradingView" in alto apre sempre il future vero (config.py -> TV_SYMBOLS). */
const WIDGET={CORN:["CAPITALCOM:CORN"],SOY:["CAPITALCOM:SOYBEAN"],SOYOIL:["CAPITALCOM:SOYBEANOIL"],SOYMEAL:["CAPITALCOM:SOYBEANMEAL"],
 WHEAT:["CAPITALCOM:WHEAT"],KCWHEAT:["CAPITALCOM:WHEAT","grano di Chicago (simile)"],SUGAR:["PEPPERSTONE:SUGAR"],COFFEE:["PEPPERSTONE:COFFEE"],
 COCOA:["PEPPERSTONE:COCOA"],COTTON:["PEPPERSTONE:COTTON"],OJ:["CAPITALCOM:ORANGEJUICE"],CATTLE:["CAPITALCOM:LIVECATTLE"],
 FEEDER:["CAPITALCOM:FEEDERCATTLE"],HOGS:["CAPITALCOM:LEANHOGS"],HEATOIL:["CAPITALCOM:HEATINGOIL"],GASOLINE:["CAPITALCOM:GASOLINE"],
 NATGAS:["CAPITALCOM:NATURALGAS"],COPPER:["CAPITALCOM:COPPER"],
 // tassi: il future vale 100 meno il tasso; il grafico mostra il tasso (FRED) -> quotato al contrario
 FEDFUNDS:["FRED:DFF","tasso effettivo dei Fed Funds",true],SOFR:["FRED:SOFR","tasso SOFR",true],RICE:null,MILK:null};
/* strumento quotato al contrario nel grafico che si vede (flussi, fasce e avviso in testata seguono il grafico) */
function invDi(k){const w=WIDGET[k];return w?!!w[2]:!!(((D.tv||{})[k]||{}).inv);}
function tvInfo(spec){const t=spec.slice(0,1),k=spec.slice(2);
 // v9.202 MONETE CRIPTO (spec "c:<sigla>", dalla ricerca e dal profilo della scheda Crypto): niente COT, grafico nostro
 if(t=="c"){const m=((D.crypto||{}).monete||[]).find(x=>x.s==k)||{};return {sym:"CRYPTO:"+k+"USD",nome:m.n||k,label:null,score:null,inv:false,sotto:`${m.cat?T(m.cat)+" · ":""}${k}`};}
 if(t=="p"){const p=D.pairs.find(x=>x.pair==k)||{};return {sym:(D.tvp&&D.tvp[k])||("FX:"+k),nome:k,label:p.label,score:p.score,inv:false,sotto:p.base&&p.quote?`${nm(p.base)} / ${nm(p.quote)}`:""};}
 const a=D.assets[k]||{},tv=(D.tv&&D.tv[k])||{};return {sym:tv.s,nome:nm(k),label:a.label,score:a.score,inv:invDi(k),sotto:`${a.group||""} · ${k}`};}   /* v9.562 titolo nella lingua del terminale ("Oro"), non ripetuto nella riga sotto */
function caricaTV(){if(TV.caricato)return TV.caricato;
 TV.caricato=new Promise((ok,ko)=>{const s=document.createElement("script");s.src="https://s3.tradingview.com/tv.js";s.async=true;
  s.onload=()=>window.TradingView?ok():ko(new Error("TradingView non disponibile"));s.onerror=()=>{TV.caricato=null;ko(new Error("impossibile caricare TradingView (sei offline?)"));};document.head.appendChild(s);});
 return TV.caricato;}
function disegnaTV(){const info=tvInfo(TV.spec),box=$("tvchart");box.innerHTML="";
 // v9.55 simbolo incorporabile (WIDGET) al posto del future che il widget non mostra
 const k=TV.spec.slice(2),w=TV.spec[0]=="a"&&k in WIDGET?WIDGET[k]:undefined,simbolo=w?w[0]:info.sym;
 if(w===null||!simbolo){box.innerHTML=`<div class="tvmsg">Il grafico di questo mercato si vede solo sul sito di TradingView.${info.sym?` <a href="https://www.tradingview.com/chart/?symbol=${encodeURIComponent(info.sym)}" target="_blank" rel="noopener">Apri il grafico &#x2197;</a>`:""}</div>`;return;}
 // SCHELETRO DI ATTESA (v6.49): lo script di TradingView arriva da internet e puo' metterci qualche secondo.
 // Al posto del riquadro vuoto si vede la sagoma del grafico (barra in alto, assi e candele) che "respira".
 box.innerHTML=`<div class="tvsk" aria-hidden="true"><div class="tvsk-top"><i class="sk" style="width:110px;height:13px"></i><i class="sk" style="width:150px;height:13px"></i><i class="sk" style="width:70px;height:13px"></i></div>
  <div class="tvsk-corpo"><div class="tvsk-barre">${Array(26).fill(0).map((_,i)=>`<i class="sk" style="height:${22+((i*37)%62)}%"></i>`).join("")}</div>
   <div class="tvsk-assi">${Array(5).fill('<i class="sk" style="width:38px;height:11px"></i>').join("")}</div></div></div>`;
 const scuro=true;   // tema unico blu notte: grafico sempre scuro
 caricaTV().then(()=>{new TradingView.widget({container_id:"tvchart",autosize:true,symbol:simbolo,interval:TV.iv,
   // "range" = periodo visibile. ATTENZIONE: TradingView adatta il timeframe al range (3M->1h, 12M->D, 60M->W),
   // quindi lo abbiniamo solo dove coincide; per H4 nessun range (mostra le ultime ~300 candele).
   ...({"60":{range:"3M"},"D":{range:"12M"},"W":{range:"60M"}}[TV.iv]||{}),
   timezone:"Europe/Rome",theme:scuro?"dark":"light",style:"1",locale:"it",allow_symbol_change:true,withdateranges:true,hide_side_toolbar:false,save_image:true,
   /* telefono: niente barra in alto di TradingView (timeframe doppi), grafico piu' alto */ hide_top_toolbar:matchMedia("(max-width:600px)").matches});})
 .catch(e=>{box.innerHTML=`<div class="tvmsg">${esc(e.message)}. <a href="https://www.tradingview.com/chart/?symbol=${encodeURIComponent(info.sym)}" target="_blank" rel="noopener">Apri il grafico su TradingView</a></div>`;console.error("[EdgeValor] grafico:",e);});}
/* Pannello COT sotto il grafico: per ogni settimana la variazione del netto Non Commercial (% open interest).
   Coppia = flusso della valuta base MENO quello della quotata: verde = flussi a favore della coppia in SALITA.
   Strumento quotato al contrario (es. JPY -> grafico USDJPY): il segno viene girato per seguire il grafico.
   La data e' il MARTEDI' di riferimento: il dato esce il venerdi' dopo (21:30 italiane). */
function flussiDi(spec){const t=spec.slice(0,1),k=spec.slice(2);
 if(t=="a"){const f=(D.assets[k]||{}).flussi||[],inv=invDi(k);return f.map(([d,v])=>[d,inv?-v:v]);}
 const p=D.pairs.find(x=>x.pair==k)||{},fb=new Map((D.assets[p.base]||{}).flussi||[]),fq=new Map((D.assets[p.quote]||{}).flussi||[]);
 return [...fb.keys()].filter(d=>fq.has(d)).sort().map(d=>[d,+(fb.get(d)-fq.get(d)).toFixed(2)]);}
/* v9.369 (Ya, 12/12/2026) DETTAGLIO DEL FLUSSO nel fumetto: variazione in contratti dei long e degli short degli
   speculatori nella settimana (analisi.flussi_ls, stesso ordine di flussi). Dice COME e' cambiato il netto: long chiusi,
   short aperti o tutti e due. Strumento: una riga. Coppia: una riga per valuta. Strumento quotato al contrario: long e
   short scambiati (un long sul future e' uno short su quello che mostra il grafico). -> [{n: nome|null, l, s}] */
function flussiLs(spec,d){const t=spec.slice(0,1),k=spec.slice(2);
 const di=(a)=>{const x=D.assets[a]||{},f=x.flussi||[],ls=x.flussi_ls||[],i=f.findIndex(q=>q[0]==d);return i<0||!ls[i]?null:ls[i];};
 if(t=="a"){const r=di(k);return !r?[]:[invDi(k)?{n:null,l:r[1],s:r[0]}:{n:null,l:r[0],s:r[1]}];}
 const p=D.pairs.find(x=>x.pair==k)||{};
 return [p.base,p.quote].map(a=>{const r=di(a);return r?{n:a,l:r[0],s:r[1]}:null;}).filter(Boolean);}
/* Lettura delle ultime 3 settimane (swing): somma dei flussi e quante settimane vanno nella stessa direzione.
   3 su 3 nello stesso verso = flusso CONCENTRATO (posizionamento che si sta costruendo), 2 su 3 = prevalente. */
function tre(f){const u=f.slice(-3),tot=u.reduce((s,x)=>s+x[1],0),su=u.filter(x=>x[1]>0).length,giu=u.filter(x=>x[1]<0).length;
 const n=Math.max(su,giu),verso=tot>=0?"acquisti":"vendite";
 const forza=n==3?(tot>=0?"concentrati":"concentrate"):n==2?"prevalenti":"misti";   // accordo: acquisti concentrati / vendite concentrate
 return {u,tot,txt:n<2?"flussi misti, nessuna direzione chiara":`${verso} ${forza} (${n} su 3)`,col:n<2?"var(--ink2)":tot>=0?"var(--sb)":"var(--ss)"};}
/* posizione netta attuale in % dell'open interest: >0 net long, <0 net short */
function netto(k,inv){const a=D.assets[k]||{};if(a.pct_oi==null)return "";const v=inv?-a.pct_oi:a.pct_oi;
 return `${esc(k)} <b style="color:${v>=0?"var(--sb)":"var(--ss)"}">${v>=0?"al rialzo":"al ribasso"} ${fx(Math.abs(v),1)}%</b>`;}
/* v6.80 CHI TIENE LA VALUTA (report TFF, cot_radar/categorie.py): banche dealer e hedge fund. Informativo.
   Per il dollaro si usa l'indice del dollaro (DXY). Compare nel riepilogo sotto il grafico, solo per chi e' a un
   estremo di 3 anni (indice >= 80 o <= 20). */
const TFFN={dealer:"banche",lev:"hedge fund",asset:"asset manager"};
function tffValuta(g){const C=D.categorie;if(!C)return null;return C.valute[g]||(g=="USD"?C.valute.DXY:null)||null;}
/* riga "Conferme" del pannello: Commercials, open interest, affidabilita' storica */
function conferme(k,p){const parti=[],col=v=>v=="conferma"?"var(--sb)":v=="contrasto"?"var(--ss)":"var(--ink)";
 const gambe=p?[p.base,p.quote]:[k];
 const cm=gambe.map(g=>{const c=(D.assets[g]||{}).comm;return c?`${esc(g)} ${c.idx>=80?"al rialzo":c.idx<=20?"al ribasso":"neutri"} (${c.idx})`:null;}).filter(Boolean);
 const acc=p?p.comm_acc:(D.assets[k]||{}).comm_acc;
 if(cm.length)parti.push(`<b>Commercials:</b> ${cm.join(" &middot; ")}${acc?` &rarr; <b style="color:${col(acc)}">${acc}</b>`:""}`);
 const oi=gambe.map(g=>{const o=(D.assets[g]||{}).oi4;return o?`${esc(g)} ${o.d_oi>=0?"+":""}${fx(o.d_oi,1)}% <span class="lungo">(${esc(o.txt)})</span>`:null;}).filter(Boolean);
 if(oi.length)parti.push(`<b>Open interest 4 sett.:</b> ${oi.join(" &middot; ")}`);
 if(p&&p.news){const n=p.news,ev=(n.eventi||[]).filter(x=>x.z!=null).map(x=>`${esc(x.nome)} ${x.z>=0?"+":""}${fx(x.z,1)}&sigma; (${x.pb>=0?"+":""}${fx(x.pb,1)} pb)`);
  parti.push(`<b>Notizie:</b> ${n.oggi.length?"&#9889; "+n.oggi.map(esc).join(", ")+" ":""}${ev.join(" &middot; ")}${ev.length?` &rarr; <b style="color:${n.effetto=="rafforza"?"var(--sb)":n.effetto=="penalizza"?"var(--ss)":"var(--ink)"}">${n.effetto}</b> (${n.adj>=0?"+":""}${fx(n.adj,0)}, punteggio ${fmt(n.score)})`:""}`);}
 const st=p?p.stag:(D.assets[k]||{}).stag,sc=p?p.score:(D.assets[k]||{}).score;
 if(st)parti.push(`<b>Stagionalit&agrave;:</b> ${st.robusto?`${st.score>0?"salito":"sceso"} ${st.score>0?st.su:st.n-st.su}/${st.n} anni nelle 4 sett. dal COT (mediana ${st.med>=0?"+":""}${fx(st.med)}%) &rarr; <b style="color:${Math.sign(st.score)==Math.sign(sc)?"var(--sb)":"var(--ss)"}">${Math.sign(st.score)==Math.sign(sc)?"favorevole":"non favorevole"}</b>${st.adj?` (${st.adj>0?"+":""}${fx(st.adj,0)})`:""}`:`<b style="color:var(--warn)">neutra</b> (nessuna tendenza costante)`}`);
 const e=p?p.affid:(D.assets[k]||{}).affid;
 if(e)parti.push(`<b>Storico:</b> <b style="color:${e.pochi?"var(--ink)":e.hit>=60?"var(--sb)":e.hit<50?"var(--ss)":"var(--ink)"}">${e.hit}%</b> su ${e.n} segnali <span class="lungo">(resa media ${e.resa>=0?"+":""}${fx(e.resa)}% a 4 sett.)</span>`);
 return parti.length?`<div class="riga tre">${parti.map(x=>`<span>${x}</span>`).join("")}</div>`:"";}
/* RIEPILOGO SEMPLICE sotto il grafico (richiudibile): una riga riassuntiva sempre visibile e, aprendola,
   poche frasi in italiano semplice. Niente doppioni: i numeri tecnici restano nelle schede di approfondimento.
   Ordine: speculatori -> Commercials -> contratti aperti -> notizie -> storico -> prossima settimana (stagionalita'). */
/* v6.89 CONTESTO DELLA COPPIA nel riepilogo: ultima notizia (medio/alto impatto), forza delle valute e politica
   monetaria. Ogni pezzo ha un "verso" (+1 favorisce il BUY della coppia, -1 il SELL, 0 nessuno): verde se concorda
   con il segnale COT, rosso se va contro; senza segnale si dice solo quale valuta favorisce. Solo informativo. */
function contesto(p){if(!p||!p.base||!p.quote)return null;const b=p.base,q=p.quote,lati={[b]:1,[q]:-1};
 const vs=(p.label||"").includes("BUY")?1:(p.label||"").includes("SELL")?-1:0,out={};
 // --- ultima notizia uscita negli ultimi 7 giorni su una delle due valute
 const lim=new Date(Date.now()-7*864e5).toISOString().slice(0,10);
 const ev=((D.agenda&&D.agenda.eventi)||[]).filter(e=>e.uscito&&lati[e.valuta]&&e.data>=lim).sort((x,y)=>(x.data+(x.utc||"")).localeCompare(y.data+(y.utc||""))).pop();
 if(ev){const forte=ev.z!=null&&Math.abs(ev.z)>=1,verso=forte?Math.sign(ev.z)*lati[ev.valuta]:0;
  out.news={ev,verso,imp:(ev.impatto||"high")=="high"?"alto":"medio",
   txt:ev.z==null?"reazione non misurabile":forte?`${NOMEV[ev.valuta]||ev.valuta} ${ev.z>0?"pi&ugrave; forte":"pi&ugrave; debole"}`:"reazione nella norma"};}
 // --- forza delle valute (ultime 4 settimane, classifica su 8)
 const F=(D.tat||{})._forza||{};
 if(F[b]&&F[q]){const d=F[b].r-F[q].r;out.forza={b:F[b],q:F[q],verso:Math.abs(d)>=0.5?Math.sign(d):0};}
 // --- politica monetaria (variazione dei tassi negli ultimi 3 mesi, base meno quotata)
 const P=(D.carry||{}).politica||{};
 if(P[b]&&P[q]){const vr=x=>Math.abs(x)>=0.15?Math.sign(x):0,d=P[b].d-P[q].d;out.pol={b:P[b],q:P[q],d,verso:vr(d)};
  // v9.73 PROVENIENZA: da quale mese i tassi dicono questo, e cosa dicevano prima (storia mensile di carry.politica)
  const sq=new Map(P[q].storia||[]),st=(P[b].storia||[]).filter(x=>sq.has(x[0])).map(x=>[x[0],vr(x[1]-sq.get(x[0]))]);
  let i=st.length-1;if(i>0&&st[i][1]==out.pol.verso){while(i>0&&st[i-1][1]==out.pol.verso)i--;if(i>0){out.pol.dal=st[i][0];out.pol.prima=st[i-1][1];}}}
 out.vs=vs;out.b=b;out.q=q;return out;}
const NOMEV={USD:"dollaro",EUR:"euro",GBP:"sterlina",JPY:"yen",CHF:"franco",CAD:"dollaro canadese",AUD:"dollaro australiano",NZD:"dollaro neozelandese",MXN:"peso",ZAR:"rand",BRL:"real"};
/* colore di un pezzo del contesto: verde se concorda con il segnale, rosso se contro, normale se neutro/senza segnale */
const ctxCol=(verso,vs)=>!verso||!vs?"var(--ink)":verso==vs?"var(--sb)":"var(--ss)";
/* v9.133 CARD COMMERCIALS (Ya, 01/12/2026: "Normale cosa? troppo generico"): il COT Index dei Commercials (0-100 sugli
   ultimi 3 anni) con il numero, e una parola sola: Al rialzo (da 80), Al ribasso (fino a 20), Neutri in mezzo.
   Se sono agli estremi e il segnale c'e', la parola dice se sono a favore o contro. Coppie: un numero per valuta. */
/* v9.179 CIAMBELLA (Ya, 03/12/2026: "una ciambella al posto di 23/100"): valore 0-100 sull'anello, numero al centro.
   v9.180 (Ya: "guarda il colore, la sfumatura") tolte le zone estreme in tenue: si sovrapponevano all'arco e lo
   sporcavano. Anello di fondo uniforme, arco pieno; neutro = grigio chiaro ben visibile. col = colore dell'arco. */
function ciambella(v,col,r=17){const C=2*Math.PI*r,c=r+5,L=Math.max(0,Math.min(100,v))/100*C;
 return `<svg class="sk-dn" width="${2*c}" height="${2*c}" viewBox="0 0 ${2*c} ${2*c}" aria-hidden="true"><circle cx="${c}" cy="${c}" r="${r}" class="sk-dnb"/>
  <circle cx="${c}" cy="${c}" r="${r}" class="sk-dna" style="stroke:${col}" stroke-dasharray="${L.toFixed(2)} ${C.toFixed(2)}" transform="rotate(-90 ${c} ${c})"/>
  <text x="${c}" y="${c+4.5}" text-anchor="middle">${Math.round(v)}</text></svg>`;}
const ADMg=()=>true;                                   // v9.183 Lettura di oggi con le ciambelle aperta a tutti
function cartaComm(gambe,acc){const c=gambe.map(g=>[g,(D.assets[g]||{}).comm]).filter(x=>x[1]&&x[1].idx!=null);
 if(!c.length)return {t:"Commercials",v:"n/d",c:"",s:"dato non disponibile"};
 const par=i=>i>=80?"Al rialzo":i<=20?"Al ribasso":"Neutri",due=c.length>1;
 const v=acc=="conferma"?"A favore":acc=="contrasto"?"Contro":due?c.map(([g,x])=>`${g} ${x.idx}`).join(" · "):`${par(c[0][1].idx)} · ${c[0][1].idx}/100`;
 const s=acc?c.map(([g,x])=>`${due?g+" ":""}${par(x.idx).toLowerCase()} ${x.idx}/100`).join(" · "):"COT Index 3 anni · estremi sotto 20 e sopra 80";
 const cl=acc=="conferma"?"su":acc=="contrasto"?"giu":"";
 if(ADMg()){const colI=()=>cl=="su"?"var(--sb)":cl=="giu"?"var(--ss)":"var(--dn-neutro)";   // arco dello stesso colore della scritta   // v9.179 ciambelle (fondatore)
  const p0=acc=="conferma"?"A favore":acc=="contrasto"?"Contro":due?c.map(([g,x])=>`${g} ${par(x.idx).toLowerCase()}`).join(" · "):par(c[0][1].idx);
  return {t:"Commercials",c:cl+" sk-don",html:`<div class="sk-dt"><small>Commercials</small><b>${p0}</b><em>COT Index</em></div>
   <div class="sk-dw">${c.map(([g,x])=>`<span class="sk-dg">${ciambella(x.idx,colI(x.idx))}${due?`<i>${g}</i>`:""}</span>`).join("")}</div>`};}
 return {t:"Commercials",v,c:cl,s};}
function lettura(spec,f,p,k,inv){
 const pc1=x=>{x=ebZ(x,1);return `${x>0?"+":x<0?"&minus;":""}${fx(Math.abs(x),1)}%`;},verde="var(--sb)",rosso="var(--ss)";
 const t=tre(f),[ud,uv]=f[f.length-1],ven=new Date(ud);ven.setDate(ven.getDate()+3);
 const o=p||D.assets[k]||{},nome=p?p.pair:(o.name||k),gambe=p?[p.base,p.quote]:[k];
 const n3=Math.max(t.u.filter(x=>x[1]>0).length,t.u.filter(x=>x[1]<0).length),compra=t.tot>=0;
 // --- speculatori
 const dir=n3<2?"nessuna direzione chiara":`${compra?"comprano":"vendono"} (${n3==3?"3 settimane su 3":"2 su 3"}, ${pc1(t.tot)})`;
 const pos=p?[netto(p.base),netto(p.quote)].filter(Boolean).join(" &middot; "):netto(k,inv);
 // v9.55 SCHEDA VERTICALE: ogni pezzo e' {t: titolo, v: valore breve a destra, h: testo completo}. I pezzi principali
 //   diventano le 4 card "Lettura di oggi", gli altri righe richiudibili (chiuse all'apertura). Ogni dato compare una volta.
 const dett=[],metti=(t,v,h)=>{dett.push({t,v,h});};
 metti("Speculatori in dettaglio",`${pc1(uv)} ultimo report`,`<b>Speculatori</b> (grandi fondi): nell'ultimo report hanno <b style="color:${uv>=0?verde:rosso}">${uv>=0?"comprato":"venduto"}</b> (${pc1(uv)} dei contratti aperti).
  Negli ultimi 3 report ${n3<2?"la direzione &egrave; mista":`hanno ${compra?"comprato":"venduto"} ${n3==3?"in tutti e 3":"in 2 su 3"} (<b style="color:${compra?verde:rosso}">${pc1(t.tot)}</b> in totale)`}.
  ${pos?`Oggi: ${pos}.`:""} <span class="small">Dato di ${cotGiorno(ud)} ${fd(ud)}, uscito ${cotGiorno(cotUscita(ud))} ${fd(cotUscita(ud))}.</span>`);
 // --- Commercials (chi produce o usa davvero il sottostante e si copre)
 const acc=o.comm_acc,cm=gambe.map(g=>{const c=(D.assets[g]||{}).comm;return c&&(c.idx>=80||c.idx<=20)?`COT Index ${c.idx>=80?"da 80 in su":"fino a 20"} su ${esc(g)}`:null;}).filter(Boolean);
 const cmTesto=cm.length?cm.join(" &middot; "):"nessuna indicazione";
 // v9.55 i Commercials sono una card (vedi "carte" in fondo): la frase lunga non si mostra piu'
 void(`<b>Commercials</b> (produttori e banche che si coprono): ${cm.length?cm.join(" &middot; ")+(acc?` &rarr; <b style="color:${acc=="conferma"?verde:rosso}">${acc=="conferma"?"sono dalla parte del segnale":"vanno contro il segnale"}</b>`:""):"nella norma, nessuna indicazione"}.`);
 // --- v6.80 banche dealer e hedge fund (TFF): si segnala solo chi e' a un estremo di 3 anni
 const est=gambe.map(g=>{const v=tffValuta(g);if(!v)return null;const p2=["dealer","lev"].filter(c=>v[c]&&v[c].stato!="norma")
  .map(c=>`${TFFN[c]} ${v[c].stato=="massimo"?"al massimo":"al minimo"} di 3 anni`);return p2.length?`${esc(g)}: ${p2.join(", ")}`:null;}).filter(Boolean);
 if(D.categorie)metti("Banche e hedge fund",est.length?"agli estremi":"nella norma",`<b>Banche e hedge fund</b> (report TFF, informativo): ${est.length?est.join(" &middot; "):"posizioni nella norma"}. <span class="small">Dal 2018 la posizione delle banche ha anticipato le valute meglio di quella degli speculatori; prima del 2018 no.</span>`);
 // --- contratti aperti
 const oi=gambe.map(g=>{const x=(D.assets[g]||{}).oi4;return x&&Math.abs(x.d_oi)>=2?`${esc(g)} ${pc1(x.d_oi)} (${esc(x.txt)})`:null;}).filter(Boolean);
 if(oi.length)metti("Contratti aperti 4 sett.",gambe.map(g=>{const x=(D.assets[g]||{}).oi4;return x&&Math.abs(x.d_oi)>=2?`${esc(g)} ${pc1(x.d_oi)}`:null;}).filter(Boolean).join(" · "),`<b>Contratti aperti</b> nelle ultime 4 settimane: ${oi.join(" &middot; ")}.`);
 // --- v6.89 CONTESTO (notizia, forza valute, politica monetaria): dettaglio della riga riassuntiva
 const cx=contesto(p);
 if(cx&&(cx.news||cx.forza||cx.pol)){const sg=x=>`${x>=0?"+":"&minus;"}${fx(Math.abs(x),2)}`,parti=[];
  if(cx.news){const e=cx.news.ev;parti.push(`ultima notizia <b>${esc(e.nome)}</b> (${cx.news.imp} impatto, ${fd(e.data)})${e.z!=null?` &rarr; tasso a 2 anni ${e.pb>=0?"+":""}${fx(e.pb,1)} pb (${e.z>=0?"+":""}${fx(e.z,1)}&sigma;), <b style="color:${ctxCol(cx.news.verso,cx.vs)}">${cx.news.txt}</b>`:` &rarr; ${cx.news.txt}`}`);}
  if(cx.forza)parti.push(`forza 4 settimane: <b>${cx.b} ${cx.forza.b.stato}</b> (${sg(cx.forza.b.r)}%, ${cx.forza.b.rank}&ordf; su 8) / <b>${cx.q} ${cx.forza.q.stato}</b> (${sg(cx.forza.q.r)}%, ${cx.forza.q.rank}&ordf;)`);
  if(cx.pol)parti.push(`tassi negli ultimi 3 mesi: ${cx.b} ${sg(cx.pol.b.d)} punti (${cx.pol.b.stato}), ${cx.q} ${sg(cx.pol.q.d)} (${cx.pol.q.stato}) &rarr; <b style="color:${ctxCol(cx.pol.verso,cx.vs)}">${cx.pol.verso?"favorisce "+(cx.pol.verso>0?cx.b:cx.q):"neutra"}</b>${cx.pol.dal?` da ${fd(cx.pol.dal)}, prima ${cx.pol.prima?"favoriva "+(cx.pol.prima>0?cx.b:cx.q):"neutra"}`:""}`);
  metti("Contesto",cx.pol&&cx.pol.verso?"favorisce "+(cx.pol.verso>0?cx.b:cx.q):cx.forza?`${cx.b} ${cx.forza.b.stato}`:"",`<div class="tatt"><p><b>Contesto</b>: ${parti.join(" &middot; ")}.</p><details class="info tatti"><summary title="Come leggerlo" aria-label="Informazioni">i</summary><div><b>Notizia</b>: ultimo dato macro degli ultimi 7 giorni su una delle due valute, con la variazione del tasso a 2 anni nel giorno dell'uscita (punti base e deviazioni standard dei 250 giorni precedenti). <b>Forza</b>: rendimento della valuta nelle ultime 20 sedute meno la media delle 8 valute; prime 3 = forte, ultime 3 = debole. <b>Politica monetaria</b>: variazione dei tassi delle due banche centrali negli ultimi 3 mesi. Verde = a favore del segnale COT, rosso = contro.</div></details></div>`);}
 // --- v6.88 LETTURA TATTICA (cot_radar/tattica.py): regressione e indicatori sulle chiusure, SOLO informativa
 const tt=(D.tat||{})[p?p.pair:k];
 if(tt){const est=x=>`<b style="color:var(--warn)">${x}</b>`,pc2=x=>`${x>=0?"+":"&minus;"}${fx(Math.abs(x),1)}%`;
  metti("Lettura tattica",`RSI ${tt.rsi}`,`<div class="tatt"><p><b>Lettura tattica</b> <span class="small">(informativa, chiusura del ${fd(tt.data)})</span>:
   ${/parte/.test(tt.txt_canale)?est(tt.txt_canale):"<b>"+tt.txt_canale+"</b>"} a 100 giorni &middot; <b>${tt.txt_trend}</b> (${pc2(tt.pend)} annuo, R&sup2; ${fx(tt.r2,2)})
   &middot; RSI ${tt.txt_rsi=="neutro"?"<b>"+tt.rsi+"</b>":est(tt.rsi+" "+tt.txt_rsi)} &middot; <b>${pc2(tt.d200)}</b> dalla media a 200 giorni &middot; movimento medio ${fx(tt.mov,2)}% al giorno</p>
   <details class="info tatti"><summary title="Come leggerla" aria-label="Informazioni">i</summary><div><b>Canale</b>: retta di regressione sui prezzi (scala logaritmica) delle ultime 100 sedute; parte alta o bassa = chiusura oltre &plusmn;1,5 deviazioni standard dalla retta. <b>R&sup2;</b>: quota della variazione spiegata dalla retta; da 0,6 trend pulito, sotto 0,3 nessun trend. <b>RSI</b> a 14 sedute: da 70 ipercomprato, fino a 30 ipervenduto. <b>Movimento medio</b>: variazione assoluta media giornaliera delle ultime 20 sedute.</div></details></div>`);}
 // --- notizie (solo se cambiano qualcosa)
 const nw=p&&p.news;if(nw&&nw.effetto!="neutro"){const ev=[...(nw.oggi||[]),...(nw.eventi||[]).map(x=>x.nome)].filter(Boolean);
  metti("Notizie",nw.effetto=="rafforza"?"a favore":"contro",`<b>Notizie</b>: ${ev.length?esc(ev.join(", "))+" &rarr; ":""}<b style="color:${nw.effetto=="rafforza"?verde:rosso}">${nw.effetto=="rafforza"?"rafforzano il segnale":"vanno contro il segnale"}</b>.`);}
 // --- storico del segnale
 const e=o.affid;   // v9.55 lo Storico e' una card: frase lunga non piu' mostrata
 if(e)void(`<b>Storico</b>: su ${e.n} segnali simili in passato ha funzionato <b style="color:${e.pochi?"var(--ink)":e.hit>=60?verde:e.hit<50?rosso:"var(--ink)"}">${e.hit}% delle volte</b> (resa media ${pc1(e.resa)} dopo 4 settimane)${e.pochi?", pochi casi: da prendere con le pinze":""}.`);
 // --- stagionalita' (v6.18): la settimana parte dal VENERDI' DI USCITA DEL COT (s1.giorno), cosi' segue il ciclo
 //     settimanale del segnale. Giudizio rispetto al segnale: FAVOREVOLE (stessa direzione), NON FAVOREVOLE
 //     (direzione opposta), NEUTRA (nessuna tendenza costante negli anni passati). Colori: verde / rosso / ambra.
 const s1=o.stag1s,st4=o.stag,vs=(o.label||"").includes("BUY")?1:(o.label||"").includes("SELL")?-1:0;
 const giudizio=(robusto,m)=>!robusto?["neutra","var(--warn)"]:!vs?[m>0?"tende al rialzo":"tende al ribasso",m>0?verde:rosso]
  :Math.sign(m)==vs?["favorevole",verde]:["non favorevole",rosso];
 const g1=s1?giudizio(s1.robusto,s1.med):null;
 /* v7.95 STAGIONALITA' A METRICHE: due righe, una per orizzonte (settimana del COT e 4 settimane), ognuna con
    barra degli anni in rialzo, numero e giudizio in una parola. Prima era un paragrafo lungo che sembrava contraddirsi
    ("neutra" e "tende al rialzo" insieme): sono due orizzonti diversi, ora si vede subito. Spiegazione nella (i). */
 if(s1){const g0=s1.giorno?new Date(s1.giorno):null,g7=g0?new Date(g0.getTime()+7*864e5):null,gg=d=>fd(d).slice(0,5);
  const parola=g=>({"neutra":"Neutra","tende al rialzo":"Rialzo","tende al ribasso":"Ribasso","favorevole":"A favore","non favorevole":"Contro"})[g[0]]||g[0];
  const riga=(eti,su,n,g,med)=>`<div class="stgr"><span class="stgk">${eti}</span><span class="stgb" aria-hidden="true"><i style="width:${(su/n*100).toFixed(0)}%"></i></span>
   <span class="stgn"><b>${su}</b> su ${n} in rialzo${med!=null?` &middot; ${pc1(med)}`:""}</span><em style="--c:${g[1]}">${parola(g)}</em></div>`;
  let stg=`<div class="stgm"><div class="stgt"><b>Stagionalit&agrave;</b><span class="small">dal ${s1.dal}</span>
   <details class="info tatti"><summary title="Come leggerla" aria-label="Informazioni">i</summary><div><b>Settimana</b>: ${g0?`da venerd&igrave; ${fd(s1.giorno)} (uscita del COT) a venerd&igrave; ${fd(g7.toISOString().slice(0,10))}`:"la settimana del segnale"}. <b>4 settimane</b>: le prossime quattro. Numero = anni in cui ${esc(nome)} &egrave; salito su quelli osservati.${vs?" <b>A favore</b> / <b>Contro</b> = rispetto al segnale.":""}</div></details>
   <a href="#stag" data-vai="stag" class="stgl">Approfondisci &rarr;</a></div>
   ${riga(g0?`Settimana ${gg(s1.giorno)}&ndash;${gg(g7.toISOString().slice(0,10))}`:"Settimana",s1.su,s1.n,g1,s1.robusto?s1.med:null)}
   ${st4&&st4.n?riga("4 settimane",st4.su,st4.n,giudizio(st4.robusto,st4.score),null):""}</div>`;
  metti("Stagionalità in dettaglio",st4&&st4.n?"4 sett.: "+parola(giudizio(st4.robusto,st4.score)):"",stg);
  var parolaG=parola;}
 // v8.50 RINNOVO DEI FUTURE (cot_radar/rinnovo.py, per tutti dal 21/11/2026): quanto ha reso o costato in 12 mesi rinnovare i
 //   contratti, per chi tiene la materia prima con un ETF/ETC sui future. Solo informativo, non entra nel punteggio.
 const rn=D.rinnovo&&D.rinnovo[k];
 if(rn){const pos=rn.v>=0;metti("Rinnovo dei future","",`<div class="rnv"><b>Rinnovo dei future</b> <em style="color:${pos?verde:rosso}">${pos?"+":"&minus;"}${String(Math.abs(rn.v)).replace(".",",")}% in 12 mesi</em>
  <span>${pos?"I contratti lontani costano meno di quelli vicini: chi tiene un ETF sui future guadagna anche dal rinnovo.":"I contratti lontani costano di pi&ugrave;: un ETF sui future rende meno del prezzo che vedi."}</span>
  <details class="info"><summary title="Come si calcola" aria-label="Informazioni">i</summary><div>Rendimento del rinnovo dei future in 12 mesi. Positivo = <b>backwardation</b> (il rinnovo rende), negativo = <b>contango</b> (il rinnovo costa). Non entra nel punteggio.</div></details></div>`);}
 // v8.54 S&P 500 SOTTO LA MEDIA A 200 GIORNI (cot_radar/sconto_sp.py, studio studi/studio_sp500_sconto.py): distanza di oggi
 //   e, quando lo sconto supera una soglia, com'e' andata dopo gli episodi passati. Solo informativo, non un segnale.
 const sp=k=="SP500"&&D.sconto_sp;
 if(sp){const f1=pc1,s0=v=>"&minus;"+Math.abs(v)+"%";   // soglie senza decimali: oltre −15%
  const at=sp.soglia!=null?sp.soglie.find(x=>x.s==sp.soglia):null;
  const tab=`<table class="spsc-t"><tr><th>Sotto la media</th><th class="num">Volte</th><th class="num">24 mesi dopo</th><th class="num">Discesa dopo</th></tr>${sp.soglie.map(x=>`<tr${at&&x.s==at.s?' class="on"':""}><th>oltre ${s0(x.s)}</th><td class="num">${x.n}</td><td class="num">${x.r24==null?"n/d":`<b style="color:${x.r24>=0?verde:rosso}">${f1(x.r24)}</b> <span>(${x.p24} su ${x.n24})</span>`}</td><td class="num"><b style="color:${rosso}">${f1(x.dd)}</b></td></tr>`).join("")}</table>`;
  metti("Distanza dalla media a 200 giorni","",`<div class="rnv spsc"><b>Distanza dalla media a 200 giorni</b> <em style="color:${sp.dist>=0?verde:rosso}">${f1(sp.dist)}</em>
   <details class="info"><summary title="Come si legge" aria-label="Informazioni">i</summary><div>Distanza della chiusura dalla media delle ultime 200 sedute, con gli episodi dal ${sp.dal}.${at?"":tab}<br><b>24 mesi dopo</b>: rendimento medio dell'indice nei 24 mesi successivi all'episodio (tra parentesi i casi positivi). <b>Discesa dopo</b>: drawdown medio ulteriore dal giorno dell'episodio.</div></details>
   <span>${at?`Sconto oltre ${s0(at.s)}: in passato ${at.n} episodi, 24 mesi dopo ${at.r24==null?"n/d":f1(at.r24)} in media, ma prima il prezzo &egrave; sceso in media di un altro ${f1(at.dd).replace("&minus;","")}.`
    :`Nessuno sconto profondo. Sotto ${s0(-10)} &egrave; successo ${(sp.soglie[0]||{}).n||0} volte dal ${sp.dal}.`}</span>
   ${at?tab:""}
</div>`);}
 // --- v9.55 LE 4 CARD "Lettura di oggi" (al posto della riga "Riepilogo:" che si apriva da sola)
 // v9.466 (Ya, 18/12/2026: "una sola risposta sugli speculatori", "a parita' di comunicazione con la watchlist") la card
 //   COT usa la STESSA etichetta del segnale che fa partire gli avvisi della watchlist (allerte-mercato: BUY = "Pressione in
 //   acquisto", STRONG = "marcata"); i flussi delle ultime 3 settimane sono solo il dettaglio sotto.
 const carte=[],ET={"STRONG BUY":["Pressione in acquisto marcata","su"],"BUY":["Pressione in acquisto","su"],"NEUTRO":["Nessuna prevalenza","neutro"],
   "SELL":["Pressione in vendita","giu"],"STRONG SELL":["Pressione in vendita marcata","giu"]}[o.label]||null,su3=t.u.filter(x=>x[1]>0).length,giu3=t.u.filter(x=>x[1]<0).length;
 void n3;void compra;
 const cot=ET?{et:ET[0],c:ET[1],sc:o.score,html:`<div class="sk-c sk-cot ${ET[1]}"><b class="sk-big">${ET[0]}</b>${o.score!=null?`<div class="sk-cb" role="img" aria-label="punteggio ${fmt(o.score)}"><i style="left:${Math.max(0,Math.min(100,(o.score+100)/2)).toFixed(1)}%"></i></div>
   <div class="sk-cs"><span>Vendite</span><span>punteggio ${fmt(o.score)}</span><span>Acquisti</span></div>`:""}</div>`,det:`Ultime 3 settimane: ${su3} in acquisto, ${giu3} in vendita &middot; posizione netta ${pc1(t.tot)}`}:null;   /* v9.471 dettaglio nella (i) */
 // v9.445 (Ya, 17/12/2026: "Commercials potresti anche toglierla") card Commercials tolta: i commerciali sono nel riquadro
 //   "COT: speculatori e commerciali" del grafico (v9.441), niente dato doppio. cartaComm() resta per chi la usa ancora.
 void acc;
 if(g1&&ADMg()&&s1){const m=s1.med,ok=s1.robusto&&m!=null&&m!=0;   // v9.179 Rialzista / Ribassista con la % (fondatore)
  carte.push({t:"Stagionalità",c:ok?(m>0?"su":"giu"):"neutro",html:`<small>Stagionalità</small><b class="sk-big">${ok?(m>0?"Rialzista":"Ribassista"):"Neutra"}${m!=null?`<span>${pc1(m)}</span>`:""}</b>${s1.n?`<em>${T("Prossimi 7 giorni")} · ${s1.su} ${T("anni su")} ${s1.n}</em>`:""}`});}   /* v9.207 (Ya) orizzonte scritto: settimana, non mese */   /* Ya: niente chiacchiere sulle card */
 else if(g1)carte.push({t:"Stagionalità",v:(parolaG||(x=>x[0]))(g1),c:g1[1]==verde?"su":g1[1]==rosso?"giu":"neutro",s:"settimana del COT"});
 // v9.133 (Ya, 01/12/2026: "storico di quanti anni? sotto i 10 anni non conviene mostrarlo") la card dice da quando
 //   conta i segnali e compare solo con almeno 10 anni di storia (es. Bitcoin, COT dal 2018: niente card)
 const anniE=e&&e.dal?(Date.now()-Date.parse(e.dal+"T12:00Z"))/(365.25*864e5):0;
 if(e&&anniE>=10)carte.push({t:"Storico",v:`${e.hit}% riusciti`,c:e.pochi?"":e.hit>=60?"su":e.hit<50?"giu":"",s:`${e.n} segnali dal ${e.dal.slice(0,4)} · resa media ${pc1(e.resa)} in 4 settimane`});
 return {carte,dett,cot};}
/* SINTESI DEI FLUSSI COT in una riga (al posto delle barre, che si aprono con un clic):
   quante settimane in acquisto/vendita, da quante settimane di fila nello stesso verso,
   e se la spinta sta crescendo o calando (media delle ultime 3 settimane contro le 3 prima). */
function sintesiFlussi(f){const n=f.length,su=f.filter(x=>x[1]>0).length,giu=f.filter(x=>x[1]<0).length;
 const ult=Math.sign(f[n-1][1]);let fila=0;for(let i=n-1;i>=0&&Math.sign(f[i][1])==ult&&ult!=0;i--)fila++;
 const media=a=>a.reduce((x,y)=>x+Math.abs(y[1]),0)/(a.length||1),m1=media(f.slice(-3)),m0=media(f.slice(-6,-3));
 const spinta=m1>m0*1.25?"spinta in aumento":m1<m0*0.8?"spinta in calo":"spinta stabile";
 const col=ult>0?"var(--sb)":ult<0?"var(--ss)":"var(--ink)";
 return `<b>${n} report:</b> ${su} in acquisto &middot; ${giu} in vendita &middot; <b style="color:${col}">${ult>0?"acquisti":ult<0?"vendite":"fermi"} da ${fila} report${fila==1?"":" di fila"}</b> &middot; ${spinta}`;}
/* v9.55 PANNELLO DI LETTURA della scheda (colonna a destra su PC, sotto il grafico da telefono):
   1) "Lettura di oggi": 4 card (speculatori, Commercials, stagionalita', storico);
   2) "Flussi 26 settimane": riga di sintesi e barre SEMPRE visibili (le ultime 3 piene);
   3) i dettagli in righe richiudibili, TUTTE CHIUSE all'apertura (prima il riepilogo si ricordava aperto: Ya, 26/11);
   4) nota finale. Ogni dato compare una volta sola (le card non si ripetono nelle righe). */
/* v9.202 PROFILO DI UNA MONETA CRIPTO nel pannello a fianco del grafico (dove gli altri mercati hanno il COT):
   descrizione, chi c'e' dietro, prezzo e variazioni, massimo e minimo storico. Dati: D.crypto.monete (cot_radar/crypto.py). */
function profiloCripto(k){const m=((D.crypto||{}).monete||[]).find(x=>x.s==k);if(!m)return `<p class="sk-vuoto">${T("Dati della moneta non disponibili.")}</p>`;
 const en=typeof EB_LANG!="undefined"&&EB_LANG=="en";
 const pr=v=>v==null?"–":(v>=1000?fx(v,0):v>=1?fx(v,2):v.toLocaleString(EB_LOC,{maximumSignificantDigits:4}))+" $";
 const pc=(v)=>{v=ebZ(v,1);return v==null?"–":`<b class="${v>0?"up":v<0?"down":""}">${v>0?"+":v<0?"−":""}${fx(Math.abs(v),1)}%</b>`;};
 const gg=d=>d?d.slice(8,10)+"/"+d.slice(5,7)+"/"+d.slice(0,4):"";
 const r=(t,v,s)=>`<div class="tcr-r"><span>${T(t)}</span><span>${v}${s?`<small>${s}</small>`:""}</span></div>`;
 return `<div class="tcr"><p class="tcr-d">${esc(en&&m.desc_en||m.desc||"")}</p>
  ${m.chi?`<p class="tcr-chi"><b>${T("Chi c'è dietro")}</b>: ${esc(en&&m.chi_en||m.chi)}</p>`:""}
  <div class="tcr-t">${r("Prezzo",`<b>${pr(m.p)}</b>`,gg(m.data))}${r("24 ore",pc(m.v1g))}${r("7 giorni",pc(m.v7g))}${r("30 giorni",pc(m.v30g))}
   ${r("Ultimi 12 mesi",pc(m.v1a))}${r("Da inizio anno",pc(m.vytd))}${r("Massimo storico",pr(m.ath),gg(m.ath_d))}
   ${m.atl!=null?r("Minimo storico",pr(m.atl),gg(m.atl_d)):""}${r("Drawdown dal massimo",pc(m.dd))}</div></div>`;}
/* v9.466 NOTIZIE PER VALUTA (Ya, 18/12/2026: "ogni volta la notizia prevista, scontata e attualizzata mi deve dare un peso
   per ciascuna valuta"). Fonte unica: il calendario economico del terminale (calendario/<VALUTA>.json, lo stesso delle linee
   delle notizie sul grafico), una lettura per valuta, tenuta in memoria 15 minuti (niente chiamate in piu').
   Ultime 4 settimane, solo i dati con previsto E uscito: sopra le attese = a favore della valuta (inflazione, crescita,
   lavoro, tassi), tranne la disoccupazione (sopra le attese = contro). Voto = 50 + 50 x (a favore - contro) / dati.
   Meno di 3 dati = "pochi dati usciti" (niente giudizio). */
const NV_FILE=["USD","EUR","GBP","JPY","AUD","CAD","CHF","NZD"],NV_NOME={USD:"dollaro",EUR:"euro",GBP:"sterlina",JPY:"yen",AUD:"dollaro australiano",CAD:"dollaro canadese",CHF:"franco svizzero",NZD:"dollaro neozelandese"};
const NV_CACHE={};
function valuteNotizie(spec,p,k){if(p)return [p.base,p.quote].filter(v=>NV_FILE.includes(v));
 if(spec[0]!="a")return [];const o=D.assets[k]||{};if(o.group=="Tassi"||k=="USD"||k=="DXY")return ["USD"];
 if(NV_FILE.includes(k))return [k,"USD"];if(k=="NIKKEI")return ["JPY"];return ["USD"];}
function nvLeggi(v){const c=NV_CACHE[v];if(c&&Date.now()-c.t<9e5)return c.p;
 const pr=fetch("../calendario/"+v+".json").then(r=>r.ok?r.json():null).catch(()=>null);NV_CACHE[v]={t:Date.now(),p:pr};return pr;}
function nvPeso(ev){const ora=Date.now(),d0=ora-28*864e5;let fav=0,con=0,n=0;const pro=[],contro=[];
 for(const r of ev||[]){const t=Date.parse(r[0]),e=r[5],a=r[6];if(!(t>=d0&&t<=ora)||e==null||a==null)continue;n++;
  if(Math.abs(a-e)<1e-9)continue;let su=a>e;if(/^Disoc/.test(r[3]))su=!su;   // disoccupazione piu' alta = contro la valuta
  if(su){fav++;pro.push(r[3]);}else{con++;contro.push(r[3]);}}
 const u=x=>[...new Set(x)].slice(0,3).join(", ");return {n,fav,con,voto:n>=3?Math.round(50+50*(fav-con)/n):null,pro:u(pro),contro:u(contro)};}
function nvStato(w){return w.voto==null?["Pochi dati usciti","",""]:w.voto>=60?["Forte","su","var(--sb)"]:w.voto<=40?["Debole","giu","var(--ss)"]:["In equilibrio","neutro","var(--warn)"];}
function notizieValute(box,VAL,coppia,o,cot){const el=box.querySelector(".sk-nv");if(!el||!VAL.length){chipPannello(box,cot,[]);return;}
 Promise.all(VAL.map(nvLeggi)).then(J=>{if(!el.isConnected)return;
  const W=VAL.map((v,i)=>({v,...nvPeso(J[i]&&J[i].ev)}));
  console.log("[EdgeValor] notizie per valuta:",W.map(w=>w.v+" "+(w.voto==null?"n/d":w.voto)+" ("+w.fav+"/"+w.n+")").join(" · "));
  const fr=c=>c=="su"?`<svg class="sk-fr" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 13 13 3M6 3h7v7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`
   :c=="giu"?`<svg class="sk-fr" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 6v7H6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`:"";
  let h=W.map(w=>{const [et,c,col]=nvStato(w);
   return `<div class="sk-nvr ${c}"><div><span class="sk-nvn">${w.v} <i>(${T(NV_NOME[w.v])})</i></span><b>${fr(c)}${T(et)}</b></div>${w.voto!=null?`<div class="sk-dw">${ciambella(w.voto,col)}</div>`:""}</div>`;}).join("");
  // frase per lo strumento: stessa parola degli avvisi ("pressione al rialzo / al ribasso")
  const ok=W.filter(w=>w.voto!=null);let fr2="";
  if(W.length==2&&ok.length==2){const d=W[0].voto-W[1].voto,nm=coppia?coppia.join("/"):(o.name||"");
   fr2=d>=20?`Notizie a favore di ${W[0].v}: pressione al rialzo su ${esc(nm)}`:d<=-20?`Notizie a favore di ${W[1].v}: pressione al ribasso su ${esc(nm)}`:`Notizie in equilibrio tra ${W[0].v} e ${W[1].v}`;}
  else if(W.length==1&&W[0].v=="USD"&&ok.length&&o.group!="Tassi"&&!["USD","DXY","VIX"].includes(o.key||"")){const [et]=nvStato(W[0]);
   if(et=="Forte")fr2=`${esc(o.it||o.name||"")} si scambia in dollari: dollaro forte, di solito sfavorevole al prezzo`;
   else if(et=="Debole")fr2=`${esc(o.it||o.name||"")} si scambia in dollari: dollaro debole, di solito favorevole al prezzo`;}
  el.innerHTML=h;chipPannello(box,cot,W);
  // v9.471 (Ya, 18/12/2026: "senza rumore, aggiungi alla (i)") conti delle notizie e frase dello strumento nel fumetto (i)
  const io=box.querySelector(".sk-io");if(io){io.querySelectorAll(".sk-iol.nv").forEach(x=>x.remove());
   io.insertAdjacentHTML("beforeend",W.map(w=>`<span class="sk-iol nv"><b>${w.v}</b> ${w.voto==null?`${w.n} ${w.n==1?"dato uscito":"dati usciti"} con la stima nelle ultime 4 settimane`:`${w.fav} a favore, ${w.con} contro${w.n-w.fav-w.con?`, ${w.n-w.fav-w.con} in linea`:""}${(w.voto<=40?w.contro:w.pro)?` &middot; ${w.voto<=40?"contro":"a favore"}: ${esc(w.voto<=40?w.contro:w.pro)}`:""}`}</span>`).join("")+(fr2?`<span class="sk-iol nv">${fr2}</span>`:""));
   io.hidden=!io.children.length;}}).catch(e=>{console.warn("[EdgeValor] notizie per valuta",e);el.innerHTML=`<p class="sk-vuoto">${T("Notizie non disponibili ora.")}</p>`;chipPannello(box,cot,[]);});}
// pannello ridotto: una riga di simboli (COT e valute), stesso colore delle card
function chipPannello(box,cot,W){const c=box.querySelector(".sk-chip");if(!c)return;const s=x=>x=="su"?"▲":x=="giu"?"▼":"=";
 c.innerHTML=(cot?`<span class="${cot.c}">COT ${s(cot.c)}</span>`:"")+W.map(w=>{const [,cl]=nvStato(w);return `<span class="${cl}">${w.v} ${w.voto==null?"–":s(cl)}</span>`;}).join("");}
// v9.466 sezioni che si aprono e si chiudono (ricordate nel browser, "ebPanSez"); la freccia in alto riduce tutto il pannello
function apriChiudi(box){let M={};try{M=JSON.parse(localStorage.getItem("ebPanSez")||"{}")||{};}catch(_){}
 const salva=()=>{try{localStorage.setItem("ebPanSez",JSON.stringify(M));}catch(_){}};
 // v9.471 (Ya, 18/12/2026: "lascialo solo su Lettura di oggi") sezioni sempre aperte, si riduce solo il pannello intero
 const rid=()=>{box.classList.toggle("sk-ridotto",!!M._pan);const b=box.querySelector("[data-pan]");if(b){b.setAttribute("aria-label",M._pan?"Espandi il pannello":"Riduci il pannello");b.title=M._pan?"Espandi":"Riduci";}
  const ch=box.querySelector(".sk-chip");if(ch)ch.hidden=!M._pan;};rid();
 if(box.dataset.ac)return;box.dataset.ac="1";
 box.addEventListener("click",e=>{if(e.target.closest("details,summary,a,.sk-flp"))return;
  if(e.target.closest("[data-pan]")){M._pan=!M._pan;salva();rid();console.log("[EdgeValor] pannello",M._pan?"ridotto":"aperto");return;}
  });}
function disegnaCOT(spec){const box=$("tvcot");try{
 if(spec[0]=="c"){box.innerHTML=profiloCripto(spec.slice(2));return;}     // v9.202 cripto: profilo al posto del COT
 const f=flussiDi(spec);if(!f.length){box.innerHTML=`<p class="sk-vuoto">Nessun dato COT per questo strumento.</p>`;return;}
 const k=spec.slice(2),p=spec[0]=="p"?D.pairs.find(x=>x.pair==k)||{}:null,inv=spec[0]=="a"&&invDi(k);
 const L=lettura(spec,f,p,k,inv),[ud]=f[f.length-1];
 // v9.133 GRAFICO DEI FLUSSI ALTO (Ya, 01/12/2026: "lavorare in verticale, al passaggio sulle barre percentuale e data
 //   dell'uscita del COT"): 200 px di altezza, scala in % a sinistra, mesi sotto, fumetto con uscita, dato del martedi'
 //   e variazione; le ultime 3 settimane piene, le altre attenuate. Stessi dati di prima.
 // v9.362 SCALA CHE SI ADATTA DA SOLA (Ya, 12/12/2026: "come mai non ci sono altre percentuali? Una scala che si adatta,
 //   fatta bene una volta per sempre"). Prima le etichette erano solo a meta' scala (+10% / -10%) anche con una barra
 //   da -19%: la barra era giusta ma sembrava fuori scala. Ora il massimo della scala e' il primo valore "tondo" sopra
 //   la barra piu' lunga (1, 2, 2,5, 5, 10 per ogni ordine di grandezza: 0,5% come 250%) e le etichette sono 5:
 //   massimo, meta', zero, meta', minimo. Nessun elenco fisso da aggiornare.
 const max=Math.max(...f.map(x=>Math.abs(x[1])),0.01),ord=Math.pow(10,Math.floor(Math.log10(max))),mant=max/ord,
  top=+(([1,2,2.5,5,10].find(q=>q>=mant-1e-9)||10)*ord).toPrecision(6),sc=top/2,decS=sc>=1&&sc%1==0?0:(sc*10)%1==0?1:2,W=600,H=200,bw=W/f.length;
 const Yf=v=>H/2-v/top*(H/2-9),ven=giornoUscitaCot;
 const barre=f.map(([d,v],i)=>{const y0=Yf(Math.max(v,0)),y1=Yf(Math.min(v,0)),recente=i>=f.length-3;
  return `<rect data-i="${i}" x="${(i*bw+bw*.16).toFixed(1)}" y="${y0.toFixed(1)}" width="${(bw*.68).toFixed(1)}" height="${Math.max(y1-y0,1).toFixed(1)}" rx="2"
   fill="${v>=0?"var(--sb)":"var(--ss)"}" opacity="${recente?1:.5}"/>`;}).join("");
 const griglia=[top,sc,-sc,-top].map(q=>`<line x1="0" x2="${W}" y1="${Yf(q).toFixed(1)}" y2="${Yf(q).toFixed(1)}" class="sk-flr"/>`).join("");
 const fascia=`<rect x="${((f.length-3)*bw).toFixed(1)}" y="0" width="${(3*bw).toFixed(1)}" height="${H}" fill="var(--soft)" opacity=".7"/>`;
 const MM=EB_LANG=="en"?["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]:["gen","feb","mar","apr","mag","giu","lug","ago","set","ott","nov","dic"];
 const mesi=f.map(([d],i)=>i&&d.slice(5,7)!=f[i-1][0].slice(5,7)?`<span style="left:${((i+.5)/f.length*100).toFixed(2)}%">${MM[+d.slice(5,7)-1]}</span>`:"").join("");
 const sgn=(v)=>{v=ebZ(v,2);return (v>0?"+":v<0?"−":"")+fx(Math.abs(v))+"%";};
 // il titolo dentro il testo completo si toglie: e' gia' il titolo della riga (niente doppioni)
 const senzaTitolo=h=>h.replace(/^(<div class="(?:tatt|rnv[^"]*)"><p>|<div class="rnv[^"]*">)?\s*<b>[^<]{2,48}<\/b>\s*(<span class="small">[^<]*<\/span>)?\s*(\([^)]{0,60}\))?\s*:?\s*/,(m,a)=>a||"");
 const carta=c=>c.html?`<div class="sk-c ${c.c||""}">${c.html}</div>`:`<div class="sk-c ${c.c||""}"><small>${c.t}</small><b>${c.v}</b>${c.s?`<em>${c.s}</em>`:""}</div>`;
 const VAL=valuteNotizie(spec,p,k);   // v9.466 valute delle notizie: base e quotata (coppie), USD per il resto
 const titAltre=L.carte.map(c=>c.t).join(" e ");
 box.innerHTML=`<div class="sk-top"><b>Lettura di oggi</b><details class="info"><summary title="Come leggerla" aria-label="Informazioni">i</summary><div><b>COT (speculatori)</b>: il segnale del report COT (lo stesso degli avvisi della watchlist), con il punteggio da &minus;100 a +100. <b>Notizie per valuta</b>: i dati usciti nelle ultime 4 settimane contro le attese, con il verso giusto per la valuta (inflazione, crescita, lavoro e tassi sopra le attese = a favore; disoccupazione sopra le attese = contro). Voto da 0 a 100: sopra 60 forte, sotto 40 debole. <b>Stagionalit&agrave;</b>: la settimana del COT negli anni passati. <b>Storico</b>: quota dei segnali passati riusciti 4 settimane dopo.<p class="sk-io"${L.cot?"":" hidden"}><b class="sk-iot">Oggi</b>${L.cot?`<span class="sk-iol"><b>COT</b> ${L.cot.det}</span>`:""}</p></div></details><span class="sk-chip" hidden></span><button type="button" class="sk-rid" data-pan aria-label="Riduci il pannello" title="Riduci"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg></button></div>
  ${L.cot?`<div class="sk-sez" data-sez="cot"><h3>COT (speculatori)</h3><div class="sk-sb">${L.cot.html}</div></div>`:""}
  ${VAL.length?`<div class="sk-sez" data-sez="notizie"><h3>Notizie per valuta &middot; 4 settimane</h3><div class="sk-sb sk-nv"><p class="sk-vuoto">${T("Lettura delle notizie in corso...")}</p></div></div>`:""}
  ${L.carte.length?`<div class="sk-sez" data-sez="altre"><h3>${titAltre}</h3><div class="sk-sb"><div class="sk-carte">${L.carte.map(carta).join("")}</div></div></div>`:""}
  <div class="sk-sez" data-sez="flussi"><h3>Flussi, ultimi 26 report <details class="info"><summary title="Come leggerli" aria-label="Informazioni">i</summary><div>Ogni barra = un report COT: variazione della posizione netta degli speculatori in % dei contratti aperti${p?" (valuta base meno valuta quotata)":""}. Verde comprano, rosso vendono. Dal 16 dicembre 2026 il report esce due volte a settimana: il mercoled&igrave; con i dati del luned&igrave;, il venerd&igrave; con i dati del mercoled&igrave;.</div></details></h3>
   <div class="sk-sb"><div class="sk-fl"><p>${sintesiFlussi(f)}</p>
    <div class="sk-flg"><div class="sk-fly" style="min-width:${(fx(top,decS).length+2.6).toFixed(1)}ch">${[top,sc,0,-sc,-top].map(q=>`<span style="top:${(Yf(q)/H*100).toFixed(2)}%">${q?(q>0?"+":"−")+fx(Math.abs(q),decS)+"%":"0"}</span>`).join("")}</div>
     <div class="sk-flp"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Flussi COT settimanali">${fascia}${griglia}<line x1="0" x2="${W}" y1="${H/2}" y2="${H/2}" class="sk-fl0"/>${barre}</svg>
      <div class="sk-flm">${mesi}</div><div class="sk-tip" hidden></div></div></div></div></div></div>`;
 apriChiudi(box);notizieValute(box,VAL,p?[p.base,p.quote]:null,p||D.assets[k]||{},L.cot);   // v9.466
 // v9.169 DOLLARO nella Lettura di oggi (solo fondatore): distanza del DXY dalla media a 50 giorni rispetto ai 2 anni
 //   prima (13c_candele.js, ebCandele.dxy). Contesto per oro, argento e crypto; non e' un segnale (studi/studio_dxy.py).
 //   v9.172 arancio quando e' esteso (sopra o sotto: e' un estremo, non un "bene/male"); si aggiorna a ogni giro live
 if(false&&window.ebCandele&&ebCandele.dxy){             // v9.466 card Dollaro sostituita da "Notizie per valuta" (USD) - codice tenuto per chi la richiede
  const dollaro=()=>{if(!box.isConnected){removeEventListener("eb-live",dollaro);return;}ebCandele.dxy().then(u=>{
   const cc=box.querySelector(".sk-carte");if(!u||u.e==null||!cc||!box.isConnected)return;
   const al=u.hi!=null&&u.e>=u.hi,ba=u.lo!=null&&u.e<=u.lo,v=(u.e>0?"+":u.e<0?"−":"")+fx(Math.abs(u.e),2)+"%";
   // v9.179 ciambella = percentile di oggi sui 2 anni prima (arancio agli estremi)
   // v9.452 (Ya, 18/12/2026: "dollaro debole o apprezzato, con una freccia verde su / rossa giu'") sopra la media a 50 giorni =
   //   dollaro forte (freccia verde inclinata in su), sotto = debole (rossa in giu'); agli estremi dei 2 anni "molto forte/debole"
   const su=u.e>=0,col=su?"var(--sb)":"var(--ss)",fr=`<svg class="sk-fr" viewBox="0 0 16 16" aria-hidden="true"><path d="${su?"M3 13 13 3M6 3h7v7":"M3 3l10 10M13 6v7H6"}" fill="none" style="stroke:${col}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
   const st=al?"Molto forte":ba?"Molto debole":su?"Forte":"Debole",dove=su?"sopra la media a 50 giorni":"sotto la media a 50 giorni";
   const h=u.p!=null?`<div class="sk-dt"><small>Dollaro</small><b style="color:${col}">${fr}${st}</b><em>${v} ${dove}</em></div><div class="sk-dw">${ciambella(u.p,col)}</div>`
    :`<small>Dollaro</small><b style="color:${col}">${fr}${st} · ${v}</b><em>${dove}</em>`;
   let el=cc.querySelector(".sk-dxy");if(!el){el=document.createElement("div");cc.appendChild(el);}
   el.className="sk-c sk-dxy"+(u.p!=null?" sk-don":"");if(el.innerHTML!==h)el.innerHTML=h;}).catch(()=>{});};
  dollaro();addEventListener("eb-live",dollaro);}
 // v9.445 TASTO DESTRO SUL PANNELLO: menu nostro (13c_candele.js, ebCandele.menuPannello) al posto di quello del browser.
 //   Una volta sola per box (box.dataset.ctx); la scheda sotto il mouse decide le voci. Maiusc + destro = menu del browser.
 if(!box.dataset.ctx){box.dataset.ctx="1";box.addEventListener("contextmenu",e=>{if(e.shiftKey||!window.ebCandele||!ebCandele.menuPannello)return;
  if(matchMedia("(pointer:coarse)").matches)return;                    // telefono: tocco lungo come prima
  const c=e.target.closest(".sk-c"),nome=c?(c.querySelector("small")||{}).textContent||"":"",fl=e.target.closest(".sk-fl");
  const tipo=c&&c.classList.contains("sk-dxy")?"dxy":c&&c.classList.contains("sk-cot")?"spec":/Stagional|Seasonal/i.test(nome)?"stag":fl||/Speculat/i.test(nome)?"spec":"";
  const det=[...box.querySelectorAll("details")].find(d=>/Stagional|Seasonal/i.test((d.querySelector("summary")||{}).textContent||""));
  const testo=()=>{const r=[...box.querySelectorAll(".sk-cot,.sk-nvr,.sk-carte .sk-c")]   /* v9.466 COT e notizie per valuta compresi */.map(x=>(x.classList.contains("sk-cot")?T("COT (speculatori)")+" · ":"")+[...x.querySelectorAll(".sk-nvn,small,b,.sk-cs span:nth-child(2),em")].map(y=>[...y.childNodes].map(n=>n.textContent.trim()).filter(Boolean).join(" ")).filter(Boolean).join(" · "));
   const sf=box.querySelector(".sk-fl p");return [(window.TV&&tvInfo(TV.spec).nome)||"",T("Lettura di oggi")+":",...r,sf?sf.textContent.trim():""].filter(Boolean).join("\n");};
  if(ebCandele.menuPannello(e,{tipo,testo,stag:det?()=>{det.open=true;det.scrollIntoView({block:"nearest",behavior:"smooth"});}:null}))e.preventDefault();});}
 // fumetto: passaggio del mouse o tocco su una barra (la piu' vicina al dito)
 const fp=box.querySelector(".sk-flp"),tip=fp&&fp.querySelector(".sk-tip"),rs=fp?[...fp.querySelectorAll("rect[data-i]")]:[];
 if(fp){const mostra=ev=>{const r=fp.getBoundingClientRect(),i=Math.max(0,Math.min(f.length-1,Math.floor((ev.clientX-r.left)/r.width*f.length))),[d,v]=f[i];
   rs.forEach((x,j)=>x.classList.toggle("on",j==i));
   tip.innerHTML=`<b>Report del ${fd(cotUscita(d))}</b><em style="color:${v>=0?"var(--sb)":"var(--ss)"}">${sgn(v)} open interest</em>${flussiLs(spec,d).map(q=>{
     const num=(n,su)=>`<i style="color:${!n?"var(--ink2)":(n>0)==su?"var(--sb)":"var(--ss)"}">${n>0?"+":n<0?"−":""}${(()=>{try{return Math.abs(n).toLocaleString(EB_LOC,{maximumFractionDigits:0,useGrouping:"always"});}catch(e){return fx(Math.abs(n),0);}})()}</i>`;   // "always": in italiano anche 1.328 ha il punto
     return `<span class="sk-tls">${q.n?`<u>${esc(q.n)}</u>`:""}Long ${num(q.l,true)}<s>·</s>Short ${num(q.s,false)}${q.n?"":" "+T("contratti")}</span>`;}).join("")}<small>speculatori, dato di ${cotGiorno(d)} ${fd(d)}</small>`;
   tip.hidden=false;const x=(i+.5)/f.length*r.width,w=tip.offsetWidth;tip.style.left=Math.max(0,Math.min(r.width-w,x-w/2))+"px";};
  const via=()=>{tip.hidden=true;rs.forEach(x=>x.classList.remove("on"));};
  fp.addEventListener("pointermove",mostra);fp.addEventListener("pointerdown",mostra);fp.addEventListener("pointerleave",e=>{if(e.pointerType=="mouse")via();});
  // v9.209 (Ya: "se tocco da qualche altra parte devono scomparire") telefono e PC: un tocco/clic fuori dal grafico
  //   dei flussi, o sul fumetto stesso, lo chiude; anche lo scorrimento della pagina lo chiude
  tip.addEventListener("pointerdown",e=>{e.stopPropagation();via();});
  const fuori=e=>{if(!fp.isConnected){document.removeEventListener("pointerdown",fuori,true);removeEventListener("scroll",scorri,true);return;}
   if(!tip.hidden&&!fp.contains(e.target))via();};
  const scorri=()=>{if(!fp.isConnected){removeEventListener("scroll",scorri,true);return;}if(!tip.hidden)via();};
  document.addEventListener("pointerdown",fuori,true);addEventListener("scroll",scorri,{capture:true,passive:true});}
 // v9.120 righe di dettaglio (Speculatori in dettaglio, Banche, Contratti aperti, Contesto, Lettura tattica) tolte su richiesta di Ya
 /* i link [data-vai] (es. "Approfondisci" della stagionalita') sono gestiti da un unico ascoltatore globale (vedi navigazione) */
 }catch(e){box.innerHTML="";console.error("[EdgeValor] pannello COT:",e);try{window.ebErrore&&ebErrore("Scheda: lettura",e);}catch(_){}}}   // se si rompe sparisce il pannello, non il grafico
/* AVVISO NOTIZIA nel pannello del grafico: compare SOLO quando una notizia (es. CPI, Fed) va contro il
   segnale, perche' cambia il "quando" entrare. Nessun voto di affidabilita' (tolto in v6.16). */
function avvisoNotizia(spec){const[t,id]=spec.split(":");if(t!="p")return "";const p=D.pairs.find(x=>x.pair==id);
 if(!p||!p.news||p.news.effetto!="penalizza"||p.label=="NEUTRO")return "";
 const ev=[...(p.news.oggi||[]),...(p.news.eventi||[]).map(x=>x.nome)].filter(Boolean);
 return `<span class="badge" style="--bc:var(--ss)" title="${esc("Notizia contraria al segnale: "+(ev.join(", ")||"vedi riepilogo"))}">NOTIZIA CONTRARIA</span>`;}
/* v9.55 GRAFICO NOSTRO al posto di TradingView (Ya, 27/11/2026): dove abbiamo le candele (28 coppie, indici, oro,
   argento, petrolio, gas, rame, crypto, cambi emergenti) si usa il motore di 13c_candele.js in modalita' "scheda":
   fasce degli speculatori, uscite del COT, notizie, MA 50 / MA 200 / RSI. Dove non le abbiamo (obbligazioni, agricoli,
   carne, DXY, VIX...) resta TradingView, come prima. Se le candele non arrivano si torna da soli a TradingView.
   chiaveCandele -> {k: strumento (fasce e notizie), sym: simbolo delle candele se diverso, inv, valute} oppure null */
function chiaveCandele(spec){
 // v9.629 motore del grafico non caricato = TUTTI i grafici finirebbero su TradingView in silenzio: va nel Registro anomalie
 if(!window.ebCandele||!ebCandele.simbolo){console.warn("[EdgeValor] grafico: motore delle candele non caricato, si ripiega su TradingView",spec);
  try{window.ebErrore&&ebErrore("Grafico: motore non caricato","ripiego su TradingView per "+spec);}catch(_){}return null;}
 const k=spec.slice(2);
 if(ebCandele.simbolo(k))return {k};
 if(spec=="a:USD"&&ebCandele.simbolo("DXY"))return {k:"DXY"};      // v9.629 Dollaro USA (composito) = indice del dollaro (prima: TradingView)
 // valute del COT (EUR, JPY...): il grafico e' la coppia contro il dollaro gia' usata da TradingView (es. USDJPY, al contrario)
 const tv=(D.tv||{})[k]||{},c=String(tv.s||"").split(":").pop(),sc=c&&c.length==6?ebCandele.simbolo(c):null;
 return sc?{k,sym:sc[0],inv:!!tv.inv,valute:[c.slice(0,3),c.slice(3)]}:null;}
/* v9.57 POSIZIONE COT nel tempo per il riquadro "COT" del grafico: la posizione netta di oggi (% open interest, base
   meno quotata per le coppie) e, andando indietro, si tolgono le variazioni settimanali gia' usate dai flussi.
   E' una ricostruzione (la % dell'open interest cambia anche con il totale dei contratti): per la forma, non al decimale. */
// giorno in cui il report COT diventa pubblico: fino all'8/12/2026 dati del martedi', fuori il venerdi' (+3);
// dal 14/12/2026 dati del lunedi' fuori il mercoledi' e dati del mercoledi' fuori il venerdi' (+2)
function giornoUscitaCot(d){return new Date(Date.parse(d+"T12:00Z")+(d>="2026-12-14"?2:3)*864e5).toISOString().slice(0,10);}
// v9.62 posizione VERA settimana per settimana (D.pos, 3 anni, dal file a richiesta; sul PC anche D.assets[k].pos).
//   Coppia = base meno quotata (stessa regola del punteggio), strumenti invertiti col segno cambiato. Data = venerdi' d'uscita.
// v9.799 (Ya, 1/1/2027: "come mai l'indicatore non copre a parita' del prezzo presente?") LA STORIA PRIMA DEL 2020.
//   D.posL = {mercato: [[data, fondi, commerciali]]} dei report prima di quelli del file generale, dal 1992 (euro dal 1999).
//   ebStoriaCot(spec) scarica solo i mercati del grafico aperto (coppia = due file, circa 15 KB l'uno, protetti come il
//   resto) -> true se e' arrivato qualcosa di nuovo. Un file mancante non blocca niente: resta la storia dal 2020.
//   DEBUG (F12): await ebStoriaCot("a:GOLD"); D.posL.GOLD[0]
window.ebStoriaCot=(function(){const Q={};
 const uno=k=>{if(Q[k])return Q[k];if(!/^[A-Z0-9]{2,12}$/.test(k))return Promise.resolve(false);
  return Q[k]=fetch("storia_cot/"+k+".json").then(r=>{if(r.status==404)return null;if(!r.ok)throw new Error("HTTP "+r.status);return r.json();}).then(premJ)
   .then(j=>{if(!j||!j.d0||!Array.isArray(j.g)||!j.g.length||j.s.length!=j.g.length)return false;const L=[];let t=Date.parse(j.d0+"T12:00Z");
     for(let i=0;i<j.g.length;i++){t+=j.g[i]*864e5;const r=[new Date(t).toISOString().slice(0,10),j.s[i]/10];if(j.c&&j.c[i]!=null)r.push(j.c[i]/10);L.push(r);}
     (D.posL=D.posL||{})[k]=L;return true;})
   .catch(e=>{delete Q[k];console.warn("[EdgeValor] storia COT:",k,String(e&&e.message||e));return false;});};
 return async spec=>{try{if(!D.pos||typeof EB_PREMIUM=="undefined"||!EB_PREMIUM)return false;const k=String(spec).slice(2),p=spec[0]=="p"?(D.pairs||[]).find(x=>x.pair==k):null,K=(p?[p.base,p.quote]:[k]).filter(x=>D.pos[x]);
   return (await Promise.all(K.map(uno))).some(Boolean);}catch(e){console.warn("[EdgeValor] storia COT",e);return false;}};})();
// la serie completa di un mercato: prima i report vecchi (se scaricati), poi quelli del file generale
function posTutte(g){const P=(D.pos&&D.pos[g])||(D.assets[g]||{}).pos||null,V=P&&P.length&&D.posL&&D.posL[g];return V?V.filter(r=>r[0]<P[0][0]).concat(P):P;}
function storicoPos(spec){const k=spec.slice(2),P=posTutte;
 const ven=giornoUscitaCot;
 if(spec[0]=="p"){const p=D.pairs.find(x=>x.pair==k)||{},b=P(p.base),q=P(p.quote);if(!b||!q)return null;
  const mq=new Map(q);const o=b.filter(x=>mq.has(x[0])).map(x=>[ven(x[0]),+(x[1]-mq.get(x[0])).toFixed(2)]);return o.length?o:null;}
 const s=P(k);if(!s||!s.length)return null;const inv=invDi(k);return s.map(x=>[ven(x[0]),inv?-x[1]:x[1]]);}
// v9.441 (Ya, 17/12/2026: "commercials e non commercials, l'incrocio come lettura") netto dei Commercial in % OI per
//   settimana (terzo valore di D.pos, cot_radar/analisi.posizioni), con le stesse regole della linea degli speculatori:
//   cambia al venerdi' dell'uscita, coppie = valuta base meno valuta quotata, strumenti invertiti col segno opposto.
function storicoComm(spec){try{const k=spec.slice(2),P=posTutte;
 const ven=giornoUscitaCot;let o;
 if(spec[0]=="p"){const p=D.pairs.find(x=>x.pair==k)||{},b=P(p.base),q=P(p.quote);if(!b||!q)return null;
  const mq=new Map(q.filter(x=>x[2]!=null).map(x=>[x[0],x[2]]));o=b.filter(x=>x[2]!=null&&mq.has(x[0])).map(x=>[ven(x[0]),+(x[2]-mq.get(x[0])).toFixed(2)]);}
 else{const s=P(k);if(!s)return null;const inv=invDi(k);o=s.filter(x=>x[2]!=null).map(x=>[ven(x[0]),inv?-x[2]:x[2]]);}
 return o.length>26?o:null;}catch(e){return null;}}
function livelliCOT(spec){try{const st=storicoPos(spec);if(st&&st.length>26)return st;
 const k=spec.slice(2),f=flussiDi(spec);if(!f.length)return null;
 const pc=g=>(D.assets[g]||{}).pct_oi;let ora;
 if(spec[0]=="p"){const p=D.pairs.find(x=>x.pair==k)||{};if(pc(p.base)==null||pc(p.quote)==null)return null;ora=pc(p.base)-pc(p.quote);}
 else{if(pc(k)==null)return null;ora=invDi(k)?-pc(k):pc(k);}
 // il dato e' del MARTEDI' ma si conosce solo il VENERDI' dell'uscita: sul grafico cambia dal venerdi' (niente "senno di poi")
 const ven=giornoUscitaCot;
 const out=new Array(f.length);let v=ora;for(let i=f.length-1;i>=0;i--){out[i]=[ven(f[i][0]),+v.toFixed(2)];v-=f[i][1];}
 return out;}catch(e){return null;}}
function usaTV(){const pan=$("tvpannello");pan.classList.add("contv");pan.classList.remove("nostro");$("tvlink").style.display="";
 // v9.55 se il grafico incorporato non e' il future, lo si dice in testata (una volta sola)
 const k=TV.spec.slice(2),w=TV.spec[0]=="a"?WIDGET[k]:null,so=$("tvsotto");
 if(w&&so&&!so.querySelector(".tvcfd"))so.insertAdjacentHTML("beforeend",` &middot; <span class="tvcfd">grafico: ${esc(w[1]||"prezzo CFD del future")}</span>`);
 disegnaTV();}
function disegnaNostro(spec,ck){const box=$("tvchart"),pan=$("tvpannello");pan.classList.add("nostro");pan.classList.remove("contv");
 $("tvlink").style.display="none";   // v9.178 (Ya, 03/12/2026: "togli TradingView dove c'e' il nostro grafico") il link resta solo dove serve TradingView
 // sagoma di attesa (come per TradingView) mentre arrivano candele e, per il Premium, fasce e notizie (verifica.json)
 box.innerHTML=`<div class="tvsk" aria-hidden="true"><div class="tvsk-top"><i class="sk" style="width:180px;height:26px"></i><i class="sk" style="width:150px;height:26px"></i></div>
  <div class="tvsk-corpo"><div class="tvsk-barre">${Array(26).fill(0).map((_,i)=>`<i class="sk" style="height:${22+((i*37)%62)}%"></i>`).join("")}</div>
   <div class="tvsk-assi">${Array(5).fill('<i class="sk" style="width:38px;height:11px"></i>').join("")}</div></div></div>`;
 let fatto=false;
 const parti=()=>{if(fatto)return;fatto=true;if(TV.spec!==spec||$("tvmodal").hidden)return;box.innerHTML="";
  ebCandele(box,{id:"sk",strumento:ck.k,generato:new Date().toISOString(),
   opz:{scheda:true,pop:spec,sym:ck.sym,inv:ck.inv,valute:ck.valute,cot:livelliCOT(spec),cotc:storicoComm(spec),storia:()=>ebStoriaCot(spec).then(ok=>ok?{cot:livelliCOT(spec),cotc:storicoComm(spec)}:null),manca:()=>{if(TV.spec!==spec||$("tvmodal").hidden)return;
     // v9.629 (Ya, 25/12/2026: "cerco l'oro e mi esce di nuovo TradingView"; 03/12: "non voglio piu' dipendere da
     //   TradingView") uno strumento che HA il nostro grafico non passa piu' a TradingView quando le candele non
     //   arrivano (dopo i 2 nuovi tentativi di 13c_candele.js): resta il nostro riquadro con il pulsante Riprova.
     //   TradingView resta solo per i mercati di cui non abbiamo le candele (agricoli, bestiame, gasolio).
     console.warn("[EdgeValor] grafico: candele non arrivate per",spec,"- riquadro Riprova (niente TradingView)");
     box.innerHTML=`<div class="tvmsg tvmanca"><span>${T("Le candele non sono arrivate.")}</span><button type="button" class="tvriprova">${T("Riprova")}</button></div>`;
     box.querySelector(".tvriprova").onclick=()=>{console.log("[EdgeValor] grafico: nuovo tentativo chiesto dall'utente",spec);fatto=false;parti();};}}});};
 // fasce e notizie arrivano con verifica.json: si aspetta al massimo 2,5 secondi, poi il grafico parte comunque
 //   (un solo disegno: niente grafico che si ridisegna sotto il dito)
 // v9.81 (Ya, 28/11/2026: "dove sono gli speculatori passati e le fasce verticali?") se il file arrivava DOPO i 2,5
 //   secondi il grafico restava senza fasce e con la posizione COT solo delle ultime 26 settimane, per sempre.
 //   Ora, appena il file arriva, il grafico si ridisegna una volta con la storia completa.
 if(D.cmp||!window.ebCaricaVerifica)parti();else{let senza=false;
  ebCaricaVerifica().then(ok=>{if(!fatto)return parti();if(ok&&senza&&TV.spec===spec&&!$("tvmodal").hidden){fatto=false;parti();}},parti);
  setTimeout(()=>{if(!fatto){senza=true;parti();}},2500);}}
// v9.225 (Ya, 05/12/2026 dal piano Basic: "non dovrebbe portare al grafico, dovrebbe dire Passa a Premium") il grafico a
//   candele e' Premium: per il Basic OGNI strada (righe, Report COT, ricerca, "Mostrami" delle Novita') apre questa finestra
function graficoChiuso(spec){if(document.querySelector(".tvlock"))return;let nome="";try{nome=tvInfo(spec).nome||"";}catch(_){}
 const box=document.createElement("div");box.className="cmodal tvlock";
 box.innerHTML=`<div class="cmodal-box tvlock-b" role="dialog" aria-modal="true" aria-label="Grafico Premium"><button type="button" class="fbx tvlock-x" aria-label="Chiudi">&#x2715;</button>
  ${ebBlocco(T("Grafico a candele")+(nome?" · "+esc(T(nome)):""),T("Prezzo in tempo reale, posizionamento COT, indicatori, disegni e alert."))}</div>`;
 document.body.appendChild(box);requestAnimationFrame(()=>box.classList.add("on"));
 const via=()=>{box.classList.remove("on");setTimeout(()=>box.remove(),220);document.removeEventListener("keydown",tasto);};
 const tasto=e=>{if(e.key=="Escape")via();};document.addEventListener("keydown",tasto);
 box.addEventListener("click",e=>{if(e.target==box||e.target.closest(".tvlock-x")||e.target.closest("[data-premium]"))via();});}
function apriGrafico(spec){if(typeof EB_PREMIUM!="undefined"&&!EB_PREMIUM){graficoChiuso(spec);return;}
 try{localStorage.setItem("ebUltimoGrafico",spec);}catch(e){}   // v9.593 lo riapre la card "Grafico EdgeValor" della pagina Mercati
 TV.spec=spec;const info=tvInfo(spec),m=$("tvmodal");disegnaCOT(spec);document.querySelectorAll(".rsk").forEach(x=>x.remove());   /* v9.223 (Ya, 05/12/2026: "non lo voglio") riquadro "Rischio a leva" tolto dal grafico */   // v9.155 calcolatore del rischio (12d_rischio.js)
 $("tvtitolo").innerHTML=`<span class="pair">${esc(info.nome)}</span> ${avvisoNotizia(spec)}`;   /* v9.466 segnale e punteggio nel pannello (card COT) */
 $("tvsotto").innerHTML=`${esc(info.sotto)}`+   /* simbolo TradingView tolto: si vede gia' nel grafico */(info.inv?` &middot; <b style="color:var(--warn)">grafico quotato al contrario: posizionamento al RIALZO = grafico che SCENDE</b>`:"");
 $("tvlink").href="https://www.tradingview.com/chart/?symbol="+encodeURIComponent(info.sym||"");
 document.querySelectorAll("#tviv button").forEach(b=>b.classList.toggle("on",b.dataset.iv==TV.iv));
 m.hidden=false;bloccaPagina(true);
 // v9.612 TASTO INDIETRO: il grafico aperto e' una voce della cronologia (come la scheda di un titolo, 22_azioni.js).
 //   Prima "indietro" cambiava scheda e il grafico restava aperto sopra. Una sola voce anche passando da un grafico all'altro.
 try{const st=history.state||{};if(!st.tvGrafico)history.pushState({tvGrafico:1,ebN:(st.ebN||0)+1},"");}catch(e){console.warn("[EdgeValor] grafico: cronologia",e);}
 $("tvcot").scrollTop=0;$("tvpannello").scrollTop=0;           // ogni scheda si apre dall'inizio
 const ck=chiaveCandele(spec);if(ck)disegnaNostro(spec,ck);else usaTV();}
// chi="utente" = chiuso con X, Esc o clic fuori: si toglie anche la voce della cronologia. Senza argomento (si sta andando
//   altrove, o arriva dal tasto indietro) la voce resta: la riusa la scheda o il grafico che si apre subito dopo.
function chiudiGrafico(chi){const m=$("tvmodal");const eraAperto=!m.hidden;if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
 // v9.218 grafico a schermo intero spostato nel body (13c_candele.js): si toglie con la scheda
 document.querySelectorAll("body>.vfc-w").forEach(x=>x.remove());document.documentElement.classList.remove("vfcaperto");
 if($("tvpannello").classList.contains("pieno"))schermoPieno();m.hidden=true;bloccaPagina(false);$("tvchart").innerHTML="";
 if(chi==="utente"&&eraAperto){try{if(history.state&&history.state.tvGrafico)history.back();}catch(e){}}}
addEventListener("popstate",()=>{const m=$("tvmodal"),st=history.state;   // indietro con il grafico aperto: si chiude lui, la scheda resta
 if(m&&!m.hidden&&!(st&&(st.tvGrafico||st.vfcFull))){chiudiGrafico();console.log("[EdgeValor] cronologia: grafico chiuso");}});
/* BLOCCO DELLA PAGINA mentre il grafico e' aperto (soprattutto iPhone).
   Su iOS "overflow:hidden" non basta: trascinando sul grafico (es. per disegnare una zona) Safari muoveva
   anche la pagina sotto, o la ingrandiva. Qui: 1) la pagina viene "fissata" nella sua posizione (position:fixed)
   e poi rimessa dov'era alla chiusura; 2) lo zoom con le dita della pagina e' disattivato solo finche' il
   grafico e' aperto (il grafico TradingView continua a zoomare da solo). */
var BLOCCO={y:0,vp:null};
function bloccaPagina(on){const b=document.body,h=document.documentElement,vp=document.querySelector('meta[name="viewport"]');
 if(on){if(h.classList.contains("bloccato"))return;BLOCCO.y=window.scrollY;h.classList.add("bloccato");
  Object.assign(b.style,{position:"fixed",top:-BLOCCO.y+"px",left:"0",right:"0",width:"100%",overflow:"hidden"});
  if(vp){BLOCCO.vp=vp.content;vp.content=BLOCCO.vp+",maximum-scale=1,user-scalable=no";}}
 else{if(!h.classList.contains("bloccato"))return;h.classList.remove("bloccato");
  Object.assign(b.style,{position:"",top:"",left:"",right:"",width:"",overflow:""});window.scrollTo({top:BLOCCO.y,behavior:"instant"});
  if(vp&&BLOCCO.vp)vp.content=BLOCCO.vp;}}
// v9.679 (Ya, 28/12/2026: "il tasto Grafico in fondo al riquadro Macro non e' cliccabile") il tasto e' esso stesso un
//   <button data-tv>, e la regola "non aprire se il tocco e' su un pulsante" scartava anche lui: il tocco non faceva nulla
//   (lo stesso per le righe e il tasto Grafico degli strumenti). Ora si scarta solo un pulsante, link o casella che sta
//   DENTRO l'elemento con data-tv (es. la stellina dentro una riga); se l'elemento con data-tv e' il pulsante, si apre.
document.addEventListener("click",ev=>{const el=ev.target.closest("[data-tv]");if(!el)return;const b=ev.target.closest("button,a,input");
 if(b&&b!==el&&el.contains(b))return;
 console.log("[EdgeValor] grafico: aperto da",el.dataset.tv);try{apriGrafico(el.dataset.tv);}catch(e){fail("Grafico",null,e);}});
$("tvchiudi").onclick=()=>chiudiGrafico("utente");
$("tvmodal").addEventListener("click",ev=>{if(ev.target.id=="tvmodal")chiudiGrafico("utente");});
// Esc: se il grafico nostro e' a schermo intero esce prima da quello (lo gestisce 13c_candele.js), non chiude la scheda
document.addEventListener("keydown",ev=>{if(ev.key=="Escape"&&!$("tvmodal").hidden&&!document.documentElement.classList.contains("vfcaperto"))chiudiGrafico("utente");});
/* SCHERMO INTERO. iPhone (Safari e Chrome su iOS) NON permette lo schermo intero vero sugli elementi della pagina
   (solo sui video): li' usiamo un "finto" schermo intero via CSS (classe .pieno = pannello su tutta la finestra).
   Sugli altri browser si prova quello vero; se il browser lo rifiuta si ripiega sullo stesso metodo CSS. */
function schermoPieno(){const p=$("tvpannello"),on=p.classList.toggle("pieno");$("tvfull").classList.toggle("on",on);}   // la pagina e' gia' bloccata dal grafico aperto
$("tvfull").onclick=()=>{const p=$("tvpannello"),fs=document.fullscreenElement||document.webkitFullscreenElement;
 if(p.classList.contains("pieno"))return schermoPieno();                 // esco dal finto schermo intero
 if(fs){(document.exitFullscreen||document.webkitExitFullscreen).call(document);return;}
 const vero=p.requestFullscreen||p.webkitRequestFullscreen;
 if(!vero)return schermoPieno();                                          // iPhone: niente API -> CSS
 try{const r=vero.call(p);if(r&&r.catch)r.catch(()=>schermoPieno());}catch(e){schermoPieno();}};
document.querySelectorAll("#tviv button").forEach(b=>b.onclick=()=>{TV.iv=b.dataset.iv;document.querySelectorAll("#tviv button").forEach(x=>x.classList.toggle("on",x==b));disegnaTV();});
}catch(e){fail('Grafico',null,e);}

