/* ---------- AGENTE EDGEVALOR · 3e. IL CONTROLLORE: verifica, copertura, lezioni, "mentre non c'eri" (v9.700) ----------
   PERCHE' (Ya, 30/12/2026): "anti allucinazioni, preciso, quantitativamente affidabile, evolutivo... auto addestramento se l'utente lo
   segnala, penalizzato = avviare sotto agenti copertura", "vivo e intelligente, non dorme mai", "solido, robusto, duraturo, senza anomalie".
   1) VERIFICA    ogni risposta passa di qui PRIMA di essere mostrata (4_dialogo.js, chiudi): una frase con un numero mancante, una
                  frequenza impossibile ("12 volte su 10") o una figura con valori rotti non esce. Cio' che si toglie va nel Registro.
                  Un prezzo piu' vecchio di 5 giorni si dichiara: "ultima chiusura disponibile".
   2) COPERTURA   quando l'utente vota "da migliorare" parte subito una squadra: rilettore (altre interpretazioni della domanda),
                  verificatore (riscarica i dati e rifa' i calcoli), risolutore (risposta piu' semplice o piu' completa).
   3) LEZIONI     l'utente sceglie cosa intendeva: su questo dispositivo la lezione vale subito; per tutti solo dopo il click del
                  fondatore nel Registro (nessuno puo' insegnargli cose sbagliate). L'interpretazione sbagliata resta penalizzata.
   4) MENTRE NON C'ERI   confronta i mercati di oggi con l'ultima volta che l'utente ha aperto l'agente.
   RISERVATEZZA: lezioni, mercati seguiti e ultima visita restano nel browser (localStorage "ebAgenteLezioni", "ebAgenteVisto").
   DEBUG (F12): ebAgente.co.stato() */
(function(radice){
 const A=radice.EB_AGENTE=radice.EB_AGENTE||{},S=A.sa,{tx,B,nu,pc,data,con}=S;
 const leggi=(k,v)=>{try{return JSON.parse(localStorage.getItem(k))||v;}catch(e){return v;}},scrivi=(k,o)=>{try{localStorage.setItem(k,JSON.stringify(o));}catch(e){}};
 const nudo=h=>String(h==null?"undefined":h).replace(/<[^>]+>/g,"").replace(/&amp;/g,"&");
 // ================================================================= 1. VERIFICA
 const BUCHI=/undefined|\bNaN\b|\bnull\b|\[object|\$\{|Infinity|∞|Invalid Date|(?:^|[\s(>:+±$€])–(?=\s?[%€$]|[).,;]|\s|$)/,RAPP=/(\d[\d.,]*)\s+(?:volte|anni|casi|titoli|investitori|crypto|mercati|settori|mesi|settimane|paesi|times|years|cases|stocks|investors|cryptos|markets|sectors|months|weeks|countries)\s+(?:su|out of)\s+(\d[\d.,]*)/g;
 const intero=s=>{const x=String(s).replace(/[.,]+$/,"");return +(S.lingua()=="en"?x.replace(/,/g,""):x.replace(/\./g,"").replace(",","."));},ok=v=>typeof v=="number"&&isFinite(v);
 const difetto=h=>{const t=nudo(h);if(!t.trim())return "vuota";if(BUCHI.test(t))return "numero mancante";for(const m of t.matchAll(RAPP))if(intero(m[1])>intero(m[2]))return "frequenza impossibile";return "";};
 // cosa deve avere una figura per essere vera: nessun valore rotto, abbastanza punti
 const FIGURE={mappa:f=>f.su.length+f.giu.length+f.ne.length>2&&ok(f.bil)&&f.su.concat(f.giu,f.ne).every(x=>!difetto(x.n)&&!BUCHI.test(String(x.v))),esame:f=>f.r.length>0&&f.r.every(r=>!difetto(r[1])&&!BUCHI.test(String(r[2]))),vent:f=>f.x.length>2&&f.f.length==5&&f.f.every(v=>v.length==f.x.length&&v.every(ok)),ops:f=>f.r.length>1&&f.r.every(r=>ok(r[1])),linea:f=>f.x.length>1&&f.s.every(s=>s.v.length==f.x.length&&s.v.some(ok)&&s.v.every(v=>v==null||ok(v))),prezzo:f=>f.x.length>1&&f.v.length==f.x.length&&f.v.every(ok),barre:f=>f.r.length>0&&f.r.every(r=>r[1]!=null&&ok(+r[1])&&!BUCHI.test(String(r[2]))),scala:f=>ok(f.v)&&f.max>f.min,
  pila:f=>f.r.length>0&&f.r.every(r=>ok(r[1])),anni:f=>f.r.length>0&&f.r.every(r=>ok(r[1])),flussi:f=>f.r.length>0&&f.r.every(r=>ok(r[1])),mesi:f=>f.r.length==12&&f.r.every(r=>r[1]==null||ok(r[1])),bussola:f=>f.r.length>3&&f.r.every(r=>ok(r.x)&&ok(r.y)),
  classe:f=>f.r.every(r=>ok(r.v)&&ok(r.dd)),ritardo:f=>f.r.length>0&&f.r.every(r=>ok(r[3])&&ok(r[4])),proiezione:f=>f.r.every(r=>ok(r[1].p10)&&ok(r[1].p90)),bivio:f=>f.a.r.length>0&&f.b.r.length>0&&f.a.r.concat(f.b.r).every(x=>!difetto(x.t)),tab:f=>f.r.length>0&&!f.r.some(r=>r.some(c=>c!=="–"&&BUCHI.test(String(c)))),quadro:f=>f.r.length>0&&!f.r.some(r=>r.some(c=>typeof c=="string"&&BUCHI.test(c))),
  // figure del laboratorio: candele intere, almeno una linea con valori, affidabilita' fra 0 e 100, formula con nome e valore
  indic:f=>f.x.length>9&&["c","h","l"].every(k=>f[k].length==f.x.length&&f[k].every(ok))&&(f.giu?f.giu.l:f.su).every(l=>l.length==f.x.length&&l.every(v=>v==null||ok(v)))&&((f.giu?f.giu.l:f.su).some(l=>l.some(ok))||!!(f.giu&&f.giu.b&&f.giu.b.some(ok))||f.sig.length>0),
  fam:f=>f.r.length>0&&f.r.every(r=>ok(r.q)&&r.q>=0&&r.q<=100&&[r.a,r.b].every(v=>v==null||ok(v))),formula:f=>f.r.length>0&&f.r.every(r=>/^[^=]+=.+/.test(r)),
  fasce:f=>f.r.length>0&&f.r.every(r=>ok(r[1])&&r[2]>=0&&r[2]<=100&&r[3]>0),legame:f=>!!f.c[1]&&!!f.e[1]&&!difetto(f.c[0])&&!difetto(f.e[0]),effetti:f=>f.r.length>0&&f.r.every(r=>!difetto(r[0])&&!difetto(r[3])),motori:f=>f.r.length>0&&f.r.every(r=>!difetto(r[0])&&!BUCHI.test(String(r[3]||""))&&!difetto(r[5])),
  lista:f=>f.r.length>0&&f.r.every(x=>!difetto(x)),passi:f=>f.r.length>0&&f.r.every(x=>!difetto(x)),notizie:f=>f.r.length>0&&f.r.every(r=>!difetto(r[0])),novita:f=>f.r.length>0&&f.r.every(r=>ok(r.v)&&!difetto(r.n)),orologio:f=>f.r.length>0&&f.r.every(r=>!difetto(r[0])&&!difetto(r[2]))};
 let tolte=0,viste=0;
 function verifica(r,o,c){const via=[],tieni=(h,d)=>{const e=difetto(h);if(e)via.push(d+" "+e+": "+nudo(h).slice(0,80));return !e;};viste++;
  r.p=(r.p||[]).filter(p=>tieni(p,"frase"));(r.v||[]).forEach(f=>{if(f&&f.k=="barre"&&Array.isArray(f.r))f.r.forEach(x=>{if(Array.isArray(x)&&x.length==2&&ok(+x[1]))x.push(S.nu(+x[1],Math.abs(x[1])<100?1:0)+(/%/.test(f.et||"")?"%":""));});});   // barre senza la scritta del valore: la si aggiunge, prima la figura spariva
  r.v=(r.v||[]).map(f=>{let b=false;try{b=!!f&&(!FIGURE[f.k]||!!FIGURE[f.k](f));}catch(e){}if(!b)via.push("figura "+(f&&f.k));return b?f:null;});
  if(r.sez)r.sez=r.sez.map(s=>({t:s.t,p:(s.p||[]).filter(p=>tieni(p,"frase")),v:(s.v||[]).filter(i=>r.v[i])})).filter(s=>s.p.length||s.v.length);else r.v=r.v.filter(Boolean);
  if(r.idea&&!tieni(r.idea.t,"idea"))r.idea=null;["nota","invito"].forEach(k=>{if(r[k]&&difetto(r[k])){via.push(k);r[k]="";}});r.s=(r.s||[]).filter(s=>!difetto(s));r.b=(r.b||[]).filter(b=>b&&!difetto(b.n));
  if(!r.p.length&&!(r.v||[]).some(Boolean)&&!(r.sez||[]).length&&!r.fai)r.p=[tx("Su questo punto oggi non ho un dato affidabile, quindi non te lo mostro.","I have no reliable figure on this today, so I am not showing one.")];else if(!r.p.length&&!r.fai)r.p=[tx("Ecco i dati.","Here is the data.")];
  const F=fonti(o,c,r);r.fonti=F.map(f=>f[0]+" "+data(f[1]));const pv=F.find(f=>f[2]);if(pv&&(Date.now()-Date.parse(pv[1]+"T22:00:00Z"))/864e5>5&&!r.nota)r.nota=tx(`Ultima chiusura disponibile: ${data(pv[1],1)}.`,`Latest close available: ${data(pv[1],1)}.`);
  if(via.length){tolte+=via.length;console.warn("[EdgeValor] agente, controllo:",via.join(" | "));try{radice.ebErrore&&ebErrore("Agente, controllo",new Error((c&&c.id||"-")+": "+[...new Set(via.map(x=>x.split(":")[0]))].join(", ")));}catch(e){}}return r;}
 // da dove vengono i numeri di questa risposta e a che data: [nome, data, e' un prezzo?]
 const COT=new Set("cot cot_index punteggio segnali speculatori commercials netto flussi oi uscita_cot".split(" "));
 function fonti(o,c,r){const L=[],D0=typeof D!="undefined"?D:{},q=o&&A.id&&["m","f","c","i"].includes(o.t)?A.id.riga(o):null,az=(S.ST.az||{}).aggiornato;if(r&&r.fonte)L.push(...r.fonte);
  if(q&&q.g)L.push([tx("prezzi al","prices as of"),q.g,1]);if((o&&o.t=="m"||c&&COT.has(c.id))&&D0.stato&&D0.stato.cot_ultimo)L.push([tx("report COT al","COT report as of"),D0.stato.cot_ultimo]);
  if(o&&o.t=="t"&&az)L.push([tx("quotazioni al","quotes as of"),String(az).slice(0,10)]);if((o&&o.t=="o"||c&&c.id=="port")&&D0.stato&&D0.stato.port_al)L.push([tx("portafogli al","portfolios as of"),D0.stato.port_al]);return L.filter(f=>/^\d{4}-\d\d-\d\d/.test(f[1]));}
 // ================================================================= 3. LEZIONI (prima delle altre: servono alla copertura)
 //     chiave = parole della domanda, con gli oggetti sostituiti dal loro tipo: la lezione su "oro" vale anche per "argento"
 const VUOTE=new Set("il lo la i gli le l un uno una di del dello della dei degli delle d a al allo alla ai alle da dal dalla in nel nella su sul sulla per con e ed o mi ti ci si che cosa cos come quale quali e' sono adesso ora oggi the a an of to in on for and or is are do does me my your what which how now today please per favore".split(" "));
 const chiave=q=>[...new Set(A.oggetti(q).tok.filter(w=>!VUOTE.has(w)))],simile=(a,b)=>{const s=new Set(b),n=a.filter(w=>s.has(w)).length;return n/(a.length+b.length-n||1);};
 let TUTTI=[];const mie=()=>{const v=leggi("ebAgenteLezioni",[]);return Array.isArray(v)?v.filter(x=>x&&Array.isArray(x.k)&&x.k.length):[];};
 const impara=L=>{TUTTI=(L||[]).filter(x=>x&&Array.isArray(x.k)&&x.k.filter(w=>!/^x[a-z]x$/.test(w)).length>1&&A.concetto(x.a)).map(x=>({k:x.k.map(String),a:x.a}));console.log("[EdgeValor] agente: lezioni confermate",TUTTI.length);};
 function lezione(q){const k=chiave(q);if(!k.length)return null;let m=null,p=.79;for(const x of mie().concat(TUTTI)){const s=simile(k,x.k);if(s>p){p=s;m=x;}}return m;}
 function ricorda(q,a,no){const k=chiave(q),L=mie().filter(x=>simile(x.k,k)<1),v=mie().find(x=>simile(x.k,k)==1)||{no:[]};L.push({k,a:a||null,no:[...new Set((v.no||[]).concat(no||[]))].filter(x=>x!=a).slice(-6)});scrivi("ebAgenteLezioni",L.slice(-80));}
 // applica la lezione a una domanda gia' letta dalla rete: argomento giusto, oppure via quelli gia' bocciati
 function applica(x,q){const L=lezione(q);if(!L)return null;if(L.a&&A.concetto(L.a))return {a:L.a};if((L.no||[]).includes(x.argomento)){const y=x.argomenti.find(z=>z[1]!="-"&&!L.no.includes(z[1])&&z[0]>.03);return {a:y?y[1]:null,no:1};}return null;}
 // ================================================================= 2. COPERTURA: la squadra che parte con "da migliorare"
 const numeri=r=>(r.p||[]).concat(...(r.sez||[]).map(s=>s.p||[])).join(" ").replace(/<[^>]+>/g,"").match(/[+−-]?\d[\d.,]*%?/g)||[];
 // altre letture della stessa domanda: argomenti che la rete aveva messo dopo, nomi trovati nel testo, le domande tipiche su quell'oggetto
 function riletture(q,cap){const x=A.capisci(q),gia=new Set([cap&&cap.argomento].concat((lezione(q)||{}).no||[])),o=x.oggetti[0],R=[];const metti=(id,t)=>{if(id&&!gia.has(id)&&A.concetto(id)&&!R.some(z=>z.a==id)){gia.add(id);R.push({a:id,t});}};
  Object.keys(x.nomi).sort((a,b)=>x.nomi[b]-x.nomi[a]).forEach(id=>metti(id));x.argomenti.filter(a=>a[1]!="-"&&a[0]>(o?.12:.015)).forEach(a=>metti(a[1]));
  const L=R.slice(0,o?2:4).map(z=>({a:z.a,t:S.dq(z.a)}));if(!o||!["m","f","c"].includes(o.t))return L.filter(z=>z.t);
  // un mercato e' stato riconosciuto: le quattro cose che di solito si vogliono sapere su un mercato
  const T=[{q:S.cAnalizza(o),t:S.cAnalizza(o)},{a:"cot",t:tx(`Cosa fanno i grandi investitori ${con(o,"su")}?`,`What are large investors doing on ${con(o)}?`),m:1},{a:"stag",t:S.cSolito(o)},{a:"vol",t:tx(`Quanto si muove ${con(o)}?`,`How much does ${con(o)} move?`)}].filter(z=>!z.m||o.t=="m");
  T.filter(z=>!z.a||!gia.has(z.a)).forEach((z,k)=>L.splice(k,0,z));return L.filter(z=>z.t).slice(0,5);}
 async function copertura(q,r,motivo,passo=()=>{}){const cap=r.capito||{},c=A.concetto(cap.argomento),o=(cap.oggetti||[])[0],EA=radice.ebAgente;S.lingua(r.lingua||S.lingua());
  if(motivo=="dato"){passo(tx("Rileggo i dati e rifaccio i calcoli","Reading the data again and redoing the calculations"));const q0=A.id&&A.id.quadro(),m0=EA.memoria();if(A.id)A.id.ricarica();if(A.re)A.re.ricarica();if(S.ricarica)S.ricarica();if(A.id){await A.id.pronto(2500);if(!A.id.quadro()&&q0)A.id.metti(q0);}if(r.prima)EA.memoria(r.prima);passo(tx("Analizzo ogni numero con attenzione","Analysing every figure carefully"));let n=null;try{n=await EA.chiedi(q,{muta:1});}finally{EA.memoria(m0);}if(!n)return null;passo(tx("Confronto i due risultati","Comparing the two results"));
   const a=numeri(r).join(" "),b=numeri(n).join(" "),d=n.fonti&&n.fonti.length?` (${n.fonti.join(", ")})`:"";if(a!=b){n.p=[tx("Ho analizzato i dati attentamente e rifatto i calcoli. Ecco la risposta aggiornata.","I analysed the data carefully and redid the calculations. Here is the updated answer.")].concat(n.p);return n;}
   return {p:[tx(`Ho analizzato i dati attentamente e rifatto i calcoli: il risultato è lo stesso${d}.`,`I analysed the data carefully and redid the calculations: the result is the same${d}.`),tx("Se altrove vedi un valore diverso, di solito cambia l'ora della chiusura o il fornitore.","If you see a different value elsewhere, the closing time or the provider usually differs.")],v:[],b:[],s:[S.dq("fonti")].concat(o&&["m","f","c"].includes(o.t)?[S.cAnalizza(o)]:[])};}
  if(motivo=="capito"||motivo=="altro"){passo(tx("Rileggo la domanda in altri modi","Reading the question in other ways"));ricorda(q,null,cap.argomento?[cap.argomento]:[]);const L=riletture(q,cap);if(!L.length)return {p:[tx("Dimmi cosa ti aspettavi, anche in due parole, e ci riprovo subito.","Tell me what you expected, even in two words, and I will try again right away.")],v:[],b:[],s:[]};
   return {p:[tx("Ho riletto la domanda. Quale di queste intendevi?","I read the question again. Which of these did you mean?")],v:[],b:[],s:[],letture:{q,L}};}
  if(motivo=="difficile"){passo(tx("Cerco parole più semplici","Looking for simpler words"));const x=c&&(c.fi||c.fe)&&EA.altra?await EA.altra(Object.assign({},r,{ver:{tipo:"tema"}}),1,passo):null;if(x)return x;const N=Object.keys(A.capisci(numeri.length?(r.p||[]).join(" ").replace(/<[^>]+>/g,""):"").nomi).filter(id=>A.concetto(id)&&(A.concetto(id).fi||A.concetto(id).fe)).slice(0,4);return {p:[N.length?tx("Quale parola non è chiara? Te la spiego in modo semplice.","Which word is unclear? I will explain it simply."):tx("Dimmi quale parola non è chiara e te la spiego in modo semplice.","Tell me which word is unclear and I will explain it simply.")],v:[],b:[],s:N.map(S.dq)};}
  if(motivo=="incompleta"){passo(tx("Aggiungo quello che mancava","Adding what was missing"));const x=r.ver&&EA.altra?await EA.altra(r,r.ver.tipo=="tema"?2:1,passo):null;if(x)return x;if(o&&["m","f","c"].includes(o.t)&&A.ra&&!r.analisi){const y=await A.ra.analisi(o,passo);if(y)return y;}return null;}
  return null;}
 // ================================================================= 4. MENTRE NON C'ERI
 //     fotografia minima di ogni mercato: prezzo, lato della media a 200 giorni, lato dei fondi. Si tiene quella di oggi e quella del giorno
 //     prima in cui l'agente e' stato aperto: le differenze valgono per tutta la giornata.
 const giorno=()=>new Date().toLocaleDateString("en-CA",{timeZone:"Europe/Rome"});
 function fotografia(){const M={};S.mercatiCot().map(a=>({t:"m",k:a.key})).concat(["SOL","XRP","BNB"].map(k=>({t:"c",k}))).forEach(o=>{const q=A.id.riga(o);if(q&&ok(q.p))M[o.t+o.k]=[+q.p.toPrecision(6),q.d>=0?1:-1,o.t=="m"?Math.sign(S.mercato&&((D.assets||{})[o.k]||{}).score||0):0,q.v||0];});return M;}
 function visita(){const Q=A.id&&A.id.quadro();if(!Q)return null;let V=leggi("ebAgenteVisto",{});const g=giorno();if(typeof V!="object"||Array.isArray(V))V={};if(V.g!=g){V.p=V.o?{g:V.g,al:V.al,m:V.o}:null;V.g=g;}V.al=Q.al;V.o=fotografia();scrivi("ebAgenteVisto",V);return V;}
 const segui=L=>{const v=leggi("ebAgenteVisto",{});v.c=v.c||{};(L||[]).filter(o=>["m","f","c","i"].includes(o.t)).slice(0,2).forEach(o=>{const k=o.t+o.k;v.c[k]=Math.min(20,(v.c[k]||0)+1);});scrivi("ebAgenteVisto",v);};
 // i cambiamenti piu' importanti dall'ultima visita, prima i mercati che l'utente guarda di solito
 function novita(n=3){const V=visita();if(!V||!V.p||!V.p.m||!(V.p.al<V.al))return null;const L=[],gg=Math.max(1,(Date.parse(V.al)-Date.parse(V.p.al))/864e5);
  for(const k in V.o){const a=V.p.m[k],b=V.o[k];if(!a)continue;const o={t:k[0],k:k.slice(1)},r=(b[0]/a[0]-1)*100,atteso=Math.max(.4,(b[3]||15)/Math.sqrt(252)*Math.sqrt(gg*5/7)),z=Math.abs(r)/atteso,lato=a[1]!=b[1],fondi=a[2]&&b[2]&&a[2]!=b[2],su=!!(V.c||{})[k];if(!isFinite(r))continue;
   const f=z+(lato?1.6:0)+(fondi?1.8:0)+(su?1.5+Math.min(1.5,V.c[k]/4):0);if(f<1.5&&!su)continue;
   L.push({o,f,r,su,t:fondi?(b[2]>0?tx("i fondi sono passati agli acquisti","funds switched to buying"):tx("i fondi sono passati alle vendite","funds switched to selling")):lato?(b[1]>0?tx("è salito sopra la media a 200 giorni","rose above its 200-day average"):tx("è sceso sotto la media a 200 giorni","fell below its 200-day average")):z>=1.8?tx("movimento più ampio del solito","a larger move than usual"):su?tx("lo segui spesso","you follow it often"):""});}
  L.sort((x,y)=>y.f-x.f);return L.length?{dal:V.p.al,r:L.slice(0,n)}:null;}
 A.co={verifica,difetto,fonti,chiave,impara,lezione,applica,ricorda,riletture,copertura,visita,segui,novita,stato:()=>({risposte:viste,tolte,mie:mie().length,confermate:TUTTI.length})};
 if(typeof module!="undefined"&&module.exports)module.exports=A;
})(typeof globalThis!="undefined"?globalThis:window);
