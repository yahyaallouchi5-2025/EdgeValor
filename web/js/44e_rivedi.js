/* v9.491 COM'E' ANDATA (Ya, 19/12/2026: "un play che segna con una linea verticale il giorno in cui viene pubblicata
   e fa vedere il dopo"; "full screen dell'idea e un misurino che mostra data e prezzo").
   Riquadro unico per l'idea della Community, usato dal terminale (44d_idee.js) e dalla pagina pubblica /idea/
   (cot_radar/pagine_pubbliche.py lo copia dentro la pagina: un solo codice per tutte e due).
   - Due viste (v9.494): "Analisi" (l'immagine dell'autore, Play tondo a destra) e "Com'e' andata" (candele vere).
   - Linea verticale tratteggiata sulla candela della pubblicazione, linea orizzontale al prezzo di allora.
   - Play: le candele DOPO la pubblicazione compaiono una alla volta (circa 5 secondi in tutto); pausa e "Rivedi".
   - Riga dei numeri: variazione dalla pubblicazione, massimo e minimo toccati dopo (in % dal prezzo di allora).
   - Mirino: col mouse o col dito, linee a croce con data (e ora) in basso e prezzo a destra.
   - Schermo intero: API del browser; dove manca (iPhone) il riquadro copre la pagina (classe .rvfs). Esc chiude.
   Dati: candele orarie (h1, file mensili) per le idee a 1 ora e 4 ore, giornaliere (d1) per le altre; se le orarie
   mancano si usano le giornaliere. Troppe candele (oltre 400) si raggruppano (1h -> 4h -> giorno -> settimana).
   Nessun dato: resta solo l'Analisi, senza errori.
   USO: ebRivedi(box, {serie:"BTC-USD.CC", tf:"d", t:<ms pubblicazione>, prezzo:46708.8, img:"url", titolo:"...", en:false})
   DEBUG: F12 -> Console -> righe "[EdgeValor] com'e' andata"; ebRivedi.ultimo = stato dell'ultimo riquadro */
(function(){
 var RAW="https://raw.githubusercontent.com/yahyaallouchi5-2025/EdgeValor/orari/pubblico/";
 var SU="#1fc48c",GIU="#f2716b",ACC="#2ec4b6",TXT="#9aa3b1",RIGA="rgba(255,255,255,.06)";
 var MAXC=400;
 function base(){try{if(typeof EB_RAW=="string"&&EB_RAW)return EB_RAW+"orari/pubblico/";}catch(e){}return RAW;}
 function leggi(u){return fetch(u,{cache:"no-cache"}).then(function(r){return r.ok?r.json():null;}).catch(function(){return null;});}
 function mesi(a,b){var o=[],d=new Date(Date.UTC(a.getUTCFullYear(),a.getUTCMonth(),1));
  while(d<=b){o.push(d.getUTCFullYear()+"-"+String(d.getUTCMonth()+1).padStart(2,"0"));d.setUTCMonth(d.getUTCMonth()+1);}return o;}
 /* raggruppa le candele per periodo: chiave = inizio del periodo in ms (UTC) */
 function gruppo(B,lv){var o=[];for(var i=0;i<B.length;i++){var x=B[i],d=new Date(x.t),k;
   if(lv=="4h")k=Math.floor(x.t/144e5)*144e5;
   else if(lv=="d")k=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate());
   else if(lv=="w"){var g=(d.getUTCDay()+6)%7;k=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()-g);}
   else k=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1);
   var u=o[o.length-1];if(u&&u.k==k){u.h=Math.max(u.h,x.h);u.l=Math.min(u.l,x.l);u.c=x.c;u.f=x.f;}
   else o.push({k:k,t:x.t,f:x.f,o:x.o,h:x.h,l:x.l,c:x.c});}
  return o;}
 var SALE={h:"4h","4h":"d",d:"w",w:"m"};
 /* candele: [{t inizio, f fine, o,h,l,c}] e livello reale (puo' essere diverso dal timeframe dell'idea) */
 function candele(o){var B=base(),tf=o.tf||"d",ora=tf=="h"||tf=="4h";
  var giorn=function(){return leggi(B+"d1/"+o.serie+".json").then(function(d){if(!d||!d.d||!d.d.length)return null;
    var L=d.d.map(function(r){var t=Date.parse(r[0]+"T00:00Z");return {t:t,f:t+864e5,o:r[1],h:r[2],l:r[3],c:r[4]};});
    var lv=tf=="w"||tf=="m"?tf:"d";if(lv!="d")L=gruppo(L,lv).map(function(x){return {t:x.k,f:x.f,o:x.o,h:x.h,l:x.l,c:x.c};});
    return {B:L,lv:lv};});};
  /* idea oraria vecchia (oltre ~13 giorni per 1h, ~50 per 4h): troppe ore, si guarda il giornaliero con piu' storia prima */
  if(ora&&Date.now()-o.t>(tf=="h"?13:50)*864e5){ora=false;tf="d";}
  if(!ora)return giorn();
  var da=new Date(o.t-(tf=="h"?5:22)*864e5);
  return Promise.all(mesi(da,new Date()).map(function(m){return leggi(B+"h1/"+o.serie+"/"+m+".json");})).then(function(L){
   var H=[];L.forEach(function(d){if(d&&d.b)d.b.forEach(function(r){var t=(d.t0+r[0]*3600)*1000;H.push({t:t,f:t+36e5,o:r[1],h:r[2],l:r[3],c:r[4]});});});
   if(!H.length){console.log("[EdgeValor] com'e' andata: orarie assenti per",o.serie,"-> giornaliere");return giorn();}
   H.sort(function(a,b){return a.t-b.t;});
   if(tf=="4h")H=gruppo(H,"4h").map(function(x){return {t:x.k,f:x.k+144e5,o:x.o,h:x.h,l:x.l,c:x.c};});
   return {B:H,lv:tf};});}
 /* finestra: N candele prima della pubblicazione + tutte quelle dopo (raggruppate se sono troppe) */
 function finestra(R,t,t0){var B=R.B,lv=R.lv,prima={h:72,"4h":90,d:120,w:60,m:36},mx=t0>0?MAXC*1.6:MAXC;
  for(var giro=0;giro<4;giro++){var ip=-1;for(var i=0;i<B.length;i++)if(B[i].t<=t)ip=i;
   if(ip<0)return null;var dopo=B.length-1-ip,np=Math.min(ip,prima[lv]||90);
   /* v9.535 vista dell'autore: dalla prima candela che vedeva (t0) alla pubblicazione */
   /*   (solo se ci sta senza raggruppare le candele: con una vista di anni le candele dopo la pubblicazione finirebbero
        dentro una sola candela settimanale e il "dopo" non si vedrebbe; in quel caso restano le candele vicine) */
   if(t0>0&&giro==0){var a0=0;while(a0<ip&&B[a0].f<=t0)a0++;if(ip-a0>=10&&ip-a0+1+dopo<=mx)np=ip-a0;}
   if(np+1+dopo<=mx||!SALE[lv])return {B:B.slice(ip-np),ip:np,lv:lv};
   var nl=SALE[lv];B=gruppo(B,nl).map(function(x){return {t:x.k,f:x.f,o:x.o,h:x.h,l:x.l,c:x.c};});lv=nl;}
  return null;}
 function fmtP(v){var a=Math.abs(v),d=a>=1000?1:a>=10?2:a>=1?4:5;
  return v.toLocaleString("it-IT",{minimumFractionDigits:d,maximumFractionDigits:d});}
 function fmtPc(v){return (v>0?"+":v<0?"−":"")+Math.abs(v).toLocaleString("it-IT",{minimumFractionDigits:1,maximumFractionDigits:1})+"%";}
 function fmtD(t,ora,en){var o={timeZone:"Europe/Rome",day:"2-digit",month:"2-digit",year:"numeric"};if(ora){o.hour="2-digit";o.minute="2-digit";}
  return new Date(t).toLocaleString(en?"en-GB":"it-IT",o).replace(",","");}
 var ICO={pieno:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  esci:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>',
  play:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',
  pausa:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>',
  rivedi:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v5h5"/></svg>'};
 /* durata di una candela del timeframe dell'idea: se dalla pubblicazione non e' passata, il "dopo" non c'e' ancora */
 function dopoPossibile(o){var t=o.t,tf=o.tf||"d",ora=Date.now();if(!t)return false;
  if(tf=="h")return ora>t+36e5;if(tf=="4h")return ora>t+144e5;if(tf=="w")return ora>t+7*864e5;if(tf=="m")return ora>t+31*864e5;
  var d=new Date(t);return ora>Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()+1);}
 /* v9.494 (Ya, 19/12/2026: "come TradingView", "grafico non spostabile", "Pubblicata scritto 3 volte") RIQUADRO DELL'IDEA:
    - vista Analisi: l'immagine dell'autore, alta al massimo 78% dello schermo e centrata (un'immagine fatta dal telefono
      non diventa gigante sul PC); pulsante tondo Play a destra come su TradingView, SOLO se il "dopo" esiste gia';
    - vista Com'e' andata: candele vere, linea verticale tratteggiata sulla pubblicazione (senza scritte: la data e' gia'
      nella testata), linea orizzontale al prezzo di allora; trascina per spostare, rotellina per lo zoom, doppio clic per
      tornare alla vista intera; mirino con data e prezzo; pulsanti Pausa/Rivedi e Analisi;
    - schermo intero in alto a destra (su iPhone il riquadro copre la pagina). */
 function ebRivedi(box,o){var en=!!o.en,L=function(i,e){return en?e:i;};
  var S={vista:"img",R:null,W:null,n:0,tm:0,mir:null,o:o,v:null,dr:null};ebRivedi.ultimo=S;
  box.classList.add("ebrv");
  var vedi=!!o.serie;
  box.innerHTML='<div class="rvimg"><img src="'+o.img+'" alt="'+String(o.titolo||"").replace(/"/g,"&quot;")+'"></div>'+
   '<div class="rvgra" hidden><canvas></canvas><div class="rvinfo"></div><p class="rvmsg" hidden></p>'+
   /* v9.509 (Ya, 20/12/2026: "fai una fusione, rendilo gia' cosi'... togli Rivedi, lascia solo Analisi fissa, non cliccabile,
      cliccabile il full screen... rimpicciolire o zoomare... le date sull'asse") UN SOLO RIQUADRO: l'idea si apre subito sul
      grafico con le candele vere fino a oggi e la linea tratteggiata sulla pubblicazione; niente Play ne' Rivedi; "Analisi"
      e' un'etichetta; pulsanti - e + per lo zoom; date lungo tutto l'asse in basso. L'immagine dell'autore resta solo
      quando le candele non ci sono (mercato senza dati). */
   '<div class="rvctl"><button type="button" class="rvz" data-rvz="-1" title="'+L("Riduci","Zoom out")+'" aria-label="'+L("Riduci","Zoom out")+'">−</button>'+
   '<button type="button" class="rvz" data-rvz="1" title="'+L("Ingrandisci","Zoom in")+'" aria-label="'+L("Ingrandisci","Zoom in")+'">+</button>'+
   '<button type="button" class="rvana" data-rvv="img">'+L("Analisi","Analysis")+'</button></div></div>'+
   '<button type="button" class="rvbig" data-rvv="gra"'+(vedi?"":" hidden")+' title="'+L("Com'è andata dopo la pubblicazione","How it went after publication")+'" aria-label="'+L("Com'è andata dopo la pubblicazione","How it went after publication")+'">'+ICO.play+'</button>'+
   '<button type="button" class="rvfsb" data-rvfs title="'+L("Schermo intero","Full screen")+'" aria-label="'+L("Schermo intero","Full screen")+'">'+ICO.pieno+'</button>';
  var cv=box.querySelector("canvas"),gra=box.querySelector(".rvgra"),info=box.querySelector(".rvinfo"),msg=box.querySelector(".rvmsg"),big=box.querySelector(".rvbig");
  function messaggio(t){msg.hidden=!t;msg.textContent=t||"";}
  /* v9.505 (Ya, 20/12/2026: immagine verticale piccola in un riquadro nero enorme) immagine verticale (fatta dal telefono
     prima del formato 16:9): sul PC il riquadro si stringe attorno all'immagine (classe rvvimg); con Play torna largo */
  var imV=false;function vert(){box.classList.toggle("rvvimg",imV&&S.vista=="img");}
  (function(){var im=box.querySelector(".rvimg img");function f(){imV=im.naturalWidth>0&&im.naturalWidth<im.naturalHeight*1.2;vert();
    if(imV)console.log("[EdgeValor] com'e' andata: immagine verticale",im.naturalWidth+"x"+im.naturalHeight);}
   if(im.complete)f();else im.addEventListener("load",f);})();
  /* altezza del grafico nella pagina: larga sul PC (al massimo il 72% dello schermo), almeno 420 px sul telefono */
  function alt(){var w=box.getBoundingClientRect().width||innerWidth;return Math.round(Math.max(320,Math.min(innerHeight*.72,900,Math.max(w*.6,420))));}
  /* v9.532 (Ya, 20/12/2026: "quando ci clicco non vedo piu' la mia analisi") l'immagine dell'analisi resta SEMPRE
     visibile, le candele dopo la pubblicazione stanno sotto (prima con le candele l'immagine spariva) */
  /* v9.535 (Ya, 21/12/2026: "un'unica anteprima con un play: cliccando mi mostra il dopo della mia analisi, come
     TradingView") UN SOLO RIQUADRO: si apre sull'immagine dell'analisi con il pulsante Play; Play mostra le candele vere
     con i disegni dell'autore (se l'idea ha lo stato del grafico) e fa comparire quelle arrivate dopo la pubblicazione
     una alla volta; "Analisi" riporta all'immagine. */
  function vista(v){S.vista=v;box.classList.toggle("rvg",v=="gra");vert();clearInterval(S.tm);S.tm=0;
   if(v=="gra")gra.style.height=pieno()?"":Math.max(alt(),Math.round(box.querySelector(".rvimg").getBoundingClientRect().height||0))+"px";
   box.querySelector(".rvimg").hidden=v=="gra";gra.hidden=v!="gra";big.hidden=v=="gra"||!vedi;
   if(v=="gra"){if(!S.R)carica();else{S.v=null;anima();}}else S.mir=null;
   console.log("[EdgeValor] com'e' andata: vista",v);}
  /* stato del grafico dell'autore: passato da chi chiama (o.st), dal file accanto all'immagine (<id>.json) o, per le
     idee pubblicate prima della v9.532, da ebRivedi.vecchie */
  function statoAutore(){if(o.st!==undefined)return Promise.resolve(o.st||null);var m=/\/x\/([A-Za-z0-9_-]+)\.png/.exec(o.img||"");if(!m)return Promise.resolve(null);
   return fetch(String(o.img).replace(/\.png(\?.*)?$/,".json"),{cache:"force-cache"}).then(function(r){return r.ok?r.json():null;}).catch(function(){return null;})
    .then(function(j){return (j&&j.st)||ebRivedi.vecchie[m[1]]||null;});}
  function anima(){var W=S.W;if(!W)return;clearInterval(S.tm);var N=W.B.length,da=W.ip+1,passi=Math.min(N-da,70),k=0;S.n=da;disegna();if(passi<1){S.n=N;return;}
   S.tm=setInterval(function(){k++;S.n=k>=passi?N:Math.round(da+(N-da)*k/passi);disegna();if(k>=passi){clearInterval(S.tm);S.tm=0;}},45);}
  function carica(){messaggio(L("Carico le candele…","Loading candles…"));
   Promise.all([candele(o),statoAutore()]).then(function(Q){var R=Q[0],st=Q[1];if(!R){messaggio("");vedi=false;vista("img");return;}
    var W=finestra(R,o.t,st&&st.vista&&st.vista.t0);if(!W){messaggio("");vedi=false;vista("img");return;}S.st=st;
    S.R=R;S.W=W;S.n=W.B.length;S.ref=o.prezzo>0?o.prezzo:W.B[W.ip].c;messaggio("");
    console.log("[EdgeValor] com'e' andata:",o.serie,"livello",W.lv,"candele",W.B.length,"prima",W.ip,"dopo",W.B.length-1-W.ip,"prezzo di allora",S.ref,"disegni dell'autore",st&&st.dis&&st.dis.d?st.dis.d.length:0);
    anima();});}
  function play(){clearInterval(S.tm);S.tm=0;}   /* v9.509 niente piu' Play: le candele si vedono subito tutte */
  /* finestra visibile in indici di candela [a, b): null = tutte */
  function vis0(){var N=S.W.B.length;return {a:-.5,b:N+Math.max(2,N*.04)};}
  function vis(){return S.v||vis0();}
  function disegna(){var W=S.W;if(!W||gra.hidden)return;var r=gra.getBoundingClientRect(),dpr=window.devicePixelRatio||1,w=Math.max(200,r.width),h=Math.max(160,r.height);
   cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);cv.style.width=w+"px";cv.style.height=h+"px";
   var g=cv.getContext("2d");g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);
   numeri();var ctl=box.querySelector(".rvctl"),cb=ctl?ctl.getBoundingClientRect().bottom-r.top:0;   /* v9.505 la prima riga dei prezzi sotto i pulsanti Rivedi/Analisi */
   var top=Math.max(48,info.offsetTop+info.offsetHeight+16,cb+14),bot=26,dx=64,pw=w-dx-8,ph=h-top-bot,B=W.B,V=vis(),cw=pw/(V.b-V.a);
   var X=function(i){return 8+(i-V.a)*cw;},i0=Math.max(0,Math.floor(V.a)),i1=Math.min(B.length,Math.ceil(V.b));
   /* scala dei prezzi sulle candele nella finestra (anche quelle non ancora mostrate: durante il play non salta) */
   var lo=Infinity,hi=-Infinity;for(var q=i0;q<i1;q++){lo=Math.min(lo,B[q].l);hi=Math.max(hi,B[q].h);}
   if(!isFinite(lo)){lo=S.ref*.95;hi=S.ref*1.05;}
   if(S.ref>=lo-(hi-lo)*.3&&S.ref<=hi+(hi-lo)*.3){lo=Math.min(lo,S.ref);hi=Math.max(hi,S.ref);}
   var pad=(hi-lo)*.06||hi*.01;lo-=pad;hi+=pad;
   var Y=function(v){return top+(hi-v)/(hi-lo)*ph;};S.geo={top:top,bot:bot,dx:dx,pw:pw,ph:ph,w:w,h:h,lo:lo,hi:hi,cw:cw,a:V.a};
   g.font="11px system-ui,-apple-system,Segoe UI,Roboto,sans-serif";g.textBaseline="middle";
   for(var k=0;k<=4;k++){var v=lo+(hi-lo)*k/4,y=Y(v);g.strokeStyle=RIGA;g.lineWidth=1;g.beginPath();g.moveTo(8,y);g.lineTo(8+pw,y);g.stroke();
    g.fillStyle=TXT;g.textAlign="left";g.fillText(fmtP(v),w-dx+6,y);}
   g.save();g.beginPath();g.rect(8,top-2,pw,ph+4);g.clip();
   /* zona del "dopo" leggermente illuminata */
   var xp=X(W.ip);g.fillStyle="rgba(46,196,182,.05)";g.fillRect(Math.max(8,xp),top,8+pw-Math.max(8,xp),ph);
   var bw=Math.max(1,Math.min(16,cw*.7)),fino=Math.min(S.n,i1);
   for(var i=i0;i<fino;i++){var x=B[i],c=x.c>=x.o?SU:GIU,xx=X(i);g.strokeStyle=c;g.fillStyle=c;g.lineWidth=1;
    g.beginPath();g.moveTo(Math.round(xx)+.5,Y(x.h));g.lineTo(Math.round(xx)+.5,Y(x.l));g.stroke();
    var y1=Y(Math.max(x.o,x.c)),y2=Y(Math.min(x.o,x.c));g.fillRect(xx-bw/2,y1,bw,Math.max(1,y2-y1));}
   if(S.st&&S.st.dis&&S.st.dis.d)forme(g,X,Y,B,top,ph,pw);
   /* prezzo di allora (orizzontale) e pubblicazione (verticale, con un piccolo triangolo in alto) */
   g.setLineDash([4,4]);g.strokeStyle=ACC;g.lineWidth=1;g.beginPath();g.moveTo(8,Y(S.ref));g.lineTo(8+pw,Y(S.ref));g.stroke();
   g.lineWidth=1.5;g.beginPath();g.moveTo(xp,top);g.lineTo(xp,top+ph);g.stroke();g.setLineDash([]);
   g.fillStyle=ACC;g.beginPath();g.moveTo(xp-6,top-1);g.lineTo(xp+6,top-1);g.lineTo(xp,top+7);g.closePath();g.fill();
   g.restore();
   /* v9.505 prezzo di allora fuori dalla scala visibile: etichetta sul bordo con la freccia che dice dove sta */
   var yr=Y(S.ref),fuori=yr<top?"▲ ":yr>top+ph?"▼ ":"";
   etichetta(g,fuori+fmtP(S.ref),w-dx+2,Math.min(top+ph,Math.max(top,yr)),fuori?"rgba(46,196,182,.35)":ACC,fuori?"#e8fbf8":"#03141a");
   /* date in basso: prima e ultima candela visibili */
   asse(g,X,i0,i1,pw,h,bot,top,ph);
   if(S.mir)mirino(g);}
  /* v9.509 ASSE DEL TEMPO: date lungo tutto il bordo in basso (prima solo la prima e l'ultima).
     Candele orarie: un'etichetta per giorno ("12 dic"); giornaliere e settimanali: una per mese ("nov", gennaio = anno);
     mensili: una per anno. Se nella vista entrano meno di 3 etichette si scende di un livello (giorni al posto dei mesi).
     Passo scelto in base allo spazio (almeno 70 px tra due etichette), con una riga verticale tenue su ognuna. */
  function asse(g,X,i0,i1,pw,h,bot,top,ph){var W=S.W,B=W.B,lv=W.lv,loc=en?"en-GB":"it-IT",orario=lv=="h"||lv=="4h",fuso=orario?"Europe/Rome":"UTC";
   var P=function(t,o2){o2.timeZone=fuso;return new Intl.DateTimeFormat(loc,o2).format(t).replace(".","");};
   var kG=function(t){return P(t,{year:"numeric",month:"2-digit",day:"2-digit"});},kM=function(t){return P(t,{year:"numeric",month:"2-digit"});},kA=function(t){return P(t,{year:"numeric"});};
   var eG=function(t){return P(t,{day:"numeric",month:"short"});},eM=function(t){var d=new Date(t);return d.getUTCMonth()==0&&!orario?kA(t):P(t,{month:"short"});};
   var modi=orario?[[kG,eG]]:lv=="m"?[[kA,kA]]:[[kM,eM],[kG,eG]],T=[];
   for(var m=0;m<modi.length;m++){T=[];var prima=i0>0?modi[m][0](B[i0-1].t):null;
    for(var i=i0;i<i1;i++){var k=modi[m][0](B[i].t);if(k!=prima){prima=k;if(i>i0||i0==0)T.push([X(i),modi[m][1](B[i].t)]);}}
    /* mesi troppo radi (meno di 3, o piu' di 200 px tra uno e l'altro): si passa ai giorni */
    var rado=T.length<3||(T[T.length-1][0]-T[0][0])/(T.length-1)>200;if(!rado||m==modi.length-1)break;}
   /* livello piu' fine con troppe etichette: se ne tiene una ogni "passo" */
   var passo=1;if(T.length>1){var dx=(T[T.length-1][0]-T[0][0])/(T.length-1);passo=Math.max(1,Math.ceil(96/Math.max(1,dx)));}
   g.font="11px system-ui,-apple-system,Segoe UI,Roboto,sans-serif";g.textBaseline="middle";g.textAlign="center";var ult=-1e9;
   for(var q=0;q<T.length;q+=passo){var x=T[q][0],tw=g.measureText(T[q][1]).width;if(x<8+tw/2||x>8+pw-tw/2||x-ult<tw+18)continue;ult=x;
    g.strokeStyle="rgba(255,255,255,.035)";g.lineWidth=1;g.beginPath();g.moveTo(Math.round(x)+.5,top);g.lineTo(Math.round(x)+.5,top+ph);g.stroke();
    g.fillStyle=TXT;g.fillText(T[q][1],x,h-bot/2);}}
  /* v9.535 DISEGNI DELL'AUTORE (stato salvato alla pubblicazione): linea orizzontale e verticale, linea di tendenza,
     fascia di prezzo, rettangolo, cerchio. I punti sono {t: istante della candela, y: prezzo}; t -> posizione tra le
     candele (anche se qui sono raggruppate per settimana o mese). Gli altri strumenti (Fibonacci, profili) restano
     nell'immagine dell'analisi. */
  function forme(g,X,Y,B,top,ph,pw){var N=B.length,XT=function(t){if(t<=B[0].t)return X(-(B[0].t-t)/(B[0].f-B[0].t));
    for(var i=N-1;i>=0;i--)if(B[i].t<=t)return X(i+Math.min(1.5,(t-B[i].t)/((B[i].f-B[i].t)||1)));return X(0);};
   S.st.dis.d.forEach(function(D){if(!D||!D.p||!D.p.length)return;var p=D.p,c=D.c||"#d1d4dc";g.save();g.strokeStyle=c;g.fillStyle=c;g.lineWidth=D.w||1.5;g.setLineDash(D.s?[5,4]:[]);
    try{if(D.k=="oriz"){var y=Y(p[0].y);g.beginPath();g.moveTo(8,y);g.lineTo(8+pw,y);g.stroke();}
     else if(D.k=="vert"){var x=XT(p[0].t);g.beginPath();g.moveTo(x,top);g.lineTo(x,top+ph);g.stroke();}
     else if(p.length>=2){var x0=XT(p[0].t),x1=XT(p[1].t),y0=Y(p[0].y),y1=Y(p[1].y);
      if(D.k=="trend"){g.beginPath();g.moveTo(x0,y0);g.lineTo(x1,y1);g.stroke();}
      else if(D.k=="zona"){g.globalAlpha=.14;g.fillRect(8,Math.min(y0,y1),pw,Math.abs(y1-y0));g.globalAlpha=1;g.beginPath();g.moveTo(8,y0);g.lineTo(8+pw,y0);g.moveTo(8,y1);g.lineTo(8+pw,y1);g.stroke();}
      else if(D.k=="rett"){g.globalAlpha=.14;g.fillRect(Math.min(x0,x1),Math.min(y0,y1),Math.abs(x1-x0),Math.abs(y1-y0));g.globalAlpha=1;g.strokeRect(Math.min(x0,x1),Math.min(y0,y1),Math.abs(x1-x0),Math.abs(y1-y0));}
      else if(D.k=="cerchio"){g.beginPath();g.ellipse((x0+x1)/2,(y0+y1)/2,Math.max(1,Math.abs(x1-x0)/2),Math.max(1,Math.abs(y1-y0)/2),0,0,Math.PI*2);g.globalAlpha=.14;g.fill();g.globalAlpha=1;g.stroke();}}}
    catch(e){}g.restore();});}
  function tondo(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();}
  function etichetta(g,t,x,y,bg,fg){g.font="600 11px system-ui,-apple-system,Segoe UI,Roboto,sans-serif";var tw=g.measureText(t).width+10;
   x=Math.min(x,(parseFloat(cv.style.width)||cv.width)-tw-2);   /* v9.505 un'etichetta lunga resta dentro il riquadro */
   g.fillStyle=bg;tondo(g,x,y-9,tw,18,4);g.fill();g.fillStyle=fg;g.textAlign="left";g.fillText(t,x+5,y);}
  function numeri(){var W=S.W,A=W.B.slice(W.ip+1,S.n);if(!A.length){info.innerHTML='<span>'+L("Prezzo alla pubblicazione","Price at publication")+' <b>'+fmtP(S.ref)+'</b></span>';return;}
   var u=A[A.length-1].c,mx=-Infinity,mn=Infinity;A.forEach(function(x){mx=Math.max(mx,x.h);mn=Math.min(mn,x.l);});
   var p=(u/S.ref-1)*100,pM=(mx/S.ref-1)*100,pm=(mn/S.ref-1)*100,cl=function(v){return v>0?"su":v<0?"giu":"";};
   info.innerHTML='<span>'+L("Dalla pubblicazione","Since publication")+' <b class="'+cl(p)+'">'+fmtPc(p)+'</b></span>'+
    '<span>'+L("Massimo","High")+' <b class="'+cl(pM)+'">'+fmtPc(pM)+'</b></span><span>'+L("Minimo","Low")+' <b class="'+cl(pm)+'">'+fmtPc(pm)+'</b></span>';}
  /* MIRINO: croce con data (e ora) in basso e prezzo a destra */
  function mirino(g){var G=S.geo,W=S.W,m=S.mir;if(!G||m.x<8||m.x>8+G.pw||m.y<G.top||m.y>G.top+G.ph)return;
   var i=Math.max(0,Math.min(S.n-1,Math.round((m.x-8)/G.cw+G.a))),x=8+(i-G.a)*G.cw,v=G.hi-(m.y-G.top)/G.ph*(G.hi-G.lo),ora=W.lv=="h"||W.lv=="4h";
   g.strokeStyle="rgba(238,241,245,.45)";g.lineWidth=1;g.setLineDash([3,3]);g.beginPath();g.moveTo(x,G.top);g.lineTo(x,G.top+G.ph);g.moveTo(8,m.y);g.lineTo(8+G.pw,m.y);g.stroke();g.setLineDash([]);
   etichetta(g,fmtP(v),G.w-G.dx+2,m.y,"#eef1f5","#0b0d11");
   var t=fmtD(W.B[i].t,ora,en);g.font="600 11px system-ui,-apple-system,Segoe UI,Roboto,sans-serif";var tw=g.measureText(t).width+10,tx=Math.min(Math.max(8,x-tw/2),8+G.pw-tw);
   g.fillStyle="#eef1f5";tondo(g,tx,G.h-G.bot+4,tw,18,4);g.fill();g.fillStyle="#0b0d11";g.textAlign="left";g.fillText(t,tx+5,G.h-G.bot+13);}
  /* SPOSTA E ZOOM: trascina (mouse o dito in orizzontale), rotellina = zoom sul punto, doppio clic = vista intera */
  function xy(e){var r=cv.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};}
  /* v9.505 (Ya, 20/12/2026: grafico mezzo vuoto, ultime candele sparite) limiti dello zoom e dello spostamento:
     - piu' largo della vista intera = vista intera (null);
     - a sinistra al massimo il 10% vuoto, a destra al massimo il 25% vuoto: le candele riempiono sempre il riquadro */
  function limita(V){var N=S.W.B.length,P=vis0(),w=Math.max(8,V.b-V.a);if(w>=P.b-P.a)return null;
   var a=Math.max(-.5-w*.1,Math.min(N-.5+w*.25-w,V.a));return {a:a,b:a+w};}
  cv.addEventListener("pointerdown",function(e){if(!S.W||S.vista!="gra")return;var p=xy(e);S.dr={x:p.x,y:p.y,v:vis(),mosso:false,id:e.pointerId,tipo:e.pointerType};});
  cv.addEventListener("pointermove",function(e){if(!S.W)return;var p=xy(e),d=S.dr;
   if(d&&d.id==e.pointerId){if(!d.mosso&&Math.abs(p.x-d.x)>5){d.mosso=true;try{cv.setPointerCapture(e.pointerId);}catch(_){}}
    if(d.mosso){var sp=(p.x-d.x)/S.geo.cw;S.v=limita({a:d.v.a-sp,b:d.v.b-sp});if(d.tipo=="touch")S.mir=null;else S.mir=p;disegna();return;}}
   if(e.pointerType!="touch"){S.mir=p;disegna();}});
  function fine(e){var d=S.dr;S.dr=null;if(d&&!d.mosso&&d.tipo=="touch"){S.mir=xy(e);disegna();}}
  cv.addEventListener("pointerup",fine);cv.addEventListener("pointercancel",function(){S.dr=null;});
  cv.addEventListener("pointerleave",function(e){if(e.pointerType=="touch")return;S.mir=null;disegna();});
  /* v9.505 la rotellina sulla pagina scorre la pagina (prima faceva zoom e il grafico si svuotava mentre si scorreva):
     zoom con la rotellina solo a schermo intero o tenendo premuto Ctrl; restano trascinamento e doppio clic */
  cv.addEventListener("wheel",function(e){if(!S.W||S.vista!="gra"||!(pieno()||e.ctrlKey||e.metaKey))return;e.preventDefault();
   var V=vis(),p=xy(e),c=V.a+(p.x-8)/S.geo.cw,f=e.deltaY>0?1.15:1/1.15,w=(V.b-V.a)*f;S.v=limita({a:c-(c-V.a)*f,b:c-(c-V.a)*f+w});disegna();},{passive:false});
  cv.addEventListener("dblclick",function(){S.v=null;disegna();});
  function zoomB(f){if(!S.W||!S.geo)return;var V=vis(),N=S.W.B.length,c=N-.5>=V.a&&N-.5<=V.b?N-.5:(V.a+V.b)/2,w=(V.b-V.a)*f;
   S.v=limita({a:c-(c-V.a)*f,b:c-(c-V.a)*f+w});disegna();console.log("[EdgeValor] com'e' andata: zoom",f<1?"+":"-",S.v?Math.round(S.v.b-S.v.a)+" candele":"vista intera");}
  /* sul telefono il mirino resta dopo il tocco; si toglie toccando fuori dal grafico */
  document.addEventListener("pointerdown",function(e){if(S.mir&&box.isConnected&&e.target!=cv){S.mir=null;disegna();}},true);
  /* SCHERMO INTERO */
  function pieno(){return document.fullscreenElement==box||document.webkitFullscreenElement==box||box.classList.contains("rvfs");}
  function esciFs(){if(document.fullscreenElement==box)document.exitFullscreen().catch(function(){});else if(document.webkitFullscreenElement==box&&document.webkitExitFullscreen)document.webkitExitFullscreen();
   box.classList.remove("rvfs");document.documentElement.classList.remove("rvbloc");aggFs();}
  function aggFs(){var b=box.querySelector("[data-rvfs]"),on=pieno();b.innerHTML=on?ICO.esci:ICO.pieno;var t=on?L("Esci dallo schermo intero","Exit full screen"):L("Schermo intero","Full screen");b.title=t;b.setAttribute("aria-label",t);
   if(S.vista=="gra"&&!on)gra.style.height=alt()+"px";
   if(on)gra.style.height="";setTimeout(disegna,60);}
  function fs(){if(pieno()){esciFs();return;}
   var rq=box.requestFullscreen||box.webkitRequestFullscreen;
   if(rq&&!/iPhone|iPod/.test(navigator.userAgent)){try{var p=rq.call(box);if(p&&p.catch)p.catch(function(){box.classList.add("rvfs");document.documentElement.classList.add("rvbloc");aggFs();});}catch(e){box.classList.add("rvfs");}}
   else{box.classList.add("rvfs");document.documentElement.classList.add("rvbloc");}
   console.log("[EdgeValor] com'e' andata: schermo intero",S.vista);aggFs();}
  document.addEventListener("fullscreenchange",function(){if(box.isConnected)aggFs();});
  document.addEventListener("webkitfullscreenchange",function(){if(box.isConnected)aggFs();});
  addEventListener("keydown",function(e){if(e.key=="Escape"&&box.isConnected&&pieno()){e.stopPropagation();esciFs();}},true);
  box.addEventListener("click",function(e){var b=e.target.closest("button");if(!b||!box.contains(b))return;e.stopPropagation();
   if(b.dataset.rvv){vista(b.dataset.rvv);return;}
   if(b.hasAttribute("data-rvfs")){fs();return;}
   if(b.dataset.rvz){zoomB(+b.dataset.rvz>0?.7:1/.7);return;}});
  box.querySelector(".rvimg img").addEventListener("click",function(e){e.stopPropagation();if(!pieno())fs();});
  if(window.ResizeObserver)new ResizeObserver(function(){if(box.isConnected)disegna();}).observe(gra);
  else addEventListener("resize",function(){if(box.isConnected)disegna();});
  S.apri=function(){if(vedi)vista("gra");};
  vedi=vedi&&dopoPossibile(o);big.hidden=!vedi;   /* v9.535 Play solo se dopo la pubblicazione e' gia' passata una candela */
  return S;}
 /* v9.535 idee pubblicate PRIMA della v9.532 (senza stato del grafico nel file accanto all'immagine): stato ricostruito
    dall'immagine pubblicata, per mostrare disegni e indicatori anche a loro. Chiave = nome dell'immagine. */
 ebRivedi.vecchie={"6GEKETBq4b":{v:2,tf:"d",vista:{tf:"d",t0:Date.UTC(2016,9,1)},tec:[{u:"idea7rp",id:"rpbande",v:{a:2.4,b:3.5},col:"#4fd6a3",vis:true,zone:true}],
  ind:{cor:false,cot:false,dxy:false,liv:false,m50:false,rng:false,rsi:false,coti:false,cotx:false,m200:false,prof:false,svolta:false},
  dis:{s:"BTC-USD.CC",d:[{c:"#d1d4dc",k:"cerchio",p:[{t:1659787200000,y:10788.5},{t:1679918400000,y:21960.5}],w:1.2},{c:"#d1d4dc",k:"cerchio",p:[{t:1786968000000,y:39908.9},{t:1806667200000,y:48645.1}],w:1.2},
   {c:"#d1d4dc",k:"oriz",p:[{t:1476576000000,y:107855.5}],w:1.2}]}}};
 /* v9.532 riga dei numeri dalla pubblicazione (variazione, massimo, minimo) per la vista dell'idea con il grafico
    dell'autore: stesse candele e stesse regole del riquadro. -> Promise di HTML ("" se le candele non ci sono) */
 ebRivedi.numeri=function(o){var en=!!o.en,L=function(a,b){return en?b:a;};
  return candele(o).then(function(R){var W=R&&finestra(R,o.t);if(!W)return "";var ref=o.prezzo>0?o.prezzo:W.B[W.ip].c,A=W.B.slice(W.ip+1);
   if(!A.length)return '<span>'+L("Prezzo alla pubblicazione","Price at publication")+' <b>'+fmtP(ref)+'</b></span>';
   var u=A[A.length-1].c,mx=-Infinity,mn=Infinity;A.forEach(function(x){mx=Math.max(mx,x.h);mn=Math.min(mn,x.l);});
   var p=(u/ref-1)*100,pM=(mx/ref-1)*100,pm=(mn/ref-1)*100,cl=function(v){return v>0?"su":v<0?"giu":"";};
   console.log("[EdgeValor] com'e' andata: numeri per la vista dell'idea",o.serie,p.toFixed(2));
   return '<span>'+L("Dalla pubblicazione","Since publication")+' <b class="'+cl(p)+'">'+fmtPc(p)+'</b></span><span>'+L("Massimo","High")+' <b class="'+cl(pM)+'">'+fmtPc(pM)+'</b></span><span>'+L("Minimo","Low")+' <b class="'+cl(pm)+'">'+fmtPc(pm)+'</b></span>';});};
 window.ebRivedi=ebRivedi;
})();
