// Che cosa succede nelle 4 settimane dopo le giornate con la stessa tendenza di oggi, mercato per mercato. Uso: D1X=/percorso/d1x/ node tendenza.js
const fs=require("fs"),D=(process.env.D1X||"d1x/");
function dopo(p,H=20){const n=p.length;if(n<1500)return null;const som=[0];for(let i=0;i<n;i++)som.push(som[i]+p[i]);
 const st=i=>{const d=p[i]/((som[i+1]-som[i-199])/200)-1,r=p[i]/p[i-63]-1;return d>.01&&r>0?1:d<-.01&&r<0?-1:0;},ora=st(n-1);
 let tot=0,su0=0;const F=[],G=[];let ind=0,ult=-99;for(let i=220;i+H<n;i++){const f=p[i+H]/p[i]-1;tot++;if(f>0)su0++;if(st(i)==ora){let m=0;for(let k=1;k<=H;k++)m=Math.min(m,p[i+k]/p[i]-1);F.push(f);G.push(m);if(i-ult>=H){ind++;ult=i;}}}
 if(ind<12)return null;F.sort((a,b)=>a-b);G.sort((a,b)=>a-b);const su=F.filter(x=>x>0).length/F.length,b=su0/tot;return {ora,n:F.length,ind,su:100*su,base:100*b,med:100*F[F.length>>1],dd:-100*G[Math.floor(.1*G.length)],z:(su-b)/Math.sqrt(b*(1-b)/ind)};}
let c=0,s=0;for(const f of fs.readdirSync(D)){const j=JSON.parse(fs.readFileSync(D+f)),p=(j.d||j).filter(r=>r[4]>0).map(r=>+r[4]);const t=Date.now(),r=dopo(p);if(!r)continue;c++;if(Math.abs(r.z)>=2)s++;console.log(f.replace(".json","").padEnd(16),"stato",r.ora,"casi",r.ind,"su",r.su.toFixed(0),"base",r.base.toFixed(0),"z",r.z.toFixed(1),"mediana",r.med.toFixed(1),"dd10",r.dd.toFixed(1),(Date.now()-t)+"ms");}
console.log(c,"mercati,",s,"con differenza vera");
