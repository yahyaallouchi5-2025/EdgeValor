
/* ---------- 13d_indicatori.js - v9.382 CATALOGO DEGLI INDICATORI TECNICI ----------
   (Ya, 13/12/2026: "finestra Indicatori come TradingView, con valori personalizzabili; piu' ne aggiungi meglio e'")
   Solo CALCOLI e CATALOGO: nessun disegno qui. Il grafico (13c_candele.js) chiede EB_IND.calcola(id, candele, valori).
   Candele = {o:[], h:[], l:[], c:[], v:[]|null} (stessa lunghezza; v = volume, null se il mercato non lo ha).
   Ogni indicatore del catalogo:
     id, nome, cat ("Tendenza" | "Oscillatori" | "Volatilita'" | "Volume"), dove ("prezzo" = sopra le candele,
     "sotto" = riquadro separato), par = [{k, nome, def, min, max, passo}], linee = nomi delle serie restituite,
     vol = true se serve il volume, f(candele, valori) -> {nomeLinea: [numeri o null]}.
   Un valore mancante (inizio serie) e' sempre null, mai 0. I valori fuori dai limiti tornano nei limiti (EB_IND.valori).
   DEBUG (F12): EB_IND.catalogo.map(x=>x.id) · EB_IND.calcola("rsi",{c:[...]},{n:14}) */
const EB_IND=(function(){
 const N=n=>Array(n).fill(null);
 // medie
 function sma(x,n){const o=N(x.length);let s=0,k=0;for(let i=0;i<x.length;i++){if(x[i]==null){s=0;k=0;continue;}s+=x[i];k++;if(k>n){s-=x[i-n];k=n;}if(k==n)o[i]=s/n;}return o;}
 function ema(x,n){const o=N(x.length),a=2/(n+1);let e=null,s=0,k=0;for(let i=0;i<x.length;i++){if(x[i]==null)continue;if(e==null){s+=x[i];k++;if(k==n){e=s/n;o[i]=e;}}else{e=x[i]*a+e*(1-a);o[i]=e;}}return o;}
 function rma(x,n){const o=N(x.length);let e=null,s=0,k=0;for(let i=0;i<x.length;i++){if(x[i]==null)continue;if(e==null){s+=x[i];k++;if(k==n){e=s/n;o[i]=e;}}else{e=(e*(n-1)+x[i])/n;o[i]=e;}}return o;}   // media di Wilder
 function wma(x,n){const o=N(x.length),d=n*(n+1)/2;for(let i=n-1;i<x.length;i++){let s=0,ok=true;for(let j=0;j<n;j++){const v=x[i-j];if(v==null){ok=false;break;}s+=v*(n-j);}if(ok)o[i]=s/d;}return o;}
 const MED={semplice:sma,esponenziale:ema,ponderata:wma};
 function dev(x,n){const m=sma(x,n),o=N(x.length);for(let i=n-1;i<x.length;i++){if(m[i]==null)continue;let s=0;for(let j=0;j<n;j++)s+=(x[i-j]-m[i])**2;o[i]=Math.sqrt(s/n);}return o;}
 function mass(x,n){const o=N(x.length);for(let i=n-1;i<x.length;i++){let m=-Infinity;for(let j=0;j<n;j++)if(x[i-j]>m)m=x[i-j];o[i]=m;}return o;}
 function minn(x,n){const o=N(x.length);for(let i=n-1;i<x.length;i++){let m=Infinity;for(let j=0;j<n;j++)if(x[i-j]<m)m=x[i-j];o[i]=m;}return o;}
 function tr(K){return K.c.map((c,i)=>i?Math.max(K.h[i]-K.l[i],Math.abs(K.h[i]-K.c[i-1]),Math.abs(K.l[i]-K.c[i-1])):K.h[i]-K.l[i]);}
 const tip=K=>K.c.map((c,i)=>(K.h[i]+K.l[i]+c)/3);
 // indicatori
 function rsi(K,p){const c=K.c,su=N(c.length),giu=N(c.length);for(let i=1;i<c.length;i++){const d=c[i]-c[i-1];su[i]=d>0?d:0;giu[i]=d<0?-d:0;}
  const a=rma(su,p.n),b=rma(giu,p.n);return {rsi:c.map((_,i)=>a[i]==null?null:b[i]==0?100:100-100/(1+a[i]/b[i]))};}
 function macd(K,p){const f=ema(K.c,p.veloce),s=ema(K.c,p.lenta),m=f.map((v,i)=>v==null||s[i]==null?null:v-s[i]),sg=ema(m,p.segnale);return {macd:m,segnale:sg,istogramma:m.map((v,i)=>v==null||sg[i]==null?null:v-sg[i])};}
 function boll(K,p){const m=sma(K.c,p.n),d=dev(K.c,p.n);return {media:m,alta:m.map((v,i)=>v==null?null:v+p.dev*d[i]),bassa:m.map((v,i)=>v==null?null:v-p.dev*d[i])};}
 function atr(K,p){return {atr:rma(tr(K),p.n)};}
 function canale(K,p){const a=mass(K.h,p.n),b=minn(K.l,p.n);return {massimo:a,minimo:b,centro:a.map((v,i)=>v==null?null:(v+b[i])/2)};}
 function stoc(K,p){const a=mass(K.h,p.n),b=minn(K.l,p.n),k0=K.c.map((c,i)=>a[i]==null?null:a[i]==b[i]?50:(c-b[i])/(a[i]-b[i])*100),k=sma(k0,p.k);return {k,d:sma(k,p.d)};}
 function cci(K,p){const t=tip(K),m=sma(t,p.n),o=N(t.length);for(let i=p.n-1;i<t.length;i++){if(m[i]==null)continue;let s=0;for(let j=0;j<p.n;j++)s+=Math.abs(t[i-j]-m[i]);const md=s/p.n;o[i]=md?(t[i]-m[i])/(0.015*md):0;}return {cci:o};}
 function will(K,p){const a=mass(K.h,p.n),b=minn(K.l,p.n);return {r:K.c.map((c,i)=>a[i]==null?null:a[i]==b[i]?-50:(a[i]-c)/(a[i]-b[i])*-100)};}
 function roc(K,p){return {roc:K.c.map((c,i)=>i<p.n||!K.c[i-p.n]?null:(c/K.c[i-p.n]-1)*100)};}
 function mom(K,p){return {momentum:K.c.map((c,i)=>i<p.n?null:c-K.c[i-p.n])};}
 // v9.430 DETREND (Detrended Price Oscillator, Ya 16/12/2026: "mostra i punti di forza di un'inversione"): toglie la tendenza
 //   e lascia i cicli. Media semplice di n candele; ritardo b = n/2 + 1 (intero). Formula identica a TradingView:
 //   non centrato: chiusura di oggi meno la media di b candele fa (si calcola fino all'ultima candela);
 //   centrato: chiusura di b candele fa meno la media di oggi, disegnata b candele indietro (cicli allineati al prezzo,
 //   ma le ultime b candele restano vuote perche' la media "di dopo" non esiste ancora).
 // v9.432 SINEWAVE DI EHLERS (Ya, 16/12/2026: "un indicatore di cicli, il piu' interessante"). Da J. Ehlers, "Rocket Science
 //   for Traders" (2001), stessa formula del suo codice: prezzo medio (massimo+minimo)/2 lisciato, trasformata di Hilbert
 //   per misurare il CICLO DOMINANTE (in candele) e la sua fase; Sine = seno della fase, Lead = seno della fase +45 gradi.
 //   Lettura: Lead che incrocia Sine verso l'alto = minimo di ciclo, verso il basso = massimo di ciclo.
 //   MODO TENDENZA (Ehlers): se le due onde non si incrociano da piu' di mezzo ciclo, o la fase avanza troppo piano o troppo in
 //   fretta rispetto al ciclo misurato, il mercato e' in tendenza: i segnali di ciclo non valgono (serie "tendenza" = 1).
 //   Valori: ciclo minimo e massimo cercati (Ehlers: 6 e 50 candele). Serie in piu': "ciclo" (durata in candele).
 function sinewave(K,p){const L=K.c.length,pr=K.h.map((h,i)=>(h+K.l[i])/2),Z=()=>new Array(L).fill(0),R=Math.PI/180;
  const sm=Z(),de=Z(),q1=Z(),i1=Z(),ji=Z(),jq=Z(),i2=Z(),q2=Z(),re=Z(),im=Z(),per=Z(),sp=Z();
  const sine=N(L),lead=N(L),ciclo=N(L),tend=N(L),hil=(x,i)=>0.0962*x[i]+0.5769*x[i-2]-0.5769*x[i-4]-0.0962*x[i-6];
  let ph0=0,giorni=0;
  for(let i=0;i<L;i++){per[i]=i?per[i-1]:0;sp[i]=i?sp[i-1]:0;if(i<6||pr[i]==null)continue;
   sm[i]=(4*pr[i]+3*pr[i-1]+2*pr[i-2]+pr[i-3])/10;const k=0.075*per[i-1]+0.54;
   de[i]=hil(sm,i)*k;q1[i]=hil(de,i)*k;i1[i]=de[i-3];ji[i]=hil(i1,i)*k;jq[i]=hil(q1,i)*k;
   i2[i]=0.2*(i1[i]-jq[i])+0.8*i2[i-1];q2[i]=0.2*(q1[i]+ji[i])+0.8*q2[i-1];
   re[i]=0.2*(i2[i]*i2[i-1]+q2[i]*q2[i-1])+0.8*re[i-1];im[i]=0.2*(i2[i]*q2[i-1]-q2[i]*i2[i-1])+0.8*im[i-1];
   let P=per[i-1];if(im[i]!=0&&re[i]!=0)P=360/(Math.atan(im[i]/re[i])/R);
   if(per[i-1]>0)P=Math.min(1.5*per[i-1],Math.max(0.67*per[i-1],P));P=Math.min(p.max,Math.max(p.min,P));
   per[i]=0.2*P+0.8*per[i-1];sp[i]=0.33*per[i]+0.67*sp[i-1];
   const dc=Math.round(sp[i]);if(i<dc+6||i<40)continue;    // prima di 40 candele il ciclo non e' ancora stabile
   let rp=0,ip=0;for(let c=0;c<dc;c++){rp+=Math.sin(R*360*c/dc)*sm[i-c];ip+=Math.cos(R*360*c/dc)*sm[i-c];}
   let ph=Math.abs(ip)>0?Math.atan(rp/ip)/R:0;if(Math.abs(ip)<=0.001)ph+=90*Math.sign(rp);
   ph+=90+360/sp[i];if(ip<0)ph+=180;if(ph>315)ph-=360;
   sine[i]=Math.sin(ph*R);lead[i]=Math.sin((ph+45)*R);ciclo[i]=sp[i];
   // modo tendenza di Ehlers
   let t=1;giorni++;const inc=sine[i-1]!=null&&lead[i-1]!=null&&((lead[i]>sine[i])!=(lead[i-1]>sine[i-1]));if(inc){giorni=0;t=0;}
   if(giorni<0.5*sp[i])t=0;const dph=ph-ph0;if(dph>0.67*360/sp[i]&&dph<1.5*360/sp[i])t=0;ph0=ph;tend[i]=t;}
  return {sine,lead,ciclo,tendenza:tend};}
 function dpo(K,p){const c=K.c,m=sma(c,p.n),b=Math.floor(p.n/2)+1,o=N(c.length);
  if(p.centrato=="sì"){for(let i=b;i<c.length;i++)if(m[i]!=null&&c[i-b]!=null)o[i-b]=c[i-b]-m[i];}
  else for(let i=b;i<c.length;i++)if(m[i-b]!=null&&c[i]!=null)o[i]=c[i]-m[i-b];
  return {dpo:o};}
 function adx(K,p){const n=K.c.length,pd=N(n),md=N(n),t=tr(K);for(let i=1;i<n;i++){const u=K.h[i]-K.h[i-1],d=K.l[i-1]-K.l[i];pd[i]=u>d&&u>0?u:0;md[i]=d>u&&d>0?d:0;}
  const a=rma(t.map((v,i)=>i?v:null),p.n),P=rma(pd,p.n),M=rma(md,p.n),dp=P.map((v,i)=>v==null||!a[i]?null:v/a[i]*100),dm=M.map((v,i)=>v==null||!a[i]?null:v/a[i]*100);
  const dx=dp.map((v,i)=>v==null?null:v+dm[i]?Math.abs(v-dm[i])/(v+dm[i])*100:0);return {adx:rma(dx,p.n),piu:dp,meno:dm};}
 function kelt(K,p){const m=ema(K.c,p.n),a=rma(tr(K),p.n);return {media:m,alta:m.map((v,i)=>v==null||a[i]==null?null:v+p.mult*a[i]),bassa:m.map((v,i)=>v==null||a[i]==null?null:v-p.mult*a[i])};}
 function supert(K,p){const a=rma(tr(K),p.n),n=K.c.length,o=N(n),ver=N(n);let su=null,giu=null,dir=1;
  for(let i=0;i<n;i++){if(a[i]==null)continue;const mid=(K.h[i]+K.l[i])/2,b1=mid+p.mult*a[i],b2=mid-p.mult*a[i];
   su=su==null||b1<su||K.c[i-1]>su?b1:su;giu=giu==null||b2>giu||K.c[i-1]<giu?b2:giu;
   if(K.c[i]>su)dir=1;else if(K.c[i]<giu)dir=-1;o[i]=dir>0?giu:su;ver[i]=dir;}
  return {supertrend:o,verso:ver};}
 function sar(K,p){const n=K.c.length,o=N(n);if(n<2)return {sar:o};let su=K.c[1]>=K.c[0],ep=su?K.h[0]:K.l[0],s=su?K.l[0]:K.h[0],af=p.passo;
  for(let i=1;i<n;i++){s=s+af*(ep-s);if(su){s=Math.min(s,K.l[i-1],i>1?K.l[i-2]:K.l[i-1]);if(K.l[i]<s){su=false;s=ep;ep=K.l[i];af=p.passo;}else if(K.h[i]>ep){ep=K.h[i];af=Math.min(p.max,af+p.passo);}}
   else{s=Math.max(s,K.h[i-1],i>1?K.h[i-2]:K.h[i-1]);if(K.h[i]>s){su=true;s=ep;ep=K.h[i];af=p.passo;}else if(K.l[i]<ep){ep=K.l[i];af=Math.min(p.max,af+p.passo);}}o[i]=s;}
  return {sar:o};}
 function ichi(K,p){const mz=n=>{const a=mass(K.h,n),b=minn(K.l,n);return a.map((v,i)=>v==null?null:(v+b[i])/2);};const te=mz(p.tenkan),ki=mz(p.kijun),sb=mz(p.senkou);
  return {tenkan:te,kijun:ki,spanA:te.map((v,i)=>v==null||ki[i]==null?null:(v+ki[i])/2),spanB:sb,avanti:p.kijun};}     // le due "span" si disegnano spostate avanti di `avanti` candele
 function obv(K){let s=0;return {obv:K.c.map((c,i)=>{const v=K.v[i]||0;if(i)s+=c>K.c[i-1]?v:c<K.c[i-1]?-v:0;return s;})};}   // volume mancante = 0
 function mfi(K,p){const t=tip(K),n=t.length,o=N(n);for(let i=p.n;i<n;i++){let a=0,b=0;for(let j=0;j<p.n;j++){const k=i-j,f=t[k]*(K.v[k]||0);if(t[k]>t[k-1])a+=f;else if(t[k]<t[k-1])b+=f;}o[i]=b==0?100:100-100/(1+a/b);}return {mfi:o};}
 function volm(K,p){return {volume:K.v.slice(),media:sma(K.v,p.n)};}
 // VWAP: da = indice della candela di partenza (ancorato); sess = indici in cui inizia una nuova sessione (di sessione)
 // v9.396 (Ya: "come TradingView") bande del VWAP = VWAP +/- k deviazioni standard pesate per il volume (k = 0: niente bande)
 function vwap(K,p){const n=K.c.length,o=N(n),al=N(n),ba=N(n),t=tip(K),ini=new Set(p.sess||[]),m=+p.bande||0;let a=0,b=0,q=0;
  for(let i=Math.max(0,p.da||0);i<n;i++){if(ini.has(i)){a=0;b=0;q=0;}const v=K.v[i]||0;a+=t[i]*v;b+=v;q+=t[i]*t[i]*v;o[i]=b?a/b:null;
   if(b&&m>0){const sd=Math.sqrt(Math.max(0,q/b-o[i]*o[i]));al[i]=o[i]+m*sd;ba[i]=o[i]-m*sd;}}
  return {vwap:o,alta:al,bassa:ba};}
 const P=(k,nome,def,min,max,passo)=>({k,nome,def,min,max,passo:passo||1});
 // ===== v9.478 INDICATORI EDGEVALOR SU BITCOIN (on-chain), Ya 19/12/2026: "indicatori fatti in casa, sotto al prezzo come l'RSI" =====
 // DATI: D.onchain della pagina (cot_radar/onchain.py): md = MVRV di ogni giorno dal 2011 (x 1000), pr = ultimo prezzo realizzato.
 // REGOLA DEL PREZZO VERO: per i giorni gia' chiusi vale l'MVRV on-chain del giorno; per la candela di oggi (che la fonte
 //   on-chain non ha ancora) MVRV = chiusura della candela / prezzo realizzato, quindi segue il prezzo in tempo reale.
 // CANDELA -> GIORNO: una candela giornaliera vale il suo giorno; una settimanale o mensile vale il suo ultimo giorno;
 //   le candele dentro la giornata prendono il valore del loro giorno (media e conteggi restano sempre in GIORNI).
 // DEBUG (F12): EB_IND.calcola("mvrvmom",{t:[...],c:[...]},{n:365}); nei test i dati si passano con EB_IND.onchain(dati).
 let OC=null,DL=null,ST=null,RK=null;const GG=864e5;
 function ocDati(){if(OC)return OC;try{return (typeof D!="undefined"&&D&&D.onchain)||null;}catch(_){return null;}}
 // serie giornaliera completa (ufficiale + giorni non ancora chiusi ricavati dalle candele) e giorno di ogni candela
 function mvrvBase(K){const O=ocDati();if(!O||!O.md||!O.md.v||!O.md.v.length||!K.t)return null;
  const g0=Math.floor(Date.parse(O.md.dal+"T00:00:00Z")/GG),nU=O.md.v.length,n=K.c.length,rp=+O.pr||(O.prezzo&&O.mvrv?O.prezzo/O.mvrv:0);
  const gi=new Array(n),passo=n>1?Math.min(31,Math.max(1,Math.floor(K.t[n-1]/GG)-Math.floor(K.t[n-2]/GG))):1;
  for(let i=0;i<n;i++){const a=Math.floor(K.t[i]/GG)-g0,b=i<n-1?Math.floor(K.t[i+1]/GG)-g0-1:a+passo-1;gi[i]=Math.max(a,b);}
  const fine=Math.max(nU-1,n?gi[n-1]:0),G=new Array(fine+1);
  for(let d=0;d<nU;d++)G[d]=O.md.v[d]/1000;
  if(rp>0)for(let i=0;i<n;i++)if(gi[i]>=nU)G[gi[i]]=K.c[i]/rp;
  for(let d=nU;d<=fine;d++)if(G[d]==null)G[d]=G[d-1];
  // valore di ogni candela: ufficiale se il giorno e' chiuso, altrimenti chiusura / prezzo realizzato
  const mv=N(n);for(let i=0;i<n;i++){const d=gi[i];if(d<0)continue;mv[i]=d<nU?G[d]:(rp>0?K.c[i]/rp:G[d]);}
  return {G,gi,mv,nU,O,rp};}
 // v9.481 PREZZO REALIZZATO E FASCE (sul prezzo): prezzo medio pagato dalla rete (md.r, un valore al giorno) e le due
 //   fasce di valutazione = prezzo realizzato x soglia dell'MVRV (2,4 "caro" e 3,5 "molto caro", regolabili).
 //   Il prezzo sotto la linea verde vuol dire MVRV sotto 1. I giorni non ancora chiusi usano l'ultimo valore.
 function rpbande(K,p){const b=mvrvBase(K);if(!b||!b.O.md.r)return null;const {gi,nU,O}=b,R=O.md.r,n=K.c.length,re=N(n),ca=N(n),mc=N(n);
  for(let i=0;i<n;i++){const d=gi[i];if(d<0)continue;const v=d<nU?R[d]:(b.rp||R[nU-1]);if(!(v>0))continue;re[i]=v;ca[i]=v*p.a;mc[i]=v*p.b;}
  return {realizzato:re,caro:ca,moltocaro:mc};}
 // v9.482 BITCOIN E DOLLARO: variazione % del dollaro (DL = {g: date delle sedute, v: valore}, dato dal grafico con
 //   EB_IND.dollaro) nelle ultime p.n sedute, per ogni candela: vale l'ultima seduta del dollaro fino al giorno della candela.
 function btcusd(K,p){if(!DL||!DL.g||!K.t)return null;const n=K.c.length,o=N(n),G=DL.g,V=DL.v;let j=-1;
  for(let i=0;i<n;i++){const g=new Date(K.t[i]).toISOString().slice(0,10);while(j+1<G.length&&G[j+1]<=g)j++;if(j>=p.n)o[i]=(V[j]/V[j-p.n]-1)*100;}
  return {dollaro:o};}
 // v9.483 STRATEGY (MicroStrategy): ST = {p: [[data, BTC posseduti, prezzo medio di carico]]} dalle dichiarazioni 8-K
 //   alla SEC (cot_radar/strategy_btc.py), dato dal grafico con EB_IND.strategy. Ogni candela vale fino al suo ultimo
 //   giorno: prezzo medio = ultimo dichiarato entro quel giorno; acquisti = BTC in piu' rispetto alla candela prima
 //   (negativo = vendita). Prima della prima dichiarazione: vuoto. Solo contesto: gli acquisti non hanno anticipato il prezzo.
 function strBase(K){if(!ST||!ST.p||!ST.p.length||!K.t)return null;const n=K.c.length,P=ST.p,fin=new Array(n);
  for(let i=0;i<n;i++)fin[i]=i<n-1?new Date(K.t[i+1]-GG).toISOString().slice(0,10):"9999-12-31";
  const pos=N(n),co=N(n);let j=-1;
  for(let i=0;i<n;i++){while(j+1<P.length&&P[j+1][0]<=fin[i])j++;if(j>=0){pos[i]=P[j][1];co[i]=P[j][2]||null;}}
  return {pos,co,n};}
 function strcosto(K){const b=strBase(K);if(!b)return null;return {costo:b.co};}
 function stracq(K){const b=strBase(K);if(!b)return null;const o=N(b.n);
  for(let i=0;i<b.n;i++)if(b.pos[i]!=null)o[i]=i>0&&b.pos[i-1]!=null?b.pos[i]-b.pos[i-1]:0;
  return {istogramma:o,posseduti:b.pos};}
 // v9.503 SHARPE, SORTINO E CALMAR A 1 ANNO (Ya, 20/12/2026: grafico di Checkonchain, "affidabile e preciso"):
 //   valori giornalieri calcolati sul server (cot_radar/btc_rischio.py, contro il Treasury USA a 10 anni) e dati dal
 //   grafico con EB_IND.rischio. Ogni candela prende il valore del suo ultimo giorno (settimanale = venerdi'/domenica).
 function rischio(K){if(!RK||!RK.d||!RK.d.length||!K.t)return null;const n=K.c.length,P=RK.d,sh=N(n),so=N(n),ca=N(n);let j=-1;
  for(let i=0;i<n;i++){const fin=i<n-1?new Date(K.t[i+1]-GG).toISOString().slice(0,10):"9999-12-31";
   while(j+1<P.length&&P[j+1][0]<=fin)j++;if(j>=0&&P[j][0]>=new Date(K.t[i]-7*GG).toISOString().slice(0,10)){sh[i]=P[j][1];so[i]=P[j][2];ca[i]=P[j][3];}}
  return {sharpe:sh,sortino:so,calmar:ca};}
 // v9.481 PUELL MULTIPLE (minatori): ricavi del giorno dalle nuove monete / media degli ultimi 365 giorni (md.p x 1000).
 //   Basso = i minatori incassano molto meno del solito. I giorni non ancora chiusi ripetono l'ultimo valore.
 function puell(K){const b=mvrvBase(K);if(!b||!b.O.md.p)return null;const {gi,nU,O}=b,P=O.md.p,n=K.c.length,o=N(n);let ult=null;
  for(let d=nU-1;d>=0&&ult==null;d--)if(P[d]>0)ult=P[d]/1000;
  for(let i=0;i<n;i++){const d=gi[i];if(d<0)continue;const v=d<nU?(P[d]>0?P[d]/1000:null):ult;if(v!=null)o[i]=v;}
  return {puell:o};}
 // MVRV Momentum: MVRV, la sua media a n giorni e la differenza (istogramma: sopra la media verde, sotto rosso)
 function mvrvmom(K,p){const b=mvrvBase(K);if(!b)return null;const {G,gi,mv}=b,n=K.c.length,M=N(G.length);let s=0;
  for(let d=0;d<G.length;d++){s+=G[d];if(d>=p.n)s-=G[d-p.n];if(d>=p.n-1)M[d]=s/p.n;}
  const media=N(n),isto=N(n);for(let i=0;i<n;i++){const d=gi[i];if(d<0||mv[i]==null||M[d]==null)continue;media[i]=M[d];isto[i]=mv[i]-M[d];}
  return {mvrv:mv,media,istogramma:isto};}
 // MVRV Giorni consecutivi: da quanti giorni di fila l'MVRV e' sopra ciascuna delle tre soglie
 function mvrvgg(K,p){const b=mvrvBase(K);if(!b)return null;const {G,gi,mv,nU}=b,n=K.c.length,o={};
  [["sopra1",p.a],["sopra2",p.b],["sopra3",p.c]].forEach(([k,t])=>{const C=new Array(G.length);let c=0;for(let d=0;d<G.length;d++){c=G[d]>t?c+1:0;C[d]=c;}
   const r=N(n);for(let i=0;i<n;i++){const d=gi[i];if(d<0||mv[i]==null)continue;r[i]=d<nU?C[d]:(mv[i]>t?(d>0?C[d-1]:0)+1:0);}o[k]=r;});
  return o;}
 /* v9.533 BOX DI DARVAS (Ya, 21/12/2026: "ricostruiscilo attentamente, formule precise e su misura"). Regole del libro
    "How I Made Money Using the Nicolas Darvas System", tradotte una per una:
    - ALTO del box: un massimo che non viene superato nelle `conf` sedute successive (libro: 3);
    - FONDO del box: dopo l'alto, il minimo piu' basso che non viene rotto nelle `conf` sedute successive (3);
      il box e' CONFERMATO quando anche il fondo e' confermato; se prima il prezzo supera l'alto, si ricomincia;
    - il box vive finche' il prezzo non ne esce: sopra l'alto = ROTTURA (esito "su"), sotto il fondo = esito "giu";
      solo dopo si cerca il box successivo (niente box dentro il box);
    - ACQUISTO (ordine stop appena sopra l'alto): solo se il box e' alto al massimo `alt` % (libro: 10%), si e' formato
      in almeno `dur` sedute ("almeno tre settimane": 15) e, con "solo ai massimi" = si', se l'alto e' il massimo delle
      ultime 252 candele ("compra ai massimi, mai un titolo che scende"). Prezzo: apertura se gia' sopra, se no l'alto;
    - STOP: subito sotto il fondo del box di acquisto; sale sul fondo di ogni NUOVO box piu' alto confermato durante la
      posizione; mai piu' di `perd` % di perdita dall'acquisto (terzo libro: 10%) e mai piu' di `picco` % sotto la
      chiusura piu' alta raggiunta (terzo libro: 20%). Uscita al tocco dello stop (apertura se il prezzo apre gia' sotto).
    Restituisce: alto/fondo (livelli del box in corso candela per candela), stop (stop della posizione aperta),
    box = [{a: candela dell'alto, k: conferma, b: fine (o ultima), t: alto, f: fondo, e: "su"|"giu"|"", ok: valido
    per l'acquisto, m: alto = massimo a 52 settimane}], op = [{i: candela d'acquisto, px, u: candela d'uscita (null = aperta), pu, r: risultato %}]. */
 /* v9.608 SALTI DI APERTURA (azioni, candele giornaliere). Salto = apertura lontana almeno `min` % dalla chiusura del giorno prima;
    si chiude quando il prezzo torna a quella chiusura (anche il giorno stesso). Per un salto ancora aperto la tabella SALTI_P
    dice quante volte su 100 si e' chiuso nelle 20 sedute dopo: dipende dalla direzione, da quante sedute e' aperto (riga:
    1-2, 3-5, 6-10, 11-20, 21-40) e da quanto e' grande rispetto al movimento giornaliero del titolo nelle 60 sedute prima
    (colonna: sotto 1,5 volte, 1,5-3, 3-5, oltre 5). Studio: studi/studio_salti_apertura.py, 440.207 salti su 1.934 titoli,
    stessi valori (pochi punti di differenza) fino al 2018 e dal 2019. Oltre 40 sedute il salto non si mostra piu'.
    Restituisce: livello (chiusura da raggiungere del salto aperto piu' recente) e salti = [{i, u: seduta di chiusura o null,
    liv, ap, s: salto %, z, p: volte su 100 o null}]. DEBUG: EB_IND.calcola("salti",{o,h,l,c},{min:2}).salti */
 const SALTI_P={su:[72,61,42,24,58,50,36,20,46,41,30,18,35,32,25,17,23,23,18,12],giu:[79,69,52,28,67,58,45,25,56,49,40,21,45,41,33,18,35,32,26,17]};
 function salti(K,p){const n=K.c.length,O=K.o||K.c,C=K.c,H=K.h,Lo=K.l,out=[],liv=N(n),mn=(p.min||2)/100;
  for(let i=61;i<n;i++){if(!(C[i-1]>0)||O[i]==null)continue;const s=O[i]/C[i-1]-1;if(Math.abs(s)<mn||Math.abs(s)>.6)continue;
   let m=0,q=0;for(let j=i-60;j<i;j++){const x=Math.log(C[j]/C[j-1]);m+=x;q+=x*x;}const v=Math.sqrt(Math.max(0,q/60-(m/60)**2));if(!(v>.003))continue;
   let u=null;for(let j=i;j<n;j++)if(s>0?Lo[j]<=C[i-1]:H[j]>=C[i-1]){u=j;break;}
   const z=Math.abs(s)/v,g=n-i;let pr=null;   // g = sedute passate, compresa quella del salto
   if(u==null&&g<=40){const riga=g<3?0:g<6?1:g<11?2:g<21?3:4,col=z<1.5?0:z<3?1:z<5?2:3;pr=SALTI_P[s>0?"su":"giu"][riga*4+col];}
   out.push({i,u,liv:C[i-1],ap:O[i],s:s*100,z,p:pr});}
  const a=out.filter(x=>x.p!=null).pop();if(a)for(let j=a.i;j<n;j++)liv[j]=a.liv;return {livello:liv,salti:out};}
 function darvas(K,p){const n=K.c.length,H=K.h,Lo=K.l,C=K.c,O=K.o||K.c,cf=Math.max(2,Math.round(p.conf||3)),alt=(p.alt||10)/100,dur=Math.max(1,Math.round(p.dur||15)),
   soloMax=p.mass!="no",perd=(p.perd||10)/100,pic=(p.picco||20)/100,alto=N(n),fondo=N(n),stop=N(n),box=[],op=[],mx=mass(H,252);
  let st=0,top=null,ti=-1,bot=null,bi=-1,cur=null,pos=null;
  const valido=(bx,i)=>bx.t/bx.f-1<=alt&&(i-bx.a)>=dur&&(!soloMax||(i>=252&&mx[i-1]!=null&&bx.t>=mx[i-1]*0.999));
  for(let i=0;i<n;i++){
   // 1) posizione aperta: stop toccato? (prima di tutto: lo stop vale dall'apertura)
   if(pos&&Lo[i]<=pos.s){const pu=Math.min(O[i],pos.s);pos.op.u=i;pos.op.pu=pu;pos.op.r=(pu/pos.op.px-1)*100;pos=null;}
   // 2) box in corso: esce sopra (rottura) o sotto
   if(cur){if(H[i]>cur.t){cur.e="su";cur.b=i;
     if(!pos&&cur.ok_i(i)){const px=Math.max(O[i],cur.t);const o={i,px,u:null,pu:null,r:null,f:cur.f};op.push(o);
      pos={op:o,s:Math.max(cur.f*0.999,px*(1-perd)),t:cur.t,pk:Math.max(px,C[i])};if(Lo[i]<=pos.s&&C[i]<pos.s){o.u=i;o.pu=pos.s;o.r=(pos.s/px-1)*100;pos=null;}}
     cur=null;st=0;top=H[i];ti=i;}
    else if(Lo[i]<cur.f){cur.e="giu";cur.b=i;cur=null;st=0;top=H[i];ti=i;}
    else{alto[i]=cur.t;fondo[i]=cur.f;}}
   // 3) ricerca del box successivo (solo quando non ce n'e' uno in corso)
   else if(st==0){if(top==null||H[i]>top){top=H[i];ti=i;}else if(i-ti>=cf){let m=Infinity,mi=-1;for(let j=ti+1;j<=i;j++)if(Lo[j]<m){m=Lo[j];mi=j;}st=1;bot=m;bi=mi;}}
   else{if(H[i]>top){st=0;top=H[i];ti=i;}else if(Lo[i]<bot){bot=Lo[i];bi=i;}
    else if(i-bi>=cf){const bx={a:ti,k:i,b:i,t:top,f:bot,e:"",ok:false,m:ti>=251&&mx[ti]!=null&&top>=mx[ti]*0.999};bx.ok_i=j=>valido(bx,j);box.push(bx);cur=bx;alto[i]=top;fondo[i]=bot;
     // nuovo box piu' alto durante la posizione: lo stop sale sul suo fondo
     if(pos&&bx.t>pos.t&&bot*0.999>pos.s){pos.s=bot*0.999;pos.t=bx.t;}
     top=null;}}
   if(pos){pos.pk=Math.max(pos.pk,C[i]);pos.s=Math.max(pos.s,pos.pk*(1-pic));stop[i]=pos.s;}
   if(cur)cur.b=i;}
  box.forEach(b=>{b.ok=valido(b,b.e=="su"?b.b:Math.min(n-1,b.b));delete b.ok_i;});
  return {alto,fondo,stop,box,op};}
 /* v9.537 STOCHASTIC RSI di Tom Basso ("The All-Weather Trader", cap. "Noise in the markets"; Ya, 20/12/2026).
    k = posizione dell'RSI(n) tra minimo e massimo dell'RSI nelle ultime n candele, da 0 a 100.
    Segnali del libro, SOLO quando il prezzo e' dentro la fascia di rumore (media esponenziale fn +- 2 ATR fn):
    k sotto "basso" e la candela dopo supera il massimo -> acquisto (sig = 1 sulla candela d'ingresso, px = max(apertura,
    massimo di ieri)); k sopra "alto" e la candela dopo rompe il minimo -> vendita (sig = -1). Stessa regola dello studio
    (cartella libri, basso2.py) da cui escono i numeri della (i). */
 function srsi(K,p){const n=Math.max(2,Math.round(p.n||21)),fn=Math.max(5,Math.round(p.fascia||50)),r=rsi(K,{n}).rsi,len=K.c.length,k=N(len),sig=N(len),px=N(len);
  for(let i=n;i<len;i++){let lo=Infinity,hi=-Infinity,ok=true;for(let j=i-n+1;j<=i;j++){if(r[j]==null){ok=false;break;}lo=Math.min(lo,r[j]);hi=Math.max(hi,r[j]);}
   if(ok)k[i]=hi>lo?(r[i]-lo)/(hi-lo)*100:50;}
  const f=kelt(K,{n:fn,mult:2}),O=K.o||K.c;
  for(let i=0;i+1<len;i++){if(k[i]==null||f.alta[i]==null)continue;const dentro=K.c[i]>=f.bassa[i]&&K.c[i]<=f.alta[i];if(!dentro)continue;
   if(k[i]<p.basso&&K.h[i+1]>K.h[i]){sig[i+1]=1;px[i+1]=Math.max(O[i+1],K.h[i]);}
   else if(k[i]>p.alto&&K.l[i+1]<K.l[i]){sig[i+1]=-1;px[i+1]=Math.min(O[i+1],K.l[i]);}}
  return {k,sig,px};}
 const catalogo=[
  {id:"mm",nome:"Media mobile",cat:"Tendenza",dove:"prezzo",multi:true,par:[P("n","Periodo",50,2,400),{k:"tipo",nome:"Tipo",def:"semplice",scelte:["semplice","esponenziale","ponderata"]}],linee:["media"],f:(K,p)=>({media:(MED[p.tipo]||sma)(K.c,p.n)})},
  {id:"canale",nome:"Canale massimi e minimi",cat:"Tendenza",dove:"prezzo",par:[P("n","Periodo",55,5,300)],linee:["massimo","minimo","centro"],f:canale},
  {id:"macd",nome:"MACD",cat:"Tendenza",dove:"sotto",par:[P("veloce","Media veloce",12,2,100),P("lenta","Media lenta",26,3,200),P("segnale","Segnale",9,2,50)],linee:["macd","segnale","istogramma"],f:macd},
  {id:"adx",nome:"ADX",cat:"Tendenza",dove:"sotto",par:[P("n","Periodo",14,5,60)],linee:["adx","piu","meno"],f:adx},
  {id:"supertrend",nome:"Supertrend",cat:"Tendenza",dove:"prezzo",par:[P("n","Periodo ATR",10,5,60),P("mult","Moltiplicatore",3,1,6,0.5)],linee:["supertrend"],f:supert},
  {id:"sar",nome:"Parabolic SAR",cat:"Tendenza",dove:"prezzo",par:[P("passo","Passo",0.02,0.005,0.1,0.005),P("max","Massimo",0.2,0.05,0.5,0.05)],linee:["sar"],f:sar},
  {id:"ichimoku",nome:"Ichimoku",cat:"Tendenza",dove:"prezzo",par:[P("tenkan","Tenkan",9,3,60),P("kijun","Kijun",26,5,120),P("senkou","Senkou B",52,10,240)],linee:["tenkan","kijun","spanA","spanB"],f:ichi},
  {id:"rsi",nome:"RSI",cat:"Oscillatori",dove:"sotto",par:[P("n","Periodo",14,2,100),P("basso","Ipervenduto sotto",30,5,45),P("alto","Ipercomprato sopra",70,55,95)],linee:["rsi"],f:rsi},
  {id:"stochrsi",nome:"Stochastic RSI (Basso)",cat:"Oscillatori",dove:"sotto",par:[P("n","Periodo",21,5,60),P("basso","Ipervenduto sotto",20,5,45),P("alto","Ipercomprato sopra",80,55,95),P("fascia","Fascia di rumore (candele)",50,10,200)],linee:["k"],f:srsi},
  {id:"stocastico",nome:"Stocastico",cat:"Oscillatori",dove:"sotto",par:[P("n","Periodo",14,3,100),P("k","Media %K",3,1,20),P("d","Media %D",3,1,20)],linee:["k","d"],f:stoc},
  {id:"cci",nome:"CCI",cat:"Oscillatori",dove:"sotto",par:[P("n","Periodo",20,5,100)],linee:["cci"],f:cci},
  {id:"williams",nome:"Williams %R",cat:"Oscillatori",dove:"sotto",par:[P("n","Periodo",14,3,100)],linee:["r"],f:will},
  {id:"roc",nome:"ROC (variazione %)",cat:"Oscillatori",dove:"sotto",par:[P("n","Periodo",12,1,250)],linee:["roc"],f:roc},
  {id:"momentum",nome:"Momentum",cat:"Oscillatori",dove:"sotto",par:[P("n","Periodo",10,1,250)],linee:["momentum"],f:mom},
  {id:"sinewave",nome:"Sinewave di Ehlers (cicli)",cat:"Oscillatori",dove:"sotto",par:[P("min","Ciclo minimo (candele)",6,4,20),P("max","Ciclo massimo (candele)",50,20,100)],linee:["sine","lead"],f:sinewave},
  {id:"dpo",nome:"Detrend (DPO)",cat:"Oscillatori",dove:"sotto",par:[P("n","Periodo",21,4,200),{k:"centrato",nome:"Centrato",def:"no",scelte:["no","sì"]}],linee:["dpo"],f:dpo},
  {id:"bollinger",nome:"Bande di Bollinger",cat:"Volatilità",dove:"prezzo",par:[P("n","Periodo",20,5,200),P("dev","Deviazioni",2,0.5,4,0.5)],linee:["media","alta","bassa"],f:boll},
  {id:"darvas",nome:"Box di Darvas",cat:"Tendenza",dove:"prezzo",par:[P("conf","Conferma (sedute)",3,2,6),P("alt","Altezza massima del box %",10,2,40,0.5),P("dur","Durata minima (sedute)",15,3,60),{k:"mass",nome:"Solo ai massimi a 52 settimane",def:"sì",scelte:["sì","no"]},P("perd","Perdita massima %",10,2,30,0.5),P("picco","Massimo dal picco %",20,5,50,1)],linee:["alto","fondo","stop"],f:darvas},
  {id:"salti",nome:"Salti di apertura",cat:"Tendenza",dove:"prezzo",azioni:true,par:[P("min","Salto minimo %",2,1,10,0.5)],linee:["livello"],f:salti},
  {id:"keltner",nome:"Canale di Keltner",cat:"Volatilità",dove:"prezzo",par:[P("n","Periodo",20,5,200),P("mult","Moltiplicatore ATR",2,0.5,5,0.5)],linee:["media","alta","bassa"],f:kelt},
  {id:"atr",nome:"ATR",cat:"Volatilità",dove:"sotto",par:[P("n","Periodo",14,2,100)],linee:["atr"],f:atr},
  {id:"volume",nome:"Volume",cat:"Volume",dove:"sotto",vol:true,par:[P("n","Media",20,2,200)],linee:["volume","media"],f:volm},
  {id:"obv",nome:"OBV",cat:"Volume",dove:"sotto",vol:true,par:[],linee:["obv"],f:obv},
  {id:"mfi",nome:"Money Flow Index",cat:"Volume",dove:"sotto",vol:true,par:[P("n","Periodo",14,2,100)],linee:["mfi"],f:mfi},
  {id:"vwap",nome:"VWAP ancorato",cat:"Volume",dove:"prezzo",vol:true,par:[{k:"ancora",nome:"Ancorato a",def:"inizio anno",scelte:["inizio anno","ultimi conti","massimo a 52 settimane","minimo a 52 settimane","inizio grafico"]},P("bande","Bande (deviazioni, 0 = nessuna)",1,0,3,0.5)],linee:["vwap","alta","bassa"],f:vwap},
  {id:"vwaps",nome:"VWAP di sessione",cat:"Volume",dove:"prezzo",vol:true,intraday:true,par:[P("bande","Bande (deviazioni, 0 = nessuna)",1,0,3,0.5)],linee:["vwap","alta","bassa"],f:vwap},
  // v9.396 PROFILO DEI VOLUMI DI SESSIONE (fisso, una seduta per volta): il disegno e' in 13c_candele.js (svpSVG);
  //   qui solo il catalogo e i valori. Senza volume pesa il tempo passato a ogni prezzo, come TradingView.
  {id:"svp",nome:"Profilo dei volumi di sessione",cat:"Volume",dove:"prezzo",intraday:true,par:[P("righe","Righe",24,6,100),P("va","Area di valore %",70,50,95,5)],linee:["poc"],f:K=>({poc:N(K.c.length)})},
  // v9.478 indicatori EdgeValor validi solo sul grafico di Bitcoin (btc:true): fuori da Bitcoin non compaiono nell'elenco
  {id:"mvrvmom",nome:"MVRV Momentum",cat:"Bitcoin on-chain",dove:"sotto",btc:true,par:[P("n","Media (giorni)",365,90,730)],linee:["mvrv","media","istogramma"],f:mvrvmom},
  {id:"mvrvgg",nome:"MVRV Giorni consecutivi",cat:"Bitcoin on-chain",dove:"sotto",btc:true,par:[P("a","Prima soglia",1,0.5,2,0.1),P("b","Seconda soglia",2,1,4,0.1),P("c","Terza soglia",2.8,1.5,8,0.1)],linee:["sopra1","sopra2","sopra3"],f:mvrvgg},
  {id:"rpbande",nome:"Prezzo realizzato e fasce",cat:"Bitcoin on-chain",dove:"prezzo",btc:true,par:[P("a","Fascia cara (MVRV)",2.4,1.5,4,0.1),P("b","Fascia molto cara (MVRV)",3.5,2,8,0.1)],linee:["realizzato","caro","moltocaro"],f:rpbande},
  {id:"puell",nome:"Puell Multiple (minatori)",cat:"Bitcoin on-chain",dove:"sotto",btc:true,par:[P("basso","Zona bassa sotto",0.5,0.2,1,0.1),P("alto","Zona alta sopra",4,2,10,0.5)],linee:["puell"],f:puell},
  {id:"btcusd",nome:"Bitcoin e dollaro",cat:"Bitcoin on-chain",dove:"sotto",btc:true,par:[P("n","Sedute",60,20,250),P("s","Calo deciso oltre (%)",3,1,8,0.5)],linee:["dollaro"],f:btcusd},
  {id:"strcosto",nome:"Prezzo medio di Strategy",cat:"Bitcoin on-chain",dove:"prezzo",btc:true,par:[],linee:["costo"],f:strcosto},
  {id:"stracq",nome:"Strategy: acquisti di Bitcoin",cat:"Bitcoin on-chain",dove:"sotto",btc:true,par:[],linee:["istogramma"],f:stracq},
  {id:"rischio",nome:"Sharpe, Sortino e Calmar (1 anno)",cat:"Bitcoin on-chain",dove:"sotto",btc:true,par:[],linee:["sharpe","sortino","calmar"],f:rischio}];
 const per=Object.fromEntries(catalogo.map(x=>[x.id,x]));
 // valori di un indicatore: quelli scelti, riportati dentro i limiti; mancanti o non validi = predefiniti
 function valori(id,v){const d=per[id],o={};if(!d)return o;for(const p of d.par){let x=v&&v[p.k];
   if(p.scelte)o[p.k]=p.scelte.includes(x)?x:p.def;else{x=typeof x=="number"&&isFinite(x)?x:p.def;o[p.k]=Math.min(p.max,Math.max(p.min,x));}}
  if(d.tuo){o.f=String(v&&v.f||"").slice(0,900);o.n=String(v&&v.n||"").replace(/[<>"]/g,"").slice(0,48);if(v&&v.d)o.d=String(v.d).replace(/[<>]/g,"").slice(0,300);}   // v9.700 indicatore creato dall'utente: formula del laboratorio, nome, spiegazione
  if(v){if(v.da!=null)o.da=v.da;if(v.sess)o.sess=v.sess;}return o;}
 function calcola(id,K,v){const d=per[id];if(!d||!K||!K.c||!K.c.length)return null;if(d.vol&&!(K.v&&K.v.some(x=>x>0)))return null;
  if(d.btc&&!ocDati())return null;   // senza volume vero l'indicatore non si calcola
  try{return d.f(K,valori(id,v));}catch(e){console.error("[EdgeValor] indicatore "+id+":",e);return null;}}
 return {catalogo,per,valori,calcola,onchain:x=>{OC=x||null;},dollaro:x=>{DL=x||null;},strategy:x=>{ST=x||null;},rischio:x=>{RK=x||null;}};
})();
if(typeof module!="undefined")module.exports=EB_IND;
