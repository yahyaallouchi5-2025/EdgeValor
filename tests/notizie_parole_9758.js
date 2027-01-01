// v9.758 notizie-parole: dalla risposta del modello alle voci pulite. Uso: node tests/notizie_parole_9758.js
//  Una voce rotta non blocca le altre; codici di mercato e azioni solo se validi; niente HTML; un doppione deve puntare a una notizia che esiste davvero.
const fs=require("fs"),path=require("path"),vm=require("vm"),M=require("module"),f=path.join(__dirname,"..","supabase","functions","notizie-parole","index.ts");let n=0;const E=[],ok=(c,t)=>{n++;if(!c)E.push(t);};
const s=fs.readFileSync(f,"utf8");
ok(/payload\.repository !== REPO/.test(s)&&/jwtVerify/.test(s),"manca il controllo di chi chiama");
ok(!/verify_jwt|service_role.*console/i.test(s)&&!/console\.\w+\([^)]*\b(?:z\.t|y\.t|x\.title)\b/.test(s),"un titolo originale finisce nei log");
ok(/Copying is forbidden/.test(s)&&/duplicate/.test(s),"mancano le due regole di Ya: niente copia, niente doppioni");
if(M.stripTypeScriptTypes){const w=console.warn;process.removeAllListeners("warning");const js=M.stripTypeScriptTypes(s).replace(/^import .*$/gm,"").replace(/import\.meta\.main/g,"false").replace(/^export /gm,""),c=vm.createContext({URL,Set,Map,JSON,console,Deno:{env:{get:()=>"x"}},createRemoteJWKSet:()=>0});vm.runInContext(js+";this.voci=voci;",c);
 const N=new Set([1,2,3]),T=new Set([1,2,3,1001]),v=t=>JSON.parse(JSON.stringify(c.voci(t,N,T)));
 let r=v('{"v":[{"n":1,"k":1,"d":0,"g":4,"it":"Un fatto <b>vero</b>","en":"A fact","m":["CAD","XXX","SP500"],"a":["GM","general motors"]},{"n":2,"k":1,"d":1001,"g":9,"it":"","en":""},{"n":7,"k":1},{"n":1,"k":0}]}');
 ok(r.length==2&&r[0].it=="Un fatto b vero /b"&&r[0].m.join()=="CAD,SP500"&&r[0].a.join()=="GM"&&r[1].d==1001&&r[1].g==5,"voci: "+JSON.stringify(r));
 ok(v('{"v":[{"n":3,"d":3,"k":1,"g":3,"it":"a","en":"b"}]}')[0].d==0&&v('{"v":[{"n":3,"d":55,"k":1,"g":3}]}')[0].d==0,"un doppione di se stesso o di nessuno non vale");
 ok(v('Ecco: {"v":[{"n":1,"k":1,"g":3,"it":"a","en":"b"},{"n":2,"k":1,"g":3,"it":"c"').length==1,"risposta tagliata: le voci intere si tengono");ok(v("niente").length==0,"risposta vuota");}
console.log(n+" prove, "+E.length+" problemi");E.forEach(e=>console.log("  "+e));process.exit(E.length?1:0);
