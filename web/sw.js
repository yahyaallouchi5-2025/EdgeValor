/* ---------- sw.js - v9.203 SERVICE WORKER DEL TERMINALE: solo NOTIFICHE PUSH (allerte Premium) ----------
   Nessuna copia in memoria delle pagine: il terminale si carica sempre dalla rete come prima.
   Il server (funzione "allerte" su Supabase) manda {titolo, corpo, url, tag}; qui diventa una notifica di sistema
   (iPhone con EdgeValor nella schermata Home, Android, PC). Il tocco apre (o riporta davanti) il terminale. */
self.addEventListener("install",()=>self.skipWaiting());
self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));
self.addEventListener("push",e=>{let d={};
 try{d=e.data?e.data.json():{};}catch(_){d={titolo:"EdgeValor",corpo:e.data?e.data.text():""};}
 // v9.218 (Ya: "mi va bene anche un 1, 2, 3 sull'app") numero degli avvisi non letti sull'icona dell'app (iPhone con
 //   EdgeValor nella schermata Home, Android, PC). Il server manda "n"; il terminale lo azzera quando li leggi.
 const badge=d.n>0&&self.navigator&&self.navigator.setAppBadge?self.navigator.setAppBadge(d.n).catch(()=>{}):Promise.resolve();
 e.waitUntil(Promise.all([badge,self.registration.showNotification(d.titolo||"EdgeValor",{body:d.corpo||"",icon:"/icona-192.png",badge:"/favicon-48.png",
  tag:d.tag||undefined,data:{url:d.url||"/terminale/"}})]));});
self.addEventListener("notificationclick",e=>{e.notification.close();const u=(e.notification.data&&e.notification.data.url)||"/terminale/";
 e.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(l=>{
  for(const c of l)if(c.url.includes("/terminale/")&&"focus" in c){if(c.postMessage)c.postMessage({eb:u.includes("#agente")?"agente":"notifiche"});return c.focus();}
  return self.clients.openWindow(u);}));});
