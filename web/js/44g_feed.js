/* ---------- 44g_feed.js - v9.753 IL FEED DELLE NOTIZIE per l'Agente ----------
   (Ya, 31/12/2026: "dare all'agente la possibilita' di collegarsi con un feed e farsi un suo ragionamento")
   DATI     ramo "anomalie", file feed.json (cot_radar/feed.py, un giro ogni ora): {agg, fonti:{id:[nome IT, nome EN]}, L:[{id,d ora UTC,f fonte,t titolo,r testo,u link,l lingua,m mercati,n voto}]}.
            v9.758: it, en = il fatto spiegato con parole nostre nelle due lingue (funzione notizie-parole, una volta per tutti gli utenti); a = azioni USA di cui parla la notizia.
   USO      await ebFeed.carica() -> il file, oppure null. L'agente (web/agente/3z9_racconta.js) sceglie, misura e racconta: qui si legge e basta.
   RIPARO   se il ramo non risponde l'agente continua con i suoi dati, senza errori a schermo.
   DEBUG    ebFeed.dati() */
(function(){try{
 const POSTI=[EB_RAW+"anomalie/feed.json"];let d=null,quando=0,prom=null;
 const leggi=async u=>{try{const r=await fetch(u,{cache:"no-cache"});const j=r.ok?await r.json():null;return j&&Array.isArray(j.L)?j:null;}catch(e){return null;}};
 // un file con la forma sbagliata non arriva all'agente: solo i campi attesi, solo collegamenti https
 const pulito=(j,max=100)=>({agg:String(j.agg||""),fonti:j.fonti&&typeof j.fonti=="object"?j.fonti:{},L:j.L.filter(x=>x&&typeof x.t=="string"&&/^https:\/\//.test(x.u||"")&&!isNaN(Date.parse(x.d))).slice(0,max).map(x=>({id:String(x.id||x.u).slice(0,40),d:x.d,f:String(x.f||""),t:x.t.slice(0,240),r:String(x.r||"").slice(0,1900),u:x.u,l:x.l=="it"?"it":"en",m:(Array.isArray(x.m)?x.m:[]).map(String).slice(0,3),n:+x.n||0,...(typeof x.it=="string"&&typeof x.en=="string"&&x.it&&x.en?{it:x.it.slice(0,330),en:x.en.slice(0,330)}:{}),a:(Array.isArray(x.a)?x.a:[]).map(String).filter(y=>/^[A-Z][A-Z.-]{0,5}$/.test(y)).slice(0,2)}))});
 function carica(){if(d&&Date.now()-quando<6e5)return Promise.resolve(d);return prom=prom||(async()=>{let j=null;for(const u of POSTI){j=await leggi(u);if(j)break;}if(j){d=pulito(j);quando=Date.now();}prom=null;return d;})();}
 // v9.800 l'ARCHIVIO: le notizie degli ultimi 45 giorni, comprese quelle sulle aziende meno seguite (feed.archivia). Si apre solo quando serve; se manca restano quelle di questi giorni
 let ar=null,arQ=0,arP=null;
 function archivio(){if(ar&&Date.now()-arQ<18e5)return Promise.resolve(ar);return arP=arP||(async()=>{const [o,j]=await Promise.all([carica(),leggi(EB_RAW+"anomalie/feed_archivio.json")]);if(j){const a=pulito(j,1600),V=new Set(a.L.map(x=>x.id));a.L=((o&&o.L)||[]).filter(x=>!V.has(x.id)).concat(a.L);ar=a;arQ=Date.now();}arP=null;return ar||o;})();}
 window.ebFeed={carica,archivio,dati:()=>d,metti:j=>{d=j?pulito(j):null;ar=null;quando=Date.now();}};
}catch(e){console.warn("[EdgeValor] feed delle notizie",e);}})();
