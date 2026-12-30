/* studi/indicatori/regole.js - v9.700: le REGOLE DI SEGNALE provate nello studio "quale indicatore e' piu' adatto a questo mercato?"
   (Ya, 30/12/2026: "ciclo, momentum, divergenza, detrend, volumi, range o pivot oppure stagionalita' applicata come filtro").
   Due fonti, stesse formule che si vedono sul grafico: gli indicatori di sempre (qui sotto) e la biblioteca (web/js/13f_biblioteca.js).
   Ogni regola: {k, fam, g:{id,v} = come accenderla sul grafico, f = formula | s = funzione che da' il segnale, dir: solo per dire} */
const P=__dirname+"/../../web/js/";
global.EB_LAB=require(P+"13e_laboratorio.js");global.EB_IND=require(P+"13d_indicatori.js");const BIB=require(P+"13f_biblioteca.js");
const R=[],ag=(k,fam,id,v,f)=>R.push(typeof f=="function"?{k,fam,g:{id,v},s:f}:{k,fam,g:{id,v},f});
const gira=(a)=>a.map((v,i)=>i&&v&&a[i-1]&&v!=a[i-1]?v:null);                       // serie +1/-1 -> segnale al cambio
// ---- indicatori gia' nel catalogo
for(const n of [20,50,100,200])ag("mm"+n,"tendenza","mm",{n,tipo:"semplice"},`linea=sma(c,${n});compra=su(c,linea);vendi=giu(c,linea)`);
for(const n of [20,50])ag("ema"+n,"tendenza","mm",{n,tipo:"esponenziale"},`linea=ema(c,${n});compra=su(c,linea);vendi=giu(c,linea)`);
for(const n of [10,20,55,100])ag("canale"+n,"range","canale",{n},`a=rit(massimo(h,${n}),1);b=rit(minimo(l,${n}),1);compra=su(c,a);vendi=giu(c,b)`);
for(const [a,b,s] of [[12,26,9],[24,52,18],[6,13,5]])ag("macd"+a,"momentum","macd",{veloce:a,lenta:b,segnale:s},`m=ema(c,${a})-ema(c,${b});isto=m-ema(m,${s});compra=su(isto,0);vendi=giu(isto,0)`);
for(const n of [14,28])ag("adx"+n,"momentum","adx",{n},`p=dipiu(${n});m=dimeno(${n});compra=su(p,m) e adx(${n})>18;vendi=giu(p,m) e adx(${n})>18`);
for(const [n,mult] of [[10,3],[20,3],[10,2]])ag("supertrend"+n+"_"+mult,"tendenza","supertrend",{n,mult},K=>gira(EB_IND.calcola("supertrend",K,{n,mult}).verso));
ag("sar","tendenza","sar",{passo:.02,max:.2},K=>{const s=EB_IND.calcola("sar",K,{passo:.02,max:.2}).sar;return gira(s.map((v,i)=>v==null?null:K.c[i]>v?1:-1));});
ag("ichimoku","tendenza","ichimoku",{tenkan:9,kijun:26,senkou:52},K=>{const r=EB_IND.calcola("ichimoku",K,{}),av=r.avanti;let u=null;return gira(K.c.map((c,i)=>{const a=i>=av?r.spanA[i-av]:null,b=i>=av?r.spanB[i-av]:null;if(a==null||b==null)return null;if(c>Math.max(a,b))u=1;else if(c<Math.min(a,b))u=-1;return u;}));});
for(const [n,b,a] of [[14,30,70],[7,25,75],[21,35,65]])ag("rsi"+n,"oscillatori","rsi",{n,basso:b,alto:a},`linea=rsi(c,${n});compra=su(linea,${b});vendi=giu(linea,${a})`);
for(const n of [14,28])ag("rsi50_"+n,"momentum","rsi",{n,basso:45,alto:55},`linea=rsi(c,${n});compra=su(linea,50);vendi=giu(linea,50)`);
ag("stochrsi","oscillatori","stochrsi",{n:21,basso:20,alto:80,fascia:50},K=>{const s=EB_IND.calcola("stochrsi",K,{}).sig;return K.c.map((_,i)=>s[i+1]||null).map((v,i,A)=>A[i-1]||null);});
for(const n of [14,28])ag("stoc"+n,"oscillatori","stocastico",{n,k:3,d:3},`x=sma(stoc(${n}),3);compra=su(x,20);vendi=giu(x,80)`);
for(const n of [20,40]){ag("cci"+n,"oscillatori","cci",{n},`linea=cci(${n});compra=su(linea,-100);vendi=giu(linea,100)`);ag("ccit"+n,"momentum","cci",{n},`linea=cci(${n});compra=su(linea,100);vendi=giu(linea,-100)`);}
ag("williams14","oscillatori","williams",{n:14},"compra=su(stoc(14),20);vendi=giu(stoc(14),80)");
for(const n of [20,60,120,250])ag("roc"+n,"momentum","roc",{n},`linea=roc(${n});compra=su(linea,0);vendi=giu(linea,0)`);
ag("sinewave","ciclo","sinewave",{min:6,max:50},K=>{const r=EB_IND.calcola("sinewave",K,{});return K.c.map((_,i)=>i&&r.lead[i]!=null&&r.lead[i-1]!=null&&!r.tendenza[i]?(r.lead[i]>r.sine[i]&&r.lead[i-1]<=r.sine[i-1]?1:r.lead[i]<r.sine[i]&&r.lead[i-1]>=r.sine[i-1]?-1:null):null);});
for(const n of [21,42,84]){ag("dpo"+n,"detrend","dpo",{n,centrato:"no"},`x=c-rit(sma(c,${n}),intero(${n}/2)+1);compra=su(x,0);vendi=giu(x,0)`);ag("dpoz"+n,"detrend","dpo",{n,centrato:"no"},`x=z(c-rit(sma(c,${n}),intero(${n}/2)+1),100);compra=su(x,-1.5);vendi=giu(x,1.5)`);}
for(const n of [20,50]){ag("boll"+n,"oscillatori","bollinger",{n,dev:2},`m=sma(c,${n});d=2*dev(c,${n});compra=su(c,m-d);vendi=giu(c,m+d)`);ag("bollr"+n,"volatilita","bollinger",{n,dev:2},`m=sma(c,${n});d=2*dev(c,${n});compra=su(c,m+d);vendi=giu(c,m-d)`);ag("kelt"+n,"volatilita","keltner",{n,mult:2},`m=ema(c,${n});d=2*atr(${n});compra=su(c,m+d);vendi=giu(c,m-d)`);}
for(const n of [20,60])ag("obv"+n,"volumi","obv",{},`x=cum(segno(delta(c))*v);m=ema(x,${n});compra=su(x,m);vendi=giu(x,m)`);
ag("mfi14","volumi","mfi",{n:14},"t=hlc3;a=somma(se(delta(t)>0,t*v,0),14);b=somma(se(delta(t)<0,t*v,0),14);linea=100*a/(a+b);compra=su(linea,20);vendi=giu(linea,80)");
// ---- biblioteca: valori di base, dimezzati e raddoppiati (solo le durate, mai le soglie)
const durata=p=>(p[6]||1)==1&&p[3]>=5&&!/Soglia|sotto|sopra|Conteggio|Percentile|Forma|filtro/i.test(p[1]);
for(const b of BIB){const [id,,,,,par,f,,,x]=b;if(!x.fam||!/compra=/.test(f)||(x.serve||[]).length||x.intra)continue;const haD=par.some(durata);
 for(const m of haD?[1,.5,2]:[1]){const v={};par.forEach(p=>v[p[0]]=durata(p)?Math.min(p[5],Math.max(p[4],Math.round(p[3]*m))):p[3]);R.push({k:id+(m==1?"":m<1?"_corto":"_lungo"),fam:x.fam,g:{id,v},f:EB_LAB.riempi(f,v),vol:b[3]=="Q"});}}
const segnale=(r,K)=>{if(r.s)return r.s(K);const u=EB_LAB.prova(r.f,K);if(u.err)return null;const o=new Array(K.c.length).fill(null);for(let i=0;i<o.length;i++)o[i]=u.compra&&u.compra[i]?1:u.vendi&&u.vendi[i]?-1:null;return o;};
module.exports={R,segnale,BIB};
