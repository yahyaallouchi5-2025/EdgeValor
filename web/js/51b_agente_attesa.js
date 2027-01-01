/* ---------- 51b_agente_attesa.js - v9.760 ESCI MENTRE L'AGENTE PENSA: la risposta ti raggiunge ----------
   PERCHE'  Ya, 1/1/2027: "chiedo una domanda all'agente, esco (background), app aperta o chiusa: mi deve arrivare una risposta con notifica".
   COME     il telefono ferma l'app quando va in secondo piano. Ogni domanda riceve un codice casuale; qui, su questo dispositivo, restano la domanda e la chat finche' la risposta non e' stata letta.
            ESCI   -> un avviso al server (agente-lettore, attesa.ts): finisce la risposta e manda la notifica (stesse iscrizioni degli alert, Premium).
            TORNI  -> la chat riprende la domanda con lo stesso codice: se il server ha gia' scritto, la risposta arriva subito e da li' si cancella. Se l'app era stata chiusa, la chat torna com'era.
            RESTI  -> nessuna notifica e niente sul server.
   DATI     localStorage "ebAgenteAttesa": {id, q, testo, chat, t, u:uscito, fatta}. Si cancella appena la risposta e' letta, al massimo dopo 24 ore.
   USO      ebAttesa.inizia/fine/annulla li chiama web/agente/5_volto.js; il codice della domanda lo aggiunge ebAgenteAvanzate (51_agente.js).
   DEBUG    (F12) ebAttesa.stato() */
window.ebAttesa=(function(){
 // 1/1/2027: tabella creata e server pronto. Si accende PRIMA SOLO PER IL FONDATORE (regola di Ya: le funzioni nuove si provano sul suo profilo); dopo la prova sul telefono vero -> const NOTIFICA=()=>true
 const NOTIFICA=()=>document.documentElement.classList.contains("eb-admin"),
  K="ebAgenteAttesa",SRV="https://cwwmqujccwzmqougtedh.supabase.co/functions/v1/agente-lettore";let A=null,TK="",uscito=false,ISCR=null;const SV=[];
 const leggi=()=>{try{const v=JSON.parse(localStorage.getItem(K));return v&&v.id&&v.q&&Date.now()-v.t<864e5?v:null;}catch(e){return null;}},scrivi=v=>{try{v?localStorage.setItem(K,JSON.stringify(v)):localStorage.removeItem(K);}catch(e){try{localStorage.setItem(K,JSON.stringify(Object.assign({},v,{chat:""})));}catch(_){}}};
 const codice=()=>{try{return crypto.randomUUID();}catch(e){return "10000000-1000-4000-8000-100000000000".replace(/[018]/g,c=>(+c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>+c/4).toString(16));}};
 // sendBeacon parte anche mentre l'app si chiude; non porta intestazioni, quindi l'accesso sta nel corpo (HTTPS, come sempre)
 function avvisa(o){if(!TK)return;const t=JSON.stringify(Object.assign({tk:TK,l:typeof EB_LANG!="undefined"&&EB_LANG=="en"?"en":"it"},o));try{if(navigator.sendBeacon&&navigator.sendBeacon(SRV,new Blob([t],{type:"text/plain"})))return;}catch(e){}try{fetch(SRV,{method:"POST",keepalive:true,headers:{"Content-Type":"text/plain"},body:t}).catch(()=>{});}catch(e){}}
 const accesso=()=>{try{window.ebAccount&&ebAccount.token&&ebAccount.token().then(t=>{if(t)TK=t;}).catch(()=>{});}catch(e){}};
 const iscritto=()=>{try{if("serviceWorker" in navigator&&"PushManager" in window)navigator.serviceWorker.ready.then(r=>r.pushManager.getSubscription()).then(x=>{ISCR=!!x;}).catch(()=>{});}catch(e){}};
 const esce=()=>{if(!A||A.fatta||uscito)return;uscito=true;A.u=1;scrivi(A);avvisa({uscito:A.id});console.info("[EdgeValor] agente: uscito durante la risposta, la finisce il server");};
 const torna=()=>{SV.splice(0).forEach(f=>f());if(!A||!uscito)return;avvisa(A.fatta?{tornato:A.id,chiudi:1}:{tornato:A.id});if(A.fatta){A=null;scrivi(null);}};
 document.addEventListener("visibilitychange",()=>document.hidden?esce():torna());addEventListener("pagehide",esce);
 const apri=()=>{try{window.ebAgenteApri&&ebAgenteApri();}catch(e){}};
 if("serviceWorker" in navigator)navigator.serviceWorker.addEventListener("message",e=>{if(e.data&&e.data.eb=="agente")apri();});
 // al ritorno: dalla notifica sempre; riaprendo l'app da soli solo se la domanda e' di meno di due ore fa
 (async()=>{const p=leggi(),h=location.hash=="#agente";if(h)try{history.replaceState(null,"",location.pathname+location.search);}catch(e){}if(!h&&!(p&&Date.now()-p.t<72e5))return;
  for(let i=0;i<40;i++){if(window.ebAgenteApri&&window.ebAccount&&ebAccount.token&&await ebAccount.token().catch(()=>""))break;await new Promise(s=>setTimeout(s,300));}apri();})();
 return {
  inizia(q,testo,chat,id){uscito=false;A={id:id||codice(),q,testo,chat:chat||"",t:Date.now()};scrivi(A);accesso();iscritto();if(document.hidden)setTimeout(esce,0);return A.id;},
  // la risposta c'e': chi e' ancora qui non lascia traccia; se l'app e' in secondo piano la chat resta pronta sul dispositivo fino al ritorno
  fine(chat){if(!A)return;if(document.hidden){A.fatta=1;A.chat=chat||"";scrivi(A);return;}if(uscito)avvisa({tornato:A.id,chiudi:1});A=null;scrivi(null);},
  annulla(){if(A&&uscito)avvisa({tornato:A.id,chiudi:1});A=null;scrivi(null);},
  // la chat ha mostrato una risposta gia' completa: via dal dispositivo e dal server
  chiudi(id){scrivi(null);try{ebAccount.token().then(t=>{if(!t)return;TK=t;avvisa({tornato:id,chiudi:1});}).catch(()=>{});}catch(e){}},
  pendente:()=>A?null:leggi(),
  id:()=>A&&!A.fatta?A.id:"",
  uscito:()=>uscito,
  visibile:()=>document.hidden?new Promise(s=>SV.push(s)):Promise.resolve(),
  // "attivo" = le notifiche arrivano su questo dispositivo; "proponi" = si possono accendere; "" = non adesso
  avviso(){try{if(!NOTIFICA())return "";if(typeof EB_PREMIUM=="undefined"||!EB_PREMIUM||!("serviceWorker" in navigator)||!("PushManager" in window)||!("Notification" in window))return "";const puo=window.ebAllerte&&ebAllerte.iscrivi?"proponi":"";
   // il permesso da solo non basta: senza un'iscrizione viva su questo dispositivo la notifica non arriva, quindi non la si promette
   return Notification.permission=="granted"?(ISCR===false?puo:ISCR?"attivo":""):Notification.permission=="default"?puo:"";}catch(e){return "";}},
  stato:()=>({adesso:A&&{id:A.id,u:A.u,fatta:A.fatta},salvata:!!leggi(),uscito,accesso:!!TK})};
})();
