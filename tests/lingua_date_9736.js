// v9.736 date in inglese col mese a lettere, e frasi del dizionario con un numero fisso. node tests/lingua_date_9736.js
const fs=require("fs"),s=fs.readFileSync(__dirname+"/../web/js/00t_lingua.js","utf8");let ko=0;const ok=(a,b,t)=>{if(a!==b){ko++;console.log("ERRORE",t,JSON.stringify(a),"atteso",JSON.stringify(b));}};
const pezzo=(a,b)=>{const i=s.indexOf(a);return s.slice(i,s.indexOf(b,i));};
const EB_EN={"Forza #/100":"Strength #/100","ultimo anno # → ultimi 3 mesi #":"last year # → last 3 months #","Svolta confermata &#9650; al rialzo #":"Confirmed turn ▲ up #"};
const f=new Function("EB_EN",pezzo(" let FISSE=[]"," const NUM=")+";fisse();return {dateEn,FISSE};")(EB_EN);
for(const [a,b] of [["since 10/12/2026","since 10 Dec 2026"],["28/12 08:30","28 Dec 08:30"],["24/7","24/7"],["50/200","50/200"],["12/26/9","12/26/9"],["53/47","53/47"],["01/12/2026-05/12/2026","1 Dec 2026-5 Dec 2026"],["20/12.5","20/12.5"],["no date","no date"],["https://x.y/10/12/a","https://x.y/10/12/a"]])ok(f.dateEn(a),b,"data");
const cerca=k=>{for(const [r,v] of f.FISSE){const m=r.exec(k);if(m){let i=1;return v.replace(/#/g,()=>m[i++]);}}return null;};
ok(cerca("Forza 72/100"),"Strength 72/100","fissa");ok(cerca("ultimo anno +0,02 → ultimi 3 mesi −0,25"),"last year +0,02 → last 3 months −0,25","fissa");ok(cerca("Svolta confermata ▲ al rialzo 5"),"Confirmed turn ▲ up 5","fissa");ok(cerca("Forza 72"),null,"fissa");
console.log(ko?ko+" errori":"OK");process.exit(ko?1:0);
