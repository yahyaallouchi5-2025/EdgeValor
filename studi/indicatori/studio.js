/* studi/indicatori/studio.js - v9.700 STUDIO: quale indicatore e' piu' adatto a ogni mercato, misurato e non raccontato.
   USO: node studio.js <parte> <parti> <cartella uscita>        (es. node studio.js 0 2 /tmp/ind)
   METODO
   1. 344 regole (regole.js) su 106 mercati (storie.js, dal 2000), candele giornaliere vere, segnale alla chiusura e ingresso al primo prezzo davvero comprabile (storie.js, ingresso).
   2. La storia si taglia in due: il primo 60% SCEGLIE (regola, uscita e verso), l'ultimo 40% CONTROLLA. Nessun valore si ritocca dopo.
   3. Vantaggio = risultato dell'operazione, tolti i costi, meno quello di una posizione uguale tenuta per lo stesso tempo in un giorno qualsiasi:
      cosi' un mercato che sale sempre non fa sembrare bravo un indicatore.
   4. Fortuna: con migliaia di prove qualcuno sembra buono per caso. 200 volte si spostano i segnali di un numero di giorni a caso e si rifa' TUTTA la
      scelta: p = quante volte il migliore per caso batte il migliore vero.
   5. Famiglie: la media di tutte le regole della famiglia (nessuna scelta), nei due periodi separati: dice se e' l'idea a funzionare, non un valore. */
const fs=require("fs"),{G,K:serie}=require("./storie.js"),{R,segnale}=require("./regole.js"),[,,parte="0",parti="1",dove="/tmp/ind"]=process.argv;fs.mkdirSync(dove,{recursive:true});
const USC=[["o",0],["g",5],["g",10],["g",20],["g",40],["s",2],["s",3],["s",4]],GIRI=+(process.env.GIRI||200),FAM=["tendenza","momentum","oscillatori","ciclo","detrend","divergenza","range","volatilita","pivot","candele","volumi"];
let seme=20261230;const caso=()=>(seme=(seme*48271)%2147483647)/2147483647;
// eventi (indice, verso) -> conti delle operazioni nel tratto [da, a): solo somme, veloce; con "ops" restituisce anche l'elenco
function conta(X,ei,ed,ne,t,k,vs,da,a,med,ops){const {LO,C,A}=X;let n=0,s=0,q=0,w=0,e=0,tot=0;while(e<ne&&ei[e]<da-1)e++;
 while(e<ne){if(vs&&ed[e]!=vs){e++;continue;}const i0=ei[e]+1,d=ed[e];if(i0>=a)break;let u=-1,f=e+1;
  if(t=="o"){while(f<ne&&ed[f]==d)f++;u=f<ne?ei[f]+1:-1;}
  else if(t=="g"){while(f<ne&&ed[f]==d)f++;const z=i0+k;u=f<ne&&ei[f]+1<z?ei[f]+1:z;}
  else{while(f<ne&&ed[f]==d)f++;const lim=f<ne?ei[f]:a;let st=null;u=-1;for(let i=i0;i<Math.min(lim,a);i++){const at=A[i];if(at!==at)continue;const v=C[i]-d*k*at;st=st==null?v:d>0?(v>st?v:st):(v<st?v:st);if(d>0?C[i]<st:C[i]>st){u=i+1;break;}}if(u<0)u=lim<a?lim+1:-1;}
  if(u<0||u>a)break;const lr=d*(LO[u]-LO[i0]),x=lr-d*med*(u-i0)-X.co;n++;s+=x;q+=x*x;if(lr-X.co>0)w++;tot+=u-i0;if(ops)ops.push([i0,u,d,lr-X.co,x]);
  while(e<ne&&ei[e]<u-1)e++;}
 if(n<2)return {n,t:0,m:0,w,tot};const m=s/n,sd=Math.sqrt(Math.max(1e-18,(q-n*m*m)/(n-1)));return {n,m,t:m/sd*Math.sqrt(n),w,tot};}
// vendita allo scoperto: se il prezzo raddoppia si perde il 100%, se dimezza si guadagna il 50% (corretto il 30/12/2026: prima era ingresso/uscita-1)
const conti=(X,ops,da,a)=>{const n=ops.length;if(!n)return {n:0};const r=ops.map(o=>o[2]*(Math.exp(X.LO[o[1]]-X.LO[o[0]])-1)-X.co),g=r.filter(v=>v>0),p=r.filter(v=>v<=0),S=v=>v.reduce((s,x)=>s+x,0);let eq=1,pk=1,dd=0,fp=0,mp=0;for(const v of r){eq*=1+v;pk=Math.max(pk,eq);dd=Math.min(dd,eq/pk-1);fp=v<=0?fp+1:0;mp=Math.max(mp,fp);}
 const y=(a-da)/X.anno,c=(v,d=2)=>+v.toFixed(d);return {n,w:c(g.length/n*100,0),m:c(S(r)/n*100),x:c(S(ops.map(o=>o[4]))/n*100),gm:c(g.length?S(g)/g.length*100:0),pm:c(p.length?S(p)/p.length*100:0),pf:p.length&&S(p)<0?c(-S(g)/S(p)):null,dd:c(dd*100,1),mp,gg:c(ops.reduce((s,o)=>s+o[1]-o[0],0)/n,0),esp:c(ops.reduce((s,o)=>s+o[1]-o[0],0)/(a-da)*100,0),an:c((Math.pow(eq,1/y)-1)*100,1)};};
// vantaggio giornaliero di un insieme di posizioni: rapporto annuo e t con errore corretto per la dipendenza (Newey-West, 5 ritardi)
function giorni(P,X,da,a){const n=a-da;let mp=0,mr=0;for(let j=da;j<a;j++){mp+=P[j];mr+=X.r[j];}mp/=n;mr/=n;const z=new Float64Array(n);let m=0;for(let j=da;j<a;j++){z[j-da]=(P[j]-mp)*(X.r[j]-mr)-Math.abs(P[j]-(j?P[j-1]:0))*X.co/2;m+=z[j-da];}m/=n;let g0=0;for(const v of z)g0+=(v-m)**2;g0/=n;let nw=g0;for(let l=1;l<=5;l++){let g=0;for(let j=l;j<n;j++)g+=(z[j]-m)*(z[j-l]-m);nw+=2*(1-l/6)*g/n;}nw=Math.max(nw,g0*.2);return g0>0?{ir:+(m/Math.sqrt(g0)*Math.sqrt(X.anno)).toFixed(2),t:+(m/Math.sqrt(nw/n)).toFixed(2),an:+(m*X.anno*100).toFixed(2)}:{ir:0,t:0,an:0};}
const chiavi=Object.keys(G).filter((_,i)=>i%+parti==+parte);
for(const k of chiavi){const f=dove+"/"+k+".json";if(fs.existsSync(f))continue;const t0=Date.now(),g=G[k],K=serie(g),L=K.c.length,O=Float64Array.from(K.ing),LO=O.map(Math.log),C=Float64Array.from(K.c),atr=EB_LAB.prova("atr(14)",K).linea,A=Float64Array.from(atr,v=>v==null?NaN:v),r=new Float64Array(L);for(let j=0;j<L-1;j++)r[j]=LO[j+1]-LO[j];
 const gg=(K.t[L-1]-K.t[0])/864e5/(L-1),X={LO,C,A,r,co:g.costo/100,anno:gg<1.1?365:252},da=260,mez=Math.round(da+(L-da)*.6),fine=L-1,med=(LO[mez]-LO[da])/(mez-da),med2=(LO[fine]-LO[mez])/(fine-mez);
 const versi=["azionario","settori","crypto","obbligazioni"].includes(g.g)?[0,1]:[0],EV=[];
 for(const q of R){if(q.vol||q.fam=="volumi")continue;const s=segnale(q,K);if(!s)continue;const ei=[],ed=[];for(let i=0;i<L-1;i++)if(s[i]){ei.push(i);ed.push(s[i]);}if(ei.length>=8)EV.push({q,ei:Int32Array.from(ei),ed:Int8Array.from(ed)});}
 // ---- 1) scelta sul primo tratto, controllo sul secondo
 const MIN=20,scegli=(EV,med,tutte)=>{const B={};for(const e of EV)for(const [t,u] of USC)for(const v of versi){const z=conta(X,e.ei,e.ed,e.ei.length,t,u,v,da,mez,med);if(z.n<MIN)continue;if(tutte)tutte.push([e,t,u,v,z.t]);const b=B[e.q.fam];if(!b||z.t>b.z.t)B[e.q.fam]={e,t,u,v,z};}return B;};
 const tutte=[],B=scegli(EV,med,tutte);
 const dopo=(e,t,u,v)=>{const ops=[];const z=conta(X,e.ei,e.ed,e.ei.length,t,u,v,mez,fine,med2,ops);return {z,ops};};
 // quanto la classifica del primo tratto si ripete nel secondo (correlazione dei ranghi su tutte le prove con abbastanza operazioni)
 const cp=tutte.map(([e,t,u,v,ts])=>{const z=conta(X,e.ei,e.ed,e.ei.length,t,u,v,mez,fine,med2);return z.n>=10?[ts,z.t]:null;}).filter(Boolean),rg=a=>{const o=a.map((v,i)=>[v,i]).sort((p,q)=>p[0]-q[0]),s=[];o.forEach((p,i)=>s[p[1]]=i);return s;},ra=rg(cp.map(p=>p[0])),rb=rg(cp.map(p=>p[1])),nn=cp.length,ic=nn>20?1-6*ra.reduce((s,v,i)=>s+(v-rb[i])**2,0)/(nn*(nn*nn-1)):null;
 // ---- 2) fortuna: stessa scelta con i segnali spostati
 const top={},tt=Math.max(...Object.values(B).map(b=>b.z.t)),nul=[],nf={};for(const f of FAM)nf[f]=[];
 if(L>=2600)for(let z=0;z<GIRI;z++){const len=mez-da,s=60+Math.floor(caso()*(len-120)),E2=EV.map(e=>{const a=[];for(let j=0;j<e.ei.length;j++){const i=e.ei[j];if(i<da-1||i>=mez-1)continue;a.push([da-1+((i-da+1+s)%len),e.ed[j]]);}a.sort((p,q)=>p[0]-q[0]);return {q:e.q,ei:Int32Array.from(a,p=>p[0]),ed:Int8Array.from(a,p=>p[1])};}),b=scegli(E2,med);let m=-9;for(const f in b){nf[f].push(b[f].z.t);m=Math.max(m,b[f].z.t);}nul.push(m);}
 const pv=(a,t)=>a.length?+((1+a.filter(v=>v>=t).length)/(1+a.length)).toFixed(3):null;
 // ---- 3) famiglie intere, senza scelta: media di tutte le regole, uscita sul segnale opposto e dopo 10 giorni
 const fam={};for(const f of FAM){const es=EV.filter(e=>e.q.fam==f);if(!es.length)continue;const P=new Float64Array(L);let n=0;for(const e of es)for(const [t,u] of [["o",0],["g",10]]){const ops=[];conta(X,e.ei,e.ed,e.ei.length,t,u,0,da,fine,0,ops);n++;for(const o of ops)for(let j=o[0];j<o[1];j++)P[j]+=o[2];}for(let j=0;j<L;j++)P[j]/=n;
  const b=B[f],u=b&&dopo(b.e,b.t,b.u,b.v),oi=[];if(b)conta(X,b.e.ei,b.e.ed,b.e.ei.length,b.t,b.u,b.v,da,mez,med,oi);
  fam[f]={n:es.length,a:giorni(P,X,da,mez),b:giorni(P,X,mez,fine),tt:giorni(P,X,da,fine),...b?{r:b.e.q.k,g:b.e.q.g,u:[b.t,b.u],v:b.v,t1:+b.z.t.toFixed(2),t2:+u.z.t.toFixed(2),p:pv(nf[f],b.z.t),pr:conti(X,oi,da,mez),do:conti(X,u.ops,mez,fine)}:{},P:null};fam[f].Pq=Array.from(P.slice(da,fine),v=>Math.round(v*100));}
 const H=(i,j)=>{let pk=-1e9,dd=0;for(let q=i;q<=j;q++){pk=Math.max(pk,LO[q]);dd=Math.min(dd,LO[q]-pk);}return {an:+((Math.exp((LO[j]-LO[i])/((j-i)/X.anno))-1)*100).toFixed(1),dd:+((Math.exp(dd)-1)*100).toFixed(1)};};
 const D=g.d.map(x=>x[0]);fs.writeFileSync(f,JSON.stringify({k,g:g.g,nome:g.nome,da:g.da||null,L,d0:D[da],d1:D[mez],d2:D[fine],corta:L<2600,prove:tutte.length,ic:ic==null?null:+ic.toFixed(3),p:pv(nul,tt),hold:[H(da,mez),H(mez,fine)],fam,giorni:D.slice(da,fine),r:Array.from(r.slice(da,fine),v=>+(v*1e4).toFixed(1))}));
 const m=Object.entries(fam).filter(([,x])=>x.r).sort((a,b)=>b[1].t1-a[1].t1)[0];console.log(k.padEnd(18),L,"prove",tutte.length,"p",pv(nul,tt),"ic",ic==null?"-":ic.toFixed(2),"| migliore",m?m[1].r+" "+m[1].u.join("")+" v"+m[1].v+" t1 "+m[1].t1+" -> t2 "+m[1].t2+" n "+m[1].do.n+" w "+m[1].do.w+"% x "+m[1].do.x:"-","|",((Date.now()-t0)/1000).toFixed(1)+"s");}
