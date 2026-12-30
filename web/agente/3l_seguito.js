/* ============================================================================================================
   3l_seguito.js - v9.700 AGENTE EDGEVALOR: IL DISCORSO CONTINUA

   PERCHE': le persone non ripetono la domanda. "quanto ha reso l'oro negli ultimi 5 anni?" ... "e l'argento?" ... "e nel 2022?" ... "e con
     leva 5?" ... "confrontali" (collaudo del 30/12/2026: il secondo turno ricordava il mercato ma non la misura).
   COME, IN MODO SEMPLICE: si tiene l'ultima domanda completa (M.u, scritta da chiudi() in 4_dialogo.js) e si cambia SOLO cio' che la frase nuova
     cambia: il mercato, il periodo, la leva, il rischio, lo stop, l'importo, il verso ("ai minimi"), il gruppo ("e le crypto?"). La domanda
     riscritta torna in chiedi() come se l'utente l'avesse scritta per intero: nessuna strada nuova da mantenere.
   QUANDO NON INTERVIENE: se la frase ha parole di contenuto sue ("e l'argento perche' scende?") e' una domanda nuova e si lascia com'e'.
   DEBUG (F12): ebAgente.sg.riscrivi("e nel 2022?")  -> la domanda riscritta, o null
   ============================================================================================================ */
(function(radice){
 "use strict";
 const A=radice.EB_AGENTE=radice.EB_AGENTE||{},S=A.sa,{tx,con,nomeOgg}=S;
 // stessa frase, stessa lunghezza, senza accenti e maiuscole: le posizioni valgono anche sul testo originale
 const piatta=s=>Array.from(String(s).normalize("NFC")).map(c=>{const z=c.normalize("NFD")[0];return z.length==c.length?z.toLowerCase():c;}).join("").replace(/[’‘`´]/g,"'"),NFC=s=>String(s).normalize("NFC");
 const esc=w=>w.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
 // il separatore prima della parola sta nel primo gruppo e poi si toglie: la forma breve (lookbehind) blocca l'intero file sugli iPhone non aggiornati
 const dopoSep=L=>L.map(m=>({0:m[2],index:m.index+m[1].length}));
 const cercaP=(s,w)=>{const r=new RegExp("(^|[^a-z0-9])("+w.split(" ").map(esc).join("[^a-z0-9]+")+")(?![a-z0-9])","g"),L=dopoSep([...piatta(s).matchAll(r)]);return L.length?L[L.length-1]:null;};
 const metti=(s,m,x)=>NFC(s).slice(0,m.index)+x+NFC(s).slice(m.index+m[0].length);
 const INIZIO=/^(?:(?:e|ed|and|ma|but|invece|poi|allora|ok|okay|bene|si|yes|now|adesso|instead)\b[ ,]*)*(?:(?:e se|se invece|se|what about|how about|what if|if|and if|stessa cosa|la stessa cosa|same|same thing|same question|idem)\b[ ,]*)?/;
 const VUOTE=new Set("e ed il lo la i gli le l un una uno del dello della dell dei degli delle d di a ad al allo alla all ai agli alle da dal dalla in nel nello nella nell nei su sul sullo sulla sull sui per con che and the a an of on for in at to with about is are it its invece instead anche pure too also stessa stesso cosa same thing question ora adesso now poi then solo only fosse fossero metto mettessi uso usassi use using were what how come va vanno sta quello quella quelli that this one euro eur xsx".split(" "));
 // --- le espressioni di tempo che R.periodo() sa leggere
 const MESI="gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre|january|february|march|april|may|june|july|august|september|october|november|december",NUM="\\d+|un|una|uno|due|tre|quattro|cinque|sei|dieci|venti|trenta|one|two|three|four|five|six|ten|twenty|thirty",
  PER=[new RegExp("\\b(?:(?:negli|nei|nelle|nell'? ?|gli|le|i|over the|in the|during the|for the)\\s*)?(?:ultim[ioae]|last|past|prossim[ioae]|next)\\s+(?:(?:"+NUM+")\\s+)?(?:giorn[oi]|settiman[ae]|mes[ei]|ann[oi]|days?|weeks?|months?|years?)\\b"),/\b(?:nel|in|during|durante il|per il)\s+(?:19|20)\d\d\b/,/\b(?:dal|since|from)\s+(?:19|20)\d\d\b/,/\b(?:da inizio anno|year to date|ytd|quest'? ?anno|this year|(?:l'? ?)?anno scorso|last year|(?:il )?mese scorso|last month|(?:la )?settimana scorsa|last week)\b/,new RegExp("\\b(?:a|ad|in|di|nel mese di|during)\\s+(?:"+MESI+")\\b"),/\b(?:in|d'|d|di)\s*estate\b|\bin (?:the )?summer\b|\b(?:a|at|over) (?:natale|christmas)\b/,new RegExp("\\bin\\s+(?:"+NUM+")\\s+(?:giorn[oi]|settiman[ae]|mes[ei]|ann[oi]|days?|weeks?|months?|years?)\\b")];
 const tempo=s=>{let b=null;const p=piatta(s);for(const r of PER){const m=p.match(r);if(m&&(!b||m[0].length>b[0].length))b=m;}return b;};
 // --- numeri con un ruolo: leva, rischio, stop, importo, anni
 const LEVA=/\b(?:con |with )?(?:(?:leva|leverage)\s*(?:di |of |a )?(?:1\s*[:a]\s*)?\d+(?:[.,]\d+)?(?:\s*x)?|\d+\s*x(?:\s*(?:leva|leverage))?|1\s*:\s*\d+(?:\s*(?:leva|leverage))?)\b/,
  RISCHIO=/\b(?:risch\w*|risk\w*)[^%\d]{0,16}\d+(?:[.,]\d+)?\s*%(?: (?:di|of) (?:rischio|risk))?|\b\d+(?:[.,]\d+)?\s*% (?:di|of) (?:rischio|risk)\b/,STOP=/\bstop\b[^%\d]{0,16}\d+(?:[.,]\d+)?\s*(?:%|pips?\b|atr\b|punti\b|points\b)?/,
  SOLDI=/(?:€|\$|£)\s*\d[\d.,]*(?:\s*(?:k|mila)\b)?|\b\d[\d.,]*\s*(?:k|mila)?\s*(?:€|\$|£|euros?\b|eur\b|dollari\b|dollars?\b|usd\b)|\b\d[\d.,]*\s*(?:k|mila)\b/,ANNI=/\b\d+\s*(?:anni|years)\b/;
 // --- coppie di contrari: "e ai minimi?" dopo "quali mercati sono ai massimi?"
 const CONTR=[["massimi","minimi"],["massimo","minimo"],["ipercomprato","ipervenduto"],["ipercomprati","ipervenduti"],["saliti","scesi"],["salite","scese"],["salito","sceso"],["salita","scesa"],["forti","deboli"],["forte","debole"],["migliori","peggiori"],["migliore","peggiore"],["meglio","peggio"],["tranquilli","volatili"],["tranquille","volatili"],["sopra","sotto"],["rialzista","ribassista"],["rialzo","ribasso"],["highs","lows"],["high","low"],["overbought","oversold"],["best","worst"],["strongest","weakest"],["calmest","most volatile"],["above","below"],["uptrend","downtrend"],["up","down"],["rose","fell"],["bullish","bearish"],["comprano","vendono"],["comprato","venduto"],["buying","selling"],["bought","sold"],["di piu","di meno"],["the most","the least"],["highest","lowest"],["alta","bassa"],["alto","basso"],["guadagnato","perso"],["gained","lost"]];
 // --- gruppi delle classifiche (3h_classifiche.js): "e le crypto?"
 const GRUPPI=[/\b(?:settori|sectors?)\b/,/\b(?:valute|cambi|coppie(?: di valute)?|currenc(?:y|ies)(?: pairs?)?|pairs)\b/,/\b(?:metalli|metals)\b/,/\b(?:materie prime(?: agricole)?|commodit(?:y|ies))\b/,/\b(?:cryptos?|cripto(?:valute)?|coins)\b/,/\b(?:obbligazioni|bonds?|titoli di stato)\b/,/\b(?:borse|indici(?: di borsa)?|indices|indexes|stock markets)\b/,/\b(?:azioni(?: \w+)?|titoli|stocks)\b/,/\b(?:mercati|markets)\b/];
 const PREZZO=new Set(["m","f","c","i","t"]),classe=t=>PREZZO.has(t)?"x":t;
 // resto della frase dopo aver tolto cio' che si e' riconosciuto: se restano parole di contenuto e' una domanda nuova
 const resto=s=>(s.replace(INIZIO,"").match(/[a-z0-9&%$]+/g)||[]).filter(w=>!VUOTE.has(w));
 const pari=(a,b)=>a&&b&&a.t==b.t&&a.k==b.k;
 // ------------------------------------------------------------------ LA DOMANDA RISCRITTA
 function riscrivi(q,M,x){M=M||{};const U=M.u;q=NFC(q).trim().replace(/[?!.\s]+$/,"");const p=piatta(q);if(!p||A.parole(q).length>11)return null;x=x||A.capisci(q);const ini=/^(?:e|ed|and|ma|but|invece|se invece|what about|how about|what if|stessa cosa|la stessa cosa|same|idem)\b/.test(p),D2=M.due||[];
  // "confrontali", "quale dei due e' piu' rischioso?"
  if(D2.length==2&&!x.oggetti.length&&/^(?:e )?(?:confronta(?:li|le|mi i due)?|mettili a confronto|compare them|compare the two)$|\b(?:quale|chi|qual e) (?:dei|delle|tra i|tra le|fra i) due\b|\bwhich (?:of the two|one of them|of them)\b/.test(p)){const m=/\b(?:rischios\w*|volatil\w*|risk\w*|sicur\w*|safer|tranquill\w*|calmer)\b/.test(p)?"rischio":/\b(?:reso|rend\w*|guadagnat\w*|salit\w*|meglio|return\w*|better|gained|up)\b/.test(p)?"rendimento":"";return {q:tx(`confronta ${con(D2[0])} e ${con(D2[1])}`,`compare ${con(D2[0])} and ${con(D2[1])}`),dei2:m};}
  if(!U||!U.q)return null;let W=U.q,cambi=0,r=p;const togli=m=>{r=r.slice(0,m.index)+" "+r.slice(m.index+m[0].length);};
  // stop appena calcolato + "con 5000 euro quanto compro?"
  if(U.stop&&U.o&&SOLDI.test(p)&&!x.oggetti.length&&/\b(?:quant\w*|how (?:much|many)|size|quote|lott\w*|azioni|compro|comprare|buy|posizione|position)\b/.test(p)){const m=p.match(SOLDI),z=p.match(/(\d+(?:[.,]\d+)?)\s*%/);return {q:tx(`capitale ${m[0]} rischio ${z?z[1]:"1"}% stop ${String(U.stop).replace(".",",")}% ${con(U.o,"su")}`,`account ${m[0]} risk ${z?z[1]:"1"}% stop ${U.stop}% ${con(U.o,"su")}`)};}
  const breve=A.parole(q).length<=4,slot=()=>resto(r).length;
  // 1. verso contrario e gruppo (classifiche e domande con un verso)
  if((ini||breve)&&!x.oggetti.length){for(const [a,b] of CONTR)for(const [n,v] of [[a,b],[b,a]]){const m=cercaP(p,n),k=m&&cercaP(W,v);if(m&&k&&!cercaP(W,n)){W=metti(W,k,n);togli(m);cambi++;break;}}
   if(U.cl)for(const g of GRUPPI){const m=r.match(g);if(!m)continue;for(const h of GRUPPI){const k=piatta(W).match(h);if(k){W=metti(W,k,m[0]);togli(m);cambi++;break;}}break;}
   if(U.cl&&!cambi&&ini&&/\b(?:a[il]?|in|sopra|sotto|piu|ai|at|the most|the least|above|below|near|most|least)\b/.test(r)&&/\b(?:massim\w*|minim\w*|iperven\w*|ipercom\w*|volatil\w*|tranquill\w*|trend|media|highs?|lows?|oversold|overbought|calm\w*|average|scesi|saliti|deboli|forti)\b/.test(r)){const g=GRUPPI.map(h=>piatta(W).match(h)).find(Boolean),n=g?g[0]:tx("mercati","markets");return {q:tx(`quali ${n} sono ${p.replace(INIZIO,"").replace(/^(?:quelli|quelle|i|gli|le) /,"")}`,`which ${n} are ${p.replace(INIZIO,"").replace(/^(?:the ones|those) /,"")}`)};}}
  // 2. mercato, titolo, paese, profilo
  const N=(x.nominati||[]).filter(z=>z.w);
  if(N.length&&(ini||breve&&(U.calc||cambi))&&(U.T||[]).length){for(const n of N){const m=cercaP(q,n.w);if(!m)return null;const V=(U.T||[]).filter(z=>classe(z.t)==classe(n.t)&&!pari(z,n)),v=V[V.length-1],k=v&&cercaP(W,v.w);if(!k)return null;W=metti(W,k,NFC(q).slice(m.index,m.index+m[0].length));const j=cercaP(r,n.w);if(j)togli(j);cambi++;}}
  else if(N.length&&!cambi)return null;
  // 3. periodo
  if(ini||breve||cambi){const m=tempo(r);if(m){const k=tempo(W);W=k?metti(W,k,m[0]):W.replace(/[?\s]+$/,"")+" "+m[0];togli(m);cambi++;}}
  // 4. leva, rischio, stop, importo, anni: solo se la domanda di prima aveva quel numero (la leva si puo' anche aggiungere)
  if(ini||breve||cambi)for(const [re,agg] of [[LEVA,1],[RISCHIO,U.calc],[STOP,U.calc],[SOLDI,0],[ANNI,0]]){const m=r.match(re);if(!m)continue;const k=piatta(W).match(re);if(!k&&!(agg&&U.o&&(U.leva||U.calc)))continue;W=k?metti(W,k,m[0].trim()):W.replace(/[?\s]+$/,"")+" "+m[0].trim();togli(m);cambi++;}
  if(!cambi&&ini&&U.calc){const m=r.match(/(?:^|\s)(\d+(?:[.,]\d+)?)\s*(%?)(?=\s|$)/);if(m){const L=m[2]?[...piatta(W).matchAll(/\d+(?:[.,]\d+)?\s*%/g)]:dopoSep([...piatta(W).matchAll(/(^|[^\d.,])(\d[\d.,]*)(?![\d.,]|\s*%)/g)]);if(L.length==1){W=metti(W,L[0],m[1]+m[2]);togli(Object.assign([m[0]],{index:m.index}));cambi++;}}}
  // 5. un'altra misura dello stesso oggetto: "e il margine?", "e la volatilita'?"
  if(!cambi&&ini&&M.o&&!x.oggetti.length&&(Object.keys(x.nomi).length||x.pt>=.6&&x.argomento!="-")){const id=Object.keys(x.nomi).sort((a,b)=>x.nomi[b]-x.nomi[a])[0]||x.argomento,c=A.concetto(id);if(c&&c.id=="stop"&&PREZZO.has(M.o.t))return {q:tx(`dove metto lo stop ${con(M.o,"su")}?`,`where do I put the stop ${con(M.o,"su")}?`)};if(c&&c.id=="leva"&&PREZZO.has(M.o.t))return {q:tx(`leva 10 ${con(M.o,"su")}`,`leverage 10 ${con(M.o,"su")}`)};if(c&&((c.t||"").includes(M.o.t)||PREZZO.has(M.o.t)&&/^(?:drawdown|rendimento|corr|vol|stag|prezzo)$/.test(c.id)||M.o.t=="p"&&/^(?:inflazione|pil|crescita|disoccupazione|recessione|debito|ciclo|tassi_bc|potere|carburanti|macro)$/.test(id))&&A.parole(q).length<=6)return {q:q.replace(/^(?:e|ed|and|ma|but|what about|how about)\s+/i,"")+" "+con(M.o,"di")};}
  if(!cambi||slot()>0||piatta(W)==piatta(U.q))return null;return {q:W};}
 // --- "in breve": la prima frase dell'ultima risposta, con la sua figura; "piu' tecnico" lo fa altra() in 4_dialogo.js
 const BREVE=/^(?:e |ok |and )?(?:in breve|in sintesi|in due parole|riassumi|riassumilo|piu (?:corto|breve|sintetico)|taglia corto|in short|shorter|briefly|summar(?:y|ise|ize)(?: it)?|tl ?dr|make it short(?:er)?|sum it up)$/,TECN=/^(?:e |ok |and )?(?:in modo )?(?:piu (?:tecnic[oa]|dettagliat[oa]|approfondit[oa]|complet[oa])|approfondisci|nel dettaglio|piu nel dettaglio|dammi (?:l'analisi completa|piu dettagli)|more technical(?:ly)?|more detail(?:s|ed)?|go deeper|in detail|full version)$/;
 const tono=q=>{const p=piatta(q).replace(/[?!.\s]+$/,"").trim();return BREVE.test(p)?"breve":TECN.test(p)?"tecnico":null;};
 A.sg={riscrivi:(q,M,x)=>riscrivi(q,M||(A.memoria&&A.memoria()),x),tono,tempo,piatta};
 if(typeof module!="undefined"&&module.exports)module.exports=A;
})(typeof globalThis!="undefined"?globalThis:window);
