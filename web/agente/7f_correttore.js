/* ============================================================================================================
   7f_correttore.js - AGENTE EDGEVALOR: IL CORRETTORE DELLE FRASI DI CASA

   Ya, 31/12/2026: "serve un correttore: ogni volta che le frasi vengono generate da quello fatto in casa, Haiku fa una correzione sulle librerie in autonomia".
   PERCHE'   gli errori trovati da lui erano quasi tutti "numero giusto, frase sbagliata": "6% sopra il massimo", "chi era lungo ha alleggerito" quando era sceso solo il punteggio.
   COME      1) la risposta di casa arriva subito, come sempre: nessuno aspetta;
             2) dietro, ogni frase diventa un MODELLO: i numeri, le date e i mercati lasciano il posto a segnaposto ({1}, {m1}, {A}). Se quel modello non e' mai stato letto,
                parte UNA volta verso la funzione "agente-correttore", che lo fa rileggere a Haiku;
             3) la correzione entra da sola in libreria solo se passa i controlli di questo file (EB_FRASI.controlla); altrimenti resta la frase di casa e il caso va nel Registro;
             4) dalla volta dopo la frase corretta si riempie con i numeri del giorno, qualunque siano.
   LA FIRMA  modello + tipo di ogni numero (articolo: "l'8%", "lo 0,5%") + ordine tra i numeri della stessa unita': "A batte B" con 7 e 5 e con 5 e 7 sono due frasi diverse, perche'
             le parole giuste cambiano.
   COSA PARTE solo una frase scritta da NOI su dati di mercato. MAI la domanda, ne' chi l'ha fatta. Non partono: messaggi delicati e tutto cio' che si dice dopo in quella finestra,
             domande personali o con cifre dell'utente, frasi che riprendono parole sue, risposte scritte dal modello esterno, chi ha scelto "solo risposte interne".
   DUE USI   la prima parte (EB_FRASI) e' pura e gira anche nella funzione Supabase: supabase/functions/agente-correttore/regole.js e' una copia identica (tests/test_agente_correttore.py).
   DEBUG (F12): EB_AGENTE.cr.stato()   EB_FRASI.sagoma("L'<b>oro</b> sale dell'8%",["oro"],"it")
   ============================================================================================================ */
(function(radice){
 "use strict";
 // ================================================================= 1. DALLA FRASE AL MODELLO (puro)
 const MESI="gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre|January|February|March|April|May|June|July|August|September|October|November|December",
  GIORNI="lunedì|martedì|mercoledì|giovedì|venerdì|sabato|domenica|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday";
 const TAG={'<b>':"{b}",'<b class="">':"{b0}",'<b class="su">':"{b+}",'<b class="giu">':"{b-}",'</b>':"{/b}"},TAGI=Object.fromEntries(Object.entries(TAG).map(([a,b])=>[b,a]));
 const ENT={amp:"&",lt:"<",gt:">",quot:'"',"#39":"'"},apri=s=>s.replace(/&(amp|lt|gt|quot|#39);/g,(m,k)=>ENT[k]),chiudi=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
 // cambia solo il testo fuori dai segnaposto
 const fuori=(s,f)=>s.split(/(\{[^{}]*\})/).map((x,i)=>i%2?x:f(x)).join("");
 const reg=s=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),LET=/[\p{L}\p{N}]/u;
 const numero=(s,l)=>{const t=String(s);return /:/.test(t)?NaN:l=="en"?+t.replace(/,/g,""):+t.replace(/\./g,"").replace(",",".");};
 // tipo del numero: d data o ora, y anno, z zero, u uno, o "lo 0,5", e "l'8", n gli altri
 function tipo(s,dopo,l){if(/:/.test(s)||/^\s?\{m\d\}/.test(dopo))return "d";if(/^(?:19|20)\d\d$/.test(s))return "y";const v=numero(s,l);if(!isFinite(v))return "x";if(v===0)return "z";if(v===1)return "u";let h=Math.floor(v);if(h===0)return "o";while(h>=1000)h=Math.floor(h/1000);return h==1&&v<2||h==8||h==11||l=="en"&&h==18||h>=80&&h<90||h>=800&&h<900?"e":"n";}
 function sagoma(html,nomi,l){l=l=="en"?"en":"it";let s=String(html||"");if(/[{}]/.test(s)||s.length>700)return null;s=s.replace(/<[^>]*>/g,m=>TAG[m]||"{?}");if(s.includes("{?}")||/[<>]/.test(s))return null;s=fuori(s,apri);
  const v={},N=[...new Set((nomi||[]).map(x=>String(x||"").trim()).filter(x=>x.length>1&&x.length<=40))].sort((a,b)=>b.length-a.length).slice(0,4);let na=0;
  for(const w of N){const r=new RegExp(reg(w),"gi");s=fuori(s,x=>x.replace(r,(m,i)=>{if(LET.test(x[i-1]||" ")||LET.test(x[i+m.length]||" "))return m;const g=Object.keys(v).find(k=>/^[A-D]$/.test(k)&&v[k]===m);if(g)return "{"+g+"}";if(na>3)return m;const k="ABCD"[na++];v[k]=m;return "{"+k+"}";}));}
  let nm=0,ng=0,nn=0;s=fuori(s,x=>x.replace(new RegExp("("+MESI+")","g"),(m,_,i)=>LET.test(x[i-1]||" ")||LET.test(x[i+m.length]||" ")?m:(v["m"+(++nm)]=m,"{m"+nm+"}")));
  s=fuori(s,x=>x.replace(new RegExp("("+GIORNI+")","gi"),(m,_,i)=>LET.test(x[i-1]||" ")||LET.test(x[i+m.length]||" ")?m:(v["g"+(++ng)]=m,"{g"+ng+"}")));
  s=fuori(s,x=>x.replace(/\d+(?:[.,:]\d+)*/g,m=>(v[++nn]=m,"{"+nn+"}")));if(nn>9)return null;
  const t=s.replace(/\s+/g," ").trim();if(t.length<12)return null;return {t,v,l,firma:firma(t,v,l)};}
 // la firma si ricalcola sul server dagli stessi due dati: chi la manda non la puo' scegliere
 function firma(t,v,l){const C=[],G={};for(const m of t.matchAll(/([+\u2212±-]?)\{(\d)\}((?:\{\/b\})?\s?(?:%|\$|€)?)/g)){const k=m[2],dopo=t.slice(m.index+m[0].length-m[3].length),c=tipo(v[k],dopo,l);C.push(c);if(!/[dyx]/.test(c)){const u=(/[%$€]/.exec(m[3])||["n"])[0];(G[u]=G[u]||[]).push((/[\u2212-]/.test(m[1])?-1:1)*numero(v[k],l));}}
  const R=Object.keys(G).sort().map(u=>{const L=[...new Set(G[u])].sort((a,b)=>a-b);return u+G[u].map(x=>L.indexOf(x)).join("");});return [l,t,C.join(""),R.join(";")].join("|");}
 // modello + valori -> frase per la chat; null se manca qualcosa
 function riempi(t,v){let ok=true;const s=String(t).split(/(\{[^{}]*\})/).map((x,i)=>{if(!(i%2))return chiudi(x);if(TAGI[x])return TAGI[x];const k=x.slice(1,-1);if(v[k]==null){ok=false;return "";}return chiudi(v[k]);}).join("");return ok?s:null;}
 const leggibile=(t,v)=>String(t).replace(/\{([^{}]*)\}/g,(m,k)=>/^(?:\/?b|b[0+-])$/.test(k)?"":v[k]==null?m:v[k]);
 // ================================================================= 2. I CONTROLLI: una correzione entra da sola solo se li passa tutti (puro)
 const F=s=>s.split(" ");
 const FERME=new Set(F("non né nè senza mai nessun nessuno nessuna niente nulla not no never without none nothing "+
   "poco poca molto molta tanto quasi appena circa almeno solo soltanto sempre spesso raramente tutti tutte ogni netto netta forte forti leggero leggera debole few little much many almost about around least only always often rarely all every each strong weak slightly "+
   "due tre quattro cinque sei sette nove dieci cento mille metà doppio doppia triplo terzo quarto two three four five six seven nine ten hundred thousand half double triple third quarter "+
   "conviene dovresti devi puoi consiglio consigliamo garantito garantita garantiti sicuro sicura sicuri certo certa certamente sicuramente opportunità occasione should must can advice guaranteed sure certain certainly opportunity"));
 // parole che danno un verso al numero: devono restare le stesse, per gruppo
 const SU=/^(?:sal(?:e|ito|ita|iti|ite|ire|gono|endo|iva|irà|ita)|risal\w*|cresc\w*|aument\w*|rialz\w*|guadagn\w*|compr(?:a|ano|ato|ati|are|ando|atori|atore)|acquist\w*|sopra|sopr|oltre|meglio|miglior\w*|più|maggior\w*|alt[oaie]|massim[oi]|positiv[oaie]|rise|rises|rising|rose|up|gain\w*|buy\w*|bought|above|over|better|best|more|higher|high|highs|highest|positive|increas\w*|grow\w*|grew)$/,
  GIU=/^(?:scend\w*|sces[oaie]|cal(?:a|ano|ato|ata|ati|o|i)|diminu\w*|ribass\w*|perd\w*|pers[oaie]|vend\w*|vendut\w*|sotto|men[o]|peggi\w*|minor\w*|bass[oaie]|minim[oi]|negativ[oaie]|allegger\w*|ridott[oaie]|riduc\w*|drawdown|fall\w*|fell|down|los[ts]\w*|lose\w*|sell\w*|sold|below|under|worse|worst|less|lower|low|lows|lowest|negative|decreas\w*|declin\w*|drop\w*)$/;
 const IT=new Set(F("il lo la gli le un uno una di del della dei delle degli che è sono ha hanno per con su sul sulla nel nella non da dal alla al ai si anche più meno ma se questo questa tra")),EN=new Set(F("the a an of is are was were has have had for with on in to from at and or not but if this that its it than by as more less")),
  VIETATE=/https?:|www\.|t\.me|@|undefined|\bNaN\b|[<>]|\bcaduta\b|\bcadute\b|surriscaldament|(?:comprano|vendono) forte|non è un consiglio|\bHaiku\b|\bClaude\b|Anthropic/i;
 const parole=t=>(t.replace(/\{[^{}]*\}/g," ").toLowerCase().match(/[\p{L}]+/gu)||[]),conta=(L,f)=>L.filter(f).sort().join(" "),segni=t=>(t.match(/\{[^{}]*\}/g)||[]).sort().join("");
 // cio' che sta attaccato a ogni numero: segno prima, unita' dopo
 const attorno=t=>[...t.matchAll(/([+\u2212±-]?)\{(\d)\}(?:\{\/b\})?\s?(%|\$|€)?/g)].map(m=>m[2]+m[1]+(m[3]||"")).sort().join(" ");
 // v9.745: l'articolo davanti a un valore lo decide la casa, che il valore lo conosce ("l'85%", "il 52%", "lo 0,5%", "dell'S&P 500"). Chi rilegge vede solo {1} o {A} e non puo' saperlo:
 // il 31/12 due correzioni avevano trasformato "l'{3}%" in "il {3}%" e "meno dell'{A}" in "meno di {A}"
 const articoli=t=>[...t.replace(/\{\/?b[0+-]?\}/g,"").replace(/’/g,"'").matchAll(/(?:(?:^|[^\p{L}])((?:d|a|n|s|da)?(?:e?ll|ull|all|l)'|(?:il|lo|la|i|gli|le|del|dello|della|dei|degli|delle|al|allo|alla|ai|agli|alle|dal|dallo|dalla|dai|dagli|dalle|nel|nello|nella|nei|negli|nelle|sul|sullo|sulla|sui|sugli|sulle|a|an|the)\s))?[+\u2212±-]?\{([1-9A-D])\}/giu)].map(m=>m[2]+(m[1]||"").trim().toLowerCase()).sort().join(" ");
 // un prezzo non puo' stare sopra il suo massimo ne' sotto il suo minimo: e' l'unico verso che si puo' raddrizzare da soli, perche' qui l'errore e' certo
 const T_="((?:\\{[^{}]*\\}|\\s|il|lo|dal|al|del|suo|the|its|from|one|year|week|all|time|-)*)";
 const raddrizza=t=>t.replace(new RegExp("\\bsopra\\b"+T_+"\\bmassimo\\b","g"),"sotto$1massimo").replace(new RegExp("\\bsotto\\b"+T_+"\\bminimo\\b","g"),"sopra$1minimo").replace(new RegExp("\\babove\\b"+T_+"\\bhigh\\b","g"),"below$1high").replace(new RegExp("\\bbelow\\b"+T_+"\\blow\\b","g"),"above$1low");
 function controlla(l,t,n){if(typeof n!="string")return "correzione non leggibile";n=n.replace(/\s+/g," ").trim();if(n===t)return "";
  if(segni(t)!==segni(n))return "numeri, nomi o date diversi";if(/\d/.test(n.replace(/\{[^{}]*\}/g,"")))return "numero nuovo";if(attorno(t)!==attorno(n))return "segno o unità diversi";if(articoli(t)!==articoli(n))return "articolo davanti a un valore";if(VIETATE.test(n))return "parola non ammessa";
  {let a=0;for(const m of n.match(/\{\/?b[0+-]?\}/g)||[]){a+=m=="{/b}"?-1:1;if(a<0||a>1)return "evidenziazione rotta";}if(a)return "evidenziazione rotta";}
  const nudo=s=>s.replace(/\{\/?b[0+-]?\}/g,""),A=nudo(t),B=nudo(n);if(B.length<A.length*.55||B.length>A.length*1.5+12)return "lunghezza diversa";if((/[.!?:;]$/.exec(A)||[""])[0]!==(/[.!?:;]$/.exec(B)||[""])[0])return "finale diverso";
  const P=parole(t),Q=parole(n),K=parole(raddrizza(t));if(conta(P,w=>FERME.has(w))!==conta(Q,w=>FERME.has(w)))return "negazione, quantità o consiglio diversi";
  const q=(L,r)=>L.filter(w=>r.test(w)).length,versi=L=>q(L,SU)+"/"+q(L,GIU);if(versi(Q)!==versi(P)&&versi(Q)!==versi(K))return "verso diverso";if(raddrizza(n)!==n)return "verso impossibile";
  const li=Q.filter(w=>IT.has(w)).length,le=Q.filter(w=>EN.has(w)).length;if(l=="en"?li>le:le>li)return "lingua diversa";
  // le parole che portano il significato: almeno meta' restano, e quelle nuove sono poche (i versi sono gia' contati sopra)
  const forti=L=>[...new Set(L.filter(w=>w.length>3&&!IT.has(w)&&!EN.has(w)&&!SU.test(w)&&!GIU.test(w)).map(w=>w.slice(0,5)))],X=forti(P),Y=forti(Q),re=X.filter(w=>Y.includes(w)).length;if(X.length>1&&re<X.length*.5)return "frase troppo diversa";if(Y.length-re>Math.max(3,X.length*.5))return "troppe parole nuove";
  // un nome proprio che prima non c'era
  const noti=new Set(t.match(/[\p{L}&]+/gu)||[]);for(const m of n.matchAll(/[\p{L}&]+/gu)){if(!/^\p{Lu}/u.test(m[0])||noti.has(m[0]))continue;const prima=n.slice(0,m.index);if(/\{[^{}]*$/.test(prima))continue;const x=prima.replace(/\{\/?b[0+-]?\}/g,"").trim();if(!(x===""||/[.!?:]$/.test(x))||/^\p{Lu}{2,}/u.test(m[0]))return "nome nuovo";}
  if(/edgevalor/i.test(n)&&!/edgevalor/i.test(t))return "nome nuovo";return "";}
 // valori accettati dal server: corti e del tipo giusto. Tutto il resto non parte
 const valido=(k,x)=>typeof x=="string"&&(/^\d$/.test(k)?/^\d{1,3}(?:[.,:]?\d{1,3}){0,5}$/.test(x):/^m\d$/.test(k)?new RegExp("^(?:"+MESI+")$").test(x):/^g\d$/.test(k)?new RegExp("^(?:"+GIORNI+")$","i").test(x):/^[A-D]$/.test(k)&&x.length<=40&&/^[\p{L}\p{N}][\p{L}\p{N}&.'’ ()\/-]*$/u.test(x)&&x.split(" ").length<=5);
 function buona(f,l){const v=f&&f.v;if(!f||typeof f.t!="string"||f.t.length<12||f.t.length>700||!v||typeof v!="object"||VIETATE.test(f.t))return false;if(/\d/.test(f.t.replace(/\{[^{}]*\}/g,"")))return false;const S=new Set((f.t.match(/\{[^{}]*\}/g)||[]).filter(x=>!TAGI[x]).map(x=>x.slice(1,-1)));return S.size===Object.keys(v).length&&S.size<=20&&[...S].every(k=>valido(k,v[k]));}
 radice.EB_FRASI={sagoma,firma,riempi,leggibile,controlla,buona,raddrizza};
 // ================================================================= 3. NELLA CHAT: chi corregge, che cosa parte e che cosa no
 const A=radice.EB_AGENTE,S=A&&A.sa;if(!S||!A.norma)return;
 let CRISI=0,CODA=[],timer=0,ULT={corrette:0,partite:0,no:""};
 const DELICATE=/^(?:vita|emergenza|controllo|difficolta|malore|lutto|sfinito|sento|segreto|riservate|rivalsa|insulti|conti|cuscinetto)$/;
 const PERSONALE=/\b(?:ho \d+ anni|anni e|stipendi\w*|pension\w*|mutuo|debit\w*|prestit\w*|moglie|marito|figli\w*|mio|mia|miei|mie|nostr\w*|famiglia|licenziat\w*|risparmi\w*|eredita|ho|my|mine|our|wife|husband|son|daughter|salary|pension|mortgage|debt|loan|savings|lost|i m|i am|i have|years old)\b/;
 const ALLUI=/["“”«»]|\b(?:hai (?:scritto|detto|chiesto)|mi hai|tuo|tua|tuoi|tue|your|you (?:said|wrote|asked)|edgevalor)\b/i;
 // perche' una risposta non si manda a rileggere ("" = si puo')
 function motivo(q,r){if(!r||!Array.isArray(r.p)||!r.p.length)return "vuota";if(r.guardia&&DELICATE.test(r.guardia)||r.umano||r.nascondi){CRISI=1;return "delicata";}if(CRISI)return "finestra delicata";
  if(r.guardia||r.aMe||r.conferma||r.chiede||r.fai||r.premessa||r.incerto||r.parziale||r.lab||r.forn||r.letta||r.mente)return "non e' una risposta sui dati";if(/^(?:analista|avanzata|libreria)$/.test(r.via||"")||r.gettone)return "scritta dal modello esterno";
  const t=A.norma(q||"");if(PERSONALE.test(t.replace(/[^a-z0-9 ]+/g," ")))return "personale";if(t.replace(/\b(?:19|20)\d\d\b/g,"").replace(/\bs ?& ?p ?500\b|\bs p 500\b|\bnasdaq ?100\b|\b(?:russell|stoxx|nikkei|ftse|dax|cac) ?\d+\b/g,"").match(/\d/))return "cifre dell'utente";return "";}
 // parole dell'utente che non sono ne' del vocabolario ne' un mercato: se tornano nella frase, la frase resta qui
 const sue=q=>{const T=A.oggetti(q).T.map(x=>A.norma(x.w||""));return A.norma(q).split(/[^a-z0-9]+/).filter(w=>w.length>3&&!(A.conosce&&A.conosce(w))&&!T.some(z=>z.split(/[^a-z0-9]+/).includes(w)));};
 const nomi=(p,q)=>{const x=String(p).replace(/<[^>]+>/g,"").replace(/&amp;/g,"&"),L=[];const n=A.norma(x);for(const z of A.oggetti(x).T.concat(A.oggetti(q||"").T)){const w=A.norma(z.w||"").trim(),i=w?n.indexOf(w):-1;if(i>=0&&n.length===x.length)L.push(x.slice(i,i+w.length));}return L;};
 const PONTE=()=>radice.ebAgenteFrasi;
 function applica(q,r){try{const no=motivo(q,r);ULT.no=no;if(/delicata|vuota/.test(no))return r;const P=PONTE();if(!P||!P.trova)return r;const l=S.lingua()=="en"?"en":"it",U=no?null:sue(q),nuove=[];
   r.p=r.p.map(p=>{const g=sagoma(p,nomi(p,q),l);if(!g)return p;const c=P.trova(g.firma);
     if(c&&!controlla(l,g.t,c)){const w=riempi(c,g.v);if(w&&w!==p){ULT.corrette++;r.corretta=1;return w;}return p;}
     if(no||c||ALLUI.test(p.replace(/<[^>]+>|&quot;/g,m=>m=="&quot;"?'"':"")))return p;const np=A.norma(p.replace(/<[^>]+>/g,"")).split(/[^a-z0-9]+/);if(U.some(w=>np.includes(w)))return p;if(buona(g,l))nuove.push({t:g.t,v:g.v});return p;});
   if(nuove.length&&P.controlla&&(!A.lt||A.lt.accese())){CODA=CODA.concat(nuove.map(x=>Object.assign(x,{l}))).slice(-12);clearTimeout(timer);timer=setTimeout(manda,2500);if(timer&&timer.unref)timer.unref();}
  }catch(e){console.warn("[EdgeValor] agente: correttore",e);try{radice.ebErrore&&ebErrore("Agente, correttore",e);}catch(_){}}return r;}
 // dietro le quinte, a risposta gia' mostrata: nessuno aspetta e nessun errore a schermo
 function manda(){const L=CODA;CODA=[];if(CRISI||!L.length)return Promise.resolve();return Promise.all(["it","en"].map(l=>{const F1=L.filter(x=>x.l==l).slice(0,6).map(x=>({t:x.t,v:x.v}));if(!F1.length)return null;ULT.partite+=F1.length;return Promise.resolve(PONTE().controlla(l,F1)).catch(()=>{});}));}
 A.cr={applica,motivo,manda,azzera:()=>{CRISI=0;CODA=[];},stato:()=>Object.assign({in_coda:CODA.length,ferma:!!CRISI},ULT)};
})(typeof globalThis!="undefined"?globalThis:window);
