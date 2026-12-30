/* studi/candele/studio_candele.js - v9.700: LE FIGURE DI CANDELE FUNZIONANO? Conteggio su 113 mercati (dal 2000) e 300 azioni USA (dal 2011).
   DOMANDA (Ya, 30/12/2026): "non facciamo mancare queste basi all'agente". L'agente spiega la figura, la disegna e dice quante volte ha funzionato.
   COME SI CONTA: figura completa alla chiusura; si entra al primo prezzo dopo (storie.js, ingresso) e si guarda la chiusura dopo 1, 3, 5 e 10 sedute.
     "Funziona" = piu' spesso, e di piu', di un giorno qualsiasi dello STESSO mercato nello stesso verso. Costi a parte.
     t = vantaggio medio diviso l'incertezza, contata per giorno di calendario: dieci indici che scendono lo stesso giorno sono un caso, non dieci.
     Tre contesti: da sola; nel verso della tendenza (media a 200 sedute); sul minimo o massimo delle ultime 20 sedute. Due periodi separati.
   USO: STORIE=<cartella> node studio_candele.js <cartella azioni "lunghi"> <elenco titoli.json> <uscita.json> */
const fs=require("fs"),path=require("path");const {G,K}=require("../indicatori/storie.js");const Z=(0,eval)("("+"function(){"+fs.readFileSync(__dirname+"/../../web/js/13e_laboratorio.js","utf8")+";return EB_LAB;}"+")()");
const [,,AZ,EL,USC]=process.argv;
const R="h>l e ",MART=R+"meno(o,c)-l>=.6*(h-l) e h-piu(o,c)<=.2*(h-l)",STEL=R+"h-piu(o,c)>=.6*(h-l) e meno(o,c)-l<=.2*(h-l)",P="p=rit(c,1);q=rit(o,1);";
const F={
 engulfing:P+"compra=c>o e p<q e c>=q e o<=p;vendi=c<o e p>q e c<=q e o>=p",
 martello:"compra="+MART+" e c<sma(c,10)",uomo:"vendi="+MART+" e c>sma(c,10);compra=c<0",stella_cadente:"vendi="+STEL+" e c>sma(c,10);compra=c<0",martello_inverso:"compra="+STEL+" e c<sma(c,10)",
 harami:P+"g=abs(p-q)>.5*atr(14);compra=g e p<q e c>o e piu(o,c)<=q e meno(o,c)>=p;vendi=g e p>q e c<o e piu(o,c)<=p e meno(o,c)>=q",
 stella:"b=abs(c-o);g=rit(b,2)>.6*atr(14) e rit(b,1)<.4*rit(b,2);m=(rit(o,2)+rit(c,2))/2;compra=g e rit(c,2)<rit(o,2) e c>o e c>m;vendi=g e rit(c,2)>rit(o,2) e c<o e c<m",
 tre:"a=c>o;b=c<o;x=delta(c);compra=a e rit(a,1) e rit(a,2) e x>0 e rit(x,1)>0 e abs(c-o)>.5*atr(14);vendi=b e rit(b,1) e rit(b,2) e x<0 e rit(x,1)<0 e abs(c-o)>.5*atr(14)",
 marubozu:"compra=h>l e c-o>=.9*(h-l) e h-l>=atr(14);vendi=h>l e o-c>=.9*(h-l) e h-l>=atr(14)",
 inside:"q=h<rit(h,1) e l>rit(l,1);compra=rit(q,1) e c>rit(h,2);vendi=rit(q,1) e c<rit(l,2)",
 penetrazione:P+"compra=p<q e abs(p-q)>.5*atr(14) e o<p e c>(p+q)/2 e c<q;vendi=p>q e abs(p-q)>.5*atr(14) e o>p e c<(p+q)/2 e c>q",
 outside:"compra=h>rit(h,1) e l<rit(l,1) e c>rit(h,1);vendi=h>rit(h,1) e l<rit(l,1) e c<rit(l,1)"};
const N={doji:"compra=h>l e abs(c-o)<=.1*(h-l) e h-l>=.6*atr(14)",harami_n:"compra=h<rit(h,1) e l>rit(l,1)"};        // senza verso: si misura solo quanto si muove dopo
const H=[1,3,5,10],X=[];
// fuori i mercati in cui la fonte non da' l'apertura vera (S&P 500, Dow Jones e FTSE come indici, argento a pronti, CPER, CANE, SHY): senza apertura una candela non esiste
const SENZA=new Set(["GSPC.INDX","DJI.INDX","FTSE.INDX","XAGUSD.FOREX","CPER.US","CANE.US","SHY.US"]);
for(const k in G){const x=G[k];if(!x||SENZA.has(k))continue;X.push({k,g:x.g,K:K(x),costo:x.costo});}
if(EL)for(const t of JSON.parse(fs.readFileSync(EL))){let d;try{d=JSON.parse(fs.readFileSync(path.join(AZ,t+".json"))).d;}catch(e){continue;}d=d.filter(r=>r[1]>0&&r[4]>0);if(d.length<1500)continue;X.push({k:t,g:"azioni",costo:.08,K:{t:d.map(r=>Date.parse(r[0])),o:d.map(r=>r[1]),h:d.map(r=>Math.max(r[1],r[2],r[4])),l:d.map(r=>Math.min(r[1],r[3],r[4])),c:d.map(r=>r[4]),v:null,ing:d.map(r=>r[1])}});}
console.log("mercati",X.filter(x=>x.g!="azioni").length,"azioni",X.filter(x=>x.g=="azioni").length);
const TAGLIO=x=>x.g=="azioni"?Date.UTC(2018,0,1):x.g=="crypto"?Date.UTC(2021,0,1):Date.UTC(2013,0,1);
const A={};                                                 // figura|contesto|verso|gruppo|periodo|H -> {giorno: [somma eccesso, somma vinte, n, somma eccesso in ATR]}
const metti=(ch,g,e,v,ea,ba)=>{const m=A[ch]||(A[ch]=new Map()),z=m.get(g)||[0,0,0,0,0];z[0]+=e;z[1]+=v;z[2]++;z[3]+=ea;z[4]+=ba;m.set(g,z);};
const BASE={};const MOV={};
for(const x of X){const {t,o,h,l,c,ing}=x.K,n=c.length,tg=TAGLIO(x);const s200=Z.prova("linea=sma(c,200);linea2=minimo(l,20);linea3=massimo(h,20);linea4=atr(14)",x.K),M=s200.linea,mi=s200.linea2,mx=s200.linea3,at=s200.linea4;
 const FR={},BM={};for(const q of H){const r=new Float64Array(n).fill(NaN);const b=[[0,0,0],[0,0,0]];for(let i=200;i+q<n;i++){r[i]=100*(c[i+q]/ing[i+1]-1);const w=t[i]<tg?0:1;b[w][0]+=r[i];b[w][1]+=r[i]>0;b[w][2]++;}FR[q]=r;BM[q]=b.map(z=>[z[0]/z[2],z[1]/z[2]]);}
 for(const f in F){let r;try{r=Z.prova(F[f],x.K);}catch(e){console.log(f,e.message);process.exit(1);}for(const [ar,v] of [[r.compra,1],[r.vendi,-1]]){if(!ar)continue;let ult=-9;for(let i=200;i+10<n;i++){if(!ar[i])continue;const w=t[i]<tg?0:1,te=v>0?c[i]>M[i]:c[i]<M[i],li=v>0?l[i]<=mi[i]:h[i]>=mx[i];
   for(const q of H){const e=v*(FR[q][i]-BM[q][w][0]),su=v>0?FR[q][i]>0:FR[q][i]<0,ba=v>0?BM[q][w][1]:1-BM[q][w][1],ea=e/(100*at[i]/c[i]);for(const [cx,ok] of [["sola",1],["tendenza",te],["livello",li],["tutto",te&&li]])if(ok)for(const g of [x.g,x.g=="azioni"?null:"mercati"])if(g)for(const p of [w,2])metti([f,cx,v,g,p,q].join("|"),t[i],e,su-ba,ea,ba);}}}}
 for(const f in N){const ar=Z.prova(N[f],x.K).compra;const as=[];for(const q of [1,5]){let a=0,k=0,b=0,z=0;for(let i=200;i+q<n;i++){const y=Math.abs(FR[q][i])/(100*at[i]/c[i]);b+=y;z++;if(ar[i]){a+=y;k++;}}for(const g of [x.g,x.g=="azioni"?null:"mercati"])if(g){const m=MOV[f+"|"+g+"|"+q]=MOV[f+"|"+g+"|"+q]||[0,0,0,0,0];m[0]+=a;m[1]+=k;m[2]+=b;m[3]+=z;}}let su=0,k=0,bs=0;for(let i=200;i+5<n;i++)if(ar[i]){k++;su+=FR[5][i]>0;}const m=MOV[f+"|"+(x.g=="azioni"?"azioni":"mercati")+"|su"]=MOV[f+"|"+(x.g=="azioni"?"azioni":"mercati")+"|su"]||[0,0,0];m[0]+=su;m[1]+=k;m[2]+=k*BM[5][1][1];}}
const S={};for(const ch in A){const m=[...A[ch].values()];let n=0,e=0,v=0,ea=0,ba=0;for(const z of m){n+=z[2];e+=z[0];v+=z[1];ea+=z[3];ba+=z[4];}const G2=m.map(z=>z[0]/z[2]),mu=G2.reduce((a,b)=>a+b,0)/G2.length,sd=Math.sqrt(G2.reduce((a,b)=>a+(b-mu)**2,0)/Math.max(1,G2.length-1));S[ch]={n,g:m.length,e:e/n,v:100*v/n,ea:ea/n,ba:100*ba/n,t:mu/(sd/Math.sqrt(m.length))};}
fs.writeFileSync(USC,JSON.stringify({S,MOV,nm:X.filter(x=>x.g!="azioni").length,na:X.filter(x=>x.g=="azioni").length,F,N}));
const f2=(z,d=2)=>z==null?"   -  ":z.toFixed(d).padStart(6);console.log("figura contesto verso | mercati: n, vinte in piu', vantaggio %, t (prima / dopo) | azioni: idem   [5 sedute]");
for(const f in F)for(const cx of ["sola","tendenza","livello","tutto"])for(const v of [1,-1]){const q=(g,p,H0=5)=>S[[f,cx,v,g,p,H0].join("|")];if(!q("mercati",2))continue;const r=g=>{const a=q(g,0),b=q(g,1),z=q(g,2);return z?String(z.n).padStart(6)+f2(z.v,1)+f2(z.e)+"  t"+f2(a&&a.t,1)+" /"+f2(b&&b.t,1):"";};console.log((f+" "+cx).padEnd(28),v>0?"su ":"giu","|",r("mercati"),"|",r("azioni"));}
for(const k in MOV)console.log(k,MOV[k].map(z=>+z.toFixed(1)).join(" "),k.endsWith("|su")?"su% "+(100*MOV[k][0]/MOV[k][1]).toFixed(1)+" norm "+(100*MOV[k][2]/MOV[k][1]).toFixed(1):"rapporto "+((MOV[k][0]/MOV[k][1])/(MOV[k][2]/MOV[k][3])).toFixed(3));
