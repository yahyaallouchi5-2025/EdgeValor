// tests/agente_statistica_9700.js - i conti dello Statistico contro esempi risolti a mano o contati per intero. node tests/agente_statistica_9700.js
const fs=require("fs"),path=require("path");const R=path.join(__dirname,"..");globalThis.EB_AGENTE={sa:{tx:(a)=>a,nu:String,pc:String,B:x=>x,con:()=>"",lingua:()=>"it"}};
(0,eval)(fs.readFileSync(path.join(R,"web/agente/3r_statistica.js"),"utf8"));const s=globalThis.EB_AGENTE.st;let ko=0,ok=0;
const v=(n,a,b,e=5e-4)=>{if(Math.abs(a-b)<=e)ok++;else{ko++;console.log("KO",n,a,"atteso",b);}};
const A1=[2.4,-1.1,.8,3,-.5,1.6,-2,1.9,.7,1.3],B1=[1.5,-1.4,1,1.9,-1.1,1.7,-2.8,1.5,.2,.6],d=A1.map((x,i)=>x-B1[i]);
let z=s.segni(d);v("segni k",z.k,8);v("segni p1",z.p1,56/1024,1e-9);v("segni p2",z.p2,112/1024,1e-9);
z=s.wilcoxon(d);v("wilcoxon T+",z.Tp,52);v("wilcoxon p",z.p,10/1024,1e-9);v("wilcoxon tipica",z.tip,.5,1e-9);
const T1=[1.8,-.6,2.5,.9,-1,3.1,1.2],L1=[-1,.4,-.8,1.1,-1,.2,-.5,.7];z=s.mann(T1,L1);v("mann T",z.T,71);v("mann quota",z.quota,43/56,1e-9);v("mann p esatto",z.p,598/6435,1e-9);v("mann z",z.z,1.684);v("mann V",z.V,74.13,.01);
z=s.vincite(14,20,1.3,1);v("pareggio",z.p0,1/2.3,1e-9);v("vincite p",z.p,.0152);v("wilson basso",z.ic[0],.481,1e-3);v("wilson alto",z.ic[1],.855,1e-3);v("vincite media",z.media,.61,1e-9);v("vincite p 50%",s.vincite(14,20,1,1).p,.0577);
v("servono 55%",s.servono(.55,.5),620,40);v("servono 60%",s.servono(.6,.5),160,12);v("servono 65%",s.servono(.65,.5),80,12);
const C1=[1.5,.8,-1,-1,2.2,-1,-.4,1.1,-1,1.9,.6,-.7];z=s.campione(C1);v("campione media",z.m,.25,1e-9);v("campione s",z.s,1.236,1e-3);v("campione rho",z.rho,-.35,.01);v("campione t",z.t,.701,1e-3);v("campione p",z.p,.498,1e-3);v("campione ic-",z.ic[0],-.54,.01);v("campione ic+",z.ic[1],1.04,.01);v("campione nec",z.nec,192,1);
for(const [n,t] of [[9,2.262],[11,2.201],[19,2.093],[29,2.045],[99,1.984],[299,1.968]])v("t "+n,s.tSoglia(n),t,1e-3);
z=s.forma([.4,-.3,.6,.1,-.5,.3,-4.2,.7,.2,-.1,.5,.9]);v("forma media",z.m,-.117,1e-3);v("forma mediana",z.me,.25,1e-9);v("forma s",z.s,1.35,1e-3);v("asimmetria",z.asim,-2.54,.01);v("curtosi",z.curt,5.37,.01);v("robusta",z.rob(-4.2),-8.6,.05);
z=s.bootstrap([2,-1,1.4,-1,3,-.8],undefined,{B:40000});v("bootstrap media",z.v,.6,1e-9);v("bootstrap es",z.es,.655,.01);v("bootstrap sotto",z.sotto,.192,.01);
z=s.rimescola([2,-1,-1,3,-1,1,-1],{B:40000});v("rimescola vero",z.vero,2);v("rimescola p95",z.p95,4);v("rimescola oltre",z.oltre,.486,.01);
z=s.monte([2,-1,-1,1.5,-1],6,{B:60000,f:.0001});v("monte in perdita",z.perde,.467,.012);
z=s.jack([.5,-1,.7,-1,6,-1,.4,-.6]);v("jack media",z.m,.5,1e-9);v("jack senza",z.senza,-.29,.01);v("jack es",z.es,.827,1e-3);v("jack fragile",+z.fragile,1);
v("50 regole su 20 operazioni",s.fortuna(s.binCoda(15,20,.5),50),.649,1e-3);v("falsi allarmi",s.binCoda(15,20,.5),.0207,1e-3);v("riconosce 60%",s.binCoda(15,20,.6),.126,1e-3);v("20 varianti",s.fortuna(.05,20),.6415,1e-3);
v("corr 60 giorni",s.corrSoglia(60),.254,1e-3);v("corr 60 giorni, 45 coppie",s.corrSoglia(60,45),.411,2e-3);v("corr 250 giorni",s.corrSoglia(250),.124,1e-3);v("corr 250, 6328 coppie",s.corrSoglia(250,6328),.278,2e-3);
z=s.alfa([2,-.9,2.7,1,-1,2.2,.7,1.3],[2,-.5,3,1,-1,2.5,.5,1.5]);v("beta",z.b,.962,1e-3);v("alfa",z.a,-.082,1e-3);v("alfa t",z.t,-.83,.01);v("alfa p",z.p,.44,.01);
// la curva normale nei punti noti
for(const [x,p] of [[0,.5],[1.96,.9750021],[-1.6448536,.05],[2.5758,.995],[3.5,.99976737]])v("normale "+x,s.PHI(x),p,2e-6);
// lo stesso seme da' sempre lo stesso numero
v("ripetibile",s.bootstrap(C1).ic[0],s.bootstrap(C1).ic[0],0);
console.log("statistica: "+ok+" conti giusti, "+ko+" sbagliati");if(ko)process.exit(1);
