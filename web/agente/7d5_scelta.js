/* =====================================================================================================================
   7d5_scelta.js - v9.793 AGENTE EDGEVALOR: LA RETE CHE SCEGLIE IL GRAFICO
   PERCHE' (Ya, 1/1/2027): "che generi il grafico in base al contesto, non come motore deterministico... lo alleniamo su Haiku, per poi tramandarlo al nostro in locale".
   COME E' NATA: 5.354 domande scritte per le prove, con la risposta del terminale. Haiku ha scelto il grafico di ognuna (tre passaggi, vale la maggioranza) e questa rete ha imparato da quelle scelte.
     Nessuna domanda di utenti. Il materiale: scuola_grafici/ (raccogli.py, allena.py) e supabase/functions/agente-scuola.
   COSA FA: legge la domanda, l'inizio della risposta e quanti mercati ci sono, e dice il tipo di grafico con quanta sicurezza. Gira sul dispositivo: niente parte, niente costa, risponde in un millesimo di secondo.
   FLUSSO: 7d4_figure.js (contesto) -> A.scelta.scegli() -> sicura: si disegna subito. Incerta: decide il modello esterno (7_lettore.js, scegli). Se manca anche quello restano le regole di casa.
   REGOLE: 1) mai un numero: solo tipo, mercato e periodo. 2) "barre" chiede le cifre della risposta, e quelle le sceglie il modello esterno. 3) sotto la soglia non decide
   DEBUG (F12): EB_AGENTE.scelta.scegli("Quanto posso perdere con l'oro?",{p:["..."]})    EB_AGENTE.scelta.tratti(...)    EB_AGENTE.scelta.stato()
   ===================================================================================================================== */
(function(radice){"use strict";const A=radice.EB_AGENTE=radice.EB_AGENTE||{},S=A.sa;if(!S||!A.norma||!A.oggetti)return;
 const TIPI=["m","c","i","f","t"],N=4096,CONTA={sicure:0,incerte:0},nudo=x=>String(x).replace(/<[^>]+>|\*\*/g,"").replace(/&amp;/g,"&");
 const hash=s=>{let h=5381;for(let i=0;i<s.length;i++)h=(h*33^s.charCodeAt(i))>>>0;return h%N;};
 const parole=t=>A.norma(t).replace(/['’]/g," ").replace(/\d+(?:[.,]\d+)*/g,n=>/^(?:19|20)\d\d$/.test(n)?" anno4 ":" num ").replace(/[^a-z0-9% ]+/g," ").split(/\s+/).filter(Boolean).map(w=>w.length>6?w.slice(0,6):w);
 // cio' che la rete vede. Il nome del mercato non conta (diventa "xm"): conta come se ne parla
 function tratti(q,r,M){const G=A.oggetti(q),T=(G.T||[]).filter(o=>TIPI.includes(o.t)&&o.w);let t=" "+A.norma(q).replace(/['’]/g," ")+" ";for(const o of T)t=t.replace(" "+o.w+" "," xm ");
  const Q=parole(t),testo=nudo((r.p||[]).join(" ")),R=parole(testo.slice(0,420)).slice(0,36),F=["_"],nq=new Set(T.map(o=>o.k)).size,pc=(testo.match(/\d ?%/g)||[]).length;
  Q.forEach((w,i)=>{F.push("q"+w);if(i)F.push("b"+Q[i-1]+"_"+w);});if(Q[0])F.push("i"+Q[0]);if(Q[1])F.push("j"+Q[0]+"_"+Q[1]);new Set(R).forEach(w=>F.push("a"+w));
  F.push("nq"+Math.min(nq,3),"nm"+Math.min((M||[]).length,4),"pc"+(pc>5?3:pc>2?2:pc?1:0),"lq"+(Q.length>12?2:Q.length>6?1:0));if(r.formula)F.push("f"+r.formula);(r.v||[]).forEach(v=>F.push("v"+v.k));
  return [...new Set(F.map(hash))];}
 let W=null;const peso=()=>{if(W||!A.PESI_SCELTA)return W;const P=A.PESI_SCELTA,b=typeof atob=="function"?atob(P.w):Buffer.from(P.w,"base64").toString("binary"),w=new Int8Array(b.length);for(let i=0;i<b.length;i++)w[i]=b.charCodeAt(i);return W={g:P.g,s:P.s,w};};
 function voti(q,r,M){const P=peso();if(!P)return null;const K=P.g.length,z=new Float64Array(K);for(const f of tratti(q,r,M))for(let k=0;k<K;k++)z[k]+=P.w[f*K+k]*P.s;const m=Math.max(...z),e=[...z].map(x=>Math.exp(x-m)),t=e.reduce((a,b)=>a+b,0);return P.g.map((g,k)=>[g,e[k]/t]).sort((a,b)=>b[1]-a[1]);}
 // il periodo: quello scritto nella domanda, altrimenti il solito per quel tipo di grafico
 const SOLITO={prezzo:12,medie:12,drawdown:300,volatilita:12,rsi:12,candele:1,base100:60,legame:12,distribuzione:0,calore:0,anni:0,fondi:12};
 function periodo(q,g){const t=" "+A.norma(q).replace(/['’]/g," ")+" ",m=/\b(\d{1,2}|un|una|due|tre|cinque|dieci|venti|a|one|two|three|five|ten|twenty) (giorn\w*|sedut\w*|settiman\w*|mes[ei]|ann[oi]|days?|weeks?|months?|years?)\b/.exec(t),V={un:1,una:1,a:1,one:1,due:2,two:2,tre:3,three:3,cinque:5,five:5,dieci:10,ten:10,venti:20,twenty:20};
  if(/^(?:distribuzione|calore|anni)$/.test(g))return 0;const y=/\b(?:dal|da|since|from) ((?:19|20)\d\d)\b/.exec(t);if(y)return Math.min(330,(new Date().getFullYear()-y[1])*12+1);
  if(m&&/\b(?:ultim\w*|last|past|negli|nell|over|in|da|per)\b/.test(t)){const n=+m[1]||V[m[1]]||1,k=/^ann|^year/.test(m[2])?n*12:/^mes|^month/.test(m[2])?n:1;return Math.max(1,Math.min(330,k));}return SOLITO[g]||0;}
 // M = i mercati nominati, prima quelli della domanda (7d4_figure.js). Torna {g,o,m,p} oppure null = non sono sicura
 function scegli(q,r,M){try{const V=voti(q,r,M);if(!V)return null;const [g,p]=V[0],so=A.PESI_SCELTA.soglie[g]||A.PESI_SCELTA.soglia;if(p<so||g=="barre"){CONTA.incerte++;return null;}CONTA.sicure++;
  const chiesti=A.oggetti(q).O.filter(o=>TIPI.includes(o.t)).map(o=>o.k),serve={base100:4,legame:2}[g]||1,lista=(chiesti.length?M.filter(o=>chiesti.includes(o.k)).concat(M.filter(o=>!chiesti.includes(o.k))):M).map(o=>o.k),solo=/^(?:nessuno|tassi|inflazione|curva)$/.test(g);
  const o=solo?[]:g=="base100"?(chiesti.length>1?chiesti.slice(0,4):lista.slice(0,2)):lista.slice(0,serve);if(!solo&&(g=="base100"||g=="legame")&&o.length<2)return null;return {g,o,m:periodo(q,g),p:Math.round(p*100)/100};}catch(e){console.info("[EdgeValor] agente: scelta del grafico,",e.message);return null;}}
 A.scelta={tutti:false,scegli,voti,tratti,periodo,N,stato:()=>Object.assign({pronta:!!A.PESI_SCELTA},CONTA)};
})(typeof globalThis!="undefined"?globalThis:window);
