/* ---------- 04w_opportunita.js - v9.283 CARD "OPPORTUNITA'" DELLA DASHBOARD (Ya, 07/12/2026) ----------
   Al posto della vetrina dell'Azionario. v9.285 aperta a TUTTI I PREMIUM: i dati D.opp sono cifrati Premium, quindi chi e'
   Basic non li ha e vede la vetrina come prima (classe "eb-opp" su <html> solo quando la card si disegna, vedi stile.css).
   COSA MOSTRA (dati D.opp da cot_radar/ritracciamenti.py, Premium cifrati):
     - barra del tempo in ORA ITALIANA: apertura e chiusura della borsa USA (calcolate dall'ora di New York, quindi giuste
       anche nelle settimane in cui USA ed Europa cambiano l'ora in giorni diversi), conto alla rovescia e finestra di
       esecuzione (gli ultimi 5 minuti prima della chiusura);
     - OPPORTUNITA' RIALZISTA (verde): "Entra se l'indice chiude a X% o meno" con la lancetta (quanto manca al livello);
     - MANTIENI LA POSIZIONE (blu): "Liquida se chiude a +Y% o piu'"; diventa LIQUIDA LA POSIZIONE (arancio) appena il
       prezzo del giorno raggiunge il livello di uscita; POSIZIONE LIQUIDATA (arancio) il giorno dopo l'uscita, con il
       risultato, poi sparisce;
     - sotto ogni segnale l'ETF in euro con ISIN e "Copia ISIN", e la campanella per gli avvisi di quell'indice;
     - v9.287 AVVISI AUTOMATICI per ogni Premium (in prova o abbonato), senza scelta degli indici (funzione edge
       "opportunita", public.opp_premium). La campanella e' solo una SPIA, non si tocca: dorata = segnale in corso,
       grigia = posizione liquidata (avvisi finiti).
   PREZZO DEL GIORNO: live.json (giro live, ritardo di borsa ~15 minuti), letto ogni minuto solo a borsa USA aperta.
   I livelli sono in % sulla chiusura di ieri dell'ETF americano: valgono per qualsiasi ETF sullo stesso indice.
   DEBUG (F12 -> Console): ebOpp.dati(), ebOpp.disegna(), ebOpp.live() */
try{(function(){
 const box=$("dopp");if(!box)return;
 // v9.424 (Ya, 16/12/2026: "nel Basic si vede ancora la selezione delle azioni: qui va l'Indici ETF, censurato") chi e'
 //   Basic vede la card Indici ETF con il velo e il lucchetto (stesso posto e stessa testata del Premium), non la vetrina
 //   delle azioni. I dati D.opp restano cifrati: nel velo ci sono solo righe finte sfocate.
 if(typeof EB_PREMIUM!="undefined"&&!EB_PREMIUM&&!(D.opp&&Array.isArray(D.opp.etf))){
  box.innerHTML=`<div class="ohd"><h3 class="otit">${T("Indici ETF")}</h3></div>`+ebBlocco(T("Opportunità del giorno"),T("Livello di entrata e di uscita sugli indici, ETF in euro con ISIN e avvisi."),{velo:true,righe:6,cls:"oplk"});
  box.classList.add("pieno");document.documentElement.classList.add("eb-opp");console.log("[EdgeValor] Indici ETF: Basic, card con il lucchetto");return;}
 const O=D.opp;if(!O||!Array.isArray(O.etf))return;
 const EN=EB_LANG=="en",LOC=EN?"en-US":"it-IT";
 const COL={vicino:"#4fd6a3",posizione:"#5b9bff",liquida:"#f5a524",chiusa:"#f5a524"};   // ribassista (non usato): #f2716b
 const sg=(v,d=2)=>v==null||isNaN(v)?"—":(v>0?"+":v<0?"−":"")+fx(Math.abs(v),d);
 const MM=EN?["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]:["gen","feb","mar","apr","mag","giu","lug","ago","set","ott","nov","dic"];
 const MESI=EN?["January","February","March","April","May","June","July","August","September","October","November","December"]
  :["gennaio","febbraio","marzo","aprile","maggio","giugno","luglio","agosto","settembre","ottobre","novembre","dicembre"];
 const gg=d=>d?(EN?MM[+d.slice(5,7)-1]+" "+(+d.slice(8,10)):+d.slice(8,10)+" "+MM[+d.slice(5,7)-1]):"";
 const lungo=d=>d?(EN?MESI[+d.slice(5,7)-1]+" "+(+d.slice(8,10))+", "+d.slice(0,4):+d.slice(8,10)+" "+MESI[+d.slice(5,7)-1]+" "+d.slice(0,4)):"";
 const nome=x=>EN&&x.en?x.en:x.n;
 const info=t=>`<details class="info"><summary title="${T("Come si legge")}" aria-label="${T("Informazioni")}">i</summary><div>${t}</div></details>`;
 const S=O.studio&&O.studio["1"]||{},COSTO=0.10;
 let sel=null,LV={},lvT=0;

 // ---------- ORARI: apertura (9:30) e chiusura (16:00) di New York in ora italiana
 const FNY=new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",hour12:false,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit"});
 const parti=d=>Object.fromEntries(FNY.formatToParts(d).map(x=>[x.type,x.value]));
 // istante in cui a New York, OGGI (giorno di New York), sono le h:m -> si corregge la stima finche' l'ora letta coincide
 function istanteNY(h,m){const p=parti(new Date()),voluto=Date.UTC(+p.year,+p.month-1,+p.day,h,m);let t=voluto;
  for(let k=0;k<3;k++){const q=parti(new Date(t));t+=voluto-Date.UTC(+q.year,+q.month-1,+q.day,+q.hour%24,+q.minute);}return new Date(t);}
 const IT=d=>d.toLocaleTimeString(LOC,{timeZone:"Europe/Rome",hour:"2-digit",minute:"2-digit",hour12:false});
 function giornoNY(){return new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York"}).format(new Date());}
 function feriale(){const w=new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",weekday:"short"}).format(new Date());return w!="Sat"&&w!="Sun";}
 function tempo(){const now=new Date(),ap=istanteNY(9,30),ch=istanteNY(16,0),fi=new Date(ch-5*6e4);
  const L=ch-ap,p=Math.max(0,Math.min(1,(now-ap)/L)),fer=feriale()&&O.al<giornoNY();
  const mn=Math.max(0,Math.ceil((fi-now)/6e4));
  const stato=!fer?"chiusa":now<fi?"attesa":now<ch?"aperta":"finita";
  return {ap,ch,fi,p:fer?p:0,pf:(fi-ap)/L,mn,stato,aperta:fer&&now>=ap&&now<ch};}
 function barra(){const t=tempo();
  const cd=t.stato=="aperta"?T("Finestra aperta"):t.stato=="attesa"?(t.mn>=60?`${T("tra")} ${Math.floor(t.mn/60)} h ${t.mn%60} min`:`${T("tra")} ${t.mn} min`)
   :t.stato=="finita"?T("Borsa USA chiusa"):T("Borsa USA chiusa oggi");
  return `<div class="otm"><div><small>${T("Decisione di oggi")}</small><div class="ocd${t.stato=="aperta"?" ap":""}">${cd}</div></div>
   <div class="obar" aria-hidden="true"><div class="otr"></div><div class="ofl" style="width:${t.p*100}%"></div><div class="ofi" style="left:${t.pf*100}%;width:${(1-t.pf)*100}%"></div>${t.p>0&&t.p<1?`<div class="onow" style="left:calc(${t.p*100}% - 1px)"></div>`:""}
    <span class="olb" style="left:0">${T("apre")} ${IT(t.ap)}</span><span class="olb r" style="right:0">${T("chiude")} ${IT(t.ch)}</span></div>
   <div class="ods"><small>${T("Finestra di esecuzione")}</small><b>${IT(t.fi)} – ${IT(t.ch)}</b></div></div>`;}

 // ---------- PREZZO DEL GIORNO dal giro live (graf: {"EWG.US": {p, prev, t}})
 function oggi(x){const l=LV[x.t+".US"];if(!l||!l.p||!(x.c>0))return null;
  const dNY=new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York"}).format(new Date(l.t*1000));
  if(dNY<=O.al)return null;                                            // prezzo di ieri: niente lancetta
  return {v:(l.p/x.c-1)*100,t:l.t};}
 function leggiLive(){if(!tempo().aperta&&lvT)return Promise.resolve();
  const url=(typeof EB_RAW!="undefined"?EB_RAW:"https://raw.githubusercontent.com/yahyaallouchi5-2025/EdgeValor/")+"live/live.json?t="+Date.now();
  return fetch(url,{cache:"no-store"}).then(r=>r.ok?r.json():null).then(j=>{if(j&&j.graf){LV=j.graf;lvT=Date.now();}}).catch(()=>{});}

 // ---------- LANCETTA: 0 = lontano dal livello, 1 = livello raggiunto
 function lancetta(v,c){v=Math.max(0,Math.min(1,v||0));const a=Math.PI*(1-v),cx=40,cy=36,x=cx+30*Math.cos(a),y=cy-30*Math.sin(a);
  return `<svg width="80" height="44" viewBox="0 0 80 44" aria-hidden="true"><path d="M10,36 A30,30 0 0 1 70,36" fill="none" stroke="#252a33" stroke-width="7" stroke-linecap="round"/>
   ${v>0?`<path d="M10,36 A30,30 0 0 1 ${x.toFixed(1)},${y.toFixed(1)}" fill="none" stroke="${c}" stroke-width="7" stroke-linecap="round"/>`:""}
   <line x1="${cx}" y1="${cy}" x2="${(cx+24*Math.cos(a)).toFixed(1)}" y2="${(cy-24*Math.sin(a)).toFixed(1)}" stroke="#fff" stroke-width="2" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="3.5" fill="#fff"/></svg>`;}

 // stato mostrato: la posizione diventa "liquida" quando il prezzo del giorno raggiunge il livello di uscita
 function statoDi(x){if(x.stato=="posizione"){const o=oggi(x);if(o&&o.v>=x.px)return "liquida";}return x.stato;}
 // v9.330 (Ya, 10/12/2026, anteprima approvata) linguaggio tecnico anche per la posizione: niente "mantieni/liquida"
 const TAG={vicino:"▲ RIMBALZO RIALZISTA",posizione:"▲ RIMBALZO IN CORSO",liquida:"▲ RIMBALZO IN CORSO",chiusa:"CONCLUSA"};
 const BELL='<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>';
 // v9.287 spia degli avvisi (non cliccabile): dorata finche' il segnale e' in corso, grigia dopo la liquidazione
 function campanella(st){const on=st!="chiusa";
  return `<span class="obell${on?" on":""}" role="img" title="${on?T("Avvisi attivi"):T("Avvisi conclusi")}" aria-label="${on?T("Avvisi attivi"):T("Avvisi conclusi")}">${BELL}</span>`;}

 // prezzo dalle 16:00 di NY del suo giorno (o di un giorno passato) = chiusura vera
 function chiusuraVera(o){if(!o)return false;const q=parti(new Date(o.t*1000));return `${q.year}-${q.month}-${q.day}`<giornoNY()||+q.hour%24>=16;}
 function riga(x){const st=statoDi(x),o=oggi(x);let c=COL[st],az,q="",g="",fs="",tg="";
  if(st=="vicino"){const p=o?o.v/x.pe:0,t=tempo(),ok=!!o&&o.v<=x.pe,fin=chiusuraVera(o);
   // v9.322 (Ya, 10/12/2026: "non possiamo usare il linguaggio compra ... meno parole") linguaggio tecnico: soglia +
   //   finestra, e UNA fascia di stato. Il prezzo live ha il ritardo di borsa (~15 minuti): "verificata"/"non verificata"
   //   solo con il prezzo di chiusura vero (timestamp dalle 16:00 di New York), prima si dice solo cosa mostra il prezzo.
   const f=fin?(ok?["ok","Condizione verificata alla chiusura"]:["no","Condizione non verificata"])
    :t.stato=="finita"?["att","In attesa del prezzo di chiusura"]
    :t.stato=="aperta"?(ok?["ok","Finestra aperta · soglia raggiunta"]:["att","Finestra aperta · soglia non raggiunta"])
    :ok?["liv","Soglia raggiunta · attendi la chiusura"]:["att","In attesa"];
   if(f[0]=="liv")c=COL.liquida;else if(f[0]=="no")c="#3a414d";
   tg=f[0]=="no"?"background:#3a414d;color:#c9d0dc":`background:${COL.vicino}`;
   az=`${T("Soglia")} <b class="osu">${sg(x.pe)}%</b> · <b>${IT(t.fi)}–${IT(t.ch)}</b>`;
   q=o?`${T(fin?"chiusura":"ora")} ${sg(o.v)}%`:T("prezzo di oggi all'apertura USA");
   fs=`<div class="ofs ${f[0]}"><i></i>${T(f[1])}</div>`;
   // v9.338 (Ya, 10/12/2026: "soglia raggiunta · attendi la chiusura e' rumore, c'e' gia' l'indicatore") niente fascia di
   //   stato: lo stato e' solo sotto la lancetta (e nel colore della card), una volta sola
   g=f[0]=="no"?`<small class="ono">${T("non verificata")}</small>`:lancetta(p,ok?c:COL.vicino)+`<small>${!o?T("in attesa"):fin&&ok?T("verificata alla chiusura"):ok?T("soglia raggiunta"):T("mancano")+" "+fx(Math.abs(x.pe-o.v),2)+"%"}</small>`;}
  else if(st=="posizione"||st=="liquida"){const p=o?o.v/x.px:0,t=tempo(),ok=!!o&&o.v>=x.px,fin=chiusuraVera(o),
    res=x.prezzo_in?((o?x.c*(1+o.v/100):x.c)/x.prezzo_in-1)*100:null;
   // v9.330 stessa logica della soglia di entrata: UNA fascia di stato, "verificata" solo col prezzo di chiusura vero
   const f=fin?(ok?["uv","Uscita verificata alla chiusura"]:["att","In attesa"])
    :t.stato=="finita"?["att","In attesa del prezzo di chiusura"]
    :t.stato=="aperta"?(ok?["uv","Finestra aperta · soglia raggiunta"]:["att","Finestra aperta · soglia non raggiunta"])
    :ok?["liv","Soglia raggiunta · attendi la chiusura"]:["att","In attesa"];
   c=ok?COL.liquida:COL.posizione;tg=`background:${COL.posizione}`;
   az=`${T("Uscita")} <b class="osu">${sg(x.px)}%</b> · <b>${IT(t.fi)}–${IT(t.ch)}</b>`;
   q=`${T("dal")} ${gg(x.dal)} · <span class="${(res||0)>=0?"osu":"ogiu"}">${sg(res,1)}%</span>${o?` · ${T(fin?"chiusura":"ora")} ${sg(o.v)}%`:""}`;
   fs=`<div class="ofs ${f[0]}"><i></i>${T(f[1])}</div>`;
   g=lancetta(p,c)+`<small>${!o?T("in attesa"):fin&&ok?T("uscita verificata"):ok?T("soglia raggiunta"):T("mancano")+" "+fx(Math.abs(x.px-o.v),2)+"%"}</small>`;}
  else{c="#3a414d";tg="background:#3a414d;color:#c9d0dc";
   az=`${T("Uscita")} ${gg(x.d)} · <b class="${(x.r||0)>=0?"osu":"ogiu"}">${sg(x.r)}%</b>`;
   q=`${T("dal")} ${gg(x.dal)}${x.giorni?` · ${x.giorni} ${T(x.giorni==1?"giorno":"giorni")}`:""} · ${T("domani la card sparisce")}`;}
  return `<div class="or${x.t==sel?" on":""}" data-t="${x.t}" style="--c:${c}" role="button" tabindex="0"><div class="or1"><b>${esc(nome(x))}</b><small>${x.t}</small><span class="otag"${tg?` style="${tg}"`:""}>${T(TAG[st])}</span></div>
   <div class="or2"><div class="oaz">${az}<span class="oq">${q}</span></div>${g?`<div class="oga">${g}</div>`:""}</div>
   <div class="ois"><div class="oisn"><span title="${esc(x.etf||"")}">${esc(x.etf||"")}${x.simile?" *":""}</span><code>${esc(x.isin||"")}</code></div>
    <button type="button" class="ocp" data-i="${esc(x.isin||"")}">${T("Copia ISIN")}</button>${campanella(st)}</div></div>`;}   // v9.287 campanella anche dopo la liquidazione (allineamento e prossimi segnali)

 // v9.338 (Ya: "la card non e' allineata al grafico") su PC (colonne affiancate) il grafico finisce alla stessa altezza
 //   dell'ultima card: l'asse delle date sta al fondo dell'ultima card (altezza tra 180 e 420 px). Telefono: 220.
 function altezza(el,tel){if(tel||innerWidth<=900)return tel?220:280;
  const L=el.closest(".ogr")&&[...el.closest(".ogr").querySelectorAll(".olst .or")].pop();if(!L)return 280;
  const h=Math.round(L.getBoundingClientRect().bottom-el.getBoundingClientRect().top);
  // +26 = etichette delle date sotto l'asse (fondo card = asse)
  const H=h>0?Math.max(150,Math.min(420,h+26)):280;console.info("[EdgeValor] opportunita: altezza grafico",H);return H;}
 // dopo il disegno: il fondo dell'area del grafico (sopra le date) va esattamente al fondo dell'ultima card (una correzione)
 function allinea(g,x){if(innerWidth<=900||g.clientWidth<520)return;const L=g.closest(".ogr")&&[...g.closest(".ogr").querySelectorAll(".olst .or")].pop(),sv=g.querySelector("svg");
  if(!L||!sv)return;
  // misura sull'ULTIMA CARD (la colonna .olst si allunga col grafico: misurarla darebbe un circolo). La card cambia altezza dopo il disegno (prezzo live, caratteri): si riallinea a ogni cambio
  if(window.ResizeObserver&&!L.__ro){L.__ro=new ResizeObserver(()=>{const gg=$("oppg"),xx=O.etf.find(y=>y.t==sel);if(gg&&xx&&gg.isConnected)allinea(gg,xx);});L.__ro.observe(L);}
  const r=sv.getBoundingClientRect(),Hv=Math.round(L.getBoundingClientRect().bottom-r.top+26);   // 26 = spazio delle date (B)
  if(Math.abs(Hv-r.height)>1&&Hv>=150&&Hv<=440){grafico(g,x,Hv);console.info("[EdgeValor] opportunita: grafico allineato alla card",Hv);}}
 // ---------- grafico dell'indice scelto: prezzo, entrata, uscita (niente indicatori: decisione di Ya)
 function grafico(el,x,Hf){const W=Math.max(280,el.clientWidth),tel=W<520,H=Hf||altezza(el,tel),L0=tel?44:54,R=tel?84:104,T0=14,B=26;
  const s=x.serie||[],n=s.length-1;if(n<2){el.innerHTML="";return;}
  const X=i=>L0+i/n*(W-L0-R),st=statoDi(x),liv=[];
  if(st=="vicino")liv.push([x.entra,COL.vicino,(tel?"":T("Entrata")+" ")+fx(x.entra),true]);
  if(x.prezzo_in)liv.push([x.prezzo_in,"#8a93a3",(tel?"":T("dentro")+" ")+fx(x.prezzo_in),false]);
  if(st=="posizione"||st=="liquida")liv.push([x.esci,COL[st],(tel?"":T("Uscita")+" ")+fx(x.esci),true]);
  if(st=="chiusa"&&x.prezzo_out)liv.push([x.prezzo_out,COL.chiusa,(tel?"":T("Uscita")+" ")+fx(x.prezzo_out),true]);
  const v=s.map(p=>p[1]).concat(liv.map(l=>l[0])),mi=Math.min(...v),ma=Math.max(...v),pd=(ma-mi)*.08||1,a=mi-pd,b=ma+pd,Y=q=>T0+(b-q)/(b-a)*(H-T0-B);
  const c=COL[st],pts=s.map((p,i)=>`${X(i).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(" "),tk=[...Array(5)].map((_,k)=>a+(b-a)*k/4);
  const ys=liv.map(l=>Y(l[0])).map((y,i)=>[y,i]).sort((p,q)=>p[0]-q[0]);for(let k=1;k<ys.length;k++)if(ys[k][0]-ys[k-1][0]<22)ys[k][0]=ys[k-1][0]+22;const yl={};ys.forEach(([y,i])=>yl[i]=y);
  const di=x.dal?s.findIndex(p=>p[0]==x.dal):-1;
  el.innerHTML=`<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(nome(x))}"><defs><linearGradient id="oga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}" stop-opacity=".22"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient></defs>
   ${tk.map(q=>`<line x1="${L0}" x2="${W-R}" y1="${Y(q)}" y2="${Y(q)}" class="ogl"/><text x="${L0-7}" y="${Y(q)+4}" text-anchor="end">${fx(q,q>100?0:1)}</text>`).join("")}
   <path d="M${X(0)},${H-B}L${pts.split(" ").join("L")}L${X(n)},${H-B}Z" fill="url(#oga)"/><polyline points="${pts}" fill="none" stroke="${c}" stroke-width="2.4" stroke-linejoin="round"/>
   ${di>=0&&x.prezzo_in?`<line x1="${X(di)}" x2="${X(di)}" y1="${T0}" y2="${H-B}" stroke="#8a93a3" stroke-dasharray="3 4"/><circle cx="${X(di)}" cy="${Y(x.prezzo_in)}" r="5" fill="#0b0d11" stroke="#d2d7df" stroke-width="2"/>`:""}
   ${liv.map((l,i)=>`<line x1="${L0}" x2="${W-R}" y1="${Y(l[0])}" y2="${Y(l[0])}" stroke="${l[1]}" stroke-width="1.4" stroke-dasharray="6 4"/><rect x="${W-R+6}" y="${yl[i]-10}" width="${R-10}" height="20" rx="5" fill="${l[3]?l[1]:"#1b1f27"}" stroke="${l[1]}"/><text x="${W-R+6+(R-10)/2}" y="${yl[i]+4}" text-anchor="middle" style="fill:${l[3]?"#0b0d11":l[1]};font-weight:800;font-size:11px">${l[2]}</text>`).join("")}
   <circle cx="${X(n)}" cy="${Y(x.c)}" r="4.5" fill="${c}" stroke="#0b0d11" stroke-width="2"/>${[0,Math.round(n/2),n].map(i=>`<text x="${X(i)}" y="${H-6}" text-anchor="${i==0?"start":i==n?"end":"middle"}">${gg(s[i][0])}</text>`).join("")}</svg>`;}

  // v9.287 GESTIONE DELLA POSIZIONE (Ya: "la gestione della posizione, da aprirla a chiuderla, con gli alert"):
 //   1 Entrata -> 2 Mantieni -> 3 Liquida. Il passo attuale e' acceso nel colore del suo stato, quelli fatti hanno la spunta.
 function gestione(x){const st=statoDi(x),n=st=="vicino"?0:st=="posizione"?1:2,fatto=st=="chiusa";
  const P=[[T("Entrata"),st=="vicino"?`${T("Stasera alla chiusura, se l'indice è a")} <b>${sg(x.pe)}%</b> ${T("o meno")}`:`${T("Dal")} ${gg(x.dal)}${x.prezzo_in?` · ${fx(x.prezzo_in)} $`:""}`,COL.vicino],
   [T("Mantieni"),st=="vicino"?T("Dopo l'entrata il livello di uscita si aggiorna ogni sera"):st=="posizione"?`${T("Uscita se chiude a")} <b>${sg(x.px)}%</b> ${T("o più")}`:T("Livello di uscita raggiunto"),COL.posizione],
   [T("Liquida"),st=="chiusa"?`${T("Uscita il")} ${gg(x.d)} · <b class="${(x.r||0)>=0?"osu":"ogiu"}">${sg(x.r)}%</b> ${T("lordo")}`:st=="liquida"?`<b>${T("Stasera alla chiusura")}</b>`:T("Alla prima chiusura oltre il livello di uscita"),COL.liquida]];
  return `<ol class="ogs">${P.map((p,i)=>`<li class="${fatto||i<n?"ok":i==n?"on":""}" style="--c:${p[2]}"><i>${fatto||i<n?"✓":i+1}</i><span><b>${p[0]}</b><small>${p[1]}</small></span></li>`).join("")}</ol>
   ${st!="chiusa"?`<div class="oav on">${BELL}<span>${T("Avvisi automatici: livelli del giorno, metà strada, livello raggiunto, 10 minuti prima della chiusura e subito dopo la chiusura. Campanella, telefono e Telegram.")}</span></div>`:""}`;}

 // v9.287 (Ya, 07/12/2026: "i risultati di Connors preferirei vederli nella (i), voglio vedere solo l'attuale") le tessere
 //   dei risultati stanno nella guida (i); sono <span> perche' dentro .info ogni <div> diventerebbe un fumetto assoluto.
 function tessere(){const lordo=S.media!=null?S.media+COSTO:null;
  const t=(n,v,c="")=>`<span class="otile"><small>${T(n)}</small><b class="${c}">${v}</b></span>`;
  return `<span class="otl">${t("Operazioni dal 2016",S.n||0)}${t("In guadagno",S.vinte!=null?S.vinte+"%":"—","osu")}${t("Medio lordo",sg(lordo)+"%","osu")}
   ${t("Costi stimati",fx(COSTO,2)+"%")}${t("Medio netto",sg(S.media)+"%",(S.media||0)>=0?"osu":"ogiu")}${t("Giorni medi",S.giorni!=null?fx(S.giorni,1):"—")}</span>`;}

 function guida(){const r=O.registro||{};
  return `<p><b>${T("Cosa sono.")}</b> ${T("Indici in salita da mesi che hanno appena avuto 2-3 giorni di ribasso. Nei dati dal 2016 recuperano in media in 4-5 giorni.")}</p>
   <p><b>${T("Come si usa.")}</b> ${T("1) Copia l'ISIN e cercalo nel tuo broker. 2) Soglia di entrata: la condizione si verifica alla chiusura della borsa USA, nella finestra indicata (lancetta in fondo). 3) In corso: la soglia di uscita si aggiorna ogni sera. 4) Soglia di uscita: la prima chiusura oltre la soglia conclude il rimbalzo.")}</p>
   <p><b>${T("Solo indici USA.")}</b> ${T("Alle 22:00 le borse europee e asiatiche sono chiuse e l'ETF in euro ha il prezzo fermo: i segnali nascono solo sugli indici USA, aperti fino alla chiusura.")}</p>
   <p><b>${T("Costi.")}</b> ${T("Commissioni fisse e spread pesano di più sugli importi piccoli: con 2 € a ordine, acquisto e vendita costano circa lo 0,4% su 1.000 € e lo 0,08% su 5.000 €. Le statistiche includono già lo 0,10% di costi per operazione.")}</p>
   <p><b>${T("Prima dell'ordine.")}</b> ${T("Alle 21:55 il prezzo dell'ETF sul tuo broker deve muoversi e la differenza tra acquisto e vendita (spread) deve essere piccola: se è larga, il risultato medio dello studio si riduce.")}</p>
   <p><b>${T("Avvisi.")}</b> ${T("Automatici per ogni Premium: campanella, telefono e Telegram, a ogni cambio di stato della card.")}</p>
   <p><b>${T("Orari.")}</b> ${T("In ora italiana, aggiornati da soli con i cambi d'ora. Serve un broker che scambi l'ETF fino alla chiusura USA. Il prezzo del giorno arriva con circa 15 minuti di ritardo.")}</p>
   <p><b>${T("Solo rialziste.")}</b> ${T("ETF in euro, senza leva. Le opportunità ribassiste non hanno superato i test e non vengono mostrate.")} ${T("Livelli in % sulla chiusura di ieri: valgono per l'ETF in euro sullo stesso indice.")}</p>
   <p><b>${T("Raccolta dati.")}</b> ${T("Registro reale delle operazioni dal 7 dicembre 2026: dopo 30 operazioni chiuse si confronta con lo studio.")} ${T("Stato")}: <b>${statoReg()[0]}</b>.</p>
   ${vicini().html?`<p><b>${T("Più vicini a un segnale")}</b></p>${vicini().html.replace(/<h6>.*?<\/h6>/,"").replace(/<div/g,"<span").replace(/<\/div>/g,"</span>")}`:""}
   ${vicini().sotto?`<p><b>${T("Oggi.")}</b> ${vicini().sotto} ${T("indici su")} ${O.n_etf||21} ${T("sono sotto la media a 200 giorni: per loro nessun segnale rialzista.")}</p>`:""}
   <p><b>${T("Risultati Connors dal 2016")}</b></p>${tessere()}
   <p>${O.n_etf||21} ${T("indici")}. ${T("Nessuno stop: un'operazione può scendere prima di recuperare (nel 5% dei casi peggiori fino a")} ${sg(S.peggio,1)}%).</p>
   ${broker()}
   <p>${T("Registro reale dal")} ${lungo(r.inizio||"2026-12-07")}: ${r.chiuse||0} ${T("operazioni chiuse")}${r.chiuse?`, ${T("risultato medio")} ${sg(r.media)}%`:""}. * ${T("ETF sull'indice principale del paese, molto simile a quello dell'ETF americano.")}</p>`;}

 // v9.284 (Ya, 07/12/2026) GUIDA BROKER nella (i): dal report "Broker per ETF in euro" (fonti justETF, Curvo, Rankia).
 //   Colore = adatto all'esecuzione serale: verde negozia fino alle 23:00, giallo chiude alle 22:00 (nessun margine),
 //   rosso = orario di Borsa Italiana (17:30) o costo troppo alto rispetto al risultato medio.
 const BROKER=[["Trade Republic","1 €","23:00","ok"],["Scalable Capital","0,99 € · ETF PRIME 0 € da 250 €","23:00","ok"],
  ["Degiro","1 € su Tradegate","22:00","lim"],["Revolut","0,25% oltre gli ordini inclusi","app","no"],
  ["Fineco","0,19% · min 2,95 €","17:30","no"],["Directa","5 €","17:30","no"]];
 function broker(){
  return `<p><b>${T("Broker.")}</b> ${T("Commissione a ordine e ora di chiusura della negoziazione ETF (ora italiana).")}</p>
   <span class="obrk">${BROKER.map(b=>`<span class="obr ${b[3]}"><i aria-hidden="true"></i><b>${b[0]}</b><span>${T(b[1]).replace(/ €/g,"\u00a0€").replace(/€ /g,"€\u00a0")}</span><em>${b[2]=="app"?T("in app"):b[2]}</em></span>`).join("")}</span>
   <p class="obnota"><span><i class="ok"></i>${T("negozia dopo la chiusura USA")}</span> <span><i class="lim"></i>${T("chiude alle 22:00, nessun margine")}</span> <span><i class="no"></i>${T("orario o costo non adatti")}</span><br>${T("Dati dai fogli informativi: controllali prima di aprire un conto.")}</p>`;}

 // v9.289 (Dashboard smart) PIU' VICINI A UN SEGNALE: gli indici sopra la media a 200 giorni con il livello di entrata
 //   piu' vicino (pe = quanto deve scendere l'indice nella prossima seduta perche' nasca l'opportunita'). Dati D.opp.neutri
 //   [t, nome, nome inglese, pe, sopra200]; senza pe (dati di prima della v9.289) il riquadro non compare.
 function vicini(){const N=(O.neutri||[]).filter(y=>y.length>4);if(!N.length)return {html:"",sotto:0};
  const su=N.filter(y=>y[4]&&y[3]<0).sort((a,b)=>b[3]-a[3]).slice(0,3),sotto=N.filter(y=>!y[4]).length;
  if(!su.length)return {html:"",sotto};
  return {sotto,html:`<div class="ovic"><h6>${T("Più vicini a un segnale")}</h6>${su.map(y=>{const w=Math.max(4,Math.min(100,100+y[3]*10));
   return `<div class="ovr"><b>${esc(EN&&y[2]?y[2]:y[1])}</b><span class="ovb"><i style="width:${w}%"></i></span><em>${T("serve")} <b>${sg(y[3],1)}%</b> ${T("in una seduta")}</em></div>`;}).join("")}</div>`};}

 function statoReg(){const r=O.registro||{},n=r.chiuse||0,min=O.min_chiuse||30;
  if(O.stato=="linea")return [T("In linea con lo studio"),"var(--b)"];
  if(O.stato=="verifica")return [T("In verifica"),"var(--s)"];
  return [T("Raccolta dati")+` · ${n}/${min}`,"var(--acc)"];}

 function disegna(){
  const L=O.etf;if(!L.find(y=>y.t==sel))sel=(L[0]||{}).t||null;
  const x=L.find(y=>y.t==sel),[st,stc]=statoReg();
  const G=[["vicino","Opportunità di stasera"],["posizione","Rimbalzi in corso"],["chiusa","Conclusi ieri"]];
  // v9.287 (Ya, 07/12/2026) testata: "Indici ETF" con la (i) accanto e solo lo stato della raccolta dati (niente
  //   "Rialziste · ETF in euro, senza leva": sta nella (i)). Senza segnali: solo "Nessuna opportunita' oggi" e gli avvisi.
  // v9.298 (Ya, 08/12/2026: "solo rumore, mettili nella (i)") stato della raccolta dati e indici sotto la media a 200 giorni
  //   passano nella (i): in testata solo il titolo
  // v9.408 (Ya, 15/12/2026: "l'esoscheletro della card deve essere gia' presente, dove logicamente appare l'opportunita'
  //   o nessuna opportunita'") stessa struttura sempre: barra del tempo, i tre gruppi (vuoti = riquadro tratteggiato con
  //   "Nessuna ..."), a destra il grafico oppure, senza segnali, lo stesso spazio con gli indici piu' vicini a un segnale
  const VU={vicino:"Nessuna opportunità oggi.",posizione:"Nessun rimbalzo in corso.",chiusa:"Nessuna operazione conclusa ieri."};
  const VI=vicini();console.log("[EdgeValor] Indici ETF:",L.length,"segnali","· vicini",VI.html?"sì":"no");
  // v9.411 (Ya, 15/12/2026: "lascia che si comprime e si espande") la card si chiude lasciando solo titolo e barra del
  //   tempo. Scelta salvata nel browser, separata per "senza segnali" e "con segnali"; senza scelta: chiusa se non ci sono
  //   segnali, aperta se ci sono (un'opportunita' nuova non resta nascosta solo perche' ieri la card era vuota e chiusa)
  const kA="ebOppChiusa_"+(L.length?"p":"v");let ch=!L.length;try{const v=localStorage.getItem(kA);if(v!=null)ch=v=="1";}catch(_){}
  box.innerHTML=`<div class="ohd"><h3 class="otit" role="button" tabindex="0" aria-expanded="${!ch}">${T("Indici ETF")}</h3>${info(guida())}
   <button type="button" class="otg" aria-expanded="${!ch}" aria-label="${T(ch?"Espandi":"Comprimi")}" title="${T(ch?"Espandi":"Comprimi")}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button></div>
  <div class="oc${ch?" chiusa":""}">${barra()}
   <div class="ogr"><div class="olst">
    ${G.map(([k,t])=>{const R=L.filter(y=>y.stato==k);return `<h6${R.length?"":` class="o0"`}><i style="background:${COL[k]}"></i>${T(t)} · ${R.length}</h6>`+
      (R.length?R.map(riga).join(""):`<div class="ovv ${k}" style="--c:${COL[k]}">${T(VU[k])}</div>`);}).join("")}
   </div>
   <div class="ogx">${x?`<div class="ogh"><b>${esc(nome(x))}</b><span>${x.t} ${T("in dollari")} · ${fx(x.c)} ${T("alla chiusura del")} ${gg(x.d)}</span></div>
    <div class="ogbox" id="oppg"></div>`:`<div class="ogh ovh"><b>${T("Grafico dell'indice")}</b></div><div class="ogvv"><p>${T("Qui compare il grafico dell'indice quando nasce un'opportunità.")}</p></div>`}</div></div></div>`;
  box.classList.add("pieno");document.documentElement.classList.add("eb-opp");
  const apriChiudi=()=>{const c=!box.querySelector(".oc").classList.contains("chiusa");try{localStorage.setItem(kA,c?"1":"0");}catch(_){}
   console.log("[EdgeValor] Indici ETF:",c?"compressa":"espansa");disegna();};
  box.querySelector(".otg").onclick=apriChiudi;const tt=box.querySelector(".otit");tt.onclick=apriChiudi;tt.onkeydown=e=>{if(e.key=="Enter"||e.key==" "){e.preventDefault();apriChiudi();}};   // la card prende il posto della vetrina
  const g=$("oppg");if(x&&g){grafico(g,x);allinea(g,x);}
  box.querySelectorAll(".or").forEach(b=>b.onclick=e=>{if(e.target.closest("button"))return;sel=b.dataset.t;disegna();
   const gx=box.querySelector(".ogx");if(gx&&innerWidth<=900)gx.scrollIntoView({behavior:"smooth",block:"start"});});
  box.querySelectorAll(".ocp").forEach(b=>b.onclick=()=>{const i=b.dataset.i;(navigator.clipboard?navigator.clipboard.writeText(i):Promise.reject()).catch(()=>{}).finally(()=>{
   b.textContent=T("Copiato");b.classList.add("ok");if(typeof avviso=="function")avviso(T("ISIN copiato: incollalo nella ricerca del tuo broker"));setTimeout(()=>{b.textContent=T("Copia ISIN");b.classList.remove("ok");},2200);});});
}

 disegna();
 leggiLive().then(disegna);
 // ogni 30 secondi: barra del tempo e conto alla rovescia; ogni minuto il prezzo del giorno (solo a borsa aperta)
 let n=0;setInterval(()=>{if(document.hidden||!box.offsetParent)return;n++;
  const b=box.querySelector(".otm");if(b){const t=document.createElement("div");t.innerHTML=barra();b.replaceWith(t.firstElementChild);}
  if(n%2==0&&tempo().aperta)leggiLive().then(()=>{const keep=window.scrollY;disegna();window.scrollTo(0,keep);});},30000);
 let lw=box.clientWidth;
 if(window.ResizeObserver)new ResizeObserver(()=>{const w=box.clientWidth;if(w&&Math.abs(w-lw)>4){lw=w;const g=$("oppg"),x=O.etf.find(y=>y.t==sel);if(g&&x){grafico(g,x);allinea(g,x);}}}).observe(box);
 window.ebOpp={dati:()=>O,disegna,live:()=>LV};
})();}catch(e){fail("Opportunità","dopp",e);}
