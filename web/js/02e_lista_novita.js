/* ---------- 02e_lista_novita.js - v9.154 "DALL'ULTIMA VISITA" NELLA MIA LISTA (Ya, 02/12/2026) ----------
   Leva per l'abitudine: chi apre il terminale vede subito cosa e' CAMBIATO sulle voci della sua lista dall'ultima volta.
   Nessun dato nuovo da scaricare: si confronta lo STATO di oggi di ogni voce con la "foto" salvata nel browser.

   STATO DI OGNI VOCE (solo cambi che si capiscono in una parola):
     me (mercato COT)  -> speculatori: Pressione in acquisto / Comprano / Neutri / Vendono / Pressione in vendita (stesse soglie del
                          Report COT, 06_strumenti.js: 40 e 15 punti) + "Acquisti/Vendite record" quando compare il bollino
     fx (coppia forex) -> etichetta del segnale (Premium: D.pairs; per il Basic e' vuoto e non si confronta nulla)
     pa (paese)        -> economia (in crescita / in calo) e borsa (sopra / sotto la media)
     az (azienda)      -> sopra / sotto la media a 200 giorni (t200 = distanza %, campo Basic di azioni/indice.json)
   COME FUNZIONA:
     - localStorage "ebListaFoto" = {"me:GOLD": "Comprano", ...}: la foto dell'ultima visita, aggiornata a ogni giro;
     - un cambio trovato finisce in "ebListaCambi" (al massimo 30, i piu' recenti per primi) con data e stato di prima;
     - "ebListaVista" = quando l'utente ha aperto la lista l'ultima volta: i cambi piu' recenti sono "nuovi"
       (puntino sulla voce "La mia lista" e riquadro "Dall'ultima visita" in cima al pannello).
     - una voce appena aggiunta entra nella foto senza generare un cambio (niente falsi avvisi).
   v9.154 PRIMA SOLO PER IL FONDATORE (regola di Ya: le funzioni nuove si provano sul suo profilo): visibile con la
   classe html.eb-admin (36_account.js). Il calcolo gira per tutti: quando si apre a tutti basta togliere la regola CSS.
   DEBUG: ebListaNovita.cambi() elenco; ebListaNovita.prova() ricalcola; ebListaNovita.azzera() svuota foto e cambi. */
try{(function(){
 const KF="ebListaFoto",KC="ebListaCambi",KV="ebListaVista",MAXC=30;
 const leggi=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k)||"null");return v==null?d:v;}catch(e){return d;}};
 const scrivi=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}};
 const lista=()=>{try{return window.ebLista&&ebLista.esporta?ebLista.esporta():{az:[],pa:[],fx:[],me:[]};}catch(e){return {az:[],pa:[],fx:[],me:[]};}};
 const livello=s=>s>=40?"Pressione in acquisto":s>=15?"Comprano":s>-15?"Neutri":s>-40?"Vendono":"Pressione in vendita";
 const ETI_FX={"STRONG BUY":"Pressione al rialzo",BUY:"Rialzo",NEUTRO:"Neutro",SELL:"Ribasso","STRONG SELL":"Pressione al ribasso"};
 let titoli=null;                                              // azioni/indice.json, letto solo se ci sono aziende in lista

 // stato di oggi di ogni voce: {chiave: [nome, stato, verso]} (verso +1 migliora, -1 peggiora, 0 neutro)
 function statoOggi(L){const out={};
  (L.me||[]).forEach(k=>{const a=(D.assets||{})[k];if(!a||a.score==null)return;
   const s=livello(a.score)+(a.crowded?(a.score>0?" · acquisti record":" · vendite record"):"");
   out["me:"+k]=[a.it||a.name||k,"speculatori: "+s.toLowerCase(),Math.sign(a.score)];});
  (L.fx||[]).forEach(c=>{const p=(D.pairs||[]).find(x=>x.pair==c);if(!p||!p.label)return;
   out["fx:"+c]=[c.slice(0,3)+"/"+c.slice(3),"segnale: "+(ETI_FX[p.label]||p.label).toLowerCase(),Math.sign(p.score||0)];});
  (L.pa||[]).forEach(iso=>{const r=((D.paesi||{}).paesi||[]).find(x=>x.iso==iso);if(!r)return;
   const b=r.b||{},eco=r.stato=="crescita"?"economia in crescita":r.stato?"economia in calo":null,
    bor=b.su===true?"borsa sopra la media":b.su===false?"borsa sotto la media":null;
   if(eco)out["pa:"+iso+":e"]=[r.nome,eco,r.stato=="crescita"?1:-1];
   if(bor)out["pa:"+iso+":b"]=[r.nome,bor,b.su?1:-1];});
  // t200 = distanza % dalla media a 200 giorni (positiva = sopra)
  if(titoli)(L.az||[]).forEach(tk=>{const t=titoli.find(x=>x.t==tk);if(!t||typeof t.t200!="number")return;
   out["az:"+tk]=[t.n||tk,t.t200>=0?"sopra la media a 200 giorni":"sotto la media a 200 giorni",t.t200>=0?1:-1];});
  return out;}

 // confronto con la foto: i cambi nuovi entrano in cima all'elenco; la foto diventa quella di oggi
 function confronta(){const L=lista(),oggi=statoOggi(L),foto=leggi(KF,{}),cambi=leggi(KC,[]),ora=Date.now(),nuovaFoto={};
  Object.entries(oggi).forEach(([k,[nome,stato,verso]])=>{nuovaFoto[k]=stato;
   if(foto[k]!=null&&foto[k]!==stato){cambi.unshift({k,nome,da:foto[k],a:stato,v:verso,t:ora});}});
  // voci della foto che non hanno uno stato oggi (es. dati Premium non presenti): si conserva lo stato di prima
  //   (le voci tolte dalla lista escono dalla foto e dai cambi)
  Object.keys(foto).forEach(k=>{if(nuovaFoto[k]==null&&isPresente(L,k))nuovaFoto[k]=foto[k];});
  const ok=cambi.filter(c=>isPresente(L,c.k)).slice(0,MAXC);
  scrivi(KF,nuovaFoto);scrivi(KC,ok);return ok;}
 function isPresente(L,k){const [tp,id]=k.split(":");return (L[tp]||[]).includes(id);}

 const quando=t=>{const g=Math.floor((Date.now()-t)/864e5);return g<1?"oggi":g==1?"ieri":g+" giorni fa";};
 const ICO={1:'<path d="M12 19V5M5 12l7-7 7 7"/>',"-1":'<path d="M12 5v14M5 12l7 7 7-7"/>',0:'<path d="M5 12h14M13 6l6 6-6 6"/>'};
 // v9.468 (Ya, 18/12/2026: "dall'ultima visita potresti anche toglierlo, complica solo rumore") riquadro e puntino tolti.
 //   Calcolo spento (nessun confronto, nessuna foto salvata); il codice resta per chi volesse riaccenderlo (SPENTO=false).
 const SPENTO=true;
 function disegna(){const box=document.getElementById("lbox");if(!box)return;
  if(SPENTO){const v=document.getElementById("lnov");if(v)v.remove();const q=document.querySelector("#lapri .lnovp");if(q)q.remove();return;}
  let el=document.getElementById("lnov");
  const cambi=leggi(KC,[]),vista=leggi(KV,0),nuovi=cambi.filter(c=>c.t>vista);
  // puntino sulla voce "La mia lista": quanti cambi non ancora visti
  const btn=document.getElementById("lapri");
  if(btn){let p=btn.querySelector(".lnovp");if(!p&&nuovi.length){p=document.createElement("em");p.className="lnovp";p.setAttribute("aria-label","Novità sulla tua lista");btn.appendChild(p);}
   if(p){p.hidden=!nuovi.length;p.textContent=nuovi.length>9?"9+":String(nuovi.length);}}
  if(!cambi.length){if(el)el.remove();return;}
  // dentro l area che scorre del pannello (sopra ai risultati e alle voci): la barra laterale ha un altezza fissa
  if(!el){el=document.createElement("div");el.id="lnov";el.className="lnov";const sc=box.querySelector(".lscorri")||box;sc.insertBefore(el,sc.firstChild);}
  el.innerHTML=`<h3 class="lt">Dall'ultima visita <small>${nuovi.length?nuovi.length+" nuov"+(nuovi.length==1?"o":"i"):cambi.length}</small></h3>
   <div class="lnov-l">${cambi.slice(0,6).map(c=>{const [tp,...id]=c.k.split(":");
    return `<div class="lnov-r${c.t>vista?" nuovo":""}" data-tp="${esc(tp)}" data-id="${esc(id[0])}" role="button" tabindex="0">
     <i class="v${c.v>0?"su":c.v<0?"giu":"neu"}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICO[c.v>0?1:c.v<0?-1:0]}</svg></i>
     <div><b>${esc(c.nome)}</b><span>${esc(c.a)}</span><small>prima: ${esc(c.da)} · ${quando(c.t)}</small></div></div>`;}).join("")}</div>`;}
 // tocco su un cambio: si va alla voce (stessa strada della lista)
 document.addEventListener("click",ev=>{const r=ev.target.closest&&ev.target.closest(".lnov-r");if(!r)return;
  const tp=r.dataset.tp,id=r.dataset.id;
  if(tp=="az"&&window.ebApriTitolo)ebApriTitolo(id);
  else if(tp=="fx"&&typeof apriGrafico=="function")setTimeout(()=>apriGrafico("p:"+id),60);
  else if(tp=="me"&&typeof apriGrafico=="function")setTimeout(()=>apriGrafico("a:"+id),60);
  else if(tp=="pa"){try{go("sig");}catch(e){}}});
 // aprendo la lista i cambi diventano "visti" (il riquadro resta, senza evidenza, fino al prossimo cambio)
 const btn=document.getElementById("lapri");
 if(btn)btn.addEventListener("click",()=>{setTimeout(()=>{if(!document.getElementById("lbox").hidden){disegna();scrivi(KV,Date.now());
   const p=btn.querySelector(".lnovp");if(p)p.hidden=true;}},50);});
 function prova(){if(!SPENTO)confronta();disegna();}
 // primo giro subito con mercati, forex e paesi; le aziende quando arriva il loro elenco
 prova();
 const L0=lista();
 if((L0.az||[]).length)fetch("../azioni/indice.json",{cache:"no-cache"}).then(r=>r.ok?r.json():null).then(j=>typeof premJ=="function"&&j?premJ(j):j)
  .then(j=>{if(j&&Array.isArray(j.titoli)){titoli=j.titoli;prova();}}).catch(()=>{});
 // lista cambiata (stellina): la voce nuova entra nella foto senza avvisi
 document.addEventListener("eblista",()=>setTimeout(prova,30));
 window.ebListaNovita={cambi:()=>leggi(KC,[]),prova,azzera:()=>{scrivi(KF,{});scrivi(KC,[]);scrivi(KV,0);disegna();}};
})();}catch(e){console.warn("[EdgeValor] lista: novità",e);}
