/* ---------- v9.617 STAGIONALITA' SEMPLICE (Ya, 25/12/2026: "un'interfaccia smart, facile da comprendere e statistica
   affidabile"). Dentro la scheda Stagionalita': lo strumento scelto, i suoi prossimi 12 mesi in media e la PROSSIMA
   FINESTRA (entrata -> uscita) con quante volte ha funzionato. Ore, giorni e mesi restano sotto "Dettaglio".
   SOLO DISEGNO: i numeri arrivano pronti da cot_radar/stagionale_curva.py (curva, finestra, controlli di affidabilita'),
   nella chiave "smart" dello STESSO file che la scheda scarica gia' (orari/pubblico/<SIMBOLO>.json): nessuna chiamata
   in piu'. Lo strumento si sceglie con il selettore della scheda (10b_stag_roma.js), uno solo per le due viste.
   AGGANCIO: 10b chiama ebStagSmart.monta(box, X, simbolo) alla fine di ogni suo disegno. Uno strumento senza "smart"
   (meno di 10 anni di storia) mostra solo il Dettaglio, come prima.
   DEBUG: in console "[EdgeValor] stagionalita semplice" a ogni disegno, con strumento, anni, vista e finestra. */
try{(function(){
 const sez=document.getElementById("stag");if(!sez)return;
 const MB=T("gen feb mar apr mag giu lug ago set ott nov dic").split(" ");
 const S={anni:"10",vista:"semplice"};let ULT=null;           // ULT = ultimo (box, dati, simbolo) ricevuto da 10b
 try{const m=JSON.parse(localStorage.getItem("ebStagSmart")||"{}");if(m.anni)S.anni=String(m.anni);if(m.vista=="dettaglio")S.vista="dettaglio";}catch(e){}
 const salva=()=>{try{localStorage.setItem("ebStagSmart",JSON.stringify({anni:S.anni,vista:S.vista}));}catch(e){}};
 const gm=iso=>{const q=iso.split("-");return (+q[2])+" "+MB[+q[1]-1];};                 // "2027-01-25" -> "25 gen"
 const gda=iso=>{const d=new Date(iso+"T12:00:00Z");return Math.round((d-Date.UTC(d.getUTCFullYear(),0,1,12))/864e5);}; // giorno dell'anno 0..364
 const segno=(v,d=2)=>{v=ebZ(v,d);return (v>0?"+":v<0?"−":"")+fx(Math.abs(v),d)+"%";};
 const cl=(v,d=2)=>{v=ebZ(v,d);return v>0?"up":v<0?"down":"flat";};
 const info=(t,x)=>`<details class="info"><summary title="${t}" aria-label="Informazioni">i</summary><div>${x}</div></details>`;

 // ---------- grafico "i prossimi 12 mesi, in media" (SVG). La curva dell'anno (1 gen - 31 dic) viene fatta PARTIRE DA OGGI:
 //   base 100 oggi, a destra i 12 mesi che seguono. Cosi' la prossima finestra e' sempre un pezzo solo, subito a sinistra
 //   (con l'anno di calendario una finestra dicembre-gennaio finiva spezzata ai due bordi). stretto = telefono.
 function grafico(a,oggi,stretto){const c0=a.curva,f=a.finestra,o=Math.min(364,gda(oggi));
  const c=Array.from({length:365},(_,i)=>{const k=o+i;return k<=364?c0[k]/c0[o]*100:c0[364]/c0[o]*c0[k-365];});
  const W=stretto?380:720,H=stretto?250:400,L=stretto?36:46,R=10,Tp=16,B=30,w=W-L-R,h=H-Tp-B;
  const mn=Math.min(...c),mx=Math.max(...c),pad=(mx-mn)*0.08||1,lo=mn-pad,hi=mx+pad;
  const X=i=>L+i/364*w,Y=v=>Tp+(hi-v)/(hi-lo)*h;
  const linea=(da,a_)=>c.slice(da,a_+1).map((v,k)=>`${X(da+k).toFixed(1)},${Y(v).toFixed(1)}`).join(" ");
  // griglia: il 100 di oggi (tratteggiato) e due livelli intermedi
  const passo=(hi-lo)/3,liv=[lo+passo,lo+2*passo,100].filter(v=>v>lo&&v<hi).filter((v,i,A)=>A.every((u,j)=>j==i||u!=100||Math.abs(v-100)>passo*0.3));
  let g=liv.map(v=>`<line class="sgs-gr${v==100?" z":""}" x1="${L}" x2="${W-R}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}"/><text class="sgs-ax" x="${L-7}" y="${(Y(v)+4).toFixed(1)}" text-anchor="end">${fx(v,0)}</text>`).join("");
  // mesi: tacca a ogni inizio mese dopo oggi, nome breve al centro del mese (solo se c'e' spazio)
  const inizi=[0,31,59,90,120,151,181,212,243,273,304,334];
  for(let m=0;m<12;m++){const d=(inizi[m]-o+365)%365,fine=(inizi[(m+1)%12]-o+365)%365||365;
   if(d>0)g+=`<line class="sgs-tk" x1="${X(d).toFixed(1)}" x2="${X(d).toFixed(1)}" y1="${Tp}" y2="${H-B}"/>`;
   if(fine>d&&fine-d>=20)g+=`<text class="sgs-ax" x="${X((d+Math.min(fine,364))/2).toFixed(1)}" y="${H-9}" text-anchor="middle">${stretto?MB[m][0].toUpperCase():MB[m]}</text>`;}
  // finestra: fascia colorata + tratto di curva piu' spesso
  let fin="",tratto="";
  if(f){const e=Math.max(0,Math.round((new Date(f.entrata+"T12:00:00Z")-new Date(oggi+"T12:00:00Z"))/864e5)),u=Math.min(364,e+f.giorni),k=f.verso=="rialzo"?"su":"giu";
   fin=`<rect class="sgs-fin ${k}" x="${X(e).toFixed(1)}" y="${Tp}" width="${Math.max(2,X(u)-X(e)).toFixed(1)}" height="${h}" rx="5"/>`;
   tratto=`<polyline class="sgs-lf ${k}" points="${linea(e,u)}"/>`;}
  return `<svg class="sgs-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${T("Prossimi 12 mesi, in media")}">${g}${fin}
   <polyline class="sgs-l" points="${linea(0,364)}"/>${tratto}
   <circle class="sgs-op" cx="${X(0).toFixed(1)}" cy="${Y(100).toFixed(1)}" r="4.5"/><text class="sgs-ot" x="${(X(0)+9).toFixed(1)}" y="${(Y(100)+16).toFixed(1)}">${T("Oggi")}</text></svg>`;}

 // ---------- la finestra anno per anno: barre verdi e rosse con il valore
 function barre(f,stretto){const A=f.anni,mx=Math.max(...A.map(x=>Math.abs(x[1])),0.01),dec=stretto&&A.length>8?0:1;   // telefono: valori senza decimali
  return `<div class="sgs-bar" style="--n:${A.length}">${A.map(([an,r])=>{const p=Math.abs(r)/mx*100,k=cl(r);
   return `<div class="sgs-b ${k}" title="${an}: ${segno(r)}"><span class="v">${segno(r,dec)}</span><i><em style="height:${Math.max(3,p).toFixed(0)}%"></em></i><span class="a">${String(an).slice(2)}</span></div>`;}).join("")}</div>`;}

 function pannello(f){
  if(!f)return `<div class="sgs-vuoto">${T("Dati insufficienti per questo periodo.")}</div>`;
  const su=f.verso=="rialzo",k=su?"su":"giu";
  return `<div class="sgs-ft"><span class="sgs-et">${T("Prossima finestra")}</span><span class="sgs-aff ${f.affidabile?"si":"no"}">${f.affidabile?T("Affidabile"):T("Non affidabile")}</span>
    ${info(T("Quando è affidabile"),`<b>${T("Affidabile")}</b>: ${T("almeno 10 anni di dati; stesso verso in almeno 7 anni su 10; risultato migliore di un periodo qualsiasi della stessa durata (test t ≥ 2); stesso verso spostando le date di 3 giorni e in entrambe le metà del periodo.")}`)}</div>
   <div class="sgs-date ${k}"><b>${gm(f.entrata)}</b><span class="fr">→</span><b>${gm(f.uscita)}</b></div>
   <p class="sgs-sub">${f.giorni} ${T("giorni")} · ${su?T("storicamente al rialzo"):T("storicamente al ribasso")}</p>
   <dl class="sgs-num">
    <div><dt>${su?T("Anni in rialzo"):T("Anni in ribasso")}</dt><dd class="${k=="su"?"up":"down"}">${f.a_favore} ${T("su")} ${f.n}</dd></div>
    <div><dt>${T("Rendimento medio")}</dt><dd class="${cl(f.media)}">${segno(f.media)}</dd></div>
    <div><dt>${T("Periodo qualsiasi")} ${info(T("Periodo qualsiasi"),T("Rendimento medio di un periodo qualsiasi della stessa durata, negli stessi anni. Serve da confronto: la finestra vale solo se fa meglio."))}</dt><dd class="${cl(f.tipico)}">${segno(f.tipico)}</dd></div>
    <div><dt>${T("Anno peggiore")}</dt><dd class="${cl(f.peggiore)}">${segno(f.peggiore)}</dd></div>
    <div><dt>${T("Ultimi 5 anni")}</dt><dd>${f.ultimi5} ${T("su")} ${f.ultimi5_n}</dd></div>
   </dl>`;}

 // ---------- da uno strumento della Stagionalita' al suo grafico (altra scheda del terminale). Si mostra solo se lo
 //   strumento ha davvero un grafico: coppia di valute presente, moneta cripto presente, mercato del registro.
 function specGrafico(sym){try{
   if(typeof apriGrafico!="function"||typeof D=="undefined")return null;
   const m=/^([A-Z]{6})\.FOREX$/.exec(sym);
   if(m&&((D.pairs||[]).some(p=>p.pair==m[1])||(D.tvp&&D.tvp[m[1]])))return "p:"+m[1];
   const c=/^([A-Z0-9]+)-USD\.CC$/.exec(sym);
   if(c&&(((D.crypto||{}).monete)||[]).some(x=>x.s==c[1]))return "c:"+c[1];
   const k=window.ebSimChiave&&window.ebSimChiave(sym);
   if(k&&D.assets&&D.assets[k])return "a:"+k;
  }catch(e){console.warn("[EdgeValor] stagionalita semplice: grafico non collegato",e);}
  return null;}

 // ---------- montaggio dentro la scheda (chiamato da 10b a ogni disegno)
 function monta(box,X,sym){ULT=[box,X,sym];
  const sm=X&&X.smart&&X.smart.anni&&Object.keys(X.smart.anni).length?X.smart:null,riga=box.querySelector(".vfcomandi .vfriga");
  sez.classList.toggle("sgs-solo",!!sm&&S.vista=="semplice");
  if(!sm||!riga){console.log("[EdgeValor] stagionalita semplice: nessun dato per",sym);return;}
  const per=Object.keys(sm.anni).sort((a,b)=>a-b);if(!sm.anni[S.anni])S.anni=per[0];
  const a=sm.anni[S.anni],f=a.finestra,semplice=S.vista=="semplice",stretto=(sez.clientWidth||innerWidth)<600;
  console.log("[EdgeValor] stagionalita semplice",sym,S.anni,S.vista,f&&{entrata:f.entrata,uscita:f.uscita,verso:f.verso,affidabile:f.affidabile});
  // comandi sulla stessa riga dello strumento: anni di storia (solo vista semplice) e Semplice / Dettaglio
  riga.insertAdjacentHTML("beforeend",`${semplice?`<div class="sgs-seg sgs-anni" role="group" aria-label="${T("Anni di storia")}">${per.map(p=>`<button type="button" data-anni="${p}" class="${p==S.anni?"on":""}" aria-pressed="${p==S.anni}">${p} ${T("anni")}</button>`).join("")}</div>`:""}
   <div class="sgs-seg sgs-vista" role="group" aria-label="${T("Vista")}"><button type="button" data-vista="semplice" class="${semplice?"on":""}" aria-pressed="${semplice}">${T("Semplice")}</button><button type="button" data-vista="dettaglio" class="${semplice?"":"on"}" aria-pressed="${!semplice}">${T("Dettaglio")}</button></div>`);
  if(semplice){const spec=f?specGrafico(sym):null,d=document.createElement("div");d.className="sgs";
   d.innerHTML=`<div class="sgs-griglia">
    <div class="card sgs-c1"><div class="sgs-h"><h3>${T("Prossimi 12 mesi, in media")}</h3>${info(T("Come si legge"),T("Come si è mosso in media lo strumento da questa data in avanti, negli anni scelti. Parte da 100 oggi. La fascia colorata è la prossima finestra."))}<span class="sgs-per">${a.dal}–${a.al}</span></div>${grafico(a,sm.oggi,stretto)}</div>
    <div class="card sgs-c2">${pannello(f)}${spec?`<button type="button" class="sgs-gra" data-spec="${spec}">${T("Apri il grafico")}<span aria-hidden="true">→</span></button>`:""}</div>
    ${f?`<div class="card sgs-c3"><div class="sgs-h"><h3>${T("Anno per anno")}</h3><span class="sgs-per">${gm(f.entrata)} → ${gm(f.uscita)}</span></div>${barre(f,stretto)}</div>`:""}
   </div>`;
   const com=box.querySelector(".vfcomandi");com.after(d);
   const g=d.querySelector(".sgs-gra");if(g)g.onclick=()=>apriGrafico(g.dataset.spec);}
  riga.querySelectorAll("[data-anni]").forEach(b=>b.onclick=()=>{S.anni=b.dataset.anni;salva();ridisegna();});
  riga.querySelectorAll("[data-vista]").forEach(b=>b.onclick=()=>{S.vista=b.dataset.vista;salva();ridisegna();});}
 // ridisegna = toglie i propri pezzi e rimonta sugli stessi dati (10b non viene toccato: niente scarichi, niente salti)
 function ridisegna(){if(!ULT)return;const [box,X,sym]=ULT;box.querySelectorAll(".sgs,.sgs-seg").forEach(x=>x.remove());const y=scrollY;monta(box,X,sym);scrollTo(0,y);}
 window.ebStagSmart={monta};
})();}catch(e){fail("Stagionalita' semplice","stag",e);}
