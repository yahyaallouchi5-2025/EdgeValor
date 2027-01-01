/* ---------- v9.617 STAGIONALITA' SEMPLICE (Ya, 25/12/2026: "un'interfaccia smart, facile da comprendere e statistica
   affidabile"). Dentro la scheda Stagionalita': lo strumento scelto, i suoi prossimi 12 mesi in media e la PROSSIMA
   FINESTRA (entrata -> uscita) con quante volte ha funzionato. Ore, giorni e mesi restano sotto "Dettaglio".
   SOLO DISEGNO: i numeri arrivano pronti da cot_radar/stagionale_curva.py (curva, finestra, controlli di affidabilita'),
   nella chiave "smart" dello STESSO file che la scheda scarica gia' (orari/pubblico/<SIMBOLO>.json): nessuna chiamata
   in piu'. Lo strumento si sceglie con il selettore della scheda (10b_stag_roma.js), uno solo per le due viste.
   AGGANCIO: 10b chiama ebStagSmart.monta(box, X, simbolo) alla fine di ogni suo disegno. Uno strumento senza "smart"
   (meno di 10 anni di storia) mostra solo il Dettaglio, come prima.
   DEBUG: in console "[EdgeValor] stagionalita semplice" a ogni disegno, con strumento, anni, vista e finestra. */
try{(function(){
 const sez=document.getElementById("stag");if(!sez)return;
 const MB=T("gen feb mar apr mag giu lug ago set ott nov dic").split(" ");
 const S={anni:"10",vista:"semplice",cfr:[]};let ULT=null;           // ULT = ultimo (box, dati, simbolo) ricevuto da 10b
 try{const m=JSON.parse(localStorage.getItem("ebStagSmart")||"{}");if(m.anni)S.anni=String(m.anni);if(m.vista=="dettaglio")S.vista="dettaglio";if(Array.isArray(m.cfr))S.cfr=m.cfr.map(String).slice(0,6);}catch(e){}
 const avviso=t=>{const a=document.createElement("div");a.className="lavv";a.textContent=t;document.body.appendChild(a);setTimeout(()=>a.remove(),3200);};   // v9.631 avviso breve (stesso stile della lista)
 const salva=()=>{try{localStorage.setItem("ebStagSmart",JSON.stringify({anni:S.anni,vista:S.vista,cfr:S.cfr}));}catch(e){}};
 const gm=iso=>{const q=iso.split("-");return (+q[2])+" "+MB[+q[1]-1];};                 // "2027-01-25" -> "25 gen"
 const gda=iso=>{const d=new Date(iso+"T12:00:00Z");return Math.round((d-Date.UTC(d.getUTCFullYear(),0,1,12))/864e5);}; // giorno dell'anno 0..364
 const segno=(v,d=2)=>{v=ebZ(v,d);return (v>0?"+":v<0?"−":"")+fx(Math.abs(v),d)+"%";};
 const cl=(v,d=2)=>{v=ebZ(v,d);return v>0?"up":v<0?"down":"flat";};
 const info=(t,x)=>`<details class="info"><summary title="${t}" aria-label="Informazioni">i</summary><div>${x}</div></details>`;

 // ---------- v9.629 FINESTRA SCELTA A MANO (Ya, 25/12/2026: "selezionare dal punto A al punto B sul grafico e avere i
 //   risultati nella card, sugli anni scelti"). Si trascina sul grafico: entrata = dove si preme, uscita = dove si
 //   lascia. I numeri si calcolano QUI, con le STESSE regole del server (cot_radar/stagionale_curva.py: rendimento
 //   anno per anno, periodo qualsiasi, i 5 controlli di affidabilita'), sulla storia giornaliera che il grafico usa
 //   gia' (orari/pubblico/d1x = dal 2000, d1 = ultimi anni): due file, scaricati una volta sola alla prima selezione.
 //   La stessa finestra del server da' gli stessi numeri (prova: tests/test_stag_scelta_9629.py e strumento di prova).
 // v9.637 ANTEPRIMA DEL LINK (Ya: "si veda ancora prima del click"): /stagionalita/<simbolo>/ ha la sua immagine (curva
 //   e prossima finestra). Si usa solo per i simboli con la pagina pronta (stagionalita/elenco.json, scritto dal sito a
 //   ogni giro); per gli altri resta il link di prima (/stagionalita/?s=), che si apre uguale con l'anteprima generica.
 const PRONTE=new Set();
 try{fetch("/stagionalita/elenco.json?t="+Math.floor(Date.now()/6e5),{cache:"no-cache"}).then(r=>r.ok?r.json():null).then(j=>{if(j&&Array.isArray(j.s))j.s.forEach(x=>PRONTE.add(String(x)));
  console.log("[EdgeValor] stagionalita: link con anteprima pronti per",PRONTE.size,"strumenti");}).catch(()=>{});}catch(e){}
 /*CALCOLO-INIZIO v9.631: da qui a CALCOLO-FINE il calcolo puro (nessun disegno). La pagina pubblica /stagionalita/
   (cot_radar/pagine_pubbliche.py) copia questo blocco cosi' com'e': un solo codice per terminale e link condiviso. */
 const SILENZIO=new Set(),SER={},PRONTA={},NO={};                 // NO[sym] = quando la storia non e' arrivata (niente giri a vuoto: si riprova dopo 60 s)
 const mancata=sym=>NO[sym]&&Date.now()-NO[sym]<60000;
 function serie(sym){return SER[sym]||(SER[sym]=Promise.all(["d1x/","d1/"].map(c=>fetch(EB_RAW+"orari/pubblico/"+c+encodeURIComponent(sym)+".json").then(r=>r.ok?r.json():(r.status==404?{d:[]}:null)).catch(()=>null))).then(([lu,re])=>{
   const m=new Map();let ult="";for(const r of (lu&&lu.d)||[])if(r&&r[4]>0){m.set(r[0],+r[4]);if(r[0]>ult)ult=r[0];}
   for(const r of (re&&re.d)||[])if(r&&r[0]>ult&&r[4]>0)m.set(r[0],+r[4]);
   const d=[...m.keys()].sort();
   if(d.length<2520){delete SER[sym];NO[sym]=Date.now();console.warn("[EdgeValor] stagionalita semplice: storia giornaliera non arrivata per",sym,d.length,"giorni");
    // REGISTRO ANOMALIE: il server ha risposto ma la storia non basta (file mancante o corto) = guasto dei dati, non della rete di chi guarda
    if(lu&&re&&!SILENZIO.has(sym)&&window.ebErrore)ebErrore("Stagionalità, periodo scelto","storia giornaliera di "+sym+": "+d.length+" giorni (ne servono 2520)");
    return null;}
   delete NO[sym];
   console.log("[EdgeValor] stagionalita semplice: storia giornaliera",sym,d.length,"giorni dal",d[0],"al",d[d.length-1]);
   return PRONTA[sym]={d,p:d.map(k=>m.get(k))};}));}
 const piu=(iso,n)=>{const t=new Date(iso+"T12:00:00Z");t.setUTCDate(t.getUTCDate()+n);return t.toISOString().slice(0,10);};
 const giornoAnno=(a,m,g)=>{const t=new Date(Date.UTC(a,m-1,g,12));return t.getUTCMonth()!=m-1?a+"-02-28":t.toISOString().slice(0,10);};   // 29 febbraio -> 28
 const diffG=(a,b)=>Math.round((Date.parse(a+"T12:00:00Z")-Date.parse(b+"T12:00:00Z"))/864e5);
 const primaDi=(A,x)=>{let lo=0,hi=A.length;while(lo<hi){const m=(lo+hi)>>1;if(A[m]<x)lo=m+1;else hi=m;}return lo;};      // quanti elementi < x
 const finoA=(A,x)=>{let lo=0,hi=A.length;while(lo<hi){const m=(lo+hi)>>1;if(A[m]<=x)lo=m+1;else hi=m;}return lo;};       // quanti elementi <= x
 // rendimento % tra l'ultima chiusura PRIMA dell'entrata e l'ultima chiusura fino all'uscita (null se mancano dati)
 function rend(Z,e,u){const i=primaDi(Z.d,e)-1,j=finoA(Z.d,u)-1;if(i<0||j<=i)return null;if(diffG(e,Z.d[i])>7||diffG(u,Z.d[j])>7)return null;return (Z.p[j]/Z.p[i]-1)*100;}
 function anniFin(Z,anni,m,g,giorni){const o=[];for(const a of anni){const e=giornoAnno(a,m,g),r=rend(Z,e,piu(e,giorni));if(r!=null)o.push([a,r]);}return o;}
 function tipico(Z,anni,giorni){const v=[];for(const a of anni){let e=a+"-01-01";while(+e.slice(0,4)==a){const r=rend(Z,e,piu(e,giorni));if(r!=null)v.push(r);e=piu(e,5);}}return v.length?v.reduce((x,y)=>x+y,0)/v.length:0;}
 function stat(rr,tip){const v=rr.map(x=>x[1]),n=v.length;if(n<2)return null;const m=v.reduce((x,y)=>x+y,0)/n,sd=Math.sqrt(v.reduce((x,y)=>x+(y-m)*(y-m),0)/n),o=[...v].sort((x,y)=>x-y);
  return {n,su:v.filter(x=>x>0).length,media:m,mediana:n%2?o[(n-1)/2]:(o[n/2-1]+o[n/2])/2,peggiore:o[0],migliore:o[n-1],tipico:tip,t:sd>0?(m-tip)/(sd/Math.sqrt(n)):0};}
 const verso=st=>st.media-st.tipico>0?1:-1;
 // v9.629 (Ya, 26/12/2026: "manca il drawdown nella stagione che seleziono; volatilita': qualche parametro?") RISCHIO
 //   DENTRO LA FINESTRA, anno per anno sugli anni scelti:
 //   - drawdown = la discesa piu' profonda dal massimo toccato dentro la finestra (finestra al ribasso: la salita piu'
 //     alta dal minimo, cioe' il movimento contro quel verso); media degli anni, anno peggiore, valore di ogni anno;
 //   - volatilita' annua = deviazione standard delle variazioni giornaliere dentro la finestra x radice di 252, media
 //     degli anni; "norma" = lo stesso calcolo su tutti i giorni di quegli anni.
 function rischio(Z,anni,f){const m=+f.entrata.slice(5,7);let g=+f.entrata.slice(8,10);if(m==2&&g==29)g=28;const su=f.verso=="rialzo",dd=[],vv=[],vn=[];
  const sd=a=>{if(a.length<5)return null;const mu=a.reduce((x,y)=>x+y,0)/a.length;return Math.sqrt(a.reduce((x,y)=>x+(y-mu)*(y-mu),0)/a.length)*Math.sqrt(252)*100;};
  for(const a of anni){const e=giornoAnno(a,m,g),u=piu(e,f.giorni),i=primaDi(Z.d,e)-1,j=finoA(Z.d,u)-1;
   if(i>=0&&j>i&&diffG(e,Z.d[i])<=7&&diffG(u,Z.d[j])<=7){let rif=Z.p[i],peg=0;const r=[];
    for(let k=i+1;k<=j;k++){const q=Z.p[k];r.push(q/Z.p[k-1]-1);if(su){if(q>rif)rif=q;peg=Math.min(peg,q/rif-1);}else{if(q<rif)rif=q;peg=Math.min(peg,-(q/rif-1));}}
    dd.push([a,peg*100]);const v=sd(r);if(v!=null)vv.push(v);}
   const i0=primaDi(Z.d,a+"-01-01"),i1=finoA(Z.d,a+"-12-31")-1,r2=[];for(let k=Math.max(1,i0);k<=i1;k++)r2.push(Z.p[k]/Z.p[k-1]-1);const v2=sd(r2);if(v2!=null)vn.push(v2);}
  if(dd.length<2)return null;const med=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null,peg=dd.reduce((x,y)=>y[1]<x[1]?y:x);
  return {anni:dd,medio:med(dd.map(x=>x[1])),max:peg[1],maxAnno:peg[0],vol:med(vv),norma:med(vn)};}
 // e0 = giorni da oggi all'entrata, giorni = durata. Ritorna lo stesso oggetto "finestra" del server, con scelta:true
 // v9.801 soglia del test t calibrata sul caso (cot_radar/stagionale_curva.py, soglia_t): chi sceglie tra centinaia di date ne trova sempre una bella. "una" = soglia per chi chiede un periodo preciso (un mese su 12)
 const sogliaT=n=>n>=25?3.7:n>=20?3.85:n>=15?4.2:5.2;
 function finestraScelta(Z,anni,oggi,e0,giorni,una){const ent=piu(oggi,e0),m=+ent.slice(5,7);let g=+ent.slice(8,10);if(m==2&&g==29)g=28;
  const tip=tipico(Z,anni,giorni),rr=anniFin(Z,anni,m,g,giorni),st=stat(rr,tip);if(!st)return null;
  const v=verso(st),no=[];
  if(st.n<10)no.push("anni");
  if((v>0?st.su:st.n-st.su)/st.n<0.70)no.push("quota");
  if((st.media>0)!=(v>0))no.push("tendenza");
  if(Math.abs(st.t)<(una?3:sogliaT(st.n)))no.push("t");
  const base=giornoAnno(2023,m,g);
  for(const sp of [-3,3]){const e=piu(base,sp),s2=stat(anniFin(Z,anni,+e.slice(5,7),+e.slice(8,10),giorni),tip);if(!s2||verso(s2)!=v){no.push("date");break;}}
  const meta=rr.length>>1,a=stat(rr.slice(0,meta),tip),b=stat(rr.slice(meta),tip);if(!a||!b||verso(a)!=v||verso(b)!=v)no.push("tempo");
  const ult=rr.slice(-5),r2=x=>Math.round(x*100)/100;
  return {scelta:true,entrata:ent,uscita:piu(ent,giorni),giorni,verso:v>0?"rialzo":"ribasso",n:st.n,a_favore:v>0?st.su:st.n-st.su,media:r2(st.media),mediana:r2(st.mediana),
   peggiore:r2(v>0?st.peggiore:st.migliore),tipico:r2(tip),t:r2(st.t),affidabile:!no.length,non_superati:no,ultimi5:ult.filter(x=>(x[1]>0)==(v>0)).length,ultimi5_n:ult.length,anni:rr.map(x=>[x[0],r2(x[1])])};}
 window.ebStagScelta={serie:s=>{SILENZIO.add(s);return serie(s);},finestraScelta,rischio,piu,diffG};                    // DEBUG, prove e pagina pubblica
 /*CALCOLO-FINE*/

 // ---------- grafico "i prossimi 12 mesi, in media" (SVG). La curva dell'anno (1 gen - 31 dic) viene fatta PARTIRE DA OGGI:
 //   base 100 oggi, a destra i 12 mesi che seguono. Cosi' la prossima finestra e' sempre un pezzo solo, subito a sinistra
 //   (con l'anno di calendario una finestra dicembre-gennaio finiva spezzata ai due bordi). stretto = telefono.
 // v9.629 (Ya, 26/12/2026: "un paragone tra le annualita': 5/10 anni, come si sviluppano le linee stagionali, con colori
 //   diversi") altre = [[anni, curva]] dei periodi spuntati in "Confronta": una linea per periodo, ognuna col suo colore
 //   fisso (COLP), sulla stessa scala e con la stessa partenza (100 oggi). La linea del periodo attivo resta in primo piano.
 const COLP={5:"#f5b942",10:"#5aa9ff",15:"#c084fc",20:"#ff8a65",25:"#4dd0e1",30:"#f472b6"};
 function grafico(a,oggi,stretto,fin_,altre,Hpc){const c0=a.curva,f=fin_===undefined?a.finestra:fin_,o=Math.min(364,gda(oggi));
  const giro=q=>Array.from({length:365},(_,i)=>{const k=o+i;return k<=364?q[k]/q[o]*100:q[364]/q[o]*q[k-365];});
  const c=giro(c0),CF=(altre||[]).map(([n,q])=>[n,giro(q)]);
  const W=stretto?380:720,H=stretto?250:(Hpc||400),L=stretto?36:46,R=10,Tp=16,B=30,w=W-L-R,h=H-Tp-B;
  const tutte=c.concat(...CF.map(x=>x[1])),mn=Math.min(...tutte),mx=Math.max(...tutte),pad=(mx-mn)*0.08||1,lo=mn-pad,hi=mx+pad;
  const X=i=>L+i/364*w,Y=v=>Tp+(hi-v)/(hi-lo)*h;
  const linea=(da,a_)=>c.slice(da,a_+1).map((v,k)=>`${X(da+k).toFixed(1)},${Y(v).toFixed(1)}`).join(" ");
  // griglia: il 100 di oggi (tratteggiato) e due livelli intermedi
  const passo=(hi-lo)/3,liv=[lo+passo,lo+2*passo,100].filter(v=>v>lo&&v<hi).filter((v,i,A)=>A.every((u,j)=>j==i||u!=100||Math.abs(v-100)>passo*0.3));
  const DEC=passo<.15?2:passo<1.5?1:0;   // v9.798 su EUR/GBP la curva si muove di pochi decimi: con zero decimali l'asse scriveva "100, 100, 100"
  let g=liv.map(v=>`<line class="sgs-gr${v==100?" z":""}" x1="${L}" x2="${W-R}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}"/><text class="sgs-ax" x="${L-7}" y="${(Y(v)+4).toFixed(1)}" text-anchor="end">${fx(v,v==100?0:DEC)}</text>`).join("");
  // mesi: tacca a ogni inizio mese dopo oggi, nome breve al centro del mese (solo se c'e' spazio)
  const inizi=[0,31,59,90,120,151,181,212,243,273,304,334];
  for(let m=0;m<12;m++){const d=(inizi[m]-o+365)%365,fine=(inizi[(m+1)%12]-o+365)%365||365;
   if(d>0)g+=`<line class="sgs-tk" x1="${X(d).toFixed(1)}" x2="${X(d).toFixed(1)}" y1="${Tp}" y2="${H-B}"/>`;
   if(fine>d&&fine-d>=20)g+=`<text class="sgs-ax" x="${X((d+Math.min(fine,364))/2).toFixed(1)}" y="${H-9}" text-anchor="middle">${stretto?MB[m][0].toUpperCase():MB[m]}</text>`;}
  // finestra: fascia colorata + tratto di curva piu' spesso
  let fin="",tratto="";
  if(f){const e=Math.max(0,Math.round((new Date(f.entrata+"T12:00:00Z")-new Date(oggi+"T12:00:00Z"))/864e5)),u=Math.min(364,e+f.giorni),k=f.verso=="rialzo"?"su":"giu";
   fin=`<rect class="sgs-fin ${k}" x="${X(e).toFixed(1)}" y="${Tp}" width="${Math.max(2,X(u)-X(e)).toFixed(1)}" height="${h}" rx="5"/>`;
   tratto=`<polyline class="sgs-lf ${k}" points="${linea(e,u)}"/>`;
   // v9.629 maniglie sui due bordi della finestra scelta: si trascina un bordo solo, l'altro resta fermo
   if(f.scelta&&!f.eredita)fin+=[e,u].map(q=>`<rect class="sgs-man" x="${(X(q)-3).toFixed(1)}" y="${(Tp+h/2-16).toFixed(1)}" width="6" height="32" rx="3"/>`).join("");}
  return `<svg class="sgs-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${T("Prossimi 12 mesi, in media")}" data-w="${W}" data-l="${L}" data-r="${R}">${g}${fin}
   <rect class="sgs-sel" x="${L}" y="${Tp}" width="0" height="${h}" rx="4" visibility="hidden"/><text class="sgs-selt" x="${L}" y="${Tp+13}" text-anchor="middle" visibility="hidden"></text>
   ${CF.map(([n,q])=>`<polyline class="sgs-cf" style="stroke:${COLP[n]||"#9aa4b2"}" points="${q.map((v,k)=>`${X(k).toFixed(1)},${Y(v).toFixed(1)}`).join(" ")}"/>`).join("")}
   <polyline class="sgs-l" points="${linea(0,364)}"/>${tratto}
   <circle class="sgs-op" cx="${X(0).toFixed(1)}" cy="${Y(100).toFixed(1)}" r="4.5"/><text class="sgs-ot" x="${(X(0)+9).toFixed(1)}" y="${(Y(100)+16).toFixed(1)}">${T("Oggi")}</text></svg>`;}

 // ---------- barre verdi e rosse con il valore. v9.629 (Ya, foto dal telefono con 20 anni: numeri uno sull'altro):
 //   con molte barre ("fitte": piu' di 12, o piu' di 10 da telefono) i valori sopra le barre non si scrivono; si leggono
 //   toccando una barra, nella riga sopra. V = [[etichetta, valore %, testo per la riga, evidenziata]]
 function barreV(V,stretto,dec,ogni){const mx=Math.max(...V.map(x=>Math.abs(x[1])),0.0001),fitte=V.length>(stretto?10:12);
  return `<p class="sgs-let" aria-live="polite">${fitte?T("Tocca una barra per leggere il valore."):""}</p><div class="sgs-bar${fitte?" fitte":""}" style="--n:${V.length}">${V.map(([et,r,tx,ev],i)=>{const p=Math.abs(r)/mx*100,k=cl(r,dec);
   return `<div class="sgs-b ${k}${ev?" in":""}" data-let="${tx}" title="${tx}"><span class="v">${segno(r,dec)}</span><i><em style="height:${Math.max(3,p).toFixed(0)}%"></em></i><span class="a">${!ogni||i%ogni==0?et:""}</span></div>`;}).join("")}</div>`;}
 function barre(f,stretto){return barreV(f.anni.map(([an,r])=>[String(an).slice(2),r,an+": "+segno(r)]),stretto,stretto&&f.anni.length>8?0:1);}
 // v9.629 MESI: rendimento medio di ogni mese negli anni scelti (in evidenza i mesi toccati dalla finestra)
 function mesiV(Z,anni,f){const tocca=new Set();if(f){let e=f.entrata;for(let k=0;k<=f.giorni;k+=5){tocca.add(+piu(e,k).slice(5,7));}tocca.add(+f.uscita.slice(5,7));}
  return MB.map((nm,i)=>{const v=[];for(const a of anni){const u=new Date(Date.UTC(a,i+1,0,12)).toISOString().slice(0,10),r=rend(Z,giornoAnno(a,i+1,1),u);if(r!=null)v.push(r);}
   const m=v.length?v.reduce((x,y)=>x+y,0)/v.length:0,su=v.filter(x=>x>0).length;return [nm,m,nm+": "+segno(m)+" · "+su+" "+T("su")+" "+v.length+" "+T("in rialzo"),tocca.has(i+1)];});}
 // v9.629 GIORNI DELLA SETTIMANA dentro la finestra: media delle variazioni giornaliere, negli anni scelti
 function giorniV(Z,anni,f){const G=[[],[],[],[],[]],nomi=T("lun mar mer gio ven").split(" "),m=+f.entrata.slice(5,7);let g=+f.entrata.slice(8,10);if(m==2&&g==29)g=28;
  for(const a of anni){const e=giornoAnno(a,m,g),u=piu(e,f.giorni);for(let i=Math.max(1,primaDi(Z.d,e));i<Z.d.length&&Z.d[i]<=u;i++){const w=new Date(Z.d[i]+"T12:00:00Z").getUTCDay();if(w>=1&&w<=5)G[w-1].push((Z.p[i]/Z.p[i-1]-1)*100);}}
  return G.map((v,i)=>{const md=v.length?v.reduce((x,y)=>x+y,0)/v.length:0,su=v.filter(x=>x>0).length;return [nomi[i],md,nomi[i]+": "+segno(md,3)+" · "+su+" "+T("su")+" "+v.length+" "+T("in rialzo")];});}
 // v9.629 ORE: media di ogni ora (ora italiana) su tutto lo storico orario, gia' nel file della scheda (X.ora.tutti)
 // v9.641 ORE DENTRO LA FINESTRA (Ya: "anche gli orari" del periodo scelto). Il server salva, per ogni settimana dell'anno
 //   e ogni ora di Roma, somma dei rendimenti, casi e casi in rialzo (orari/pubblico/oresett/<simbolo>.json, cot_radar/
 //   stagionalita_orari.ore_per_settimana). Qui si sommano le settimane toccate dalla finestra. Il file si scarica una
 //   volta, solo aprendo "Ore"; se manca o non arriva restano le ore di tutto lo storico (oreV), come prima.
 const ORS={};                                   // simbolo -> dati | null (non arrivato) | undefined (mai chiesto)
 const ORSP={};                                  // simbolo -> promessa in corso
 function oreSett(sym){if(sym in ORS)return Promise.resolve(ORS[sym]);
  return ORSP[sym]||(ORSP[sym]=fetch("../orari/oresett/"+encodeURIComponent(sym)+".json",{cache:"no-cache"}).then(r=>r.ok?r.json():null).then(premJ).catch(()=>null)   // v9.669 prima dal sito (protetto), poi dal ramo
   .then(j=>j&&j.w?j:fetch(EB_RAW+"orari/pubblico/oresett/"+encodeURIComponent(sym)+".json").then(r=>r.ok?r.json():null)).catch(()=>null).then(j=>{
   ORS[sym]=j&&j.w?j:null;delete ORSP[sym];console.log("[EdgeValor] stagionalita semplice: ore per settimana",sym,ORS[sym]?Object.keys(ORS[sym].w).length+" settimane":"non disponibili");return ORS[sym];}));}
 const settIso=iso=>{const d=new Date(iso+"T12:00:00Z"),g=(d.getUTCDay()+6)%7;d.setUTCDate(d.getUTCDate()-g+3);const a=new Date(Date.UTC(d.getUTCFullYear(),0,4,12));return 1+Math.round(((d-a)/864e5-3+((a.getUTCDay()+6)%7))/7);};
 function oreFinV(J,f){const W=new Set();for(let k=0;k<=f.giorni;k++)W.add(settIso(piu(f.entrata,k)));
  const A=Array.from({length:24},()=>[0,0,0]);for(const w of W){const r=J.w[w];if(r)for(let h=0;h<24;h++){A[h][0]+=r[h][0];A[h][1]+=r[h][1];A[h][2]+=r[h][2];}}
  // un'ora si mostra con almeno 30 casi (meno sono rumore: es. ore di mercato chiuso con poche candele)
  return A.map(([s,n,p],h)=>n>=30?[String(h).padStart(2,"0"),s/n,String(h).padStart(2,"0")+":00 · "+segno(s/n,3)+" · "+fx(p/n*100,0)+"% "+T("in rialzo")+" · "+n+" "+T("casi")]:null).filter(Boolean);}
 function oreV(X){const O=(X.ora||{}).tutti||{};return Array.from({length:24},(_,h)=>{const v=O[h]||O[String(h)];return v?[String(h).padStart(2,"0"),+v[2],String(h).padStart(2,"0")+":00 · "+segno(+v[2],3)+" · "+fx(+v[1],0)+"% "+T("in rialzo")]:null;}).filter(Boolean);}

 // v9.640 (26/12/2026) DICITURA DEL VERSO: il verso della finestra si misura contro un periodo qualsiasi della stessa durata.
 //   Se il rendimento medio ha il segno opposto (es. finestra "al ribasso" con media +1,65%: rende, ma meno del solito)
 //   scrivere "al ribasso" accanto a un numero positivo sembra un errore: si scrive "sotto la media" / "sopra la media".
 function dicitura(f){const su=f.verso=="rialzo",coerente=f.media==0||(f.media>0)==su;
  return coerente?(su?T("storicamente al rialzo"):T("storicamente al ribasso")):(su?T("storicamente sopra la media"):T("storicamente sotto la media"));}
 // v9.643 IMMAGINE DELLA FINESTRA PER L'ANTEPRIMA DEL LINK (1200 x 630, stesso disegno di cot_radar/stag_img.py): nome
 //   dello strumento, curva media dell'anno da gennaio a dicembre sugli anni scelti, la finestra evidenziata e, sotto,
 //   le sue date con "anni a favore" e rendimento medio. Si disegna qui perche' la finestra e' quella scelta dall'utente.
 //   fatto(blob) riceve il PNG (null se il browser non riesce a crearlo).
 function cartaPNG(nome,a,f,fatto){try{
   const W=1200,H=630,c=document.createElement("canvas");c.width=W;c.height=H;const x=c.getContext("2d"),ff=(getComputedStyle(document.body).fontFamily||"system-ui")+",system-ui,sans-serif";
   const su=f.verso=="rialzo",col=su?"46,230,160":"255,107,107",tur="#2ec4b6",cur=a.curva;
   x.fillStyle="#090d16";x.fillRect(0,0,W,H);
   x.fillStyle=tur;x.beginPath();x.roundRect(60,50,8,42,4);x.fill();
   x.textBaseline="middle";x.font="900 34px "+ff;x.fillStyle="#f4f7fc";x.fillText("Edge",82,72);const w0=x.measureText("Edge").width;x.fillStyle=tur;x.fillText("Valor",82+w0,72);
   x.font="600 26px "+ff;x.fillStyle="#a0b0c8";x.textAlign="right";x.fillText("Stagionalità",1140,72);x.textAlign="left";
   x.font="700 60px "+ff;x.fillStyle="#f4f7fc";let t=String(nome);while(x.measureText(t).width>1080&&t.length>8)t=t.slice(0,-2).trimEnd()+"…";x.fillText(t,60,152);
   x.font="500 26px "+ff;x.fillStyle="#a0b0c8";x.fillText("Andamento medio dell'anno · "+a.dal+"–"+a.al+" ("+a.n+" anni)",60,206);
   const x0=60,x1=1140,y0=250,y1=505;let mi=Math.min(...cur),ma=Math.max(...cur);const amp=(ma-mi)||1;mi-=amp*0.08;ma+=amp*0.08;
   const X_=i=>x0+(x1-x0)*i/(cur.length-1),Y_=v=>y1-(y1-y0)*(v-mi)/(ma-mi);
   x.font="500 19px "+ff;[0,31,59,90,120,151,181,212,243,273,304,334].forEach((g,m)=>{x.strokeStyle="rgba(255,255,255,.07)";x.lineWidth=1;x.beginPath();x.moveTo(X_(g),y0);x.lineTo(X_(g),y1);x.stroke();
    x.fillStyle="#8292aa";x.fillText("gen feb mar apr mag giu lug ago set ott nov dic".split(" ")[m],X_(g)+6,y1+19);});
   if(mi<100&&ma>100){x.strokeStyle="rgba(255,255,255,.18)";x.beginPath();x.moveTo(x0,Y_(100));x.lineTo(x1,Y_(100));x.stroke();}
   const e=Math.min(364,gda(f.entrata)),u=Math.min(364,gda(f.uscita));
   (e<=u?[[e,u]]:[[e,364],[0,u]]).forEach(([p,q])=>{x.fillStyle="rgba("+col+",.16)";x.fillRect(X_(p),y0,X_(q)-X_(p),y1-y0);x.strokeStyle="rgba("+col+",.6)";x.lineWidth=2;
    [p,q].forEach(k=>{x.beginPath();x.moveTo(X_(k),y0);x.lineTo(X_(k),y1);x.stroke();});});
   x.strokeStyle=tur;x.lineWidth=4;x.lineJoin="round";x.beginPath();cur.forEach((v,i)=>i?x.lineTo(X_(i),Y_(v)):x.moveTo(X_(i),Y_(v)));x.stroke();
   x.fillStyle="rgb("+col+")";x.beginPath();x.roundRect(60,556,12,40,4);x.fill();
   x.font="600 27px "+ff;x.fillStyle="#e8eef8";
   x.fillText((f.scelta&&!f.eredita?"Finestra":"Prossima finestra")+": "+gm(f.entrata)+" → "+gm(f.uscita)+"   ·   "+f.a_favore+" su "+f.n+" anni in "+(su?"rialzo":"ribasso")+"   ·   media "+segno(f.media),88,577);
   c.toBlob(b=>fatto(b),"image/png");
  }catch(e){console.warn("[EdgeValor] stagionalita semplice: immagine della finestra non disegnata",e);fatto(null);}}
 // v9.741 (Ya, 31/12/2026: "ricalcolo di affidabile") l'etichetta dice cio' che si puo' dimostrare: "Regolare" = il passato e' stato regolare; accanto,
 //   quante volte l'anno dopo il verso si e' confermato davvero. Misura: 21.910 finestre su 78 mercati, 2010-2026, scelte con i soli dati di allora;
 //   per obbligazioni e settori con cedole e dividendi stimati riaggiunti (studi/stagionalita/LEGGIMI.md). [riuscite su 100, data a caso su 100].
 // v9.801 (ispezione del 01/01/2027) rifatta con la soglia calibrata: 2.192 finestre su 27.700 la superano (prima 21.910). Terzo valore: vero solo se il gruppo
 //   batte la data a caso oltre l'errore statistico (t per anno >= 2). Oggi nessuno: l'etichetta verde non compare. Rifare con studi/stagionalita/soglia_fuori_campione.py
 const DOPO={cambi:[53,52,false],borse:[62,60,false],settori:[67,63,false],obbl:[49,45,false],materie:[39,49,false]};
 const gruppo=s=>{s=String(s||"");return /\.CC$|^VIX/.test(s)?null:/^X(?:AU|AG)[A-Z]{3}\.FOREX$/.test(s)?"materie":/\.FOREX$|^DXY|^UUP/.test(s)?"cambi":/^(?:SHY|IEF|TLT|LQD|HYG)\.US$/.test(s)?"obbl":/^XL[A-Z]+\.US$/.test(s)?"settori":/^(?:GLD|SLV|CPER|USO|BNO|UGA|UNG|CORN|WEAT|SOYB|DBA|CANE)\.US$/.test(s)?"materie":"borse";};
 function pannello(f,Rk,attesa,sym){
  if(!f)return `<div class="sgs-vuoto">${T("Dati insufficienti per questo periodo.")}</div>`;
  const su=f.verso=="rialzo",k=su?"su":"giu",dopo=f.affidabile?DOPO[gruppo(sym)]||null:null;      // v9.801 la conferma sta accanto all'etichetta, non in fondo
  return `<div class="sgs-ft"><span class="sgs-et">${f.scelta&&!f.eredita?T("Finestra scelta"):T("Prossima finestra")}</span><span class="sgs-aff ${!f.affidabile?"no":dopo&&dopo[2]?"si":"neu"}">${f.affidabile?T("Regolare"):T("Non regolare")}</span>
    ${info(T("Quando è regolare"),`<b>${T("Regolare")}</b>: ${T("almeno 10 anni di dati; stesso verso in almeno 7 anni su 10; risultato migliore di un periodo qualsiasi della stessa durata , oltre la soglia che il caso supera 1 volta su 20; stesso verso spostando le date di 3 giorni e in entrambe le metà del periodo.")}<br>${T("Verde solo se, l'anno dopo, batte una data a caso.")}`)}</div>${dopo?`<div class="sgs-conf"><span>${T("Confermata l'anno dopo")} ${info(T("Confermata l'anno dopo"),T("Quante volte una finestra regolare di questo gruppo di mercati ha ripetuto il verso l'anno seguente, dal 2010. Accanto, la stessa misura con una data a caso."))}</span><b>${dopo[0]} ${T("su")} 100</b><small>${T("a caso")} ${dopo[1]}</small></div>`:""}
   <div class="sgs-date ${k}"><b>${gm(f.entrata)}</b><span class="fr">→</span><b>${gm(f.uscita)}</b></div>
   <p class="sgs-sub">${f.giorni} ${T("giorni")} · ${dicitura(f)}</p>
   <dl class="sgs-num">
    <div><dt>${su?T("Anni in rialzo"):T("Anni in ribasso")}</dt><dd class="${k=="su"?"up":"down"}">${f.a_favore} ${T("su")} ${f.n}</dd></div>
    <div><dt>${T("Rendimento medio")}</dt><dd class="${cl(f.media)}">${segno(f.media)}</dd></div>
    <div><dt>${T("Periodo qualsiasi")} ${info(T("Periodo qualsiasi"),T("Rendimento medio di un periodo qualsiasi della stessa durata, negli stessi anni. Serve da confronto: la finestra vale solo se fa meglio."))}</dt><dd class="${cl(f.tipico)}">${segno(f.tipico)}</dd></div>
    <div><dt>${su?T("Anno peggiore"):T("Anno più contrario")}</dt><dd class="${cl(f.peggiore)}">${segno(f.peggiore)}</dd></div>
    <div><dt>${T("Ultimi 5 anni")}</dt><dd>${f.ultimi5} ${T("su")} ${f.ultimi5_n}</dd></div>
    ${Rk?`<div><dt>${T("Drawdown medio")} ${info(T("Drawdown nella finestra"),su?T("Discesa più profonda dal massimo toccato dentro la finestra, in ogni anno. Qui la media degli anni scelti."):T("Finestra al ribasso: salita più alta dal minimo toccato dentro la finestra, cioè il movimento contro il verso. Qui la media degli anni scelti."))}</dt><dd class="down">${segno(Rk.medio)}</dd></div>
    <div><dt>${T("Drawdown massimo")}</dt><dd class="down">${segno(Rk.max)}<small>${Rk.maxAnno}</small></dd></div>
    ${Rk.vol!=null?`<div><dt>${T("Volatilità annua")} ${info(T("Volatilità nella finestra"),T("Ampiezza delle variazioni giornaliere dentro la finestra, riportata a un anno. Accanto, la stessa misura su tutto l'anno: sopra = periodo più mosso del solito."))}</dt><dd>${fx(Rk.vol,1)}%${Rk.norma!=null?`<small>${T("anno")} ${fx(Rk.norma,1)}%</small>`:""}</dd></div>`:""}`
    // storia giornaliera in arrivo: le tre righe ci sono gia' (con un trattino), cosi' la pagina non si sposta quando arriva
    :attesa?[T("Drawdown medio"),T("Drawdown massimo"),T("Volatilità annua")].map(n=>`<div><dt>${n}</dt><dd class="sgs-att">—</dd></div>`).join(""):""}
   </dl>${f.scelta&&!f.eredita?`<div class="sgs-reg" role="group" aria-label="${T("Regola le date di un giorno")}">${[["e",T("Dal"),f.entrata],["u",T("Al"),f.uscita]].map(([k,n,d])=>`<div><span>${n}</span><button type="button" data-reg="${k}-" aria-label="${n}: ${T("un giorno prima")}">‹</button><b>${gm(d)}</b><button type="button" data-reg="${k}+" aria-label="${n}: ${T("un giorno dopo")}">›</button></div>`).join("")}</div>`:""}<button type="button" class="sgs-torna sgs-cond" data-cond="1"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v13"/></svg>${T("Condividi questa finestra")}</button>${f.scelta&&!f.eredita?`<button type="button" class="sgs-torna" data-torna="1">${T("Torna alla prossima finestra")}</button>`:""}`;}

 // ---------- da uno strumento della Stagionalita' al suo grafico (altra scheda del terminale). Si mostra solo se lo
 //   strumento ha davvero un grafico: coppia di valute presente, moneta cripto presente, mercato del registro.
 function specGrafico(sym){try{
   if(typeof apriGrafico!="function"||typeof D=="undefined")return null;
   const m=/^([A-Z]{6})\.FOREX$/.exec(sym);
   if(m&&((D.pairs||[]).some(p=>p.pair==m[1])||(D.tvp&&D.tvp[m[1]])))return "p:"+m[1];
   const c=/^([A-Z0-9]+)-USD\.CC$/.exec(sym);
   if(c&&(((D.crypto||{}).monete)||[]).some(x=>x.s==c[1]))return "c:"+c[1];
   const k=window.ebSimChiave&&window.ebSimChiave(sym);
   if(k&&D.assets&&D.assets[k])return "a:"+k;
  }catch(e){console.warn("[EdgeValor] stagionalita semplice: grafico non collegato",e);}
  return null;}

 // ---------- montaggio dentro la scheda (chiamato da 10b a ogni disegno)
 function monta(box,X,sym){ULT=[box,X,sym];
  const sm=X&&X.smart&&X.smart.anni&&Object.keys(X.smart.anni).length?X.smart:null,riga=box.querySelector(".vfcomandi .vfriga");
  sez.classList.toggle("sgs-solo",!!sm&&S.vista=="semplice");
  if(!sm||!riga){console.log("[EdgeValor] stagionalita semplice: nessun dato per",sym);return;}
  const per=Object.keys(sm.anni).sort((a,b)=>a-b);if(!sm.anni[S.anni])S.anni=sm.anni["10"]?"10":per[per.length-1];   // v9.629 periodo salvato assente per questo strumento: 10 anni (non il piu' corto)
  const a=sm.anni[S.anni],semplice=S.vista=="semplice",stretto=(sez.clientWidth||innerWidth)<600;
  // v9.629 finestra scelta a mano su questo strumento: se la storia e' gia' in memoria si calcola subito, altrimenti si
  //   scarica (una volta) e si ridisegna; fino ad allora resta la finestra del server
  let f=a.finestra;
  // v9.631 link condiviso (?stag=): la finestra del link diventa il periodo scelto (una volta sola)
  try{const k=JSON.parse(localStorage.getItem("ebStagLink")||"null");if(k&&k.s==sym&&Date.now()-k.t<864e5){localStorage.removeItem("ebStagLink");
    if(/^\d\d-\d\d$/.test(k.e)&&k.g>=3&&k.g<=364){let ent=sm.oggi.slice(0,4)+"-"+k.e;if(ent<sm.oggi)ent=(+sm.oggi.slice(0,4)+1)+"-"+k.e;
     S.vista="semplice";if(sm.anni[k.a])S.anni=String(k.a);S.sel={sym,e0:Math.max(0,Math.min(364-k.g,diffG(ent,sm.oggi))),g:+k.g};console.log("[EdgeValor] stagionalita semplice: finestra dal link",sym,ent,"+"+k.g+"g");return monta(box,X,sym);}}}catch(_){}
  if(S.sel&&S.sel.sym!=sym)S.sel=null;
  const anniL=[];for(let y=+a.dal;y<=+a.al;y++)anniL.push(y);
  // v9.629 periodo senza finestra automatica (meno di 10 anni: nessuna statistica puo' dirsi affidabile): si valutano
  //   su quegli anni le date della finestra dei 10 anni, cosi' breve e lungo termine si confrontano sullo stesso periodo
  if(!f&&!S.sel&&semplice){const f10=((sm.anni["10"]||{}).finestra);
   if(f10&&PRONTA[sym]){const fe=finestraScelta(PRONTA[sym],anniL,sm.oggi,Math.max(0,diffG(f10.entrata,sm.oggi)),f10.giorni);if(fe){fe.eredita=true;f=fe;}}
   else if(f10&&!mancata(sym))serie(sym).then(z=>{if(z&&ULT&&ULT[2]==sym)ridisegna();});}
  if(S.sel&&semplice){const Z=PRONTA[sym],anni=[];for(let y=+a.dal;y<=+a.al;y++)anni.push(y);
   if(Z){const fs=finestraScelta(Z,anni,sm.oggi,S.sel.e0,S.sel.g);if(fs)f=fs;else{console.warn("[EdgeValor] stagionalita semplice: periodo scelto senza dati sufficienti",S.sel);S.sel=null;}}
   else if(mancata(sym))S.sel=null;
   else serie(sym).then(z=>{if(!z)S.sel=null;if(ULT&&ULT[2]==sym)ridisegna();});}
  // rischio dentro la finestra (drawdown e volatilita'): serve la storia giornaliera; se non c'e' ancora si scarica una volta
  let Rk=null;if(semplice&&f){if(PRONTA[sym])Rk=rischio(PRONTA[sym],anniL,f);else if(!mancata(sym))serie(sym).then(z=>{if(z&&ULT&&ULT[2]==sym)ridisegna();});}
  console.log("[EdgeValor] stagionalita semplice",sym,S.anni,S.vista,f&&{entrata:f.entrata,uscita:f.uscita,verso:f.verso,affidabile:f.affidabile},Rk&&{ddMedio:+Rk.medio.toFixed(2),ddMax:+Rk.max.toFixed(2),vol:Rk.vol&&+Rk.vol.toFixed(1)});
  // comandi sulla stessa riga dello strumento: anni di storia (solo vista semplice) e Semplice / Dettaglio
  riga.insertAdjacentHTML("beforeend",`${semplice?`<div class="sgs-seg sgs-anni" role="group" aria-label="${T("Anni di storia")}"><span class="sgs-segl">${T("Anni")}</span>${per.map(p=>`<button type="button" data-anni="${p}" class="${p==S.anni?"on":""}" aria-pressed="${p==S.anni}" aria-label="${p} ${T("anni")}">${p}</button>`).join("")}</div>`:""}
   <div class="sgs-seg sgs-vista" role="group" aria-label="${T("Vista")}"><button type="button" data-vista="semplice" class="${semplice?"on":""}" aria-pressed="${semplice}">${T("Semplice")}</button><button type="button" data-vista="dettaglio" class="${semplice?"":"on"}" aria-pressed="${!semplice}">${T("Dettaglio")}</button></div>`);
  // v9.629 terza card: Anni (della finestra), Mesi, Giorni della settimana (dentro la finestra), Ore. Mesi e Giorni
  //   usano la storia giornaliera: se non e' ancora in memoria si scarica e si ridisegna
  const tab=["anni","dd","mesi","giorni","ore"].includes(S.tab)?S.tab:"anni";let corpo3="",oreFin=false;
  if(semplice&&f){const Z=PRONTA[sym],anni=[];for(let y=+a.dal;y<=+a.al;y++)anni.push(y);
   if(tab=="anni")corpo3=barre(f,stretto);
   else if(tab=="dd")corpo3=Rk?barreV(Rk.anni.map(([an,r])=>[String(an).slice(2),r,an+": "+segno(r)]),stretto,stretto&&Rk.anni.length>8?0:1)
    :`<div class="sgs-vuoto">${mancata(sym)?T("Storia giornaliera non disponibile in questo momento. Riprova tra poco."):T("Carico la storia giornaliera…")}</div>`;
   else if(tab=="ore"){
    // v9.641 ore dentro la finestra se il file per settimana c'e'; in attesa o senza file: tutto lo storico, come prima
    if(!(sym in ORS)&&(X.ora||{}).tutti)oreSett(sym).then(j=>{if(j&&ULT&&ULT[2]==sym&&S.tab=="ore")ridisegna();});
    const Vf=ORS[sym]?oreFinV(ORS[sym],f):[];oreFin=Vf.length>=6;
    const V=oreFin?Vf:oreV(X);corpo3=V.length?barreV(V,stretto,3):`<div class="sgs-vuoto">${T("Dati orari non disponibili per questo strumento.")}</div>`;}
   else if(!Z&&mancata(sym))corpo3=`<div class="sgs-vuoto">${T("Storia giornaliera non disponibile in questo momento. Riprova tra poco.")}</div>`;
   else if(!Z){corpo3=`<div class="sgs-vuoto">${T("Carico la storia giornaliera…")}</div>`;serie(sym).then(()=>{if(ULT&&ULT[2]==sym)ridisegna();});}
   else corpo3=tab=="mesi"?barreV(mesiV(Z,anni,f),stretto,stretto?1:2):barreV(giorniV(Z,anni,f),stretto,3);}
  if(semplice){const spec=f?specGrafico(sym):null,d=document.createElement("div");d.className="sgs";
   d.innerHTML=`<div class="sgs-griglia">
    <div class="card sgs-c1"><div class="sgs-h"><h3>${T("Prossimi 12 mesi, in media")}</h3>${info(T("Come si legge"),T("Come si è mosso in media lo strumento da questa data in avanti, negli anni scelti. Parte da 100 oggi. La fascia colorata è la prossima finestra."))}<span class="sgs-per">${a.dal}–${a.al}</span></div>${per.length>1?`<div class="sgs-cfr" role="group" aria-label="${T("Confronta con altri periodi")}"><span>${T("Confronta")}</span>${per.filter(p=>p!=S.anni).map(p=>`<button type="button" data-cfr="${p}" aria-pressed="${S.cfr.includes(p)}" class="${S.cfr.includes(p)?"on":""}" style="--c:${COLP[p]||"#9aa4b2"}"><i></i>${p} ${T("anni")}</button>`).join("")}${S.cfr.some(p=>p!=S.anni&&sm.anni[p])?`<em><i></i>${S.anni} ${T("anni")}</em>`:""}</div>`:""}${grafico(a,sm.oggi,stretto,f,S.cfr.filter(p=>p!=S.anni&&sm.anni[p]).map(p=>[p,sm.anni[p].curva]))}<p class="sgs-hint">${T("Trascina sul grafico per scegliere un periodo.")}</p></div>
    <div class="card sgs-c2">${pannello(f,Rk,!Rk&&!PRONTA[sym]&&!mancata(sym),sym)}${spec?`<button type="button" class="sgs-gra" data-spec="${spec}">${T("Apri il grafico")}<span aria-hidden="true">→</span></button>`:""}</div>
    ${f?`<div class="card sgs-c3"><div class="sgs-h sgs-h3"><div class="sgs-seg sgs-tab" role="group" aria-label="${T("Dettaglio del periodo")}">${[["anni",T("Anni")],["dd","Drawdown"],["mesi",T("Mesi")],["giorni",T("Giorni")],["ore",T("Ore")]].map(([k,n])=>`<button type="button" data-tab="${k}" class="${k==tab?"on":""}" aria-pressed="${k==tab}">${n}</button>`).join("")}</div><span class="sgs-per">${tab=="mesi"?a.dal+"–"+a.al:tab=="ore"&&!oreFin?T("tutto lo storico"):gm(f.entrata)+" → "+gm(f.uscita)}</span></div><div class="sgs-corpo3">${corpo3}</div></div>`:""}
   </div>`;
   const com=box.querySelector(".vfcomandi");com.after(d);
   const g=d.querySelector(".sgs-gra");if(g)g.onclick=()=>apriGrafico(g.dataset.spec);
   const to=d.querySelector("[data-torna]");if(to)to.onclick=()=>{S.sel=null;ridisegna();};
   d.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>{S.tab=b.dataset.tab;ridisegna();});
   // v9.631 (Ya, 26/12/2026: "la condivisione come nella Community: il link riporta sul terminale") link pubblico della
   //   finestra in pagina: strumento, entrata (mese-giorno), giorni, anni e data di condivisione. Chi lo apre vede la
   //   pagina /stagionalita/ senza account; "Apri nel terminale" porta qui (?stag=...), dopo l'accesso se serve.
   // v9.643 (Ya, 26/12/2026: "la finestra scelta anche nell'anteprima") il link passa da link.edgevalor.com/s/<simbolo>
   //   (servizio Cloudflare, cloudflare/live-ws: pagina creata al volo con titolo "Oro: 21 mar → 13 giu" e immagine, poi
   //   porta sulla pagina del sito). Chi ha fatto l'accesso carica anche l'IMMAGINE DELLA SUA FINESTRA (cartaPNG, nello
   //   spazio pubblico "istantanee" come le immagini del grafico): il nome dell'immagine si decide subito e va nel link,
   //   il caricamento parte insieme alla condivisione (1-2 secondi, prima che il link venga incollato). Se non arriva,
   //   o senza accesso, l'anteprima mostra l'immagine dello strumento. Strumento senza pagina pronta: link di prima.
   const bc=d.querySelector("[data-cond]");if(bc&&f)bc.onclick=()=>{const coda="e="+f.entrata.slice(5)+"&g="+f.giorni+"&a="+S.anni+"&d="+sm.oggi,A=window.ebAccount;
     let u="https://edgevalor.com/stagionalita/?s="+encodeURIComponent(sym)+"&"+coda;
     if(PRONTE.has(sym)){u="https://link.edgevalor.com/s/"+encodeURIComponent(sym)+"?"+coda;
      try{if(A&&A.file&&A.stato().sessione){const AB="ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789",id=[...crypto.getRandomValues(new Uint8Array(12))].map(x=>AB[x%AB.length]).join("");
        u+="&i="+id;
        cartaPNG(X.n||sym,a,f,blob=>{if(!blob)return console.warn("[EdgeValor] stagionalita semplice: immagine della finestra non creata");
         A.file("istantanee/x/"+id+".png",blob,"image/png").then(()=>console.log("[EdgeValor] stagionalita semplice: immagine della finestra caricata",id,Math.round(blob.size/1024)+" KB"))
          .catch(e=>{console.warn("[EdgeValor] stagionalita semplice: immagine della finestra non caricata",e);if(window.ebErrore)ebErrore("Stagionalità: immagine del link non caricata",String(e&&e.message||e));});});}}
      catch(e){console.warn("[EdgeValor] stagionalita semplice: immagine della finestra saltata",e);}}
     const tit=(X.n||sym)+": "+gm(f.entrata)+" → "+gm(f.uscita);console.log("[EdgeValor] stagionalita semplice: link condiviso",u);
    if(navigator.share)navigator.share({title:tit+" · EdgeValor",url:u}).catch(()=>{});
    else try{navigator.clipboard.writeText(u).then(()=>avviso(T("Link copiato")),()=>avviso(u));}catch(_){avviso(u);}};
   d.querySelectorAll("[data-cfr]").forEach(b=>b.onclick=()=>{const p=b.dataset.cfr;S.cfr=S.cfr.includes(p)?S.cfr.filter(x=>x!=p):S.cfr.concat(p);salva();console.log("[EdgeValor] stagionalita semplice: confronto periodi",S.cfr.join(","));ridisegna();});
   {const let_=d.querySelector(".sgs-c3 .sgs-let");d.querySelectorAll(".sgs-c3 .sgs-b").forEach(b=>{const m=()=>{if(let_)let_.textContent=b.dataset.let;d.querySelectorAll(".sgs-c3 .sgs-b.sel").forEach(x=>x.classList.remove("sel"));b.classList.add("sel");};b.addEventListener("pointerenter",m);b.addEventListener("click",m);});}
   // trascinamento sul grafico: dal punto premuto al punto lasciato (mouse, dito o penna). In verticale la pagina
   //   continua a scorrere (touch-action: pan-y nello stile). Meno di 3 giorni = tocco: non cambia nulla.
   // v9.629 sul PC la card dei numeri (ora con drawdown e volatilita') e' piu' alta del grafico: il grafico si ridisegna
   //   una volta con l'altezza che riempie la sua card (prima restava uno spazio vuoto sopra la curva)
   if(!stretto){const s0=d.querySelector(".sgs-svg"),c1=d.querySelector(".sgs-c1");
    if(s0&&c1&&s0.clientWidth){let altri=0;[...c1.children].forEach(x=>{if(x!=s0)altri+=x.offsetHeight+(parseFloat(getComputedStyle(x).marginTop)||0)+(parseFloat(getComputedStyle(x).marginBottom)||0);});
     const cs=getComputedStyle(c1),lib=c1.clientHeight-parseFloat(cs.paddingTop)-parseFloat(cs.paddingBottom)-altri,Hn=Math.max(400,Math.min(680,Math.round(720*lib/s0.clientWidth)));
     if(Hn>412)s0.outerHTML=grafico(a,sm.oggi,stretto,f,S.cfr.filter(p=>p!=S.anni&&sm.anni[p]).map(p=>[p,sm.anni[p].curva]),Hn);}}
   const svg=d.querySelector(".sgs-svg");
   // v9.629 (Ya, 26/12/2026: "non c'e' precisione e fluidita' nel selezionare") tre aggiunte:
   //   1) il disegno segue il dito a fotogrammi (requestAnimationFrame) e, col dito, un movimento orizzontale blocca lo
   //      scorrimento della pagina (prima il browser poteva annullare la selezione a meta');
   //   2) con una finestra gia' scelta, premendo vicino a un bordo si sposta solo quel bordo (maniglie);
   //   3) sotto i numeri, "Dal" e "Al" si regolano di un giorno alla volta (pannello: data-reg).
   if(svg){const W=+svg.dataset.w,L=+svg.dataset.l,R=+svg.dataset.r,w=W-L-R,sel=svg.querySelector(".sgs-sel"),st=svg.querySelector(".sgs-selt");let da=null,raf=0,ult=null;
    const giorno=ev=>{const r=svg.getBoundingClientRect();return Math.max(0,Math.min(364,Math.round(((ev.clientX-r.left)/r.width*W-L)/w*364)));};
    const mostra=(x,y)=>{const i0=Math.min(x,y),i1=Math.max(x,y),x0=L+i0/364*w,x1=L+i1/364*w;sel.setAttribute("x",x0.toFixed(1));sel.setAttribute("width",Math.max(2,x1-x0).toFixed(1));sel.setAttribute("visibility","visible");
     st.textContent=gm(piu(sm.oggi,i0))+" → "+gm(piu(sm.oggi,i1))+" · "+(i1-i0)+" "+T("giorni");st.setAttribute("x",Math.max(L+70,Math.min(W-R-70,(x0+x1)/2)).toFixed(1));st.setAttribute("visibility","visible");};
    const nascondi=()=>{sel.setAttribute("visibility","hidden");st.setAttribute("visibility","hidden");};
    svg.addEventListener("pointerdown",ev=>{if(ev.button)return;const q=giorno(ev);da=q;
     if(S.sel&&S.sel.sym==sym){const r=svg.getBoundingClientRect(),tol=Math.max(4,Math.round((ev.pointerType=="touch"?22:12)/r.width*W/w*364)),e0=S.sel.e0,u0=S.sel.e0+S.sel.g;
      if(Math.abs(q-e0)<=tol&&Math.abs(q-e0)<=Math.abs(q-u0))da=u0;else if(Math.abs(q-u0)<=tol)da=e0;}      // bordo preso: l'altro resta fermo
     try{svg.setPointerCapture(ev.pointerId);}catch(_){}svg.classList.add("trascina");mostra(da,q);});
    svg.addEventListener("pointermove",ev=>{if(da==null)return;ult=giorno(ev);if(!raf)raf=requestAnimationFrame(()=>{raf=0;if(da!=null&&ult!=null)mostra(da,ult);});});
    svg.addEventListener("pointerup",ev=>{if(da==null)return;const b=giorno(ev),i0=Math.min(da,b),gg=Math.abs(b-da);da=null;ult=null;svg.classList.remove("trascina");
     if(gg<3){nascondi();return;}
     S.sel={sym,e0:i0,g:gg};console.log("[EdgeValor] stagionalita semplice: periodo scelto",sym,piu(sm.oggi,i0),"+"+gg+"g");ridisegna();});
    svg.addEventListener("pointercancel",()=>{da=null;ult=null;svg.classList.remove("trascina");nascondi();});
    // dito: capito che il gesto e' orizzontale, la pagina non scorre piu' fino al rilascio (in verticale scorre come prima)
    let t0=null,asse=0;
    svg.addEventListener("touchstart",e=>{const t=e.touches[0];t0=t?{x:t.clientX,y:t.clientY}:null;asse=0;},{passive:true});
    svg.addEventListener("touchmove",e=>{const t=e.touches[0];if(!t0||!t)return;if(!asse){const dx=Math.abs(t.clientX-t0.x),dy=Math.abs(t.clientY-t0.y);if(dx>5&&dx>=dy)asse=1;else if(dy>8)asse=-1;}if(asse==1&&e.cancelable)e.preventDefault();},{passive:false});}
   // regolazione di un giorno: "Dal" sposta l'entrata (l'uscita resta ferma), "Al" sposta l'uscita
   d.querySelectorAll("[data-reg]").forEach(b=>b.onclick=()=>{if(!S.sel)return;let e0=S.sel.e0,u=S.sel.e0+S.sel.g;const k=b.dataset.reg;
    if(k=="e-")e0--;else if(k=="e+")e0++;else if(k=="u-")u--;else u++;
    if(e0<0||u>364||u-e0<3)return;S.sel={sym,e0,g:u-e0};ridisegna();});}
  riga.querySelectorAll("[data-anni]").forEach(b=>b.onclick=()=>{S.anni=b.dataset.anni;salva();ridisegna();});
  riga.querySelectorAll("[data-vista]").forEach(b=>b.onclick=()=>{S.vista=b.dataset.vista;salva();ridisegna();});}
 // ridisegna = toglie i propri pezzi e rimonta sugli stessi dati (10b non viene toccato: niente scarichi, niente salti)
 // v9.629 (Ya, 26/12/2026: "al clic sullo switch la pagina saltella e torna sopra") la posizione della pagina si legge
 //   PRIMA di togliere le card (prima si leggeva dopo: la pagina, accorciata, era gia' risalita) e durante il ridisegno
 //   la scheda tiene la sua altezza, cosi' la pagina non si accorcia nemmeno per un istante.
 function ridisegna(){if(!ULT)return;const [box,X,sym]=ULT,y=scrollY,h=box.offsetHeight;box.style.minHeight=h+"px";
  box.querySelectorAll(".sgs,.sgs-seg").forEach(x=>x.remove());monta(box,X,sym);if(scrollY!=y)scrollTo(0,y);box.style.minHeight="";}
 window.ebStagSmart={monta};
 // v9.631 link diretto ?stag=<simbolo>&e=MM-GG&g=<giorni>&a=<anni>: ricordato 24 ore (anche attraverso registrazione e
 //   accesso), poi 10b sceglie lo strumento e monta() applica la finestra. La scheda si apre appena il terminale e' pronto.
 try{const q=new URLSearchParams(location.search),sy=q.get("stag");
  if(sy&&/^[A-Z0-9.\-]{2,20}$/.test(sy)){localStorage.setItem("ebStagLink",JSON.stringify({s:sy,e:q.get("e")||"",g:+q.get("g")||0,a:q.get("a")||"10",t:Date.now()}));
   let n=0;const vai=()=>{if(typeof go=="function"&&document.querySelector("#stag")&&!document.documentElement.classList.contains("senzaccesso")){go("stag");return;}if(++n<40)setTimeout(vai,500);};setTimeout(vai,400);}}catch(_){}
})();}catch(e){fail("Stagionalita' semplice","stag",e);}
