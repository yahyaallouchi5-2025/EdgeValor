/* ---------- 45_chiuse.js - v8.08 SCHEDE CHIUSE AL BASIC (Ya, 18/11/2026) ----------
   Per chi NON ha Premium (EB_PREMIUM falso) queste schede sono chiuse: Forex, Macro, Volatilita' (COT e Crypto aperti dalla v9.148),
   Stagionalita', Correlazioni, Live. I loro dati NON sono nella pagina (premium.py li cifra e lascia contenitori vuoti):
   qui si mette solo la grafica del lucchetto. Ultimo file: lavora dopo che le altre schede si sono disegnate.
   COSA FA:
     1) ogni scheda chiusa mostra titolo + lucchetto "Passa a Premium" (ebBlocco di 01_base.js);
     2) DASHBOARD: "Posizionamento" e' aperta al Basic (solo i conteggi, v8.09); "Nuovi dati COT" e' aperta (v8.65,
        senza collegamento alla scheda COT); tutta la parte dei segnali COT (Settori, Forex, Materie prime, Indici, Tassi, Crypto) diventa un
        solo riquadro con lucchetto. Quadro economico, Clima, Prossima rotazione, Notizie e Paesi restano aperti;
     3) NIENTE PONTI: le card della pagina Mercati delle schede chiuse hanno il lucchetto, e nessun collegamento
        porta a contenuti veri (non ci sono nella pagina).
   Chi e' in prova o Premium non passa di qui: vede tutto come prima.
   DEBUG: EB_PREMIUM in console dice se i dati Premium sono aperti. */
(function(){try{
 if(EB_PREMIUM)return;
 const CHIUSE={
  pairs:["Forex","Tutte le coppie di valute ordinate per punteggio, con carry e divergenze."],
  volat:["Volatilità e correlazioni","Quanto si muove ogni strumento e chi si muove insieme o al contrario, tra prezzi e flussi."],   // v9.397 una sola scheda
  stag:["Stagionalità","Gli effetti stagionali affidabili, strumento per strumento."],
  corr:["Correlazioni","Chi si muove insieme e chi al contrario, tra prezzi e flussi."],
  mkt:["Macro","I driver del mercato, quanto è già scontato nei prezzi e la liquidità della Fed."],
  verifica:["Live","Il registro dei segnali veri e cosa fa il prezzo quando gli speculatori spingono."],
  notizie:["Notizie","Come reagiscono cambi, oro, indici e crypto alle notizie macro, esito per esito."]};
 window.EB_CHIUSE=Object.keys(CHIUSE);
 // v9.650 ASSAGGIO PER IL BASIC: Stagionalita' (10b_stag_roma.js) e Volatilita' (premium.py lascia uno strumento in D.vol)
 //   restano aperte su UNO strumento; sotto la scheda vera va il lucchetto con quanti altri strumenti ci sono.
 //   Senza assaggio (dati mancanti) la scheda torna al solo lucchetto, come prima.
 const AS=window.EB_ASSAGGIO||{},nVol=(D.assaggio||{}).vol||0,APERTE={stag:!!AS.stag,volat:Object.keys(D.vol||{}).length>0};
 const SOTTO={stag:[`<span data-asn="stag">Altri strumenti con Premium</span>`,"Valute, indici, materie prime e crypto: finestre, giorni e ore di ogni strumento."],
  volat:[nVol>1?`Altri ${nVol-1} strumenti con Premium`:"Altri strumenti con Premium","La volatilità di ogni strumento e le correlazioni tra prezzi e flussi."]};
 // 1) schede chiuse
 for(const k in CHIUSE){const s=$(k);if(!s)continue;const [t,x]=CHIUSE[k];
  if(APERTE[k]){s.insertAdjacentHTML("beforeend",ebBlocco(SOTTO[k][0],SOTTO[k][1],{velo:true,righe:4,cls:"plk-scheda plk-assaggio"}));
   console.log("[EdgeValor] assaggio Basic aperto:",k);continue;}
  s.innerHTML=`<h2>${t}</h2>${ebBlocco("",x,{velo:true,righe:7,cls:"plk-scheda"})}`;}
 // v9.397 le correlazioni si aprono sotto la volatilita': un solo lucchetto (niente doppione)
 {const sc=$("corr");if(sc&&CHIUSE.corr&&CHIUSE.volat)sc.innerHTML="";}
 // 2) Dashboard. v8.65 (Ya, 22/11/2026): "Nuovi dati COT" e' aperta al Basic (conto alla rovescia e data del report:
 //    nessun dato Premium). Resta solo senza collegamento alla scheda COT, che e' chiusa (niente ponti).
 // v9.148 (Ya, 02/12/2026) report COT e Crypto APERTI al Basic (dati pubblici altrove): la card "Nuovi dati COT" torna a
 //   portare alla scheda COT. In Crypto resta Premium solo la bussola macro di Bitcoin (lucchetto in 38_bussola_btc.js).
 // v9.289 (Dashboard smart) il POSIZIONAMENTO (screener, settori, card per famiglia) e' in fondo alla scheda Report COT,
 //   dentro #posiz: per il Basic tutto il blocco diventa un solo riquadro con lucchetto (i dati sono cifrati Premium)
 const po=$("posiz");
 if(po)po.innerHTML=`<h2>Posizionamento</h2>${ebBlocco("Dove puntano gli speculatori","Forex, materie prime, indici, tassi e crypto: i segnali attivi di questa settimana.",{velo:true,righe:6,cls:"plk-scheda"})}`;
 // v9.384 (Ya, 13/12/2026: "nel Basic il Clima del mercato non si clicca, come mai?") la card sembrava rotta.
 //   Ora fa come le card della pagina Mercati: apre la scheda Macro, che al Basic mostra solo il lucchetto "Passa a Premium"
 //   (i dati Premium non sono nella pagina: nessun ponte verso contenuti veri). Al posto della freccia, il lucchetto.
 document.querySelectorAll('#kpis .kz2,[data-vai="mkt"],[data-vai="verifica"]').forEach(c=>{if(c.closest("#mercati,.ngrp"))return;
  c.classList.add("kzprem");c.setAttribute("title","Premium");const v=c.querySelector(".kzvai");if(v)v.innerHTML=LUCCHETTO;});
 // 3) pagina Mercati: lucchetto sulle card delle schede chiuse (la card apre la scheda, che mostra solo il lucchetto)
 function hub(){document.querySelectorAll("#mercati [data-t],#mercati [data-vai]").forEach(c=>{const k=c.dataset.t||c.dataset.vai;
   if(CHIUSE[k]&&!c.querySelector(".hblk")){c.insertAdjacentHTML("beforeend",`<span class="hblk" title="Premium">${LUCCHETTO}</span>`);}});}
 hub();const m=$("mercati");if(m)new MutationObserver(hub).observe(m,{childList:true,subtree:true});
}catch(e){console.error("[EdgeValor] schede chiuse:",e);}})();
