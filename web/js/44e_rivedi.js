/* v9.491 COM'E' ANDATA (Ya, 19/12/2026: "un play che segna con una linea verticale il giorno in cui viene pubblicata
   e fa vedere il dopo"; "full screen dell'idea e un misurino che mostra data e prezzo").
   Riquadro unico per l'idea della Community, usato dal terminale (44d_idee.js) e dalla pagina pubblica /idea/
   (cot_radar/pagine_pubbliche.py lo copia dentro la pagina: un solo codice per tutte e due).
   - Due viste: "Analisi" (l'immagine pubblicata dall'autore) e "Com'e' andata" (candele vere dal file pubblico).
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
 function finestra(R,t){var B=R.B,lv=R.lv,prima={h:72,"4h":90,d:120,w:60,m:36};
  for(var giro=0;giro<4;giro++){var ip=-1;for(var i=0;i<B.length;i++)if(B[i].t<=t)ip=i;
   if(ip<0)return null;var dopo=B.length-1-ip,np=Math.min(ip,prima[lv]||90);
   if(np+1+dopo<=MAXC||!SALE[lv])return {B:B.slice(ip-np),ip:np,lv:lv};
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
 function ebRivedi(box,o){var en=!!o.en,L=function(i,e){return en?e:i;};
  var S={vista:"img",R:null,W:null,n:0,tm:0,mir:null,o:o};ebRivedi.ultimo=S;
  box.classList.add("ebrv");
  box.innerHTML='<div class="rvbar"><div class="rvseg" role="tablist"><button type="button" role="tab" class="on" data-rvv="img" aria-selected="true">'+L("Analisi","Analysis")+'</button>'+
   '<button type="button" role="tab" data-rvv="gra" aria-selected="false" '+(o.serie?"":"hidden")+'>'+ICO.play+L("Com'è andata","How it went")+'</button></div>'+
   '<button type="button" class="rvfsb" data-rvfs title="'+L("Schermo intero","Full screen")+'" aria-label="'+L("Schermo intero","Full screen")+'">'+ICO.pieno+'</button></div>'+
   '<div class="rvimg"><img src="'+o.img+'" alt="'+String(o.titolo||"").replace(/"/g,"&quot;")+'"></div>'+
   '<div class="rvgra" hidden><canvas></canvas><div class="rvinfo"></div><p class="rvmsg" hidden></p>'+
   '<button type="button" class="rvplay" data-rvplay aria-label="Play">'+ICO.play+'<span>Play</span></button></div>';
  var cv=box.querySelector("canvas"),gra=box.querySelector(".rvgra"),info=box.querySelector(".rvinfo"),msg=box.querySelector(".rvmsg"),pb=box.querySelector("[data-rvplay]");
  function messaggio(t){msg.hidden=!t;msg.textContent=t||"";}
  function vista(v){S.vista=v;box.querySelectorAll("[data-rvv]").forEach(function(b){var on=b.dataset.rvv==v;b.classList.toggle("on",on);b.setAttribute("aria-selected",on);});
   box.querySelector(".rvimg").hidden=v!="img";gra.hidden=v!="gra";
   if(v=="gra"){if(!S.R)carica();else{disegna();if(S.n==S.W.ip+1)play(true);}}else play(false);}
  function carica(){messaggio(L("Carico le candele…","Loading candles…"));
   candele(o).then(function(R){if(!R){messaggio(L("Candele non disponibili per questo mercato.","Candles not available for this market."));return;}
    var W=finestra(R,o.t);if(!W){messaggio(L("Candele non disponibili per la data dell'idea.","Candles not available for the idea's date."));return;}
    S.R=R;S.W=W;S.n=W.ip+1;S.ref=o.prezzo>0?o.prezzo:W.B[W.ip].c;messaggio("");
    console.log("[EdgeValor] com'e' andata:",o.serie,"livello",W.lv,"candele",W.B.length,"prima",W.ip,"dopo",W.B.length-1-W.ip,"prezzo di allora",S.ref);
    if(W.B.length-1-W.ip<1){disegna();pb.hidden=true;messaggio(L("Il dopo comparirà dalla prossima candela.","What happens next appears from the next candle."));return;}
    disegna();play(true);});}
  function play(on){clearInterval(S.tm);S.tm=0;var W=S.W;if(!W)return;
   if(on){if(S.n>=W.B.length)S.n=W.ip+1;var dopo=W.B.length-1-W.ip,ms=Math.max(30,Math.min(350,5000/dopo));
    S.tm=setInterval(function(){if(!box.isConnected){play(false);return;}S.n++;if(S.n>=W.B.length){S.n=W.B.length;play(false);}disegna();},ms);}
   var fine=S.n>=W.B.length;pb.innerHTML=(on?ICO.pausa:fine?ICO.rivedi:ICO.play)+"<span>"+(on?L("Pausa","Pause"):fine?L("Rivedi","Replay"):"Play")+"</span>";
   pb.setAttribute("aria-label",on?L("Pausa","Pause"):fine?L("Rivedi","Replay"):"Play");}
  function disegna(){var W=S.W;if(!W||gra.hidden)return;var r=gra.getBoundingClientRect(),dpr=window.devicePixelRatio||1,w=Math.max(200,r.width),h=Math.max(160,r.height);
   cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);cv.style.width=w+"px";cv.style.height=h+"px";
   var g=cv.getContext("2d");g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);
   numeri();var top=Math.max(56,info.offsetHeight+40),bot=26,dx=64,pw=w-dx-8,ph=h-top-bot,B=W.B,N=B.length,vis=B.slice(0,S.n);
   /* scala dei prezzi su TUTTE le candele della finestra: durante il play il grafico non salta */
   var lo=Infinity,hi=-Infinity;B.forEach(function(x){lo=Math.min(lo,x.l);hi=Math.max(hi,x.h);});lo=Math.min(lo,S.ref);hi=Math.max(hi,S.ref);
   var pad=(hi-lo)*.06||hi*.01;lo-=pad;hi+=pad;
   var Y=function(v){return top+(hi-v)/(hi-lo)*ph;},cw=pw/N,X=function(i){return 8+cw*i+cw/2;};S.geo={top:top,bot:bot,dx:dx,pw:pw,ph:ph,w:w,h:h,lo:lo,hi:hi,cw:cw};
   g.font="11px system-ui,-apple-system,Segoe UI,Roboto,sans-serif";g.textBaseline="middle";
   for(var k=0;k<=4;k++){var v=lo+(hi-lo)*k/4,y=Y(v);g.strokeStyle=RIGA;g.lineWidth=1;g.beginPath();g.moveTo(8,y);g.lineTo(8+pw,y);g.stroke();
    g.fillStyle=TXT;g.textAlign="left";g.fillText(fmtP(v),w-dx+6,y);}
   /* zona del "dopo" leggermente illuminata */
   var xp=X(W.ip);g.fillStyle="rgba(46,196,182,.05)";g.fillRect(xp,top,8+pw-xp,ph);
   var bw=Math.max(1,Math.min(14,cw*.7));
   vis.forEach(function(x,i){var c=x.c>=x.o?SU:GIU,xx=X(i);g.strokeStyle=c;g.fillStyle=c;g.lineWidth=1;
    g.beginPath();g.moveTo(Math.round(xx)+.5,Y(x.h));g.lineTo(Math.round(xx)+.5,Y(x.l));g.stroke();
    var y1=Y(Math.max(x.o,x.c)),y2=Y(Math.min(x.o,x.c));g.fillRect(xx-bw/2,y1,bw,Math.max(1,y2-y1));});
   /* prezzo di allora (orizzontale) e pubblicazione (verticale) */
   g.setLineDash([4,4]);g.strokeStyle=ACC;g.lineWidth=1;g.beginPath();g.moveTo(8,Y(S.ref));g.lineTo(8+pw,Y(S.ref));g.stroke();
   g.lineWidth=1.5;g.beginPath();g.moveTo(xp,top-4);g.lineTo(xp,top+ph);g.stroke();g.setLineDash([]);
   etichetta(g,fmtP(S.ref),w-dx+2,Y(S.ref),ACC,"#03141a");
   var ora=W.lv=="h"||W.lv=="4h",tp=L("Pubblicata ","Published ")+fmtD(o.t,ora,en);g.font="600 11px system-ui,-apple-system,Segoe UI,Roboto,sans-serif";
   var tw=g.measureText(tp).width+12,tx=Math.min(Math.max(8,xp-tw/2),8+pw-tw);g.fillStyle=ACC;tondo(g,tx,top-24,tw,18,9);g.fill();
   g.fillStyle="#03141a";g.textAlign="left";g.fillText(tp,tx+6,top-15);
   /* date in basso: prima candela, pubblicazione, ultima mostrata */
   g.font="11px system-ui,-apple-system,Segoe UI,Roboto,sans-serif";g.fillStyle=TXT;g.textAlign="left";g.fillText(fmtD(B[0].t,false,en),8,h-bot/2);
   g.textAlign="right";if(S.n-1>W.ip+3)g.fillText(fmtD(B[S.n-1].t,ora,en),8+pw,h-bot/2);
   if(S.mir)mirino(g);}
  function tondo(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();}
  function etichetta(g,t,x,y,bg,fg){g.font="600 11px system-ui,-apple-system,Segoe UI,Roboto,sans-serif";var tw=g.measureText(t).width+10;
   g.fillStyle=bg;tondo(g,x,y-9,tw,18,4);g.fill();g.fillStyle=fg;g.textAlign="left";g.fillText(t,x+5,y);}
  function numeri(){var W=S.W,A=W.B.slice(W.ip+1,S.n);if(!A.length){info.innerHTML='<span>'+L("Prezzo alla pubblicazione","Price at publication")+' <b>'+fmtP(S.ref)+'</b></span>';return;}
   var u=A[A.length-1].c,mx=-Infinity,mn=Infinity;A.forEach(function(x){mx=Math.max(mx,x.h);mn=Math.min(mn,x.l);});
   var p=(u/S.ref-1)*100,pM=(mx/S.ref-1)*100,pm=(mn/S.ref-1)*100,cl=function(v){return v>0?"su":v<0?"giu":"";};
   info.innerHTML='<span>'+L("Dalla pubblicazione","Since publication")+' <b class="'+cl(p)+'">'+fmtPc(p)+'</b></span>'+
    '<span>'+L("Massimo","High")+' <b class="'+cl(pM)+'">'+fmtPc(pM)+'</b></span><span>'+L("Minimo","Low")+' <b class="'+cl(pm)+'">'+fmtPc(pm)+'</b></span>'+
    '<span class="rvn">'+A.length+" "+(A.length==1?L("candela","candle"):L("candele","candles"))+'</span>';}
  /* MIRINO: croce con data (e ora) in basso e prezzo a destra; sul telefono segue il dito */
  function mirino(g){var G=S.geo,W=S.W,m=S.mir;if(!G||m.x<8||m.x>8+G.pw||m.y<G.top||m.y>G.top+G.ph)return;
   var i=Math.max(0,Math.min(S.n-1,Math.floor((m.x-8)/G.cw))),x=8+G.cw*i+G.cw/2,v=G.hi-(m.y-G.top)/G.ph*(G.hi-G.lo),ora=W.lv=="h"||W.lv=="4h";
   g.strokeStyle="rgba(238,241,245,.45)";g.lineWidth=1;g.setLineDash([3,3]);g.beginPath();g.moveTo(x,G.top);g.lineTo(x,G.top+G.ph);g.moveTo(8,m.y);g.lineTo(8+G.pw,m.y);g.stroke();g.setLineDash([]);
   etichetta(g,fmtP(v),G.w-G.dx+2,m.y,"#eef1f5","#0b0d11");
   var t=fmtD(W.B[i].t,ora,en);g.font="600 11px system-ui,-apple-system,Segoe UI,Roboto,sans-serif";var tw=g.measureText(t).width+10,tx=Math.min(Math.max(8,x-tw/2),8+G.pw-tw);
   g.fillStyle="#eef1f5";tondo(g,tx,G.h-G.bot+4,tw,18,4);g.fill();g.fillStyle="#0b0d11";g.textAlign="left";g.fillText(t,tx+5,G.h-G.bot+13);}
  function punto(e){var r=cv.getBoundingClientRect();S.mir={x:e.clientX-r.left,y:e.clientY-r.top};disegna();}
  cv.addEventListener("pointermove",punto);cv.addEventListener("pointerdown",function(e){if(e.pointerType=="touch")punto(e);});
  cv.addEventListener("pointerleave",function(e){if(e.pointerType=="touch")return;S.mir=null;disegna();});
  /* sul telefono il mirino resta dopo il tocco; si toglie toccando fuori dal grafico */
  document.addEventListener("pointerdown",function(e){if(S.mir&&box.isConnected&&e.target!=cv){S.mir=null;disegna();}},true);
  cv.addEventListener("touchmove",function(e){if(S.mir)e.preventDefault();},{passive:false});
  /* SCHERMO INTERO */
  function pieno(){return document.fullscreenElement==box||document.webkitFullscreenElement==box||box.classList.contains("rvfs");}
  function esciFs(){if(document.fullscreenElement==box)document.exitFullscreen().catch(function(){});else if(document.webkitFullscreenElement==box&&document.webkitExitFullscreen)document.webkitExitFullscreen();
   box.classList.remove("rvfs");document.documentElement.classList.remove("rvbloc");aggFs();}
  function aggFs(){var b=box.querySelector("[data-rvfs]"),on=pieno();b.innerHTML=on?ICO.esci:ICO.pieno;var t=on?L("Esci dallo schermo intero","Exit full screen"):L("Schermo intero","Full screen");b.title=t;b.setAttribute("aria-label",t);
   setTimeout(disegna,60);}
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
   if(b.hasAttribute("data-rvplay")){if(S.tm)play(false);else play(true);return;}});
  box.querySelector(".rvimg img").addEventListener("click",function(e){e.stopPropagation();if(!pieno())fs();});
  if(window.ResizeObserver)new ResizeObserver(function(){if(box.isConnected)disegna();}).observe(gra);
  else addEventListener("resize",function(){if(box.isConnected)disegna();});
  return S;}
 window.ebRivedi=ebRivedi;
})();
