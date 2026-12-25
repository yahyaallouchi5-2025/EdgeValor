
/* ---------- 42_crypto.js - v8.01 SCHEDA CRYPTO: tabella delle principali criptovalute (scheda "Crypto", menu Mercati) ----------
   Dati: D.crypto da cot_radar/crypto.py, ricalcolato a ogni costruzione del sito (nessun numero scritto a mano):
     {agg, fond (true = c'e' la capitalizzazione), ordine ("mcap"|"volume"), n_tot (solo in Basic), vecchio,
      monete:[{s, n, cat, anno, desc, p, data, v1g, v7g, v30g, v1a, vytd, ath, ath_d, dd, vol30, volu, volm,
               mcap, circ, max, circ_pct, quota, spark:[90 chiusure], sett:[[data, prezzo] x 156 settimane], dal}]}
   DISEGNO (v9.597, Ya 24/12/2026: anteprima approvata), sotto la card in alto e il grafico di Bitcoin (38b_onchain.js):
     1) una card: quante monete sono in rialzo a 7 giorni e il menu dell'ordine (volume, capitalizzazione, variazioni);
     2) una riga per moneta: 90 giorni, prezzo, 24 ore, 7 e 30 giorni; sul telefono prezzo e 7 giorni;
     3) il resto (volume, drawdown dal massimo, volatilita', categoria) e' nel PROFILO: il tocco su una riga apre il PROFILO della moneta sotto la riga: descrizione, numeri chiave, grafico 3 anni.
   Basic: le prime 5 monete; il resto con il lucchetto. Spiegazioni solo nella (i), niente fonti in pagina.
   DEBUG: F12 -> Console -> D.crypto  oppure  ebCrypto.disegna() */
try{(function(){const el=$("btc"),C=D.crypto;if(!el)return;
 const box=document.createElement("div");box.className="cysez";el.appendChild(box);
 if(!C||!C.monete||!C.monete.length){box.innerHTML=`<h2>Mercato crypto</h2><div class="card small" style="padding:18px 20px">I dati delle criptovalute arrivano con il prossimo aggiornamento.</div>`;return;}
 const M=C.monete,FOND=!!C.fond;
 // ---------- formati (italiano: 1.234,56)
 const pr=v=>v==null?"&ndash;":(v>=1000?fx(v,0):v>=1?fx(v,2):v.toLocaleString(EB_LOC,{maximumSignificantDigits:4}))+"&nbsp;$";
 const pc=(v,d=1)=>{v=ebZ(v,d);return v==null?"&ndash;":(v>0?"+":v<0?"&minus;":"")+fx(Math.abs(v),d)+"%";};
 const cl=v=>v>0?"up":v<0?"down":"";
 const gr=(v,u="")=>v==null?"&ndash;":v>=1e9?fx(v/1e9,v>=1e11?0:1)+"&nbsp;mld"+u:v>=1e6?fx(v/1e6,v>=1e8?0:1)+"&nbsp;mln"+u:fx(v,0)+u;
 const gg=d=>d?d.slice(8,10)+"/"+d.slice(5,7)+"/"+d.slice(0,4):"";
 // icona: cerchio colorato con la sigla (tinta ricavata dalla sigla: sempre la stessa per ogni moneta)
 const tinta=s=>{let h=0;for(const c of s)h=(h*31+c.charCodeAt(0))%360;return h;};
 const ico=m=>`<span class="cyico" style="--h:${tinta(m.s)}" aria-hidden="true">${esc(m.s.slice(0,m.s.length>3?4:3))}</span>`;
 // ---------- ordine della lista: [chiave, nome nel menu]. Sempre dal piu' alto; le monete senza il dato in fondo
 const ORD=[["volu","Volume"],...(FOND?[["mcap","Capitalizzazione"]]:[]),["v1g","24 ore"],["v7g","7 giorni"],["v30g","30 giorni"]];
 let ord="volu",aperta=null,tutte=false;
 const PRIMI=10;                                      // all'inizio le prime 10: il resto con "Mostra tutte"
 const var_=v=>`<em class="${v>0?"up":v<0?"dn":"mu"}">${pc(v)}</em>`;
 // v9.607 la linea copre lo stesso periodo del numero accanto (7 giorni, o 30 se si ordina per 30 giorni): da telefono:
 //   li' c'e' un numero solo e una linea di 90 giorni rossa accanto a "+5,1%" verde sembrava un errore. Su computer la
 //   colonna si chiama "90 giorni" e i numeri hanno ognuno la loro colonna: resta com'era
 const riga=m=>{const a=(m.spark||[]).filter(v=>v!=null).slice(!matchMedia("(max-width:760px)").matches?0:ord=="v30g"?-31:-8),ap=aperta==m.s;
  return `<button type="button" class="mz-r mz-rc" data-s="${esc(m.s)}" aria-expanded="${ap}">${ico(m)}<b>${esc(m.n)}</b>${ebMz.linea(a,a[a.length-1]>=a[0]?ebMz.V:ebMz.R)}<span class="mz-pz"><em>${pr(m.p)}</em><small>${var_(m[ord=="v1g"||ord=="v30g"?ord:"v7g"])}</small></span><span class="mz-pcs">${var_(m.v1g)}</span><span class="mz-pcs">${var_(m.v7g)}</span><span class="mz-pcs">${var_(m.v30g)}</span><span class="mz-v giu${ap?" su":""}"></span></button>${ap?profilo(m):""}`;};
 // ---------- profilo della moneta e suo grafico: in 43_crypto_profilo.js (file separato per restare leggeri)
 const H={pr,pc,cl,gr,gg,ico};
 const profilo=m=>window.ebCryptoProfilo?ebCryptoProfilo.html(m,H):"";
 const grafico=m=>{if(window.ebCryptoProfilo)ebCryptoProfilo.grafico(box,m,H);};
 // ---------- disegno della scheda
 function disegna(){
  const v=[...M].sort((a,b)=>{const x=a[ord],y=b[ord];return x==null&&y==null?0:x==null?1:y==null?-1:y-x;}),su=M.filter(m=>m.v7g>0).length;
  const blocco=!EB_PREMIUM&&C.n_tot>M.length?ebBlocco(`Altre ${C.n_tot-M.length} criptovalute`,"Tabella completa con volumi, volatilità e profilo di ogni moneta.",{cls:"cylk"}):"";
  box.innerHTML=`<div class="mz"><div class="mz-c"><div class="mz-t"><h3>Principali criptovalute ${ebMz.info(ebMz.L("Le percentuali sono le variazioni del prezzo. Tocca una moneta per il suo profilo: massimo storico, volatilit&agrave;, volume e grafico di 3 anni. Le stablecoin sono escluse: valgono sempre circa 1 dollaro.","Percentages are price changes. Tap a coin for its profile: all-time high, volatility, volume and a 3-year chart. Stablecoins are excluded: they are always worth about 1 dollar."))}</h3>
    <label class="mz-p mz-sel"><select aria-label="Ordina">${ORD.map(o=>`<option value="${o[0]}"${o[0]==ord?" selected":""}>${T(o[1])}</option>`).join("")}</select></label></div>
   <p class="mz-sotto"><b class="${su*2>=M.length?"up":"dn"}">${su} su ${M.length}</b> <span>in rialzo negli ultimi 7 giorni</span></p>
   <div class="mz-r mz-rc mz-th"><span></span><span>Moneta</span><span>90 giorni</span><span>Prezzo</span><span>24 ore</span><span>7 giorni</span><span>30 giorni</span><span></span></div>
   ${(tutte||v.length<=PRIMI+2?v:v.slice(0,PRIMI)).map(riga).join("")}${v.length>PRIMI+2?`<button type="button" class="mz-piu" data-piu="1">${tutte?"Mostra meno":`Mostra tutte (${v.length})`}</button>`:""}</div></div>${blocco}
   <div class="small cypiede">Prezzi al ${gg(C.agg)}${C.vecchio?" &middot; ultimo aggiornamento disponibile":""} &middot; Fear &amp; Greed: <a href="https://alternative.me/crypto/fear-and-greed-index/" target="_blank" rel="noopener">alternative.me</a></div>`;
  if(aperta)requestAnimationFrame(()=>{const m=M.find(x=>x.s==aperta);if(m)grafico(m);});}
 // ---------- eventi (delegati: la lista si ridisegna spesso)
 box.addEventListener("change",e=>{if(!e.target.closest(".mz-sel"))return;ord=e.target.value;aperta=null;console.log("[crypto] ordine:",ord);disegna();});
 box.addEventListener("click",e=>{const t=e.target;
  if(t.closest("[data-piu]")){tutte=!tutte;disegna();return;}
  if(t.closest(".cyprof"))return;
  const r=t.closest(".mz-rc[data-s]");if(r){aperta=aperta==r.dataset.s?null:r.dataset.s;const s=r.dataset.s;disegna();
   const n=box.querySelector(`.mz-rc[data-s="${s}"]`);if(n){n.focus({preventScroll:true});if(n.getBoundingClientRect().top<70)n.scrollIntoView({block:"start",behavior:"smooth"});}}});
 // il grafico del profilo aperto segue la larghezza della finestra (solo se cambia davvero)
 let lw=0,rt=0;new ResizeObserver(()=>{if(!aperta||box.clientWidth==lw)return;lw=box.clientWidth;clearTimeout(rt);rt=setTimeout(()=>{const m=M.find(x=>x.s==aperta);if(m)grafico(m);},120);}).observe(box);
 disegna();
 window.ebCrypto={disegna,stato:()=>({ordine:ord,aperta,su:M.filter(m=>m.v7g>0).length,n:M.length})};
})();}catch(e){fail('Crypto','btc',e);}
