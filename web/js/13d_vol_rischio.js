/* ---------- 13d_vol_rischio.js - v9.235 VOLATILITA' E RISCHIO in cima alla scheda Volatilita' ----------
   (Ya, 05/12/2026: "il mito piu' diffuso: volatilita' e rischio sono la stessa cosa" - anteprima approvata, "Ok, procedi")
   TABELLA (dati reali, ultimi 4 anni, candele giornaliere pubbliche del terminale: orari/pubblico/d1/<simbolo>.json):
     - RENDIMENTO COMPOSTO (CAGR) = quello ottenuto davvero anno dopo anno: (ultimo / primo)^(1/anni) - 1;
     - COSTO DELLA VOLATILITA' = meta' della varianza annua dei rendimenti (sigma^2 / 2, punti percentuali all'anno): quanto
       la media dei rendimenti supera il rendimento composto. Piu' il prezzo oscilla, piu' si perde per strada;
     - DRAWDOWN MASSIMO = la discesa piu' ampia da un massimo, con il tempo dal massimo al ritorno sul massimo.
   MOVIMENTO ATTESO DAL VIX: VIX / 16 = oscillazione tipica di un giorno dell'S&P 500 (16 ~ radice di 256 giorni di borsa).
   Si calcola nel browser all'apertura della scheda (6 file + VIX), sempre sugli ultimi dati pubblicati.
   DEBUG: F12 -> Console -> ebVolRischio.dati() */
(function(){try{
 // v9.801 quarto valore = ETF da cui prendere le chiusure con dividendi e cedole compresi (ebRett, 01_base.js): senza, il Treasury lungo perdeva 3 punti l'anno in piu' del vero
 const MERCATI=[["GSPC.INDX","S&P 500",252,"SPY"],["NDX.INDX","Nasdaq 100",252,"QQQ"],["GLD.US","Oro (ETF GLD)",252],["BTC-USD.CC","Bitcoin",365],
  ["TLT.US","Treasury 20+ anni (TLT)",252,"TLT"],["EEM.US","Mercati emergenti (EEM)",252,"EEM"]];
 const BASE=EB_RAW+"orari/pubblico/d1/";
 const S={dati:null,vix:null,prom:null};
 const leggi=s=>fetch(BASE+s+".json",{cache:"no-cache"}).then(r=>r.ok?r.json():null).catch(()=>null);
 // righe [data, o, h, l, c] -> serie pulita (niente date future, niente prezzi nulli, giorni in ordine)
 const serie=d=>{const oggi=new Date().toISOString().slice(0,10);
  return ((d&&d.d)||[]).filter(r=>r&&r[0]<=oggi&&r[4]>0).sort((a,b)=>a[0]<b[0]?-1:1);};
 function calcola(L,per){if(L.length<250)return null;
  const p=L.map(r=>r[4]),g0=Date.parse(L[0][0]),g1=Date.parse(L[L.length-1][0]),anni=(g1-g0)/(365.25*864e5);
  const cagr=(Math.pow(p[p.length-1]/p[0],1/anni)-1)*100;
  // costo della volatilita' = meta' della varianza annua (sigma^2 / 2): e' la distanza tra la media dei rendimenti e il
  //   rendimento composto, a parita' di media (rendimenti logaritmici giornalieri, annualizzati con i giorni di mercato)
  const lr=[];for(let i=1;i<p.length;i++)lr.push(Math.log(p[i]/p[i-1]));
  const mu=lr.reduce((a,b)=>a+b,0)/lr.length,va=lr.reduce((a,b)=>a+(b-mu)*(b-mu),0)/(lr.length-1),costo=va*per/2*100;
  // drawdown massimo e recupero: dal minimo al ritorno sul massimo precedente
  let max=p[0],iMax=0,dd=0,iPic=0,iMin=0;
  for(let i=1;i<p.length;i++){if(p[i]>max){max=p[i];iMax=i;}const x=p[i]/max-1;if(x<dd){dd=x;iPic=iMax;iMin=i;}}
  let iRec=-1;for(let i=iMin+1;i<p.length;i++)if(p[i]>=p[iPic]){iRec=i;break;}
  const mesi=iRec<0?null:(Date.parse(L[iRec][0])-Date.parse(L[iPic][0]))/(30.44*864e5);   // dal massimo al ritorno sul massimo
  return {cagr,costo,vol:Math.sqrt(va*per)*100,dd:dd*100,mesi,dal:L[0][0],al:L[L.length-1][0],anni};}
 function carica(){if(S.prom)return S.prom;
  // stesso periodo delle candele: della serie con dividendi si prendono i giorni dalla prima all'ultima candela
  const tot=(L,r)=>{if(!r||!L.length)return null;const a=L[0][0],b=L[L.length-1][0],T=[];r.data.forEach((d,i)=>{if(d>=a&&d<=b)T.push([d,0,0,0,r.chiusura[i]]);});return T.length>250&&T.length>L.length*.95?T:null;};
  return S.prom=Promise.all([Promise.all(MERCATI.map(m=>leggi(m[0])).concat([leggi("VIX.INDX")])),Promise.all(MERCATI.map(m=>m[3]?ebRett(m[3]):null))]).then(([R,T])=>{
   S.dati=MERCATI.map((m,i)=>{const L=serie(R[i]),t=tot(L,T[i]);return {s:m[0],n:m[1],tot:!!t,r:calcola(t||L,m[2])};}).filter(x=>x.r);
   const v=serie(R[MERCATI.length]);S.vix=v.length?{v:v[v.length-1][4],g:v[v.length-1][0]}:null;return S;});}
 const sg=(v,d)=>{v=ebZ(v,d==null?1:d);return (v>0?"+":v<0?"−":"")+fx(Math.abs(v),d==null?1:d)+"%";};
 const gg=d=>d?d.slice(8,10)+"/"+d.slice(5,7)+"/"+d.slice(0,4):"";
 function disegna(box){const D=S.dati;if(!D||!D.length){box.innerHTML="";return;}
  const anni=Math.round(D[0].r.anni);
  box.innerHTML=`<div class="card vr">
   <h3 class="vr-tit">Volatilit&agrave; e rischio <span class="small">ultimi ${anni} anni &middot; dati reali</span><details class="info"><summary title="Come leggere" aria-label="Informazioni">i</summary><div><b>Rendimento composto</b>: quello ottenuto davvero anno dopo anno. <b>Costo della volatilit&agrave;</b>: media aritmetica annua dei rendimenti meno rendimento composto, circa &sigma;&sup2;/2 (&sigma; = volatilit&agrave; annua). <b>Drawdown massimo</b>: la discesa pi&ugrave; ampia da un massimo e il tempo per tornare a quel massimo. Dati dal ${gg(D[0].r.dal)} al ${gg(D[0].r.al)}.${D.every(x=>x.tot||/GLD|BTC/.test(x.s))?" Dividendi e cedole compresi.":""}</div></details></h3>
   <!-- v9.637 meno rumore (Ya, 26/12/2026): l'unita' di misura sta una volta sola qui nell'intestazione, non sotto ogni numero -->
   <div class="vr-h" aria-hidden="true"><span>Mercato</span><span><i class="vr-l">Rendimento composto</i><i class="vr-s">Composto</i><em class="vr-u">l'anno</em></span><span><i class="vr-l">Costo della volatilit&agrave;</i><i class="vr-s">Costo vol.</i><em class="vr-u">punti l'anno</em></span><span><i class="vr-l">Drawdown massimo</i><i class="vr-s">Drawdown</i></span></div>
   ${D.map(x=>{const r=x.r;return `<div class="vr-r"><b class="vr-n">${esc(x.n)}</b>
    <span class="vr-c"><b class="${r.cagr>=0?"up":"down"}">${sg(r.cagr)}</b></span>
    <span class="vr-k"><b>−${fx(r.costo,1)}</b></span>
    <span class="vr-d"><b class="down">${sg(r.dd)}</b><small>${r.mesi==null?"non ancora recuperato":"recuperato in "+fx(r.mesi,1)+" mesi"}</small></span></div>`;}).join("")}</div>
   ${S.vix?`<div class="card vr vrvix"><h3 class="vr-tit">Movimento atteso dal VIX<details class="info"><summary title="Come leggere" aria-label="Informazioni">i</summary><div>VIX &divide; 16 = deviazione standard attesa di una seduta dell'S&amp;P 500, in % (16 = &radic;256, circa le sedute di un anno). Con distribuzione normale l'indice resta entro questo intervallo in 2 sedute su 3 (68%).</div></details></h3>
    <div class="vr-vx"><b>&plusmn;${fx(S.vix.v/16,2)}%</b><span>al giorno sull'S&amp;P 500 &middot; VIX ${fx(S.vix.v,2)} del ${gg(S.vix.g)}</span></div>${vixPaura(S.vix.v)}</div>`:""}`;}
 // v9.405 (libro Technical Trading Mastery, verificato in studi/ttm_vix.py, VIX FRED dal 1990, eventi distanti almeno 20 sedute):
 //   VIX sopra 30 -> S&P 500 nei 20 giorni dopo: 1990-2009 +2,0% (33 su 46 positivi), 2010-2026 +2,6% (21 su 28); totale 54 su 74
 //   = 3 volte su 4, media +2,2% (un giorno qualsiasi +0,6%). Drawdown nell'attesa: tipico 3-4%, peggiore -46% (2008).
 //   Solo fatti storici. Oggi sopra 30: riga evidenziata.
 function vixPaura(v){const su=v>30;
  return `<div class="vr-vp${su?" on":""}"><span class="vr-vpt">${su?"Oggi sopra 30":"Quando supera 30"}</span><span>nei 20 giorni dopo l'S&amp;P 500 &egrave; salito <b>3 volte su 4</b> &middot; in media <b class="up">+${fx(2.2,1)}%</b> &middot; 74 casi dal 1990 <details class="info"><summary title="Come leggere" aria-label="Informazioni">i</summary><div><b>VIX sopra 30</b> = paura sui mercati. Dal 1990, nei 20 giorni di borsa successivi l'S&amp;P 500 &egrave; salito 54 volte su 74 (in media +2,2%; un periodo qualsiasi di 20 giorni +0,6%). Il dato regge sia prima sia dopo il 2010. Nell'attesa il drawdown tipico &egrave; stato del 3-4%, il peggiore &minus;46% nel 2008.</div></details></span></div>`;}
 function monta(){const box=document.getElementById("vlrischio");if(!box||box.dataset.ok)return;box.dataset.ok="1";
  const parti=()=>{if(!S.dati&&!box.innerHTML.trim())box.innerHTML=ebSk(3,90);   // v9.242 scheletro durante il caricamento
   return carica().then(()=>{if(box.isConnected)disegna(box);}).catch(e=>{box.innerHTML="";console.warn("[EdgeValor] volatilita' e rischio",e);});};
  // si scarica solo quando la scheda e' visibile
  if("IntersectionObserver" in window){const io=new IntersectionObserver(v=>{if(v.some(x=>x.isIntersecting)){io.disconnect();parti();}});io.observe(box.parentElement||box);}else parti();}   // la sezione, non il box (vuoto = nascosto)
 monta();
 // v9.593 solo il VIX (card Volatilita' della pagina Mercati): un file, non i sette della scheda
 let soloVix=null;const vix=()=>S.vix?Promise.resolve(S.vix):(soloVix=soloVix||leggi("VIX.INDX").then(d=>{const v=serie(d);if(!v.length){soloVix=null;return null;}return {v:v[v.length-1][4],g:v[v.length-1][0]};}));
 window.ebVolRischio={vix,dati:()=>S,monta};
}catch(e){console.warn("[EdgeValor] volatilita' e rischio",e);}})();
