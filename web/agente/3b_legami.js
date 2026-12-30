/* ---------- AGENTE EDGEVALOR · 3b. CAUSE ED EFFETTI (v9.700) ----------
   "Cosa succede all'oro se la Fed alza i tassi?" · "Cosa muove il dollaro?" · "Perché le azioni scendono?"
   TRE PASSI, sempre dichiarati nella risposta:
     1) la regola economica: strumenti/assistente/legami.txt (111 legami con segno, forza e spiegazione);
     2) lo stato di ADESSO della causa, dai dati del terminale (motori della Macro, prezzi, tassi delle banche centrali);
     3) il controllo: nello stesso periodo il mercato si e' mosso come dice la regola? Se no, lo dice.
   Nessuna previsione: e' un legame storico, non una certezza.
   DEBUG (F12): await ebAgente.ra.legame("cosa succede all'oro se salgono i tassi?") · ebAgente.ra.adesso("reali") */
(function(radice){
 const A=radice.EB_AGENTE=radice.EB_AGENTE||{},S=A.sa,R=A.ra,{tx,nu,se,pc,B,es,con,dq}=S;
 let V={},LG=[],PAR=[];
 const pul=q=>A.norma(q).replace(/[^a-z0-9%]+/g," ").trim();           // solo parole: niente apostrofi e punteggiatura
 A.legami=x=>{if(!x)return;V=x.v;LG=x.l;PAR=[];Object.keys(V).forEach(id=>V[id][2].forEach(w=>PAR.push([pul(w),id])));PAR.sort((a,b)=>b[0].length-a[0].length);};
 const nome=id=>V[id][S.lingua()=="en"?1:0],Nome=id=>nome(id).replace(/^./,c=>c.toUpperCase());
 const plur=id=>/^(i |le |gli )|^Bitcoin e/.test(V[id][0]),plurE=id=>/(rates|yields|stocks|companies|banks|bonds|grains|soybeans|earnings|cuts|inventories|tariffs|markets|payments|accounts|crypto)$/.test(V[id][1]);
 const verbo=(id,su)=>S.lingua()=="en"?(su?(plurE(id)?"rise":"rises"):(plurE(id)?"fall":"falls")):(su?(plur(id)?"salgono":"sale"):(plur(id)?"scendono":"scende"));
 // preposizione davanti al nome di una variabile: "sull'oro", "delle azioni"
 const PR={di:{"l'":"dell'","il ":"del ","lo ":"dello ","la ":"della ","i ":"dei ","gli ":"degli ","le ":"delle "},su:{"l'":"sull'","il ":"sul ","lo ":"sullo ","la ":"sulla ","i ":"sui ","gli ":"sugli ","le ":"sulle "}};
 const pre=(p,id)=>{if(S.lingua()=="en")return (p=="di"?"of ":"on ")+nome(id);const n=V[id][0],m=n.match(/^(l'|il |lo |la |i |gli |le )/);return m?PR[p][m[1]]+n.slice(m[1].length):p+" "+n;};
 const EVENTO=new Set(["guerra","recessione","siccita","freddo","halving","opec"]);       // non "salgono": accadono
 // --- variabili nominate nella frase, dalla piu' lunga: "dollaro australiano" prima di "dollaro"
 function trova(t){let x=" "+t+" ";const F=[];for(const [w,id] of PAR){let i;while((i=x.indexOf(" "+w+" "))>=0){F.push({id,i,n:w.length});x=x.slice(0,i+1)+"#".repeat(w.length)+x.slice(i+1+w.length);}}return F.sort((a,b)=>a.i-b.i);}
 const SU=/\b(sal(?:e|gono|ire|ita|gono|issero|isse|gano|ga)|aument\w*|alza\w*|rialz\w*|cresc\w*|rafforz\w*|in alto|alt[oiae]|forte|forti|esplod\w*|scoppi\w*|vol(?:a|ano)|rais\w*|ris(?:e|es|ing)|increas\w*|hik\w*|higher|high|up|strong\w*|grow\w*|surg\w*|soar\w*|jump\w*|go(?:es)? up)\b/,GIU=/\b(scend\w*|scesa|sceso|cal(?:a|ano|o|ino|i)|tagli\w*|abbass\w*|ridu\w*|ribass\w*|indebol\w*|croll\w*|bass[oiae]|debol\w*|perd\w*|diminui\w*|cut\w*|lower\w*|low|fall\w*|drop\w*|decreas\w*|declin\w*|down|weak\w*|plung\w*|slump\w*)\b/;
 const dir=s=>{const a=s.search(SU),b=s.search(GIU);return a<0&&b<0?0:b<0?1:a<0?-1:a<b?1:-1;};
 const TR=/\b(se|quando|qualora|if|when|effett\w*|impatt\w*|influenz\w*|conseguenz\w*|succede\w*|accade|muov\w*|dipend\w*|fa salire|fa scendere|fanno salire|fanno scendere|spinge|spingono|reagi\w*|risent\w*|fa bene|fa male|fanno bene|fanno male|favoris\w*|penalizz\w*|danneggi\w*|aiuta\w*|guadagna\w*|legame|legami|rapporto|c entra|perche|come mai|why|happens?|effects?|impacts?|affects?|influences?|consequences?|driv\w*|moves?|depends?|reacts?|good for|bad for|benefits?|hurts?|helps?|link|relationship)\b/;
 // --- capisce la domanda: {causa, effetto, verso, tipo}
 function leggi(q,mem){const t=pul(q),F=trova(t);if(!F.length)return null;
  // "dimmi se comprare l'euro", "whether to buy gold": e' una richiesta di consiglio, non un'ipotesi
  if(/\b(?:se|whether(?: to)?) (?:mi |ti )?(?:conviene |e (?:il )?(?:caso|momento) di |devo |dovrei |posso |i should |to )?(?:compr\w*|vend\w*|entrare|entro|investire|investo|buy|sell|enter|invest)\b/.test(t))return null;const cont=/^(e |ed |and |what about |invece )/.test(t+" ");
  if(cont&&mem&&F.length==1&&t.split(" ").length<=5){const id=F[0].id;if(mem.tipo=="motori"&&LG.some(l=>l[1]==id))return {tipo:"motori",effetto:id};if(mem.causa&&LG.some(l=>l[0]==mem.causa&&l[1]==id))return {tipo:"legame",causa:mem.causa,effetto:id,verso:mem.verso};if(LG.some(l=>l[1]==id))return {tipo:"motori",effetto:id};}
  if(!TR.test(t))return null;
  // "cosa muove l'oro", "da cosa dipende il dollaro", "cosa fa salire il petrolio"
  if(F.length==1&&/\b(?:cosa|che cosa|chi|what)\b.*\b(?:muov\w*|influenz\w*|spinge|spingono|fa salire|fa scendere|fanno salire|fanno scendere|driv\w*|moves?|influences?|affects?|makes?)\b|\bda (?:cosa|che cosa|che)\b.*dipend|\bdepends? on\b|what does .* depend/.test(t)&&!/\b(insieme|together|di piu|most|quanto)\b/.test(t))return LG.some(l=>l[1]==F[0].id)?{tipo:"motori",effetto:F[0].id}:null;
  // proposizione con "se/quando": dentro c'e' la causa
  const m=t.match(/\b(se|quando|qualora|if|when)\b(.*)$/);let causa=null,verso=0,effetto=null;
  if(m){const ini=t.length-m[2].length,cl=m[2].split(/\b(?:cosa|che cosa|che|come|chi|quali|conviene|allora|what|how|which|who|should|then)\b/)[0],fine=ini+cl.length,dentro=F.filter(f=>f.i>=ini-1&&f.i<fine);if(dentro.length){causa=dentro.find(f=>LG.some(l=>l[0]==f.id))||null;const altri=F.filter(f=>f!==causa);if(causa){let pezzo=cl;const dopo=altri.find(f=>f.i>causa.i&&f.i<fine);if(dopo)pezzo=t.slice(ini,dopo.i);verso=dir(pezzo)||dir(cl);effetto=(altri.find(f=>!dentro.includes(f)&&LG.some(l=>l[0]==causa.id&&l[1]==f.id))||altri.find(f=>LG.some(l=>l[0]==causa.id&&l[1]==f.id)))||null;}}}
  // "effetto dei tassi sull'oro", "come reagisce l'oro al dollaro", "il petrolio alto fa male alle azioni?"
  if(!causa&&F.length>1){const re=/\b(reagi\w*|risent\w*|react\w*|dipend\w*|depend\w*)\b/.test(t),[a,b]=re?[F[1],F[0]]:[F[0],F[1]];const l1=LG.some(l=>l[0]==a.id&&l[1]==b.id),l2=LG.some(l=>l[0]==b.id&&l[1]==a.id);if(l1){causa=a;effetto=b;}else if(l2){causa=b;effetto=a;}if(causa)verso=dir(t.slice(Math.max(0,causa.i-14),causa.i+causa.n+14));}
  if(!causa&&F.length==1&&/\b(effett\w*|impatt\w*|conseguenz\w*|effects?|impacts?|consequences?|guadagna\w*|benefits?)\b/.test(t)&&LG.some(l=>l[0]==F[0].id)){causa=F[0];verso=dir(t);}
  if(!causa){if(/\b(perche|come mai|why)\b/.test(t)&&LG.some(l=>l[1]==F[0].id))return {tipo:"motori",effetto:F[0].id,perche:dir(t)};return null;}
  if(causa&&!effetto&&F.length==1&&!m&&!/\b(effett|impatt|conseguenz|effect|impact|consequence|guadagna|benefit)/.test(t))return null;
  // "se la BCE alza i tassi": la causa sono i tassi europei
  if(causa.id=="tassi"&&F.some(f=>f.id=="bce"))causa={id:"bce"};if(effetto&&!LG.some(l=>l[0]==causa.id&&l[1]==effetto.id))effetto=null;
  return {tipo:effetto?"legame":"effetti",causa:causa.id,effetto:effetto&&effetto.id,verso:verso||1};}
 // --- stato di adesso di una causa: {d: +1 sale, 0 ferma, -1 scende, t: testo}
 const DRV={tassi:["us2y",1],reali:["real",1],inflazione:["be",1],credito:["hy",1],paura:["vix",0]};
 async function serieDi(id){const k=V[id]&&V[id][3];if(!k||k=="CHN")return null;const o=id=="euro"?{t:"f",k:"EURUSD"}:{t:k=="BTC"?"c":"m",k};return R.aperto(o)&&R.simbolo(o)?R.serie(o):null;}
 async function adesso(id){const X=typeof D!="undefined"?D:{};
  if(DRV[id]){const d=((X.market||{}).drivers||[]).find(q=>q.key==DRV[id][0]);if(!d||d.d4==null)return null;const v=DRV[id][1]?d.d4/100:d.d4,s=Math.abs(d.z4||0)<.5?0:d.d4>0?1:-1;return {d:s,t:se(v,DRV[id][1]?2:1)+(DRV[id][1]?tx(" punti"," points"):"")};}
  if(id=="liquidita"&&X.fed&&X.fed.nl4!=null)return {d:Math.abs(X.fed.nl4)<.5?0:X.fed.nl4>0?1:-1,t:pc(X.fed.nl4)};
  if(id=="crescita"){const e=((X.economie||{}).economie||[]).find(q=>q.id=="usa");return e?{d:e.cresce?1:-1,t:tx("Stati Uniti","United States")}:null;}
  if(id=="recessione"){const e=((X.economie||{}).economie||[]).find(q=>q.id=="usa");return e?{d:e.allarme?1:0,t:e.allarme?tx("acceso","on"):tx("spento","off"),spento:!e.allarme}:null;}
  if(id=="bce"){const b=(S.ST.live&&S.ST.live.banche)||{};if(!b.bce||!b.bce.data||Date.now()-Date.parse(b.bce.data)>100*864e5)return null;return {d:Math.sign(b.bce.var||0),t:se(b.bce.var,2)+tx(" il "," on ")+S.data(b.bce.data)};}
  const Z=await serieDi(id);if(!Z)return null;const p=Z.p,j=p.length-1;if(j<80)return null;const r=(p[j]/p[j-20]-1)*100,z=r/(R.volA(p,60)*Math.sqrt(20/252));return {d:Math.abs(z)<.5?0:r>0?1:-1,t:pc(r)};}
 const parola=(a,id)=>a.spento?a.t:a.d>0?tx("in salita","rising"):a.d<0?tx("in discesa","falling"):tx(plur(id)?"stabili":"stabile","stable");
 const freccia=s=>s>0?"▲":s<0?"▼":"■";
 // --- 1) una causa e un effetto
 async function legame(L,passo){const l=LG.find(x=>x[0]==L.causa&&x[1]==L.effetto);if(!l)return null;const s=l[2]=="+"?1:l[2]=="-"?-1:0,v=L.verso||1,ev=EVENTO.has(L.causa),testo=l[S.lingua()=="en"?5:4],p=[],eff=s*v;
  passo(tx("Cerco il legame tra i due","Looking for the link between the two"));
  const c=B(nome(L.causa)),e=B(nome(L.effetto)),C=c.replace(/^<b>(.)/,(m,x)=>"<b>"+x.toUpperCase()),w=eff>0?"su":"giu";
  p.push(s==0?tx(`Tra ${c} e ${e} il legame non è fisso.`,`The link between ${c} and ${e} is not fixed.`):ev?tx(`${L.causa=="recessione"?"In":"Con"} ${c} di solito ${e} <b class="${w}">${verbo(L.effetto,eff>0)}</b>.`,`With ${c}, ${e} usually <b class="${w}">${verbo(L.effetto,eff>0)}</b>.`)
   :tx(`Quando ${c} ${verbo(L.causa,v>0)}, di solito ${e} <b class="${w}">${verbo(L.effetto,eff>0)}</b>.`,`When ${c} ${verbo(L.causa,v>0)}, ${e} usually <b class="${w}">${verbo(L.effetto,eff>0)}</b>.`));
  p.push(es(testo)+(v<0&&s!=0?" "+tx("Quando succede il contrario, l'effetto si inverte.","When the opposite happens, the effect reverses."):""));
  passo(tx("Guardo cosa sta succedendo adesso","Looking at what is happening now"));const a=await adesso(L.causa),b=await adesso(L.effetto);
  if(a&&!a.spento&&s){let r=tx(`Nelle ultime 4 settimane: ${nome(L.causa)} ${B(parola(a,L.causa))} (${a.t})`,`Over the last 4 weeks: ${nome(L.causa)} ${B(parola(a,L.causa))} (${a.t})`);if(L.causa=="bce")r=tx(`Ultima mossa della BCE: ${B(a.t)}`,`Latest ECB move: ${B(a.t)}`);else if(L.causa=="crescita")r=tx(`Adesso la crescita USA è ${B(a.d>0?"in aumento":"in calo")}`,`US growth is now ${B(a.d>0?"rising":"slowing")}`);
   if(b&&b.d&&a.d&&!DRV[L.effetto]){const ok=a.d*s==b.d;r+=tx(`, ${nome(L.effetto)} ${B(parola(b,L.effetto))} (${b.t}). ${ok?"Il legame si vede anche adesso.":"Il legame adesso non si vede: a guidare il prezzo c'è altro."}`,`, ${nome(L.effetto)} ${B(parola(b,L.effetto))} (${b.t}). ${ok?"The link shows right now too.":"The link does not show right now: something else is driving the price."}`);}else r+=".";p.push(`<span class="agora">${tx("Adesso","Now")}</span> `+r);}
  else if(!S.prem()&&(DRV[L.causa]||V[L.causa][3]))p.push(tx("Come si sta muovendo adesso questa causa, con i numeri del giorno, è nella scheda Macro di Premium.","How this cause is moving right now, with today's figures, is in Premium's Macro tab."));
  const o=ogg(L.effetto);return {p,v:s?[{k:"legame",c:[nome(L.causa),ev?1:v],e:[nome(L.effetto),eff],f:l[3]}]:[],b:[o?{n:tx("Apri il grafico ","Open the chart ")+pre("di",L.effetto),f:"grafico",a:R.spec(o)}:null,S.prem()?S.vai(tx("Cosa muove i mercati","What moves the markets"),"mkt","#mtop .mz-c:nth-of-type(2)"):S.bPrem()].filter(Boolean),
   s:[LG.filter(x=>x[1]==L.effetto).length>1?tx(`Cosa muove ${nome(L.effetto)}?`,`What drives ${nome(L.effetto)}?`):"",LG.filter(x=>x[0]==L.causa).length>1?chiedeEffetti(L.causa,v):"",o?S.cAnalizza(o):""].filter(Boolean)};}
 const chiedeEffetti=(id,v)=>EVENTO.has(id)?tx(`Cosa succede ai mercati con ${nome(id)}?`,`What happens to markets with ${nome(id)}?`):tx(`Cosa succede se ${nome(id)} ${verbo(id,v>0)}?`,`What happens if ${nome(id)} ${verbo(id,v>0)}?`);
 const ogg=id=>{const k=V[id][3];return !k||k=="CHN"?null:id=="euro"?{t:"f",k:"EURUSD"}:k=="BTC"?{t:"c",k}:{t:"m",k};};
 // --- 2) una causa: su cosa agisce
 async function effetti(L,passo){const v=L.verso||1,E=LG.filter(x=>x[0]==L.causa).sort((a,b)=>b[3]-a[3]).slice(0,7);if(!E.length)return null;passo(tx("Seguo gli effetti uno per uno","Following the effects one by one"));const a=await adesso(L.causa),ev=EVENTO.has(L.causa),en=S.lingua()=="en",p=[];
  p.push(ev?tx(`Con ${B(nome(L.causa))} di solito succede questo, dal legame più forte al più debole:`,`With ${B(nome(L.causa))} this is what usually happens, from the strongest link to the weakest:`):tx(`Se ${B(nome(L.causa))} ${verbo(L.causa,v>0)}, di solito succede questo, dal legame più forte al più debole:`,`If ${B(nome(L.causa))} ${verbo(L.causa,v>0)}, this is what usually happens, from the strongest link to the weakest:`));
  const f={k:"effetti",r:E.map(x=>[nome(x[1]).replace(/^(l'|il |lo |la |i |gli |le |the )/i,"").replace(/^./,c=>c.toUpperCase()),x[2]=="?"?0:(x[2]=="+"?1:-1)*v,x[3],x[en?5:4]])};
  if(a&&!a.spento&&L.causa!="crescita")p.push(`<span class="agora">${tx("Adesso","Now")}</span> `+(L.causa=="bce"?tx(`l'ultima mossa della BCE è ${B(a.t)}.`,`the latest ECB move is ${B(a.t)}.`):tx(`nelle ultime 4 settimane ${nome(L.causa)}: ${B(parola(a,L.causa))} (${a.t}).`,`over the last 4 weeks ${nome(L.causa)}: ${B(parola(a,L.causa))} (${a.t}).`)));
  p.push(tx("Sono legami storici, non certezze: più cause agiscono insieme.","These are historical links, not certainties: several causes act together."));
  return {p,v:[f],b:[S.prem()?S.vai(tx("Cosa muove i mercati","What moves the markets"),"mkt","#mtop .mz-c:nth-of-type(2)"):S.bPrem()],s:E.filter(x=>LG.filter(y=>y[1]==x[1]).length>2).slice(0,2).map(x=>tx(`Cosa muove ${nome(x[1])}?`,`What drives ${nome(x[1])}?`)).concat(ev?[]:[chiedeEffetti(L.causa,-v)])};}
 // --- 3) un effetto: quali motori lo spingono e da che parte spingono adesso
 async function motori(L,passo){const id=L.effetto,C=LG.filter(x=>x[1]==id&&x[2]!="?").sort((a,b)=>b[3]-a[3]);if(!C.length)return null;passo(tx("Elenco i motori principali","Listing the main drivers"));const en=S.lingua()=="en",righe=[];let spinta=0,peso=0,attivi=0;passo(tx("Misuro da che parte spingono adesso","Measuring which way they push now"));
  for(const x of C.slice(0,8)){const s=x[2]=="+"?1:-1,a=await adesso(x[0]);let q=null;if(a&&!a.spento){q=a.d*s;if(a.d){spinta+=q*x[3];peso+=x[3];attivi++;}}righe.push([nome(x[0]).replace(/^(l'|il |lo |la |i |gli |le |una |un |the |a )/i,"").replace(/^./,c=>c.toUpperCase()),s,x[3],a?a.t:"",q,x[en?5:4]]);}
  const misurati=righe.filter(r=>r[4]!=null),o=ogg(id),Z=o&&await serieDi(id),in_=n=>Z&&Z.p.length>n?(Z.p[Z.p.length-1]/Z.p[Z.p.length-1-n]-1)*100:null,r4=in_(20),r5=in_(5),r1=in_(1),p=[],tot=misurati.reduce((a,x)=>a+x[2],0);
  const f=C.filter(x=>!EVENTO.has(x[0])).slice(0,3),el=f.map(x=>tx(`${nome(x[0])} (${x[2]=="+"?"nello stesso verso":"al contrario"})`,`${nome(x[0])} (${x[2]=="+"?"same direction":"opposite"})`));
  if(L.perche!=null){
   // la domanda dice "scende": e' vero? si risponde con i numeri
   if(r1!=null){const vero=L.perche&&[r1,r5,r4].some(x=>x*L.perche>.05);p.push((L.perche&&!vero?tx(L.perche<0?"In realtà adesso non sta scendendo: ":"In realtà adesso non sta salendo: ",L.perche<0?"Actually it is not falling right now: ":"Actually it is not rising right now: "):"")+tx(`${S.col(r1,pc(r1))} nell'ultima seduta, ${S.col(r5,pc(r5))} in 5 giorni, ${S.col(r4,pc(r4))} in 4 settimane.`,`${S.col(r1,pc(r1))} in the last session, ${S.col(r5,pc(r5))} in 5 days, ${S.col(r4,pc(r4))} in 4 weeks.`));}}
  p.push(el.length?tx(`${Nome(id)} ${plur(id)?"si muovono":"si muove"} soprattutto con ${el.join(", ").replace(/, ([^,]*)$/," e $1")}.`,`${Nome(id)} ${plurE(id)?"move":"moves"} mostly with ${el.join(", ").replace(/, ([^,]*)$/," and $1")}.`)
   :tx(`Quello che conta di più per ${nome(id)} è un evento: ${C.map(x=>nome(x[0]).replace(/^(una |un )/,"")).join(", ")}.`,`What matters most for ${nome(id)} is an event: ${C.map(x=>nome(x[0]).replace(/^(a |an )/,"")).join(", ")}.`));
  if(misurati.length>=2){const su=misurati.filter(r=>r[4]>0).length,giu=misurati.filter(r=>r[4]<0).length,n=spinta/tot,NU=["nessuno","uno","due","tre","quattro","cinque","sei","sette","otto"],NE=["none","one","two","three","four","five","six","seven","eight"],nn=k=>tx(NU[k],NE[k]);
   const forza=Math.abs(n)<.1?tx("<b>bilanciata</b>","<b>balanced</b>"):n>0?`<b class="su">${n>.35?tx("positiva","positive"):tx("leggermente positiva","slightly positive")}</b>`:`<b class="giu">${n<-.35?tx("negativa","negative"):tx("leggermente negativa","slightly negative")}</b>`;
   p.push(`<span class="agora">${tx("Adesso","Now")}</span> `+tx(`su ${misurati.length} motori misurati ${nn(su)} ${su>1?"spingono":"spinge"} verso l'alto e ${nn(giu)} verso il basso: la spinta è ${forza}.`,`out of ${misurati.length} drivers measured, ${nn(su)} ${su==1?"pushes":"push"} up and ${nn(giu)} down: the push is ${forza}.`));
   if(r4!=null){const d=Math.abs(r4)<.7?0:Math.sign(r4),m=n>=.1?1:n<=-.1?-1:0;const giudizio=d==m?tx("in linea con i motori.","in line with the drivers."):!m?tx("i motori non danno una direzione netta.","the drivers give no clear direction."):!d?tx("il prezzo è rimasto quasi fermo.","the price barely moved."):tx("il prezzo va contro i motori, quindi sta pesando altro (posizioni, domanda, notizie).","the price is going against the drivers, so something else weighs (positioning, demand, news).");p.push(L.perche!=null&&r1!=null?giudizio.replace(/^./,c=>c.toUpperCase()):tx(`Nelle ultime 4 settimane il risultato è stato ${S.col(r4,pc(r4))}: ${giudizio}`,`Over the last 4 weeks the result was ${S.col(r4,pc(r4))}: ${giudizio}`));}}
  else if(!S.prem())p.push(tx("Da che parte spinge ogni motore adesso, con i numeri del giorno, è in Premium.","Which way each driver pushes right now, with today's figures, is in Premium."));
  return {p,nota:L.perche!=null?tx("Il terminale non legge i titoli dei giornali: qui vedi le cause che di solito contano, misurate adesso.","The terminal does not read the headlines: here you see the causes that usually matter, measured now."):null,v:[{k:"motori",r:righe}],b:[o?{n:tx("Apri il grafico","Open the chart"),f:"grafico",a:R.spec(o)}:null,S.prem()?S.vai(tx("Cosa muove i mercati","What moves the markets"),"mkt","#mtop .mz-c:nth-of-type(2)"):S.bPrem()].filter(Boolean),s:[C[0]?chiedeEffetti(C[0][0],1):"",o?S.cAnalizza(o):"",o&&S.prem()&&o.t=="m"?tx(`Cosa si muove insieme ${con(o,"a")}?`,`What moves together with ${con(o)}?`):""].filter(Boolean)};}
 async function rispondi(q,mem,passo=()=>{}){const L=leggi(q,mem);if(!L)return null;const r=L.tipo=="legame"?await legame(L,passo):L.tipo=="effetti"?await effetti(L,passo):await motori(L,passo);if(r){r.legame=L;r.avv=true;}return r;}
 Object.assign(R,{legame:rispondi,leggiLegame:leggi,adesso,variabili:trova,motoriDi:async(k,passo)=>{const id=Object.keys(V).find(i=>V[i][3]==k&&LG.some(l=>l[1]==i));return id?motori({effetto:id,perche:0},passo||(()=>{})):null;}});
 if(typeof module!="undefined"&&module.exports)module.exports=A;
})(typeof globalThis!="undefined"?globalThis:window);
