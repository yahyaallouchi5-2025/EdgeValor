/* studi/indicatori/studio3.js - v9.700: lo stesso studio dei gruppi (studio2.js) sui singoli TITOLI americani, dal 2010, candele vere.
   Fonte: ramo "azioni", cartella lunghi (la storia che il grafico del titolo gia' mostra). Niente volumi: li' non ci sono.
   ATTENZIONE: sono le aziende di oggi, quindi quelle che ce l'hanno fatta. Il vantaggio e' sempre rispetto a un ingresso a caso sullo STESSO
   titolo, cosi' la crescita non conta, ma resta un piccolo aiuto per chi segue la tendenza: nel giudizio se ne tiene conto (compila.py).
   USO: node studio3.js <elenco titoli .json> <parte> <parti> <uscita> */
const fs=require("fs"),{R,segnale}=require("./regole.js"),[,,lista,parte="0",parti="1",usc="/tmp/ind3.json"]=process.argv,B=(process.env.STORIE||"/home/claude/ai/studio_ind/")+"azioni/lunghi/";
const src=fs.readFileSync(__dirname+"/studio.js","utf8"),conta=eval("("+src.slice(src.indexOf("function conta("),src.indexOf("const conti="))+")");
const USC=[["o",0],["g",5],["g",10],["g",20],["g",40],["s",2],["s",3],["s",4]],TAGLIO="2018-01-01",co=.08,g="azioni",giorno={},reg={},agg=(o,k,f)=>o[k]||(o[k]=f());
const T=JSON.parse(fs.readFileSync(lista)).filter((_,i)=>i%+parti==+parte),RR=R.filter(q=>!q.vol&&q.fam!="volumi");let fatti=0;const t0=Date.now();
for(const k of T){let d=JSON.parse(fs.readFileSync(B+k+".json")).d.filter(r=>r[1]>0&&r[4]>0);if(d.length<3000)continue;d=d.map(r=>[r[0],r[1],Math.max(r[1],r[2],r[4]),Math.min(r[1],r[3],r[4]),r[4]]);
 const K={t:d.map(r=>Date.parse(r[0])),o:d.map(r=>r[1]),h:d.map(r=>r[2]),l:d.map(r=>r[3]),c:d.map(r=>r[4]),v:null},L=d.length,da=260,fine=L-1,LO=Float64Array.from(K.o,Math.log),r=new Float64Array(L);for(let j=0;j<L-1;j++)r[j]=LO[j+1]-LO[j];
 const vo=new Float64Array(L);{let s=0;for(let j=0;j<L;j++){s+=r[j]*r[j]-(j>=60?r[j-60]*r[j-60]:0);vo[j]=Math.sqrt(Math.max(1e-10,s/Math.min(60,j+1)));}}
 const D=d.map(x=>x[0]),ic=D.findIndex(x=>x>=TAGLIO);if(ic<da+500)continue;const med=[(LO[ic]-LO[da])/(ic-da),(LO[fine]-LO[ic])/(fine-ic)];
 const atr=EB_LAB.prova("atr(14)",K).linea,X={LO,C:Float64Array.from(K.c),A:Float64Array.from(atr,v=>v==null?NaN:v),co:co/100},fam={},nf={};
 const metti=(nome,P)=>{const m=[0,0],n=[0,0];for(let j=da;j<fine;j++){const q=j<ic?0:1;m[q]+=P[j];n[q]++;}m[0]/=n[0];m[1]/=n[1];const o=agg(giorno,g+"|"+nome,()=>({}));for(let j=da;j<fine;j++){const q=j<ic?0:1,v=((P[j]-m[q])*(r[j]-med[q])-Math.abs(P[j]-P[j-1])*co/200)/vo[j-1];const x=o[D[j+1]]||(o[D[j+1]]=[0,0]);x[0]+=v;x[1]++;}};
 for(const q of RR){const s=segnale(q,K);if(!s)continue;const ei=[],ed=[];for(let i=0;i<L-1;i++)if(s[i]){ei.push(i);ed.push(s[i]);}if(ei.length<8)continue;
  const P=fam[q.fam]||(fam[q.fam]=new Float64Array(L));for(const [t,u] of [["o",0],["g",10]]){const ops=[];conta(X,ei,ed,ei.length,t,u,0,da,fine,0,ops);nf[q.fam]=(nf[q.fam]||0)+1;for(const o of ops)for(let j=o[0];j<o[1];j++)P[j]+=o[2];}
  for(const vs of [0,1])for(const [t,u] of USC){const a=conta(X,ei,ed,ei.length,t,u,vs,da,ic,med[0]),b=conta(X,ei,ed,ei.length,t,u,vs,ic,fine,med[1]),z=agg(reg,g+"|"+q.k+"|"+t+u+"|"+vs,()=>({fam:q.fam,a:[0,0,0,0,0],b:[0,0,0,0,0,0]}));
   if(a.n>=12){z.a[0]+=a.t;z.a[1]+=a.m*1e4;z.a[2]++;z.a[3]+=a.t>0;z.a[4]+=a.n;}if(b.n>=12){z.b[0]+=b.t;z.b[1]+=b.m*1e4;z.b[2]++;z.b[3]+=b.t>0;z.b[4]+=b.n;z.b[5]+=b.w;}}}
 const S=EB_LAB.stagione(K);for(const f in fam){const P=fam[f];for(let j=0;j<L;j++)P[j]/=nf[f];metti(f,P);const F=new Float64Array(L);let q=0;for(let j=1;j<L;j++)if(S[j-1]!=null){F[j]=S[j-1]*P[j]>0?P[j]:0;q++;}if(q>500)metti(f+"+stagione",F);}
 {const P=new Float64Array(L);let q=0;for(let j=1;j<L;j++)if(S[j-1]!=null){P[j]=Math.sign(S[j-1]);q++;}if(q>500)metti("stagionalita",P);}
 if(++fatti%20==0)process.stderr.write(fatti+" "+((Date.now()-t0)/1000).toFixed(0)+"s · ");}
fs.writeFileSync(usc,JSON.stringify({giorno,reg,fatti}));console.error("\nfatto",fatti,"titoli in",((Date.now()-t0)/1000).toFixed(0)+"s");
