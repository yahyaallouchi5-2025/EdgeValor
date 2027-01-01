/* =====================================================================================================================
   3z9e_anno.js - v9.756 AGENTE EDGEVALOR: I PRIMI GIORNI DELL'ANNO ("quest'anno" il 1° gennaio)
   IL PROBLEMA (1/1/2027): dal primo minuto dell'anno "quanto ha fatto l'oro quest'anno?" cercava il 2027, che non ha ancora una seduta, e "da inizio anno" mostrava i numeri del 2026.
   COSA FA: finche' le borse non hanno chiuso la prima seduta dell'anno nuovo, "quest'anno" di una domanda sul passato vuol dire l'anno appena finito, e lo si scrive ("nel 2026").
     - A.anno.borsa()      l'anno dell'ultima chiusura delle borse (dai dati dei titoli; senza dati, dal calendario)
     - A.anno.domanda(q)   "quest'anno", "da inizio anno" -> "nel 2026"; "l'anno scorso" -> l'anno in numeri. Le domande sul futuro non si toccano
     - A.anno.etichette(r) nelle risposte "da inizio anno" -> "nel 2026"
   Il resto dell'anno non cambia niente. DEBUG (F12): EB_AGENTE.anno.borsa()     EB_AGENTE.anno.domanda("Quanto e' salito l'oro quest'anno?")
   ===================================================================================================================== */
(function(radice){"use strict";
 const A=radice.EB_AGENTE=radice.EB_AGENTE||{},S=A.sa;if(!S||!A.riformula)return;
 let finto=null;const ora=()=>finto?new Date(finto):new Date();
 function borsa(){const h=ora(),y=h.getFullYear();if(h.getMonth()>0||h.getDate()>12)return y;let n=0,tot=0;try{for(const x of ((S.ST.az&&S.ST.az.titoli)||[]))if(x.data&&+x.data.slice(0,4)>=y-1){tot++;if(+x.data.slice(0,4)>=y)n++;}}catch(e){}
  if(tot>50)return n>tot/2?y:y-1;   // v9.792 (1/1/2027): l'India scambia anche il 1° gennaio e da sola faceva scattare l'anno nuovo per tutti. Vale la maggioranza dei titoli
  const p=new Date(y,0,2);while(!(p.getDay()%6))p.setDate(p.getDate()+1);p.setDate(p.getDate()+1);return h<p?y-1:y;}
 const nuovo=()=>borsa()<ora().getFullYear();
 const PASSATO=/\b(?:ha|hanno|e|sono|era|erano|aveva\w*|fatto|salit\w*|sces\w*|reso|resa|pers[oaie]|guadagnat\w*|andat\w*|miglior\w*|peggior\w*|comprat\w*|venut\w*|cambiat\w*|has|have|did|was|were|gained|lost|risen|fallen|rose|fell|returned|done|best|worst|performed|bought)\b/,FUTURO=/\b(?:sara\w*|salira\w*|scendera\w*|andra\w*|fara\w*|chiudera\w*|arrivera\w*|tornera\w*|potra\w*|conviene|previsi\w*|aspett\w*|succedera|will|going to|forecast\w*|expect\w*|should|could|next)\b/;
 function domanda(q){try{const s=String(q||""),Y=ora().getFullYear();let t=A.norma(s);
  let x=s.replace(/\b(?:nel(?:l['’])?\s*anno scorso|l['’]anno scorso|lo scorso anno|nello scorso anno)\b/i,"nel "+(Y-1)).replace(/\b(?:in |during |over )?last year\b(?!['’]s)/i,m=>/^over/i.test(m)?m:"in "+(Y-1));
  if(!nuovo()||FUTURO.test(t)||!PASSATO.test(t))return x;const y=borsa();
  return x.replace(/\b(?:(?:in )?quest['’]\s?anno|(?:da|dall['’])\s?inizio (?:dell['’])?anno|dall['’]inizio dell['’]anno|da gennaio)(?![a-zà-ù])/i,"nel "+y).replace(/\b(?:so far )?(?:this year|year to date|since the start of the year|ytd)\b/i,"in "+y);}catch(e){return q;}}
 // nelle risposte: le cifre "da inizio anno" sono dell'anno appena chiuso, e si dice quale
 const su=t=>{const y=borsa();return typeof t!="string"?t:t.replace(/\bDa inizio anno\b/g,"Nel "+y).replace(/\bda inizio anno\b/g,"nel "+y).replace(/\bYear to date\b/g,"In "+y).replace(/\byear to date\b/g,"in "+y).replace(/\b(m|M)igliore dell'anno\b/g,"$1igliore del "+y).replace(/\bdi quest'anno\b/g,"del "+y).replace(/\bQuest'anno\b/g,"Nel "+y).replace(/\bquest'anno\b/g,"nel "+y).replace(/\bThis year\b/g,"In "+y).replace(/\bthis year\b/g,"in "+y);};
 function etichette(r){if(!r||!nuovo())return r;try{r.p=(r.p||[]).map(su);if(r.nota)r.nota=su(r.nota);(r.v||[]).forEach(f=>{if(!f)return;if(f.et)f.et=su(f.et);if(Array.isArray(f.h))f.h=f.h.map(su);if(f.k=="tab"&&Array.isArray(f.r))f.r=f.r.map(z=>Array.isArray(z)?z.map(su):z);});(r.sez||[]).forEach(z=>{z.p=(z.p||[]).map(su);if(z.t)z.t=su(z.t);});}catch(e){console.warn("[EdgeValor] agente: anno",e);}return r;}
 A.anno={borsa,nuovo,domanda,etichette,su,prova:x=>{finto=x||null;}};
 const R0=A.riformula,P0=S.pulisci;A.riformula=(q,O)=>{const x=domanda(q);return domanda(R0(x,x===q?O:(A.oggetti?A.oggetti(x).O:O)));};S.pulisci=r=>P0(etichette(r));if(A.gd&&A.gd.onesta){const H0=A.gd.onesta;A.gd.onesta=(q,r)=>etichette(H0(q,r));}
})(typeof globalThis!="undefined"?globalThis:window);
