/* ---------- 22c_miliardari.js - v9.186 GRANDI INVESTITORI nella scheda Azionario (Ya, 04/12/2026: "ok") ----------
   COSA MOSTRA (dati: ../azioni/miliardari.json, calcolato ogni sera da cot_radar/miliardari.py dai moduli SEC):
     1) TRE RIQUADRI DI CONFRONTO: societa' presenti in piu' portafogli, piu' comprate e piu' ridotte o vendute nel
        trimestre (i pallini = quanti investitori su tutti);
     2) UNA CARD PER INVESTITORE: valore dichiarato, numero di titoli, peso delle prime 10, prime 3 posizioni;
     3) DETTAGLIO al clic (si apre sotto la riga della card): Posizioni / Vendute / Mosse recenti (13D, 13G, Form 4).
   BASIC: il file Basic ha solo le prime 3 posizioni e niente vendute o mosse: il dettaglio mostra il blocco Premium.
   FONDATORE PRIMA: si vede solo con la classe "eb-admin" (36_account.js). Per aprirlo a tutti: PER_TUTTI=true.
   AGGANCIO: 22_azioni.js mette <div data-gi> sotto le Magnifiche 7 e chiama ebGrandi.monta(div) a ogni ridisegno;
     la card aperta e la linguetta restano in memoria.
   DEBUG (F12 -> Console): ebGrandi.dati() = ultimo file letto; gli errori iniziano con "[EdgeValor] grandi". */
// v9.367 r.cl = titolo diverso dall'azione ordinaria (es. "privilegiate convertibili"): scritto in piccolo dopo il nome
// v9.257 (Ya, 06/12/2026: "il clic che porta alla SEC e' una brutta esperienza: siamo un terminale professionale")
//   niente link esterni alla SEC: la data della dichiarazione e le mosse restano come testo; i dati sono gia' spiegati qui.
(function(){try{
 const PER_TUTTI=true;                                    // v9.190 aperto a tutti (ok di Ya, 04/12/2026)
 const URL="../azioni/miliardari.json";
 const S={dati:null,prom:null,aperto:null,tab:"pos",tutti:false};
 const ok=()=>PER_TUTTI||document.documentElement.classList.contains("eb-admin");
 const data=d=>d?d.split("-").reverse().join("/"):"";
 const pc=v=>v==null?"n/d":fx(v,1)+"%";
 // valori in dollari: miliardi o milioni, una cifra decimale
 const usd=v=>v==null?"n/d":v>=1e9?fx(v/1e9,1)+" mld $":fx(v/1e6,0)+" mln $";
 // ticker: cliccabile se il titolo e' nell'elenco del terminale (si apre la sua scheda)
 // v9.367 nq = la societa' non e' piu' quotata (comprata o tolta dal listino dopo la data del 13F): sigla spenta + nota nq()
 const tk=(t,q)=>!t?'<span class="gi-tk gi-nt">—</span>':!q&&window.ebHaTitolo&&ebHaTitolo(t)
  ?`<button type="button" class="gi-tk gi-ap" data-az="${esc(t)}">${esc(t)}</button>`:`<span class="gi-tk${q?" gi-nt":""}">${esc(t)}</span>`;
 const nq=r=>(r.cl?` <small class="gi-cl">· ${esc(r.cl)}</small>`:"")+(r.nq?' <small class="gi-cl">· non più quotata</small>':"");

 function carica(){if(S.prom)return S.prom;
  return S.prom=fetch(URL,{cache:"no-cache"}).then(r=>r.ok?r.json():Promise.reject(r.status)).then(premJ)
   .then(d=>{if(!d||!d.investitori||!d.investitori.length)throw new Error("file vuoto");S.dati=d;return d;})
   .catch(e=>{console.warn("[EdgeValor] grandi: dati non disponibili",e);S.prom=null;return null;});}

 // pallini: quanti investitori (su tutti) hanno la societa'
 function pall(n,N){return `<span class="gi-dots" title="${n} investitori su ${N}">${Array.from({length:N},(_,i)=>`<i${i<n?' class="on"':""}></i>`).join("")}</span>`;}
 function confronto(d){const N=d.investitori.length;
  // v9.196 (Ya: "piu' presenti: presenti cosa? in quale periodo?") ogni card dice cosa conta e il periodo
  const per=d.investitori.map(s=>s.periodo||"").sort().pop()||"",M=["gen","feb","mar","apr","mag","giu","lug","ago","set","ott","nov","dic"];
  const tri=per?M[+per.slice(5,7)-3]+"–"+M[+per.slice(5,7)-1]+" "+per.slice(0,4):"";
  // v9.225 (Ya, 05/12/2026 dal piano Basic: "si vede solo Piu' detenuti: dove sono gli altri?") nel file Basic "Piu' comprati"
  //   e "Piu' venduti" non ci sono (sono Premium): al loro posto il riquadro con il lucchetto, cosi' si capisce che esistono
  const chiuso=typeof EB_PREMIUM!="undefined"&&!EB_PREMIUM;
  const col=(t,sub,c,l)=>!l||!l.length?(chiuso?ebBlocco(t,sub,{cls:"gi-cc gi-lk"}):""):`<div class="card gi-cc ${c}"><b>${t}</b><small class="gi-cs">${sub}</small>${l.slice(0,5).map(x=>`<div class="gi-cr">${tk(x.t,x.nq)}<span class="gi-nm" title="${esc(x.nome)}">${esc(x.nome)}</span>${pall(x.chi.length,N)}</div>`).join("")}</div>`;
  return `<div class="gi-cons">${col("Più detenuti","In portafoglio al "+data(per),"",d.piu_presenti)}${col("Più comprati","Nuovi o aumentati · "+tri,"su",d.piu_comprati)}${col("Più venduti","Ridotti o chiusi · "+tri,"giu",d.piu_venduti)}</div>`;}

 // v9.196 (Ya: "aumentate in verde, vendute in rosso: il colore si capisce prima della spiegazione") la barra del peso
 //   prende il colore della mossa del trimestre: verde = nuova o aumentata, rosso = ridotta, blu = invariata.
 //   Larghezza = peso rispetto alla prima posizione; si riempie da sinistra a ogni disegno (cambia coi dati di ogni trimestre).
 const tono=r=>r&&(r.var=="nuova"||r.var=="aumentata")?"su":r&&r.var=="ridotta"?"giu":"";
 const barra=(p,max,r)=>`<div class="gi-bar ${tono(r)}"><i style="width:${Math.max(2,Math.min(100,p/(max||1)*100)).toFixed(1)}%"></i></div>`;
 const varBreve=r=>r.var=="nuova"?'<b class="gi-vb su">Nuova</b>':r.var=="aumentata"?`<b class="gi-vb su">+${fx(r.pct,0)}%</b>`
  :r.var=="ridotta"?`<b class="gi-vb giu">−${fx(Math.abs(r.pct),0)}%</b>`:'<b class="gi-vb">=</b>';
 function card(s){const m=(s.pos[0]||{}).peso||1;
  return `<button type="button" class="card gi-iv${S.aperto==s.id?" on":""}" data-gi="${esc(s.id)}" aria-expanded="${S.aperto==s.id}">
   <div class="gi-ih"><div><b>${esc(s.chi)}</b><span>${esc(s.fondo)}</span></div><span class="gi-pill">${esc(s.stile)}</span></div>
   <div class="gi-km"><div><span>Valore</span><b>${usd(s.tot)}</b></div><div><span>Titoli</span><b>${s.n}</b></div><div><span>Prime 10</span><b>${pc(s.top10)}</b></div></div>
   <div class="gi-t3">${s.pos.slice(0,3).map(r=>`<div class="gi-r"><span class="gi-tk">${esc(r.t||"—")}</span>${barra(r.peso,m,r)}<em class="${tono(r)}">${pc(r.peso)}</em>${varBreve(r)}</div>`).join("")}</div>
   <div class="gi-mv"><span>Nuove <b class="su">${s.nuove??0}</b></span><span>Aumentate <b class="su">${s.aumentate??0}</b></span><span>Vendute <b class="giu">${s.n_vendute??0}</b></span></div></button>`;}

 const VAR=r=>r.var=="nuova"?'<span class="gi-vr nuova">Nuova</span>':r.var=="aumentata"?`<span class="gi-vr su">+${pc(r.pct)}</span>`
  :r.var=="ridotta"?`<span class="gi-vr giu">−${pc(Math.abs(r.pct))}</span>`:r.var=="invariata"?'<span class="gi-vr">Invariata</span>':"";
 function mossa(m){return m.form=="4"?`<span class="gi-vr ${m.tipo=="acquisto"?"su":"giu"}">${m.tipo=="acquisto"?"Acquisto":"Vendita"}</span>`
  :`<span class="gi-vr">Quota ${fx(m.quota,1)}%</span>`;}
 function dettaglio(s){
  const basic=!s.vendute&&!s.mosse;                        // file Basic: solo le prime 3 posizioni
  const T=[["pos","Posizioni"],["ven",`Vendute${s.vendute?` (${s.n_vendute??s.vendute.length})`:""}`],["mos",`Mosse recenti${s.mosse?` (${s.mosse.length})`:""}`]];
  const m=(s.pos[0]||{}).peso||1;let corpo="";
  if(basic&&S.tab!="pos")corpo=ebBlocco("Vendute e mosse recenti","Tutte le posizioni, cosa è stato venduto e i depositi degli ultimi giorni.");
  else if(S.tab=="pos")corpo=`<table class="gi-tab"><thead><tr><th>Titolo</th><th class="gi-hm">Società</th><th>Peso</th><th class="n gi-hm">Valore</th><th class="n">Trimestre</th></tr></thead><tbody>
   ${s.pos.map(r=>`<tr><td>${tk(r.t,r.nq)}${r.nq?'<small class="gi-cl gi-sm">non più quotata</small>':""}</td><td class="gi-hm gi-nm">${esc(r.nome)}${nq(r)}</td><td><div class="gi-pb">${barra(r.peso,m,r)}<span>${pc(r.peso)}</span></div></td><td class="n gi-hm">${usd(r.val)}</td><td class="n">${VAR(r)}</td></tr>`).join("")}</tbody></table>
   ${basic?ebBlocco("Tutte le posizioni",`${s.n} titoli con peso, valore e variazione sul trimestre.`):s.n>s.pos.length?`<p class="gi-nota">Prime ${s.pos.length} posizioni su ${s.n}.</p>`:""}`;
  else if(S.tab=="ven")corpo=s.vendute.length?`<table class="gi-tab"><thead><tr><th>Titolo</th><th>Società</th><th class="n">Valore prima</th></tr></thead><tbody>
   ${s.vendute.map(r=>`<tr><td>${tk(r.t,r.nq)}</td><td class="gi-nm">${esc(r.nome)}${nq(r)}</td><td class="n">${usd(r.val_prima)}</td></tr>`).join("")}</tbody></table>`:'<p class="gi-nota">Nessuna posizione venduta del tutto nel trimestre.</p>';
  else corpo=s.mosse.length?`<table class="gi-tab"><thead><tr><th>Data</th><th>Società</th><th class="n">Deposito</th></tr></thead><tbody>
   ${s.mosse.map(x=>`<tr><td class="gi-dt">${data(x.d)}</td><td class="gi-nm">${x.t?tk(x.t,x.nq)+" ":""}${esc(x.nome)}</td><td class="n">${mossa(x)}</td></tr>`).join("")}</tbody></table>`
   :`<p class="gi-nota">Nessun deposito 13D, 13G o Form 4 dopo il ${data(s.periodo)}.</p>`;
  return `<div class="card gi-det"><div class="gi-dh"><h4>${esc(s.chi)} · ${esc(s.fondo)}</h4><span class="gi-dep">Dichiarazione del ${data(s.depositato)}</span></div>
   <div class="gi-tabs" role="tablist">${T.map(([k,t])=>`<button type="button" role="tab" data-tab="${k}" class="${S.tab==k?"on":""}" aria-selected="${S.tab==k}">${t}</button>`).join("")}</div>${corpo}</div>`;}

 // v9.302 (Ya, 09/12/2026: "vedere 2 per volta, meno rumore") anche sul telefono 2 card per riga (versione compatta:
 //   valore, prime 3 posizioni e mosse del trimestre); si vedono le prime PRIME card, le altre con "Mostra tutti"
 const PRIME=6;
 function colonne(){return innerWidth<=900?2:3;}
 function disegna(box){const d=S.dati,T0=d.investitori,C=colonne();
  if(!S.tutti&&S.aperto&&T0.findIndex(s=>s.id==S.aperto)>=PRIME)S.tutti=true;   // card aperta tra le nascoste: si mostrano tutte
  const L=S.tutti?T0:T0.slice(0,PRIME),ia=L.findIndex(s=>s.id==S.aperto);
  // il dettaglio va dopo l'ultima card della riga di quella aperta
  const dopo=ia<0?-1:Math.min(L.length-1,Math.floor(ia/C)*C+C-1);
  const per=L.map(s=>s.periodo||"").sort().pop()||"";   // trimestre piu' recente
  // v9.196 (Ya) UNA sola (i): prima c'erano la (i) e la riga "trimestre al" (che diventava una seconda (i))
  box.innerHTML=`<h3 class="vft gi-tit">Grandi investitori <details class="info"><summary title="Come leggere" aria-label="Informazioni">i</summary><div><b>Posizioni</b>: azioni USA dichiarate alla SEC (modulo 13F), ultime al ${data(per)}; il modulo esce fino a 45 giorni dopo la fine del trimestre. I pallini indicano quanti dei ${T0.length} investitori hanno il titolo. <b>Mosse recenti</b>: quote oltre il 5% (13D, 13G) e acquisti o vendite di chi ha oltre il 10% (Form 4), dichiarati in pochi giorni.</div></details></h3>
   ${confronto(d)}<div class="gi-gr">${L.map((s,i)=>card(s)+(i==dopo?dettaglio(L[ia]):"")).join("")}</div>
   ${T0.length>PRIME?`<button type="button" class="gi-tutti">${S.tutti?"Mostra meno":"Mostra tutti ("+T0.length+")"}</button>`:""}`;
  {const bt=box.querySelector(".gi-tutti");if(bt)bt.onclick=()=>{const su=S.tutti;S.tutti=!S.tutti;if(su)S.aperto=null;disegna(box);if(su)box.scrollIntoView({behavior:"smooth",block:"start"});};}
  box.querySelectorAll(".gi-iv").forEach(b=>b.onclick=()=>{S.aperto=S.aperto==b.dataset.gi?null:b.dataset.gi;S.tab="pos";disegna(box);
   const c=box.querySelector(".gi-det");if(c&&c.getBoundingClientRect().top>innerHeight-80)c.scrollIntoView({behavior:"smooth",block:"nearest"});});
  box.querySelectorAll(".gi-tabs button").forEach(b=>b.onclick=()=>{S.tab=b.dataset.tab;disegna(box);});
  box.querySelectorAll(".gi-ap").forEach(b=>b.onclick=e=>{e.stopPropagation();window.ebApriTitolo&&ebApriTitolo(b.dataset.az);});}

 let attesa=null,cl=0;
 function monta(box){if(!box)return;
  if(!ok()){   // l'account si legge dopo la scheda: si riprova quando compare la classe eb-admin
   if(!attesa){attesa=new MutationObserver(()=>{if(ok()){attesa.disconnect();attesa=null;monta(document.querySelector("[data-gi]"));}});
    attesa.observe(document.documentElement,{attributes:true,attributeFilter:["class"]});}
   return;}
  if(S.dati){disegna(box);return;}
  if(!box.innerHTML.trim())box.innerHTML=ebSk(4,46);
  carica().then(d=>{if(d)disegna(box);else box.innerHTML="";});}
 // cambiando larghezza (telefono girato) il dettaglio si rimette sotto la riga giusta
 addEventListener("resize",()=>{const c=colonne();if(c==cl||!S.dati||!S.aperto)return;cl=c;const b=document.querySelector("[data-gi]");if(b&&b.isConnected)disegna(b);});

 window.ebGrandi={monta,dati:()=>S.dati};
}catch(e){console.warn("[EdgeValor] grandi",e);}})();
