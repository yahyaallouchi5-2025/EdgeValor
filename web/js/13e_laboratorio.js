/* ---------- 13e_laboratorio.js - v9.700 LABORATORIO DEGLI INDICATORI: formule scritte dall'utente (o dall'Agente) ----------
   PERCHE' (Ya, 30/12/2026): "creare indicatori personalizzati parlando con l'agente dove glieli include sul grafico... non solo quelli
   semplici, auto adattamento... tutte le possibili e immaginabili combinazioni".
   COSA E': un piccolo linguaggio di formule, chiuso e sicuro. Il testo si legge carattere per carattere e diventa un albero di calcolo:
     nessun pezzo di JavaScript viene mai eseguito, quindi una formula non puo' leggere dati, uscire dalla pagina o romperla.
   COME SI SCRIVE:  linea=ema(c,20); linea2=ema(c,50); isto=linea-linea2; compra=su(linea,linea2); vendi=giu(linea,linea2)
     serie    o h l c v (apertura, massimo, minimo, chiusura, volume) · hl2 hlc3 ohlc4 · anno (candele in un anno)
              hsett lsett csett / hmese lmese cmese / hieri lieri cieri = massimo, minimo, chiusura del periodo PRIMA (gia' chiuso)
              fondi (posizioni nette dei fondi, dal COT) · stagione (media storica del mese, solo anni precedenti)
              giorno (1 lunedi' ... 7 domenica) mese (1-12) dmese (giorno del mese) ora (0-23, solo grafici orari) = data della candela;
              domani, mesedopo = giorno e mese della candela DOPO · fmese = sedute che restano nel mese (0 = l'ultima)
              dollaro sp500 nasdaq oro argento bitcoin petrolio vix treasury... (ALTRI) = chiusure di un altro mercato, stesso giorno
     uscite   linea linea2 ... linea6 = linee; isto = istogramma verde/rosso; compra, vendi = segnali; livelli = righe orizzontali
     numeri   i periodi possono essere numeri o SERIE: ema(c,adatta(10,40)) e' una media che si adatta da sola
     vuoto    un valore che non c'e' (inizio serie) resta null in tutta la formula: mai uno zero inventato
   FUNZIONI: elenco in FN qui sotto. Finestre al massimo di 1300 candele (5 anni di borsa); formula al massimo di 900 caratteri e 400 passaggi.
   collauda(K,sig,o) = prova dei segnali sulla storia (ingresso all'apertura dopo il segnale, mai sulla candela stessa).
   CHI LO USA: 13f_biblioteca.js (indicatori pronti nel catalogo del grafico), l'Agente (web/agente/7_laboratorio.js) per crearne di
     nuovi parlando, lo studio studi/indicatori (stesse formule: i numeri dichiarati nascono da cio' che si vede sul grafico).
   DEBUG (F12): EB_LAB.prova("rsi(c,14)",{o:[],h:[],l:[],c:[...],v:null}) */
const EB_LAB=(function(){
 const MAXN=1300,MAXF=900,MAXP=400,USC=/^(linea[2-6]?|isto|compra|vendi|livelli)$/;
 const N=n=>new Array(n).fill(null),num=x=>typeof x=="number",ok=v=>v!=null&&v===v&&v!==Infinity&&v!==-Infinity;
 class Err extends Error{}
 // ================================================================= LETTURA: testo -> pezzi -> albero
 function pezzi(t){const P=[];let i=0;while(i<t.length){const a=t[i];if(/\s/.test(a)){i++;continue;}let m;
   if(m=/^(\d+(\.\d+)?|\.\d+)/.exec(t.slice(i))){P.push({k:"n",v:+m[0]});i+=m[0].length;continue;}
   if(m=/^[a-z_][a-z0-9_]*/i.exec(t.slice(i))){P.push({k:"i",v:m[0].toLowerCase()});i+=m[0].length;continue;}
   if(m=/^(>=|<=|==|!=)/.exec(t.slice(i))){P.push({k:"s",v:m[0]});i+=2;continue;}
   if("+-*/^()<>,;=".includes(a)){P.push({k:"s",v:a});i++;continue;}throw new Err("carattere non previsto: "+a);}return P;}
 // precedenze: oppure < e < confronti < + - < * / < ^
 const PR={oppure:1,e:2,">":3,"<":3,">=":3,"<=":3,"==":3,"!=":3,"+":4,"-":4,"*":5,"/":5,"^":6};
 function leggi(testo){const t=String(testo||"").trim();if(!t)throw new Err("formula vuota");if(t.length>MAXF)throw new Err("formula troppo lunga");const P=pezzi(t);let i=0,passi=0;
  const v=()=>P[i]&&P[i].v,prendi=x=>{if(!P[i]||P[i].v!==x)throw new Err("manca «"+x+"»");i++;},nodo=o=>{if(++passi>MAXP)throw new Err("formula troppo complessa");return o;};
  function base(){const p=P[i];if(!p)throw new Err("formula incompleta");
   if(p.k=="s"&&p.v=="-"){i++;return nodo({f:"neg",a:[espr(5)]});}if(p.k=="s"&&p.v=="("){i++;const e=espr(1);prendi(")");return e.op?Object.assign({},e,{par:1}):e;}
   if(p.k=="n"){i++;return nodo({n:p.v});}
   if(p.k=="i"){i++;if(p.v=="non")return nodo({f:"non",a:[espr(3)]});if(v()==="("){i++;const a=[];if(v()!==")"){a.push(espr(1));while(v()===","){i++;a.push(espr(1));}}prendi(")");const F=FN[p.v];if(!F)throw new Err("funzione sconosciuta: "+p.v);if(a.length<F.min||a.length>F.max)throw new Err(p.v+" vuole "+(F.min==F.max?F.min:F.min+"-"+F.max)+" valori");return nodo({f:p.v,a});}return nodo({s:p.v});}
   throw new Err("non mi aspettavo «"+p.v+"»");}
  function espr(min){let a=base();while(P[i]){const o=P[i].v,q=(P[i].k=="s"||o=="e"||o=="oppure")&&PR[o];if(!q||q<min)break;if(q==3&&a.op&&!a.par&&PR[a.op]==3)throw new Err("tra due confronti serve «e»");i++;const b=espr(o=="^"?q:q+1);a=nodo({op:o,a,b});}return a;}
  const R=[];while(i<P.length){if(v()===";"){i++;continue;}let nome="linea";if(P[i].k=="i"&&P[i+1]&&P[i+1].v==="="){nome=P[i].v;if(SERIE.has(nome)||FN[nome]||PR[nome]||nome=="non")throw new Err("nome riservato: "+nome);i+=2;}else if(R.length)throw new Err("manca il nome prima di =");
   if(nome=="livelli"){const L=[];do{const s=v()==="-"?(i++,-1):1;if(!P[i]||P[i].k!="n")throw new Err("i livelli sono numeri");L.push(s*P[i].v);i++;}while(v()===","&&++i);R.push({nome,L});}else R.push({nome,e:espr(1)});if(i<P.length)prendi(";");}
  if(!R.some(r=>/^(linea|isto|compra)/.test(r.nome)))throw new Err("manca il risultato (linea, isto o compra)");
  const visti=new Set();R.forEach(r=>{if(r.L)return;(function giro(n){if(n.s&&!SERIE.has(n.s)&&!visti.has(n.s))throw new Err("nome sconosciuto: "+n.s);(n.a&&Array.isArray(n.a)?n.a:n.op?[n.a,n.b]:[]).forEach(giro);})(r.e);visti.add(r.nome);});return R;}
 const ALTRI=["dollaro","sp500","nasdaq","oro","argento","rame","bitcoin","ethereum","petrolio","gas","euro","dow","russell","dax","emergenti","vix","treasury"],PERI={hsett:["s","h"],lsett:["s","l"],csett:["s","c"],hmese:["m","h"],lmese:["m","l"],cmese:["m","c"],hieri:["g","h"],lieri:["g","l"],cieri:["g","c"]};
 const CAL=["giorno","domani","mese","mesedopo","dmese","fmese","ora"];
 const SERIE=new Set(["o","h","l","c","v","hl2","hlc3","ohlc4","fondi","stagione","anno",...CAL,...ALTRI,...Object.keys(PERI)]);
 // ================================================================= CALCOLO: ogni valore e' un numero o una serie lunga quanto le candele
 const at=(x,i)=>num(x)?x:x[i],per=(n,i)=>{const v=at(n,i);return v==null?0:Math.max(1,Math.min(MAXN,Math.round(v)));},
  perM=(n,i)=>num(n)?per(n,i):n[i]==null?0:Math.max(1,Math.min(MAXN,n[i]));   // medie ricorsive (ema, rma): un periodo che cambia puo' avere i decimali
 const mappa=(L,f,...x)=>{const o=N(L);for(let i=0;i<L;i++){let buco=false;const a=x.map(s=>{const v=at(s,i);if(!ok(v))buco=true;return v;});if(buco)continue;const r=f(...a);if(ok(r))o[i]=r;}return o;};
 // finestra che finisce in i: funziona anche con periodi che cambiano candela per candela; null se dentro c'e' un buco
 function fin(L,x,n,f){const o=N(L);let vuoto=-1;for(let i=0;i<L;i++){if(!ok(at(x,i)))vuoto=i;const k=per(n,i);if(!k||i-k+1<0||vuoto>i-k)continue;const r=f(i-k+1,i,k);if(ok(r))o[i]=r;}return o;}
 function sma(L,x,n){const S=[0];for(let i=0;i<L;i++)S.push(S[i]+(ok(at(x,i))?at(x,i):0));return fin(L,x,n,(a,b,k)=>(S[b+1]-S[a])/k);}
 function media(L,x,n,al){const o=N(L);let e=null,s=0,k=0;for(let i=0;i<L;i++){const v=at(x,i),m=perM(n,i);if(!ok(v)||!m)continue;if(e==null){s+=v;k++;if(k>=m){e=s/k;o[i]=e;}}else{const a=al(m);e=e+a*(v-e);o[i]=e;}}return o;}
 const ema=(L,x,n)=>media(L,x,n,m=>2/(m+1)),rma=(L,x,n)=>media(L,x,n,m=>1/m);
 const wma=(L,x,n)=>fin(L,x,n,(a,b,k)=>{let s=0;for(let j=a;j<=b;j++)s+=at(x,j)*(j-a+1);return s/(k*(k+1)/2);});
 const dev=(L,x,n)=>fin(L,x,n,(a,b,k)=>{let m=0,q=0;for(let j=a;j<=b;j++)m+=at(x,j);m/=k;for(let j=a;j<=b;j++)q+=(at(x,j)-m)**2;return Math.sqrt(q/k);});
 const mass=(L,x,n)=>fin(L,x,n,(a,b)=>{let m=-Infinity;for(let j=a;j<=b;j++)if(at(x,j)>m)m=at(x,j);return m;}),minn=(L,x,n)=>fin(L,x,n,(a,b)=>{let m=Infinity;for(let j=a;j<=b;j++)if(at(x,j)<m)m=at(x,j);return m;});
 const rit=(L,x,n)=>{const o=N(L);for(let i=0;i<L;i++){const v0=at(n,i);if(v0==null)continue;const k=Math.max(0,Math.min(MAXN,Math.round(v0)));if(i>=k&&ok(at(x,i-k)))o[i]=at(x,i-k);}return o;};
 const retta=(L,x,n,che)=>fin(L,x,n,(a,b,k)=>{if(k<3)return null;let sx=0,sy=0,xx=0,xy=0,yy=0;for(let j=a;j<=b;j++){const u=j-a,y=at(x,j);sx+=u;sy+=y;xx+=u*u;xy+=u*y;yy+=y*y;}const d=k*xx-sx*sx,m=(k*xy-sx*sy)/d,q=(sy-m*sx)/k;if(che=="m")return m;if(che=="v")return q+m*(k-1);const vy=yy-sy*sy/k,res=Math.max(0,vy-m*(xy-sx*sy/k));return che=="r"?(vy>0?1-res/vy:0):Math.sqrt(res/k);});
 const tr=(L,K)=>{const o=N(L);for(let i=0;i<L;i++)if(ok(K.h[i])&&ok(K.l[i]))o[i]=i&&ok(K.c[i-1])?Math.max(K.h[i]-K.l[i],Math.abs(K.h[i]-K.c[i-1]),Math.abs(K.l[i]-K.c[i-1])):K.h[i]-K.l[i];return o;};
 const delta=(L,x)=>mappa(L,(a,b)=>a-b,x,rit(L,x,1));
 const rsi=(L,x,n)=>{const d=delta(L,x),a=rma(L,mappa(L,v=>v>0?v:0,d),n),b=rma(L,mappa(L,v=>v<0?-v:0,d),n);return mappa(L,(u,g)=>g==0?(u==0?50:100):100-100/(1+u/g),a,b);};
 const eff=(L,x,n)=>{const d=mappa(L,Math.abs,delta(L,x)),S=[0];for(let i=0;i<L;i++)S.push(S[i]+(d[i]||0));return fin(L,x,n,(a,b,k)=>{const j=b-k;if(j<0||!ok(at(x,j)))return null;const s=S[b+1]-S[j+1];return s?Math.abs(at(x,b)-at(x,j))/s:0;});};
 const ric=(L,x,f)=>{const o=N(L);let p=null;for(let i=0;i<L;i++){const v=at(x,i);if(!ok(v))continue;p=f(v,p,i);if(ok(p))o[i]=p;}return o;};
 // quanto si deve adattare un periodo: mercato con direzione chiara (efficienza alta) = corto, mercato confuso = lungo
 function adatta(L,K,a,b,n){const e=ema(L,eff(L,K.c,n),5);return mappa(L,(x,lo,hi)=>Math.round(hi-(hi-lo)*Math.min(1,Math.max(0,x*1.6))),e,a,b);}
 const F1=(min,max,it,en,f)=>({min,max,it,en,f});
 const FN={
  sma:F1(2,2,"media semplice","simple average",(X,x,n)=>sma(X.L,x,n)),ema:F1(2,2,"media esponenziale","exponential average",(X,x,n)=>ema(X.L,x,n)),rma:F1(2,2,"media di Wilder","Wilder average",(X,x,n)=>rma(X.L,x,n)),wma:F1(2,2,"media ponderata","weighted average",(X,x,n)=>wma(X.L,x,n)),
  hma:F1(2,2,"media di Hull","Hull average",(X,x,n)=>{const a=wma(X.L,x,mappaN(n,v=>Math.floor(v/2))),b=wma(X.L,x,n);return wma(X.L,mappa(X.L,(p,q)=>2*p-q,a,b),mappaN(n,v=>Math.floor(Math.sqrt(v))));}),
  vwma:F1(1,2,"media pesata sui volumi","volume-weighted average",(X,x,n)=>{const [s,k]=n===undefined?[X.K.c,x]:[x,n],v=X.serie("v");return mappa(X.L,(a,b)=>b?a/b:null,sma(X.L,mappa(X.L,(a,b)=>a*b,s,v),k),sma(X.L,v,k));}),
  kama:F1(2,4,"media adattiva di Kaufman","Kaufman adaptive average",(X,x,n,a=2,b=30)=>{const e=eff(X.L,x,n),A=2/(at(a,0)+1),Z=2/(at(b,0)+1);let k=null;const o=N(X.L);for(let i=0;i<X.L;i++){const v=at(x,i);if(!ok(v)||e[i]==null)continue;const q=(e[i]*(A-Z)+Z)**2;k=k==null?v:k+q*(v-k);o[i]=k;}return o;}),
  alma:F1(2,4,"media di Arnaud Legoux","Arnaud Legoux average",(X,x,n,of=.85,sg=6)=>fin(X.L,x,n,(a,b,k)=>{const m=at(of,0)*(k-1),s=k/at(sg,0);let w=0,t=0;for(let j=a;j<=b;j++){const g=Math.exp(-((j-a-m)**2)/(2*s*s));w+=g;t+=g*at(x,j);}return t/w;})),
  mcg:F1(2,2,"media di McGinley","McGinley average",(X,x,n)=>ric(X.L,x,(v,p,i)=>p==null?v:p+(v-p)/Math.max(1,per(n,i)*Math.pow(v/p,4)))),
  liscia:F1(2,2,"filtro liscio di Ehlers","Ehlers super smoother",(X,x,n)=>{let y1=null,y2=null,x1=null;return ric(X.L,x,(v,p,i)=>{const q=per(n,i);if(!(q>=1))return null;const a=Math.exp(-1.414*Math.PI/q),b=2*a*Math.cos(1.414*Math.PI/q),c3=-a*a,c1=1-b-c3,y=y2==null?v:c1*(v+(x1==null?v:x1))/2+b*y1+c3*y2;y2=y1==null?v:y1;y1=y;x1=v;return y;});}),
  massimo:F1(2,2,"massimo di n candele","highest of n bars",(X,x,n)=>mass(X.L,x,n)),minimo:F1(2,2,"minimo di n candele","lowest of n bars",(X,x,n)=>minn(X.L,x,n)),
  damax:F1(2,2,"candele dal massimo","bars since the high",(X,x,n)=>fin(X.L,x,n,(a,b)=>{let m=a;for(let j=a;j<=b;j++)if(at(x,j)>=at(x,m))m=j;return b-m;})),damin:F1(2,2,"candele dal minimo","bars since the low",(X,x,n)=>fin(X.L,x,n,(a,b)=>{let m=a;for(let j=a;j<=b;j++)if(at(x,j)<=at(x,m))m=j;return b-m;})),
  dev:F1(2,2,"deviazione standard","standard deviation",(X,x,n)=>dev(X.L,x,n)),somma:F1(2,2,"somma di n candele","sum of n bars",(X,x,n)=>mappa(X.L,(m,k)=>m*Math.max(1,Math.round(k)),sma(X.L,x,n),n)),cum:F1(1,1,"somma progressiva","running sum",(X,x)=>ric(X.L,x,(v,p)=>(p||0)+v)),
  record:F1(1,1,"massimo da inizio storia","highest so far",(X,x)=>ric(X.L,x,(v,p)=>p==null||v>p?v:p)),fondo:F1(1,1,"minimo da inizio storia","lowest so far",(X,x)=>ric(X.L,x,(v,p)=>p==null||v<p?v:p)),
  atr:F1(1,1,"movimento medio (ATR)","average true range",(X,n)=>rma(X.L,tr(X.L,X.K),n)),tr:F1(0,0,"ampiezza della candela","true range",X=>tr(X.L,X.K)),vol:F1(1,1,"volatilità annua %","annualised volatility %",(X,n)=>mappa(X.L,v=>v*Math.sqrt(X.anno)*100,dev(X.L,mappa(X.L,(a,b)=>a>0&&b>0?Math.log(a/b):null,X.K.c,rit(X.L,X.K.c,1)),n))),
  rsi:F1(1,2,"RSI","RSI",(X,x,n)=>n===undefined?rsi(X.L,X.K.c,x):rsi(X.L,x,n)),stoc:F1(1,2,"posizione tra minimo e massimo (0-100)","position between low and high (0-100)",(X,x,n)=>{const [s,k,h,l]=n===undefined?[X.K.c,x,X.K.h,X.K.l]:[x,n,x,x],a=mass(X.L,h,k),b=minn(X.L,l,k);return mappa(X.L,(v,m,q)=>m==q?50:(v-q)/(m-q)*100,s,a,b);}),
  cci:F1(1,1,"CCI","CCI",(X,n)=>{const t=X.serie("hlc3"),m=sma(X.L,t,n);return fin(X.L,t,n,(a,b,k)=>{let s=0;for(let j=a;j<=b;j++)s+=Math.abs(t[j]-m[b]);s/=k;return s?(t[b]-m[b])/(.015*s):0;});}),
  adx:F1(1,1,"forza della tendenza (ADX)","trend strength (ADX)",(X,n)=>{const [p,m]=dm(X,n),d=mappa(X.L,(a,b)=>a+b?Math.abs(a-b)/(a+b)*100:0,p,m);return rma(X.L,d,n);}),dipiu:F1(1,1,"spinta al rialzo (+DI)","upward push (+DI)",(X,n)=>dm(X,n)[0]),dimeno:F1(1,1,"spinta al ribasso (−DI)","downward push (−DI)",(X,n)=>dm(X,n)[1]),
  roc:F1(1,2,"variazione % in n candele","% change over n bars",(X,x,n)=>{const [s,k]=n===undefined?[X.K.c,x]:[x,n];return mappa(X.L,(a,b)=>b?(a/b-1)*100:null,s,rit(X.L,s,k));}),mom:F1(1,2,"differenza da n candele fa","change from n bars ago",(X,x,n)=>{const [s,k]=n===undefined?[X.K.c,x]:[x,n];return mappa(X.L,(a,b)=>a-b,s,rit(X.L,s,k));}),
  z:F1(2,2,"distanza dalla media in deviazioni","distance from average in deviations",(X,x,n)=>mappa(X.L,(v,m,d)=>d?(v-m)/d:0,x,sma(X.L,x,n),dev(X.L,x,n))),perc:F1(2,2,"percentile nelle ultime n candele (0-100)","percentile over the last n bars (0-100)",(X,x,n)=>fin(X.L,x,n,(a,b,k)=>{if(k<2)return 50;let s=0;for(let j=a;j<b;j++)if(at(x,j)<at(x,b))s++;else if(at(x,j)==at(x,b))s+=.5;return 100*s/(k-1);})),
  pend:F1(2,2,"pendenza","slope",(X,x,n)=>retta(X.L,x,n,"m")),lin:F1(2,2,"retta di regressione","linear regression",(X,x,n)=>retta(X.L,x,n,"v")),r2:F1(2,2,"quanto è dritta la tendenza (0-1)","how straight the trend is (0-1)",(X,x,n)=>retta(X.L,x,n,"r")),errore:F1(2,2,"distanza tipica dalla retta","typical distance from the line",(X,x,n)=>retta(X.L,x,n,"e")),
  corr:F1(3,3,"correlazione","correlation",(X,x,y,n)=>{const w=mappa(X.L,(a,b)=>a+b,x,y);return fin(X.L,w,n,(a,b,k)=>{if(k<5)return null;let p=0,q=0;for(let j=a;j<=b;j++){p+=at(x,j);q+=at(y,j);}p/=k;q/=k;let s=0,u=0,g=0;for(let j=a;j<=b;j++){const d=at(x,j)-p,e=at(y,j)-q;s+=d*e;u+=d*d;g+=e*e;}return u&&g?s/Math.sqrt(u*g):0;});}),
  eff:F1(1,2,"efficienza del movimento (0-1)","efficiency of the move (0-1)",(X,x,n)=>n===undefined?eff(X.L,X.K.c,x):eff(X.L,x,n)),adatta:F1(2,3,"periodo che si adatta al mercato","length that adapts to the market",(X,a,b,n=20)=>adatta(X.L,X.K,a,b,n)),
  ciclo:F1(0,2,"durata del ciclo dominante","dominant cycle length",(X,a=8,b=50)=>{const r=typeof EB_IND!="undefined"?EB_IND.calcola("sinewave",X.K,{min:Math.max(4,Math.min(20,at(a,0))),max:Math.max(20,Math.min(100,at(b,0)))}):null;return r&&r.ciclo||N(X.L);}),
  supertrend:F1(0,2,"linea del Supertrend","Supertrend line",(X,n=10,k=3)=>{const r=typeof EB_IND!="undefined"?EB_IND.calcola("supertrend",X.K,{n:at(n,0),mult:at(k,0)}):null;return r?r.supertrend:N(X.L);}),
  sar:F1(0,2,"Parabolic SAR","Parabolic SAR",(X,p=.02,m=.2)=>{const r=typeof EB_IND!="undefined"?EB_IND.calcola("sar",X.K,{passo:at(p,0),max:at(m,0)}):null;return r?r.sar:N(X.L);}),
  fila:F1(1,1,"candele di fila nello stesso verso","consecutive bars in the same direction",(X,x)=>{const d=delta(X.L,x);let k=0;return ric(X.L,d,v=>k=v>0?(k>0?k+1:1):v<0?(k<0?k-1:-1):0);}),
  fisher:F1(2,2,"trasformata di Fisher","Fisher transform",(X,x,n)=>{const p=mappa(X.L,(v,m,q)=>m==q?0:2*((v-q)/(m-q)-.5),x,mass(X.L,x,n),minn(X.L,x,n));let w=0;return ric(X.L,p,(v,f)=>{w=.33*v+.67*w;w=w>.99?.999:w<-.99?-.999:w;return .5*Math.log((1+w)/(1-w))+.5*(f||0);});}),
  segui:F1(2,2,"linea che segue il prezzo a distanza","trailing line at a distance",(X,x,b)=>{let t=null,p=null;const o=N(X.L);for(let i=0;i<X.L;i++){const v=at(x,i),k=at(b,i);if(!ok(v)||!ok(k))continue;t=t==null?v-k:v>t&&p>t?Math.max(t,v-k):v<t&&p<t?Math.min(t,v+k):v>t?v-k:v+k;p=v;o[i]=t;}return o;}),
  tieni:F1(2,2,"valore dell'ultima volta che era vero","value the last time it was true",(X,q,x)=>{const o=N(X.L);let k=null;for(let i=0;i<X.L;i++){const v=at(q,i);if(ok(v)&&v&&ok(at(x,i)))k=at(x,i);o[i]=k;}return o;}),
  divsu:F1(1,3,"divergenza al rialzo","bullish divergence",(X,x,k=3,m=60)=>diverge(X,x,at(k,0),at(m,0),1)),divgiu:F1(1,3,"divergenza al ribasso","bearish divergence",(X,x,k=3,m=60)=>diverge(X,x,at(k,0),at(m,0),-1)),
  laguerre:F1(1,2,"RSI di Laguerre (0-100)","Laguerre RSI (0-100)",(X,x,g=.8)=>{const q=Math.max(0,Math.min(.99,at(g,0)));let a=0,b=0,c=0,d=0,k=0;return ric(X.L,x,v=>{if(!k++){a=b=c=d=v;return null;}const A=(1-q)*v+q*a,B=-q*A+a+q*b,C=-q*B+b+q*c,D=-q*C+c+q*d;a=A;b=B;c=C;d=D;const u=Math.max(0,A-B)+Math.max(0,B-C)+Math.max(0,C-D),z=Math.max(0,B-A)+Math.max(0,C-B)+Math.max(0,D-C);return u+z?u/(u+z)*100:50;});}),
  passaalto:F1(2,2,"toglie la tendenza più lunga di n candele","removes trends longer than n bars",(X,x,n)=>{const w=.707*2*Math.PI/per(n,X.L-1),a=(Math.cos(w)+Math.sin(w)-1)/Math.cos(w);let x1=null,x2=null,y1=0,y2=0;return ric(X.L,x,v=>{let y=0;if(x2!=null)y=(1-a/2)**2*(v-2*x1+x2)+2*(1-a)*y1-(1-a)**2*y2;x2=x1;x1=v;y2=y1;y1=y;return y;});}),
  mama:F1(1,3,"media MAMA di Ehlers","Ehlers MAMA average",(X,x,a=.5,b=.05)=>mesa(X.L,x,at(a,0),at(b,0))[0]),fama:F1(1,3,"media FAMA di Ehlers","Ehlers FAMA average",(X,x,a=.5,b=.05)=>mesa(X.L,x,at(a,0),at(b,0))[1]),
  mediana:F1(2,2,"valore centrale di n candele","median of n bars",(X,x,n)=>fin(X.L,x,n,(a,b,k)=>{const s=[];for(let j=a;j<=b;j++)s.push(at(x,j));s.sort((p,q)=>p-q);return k%2?s[k>>1]:(s[(k>>1)-1]+s[k>>1])/2;})),
  asim:F1(2,2,"asimmetria","skewness",(X,x,n)=>momento(X.L,x,n,3)),curt:F1(2,2,"code della distribuzione","tail weight",(X,x,n)=>momento(X.L,x,n,4)),
  abs:F1(1,1,"valore assoluto","absolute value",(X,x)=>mappa(X.L,Math.abs,x)),intero:F1(1,1,"parte intera","integer part",(X,x)=>num(x)?Math.floor(x):mappa(X.L,Math.floor,x)),segno:F1(1,1,"segno","sign",(X,x)=>mappa(X.L,Math.sign,x)),log:F1(1,1,"logaritmo","logarithm",(X,x)=>mappa(X.L,v=>v>0?Math.log(v):null,x)),exp:F1(1,1,"esponenziale","exponential",(X,x)=>mappa(X.L,v=>v<50?Math.exp(v):null,x)),rad:F1(1,1,"radice","square root",(X,x)=>mappa(X.L,v=>v>=0?Math.sqrt(v):null,x)),
  piu:F1(2,2,"il più grande dei due","the larger of the two",(X,a,b)=>mappa(X.L,Math.max,a,b)),meno:F1(2,2,"il più piccolo dei due","the smaller of the two",(X,a,b)=>mappa(X.L,Math.min,a,b)),limita:F1(3,3,"tiene il valore tra due limiti","keeps the value within limits",(X,x,a,b)=>mappa(X.L,(v,p,q)=>Math.max(p,Math.min(q,v)),x,a,b)),
  rit:F1(2,2,"valore di n candele fa","value n bars ago",(X,x,n)=>rit(X.L,x,n)),delta:F1(1,1,"differenza dalla candela prima","change from the previous bar",(X,x)=>delta(X.L,x)),
  se:F1(2,3,"se la condizione è vera","if the condition is true",(X,q,a,b)=>{const o=N(X.L);for(let i=0;i<X.L;i++){const v=at(q,i);if(!ok(v))continue;const r=v?at(a,i):b===undefined?null:at(b,i);if(ok(r))o[i]=r;}return o;}),
  su:F1(2,2,"incrocia verso l'alto","crosses above",(X,a,b)=>incrocia(X.L,a,b,1)),giu:F1(2,2,"incrocia verso il basso","crosses below",(X,a,b)=>incrocia(X.L,a,b,-1)),
  conta:F1(2,2,"quante volte è vero in n candele","how often it is true in n bars",(X,q,n)=>mappa(X.L,(m,k)=>Math.round(m*Math.max(1,Math.round(k))),sma(X.L,mappa(X.L,v=>v?1:0,q),n),n)),
  // USCITA DA UNA POSIZIONE: segue l'operazione dall'ingresso (prima freccia di acquisto) fino all'uscita, poi aspetta il prossimo ingresso.
  //   uscita(compra, altra condizione o 0, dopo n candele o 0, guadagno, perdita, distanza dal massimo toccato): le distanze sono in prezzo e si
  //   fissano all'ingresso; quella dal massimo si rifissa a ogni nuovo massimo. Un secondo segnale di acquisto a posizione aperta non cambia niente.
  uscita:F1(2,6,"uscita dalla posizione aperta con l'acquisto","exit from the position opened by the buy",(X,q,v,n=0,su=0,giu=0,tr=0)=>{const o=new Array(X.L).fill(0),C=X.K.c;let i0=-1,px=0,a=0,b=0,t=0,mx=0;for(let i=0;i<X.L;i++){const p=C[i];if(!ok(p))continue;if(i0>=0){if(p>mx){mx=p;t=at(tr,i)||0;}const k=at(n,i)||0;if(k>0&&i-i0>=k||a>0&&p>=px+a||b>0&&p<=px-b||t>0&&p<=mx-t||at(v,i)>0){o[i]=1;i0=-1;continue;}}
   if(i0<0&&at(q,i)>0&&!(at(v,i)>0)&&[su,giu,tr].every(z=>num(z)||ok(at(z,i)))){i0=i;   // senza la distanza (ATR non ancora calcolabile) non si entra: restava aperta per sempre
    px=mx=p;a=at(su,i)||0;b=at(giu,i)||0;t=at(tr,i)||0;}}return o;}),
  da:F1(1,1,"candele dall'ultima volta che era vero","bars since it was last true",(X,q)=>{let k=null;return ric(X.L,q,v=>k=v?0:k==null?null:k+1);}),neg:F1(1,1,"","",(X,x)=>mappa(X.L,v=>-v,x)),non:F1(1,1,"","",(X,x)=>mappa(X.L,v=>v?0:1,x))};
 const mappaN=(n,f)=>num(n)?f(n):n.map(v=>v==null?null:f(v));
 function dm(X,n){const L=X.L,K=X.K,p=N(L),m=N(L);for(let i=1;i<L;i++){const u=K.h[i]-K.h[i-1],d=K.l[i-1]-K.l[i];if(!ok(u)||!ok(d))continue;p[i]=u>d&&u>0?u:0;m[i]=d>u&&d>0?d:0;}const t=tr(L,K);t[0]=null;const a=rma(L,t,n),r=x=>mappa(L,(v,b)=>b?v/b*100:null,rma(L,x,n),a);return [r(p),r(m)];}
 const momento=(L,x,n,g)=>fin(L,x,n,(a,b,k)=>{if(k<8)return null;let m=0,s=0,t=0;for(let j=a;j<=b;j++)m+=at(x,j);m/=k;for(let j=a;j<=b;j++){const d=at(x,j)-m;s+=d*d;t+=d**g;}s/=k;return s?t/k/s**(g/2):0;});
 // DIVERGENZA: due minimi (o massimi) del prezzo con k candele piu' alte (basse) da ogni lato; il prezzo ne segna uno piu' basso mentre
 //   l'indicatore ne segna uno piu' alto. Vale sulla candela in cui il secondo minimo e' CONFERMATO (k candele dopo): mai a posteriori.
 function diverge(X,x,k,m,s){const L=X.L,P=s>0?X.K.l:X.K.h,o=N(L);k=Math.max(1,Math.min(20,Math.round(k)));let j0=-1;for(let i=0;i<L;i++){if(!ok(at(x,i)))continue;o[i]=0;const j=i-k;if(j<k)continue;let piv=true;for(let z=1;z<=k&&piv;z++)if(s>0?P[j-z]<=P[j]||P[j+z]<P[j]:P[j-z]>=P[j]||P[j+z]>P[j])piv=false;if(!piv)continue;
   if(j0>=0&&j-j0<=m&&ok(at(x,j0))&&ok(at(x,j))&&(s>0?P[j]<P[j0]&&at(x,j)>at(x,j0):P[j]>P[j0]&&at(x,j)<at(x,j0)))o[i]=1;j0=j;}return o;}
 // MAMA e FAMA (J. Ehlers, "MESA Adaptive Moving Averages"): la velocita' della media dipende da quanto avanza la fase del ciclo
 function mesa(L,x,fa,sl){const Z=()=>new Array(L).fill(0),p=Z(),sm=Z(),de=Z(),q1=Z(),i1=Z(),i2=Z(),q2=Z(),re=Z(),im=Z(),pe=Z(),fz=Z(),M=N(L),F=N(L),R=180/Math.PI,hil=(a,i)=>.0962*a[i]+.5769*a[i-2]-.5769*a[i-4]-.0962*a[i-6];let m=null,f=null,u=null;
  for(let i=0;i<L;i++){const v=at(x,i);p[i]=ok(v)?v:u==null?0:u;if(ok(v))u=v;if(i<6||u==null)continue;pe[i]=pe[i-1];sm[i]=(4*p[i]+3*p[i-1]+2*p[i-2]+p[i-3])/10;if(i<12)continue;const k=.075*pe[i-1]+.54;de[i]=hil(sm,i)*k;q1[i]=hil(de,i)*k;i1[i]=de[i-3];const ji=hil(i1,i)*k,jq=hil(q1,i)*k;i2[i]=.2*(i1[i]-jq)+.8*i2[i-1];q2[i]=.2*(q1[i]+ji)+.8*q2[i-1];
   re[i]=.2*(i2[i]*i2[i-1]+q2[i]*q2[i-1])+.8*re[i-1];im[i]=.2*(i2[i]*q2[i-1]-q2[i]*i2[i-1])+.8*im[i-1];let P=pe[i-1];if(im[i]&&re[i])P=360/(Math.atan(im[i]/re[i])*R);if(pe[i-1]>0)P=Math.min(1.5*pe[i-1],Math.max(.67*pe[i-1],P));P=Math.min(50,Math.max(6,P));pe[i]=.2*P+.8*pe[i-1];
   fz[i]=i1[i]?Math.atan(q1[i]/i1[i])*R:fz[i-1];const d=Math.max(1,fz[i-1]-fz[i]),a=Math.max(sl,Math.min(fa,fa/d));if(m==null){m=f=p[i];}m=a*p[i]+(1-a)*m;f=.5*a*m+(1-.5*a)*f;if(i>=32){M[i]=m;F[i]=f;}}return [M,F];}
 function incrocia(L,a,b,s){const o=N(L);for(let i=1;i<L;i++){const x=at(a,i),y=at(b,i),p=at(a,i-1),q=at(b,i-1);if(!ok(x)||!ok(y)||!ok(p)||!ok(q))continue;o[i]=s>0?(x>y&&p<=q?1:0):(x<y&&p>=q?1:0);}return o;}
 const OP={"+":(a,b)=>a+b,"-":(a,b)=>a-b,"*":(a,b)=>a*b,"/":(a,b)=>b?a/b:null,"^":(a,b)=>Math.pow(a,b),">":(a,b)=>a>b?1:0,"<":(a,b)=>a<b?1:0,">=":(a,b)=>a>=b?1:0,"<=":(a,b)=>a<=b?1:0,"==":(a,b)=>a==b?1:0,"!=":(a,b)=>a!=b?1:0,e:(a,b)=>a&&b?1:0,oppure:(a,b)=>a||b?1:0};
 // K = {t,o,h,l,c,v,fondi?}: stesse candele del grafico
 function esegui(R,K){const L=K.c.length,V={},X={L,K,anno:252,serie(n){if(V["#"+n])return V["#"+n];let s;if("ohlc".includes(n)&&n.length==1)s=K[n]||K.c;else if(n=="v"){if(!K.v)throw new Err("questo mercato non ha i volumi");s=K.v;}else if(n=="fondi"){if(!K.fondi)throw new Err("per questo mercato non ci sono le posizioni dei fondi");s=K.fondi;}else if(n=="stagione"){if(!K.stagione)throw new Err("per questo mercato non c'è la stagionalità");s=K.stagione;}else if(n=="anno")return X.anno;else if(CAL.includes(n))s=calendario(L,K,n);else if(ALTRI.includes(n)){if(!K.altri||!K.altri[n])throw new Err("mancano i prezzi di: "+n);s=K.altri[n];}else if(PERI[n])s=prima(L,K,...PERI[n]);else s=mappa(L,n=="hl2"?(h,l)=>(h+l)/2:n=="hlc3"?(h,l,c)=>(h+l+c)/3:(h,l,c,o)=>(o+h+l+c)/4,...(n=="hl2"?[K.h,K.l]:n=="hlc3"?[K.h,K.l,K.c]:[K.h,K.l,K.c,K.o||K.c]));return V["#"+n]=s;}};
  X.anno=anniDi(K);   // candele in un anno: serve alla volatilita'
  const val=n=>n.n!==undefined?n.n:n.s?(V[n.s]!==undefined?V[n.s]:X.serie(n.s)):n.op?(()=>{const a=val(n.a),b=val(n.b);return num(a)&&num(b)?OP[n.op](a,b):mappa(L,OP[n.op],a,b);})():FN[n.f].f(X,...n.a.map(val));
  const U={};for(const r of R){if(r.L){U.livelli=r.L.slice(0,4);continue;}const v=val(r.e);V[r.nome]=v;if(USC.test(r.nome))U[r.nome]=num(v)?new Array(L).fill(v):v;}return U;}
 const CACHE={};function compila(f){if(CACHE[f])return CACHE[f];try{return CACHE[f]={R:leggi(f)};}catch(e){return CACHE[f]={err:e.message||"formula non valida"};}}
 // massimo, minimo o chiusura del giorno (g), della settimana (s) o del mese (m) PRECEDENTE, gia' chiuso: mai il periodo in corso
 function prima(L,K,che,cosa){const o=N(L);if(!K.t)return o;let k0=null,cur=null,pr=null;for(let i=0;i<L;i++){const T=K.g?Date.parse(K.g[i]):K.t[i],D=new Date(T),d=Math.floor(T/864e5),k=che=="g"?d:che=="s"?Math.floor((d+3)/7):D.getUTCFullYear()*12+D.getUTCMonth();
   if(k!==k0){pr=k0==null?null:cur;k0=k;cur={h:K.h[i],l:K.l[i],c:K.c[i]};}else{cur.h=Math.max(cur.h,K.h[i]);cur.l=Math.min(cur.l,K.l[i]);cur.c=K.c[i];}if(pr)o[i]=pr[cosa];}return o;}
 // CALENDARIO. Il giorno della seduta DOPO si conosce in anticipo (e' un calendario, non un prezzo): non e' senno di poi. Per le candele gia' passate
 //   si usa la data vera della candela dopo (festivita' comprese); dopo l'ultima si stima, saltando i giorni in cui quel mercato non scambia.
 function calendario(L,K,che){const T0=K.g?K.g.map(d=>Date.parse(d)):K.t;if(!T0||T0.length<30)throw new Err("mancano le date delle candele");const F=T0.slice(-120),D=F.slice(1).map((t,i)=>t-F[i]).sort((a,b)=>a-b),passo=D[D.length>>1],gs=t=>(new Date(t).getUTCDay()+6)%7+1,ms=t=>new Date(t).getUTCMonth()+1;
  if(che=="ora"){if(passo>72e6)throw new Err("le ore servono su un grafico orario");return T0.map(t=>new Date(t).getHours());}
  if(che=="giorno")return T0.map(gs);if(che=="mese")return T0.map(ms);if(che=="dmese")return T0.map(t=>new Date(t).getUTCDate());
  const quanti={};F.forEach(t=>quanti[gs(t)]=(quanti[gs(t)]||0)+1);const T=T0.slice();for(let k=0;k<40&&T.length<L+800;k++){let t=T[T.length-1]+passo,g=0;while(!(quanti[gs(t)]>2)&&g++<7&&passo<5*864e5)t+=864e5;T.push(t);}
  if(che=="domani")return T0.map((_,i)=>gs(T[i+1]));if(che=="mesedopo")return T0.map((_,i)=>ms(T[i+1]));
  const o=new Array(T.length).fill(0);for(let i=T.length-2;i>=0;i--)o[i]=ms(T[i+1])==ms(T[i])?o[i+1]+1:0;return o.slice(0,L);}
 // prova una formula: {err} oppure {linea, isto, compra, ..., livelli}
 function prova(f,K){const p=compila(f);if(p.err)return {err:p.err};try{const r=esegui(p.R,K);
  if(!r.compra!=!r.vendi){const z=new Array(K.c.length).fill(false);r.compra=r.compra||z;r.vendi=r.vendi||z;}      // una sola delle due frecce: l'altra resta vuota, chi legge le trova sempre tutte e due
  return r;}catch(e){return {err:e instanceof Err?e.message:"calcolo non riuscito"};}}
 // frecce da disegnare: se una condizione resta vera per piu' candele di fila si segna solo la prima. La prova dei segnali usa sempre tutte le candele
 const frecce=(a,b,L)=>{const o=new Array(L).fill(null);let p=0;for(let i=0;i<L;i++){const v=a&&a[i]?1:b&&b[i]?-1:0;if(v&&v!=p)o[i]=v;p=v;}return o;};
 // per il catalogo del grafico: a = linea principale, le altre, istogramma, segnali e livelli
 function calcola(K,p){const r=prova(p.f,K);if(r.err){console.warn("[EdgeValor] laboratorio:",r.err,"·",p.f);return null;}const o={linea:r.linea||N(K.c.length)};for(let i=2;i<7;i++)if(r["linea"+i])o["linea"+i]=r["linea"+i];if(r.isto)o.istogramma=r.isto;if(r.compra||r.vendi)o.sig=frecce(r.compra,r.vendi,K.c.length);if(r.livelli)o.livelli=r.livelli;return o;}
 /* ================================================================= PROVA DEI SEGNALI
    sig: 1 = acquisto, -1 = vendita, null/0 = niente, calcolato alla CHIUSURA della candela. Si agisce all'apertura della candela dopo.
    o = {verso: 1 solo acquisti | -1 solo vendite | 0 tutte e due, costo: % per operazione (andata e ritorno), da, a: tratto di storia,
         uscita: {t:"opposto"} | {t:"giorni",n} | {t:"stop",k} (distanza in ATR a 14, si alza e non torna indietro, guardata in chiusura)}
    Una sola operazione aperta per volta; un segnale opposto chiude sempre. L'operazione ancora aperta alla fine non si conta.
    Risultato: ops = [{i, u, d, r}] (ingresso, uscita, verso, risultato %) e i conti; "caso" = quanto avrebbe reso in media tenere la
    stessa posizione per lo stesso tempo in un momento qualsiasi: il vantaggio vero dei segnali e' r meno caso. */
 function collauda(K,sig,o){o=o||{};const L=K.c.length,O=K.o||K.c,da=Math.max(1,o.da||1),a=Math.min(L-1,o.a==null?L-1:o.a),us=o.uscita||{t:"opposto"},co=o.costo||0,vs=o.verso||0,A=us.t=="stop"?rma(L,tr(L,K),14):null,ops=[];let p=null;
  let lm=0,nm=0;for(let i=da;i<a;i++)if(O[i]>0&&O[i+1]>0){lm+=Math.log(O[i+1]/O[i]);nm++;}const med=nm?lm/nm:0;
  for(let i=da-1;i<a;i++){const px=O[i+1];if(!(px>0))continue;const g=sig[i];
   if(p){let via=g&&g!=p.d;if(us.t=="giorni"&&i+1-p.i>=us.n)via=true;if(us.t=="stop"&&A[i]!=null){p.s=p.s==null?K.c[i]-p.d*us.k*A[i]:p.d>0?Math.max(p.s,K.c[i]-us.k*A[i]):Math.min(p.s,K.c[i]+us.k*A[i]);if(p.d>0?K.c[i]<p.s:K.c[i]>p.s)via=true;}
    if(via){const r0=p.d*(px/p.px-1),cs=p.d*(Math.exp(med*(i+1-p.i))-1);ops.push({i:p.i,u:i+1,d:p.d,r:r0*100-co,x:(r0-cs)*100-co});p=null;}}
   if(!p&&g&&(!vs||g==vs))p={i:i+1,d:g,px,s:null};}
  const n=ops.length;if(!n)return {ops,n:0};const r=ops.map(z=>z.r),x=ops.map(z=>z.x),m=x.reduce((s,v)=>s+v,0)/n,sd=Math.sqrt(x.reduce((s,v)=>s+(v-m)**2,0)/Math.max(1,n-1)),or=r.slice().sort((s,t)=>s-t);
  let eq=1,pk=1,dd=0;for(const v of r){eq*=1+Math.max(-99,v)/100;pk=Math.max(pk,eq);dd=Math.min(dd,eq/pk-1);}
  return {ops,n,vinte:r.filter(v=>v>0).length,media:r.reduce((s,v)=>s+v,0)/n,mediana:n%2?or[n>>1]:(or[n/2-1]+or[n/2])/2,vantaggio:m,t:sd?m/sd*Math.sqrt(n):0,durata:ops.reduce((s,z)=>s+z.u-z.i,0)/n,totale:(eq-1)*100,drawdown:dd*100,anni:(a-da)/anniDi(K)};}
 const anniDi=K=>{const L=K.c.length;if(!K.t||L<30)return 252;const g=(K.t[L-1]-K.t[0])/864e5/(L-1);return g>20?12:g>4?52:g>.9?(g<1.1?365:252):Math.round(252*1.45/Math.max(.02,g));};
 // STAGIONALITA' senza senno di poi: per ogni candela, variazione media (%) del mese successivo nello stesso periodo degli anni PRIMA (almeno 8,
 //   al massimo 25), meno quella di un mese qualsiasi. Positiva = periodo dell'anno migliore della media. null finche' gli anni non bastano.
 function stagione(K){const L=K.c.length,o=N(L);if(!K.t||L<30)return o;const c=K.c,h=Math.max(1,Math.round(anniDi(K)/12.6)),G=K.t.map(t=>Math.floor(t/864e5));let s=0,n=0;
  for(let i=0;i<L;i++){if(i>=h&&c[i-h]>0&&ok(c[i])){s+=c[i]/c[i-h]-1;n++;}const D=new Date(K.t[i]),y=D.getUTCFullYear(),m=D.getUTCMonth(),g=Math.min(28,D.getUTCDate());let q=0,k=0;
   for(let a=1;a<=25;a++){const T=Date.UTC(y-a,m,g)/864e5;if(T<G[0])break;let lo=0,hi=i;while(lo<hi){const x=(lo+hi)>>1;if(G[x]<T)lo=x+1;else hi=x;}if(lo+h>i||G[lo]-T>12||!(c[lo]>0)||!ok(c[lo+h]))continue;q+=c[lo+h]/c[lo]-1;k++;}
   if(k>=8&&n)o[i]=(q/k-s/n)*100;}return o;}
 // {n} nella formula di un indicatore pronto -> valore scelto dall'utente
 const riempi=(f,v)=>f.replace(/\{(\w+)\}/g,(_,k)=>{const x=v&&v[k];return typeof x=="number"&&isFinite(x)?(x<0?"("+x+")":String(x)):"0";});
 const servono=f=>{const p=compila(f),s=new Set();if(p.R)p.R.forEach(r=>{if(!r.L)(function g(n){if(n.s)s.add(n.s);if(n.f=="vwma")s.add("v");(Array.isArray(n.a)?n.a:n.op?[n.a,n.b]:[]).forEach(g);})(r.e);});return s;};
 return {prova,calcola,frecce,compila:f=>{const p=compila(f);return p.err?{err:p.err}:{ok:true,uscite:p.R.map(r=>r.nome).filter(n=>USC.test(n))};},servono,collauda,stagione,riempi,serie:SERIE,altri:ALTRI,simboli:{dollaro:"DXY.INDX",sp500:"GSPC.INDX",nasdaq:"NDX.INDX",oro:"XAUUSD.FOREX",argento:"XAGUSD.FOREX",rame:"CPER.US",bitcoin:"BTC-USD.CC",ethereum:"ETH-USD.CC",petrolio:"USO.US",gas:"UNG.US",euro:"EURUSD.FOREX",dow:"DJI.INDX",russell:"IWM.US",dax:"GDAXI.INDX",emergenti:"EEM.US",vix:"VIX.INDX",treasury:"IEF.US"},funzioni:FN,MAXF};
})();
if(typeof module!="undefined"&&module.exports)module.exports=EB_LAB;
