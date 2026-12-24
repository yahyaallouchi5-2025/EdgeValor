/* ---------- 35_dashboard.js - v9.588 NUOVA DASHBOARD (Ya, 23/12/2026, anteprima approvata) ----------
   Dall'alto: REGIME DI MERCATO (ultime 4 settimane, prossimi 3 mesi, ciclo economico), il portafoglio (card di prima,
   04i_benvenuto.js, non toccata), INDICI USA e SPECULATORI affiancate, IN CALENDARIO.
   Nessun calcolo nuovo: legge gli stessi dati delle card di prima (D.market, D.stati, D.economie, D.opp, D.assets, agenda).
   LE CARD DI PRIMA NON SONO TOLTE: restano nella pagina, nascoste dalla classe html.nd (stile.css), e fanno da dettaglio:
   un tocco apre #quadro, #dopp o #settimana in un pannello sopra la pagina (classe nd-su), senza spostarle nel documento.
   INTERRUTTORE: v9.590 aperta a tutti (Ya, 23/12/2026: "applica subito definitivamente"). PER_TUTTI=false -> di nuovo solo il
   fondatore, con la riga in fondo per passare da una all'altra (localStorage "ebDashPrima"="1" = Dashboard di prima). Se la card principale non si disegna torna quella di prima.
   DEBUG (F12 -> Console): ebDash.stato(), ebDash.disegna(), ebDash.usa(true|false) */
try{(function(){
 const PER_TUTTI=true,H=document.documentElement,sig=$("sig"),kp=$("kpis");if(!sig||!kp)return;
 const EN=typeof EB_LANG!="undefined"&&EB_LANG=="en",LOC=EN?"en-GB":"it-IT";
 const V="#4fd6a3",R="#f2716b",G="#e9b44c",A="#2ec4b6",GR="#8a93a3";
 // v9.591 (iPhone di Ya: vedeva ancora la vecchia) la scelta "Dashboard di prima" fatta durante la prova restava salvata e,
 //   aperta a tutti, non c'era piu' il tasto per tornare indietro. Aperta a tutti: scelta cancellata e ignorata;
 //   ebDash.usa(false) serve solo per il debug e dura fino alla ricarica.
 let provaVecchia=false;
 if(PER_TUTTI)try{localStorage.removeItem("ebDashPrima");}catch(e){}
 const prima=()=>{if(PER_TUTTI)return provaVecchia;try{return localStorage.getItem("ebDashPrima")=="1";}catch(e){return false;}};
 const puo=()=>PER_TUTTI||H.classList.contains("eb-admin"),attiva=()=>puo()&&!prima();
 const sg=(v,d=1)=>{const r=Math.abs(v)<.5/10**d?0:v;return (r>0?"+":r<0?"−":"")+fx(Math.abs(r),d)+"%";};
 const roma=d=>new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Rome"}).format(d);
 const ore=d=>d.toLocaleTimeString("it-IT",{timeZone:"Europe/Rome",hour:"2-digit",minute:"2-digit"});
 // ogni parte e' protetta da sola: se una non si disegna le altre restano
 //   e l'errore va nel Registro anomalie (ebErrore)
 const parte=(n,f)=>{try{return f()||"";}catch(e){console.warn("[EdgeValor] dashboard:",n,"non disegnata",e);try{ebErrore("Dashboard: "+n,e);}catch(_){}return "";}};

 // ---------- 1) REGIME DI MERCATO ----------
 const colonna=(k,t,c,fig,st,sotto)=>`<button type="button" class="nd-col" data-nd="${k}" style="--c:${c}"><span class="nd-q">${T(t)}</span><span class="nd-fig">${fig}</span><b>${T(st)}</b><small>${sotto?T(sotto).replace("S&P 500","S&amp;P&nbsp;500"):""}</small></button>`;
 // stesse soglie della card di prima (04_dashboard.js): da 30 fiducia, da -30 paura
 function clima(){const r=D.market?D.market.risk:null;if(r==null)return "";
  const [s,c]=r>=30?["Fiducia",V]:r<=-30?["Paura",R]:["Neutro",G],a=Math.PI*(1-(Math.max(-96,Math.min(96,r))+100)/200);
  return colonna("clima","Ultime 4 settimane",c,`<svg viewBox="0 0 120 66" aria-hidden="true"><defs><linearGradient id="ndarco"><stop offset="0" stop-color="${R}"/><stop offset=".5" stop-color="${G}"/><stop offset="1" stop-color="${V}"/></linearGradient></defs><path d="M12 58A48 48 0 0 1 108 58" fill="none" stroke="url(#ndarco)" stroke-width="9" stroke-linecap="round"/><line x1="60" y1="58" x2="${(60+38*Math.cos(a)).toFixed(1)}" y2="${(58-38*Math.sin(a)).toFixed(1)}" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/><circle cx="60" cy="58" r="5" fill="var(--ink)"/></svg>`,s,"clima del mercato");}
 function rischio(){const m=D.economie&&D.economie.ambiente;if(!m||!m.stato)return "";
  const k=["SFAVOREVOLE","NEUTRO","FAVOREVOLE"].indexOf(m.stato);if(k<0)return "";
  const C=[R,G,V],h=[42,30,18];
  return colonna("rischio","Prossimi 3 mesi",C[k],`<span class="nd-ba" aria-hidden="true">${C.map((c,i)=>`<i class="${i==k?"on":""}" style="--c:${c};height:${h[i]}px">${i==k?`<u>${m.freq[i]}%</u>`:""}</i>`).join("")}</span><span class="sr-only">${m.freq[k]}%</span>`,["Sfavorevole","Neutro","Favorevole"][k],"rischio di drawdown dell'S&P 500");}
 const FASI=[["Ripresa",V],["Espansione",A],["Rallentamento",R],["Stagflazione",G]];
 // "nuovo" solo se il cambio confermato (registro degli stati) e' di 7 giorni al massimo ed e' la fase mostrata
 const nuova=x=>{const s=D.stati&&D.stati.stati&&D.stati.stati["ciclo:"+x.id];return !!(s&&s.prima&&s.stato==x.regime&&s.dal&&(Date.now()-Date.parse(s.dal+"T12:00:00Z"))/864e5<=7);};
 function ciclo(){const E=(D.economie&&D.economie.economie)||[];if(!E.length)return "";
  const fase=x=>x.regime=="Recessione"?"Rallentamento":x.regime,b=window.ebBandiera||(()=>"");
  return `<div class="nd-col nd-ci"><span class="nd-q">${T("Ciclo economico")}</span><div class="nd-fasi">${FASI.map(([f,c])=>{const L=E.filter(x=>fase(x)==f);
   return `<div style="--c:${c}"${L.length?"":' class="nd-vuota"'}><b>${T(f)}</b><span>${L.map(x=>`<button type="button" data-nd="paese" data-id="${esc(x.id)}">${b(x.id)}<em>${T(x.nome)}</em>${nuova(x)?`<i title="${T("nuovo")}">${T("nuovo")}</i>`:""}</button>`).join("")||"<s>—</s>"}</span></div>`;}).join("")}</div></div>`;}
 const INFO=()=>`<details class="info"><summary title="${T("Come si legge")}" aria-label="${T("Informazioni")}">i</summary><div><b>${T("Ultime 4 settimane")}</b>: ${T("umore del mercato, da VIX, obbligazioni e tassi.")}<br><b>${T("Prossimi 3 mesi")}</b>: ${T("sette misure su prezzo, tassi, credito, materie prime e volatilità. La percentuale dice quante volte, dal 1973, l'S&P 500 ha perso oltre il 10% nei 3 mesi dopo uno stato come questo.")}<br><b>${T("Ciclo economico")}</b>: ${T("la fase di ogni economia, da crescita e inflazione.")}<br>${T("Tocca un riquadro per il dettaglio.")}</div></details>`;
 function regime(){const c=[parte("clima",clima),parte("rischio",rischio),parte("ciclo",ciclo)];if(!c.some(Boolean))return "";
  return `<div class="nd-c nd-regime"><h2>${T("Regime di mercato")} ${INFO()}</h2><div class="nd-tre${c[0]&&c[1]?"":" nd-manca"}">${c.join("")}</div></div>`;}

 // ---------- 2) INDICI USA ----------
 const testa=(t,p,k)=>`<header><h3>${T(t)}</h3>${p||""}${k?`<button type="button" class="nd-ap" data-nd="${k}" aria-label="${T("Apri il dettaglio")}: ${T(t)}">›</button>`:""}</header>`;
 function indici(){const O=D.opp;
  if(!O||!Array.isArray(O.etf)){                                       // Basic: i livelli sono Premium
   if(typeof EB_PREMIUM!="undefined"&&!EB_PREMIUM)return `<div class="nd-c nd-idx">${testa("Indici USA")}<div class="nd-lk"><span>${LUCCHETTO}</span><p>${T("Livello di entrata e di uscita sugli indici, ETF in euro con ISIN e avvisi.")}</p><button type="button" data-premium>${T("Passa a Premium")}</button></div></div>`;
   return "";}
  const nm=x=>EN&&x.en?x.en:x.n,st=x=>window.ebOpp&&ebOpp.statoDi?ebOpp.statoDi(x):x.stato,W=window.ebOpp&&ebOpp.tempo?ebOpp.tempo():null,ora=W?ore(W.fi):"21:55";
  const quando=!W?"":W.stato=="chiusa"?T("alla prossima chiusura USA"):W.stato=="finita"?T("in attesa del prezzo di chiusura"):`${T("stasera alle")} <b>${ora}</b>`;
  const S=O.etf.map(x=>{const s=st(x),v=s=="vicino",chiusa=s=="chiusa",c=v?V:chiusa?GR:s=="liquida"?"#f5a524":"#5b9bff";
   return `<div class="nd-seg" style="--c:${c}"><button type="button" data-nd="indici"><small>${T(v?"Entrata possibile":chiusa?"Conclusa":"Rimbalzo in corso")}</small><b>${esc(nm(x))}</b><strong>${sg(chiusa?x.r||0:v?x.pe:x.px,2)}</strong><span>${chiusa?T("risultato"):`${T(v?"entrata":"uscita")} ${quando}`}</span></button>${x.isin&&!chiusa?`<button type="button" class="nd-isin" data-isin="${esc(x.isin)}">${T("Copia ISIN")}</button>`:""}</div>`;}).join("");
  const N=O.etf.filter(x=>st(x)=="vicino").length,pil=N?`<em class="nd-pil ok">${N} ${T(N==1?"opportunità":"opportunità ")}</em>`:O.etf.length?`<em class="nd-pil">${T("in corso")}</em>`:`<em class="nd-pil">${T("nessun segnale")}</em>`;
  // distanza dalla media a 200 giorni: neutri[5] e, per gli indici con un segnale, dal prezzo e dalla media della stessa riga
  const L=(O.neutri||[]).map(y=>({n:EN&&y[2]?y[2]:y[1],d:y.length>5?y[5]:null})).concat(O.etf.map(x=>({n:nm(x),d:x.s200>0?(x.c/x.s200-1)*100:null}))).filter(x=>x.d!=null).sort((a,b)=>b.d-a.d);
  const mx=Math.max(6,...L.map(x=>Math.abs(x.d)));
  return `<div class="nd-c nd-idx${N?" nd-acc":""}">${testa("Indici USA",pil,"indici")}${S}${/* con un segnale le barre lasciano il posto: la card resta alta come quella accanto */L.length&&!S?`<div class="nd-righe">${L.map(x=>`<div><b>${esc(x.n)}</b><span><u></u><i class="${x.d>=0?"su":""}" style="left:${(50+x.d/mx*44).toFixed(1)}%"></i></span><em>${sg(x.d)}</em></div>`).join("")}</div><p class="nd-no">${T("distanza dalla media a 200 giorni")}</p>`:""}</div>`;}

 // ---------- 3) SPECULATORI (stessa regola della scheda COT: indice agli estremi dei 3 anni) ----------
 function speculatori(){const L=Object.values(D.assets||{}).filter(a=>a.idx!=null&&a.key!="USD"&&a.crowded).sort((x,y)=>Math.abs(y.idx-50)-Math.abs(x.idx-50));
  const su=L.filter(a=>a.idx>=50).length,misti=su&&su<L.length,t=!L.length||misti?"Speculatori, posizioni estreme":su?"Speculatori, acquisti estremi":"Speculatori, vendite estreme";
  return `<div class="nd-c nd-spec">${testa(t,"","cot")}${L.length?`<div class="nd-nomi">${L.slice(0,6).map(a=>`<button type="button" data-nd="cot">${misti?`<i class="${a.idx>=50?"su":"giu"}">${a.idx>=50?"▲":"▼"}</i>`:""}<span>${T(esc(a.it||a.name))}</span></button>`).join("")}${L.length>6?`<button type="button" data-nd="cot" class="nd-piu"><span>${T("Vedi tutti")} (${L.length})</span></button>`:""}</div>`:`<p class="nd-no">${T("Nessun mercato agli estremi questa settimana.")}</p>`}</div>`;}

 // ---------- 4) IN CALENDARIO: dati ad alto impatto e borse chiuse dei prossimi 7 giorni, con l'esito di quelli di oggi ----------
 const ESITI={};                                                        // codice|utc -> esito (04e_settimana.js, calendario)
 function eventi(){const ora=Date.now(),g0=roma(new Date());
  const L=(window.ebEventi?ebEventi():[]).filter(e=>{const t=Date.parse(e.utc);return roma(new Date(t))==g0||(t>ora&&t-ora<7.5*864e5);});
  return L.sort((a,b)=>Date.parse(a.utc)-Date.parse(b.utc));}
 function esito(e){const x=ESITI[e.codice+"|"+e.utc];if(!x||!x.att)return ["",""];
  if(x.banca)return [numero(x.att)+" · "+T(x.d>0?"tassi alzati":x.d<0?"tassi tagliati":"tassi invariati"),"ok"];
  // misura del dato ("sul mese", "sull'anno") quando il valore viene da scenari.py
  const m=(String((((D.agenda||{}).scenari||{})[e.codice]||{}).prec||"").match(/ (sull'anno|sul mese)$/)||[])[1];
  return [numero(x.att)+(m&&!x.prev?" "+T(m):"")+(x.cat?" · "+T(x.cat=="in linea"?"in linea con le attese":x.cat=="sopra"?"sopra le attese":"sotto le attese"):""),"ok"];}
 async function leggiEsiti(){if(!window.ebSettimana||!ebSettimana.esitoDi)return;let n=0;
  for(const e of eventi().filter(x=>Date.parse(x.utc)<=Date.now())){try{const x=await ebSettimana.esitoDi(e);if(x&&x.att){ESITI[e.codice+"|"+e.utc]=x;n++;}}catch(z){console.warn("[EdgeValor] dashboard: esito non letto",e.codice,z);}}
  if(n)disegna();}
 const chiusa=f=>EN&&f.m&&f.nome?`${T(f.m.length>1?"Borse chiuse":"Borsa chiusa")}: ${f.m.map(x=>T(x)).join(", ")} (${f.nome})`:f.t;
 const numero=v=>EN?String(v).replace(/(\d),(\d)/g,"$1.$2"):v;          // i valori di scenari.py hanno la virgola italiana
 function calendario(){const g={},met=(d,h)=>(g[d]=g[d]||[]).push(h),adesso=Date.now(),oggi=roma(new Date()),dom=roma(new Date(adesso+864e5));
  eventi().forEach(e=>{const t=new Date(e.utc),[r,c]=t<=adesso?esito(e):["",""];
   met(roma(t),`<button type="button" class="nd-ev ${c}${t<=adesso?" fatto":""}" data-nd="calendario"><i>${ore(t)}</i><b>${T(esc(String(e.nome).replace(/\s*\(.*\)$/,"")))}</b>${r?`<small>${esc(r)}</small>`:""}</button>`);});
  (window.ebChiuse||[]).forEach(f=>{if(f.ymd>=oggi)met(f.ymd,`<div class="nd-ev nd-fe"><b>${esc(chiusa(f))}</b></div>`);});
  const K=Object.keys(g).sort();
  const nome=k=>{const d=new Date(k+"T12:00:00Z"),b=k==oggi?T("Oggi"):k==dom?T("Domani"):d.toLocaleDateString(LOC,{weekday:"long",timeZone:"UTC"});
   return `<b>${b[0].toUpperCase()+b.slice(1)}</b><small>${d.toLocaleDateString(LOC,{day:"numeric",month:"short",timeZone:"UTC"})}</small>`;};
  return `<div class="nd-c nd-cal">${testa("In calendario","","calendario")}${K.length?`<div class="nd-tl" style="--n:${Math.min(4,K.length)}">${K.map(k=>`<div class="nd-g${k==oggi?" on":""}"><div class="nd-gd">${nome(k)}</div>${g[k].join("")}</div>`).join("")}</div>`:`<p class="nd-no">${T("Nessun dato ad alto impatto nei prossimi 7 giorni.")}</p>`}</div>`;}

 // ---------- DISEGNO: si tocca la pagina solo se qualcosa e' cambiato ----------
 let su=null,giu=null,riga=null;const vecchio={};
 const metti=(el,k,h)=>{if(vecchio[k]===h)return;vecchio[k]=h;el.innerHTML=h;};
 function disegna(){
  if(riga)riga.hidden=!puo();
  if(puo()&&!PER_TUTTI){if(!riga){riga=document.createElement("button");riga.type="button";riga.className="nd-riga";riga.onclick=()=>usa(prima());sig.appendChild(riga);}
   riga.textContent=T(prima()?"Prova la nuova Dashboard":"Torna alla Dashboard di prima");}
  if(!attiva()){H.classList.remove("nd");chiudi();return;}
  const r=parte("regime",regime);if(!r){H.classList.remove("nd");console.warn("[EdgeValor] dashboard: dati mancanti, resta quella di prima");return;}
  if(!su){su=document.createElement("div");su.id="ndsu";su.className="nd-z";giu=document.createElement("div");giu.id="ndgiu";giu.className="nd-z";
   [su,giu].forEach(z=>z.addEventListener("click",clic));}
  const cima=$("prossimi");if(!su.isConnected)cima?cima.after(su):sig.prepend(su);if(!giu.isConnected)kp.after(giu);
  metti(su,"su",r);const ix=parte("indici",indici),sp=parte("speculatori",speculatori);
  metti(giu,"giu",`<div class="nd-due${ix&&sp?"":" nd-uno"}">${ix}${sp}</div>`+parte("calendario",calendario));
  H.classList.add("nd");}

 // ---------- DETTAGLIO: la card di prima si apre sopra la pagina ----------
 let aperto=null,velo=null,scorri=0;
 function apri(id,poi){const e=$(id);if(!e)return;chiudi();
  if(!velo){velo=document.createElement("div");velo.id="ndvelo";velo.innerHTML=`<button type="button" aria-label="${T("Chiudi")}">✕</button>`;velo.onclick=chiudi;document.body.appendChild(velo);}
  scorri=scrollY;aperto=e;e.classList.add("nd-su");velo.classList.add("on");H.classList.add("nd-aperto");e.scrollTop=0;
  try{poi&&poi(e);}catch(x){console.warn("[EdgeValor] dashboard: dettaglio",id,x);}
  console.info("[EdgeValor] dashboard: aperto",id);}
 function chiudi(){if(!aperto)return;aperto.classList.remove("nd-su","nd-solo");velo.classList.remove("on");H.classList.remove("nd-aperto");aperto=null;scrollTo(0,scorri);}
 addEventListener("keydown",e=>{if(e.key=="Escape"&&aperto&&!document.querySelector(".cmodal"))chiudi();});
 // un titolo o un collegamento dentro il pannello porta a un'altra scheda: il pannello si chiude da solo
 new MutationObserver(()=>{if(aperto&&!sig.classList.contains("on"))chiudi();}).observe(sig,{attributes:true,attributeFilter:["class"]});
 const paese=(id,punto)=>apri("quadro",q=>{q.classList.add("nd-solo");
  const n=((D.economie&&D.economie.economie)||[]).find(x=>x.id==id);q.style.setProperty("--ndp",JSON.stringify(n?" · "+T(n.nome):""));const b=q.querySelector(`.qe-card[data-id="${id}"]`);if(b&&!b.classList.contains("on"))b.click();
  const p=punto&&q.querySelector(punto);q.scrollTop=p?p.getBoundingClientRect().top-q.getBoundingClientRect().top-14:0;});
 function clic(e){const c=e.target.closest("[data-isin]");
  if(c){(navigator.clipboard?navigator.clipboard.writeText(c.dataset.isin):Promise.reject()).then(()=>{c.textContent=T("Copiato");setTimeout(()=>{c.textContent=T("Copia ISIN");},2200);}).catch(()=>{c.textContent=c.dataset.isin;});return;}
  const b=e.target.closest("[data-nd]");if(!b)return;const k=b.dataset.nd;
  if(k=="clima")go("mkt");else if(k=="cot")go("assets");else if(k=="rischio")paese("usa",".am");else if(k=="paese")paese(b.dataset.id);
  else if(k=="indici")apri("dopp",()=>{if(!document.querySelector("#dopp .oc.chiusa")||!window.ebOpp)return;try{["p","v"].forEach(x=>localStorage.setItem("ebOppChiusa_"+x,"0"));}catch(_){}ebOpp.disegna();});
  else if(k=="calendario")apri("settimana");}
 function usa(nuova){provaVecchia=!nuova;if(!PER_TUTTI)try{nuova?localStorage.removeItem("ebDashPrima"):localStorage.setItem("ebDashPrima","1");}catch(e){}console.log("[EdgeValor] dashboard:",nuova?"nuova":"di prima");disegna();scrollTo(0,0);}
 // "Mostrami" delle Novita' (39b_novita_chat.js): dove si trova, nella nuova Dashboard, un punto di quella di prima
 function faro(q){if(!H.classList.contains("nd")||!q)return null;const id=(q.match(/data-id="?(\w+)/)||[])[1];
  const s=/am-fasi|\.am\b/.test(q)?'[data-nd="rischio"]':id?`[data-nd="paese"][data-id="${id}"]`:/quadro|qe-|cd-fasi/.test(q)?".nd-ci":/kz2|clima/.test(q)?'[data-nd="clima"]':/kz1/.test(q)?".nd-spec":/dopp|topaz/.test(q)?".nd-idx":/settimana|prossimi|kz4/.test(q)?".nd-cal":/kpis/.test(q)?".nd-regime":null;
  return s&&sig.querySelector(s);}

 disegna();
 // l'account si legge dopo la pagina: la classe del fondatore arriva piu' tardi
 let era=puo();new MutationObserver(()=>{const p=puo();if(p!==era){era=p;disegna();if(p)leggiEsiti();}}).observe(H,{attributes:true,attributeFilter:["class"]});
 ["eb-chiuse","eb-banche"].forEach(n=>addEventListener(n,()=>{disegna();if(n=="eb-banche"&&attiva())leggiEsiti();}));
 setTimeout(()=>{if(attiva())leggiEsiti();},1500);
 setInterval(()=>{if(!document.hidden&&attiva()&&sig.classList.contains("on"))disegna();},60000);
 // v9.598 a mezzanotte (ora di Roma) il calendario cambia giorno: si ridisegna anche se la pagina era ferma o nascosta,
 //   cosi' l'autocontrollo non trova i dati di ieri accanto al conteggio di oggi
 let giorno=roma(new Date());const cambiaGiorno=()=>{const g=roma(new Date());if(g===giorno)return;giorno=g;if(attiva()){console.info("[EdgeValor] dashboard: nuovo giorno",g);disegna();}};
 setInterval(cambiaGiorno,5000);document.addEventListener("visibilitychange",cambiaGiorno);
 window.ebDash={disegna,usa,faro,chiudi,stato:()=>({nuova:H.classList.contains("nd"),puo:puo(),esiti:ESITI,eventi:(cambiaGiorno(),eventi().length)})};
})();}catch(e){fail("Dashboard","ndsu",e);}
