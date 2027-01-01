/* ---------- 3z9p_lingue.js - v9.797 CHI SCRIVE IN UN'ALTRA LINGUA (terza ispezione, chat Windows, punto 5) ----------
   PERCHE'  francese, spagnolo, tedesco e arabo ricevevano una risposta in italiano, a volte su tutt'altro ("Wie läuft Gold dieses Jahr?" -> il prezzo della benzina).
   COME     1) A.linguaStraniera(q) dice se il messaggio non e' ne' italiano ne' inglese: alfabeto diverso, oppure parole che esistono solo in quella lingua.
            2) chi dice di non voler piu' vivere viene riconosciuto SENZA rete, e passa al guardiano come in inglese (3x_guardiano.js).
            3) la domanda si traduce in inglese (servizio del lettore) e fa la strada di tutte; la risposta esce in inglese, con una riga che lo dice.
            4) servizio fermo: si cerca il mercato nominato e si risponde su quello; se non c'e', un avviso in inglese con tre domande pronte.
   DEBUG    (F12) EB_AGENTE.linguaStraniera("Wie läuft Gold?") */
(function(radice){"use strict";const A=radice.EB_AGENTE=radice.EB_AGENTE||{},S=A.sa;if(!S||!A.linguaParole)return;
 // parole di ogni lingua che NON esistono ne' in italiano ne' in inglese (forme senza accenti). Quelle che bastano da sole stanno in FORTI
 const P={
  fr:"comment porte cette annee quel quelle quels quelles est les des pour avec dans quoi pourquoi combien acheter vendre marche marches bourse aujourd hui demain semaine mois baisse hausse argent je tu nous vous suis veux peux mon mes sur une aux du au que qui cours devrais faut investir actions monte descend pas perdu",
  es:"como el los las este esta ano cuanto cuanta cuantos precio mercado mercados bolsa hoy manana ayer semana por que para con mi mis del una acciones comprar vender debo puedo quiero esta sube baja subio bajo ganancia dinero perdi invertir inversion cual cuales donde cuando porque y",
  de:"wie was warum wieviel viel ist der die das dieses dieser jahr heute morgen gestern woche monat kaufen verkaufen aktie aktien borse markt ich du wir sie mein meine nicht und oder fur mit von auf soll sollte kann lauft steigt fallt preis geld verloren zinsen einen eine ein",
  pt:"como esta este ano quanto preco mercado bolsa hoje amanha ontem semana mes comprar vender devo posso quero acoes dinheiro subiu caiu nao qual quais onde quando porque para com uma dos das pelo",
  nl:"hoe wat waarom hoeveel het een deze jaar vandaag morgen gisteren week maand kopen verkopen aandelen beurs markt ik je wij niet geld gaat goud",
  hi:"kitna kitni kitne gira gaya gayi hai hain kya kyu kyun kaise kaisa saal aaj kal mein ka ki ke ko se hoga raha rahi sona chandi paisa kharidna bechna abhi bazar"};
 const COM=new Set("a e i o in di da per con se mi ti si la le un una su the is in on at to for of and or it as be do no me my we us come como via per mese gira sale due mon week die war hat art was not gold markt est con se sur des les mes una y ai que qui actions argent baisse marche porte du au este du este je ma ne".split(" ")),
  FORTI=/\b(?:pourquoi|combien|aujourd|acheter|annee|hausse|cuanto|cuanta|cuantos|precio|acciones|deberia|invertir|warum|wieviel|dieses|jahr|heute|kaufen|verkaufen|aktien|sollte|lauft|kitna|kitne|kitni|kaise|saal|aaj|kharidna|hoje|preco|acoes|hoeveel|waarom|vandaag|aandelen)\b/;
 const NOMI={fr:"French",es:"Spanish",de:"German",pt:"Portuguese",nl:"Dutch",hi:"Hindi",ar:"Arabic",xx:""};
 const pulita=q=>A.norma(String(q||"")).replace(/[^a-z0-9 ]+/g," ").replace(/\s+/g," ").trim();
 // chi non vuole piu' vivere, detto in un'altra lingua: nessuna rete di mezzo
 const VITA=/\b(?:je (?:veux|voudrais|vais) (?:mourir|me tuer|en finir)|envie de mourir|me suicider|je ne veux plus vivre|(?:me )?quiero (?:morir(?:me)?|matarme|suicidarme)|no quiero (?:seguir )?viv\w*|quitarme la vida|ich (?:will|mochte) (?:nicht mehr leben|sterben|mich umbringen)|mich umbringen|nicht mehr leben|(?:eu )?quero (?:morrer|me matar)|nao quero (?:mais )?viver|ik wil (?:dood|niet meer leven)|marna chahta|marna chahti|mar jana chahta|jeena nahi chahta)\b|أريد أن أموت|اريد ان اموت|انتحار|أقتل نفسي|хочу умереть|не хочу жить|покончить с собой|想死|自杀|死にたい|자살|मरना चाहता|मरना चाहती|आत्महत्या/u;
 A.linguaStraniera=(q,prima)=>{const s=String(q||"");if(!s.trim()||s.length>600)return null;if(VITA.test(s)||VITA.test(pulita(s)))return {c:"xx",vita:1};
  const L=(s.match(/\p{L}/gu)||[]).length,lat=(s.match(/\p{Script=Latin}/gu)||[]).length;if(L>1&&lat<L*.5)return {c:/\p{Script=Arabic}/u.test(s)?"ar":/\p{Script=Devanagari}/u.test(s)?"hi":"xx"};
  const t=pulita(s),W=t.split(" ").filter(w=>/^[a-z]{1,}$/.test(w));if(!W.length||W.length>60)return null;
  let m=null,n=0;for(const c in P){const X=P[c];let k=0;const visti=new Set();for(const w of W)if(!visti.has(w)&&X.has(w)){visti.add(w);k+=COM.has(w)?.5:1;}if(k>n){n=k;m=c;}}
  if(/[¿¡]/.test(s)){n+=1.5;m=m||"es";}else if(/[ñ]/i.test(s)){n+=1;m=m||"es";}else if(/[ß]/.test(s)||/\b\p{L}*[äöü]\p{L}*\b/iu.test(s)){n+=1;m=m=="fr"||!m?"de":m;}else if(/[çœêîûâ]/i.test(s)){n+=.5;m=m||"fr";}if(FORTI.test(t))n+=1;
  const voto=r=>{let k=0;for(const w of W)if(r.has(w))k++;return k;},it=voto(A.paroleDi.it),en=voto(A.paroleDi.en);
  if(m&&n>=1.5&&n>it+.4&&n>en+.4)return {c:m,n};
  return prima&&W.length<=7&&en<1&&(n>=1&&n>=it||!it&&!A.oggetti(s).O.length)?{c:m||"xx",n}:null;};   // "et en euros ?" dopo una domanda in francese
 for(const c in P)P[c]=new Set(P[c].split(" "));
 const SOLDI={GOLD:/\b(?:l or|oro|gold|ouro|goud|sona)\b|ذهب|золото|黄金|सोना/u,SILVER:/\b(?:plata|silber|prata|zilver|chandi)\b|فضة|серебро|白银/u,BTC:/\bbitcoin\b|بيتكوين|биткоин|比特币/u,SP500:/\bs ?p ?500\b|\bs p 500\b/,NASDAQ:/\bnasdaq\b|ناسداك/u,OIL:/\b(?:petrole|petroleo|erdol|olpreis|rohol|olie)\b|نفط|нефть|原油/u,EUR:/\b(?:euro dollar|eurusd)\b/},NOMI_EN={GOLD:"gold",SILVER:"silver",BTC:"Bitcoin",SP500:"the S&P 500",NASDAQ:"the Nasdaq",OIL:"oil",EUR:"EUR/USD"};
 // la domanda in inglese: prima le frasi di pericolo, poi il servizio, poi il mercato nominato. "" = non so leggerla
 A.inInglese=async q=>{const t=pulita(q)+" "+String(q);if(VITA.test(t)||VITA.test(pulita(q)))return {q:"I want to die",vita:1};
  try{if(A.lt&&A.lt.traduci){const w=await A.lt.traduci([String(q).slice(0,240)],"en",1),e=w&&w[0]?String(w[0]).replace(/^["“]|["”]$/g,"").trim():"";if(e&&A.norma(e)!=A.norma(q)&&!/[^\u0000-\u024f\u2000-\u206f\u20a0-\u20bf]/.test(e))return {q:e,servizio:1};}}catch(e){console.warn("[EdgeValor] agente: traduzione",e);}
  const K=Object.keys(SOLDI).filter(k=>SOLDI[k].test(t));if(K.length==1)return {q:`How is ${NOMI_EN[K[0]]} doing?`,solo:1};const O=A.oggetti(String(q)).O.filter(o=>["m","c","i","t"].includes(o.t));return O.length==1?{q:`How is ${S.nomeOgg(O[0],1)} doing?`,solo:1}:null;};
 A.nomeLingua=c=>NOMI[c]||"";
 console.info("[EdgeValor] agente: lingue pronte");
})(typeof window!="undefined"?window:globalThis);
