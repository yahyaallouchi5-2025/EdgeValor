/* ---------- 05b_pagine.js - v9.597 PEZZI COMUNI DELLE PAGINE COT, MACRO E CRYPTO (Ya, 24/12/2026: anteprime approvate) ----------
   Le tre pagine hanno la stessa forma: una card in alto con la risposta, poi righe tutte uguali (nome, barra o linea, numero).
   Qui stanno i pezzi che usano tutte, cosi' si cambiano in un punto solo. Stile: classi mz-* in stile.css.
     ebMz.info(html)            la (i) con la spiegazione
     ebMz.linea(valori,colore)  il mini-grafico di una riga
     ebMz.barra(v,colore,max)   barra dal centro: destra = positivo, sinistra = negativo; "max" = valore che riempie meta' barra
     ebMz.L(it,en)              testo nella lingua di chi guarda
     ebMz.segno(v,dec)          +12 / −12
   Un errore in una pagina non tocca le altre: ogni file ha il suo fail() che lo scrive nel Registro anomalie. */
window.ebMz=(function(){
 const V="#4fd6a3",R="#f2716b",G="#8b95a5";
 const info=t=>`<details class="info"><summary title="Come si legge" aria-label="Come si legge">i</summary><div>${t}</div></details>`;
 function linea(a,c,cl=""){a=(a||[]).filter(v=>v!=null);if(a.length<2)return `<span></span>`;
  const lo=Math.min(...a),hi=Math.max(...a),k=hi-lo||1;
  return `<svg class="mz-l ${cl}" viewBox="0 0 120 30" preserveAspectRatio="none" aria-hidden="true"><path d="${a.map((v,i)=>(i?"L":"M")+(i/(a.length-1)*120).toFixed(1)+" "+(27-(v-lo)/k*24).toFixed(1)).join("")}" stroke="${c}"/></svg>`;}
 const barra=(v,c,max=100)=>`<span class="mz-b mz-bd" aria-hidden="true"><i style="${v>0?"left":"right"}:50%;width:${Math.min(50,Math.abs(v)/max*50).toFixed(1)}%;background:${c}"></i><u></u></span>`;
 const segno=(v,d=0)=>{const n=fx(Math.abs(v),d);return (+Math.abs(v).toFixed(d)==0?"":v>0?"+":"−")+n;};
 // testi lunghi delle (i): italiano e inglese accanto, cosi' non si perde un pezzo nel dizionario
 const L=(it,en)=>EB_LANG=="en"?en:it;
 return {L,V,R,G,info,linea,barra,segno};})();
