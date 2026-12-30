/* studi/indicatori/studio2.js - v9.700: seconda parte dello studio. La prima (studio.js) dice che scegliere l'indicatore migliore del passato
   sul SINGOLO mercato non regge (dopo va bene circa una volta su due). Qui si guardano i GRUPPI di mercati simili, dove i casi sono molti di piu':
   1. FAMIGLIE per gruppo: media di tutte le regole della famiglia su tutti i mercati del gruppo, giorno per giorno (cosi' mercati che si muovono
      insieme non contano due volte), nei due periodi separati.
   2. REGOLA E USCITA per gruppo: scelte sul primo periodo sulla media di tutti i mercati del gruppo, controllate sul secondo.
   3. STAGIONALITA' COME FILTRO (Ya, 30/12/2026): le stesse posizioni, tenute solo quando la stagionalita' degli anni PRIMA va nello stesso verso.
   4. ADATTIVI contro FISSI: la stessa idea con il periodo che si adatta e con quello fisso.
   USO: node studio2.js <cartella di studio.js> <file uscita> */
const fs=require("fs"),{G,K:serie}=require("./storie.js"),{R,segnale}=require("./regole.js"),[,,dove="/tmp/ind",usc="/tmp/ind2.json",solo=""]=process.argv;
const src=fs.readFileSync(__dirname+"/studio.js","utf8"),conta=eval("("+src.slice(src.indexOf("function conta("),src.indexOf("const conti="))+")");
const USC=[["o",0],["g",5],["g",10],["g",20],["g",40],["s",2],["s",3],["s",4]],FAM=["tendenza","momentum","oscillatori","ciclo","detrend","divergenza","range","volatilita","pivot","candele","stagionalita"];
const GR={forex:"forex",cross:"cross",emergenti:"emergenti",metalli:"metalli",energia:"materie",agricoli:"materie",azionario:"azionario",settori:"azionario",obbligazioni:"obbligazioni",dollaro:"forex",crypto:"crypto"},SALTA=new Set(["GSPC.INDX","NDX.INDX","DJI.INDX","STOXX50E.INDX","FTSE.INDX","UUP.US","XAUEUR.FOREX","XAGUSD.FOREX","GLD.US"]);   // doppioni dello stesso mercato (contano una volta sola) e fonti con aperture non vere: al loro posto SPY, QQQ, DIA e SLV
// data che divide i due periodi: la meta' della storia disponibile (crypto: quasi tutte nate dal 2017 in poi)
const TAGLIO=g=>g=="crypto"?"2021-01-01":"2016-01-01";
const giorno={},reg={},stag={},T0=Date.now();const agg=(o,k,f)=>o[k]||(o[k]=f());
for(const k in G){const f=dove+"/"+k+".json";if(!fs.existsSync(f)||SALTA.has(k))continue;if(solo&&GR[G[k].g]!=solo)continue;const J=JSON.parse(fs.readFileSync(f)),g=GR[G[k].g],K=serie(G[k]),L=K.c.length,anno=g=="crypto"?365:252,da=260,fine=L-1;if(L<1300)continue;
 const O=Float64Array.from(K.ing),LO=O.map(Math.log),r=new Float64Array(L);for(let j=0;j<L-1;j++)r[j]=LO[j+1]-LO[j];
 // volatilita' degli ultimi 60 giorni: ogni mercato pesa uguale nella media del gruppo
 const vo=new Float64Array(L);{let s=0;for(let j=0;j<L;j++){s+=r[j]*r[j]-(j>=60?r[j-60]*r[j-60]:0);vo[j]=Math.sqrt(Math.max(1e-10,s/Math.min(60,j+1)));}}
 const S=EB_LAB.stagione(K),D=G[k].d.map(x=>x[0]),co=G[k].costo/200;
 // rendimento medio usato per togliere la tendenza di fondo: solo quello del periodo (prima o seconda parte)
 const taglio=TAGLIO(g),ic=Math.max(da,Math.min(fine,D.findIndex(d=>d>=taglio)));const mr=[0,0];{let a=0,n=0;for(let j=da;j<ic;j++){a+=r[j];n++;}mr[0]=n?a/n:0;a=0;n=0;for(let j=ic;j<fine;j++){a+=r[j];n++;}mr[1]=n?a/n:0;}
 const metti=(nome,P)=>{const m=[0,0],n=[0,0];for(let j=da;j<fine;j++){const q=j<ic?0:1;m[q]+=P[j];n[q]++;}m[0]/=n[0]||1;m[1]/=n[1]||1;const o=agg(giorno,g+"|"+nome,()=>({}));for(let j=da;j<fine;j++){const q=j<ic?0:1,v=((P[j]-m[q])*(r[j]-mr[q])-Math.abs(P[j]-P[j-1])*co)/vo[j-1];const x=o[D[j+1]]||(o[D[j+1]]=[0,0]);x[0]+=v;x[1]++;}};
 for(const fm in J.fam){const Q=J.fam[fm].Pq,P=new Float64Array(L);for(let j=0;j<Q.length;j++)P[da+j]=Q[j]/100;metti(fm,P);
  const F=new Float64Array(L);for(let j=1;j<L;j++)F[j]=S[j-1]!=null&&S[j-1]*P[j]>0?P[j]:0;if(S.some(v=>v!=null))metti(fm+"+stagione",F);}
 {const P=new Float64Array(L);let q=0;for(let j=1;j<L;j++)if(S[j-1]!=null){P[j]=Math.sign(S[j-1]);q++;}if(q>500)metti("stagionalita",P);}
 // regole e uscite, senza scelta: somma dei t dei due periodi per gruppo
 const atr=EB_LAB.prova("atr(14)",K).linea,X={LO,C:Float64Array.from(K.c),A:Float64Array.from(atr,v=>v==null?NaN:v),co:G[k].costo/100},med=[(LO[ic]-LO[da])/Math.max(1,ic-da),(LO[fine]-LO[ic])/Math.max(1,fine-ic)];
 for(const q of R){if(q.vol||q.fam=="volumi")continue;const s=segnale(q,K);if(!s)continue;const ei=[],ed=[];for(let i=0;i<L-1;i++)if(s[i]){ei.push(i);ed.push(s[i]);}if(ei.length<8)continue;
  for(const vs of ["azionario","crypto"].includes(g)?[0,1]:[0])for(const [t,u] of USC){const a=ic-da>500?conta(X,ei,ed,ei.length,t,u,vs,da,ic,med[0]):null,b=fine-ic>500?conta(X,ei,ed,ei.length,t,u,vs,ic,fine,med[1]):null,z=agg(reg,g+"|"+q.k+"|"+t+u+"|"+vs,()=>({fam:q.fam,a:[],b:[]}));if(a&&a.n>=12)z.a.push([a.t,a.m*1e4,a.n,a.w,k]);if(b&&b.n>=12)z.b.push([b.t,b.m*1e4,b.n,b.w,k]);}}
 process.stderr.write(k+" ");}
const nw=v=>{const n=v.length;if(n<250)return null;const m=v.reduce((a,b)=>a+b,0)/n;let g0=0;for(const x of v)g0+=(x-m)**2;g0/=n;let s=g0;for(let l=1;l<=5;l++){let c=0;for(let j=l;j<n;j++)c+=(v[j]-m)*(v[j-l]-m);s+=2*(1-l/6)*c/n;}s=Math.max(s,g0*.2);return {ir:+(m/Math.sqrt(g0)*Math.sqrt(252)).toFixed(2),t:+(m/Math.sqrt(s/n)).toFixed(2),n};};
const fam={};for(const k in giorno){const D=Object.keys(giorno[k]).sort(),a=[],b=[],t=[];for(const d of D){const x=giorno[k][d],v=x[0]/x[1];(d<TAGLIO(k.split("|")[0])?a:b).push(v);t.push(v);}fam[k]={a:nw(a),b:nw(b),t:nw(t)};}
const me=v=>v.length?v.reduce((a,b)=>a+b,0)/v.length:0,rg={};for(const k in reg){const z=reg[k];if(z.a.length<1&&z.b.length<2)continue;rg[k]={fam:z.fam,ta:+me(z.a.map(x=>x[0])).toFixed(2),na:z.a.length,pa:z.a.filter(x=>x[0]>0).length,tb:+me(z.b.map(x=>x[0])).toFixed(2),nb:z.b.length,pb:z.b.filter(x=>x[0]>0).length,xb:+me(z.b.map(x=>x[1])).toFixed(1),wb:+(100*z.b.reduce((s,x)=>s+x[3],0)/Math.max(1,z.b.reduce((s,x)=>s+x[2],0))).toFixed(1),ob:z.b.reduce((s,x)=>s+x[2],0)};}
fs.writeFileSync(usc,JSON.stringify({fam,reg:rg}));console.error("\nfatto in",((Date.now()-T0)/1000).toFixed(0)+"s",Object.keys(rg).length,"combinazioni");
