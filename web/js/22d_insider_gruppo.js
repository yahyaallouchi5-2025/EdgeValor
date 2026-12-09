/* ---------- 22d_insider_gruppo.js - v9.233 ACQUISTI DI GRUPPO DEGLI INSIDER nella scheda Azionario ----------
   (Ya, 05/12/2026: "Ok, procedi" sull'anteprima) titoli USA dove almeno 2 dirigenti o consiglieri hanno comprato
   azioni sul mercato con soldi propri negli ultimi 90 giorni (moduli Form 4 della SEC).
   DATI: ../azioni/insider_gruppo.json, calcolato ogni sera da cot_radar/insider_sec.py (gruppo / raccogli_gruppo):
     {giorni, totale, titoli:[{t, n, chi, val, ruoli, d1, du, p1, p, dal, v3m, tag}]} dal valore comprato piu' alto.
   RIGA: ticker e nome, etichetta del contesto (verde = comprano in salita, ambra = dopo un forte ribasso o in discesa),
     valore comprato e data dell'ultimo acquisto, variazione del prezzo dal primo acquisto (verde / rossa).
     Tocco sulla riga = scheda del titolo.
   BASIC: il file Basic ha le prime 2 righe; sotto, il riquadro Premium con quante sono in tutto.
   AGGANCIO: 22_azioni.js mette <div data-ig> sotto i grandi investitori e chiama ebInsiderGruppo.monta(div).
   DEBUG: F12 -> Console -> ebInsiderGruppo.dati() */
(function(){try{
 const URL="../azioni/insider_gruppo.json";
 const S={dati:null,prom:null};
 const usd=v=>v>=1e9?fx(v/1e9,1)+" mld $":v>=1e6?fx(v/1e6,1)+" mln $":fx(Math.round(v/1e3),0)+" mila $";
 const gg=d=>d?d.slice(8,10)+"/"+d.slice(5,7):"";
 const COL={"Comprano in salita":"su","Dopo un forte ribasso":"att","Comprano in discesa":"att"};
 function carica(){if(S.prom)return S.prom;
  return S.prom=fetch(URL,{cache:"no-cache"}).then(r=>r.ok?r.json():Promise.reject(r.status)).then(premJ)
   .then(d=>{S.dati=d&&Array.isArray(d.titoli)?d:null;return S.dati;})
   // 404 = file non ancora calcolato (primo giro serale dopo la v9.233): la card resta nascosta, senza avvisi
   .catch(e=>{if(e!==404)console.warn("[EdgeValor] insider di gruppo: dati non disponibili",e);S.prom=null;return null;});}
 const riga=r=>{const apri=window.ebHaTitolo&&ebHaTitolo(r.t);
  return `<${apri?"button type=\"button\"":"div"} class="ig-r"${apri?` data-az="${esc(r.t)}" title="Apri la scheda di ${esc(r.n)}"`:""}>
   <span class="ig-t"><b>${esc(r.t)}</b><small>${esc(r.n)}</small></span>
   <span class="ig-v"><b>${usd(r.val)}</b><small>${r.chi} insider, ultimo ${gg(r.du)}</small></span>
   <span class="ig-d">${r.dal==null?"<b>n/d</b>":`<b class="${r.dal>=0?"up":"down"}">${r.dal>0?"+":r.dal<0?"−":""}${fx(Math.abs(r.dal),1)}%</b>`}<small>dal 1° acquisto</small></span>
   <em class="ig-tag ${COL[r.tag]||"att"}">${esc(r.tag)}</em></${apri?"button":"div"}>`;};
 function disegna(box,d){const L=d.titoli,tot=d.totale||L.length,chiuso=typeof EB_PREMIUM!="undefined"&&!EB_PREMIUM;
  if(!tot){box.innerHTML="";return;}
  // v9.302 (Ya, 09/12/2026: "compressa da espandere, soprattutto da telefono") la card si apre e si chiude dall'intestazione:
  //   chiusa mostra titolo, quanti titoli e il periodo; lo stato resta in memoria finche' la pagina e' aperta
  box.innerHTML=`<details class="card ig ig-acc"${S.aperta?" open":""}><summary class="ig-sum"><span class="ig-st">Acquisti di gruppo degli insider</span>
    <span class="ig-n">${tot} ${tot==1?"titolo":"titoli"}</span><small class="ig-per">ultimi ${d.giorni||90} giorni &middot; azioni USA</small><i class="ig-car" aria-hidden="true"></i></summary>
   <div class="ig-body"><div class="ig-inf"><span>Almeno ${d.min_chi||2} dirigenti hanno comprato con soldi propri</span>${`<details class="info"><summary title="Come leggere" aria-label="Informazioni">i</summary><div>Almeno ${d.min_chi||2} dirigenti o consiglieri hanno comprato azioni sul mercato con soldi propri negli ultimi ${d.giorni||90} giorni (moduli Form 4 della SEC). Esclusi grandi azionisti, opzioni, regali e acquisti programmati. <b>Da allora</b>: prezzo di oggi rispetto al primo acquisto.</div></details>`}</div>
   <div class="ig-h" aria-hidden="true"><span>Titolo</span><span>Valore</span><span>Da allora</span></div>
   <div class="ig-l">${L.map(riga).join("")}</div>
   ${chiuso&&tot>L.length?ebBlocco(`Altri ${tot-L.length} titoli con acquisti di gruppo`,"Elenco completo aggiornato ogni sera.",{cls:"ig-lk"}):""}</div></details>`;
  box.querySelector(".ig-acc").addEventListener("toggle",e=>{S.aperta=e.target.open;});
  box.querySelectorAll(".ig-r[data-az]").forEach(b=>b.onclick=e=>{e.stopPropagation();window.ebApriTitolo&&ebApriTitolo(b.dataset.az);});}
 function monta(box){if(!box)return;if(S.dati){disegna(box,S.dati);return;}
  if(!box.innerHTML.trim())box.innerHTML=ebSk(4,40);                       // v9.242 scheletro durante il caricamento
  carica().then(d=>{if(!box.isConnected)return;if(d)disegna(box,d);else box.innerHTML="";});}
 window.ebInsiderGruppo={monta,dati:()=>S.dati};
}catch(e){console.warn("[EdgeValor] insider di gruppo",e);}})();
