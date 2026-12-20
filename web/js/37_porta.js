/* ---------- PORTA D'INGRESSO (v7.86, v8.20): il terminale si apre solo a chi ha un account ----------
   COSA FA: chi arriva senza sessione (localStorage "ebSess", scritta da 36_account.js) vede solo questa schermata:
     - Accedi       -> email + password                     (POST /auth/v1/token?grant_type=password)
     - Registrati   -> email + password, poi email di conferma (POST /auth/v1/signup)
     - Password dimenticata? -> email con il link            (POST /auth/v1/recover)
     - ritorno dal link "nuova password" -> si sceglie la password (PUT /auth/v1/user)
     - Google: provider attivo su Supabase dal 19/11/2026 (client "EdgeValor sito" sull'account info@edgevalor.com).
       v8.20 GOOGLE=false: si vede solo in anteprima (indirizzo con ?google=1, ricordato nel browser); true = per tutti.
     - v8.20 CLASSIFICATORE EMAIL (funzione public.email_stato nel database): 'temporanea' -> registrazione rifiutata;
       'registrata' -> in Registrati si propone Accedi / Password dimenticata; 'nuova' -> in Accedi si propone Registrati.
   Dopo l'accesso la sessione si salva e la pagina si ricarica: da li' in poi pensa a tutto 36_account.js.
   La prova (14 giorni, 7 dal 1/12/2026: EB_PREZZI.prova()) la crea il database alla registrazione (privato.nuovo_utente).
   NOTA: e' una porta "di comodo" per l'utente; i dati riservati veri andranno protetti anche sul server (passo successivo).
   DEBUG (F12 -> Console): gli errori iniziano con "[EdgeValor] porta"; ebPorta.apri("reg") mostra la schermata. */
(function(){try{
 if(!/\/terminale\//.test(location.pathname))return;              // in locale (file aperto dal PC) il terminale resta libero
 const API="https://cwwmqujccwzmqougtedh.supabase.co",CHIAVE="sb_publishable_dACPf8QgDBCygllXsPKOHw_phFdDH-X";
 const PER_TUTTI=true;                                             // true = pulsante Google per tutti (acceso il 19/11/2026 dopo la prova di Ya)
 try{if(/[?&]google=1/.test(location.search))localStorage.setItem("ebGoogle","1");}catch(e){}
 const GOOGLE=PER_TUTTI||(()=>{try{return localStorage.getItem("ebGoogle")=="1";}catch(e){return false;}})();
 const H={apikey:CHIAVE,"Content-Type":"application/json"},MAIL=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
 const torna=()=>location.href.split("#")[0].split("?")[0];       // dove riportano i link delle email (senza codici)
 const sess=()=>{try{return JSON.parse(localStorage.getItem("ebSess")||"null");}catch(e){return null;}};
 const stat=(p)=>{try{window.ebStat&&ebStat.ev("porta",{passo:p});}catch(_){}};
 const rit=(window.ebAccount&&ebAccount.ritorno)||{};               // esito del ritorno da un link email (vedi 36_account.js)
 let modo="acc",el=null,inviatoA="";

 const G='<svg viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v8.7h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-16.7z"/><path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.2 0-11.5-4.1-13.4-9.8l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>';
 const OCCHIO='<svg viewBox="0 0 24 24"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>';

 /* --- v9.499 ACCESSO SEMPLICE COME TRADINGVIEW (Ya, 20/12/2026: "pulizia, semplicita', senza rumore"; Apple no perche' a
    pagamento; Google + email con codice; Facebook/LinkedIn solo se non costano e non obbligatori).
    Prima schermata: titolo, Google grande, (riga delle icone degli altri accessi quando sono attivi su Supabase), "o",
    "Continua con l'email", in fondo "Non hai un account? Registrati". Niente schede Accedi/Registrati.
    EMAIL CON CODICE: POST /auth/v1/otp (crea l'account se non c'e', come la registrazione) -> codice nell'email ->
    POST /auth/v1/verify {type:"email"} -> sessione. Nell'email c'e' anche il link: aprirlo fa entrare lo stesso
    (36_account.js gestisce il ritorno), quindi funziona anche se il modello dell'email mostra solo il link.
    La password resta per chi la preferisce (modi "pw" e "regpw", gli stessi di prima).
    Modi: acc | reg (prima schermata) | mail | codice | pw | regpw | dim | nuova | posta
    DEBUG: console "[EdgeValor] porta ..." */
 // altri accessi: si accendono qui (true) DOPO averli attivati in Supabase (Authentication -> Providers)
 const ALTRI=[{p:"facebook",n:"Facebook",on:false,svg:'<svg viewBox="0 0 24 24"><path fill="#1877F2" d="M24 12a12 12 0 1 0-13.9 11.9v-8.4H7.1V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v2.9h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.9v8.4A12 12 0 0 0 24 12z"/></svg>'},
  {p:"linkedin_oidc",n:"LinkedIn",on:false,svg:'<svg viewBox="0 0 24 24"><rect width="24" height="24" rx="4" fill="#0A66C2"/><path fill="#fff" d="M7 9.5h2.6V18H7zM8.3 5.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zM11.2 9.5h2.5v1.2c.4-.7 1.3-1.4 2.6-1.4 2.7 0 3.2 1.8 3.2 4.1V18h-2.6v-4c0-1 0-2.2-1.4-2.2s-1.6 1-1.6 2.1V18h-2.6z"/></svg>'}].filter(x=>x.on);
 const BUSTA='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6.5 8.5 6.5 8.5-6.5"/></svg>';
 const INDIETRO='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg>';
 let iscr=false,inviatoT=0;                                          // iscr = strada "Registrati"; inviatoT = ora dell'ultimo codice
 const termini=`<p class="ptnota">Continuando accetti <a href="../legale/" target="_blank" rel="noopener">condizioni e privacy</a>.</p>`;
 function html(msg){
  const err=msg?`<p class="ptko" role="alert">${msg}</p>`:"";
  const prova=`<p class="ptprova">Premium gratis per ${EB_PREZZI.prova()} giorni <b>·</b> senza carta</p>`;
  const torna=dove=>`<button type="button" class="ptback" data-va="${dove}">${INDIETRO}<span>Indietro</span></button>`;
  if(modo=="posta")return `<h1>Controlla la posta</h1><p class="ptsub">Abbiamo scritto a <b>${esc(inviatoA)}</b>. Apri il link dall'email per continuare. Se non la vedi, guarda nello spam.</p>${err}<button type="button" class="ptvai" data-va="acc">Torna all'accesso</button>`;
  // prima schermata: Accedi oppure Crea il tuo account
  if(modo=="acc"||modo=="reg"){iscr=modo=="reg";
   const goo=GOOGLE?`<button type="button" class="ptgoo">${G}Continua con Google</button>`:"";
   const alt=ALTRI.length?`<div class="ptalt">${ALTRI.map(x=>`<button type="button" class="ptsoc" data-prov="${x.p}" title="Continua con ${x.n}" aria-label="Continua con ${x.n}">${x.svg}</button>`).join("")}</div>`:"";
   return `<h1>${iscr?"Crea il tuo account":"Accedi"}</h1>${iscr?prova:""}${err}${goo}${alt}<div class="pto">o</div>
    <button type="button" class="ptmail" data-va="mail">${BUSTA}<span>Continua con l'email</span></button>${termini}
    <p class="ptpiede">${iscr?`Hai già un account? <button type="button" class="ptlink" data-va="acc">Accedi</button>`:`Non hai un account? <button type="button" class="ptlink" data-va="reg">Registrati</button>`}</p>`;}
  // email per il codice
  if(modo=="mail")return `${torna(iscr?"reg":"acc")}<h1>${iscr?"Crea il tuo account":"Accedi con l'email"}</h1><p class="ptsub">Ti mandiamo un codice di accesso: niente password da ricordare.</p>
   <form novalidate><label class="ptc"><span>Email</span><input type="email" name="email" autocomplete="email" inputmode="email" placeholder="nome@email.it" required></label>${err}<button type="submit" class="ptvai">Mandami il codice</button></form>
   <div class="ptriga ptc2"><button type="button" class="ptlink" data-va="${iscr?"regpw":"pw"}">${iscr?"Preferisci una password?":"Accedi con la password"}</button></div>`;
  // codice ricevuto
  if(modo=="codice")return `${torna("mail")}<h1>Controlla la posta</h1><p class="ptsub">Abbiamo mandato un codice a <b>${esc(inviatoA)}</b>. Scrivilo qui sotto, oppure apri il link nell'email.</p>
   <form novalidate><label class="ptc"><span>Codice</span><input type="text" name="codice" class="ptcod" inputmode="numeric" autocomplete="one-time-code" maxlength="8" placeholder="······" required></label>${err}<button type="submit" class="ptvai">Entra</button></form>
   <div class="ptriga ptc2 ptdue"><button type="button" class="ptlink" data-di-nuovo>Mandami un nuovo codice</button><button type="button" class="ptlink" data-va="mail">Cambia email</button></div><p class="ptnota">Se non la vedi, guarda nello spam.</p>`;
  // con la password (come prima delle v9.499)
  const testa={pw:["Accedi con la password",""],regpw:["Crea il tuo account",""],dim:["Password dimenticata","Ti mandiamo un link per sceglierne una nuova."],nuova:["Scegli la nuova password","Almeno 8 caratteri."]}[modo];
  const mail=modo!="nuova"?`<label class="ptc"><span>Email</span><input type="email" name="email" autocomplete="email" inputmode="email" placeholder="nome@email.it" required></label>`:"";
  const pw=modo!="dim"?`<label class="ptc"><span>${modo=="nuova"?"Nuova password":"Password"}</span><input type="password" name="pw" minlength="8" placeholder="Almeno 8 caratteri" autocomplete="${modo=="pw"?"current-password":"new-password"}" required><button type="button" class="ptocchio" title="Mostra password">${OCCHIO}</button></label>`:"";
  const sotto=modo=="pw"?`<div class="ptriga"><button type="button" class="ptlink" data-va="dim">Password dimenticata?</button></div>`:"";
  const vai={pw:"Accedi",regpw:"Crea account",dim:"Mandami il link",nuova:"Salva e entra"}[modo];
  const nota=modo=="regpw"?`<p class="ptnota">Ti mandiamo un'email per confermare l'indirizzo.<br>Registrandoti accetti <a href="../legale/" target="_blank" rel="noopener">condizioni e privacy</a>.</p>`:"";
  const indietro=modo=="pw"||modo=="regpw"?torna("mail"):modo=="dim"?torna("pw"):"";
  return `${indietro}<h1>${testa[0]}</h1>${testa[1]?`<p class="ptsub">${testa[1]}</p>`:""}${modo=="regpw"?prova:""}
   <form novalidate>${mail}${pw}${sotto}${err}<button type="submit" class="ptvai">${vai}</button></form>${nota}`;}

 function disegna(msg){if(!el)return;const c=el.querySelector(".ptcard");c.innerHTML=html(msg);
  c.querySelectorAll("[data-va]").forEach(b=>b.onclick=()=>{const m=c.querySelector("input[name=email]");const v=m?m.value:"";modo=b.dataset.va;disegna();
   const n=c.querySelector("input[name=email]");if(n&&v)n.value=v;});                 // v8.20 l'email scritta resta quando si cambia scheda
  const o=c.querySelector(".ptocchio");if(o)o.onclick=()=>{const i=c.querySelector("input[name=pw]");i.type=i.type=="password"?"text":"password";};
  const g=c.querySelector(".ptgoo");if(g)g.onclick=()=>{stat("google");if(window.ebGoogle&&ebGoogle.attivo())return ebGoogle.reindirizza();location.href=API+"/auth/v1/authorize?provider=google&redirect_to="+encodeURIComponent(torna());};
  // v8.92 pulsante ufficiale di Google (35z_google.js): la finestra di Google mostra edgevalor.com e non Supabase
  if(g&&window.ebGoogle)ebGoogle.monta(c,{sel:".ptgoo",tema:"filled_black",errore:m=>disegna(m)});   // v9.499 scuro come il resto (Ya: niente bianco accecante)
  c.querySelectorAll("[data-prov]").forEach(x=>x.onclick=()=>{stat(x.dataset.prov);location.href=API+"/auth/v1/authorize?provider="+x.dataset.prov+"&redirect_to="+encodeURIComponent(torna());});
  const dn=c.querySelector("[data-di-nuovo]");if(dn)dn.onclick=()=>mandaCodice(inviatoA,dn);   // v9.499 nuovo codice (attesa di 60 s tra uno e l'altro)
  const cod=c.querySelector("input[name=codice]");if(cod)cod.oninput=()=>{cod.value=cod.value.replace(/\D/g,"").slice(0,8);};   // solo cifre, anche se incollato con spazi
  const f=c.querySelector("form");if(f)f.onsubmit=e=>{e.preventDefault();invia(f);};
  const p=c.querySelector("input");if(p&&!matchMedia("(max-width:900px)").matches)setTimeout(()=>p.focus(),50);}

 /* --- chiamate a Supabase; ogni risposta d'errore diventa una frase semplice --- */
 async function chiama(perc,corpo,metodo,token){const r=await fetch(API+perc,{method:metodo||"POST",headers:token?Object.assign({Authorization:"Bearer "+token},H):H,body:JSON.stringify(corpo)});
  const j=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(new Error(j.msg||j.error_description||j.message||("HTTP "+r.status)),{st:r.status,cod:j.error_code||j.code||j.error});return j;}
 const frase=e=>{const m=(e.message||"")+" "+(e.cod||"");
  if(e.st==429||/rate/i.test(m))return "Troppe richieste in poco tempo: riprova tra qualche minuto.";
  if(/not.?confirmed/i.test(m))return "Devi ancora confermare l'email: apri il link che ti abbiamo mandato.";
  if(/invalid.*(credentials|grant)|invalid_credentials/i.test(m))return "Email o password non corretti.";
  if(/weak|short|least/i.test(m))return "Password troppo corta: almeno 8 caratteri.";
  if(/same.*password|different/i.test(m))return "Scegli una password diversa da quella di prima.";
  return "Operazione non riuscita (connessione o servizio). Riprova tra poco.";};
 // v8.20 stato dell'email: 'nuova' | 'registrata' | 'temporanea' ('' se il controllo non risponde: si prosegue normalmente)
 async function statoEmail(m){try{const r=await fetch(API+"/rest/v1/rpc/email_stato",{method:"POST",headers:H,body:JSON.stringify({p_email:m})});
  return r.ok?await r.json():"";}catch(e){return "";}}
 // messaggio con collegamenti (data-va cambia scheda tenendo l'email scritta)
 const vaiA=(testo,dove,etichetta)=>`${testo} <button type="button" class="ptlink ptin" data-va="${dove}">${etichetta}</button>`;
 function entra(j){localStorage.setItem("ebSess",JSON.stringify({a:j.access_token,r:j.refresh_token,s:Date.now()+(j.expires_in||3600)*1000}));location.reload();}

 // v9.499 manda il codice di accesso (e il link) all'email; crea l'account se non c'e' (prova Premium come la registrazione)
 async function mandaCodice(mail,bot){
  if(bot){const att=60-Math.round((Date.now()-inviatoT)/1000);if(att>0){bot.textContent="Nuovo codice tra "+att+" s";return;}bot.disabled=true;bot.textContent="Invio…";}
  let inv="";try{inv=localStorage.getItem("ebInvito")||"";}catch(_){}
  try{await chiama("/auth/v1/otp?redirect_to="+encodeURIComponent(torna()),{email:mail,create_user:true,data:inv?{codice_invito:inv}:{}});}
  catch(e){console.warn("[EdgeValor] porta: codice non mandato",e);if(bot){bot.disabled=false;bot.textContent="Mandami un nuovo codice";}disegnaKo(frase(e));return;}
  inviatoA=mail;inviatoT=Date.now();stat("codice");console.log("[EdgeValor] porta: codice mandato");
  if(bot){bot.disabled=false;bot.textContent="Codice mandato";setTimeout(()=>{if(bot.isConnected)bot.textContent="Mandami un nuovo codice";},4000);return;}
  modo="codice";disegna();}
 async function invia(f){const b=f.querySelector(".ptvai"),t=b.textContent,mail=f.email?f.email.value.trim().toLowerCase():"",pw=f.pw?f.pw.value:"";
  if(f.email&&!MAIL.test(mail))return disegnaKo("L'email non sembra valida.");
  if(f.pw&&pw.length<8)return disegnaKo("Password troppo corta: almeno 8 caratteri.");
  b.disabled=true;b.textContent="Un momento…";
  try{
   if(modo=="mail"){const st=await statoEmail(mail);
    if(st=="temporanea"){b.disabled=false;b.textContent=t;return disegnaKo("Le email temporanee non sono accettate: usa la tua email personale.");}
    await mandaCodice(mail);return;}
   if(modo=="codice"){const k=(f.codice.value||"").replace(/\D/g,"");
    if(k.length<6){b.disabled=false;b.textContent=t;return disegnaKo("Il codice ha 6 cifre: controlla l'email.");}
    try{const j=await chiama("/auth/v1/verify",{type:"email",email:inviatoA,token:k});stat(iscr?"registrato_codice":"entrato_codice");console.log("[EdgeValor] porta: entrato con il codice");return entra(j);}
    catch(e){if(e.st==429)throw e;b.disabled=false;b.textContent=t;return disegnaKo("Codice non valido o scaduto: controlla le cifre oppure chiedine uno nuovo.");}}
   if(modo=="pw"){try{const j=await chiama("/auth/v1/token?grant_type=password",{email:mail,password:pw});stat("entrato");return entra(j);}
    catch(e){if(!/invalid/i.test((e.message||"")+" "+(e.cod||"")))throw e;              // credenziali errate: email sconosciuta o password sbagliata?
     const st=await statoEmail(mail);b.disabled=false;b.textContent=t;
     if(st=="nuova")return disegnaKo(vaiA("Questa email non è registrata.","reg","Crea un account"));
     if(st=="registrata")return disegnaKo(vaiA("Password non corretta.","dim","Password dimenticata?")+(GOOGLE?" Se ti sei registrato con Google, usa il pulsante Google.":""));
     throw e;}}
   if(modo=="regpw"){const st=await statoEmail(mail);
    if(st=="temporanea"){b.disabled=false;b.textContent=t;return disegnaKo("Le email temporanee non sono accettate: usa la tua email personale.");}
    if(st=="registrata"){b.disabled=false;b.textContent=t;return disegnaKo(vaiA("Questa email è già registrata.","pw","Accedi")+" "+vaiA("oppure","dim","recupera la password"));}
    let inv="";try{inv=localStorage.getItem("ebInvito")||"";}catch(_){}
    const j=await chiama("/auth/v1/signup?redirect_to="+encodeURIComponent(torna()),{email:mail,password:pw,data:inv?{codice_invito:inv}:{}});
    stat("registrato");if(j.access_token)return entra(j);            // (se la conferma email fosse spenta si entra subito)
    inviatoA=mail;modo="posta";return disegna();}
   if(modo=="dim"){await chiama("/auth/v1/recover?redirect_to="+encodeURIComponent(torna()),{email:mail});stat("recupero");inviatoA=mail;modo="posta";return disegna();}
   if(modo=="nuova"){const s=sess();await chiama("/auth/v1/user",{password:pw},"PUT",s&&s.a);stat("nuova_password");chiudi();return;}
  }catch(e){console.warn("[EdgeValor] porta:",modo,e);b.disabled=false;b.textContent=t;disegnaKo(frase(e),f);}}
 function disegnaKo(m,f){const c=el.querySelector(".ptcard"),v={};c.querySelectorAll("input").forEach(i=>v[i.name]=i.value);disegna(m);
  c.querySelectorAll("input").forEach(i=>{if(v[i.name]!=null)i.value=v[i.name];});}

 function apri(m,msg){if(m)modo=m;document.documentElement.classList.add("senzaccesso");
  if(!el){el=document.createElement("div");el.id="porta";el.setAttribute("role","dialog");el.setAttribute("aria-modal","true");el.setAttribute("aria-label","Accedi a EdgeValor");
   el.innerHTML=`<div class="ptcielo"></div><main class="ptbox"><div class="ptlogo"><svg class="evm" viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="evgp" gradientUnits="userSpaceOnUse" x1="6" y1="6" x2="26" y2="26"><stop offset="0" stop-color="#3ee0cf"/><stop offset="1" stop-color="#5b9bff"/></linearGradient></defs><rect x="1" y="1" width="30" height="30" rx="9" fill="#0b1426" stroke="url(#evgp)" stroke-width="2"/><g fill="none" stroke="url(#evgp)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M14 8.5H7.5V23.5H13"/><path d="M7.5 16H11.5"/><path d="M14 8.5L19 23.5L24.5 8.5"/></g></svg><b>Edge<em>Valor</em></b></div><div class="ptcard"></div>
    <a class="ptsito" href="../">Cos'è EdgeValor?</a>
    <div class="ptlang vfseg" role="group" aria-label="Lingua"><button type="button" data-l="it">IT</button><button type="button" data-l="en">EN</button></div></main>`;document.body.appendChild(el);
   // v9.10 lingua scelta anche prima dell'accesso: chi non legge l'italiano passa all'inglese da qui
   el.querySelectorAll(".ptlang button").forEach(x=>{const on=x.dataset.l==(typeof EB_LANG!="undefined"?EB_LANG:"it");x.classList.toggle("on",on);x.setAttribute("aria-pressed",on);
    x.onclick=()=>{if(on)return;try{localStorage.setItem("ebLang",x.dataset.l);}catch(e){}location.reload();};});}
  disegna(msg);}
 function chiudi(){document.documentElement.classList.remove("senzaccesso");if(el){el.remove();el=null;}}

 window.ebPorta={apri,chiudi};
 // QUANDO SI APRE: nuova password dopo il link di recupero, oppure nessuna sessione valida
 if(rit.tipo=="recovery"&&sess())apri("nuova");
 else if(!sess()){const h=/(^|[?&])reg\b/.test(location.search)||/^#reg$/.test(location.hash);
  apri(h?"reg":"acc",rit.esito=="scaduto"?"Il link è scaduto o è già stato usato: accedi o chiedine uno nuovo.":rit.esito=="errore"?"Accesso non riuscito: riprova.":"");}
 else chiudi();
}catch(e){console.error("[EdgeValor] porta:",e);document.documentElement.classList.remove("senzaccesso");}})();
