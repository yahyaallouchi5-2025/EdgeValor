/* studi/indicatori/originali.js - v9.700: i due indicatori DISEGNATI DA EDGEVALOR per i gruppi dove il passato dice qualcosa (crypto e cambi
   incrociati). Sei disegni per gruppo, quattro uscite: la scelta si fa SOLO sul primo periodo (media dei t), il secondo si guarda una volta sola.
   Per ogni disegno: quanti mercati battono il caso (prima e dopo) e il risultato in soldi, costi inclusi, contro il mercato tenuto fermo.
   USO: node originali.js */
const P=__dirname+"/../../web/js/";global.EB_LAB=require(P+"13e_laboratorio.js");global.EB_IND=require(P+"13d_indicatori.js");const {G,K}=require("./storie.js");
const D={crypto:{
 onda3:"isto=(perc(roc(c,20),250)+perc(roc(c,60),250)+perc(roc(c,120),250))/3-50;linea=ema(isto,5);compra=su(linea,0);vendi=giu(linea,0)",
 onda2:"isto=(perc(roc(c,20),250)+perc(roc(c,60),250))/2-50;linea=ema(isto,5);compra=su(linea,10);vendi=giu(linea,-10)",
 ondaT:"isto=(segno(c-sma(c,20))+segno(c-sma(c,50))+segno(c-sma(c,100)))/3*100;linea=ema(isto,5);compra=su(linea,30);vendi=giu(linea,-30)",
 ondaE:"isto=roc(c,30)/vol(30)*eff(c,30)*100;linea=ema(isto,5);compra=su(linea,0);vendi=giu(linea,0)",
 ondaA:"linea=perc(c/sma(c,adatta(20,60)),250)-50;compra=su(linea,10);vendi=giu(linea,-10)",
 ondaM:"isto=(ema(c,20)-ema(c,50))/atr(20);linea=ema(isto,5);compra=su(linea,0);vendi=giu(linea,0)"},
 cross:{
 ela1:"linea=((rsi(c,21)-50)/8+z(c,50))/2;compra=su(linea,-1.5);vendi=giu(linea,1.5)",
 ela2:"linea=(z(c,20)+z(c,50)+z(c,100))/3;compra=su(linea,-1.5);vendi=giu(linea,1.5)",
 ela3:"linea=(perc(c/sma(c,50),250)+perc(c/sma(c,100),250))/2;compra=su(linea,8);vendi=giu(linea,92)",
 ela4:"linea=ema(z(c,60),3);compra=su(linea,-2);vendi=giu(linea,2)",
 ela5:"linea=((rsi(c,21)-50)/8+z(c,50))/2;compra=su(linea,-1.8);vendi=giu(linea,1.8)",
 ela6:"a=(c-sma(c,60))/atr(60);linea=ema(a,3);compra=su(linea,-3.5);vendi=giu(linea,3.5)"}};
const T={crypto:"2021-01-01",cross:"2016-01-01"},U=[{t:"opposto"},{t:"giorni",n:20},{t:"giorni",n:40},{t:"stop",k:3}],me=v=>v.length?v.reduce((p,q)=>p+q,0)/v.length:0,med=v=>v.length?v.slice().sort((a,b)=>a-b)[v.length>>1]:null;
function capitale(k,z,da,a,co){const O=k.o,ap=new Map(z.ops.map(p=>[p.i,p]));let e=1,cur=null,pk=1,dd=0,pm=1,dm=0;for(let i=da;i<=a;i++){if(cur&&cur.u==i)cur=null;if(!cur&&ap.has(i)){cur=ap.get(i);e*=1-co/100;}pk=Math.max(pk,e);dd=Math.min(dd,e/pk-1);const m=O[i]/O[da];pm=Math.max(pm,m);dm=Math.min(dm,m/pm-1);if(cur&&i<a&&O[i+1]>0)e*=Math.max(.01,1+cur.d*(O[i+1]/O[i]-1));}const an=(k.t[a]-k.t[da])/3.15576e10,y=v=>(Math.pow(Math.max(.001,v),1/an)-1)*100;return [y(e),y(O[a]/O[da]),dd*100,dm*100];}
for(const g in D){const M=Object.values(G).filter(x=>x.g==g),out=[];for(const n in D[g])for(const u of U){const a=[],b=[],sa=[],sb=[];for(const x of M){const k=K(x),s=EB_LAB.prova(D[g][n],k);if(s.err)throw new Error(n+" "+s.err);const sig=k.c.map((_,i)=>s.compra[i]?1:s.vendi[i]?-1:0),K2=Object.assign({},k,{o:k.ing}),ic=x.d.findIndex(r=>r[0]>=T[g]),L=k.c.length;
   if(ic>800){const z=EB_LAB.collauda(K2,sig,{da:300,a:ic,costo:x.costo,uscita:u});if(z.n>=10){a.push(z.t);sa.push(capitale(K2,z,300,ic,x.costo));}}if(L-ic>400){const da=Math.max(300,ic),z=EB_LAB.collauda(K2,sig,{da,a:L-1,costo:x.costo,uscita:u});if(z.n>=8){b.push(z.t);sb.push(capitale(K2,z,da,L-1,x.costo));}}}
   const so=v=>`${v.filter(x=>x[0]>0).length}/${v.length} ${(med(v.map(x=>x[0]))||0).toFixed(1)}%/a (merc ${(med(v.map(x=>x[1]))||0).toFixed(1)}) dd ${(med(v.map(x=>x[2]))||0).toFixed(0)} (${(med(v.map(x=>x[3]))||0).toFixed(0)})`;
   out.push([n+" "+u.t+(u.n||u.k||""),me(a),a.filter(v=>v>0).length+"/"+a.length,me(b),b.filter(v=>v>0).length+"/"+b.length,so(sa),so(sb)]);}
 out.sort((p,q)=>q[1]-p[1]);console.log("==",g);out.slice(0,10).forEach(r=>console.log("  ",r[0].padEnd(18),"prima",r[1].toFixed(2),r[2],"| dopo",r[3].toFixed(2),r[4],"| in soldi prima",r[5],"| dopo",r[6]));}
