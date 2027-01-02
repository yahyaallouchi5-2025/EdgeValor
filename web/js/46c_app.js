/* ---------- v9.239 TUTORIAL "INSTALLA L'APP" (Ya, 05/12/2026: anteprima approvata) ----------
   v9.605 quattro linguette (iPhone, Android, Mac, Windows), vedi sotto "UNA SOLA FINESTRA PER TUTTI". Nata come
   finestra con due linguette iPhone / Android: i passi per mettere EdgeValor nella schermata Home e accendere le
   notifiche (su iPhone: Impostazioni › Notifiche › EdgeValor con Schermata di blocco, Centro notifiche, Banner).
   Si apre da: pannello Notifiche ("Installa l'app sul telefono"), interruttore delle notifiche push quando su iPhone
   EdgeValor non e' ancora nella Home, link ?app=1. Su Android, se Chrome lo permette, c'e' anche "Installa ora"
   (evento beforeinstallprompt). Gia' aperto come app (display-mode standalone): il pulsante nel pannello non compare.
   DEBUG (F12): ebApp.apri("android") */
(function(){try{
 const T_=x=>typeof T=="function"?T(x):x;
 let invito=null;                                    // evento beforeinstallprompt di Chrome (Android/PC), se arriva
 addEventListener("beforeinstallprompt",e=>{e.preventDefault();invito=e;});
 addEventListener("appinstalled",()=>{invito=null;});
 const app=()=>matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
 const android=()=>/Android/i.test(navigator.userAgent);
 const S=d=>`<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
 const ICO={cond:S('<path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 11v9h14v-9"/>'),piu:S('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/>'),
  tel:S('<rect x="6" y="3" width="12" height="18" rx="3"/><path d="M10 18h4"/>'),camp:S('<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>'),
  menu:S('<circle cx="12" cy="5.5" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="12" cy="18.5" r="1.3"/>'),
  scar:S('<path d="M12 4v11M8 11l4 4 4-4"/><path d="M5 19h14"/>'),ing:S('<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/>')};
 const PASSI={
  ios:[[ICO.cond,"Tocca Condividi","In basso in Safari"],[ICO.piu,"Aggiungi alla schermata Home","Scorri l'elenco e tocca la voce"],
       [ICO.tel,"Apri EdgeValor dalla Home","Poi attiva le notifiche negli alert"],[ICO.camp,"Impostazioni › Notifiche › EdgeValor","Attiva queste tre voci:"]],
  android:[[ICO.menu,"Tocca il menu ⋮","In alto a destra in Chrome"],[ICO.scar,"Installa app","Oppure «Aggiungi a schermata Home»"],
       [ICO.tel,"Apri EdgeValor dalla Home","Poi attiva le notifiche negli alert"],[ICO.ing,"Impostazioni › App › EdgeValor › Notifiche","Attiva le notifiche e consenti i popup"]]};
 const IOS3=["Schermata di blocco","Centro notifiche","Banner"];
 let W=null;
 // ---------- v9.605 UNA SOLA FINESTRA PER TUTTI (Ya, 25/12/2026: "potevi unificare iPhone, Android, Mac e Windows...
 //   installazione con 2 clic al volo, l'utente trova sempre comodita'") ----------
 //   Quattro linguette, si apre su quella del dispositivo in uso. Per ogni linguetta mostra() sceglie la strada piu' corta:
 //     1) dispositivo in uso, il browser permette l'installazione: solo il pulsante "Installa" (beforeinstallprompt);
 //     2) dispositivo in uso, senza quel permesso (iPhone, Safari su Mac): i passi, con il disegno;
 //     3) dal computer verso il telefono: codice QR da inquadrare;
 //     4) dal telefono verso il computer: "Invia il link" (condivisione del telefono, es. AirDrop) o copia del link.
 //   Si ritrova sempre: pulsante in testata su PC (#appapri copiato in 03d_testata.js), voce nel Profilo su telefono.
 //   installa() = clic su quella voce: se si puo' chiede subito conferma al browser (2 clic in tutto), se no apre la finestra.
 const UA=navigator.userAgent,ipad=()=>/Macintosh/.test(UA)&&navigator.maxTouchPoints>1;       // l'iPad si presenta come Mac
 const qui=()=>/iP(hone|ad|od)/.test(UA)||ipad()?"ios":android()?"android":/Macintosh/.test(UA)?"mac":"win";
 const tel=s=>s=="ios"||s=="android",safari=()=>/Safari\//.test(UA)&&!/Chrome|Chromium|Edg\/|CriOS|FxiOS/.test(UA);
 const LINK="https://edgevalor.com/terminale/?app=1",NOMI={ios:"iPhone",android:"Android",mac:"Mac",win:"Windows"};
 const QR=`<svg class="apqr" viewBox="-2 -2 33 33" role="img" aria-label="${T_("Codice QR per aprire EdgeValor sul telefono")}"><rect x="-2" y="-2" width="33" height="33" rx="2" fill="#fff"/><path fill="#0b0d11" d="M0 0h1v1h-1zM1 0h1v1h-1zM2 0h1v1h-1zM3 0h1v1h-1zM4 0h1v1h-1zM5 0h1v1h-1zM6 0h1v1h-1zM9 0h1v1h-1zM10 0h1v1h-1zM11 0h1v1h-1zM12 0h1v1h-1zM13 0h1v1h-1zM14 0h1v1h-1zM19 0h1v1h-1zM20 0h1v1h-1zM22 0h1v1h-1zM23 0h1v1h-1zM24 0h1v1h-1zM25 0h1v1h-1zM26 0h1v1h-1zM27 0h1v1h-1zM28 0h1v1h-1zM0 1h1v1h-1zM6 1h1v1h-1zM9 1h1v1h-1zM10 1h1v1h-1zM14 1h1v1h-1zM15 1h1v1h-1zM20 1h1v1h-1zM22 1h1v1h-1zM28 1h1v1h-1zM0 2h1v1h-1zM2 2h1v1h-1zM3 2h1v1h-1zM4 2h1v1h-1zM6 2h1v1h-1zM8 2h1v1h-1zM9 2h1v1h-1zM10 2h1v1h-1zM12 2h1v1h-1zM14 2h1v1h-1zM15 2h1v1h-1zM18 2h1v1h-1zM19 2h1v1h-1zM20 2h1v1h-1zM22 2h1v1h-1zM24 2h1v1h-1zM25 2h1v1h-1zM26 2h1v1h-1zM28 2h1v1h-1zM0 3h1v1h-1zM2 3h1v1h-1zM3 3h1v1h-1zM4 3h1v1h-1zM6 3h1v1h-1zM8 3h1v1h-1zM10 3h1v1h-1zM12 3h1v1h-1zM13 3h1v1h-1zM15 3h1v1h-1zM16 3h1v1h-1zM17 3h1v1h-1zM19 3h1v1h-1zM22 3h1v1h-1zM24 3h1v1h-1zM25 3h1v1h-1zM26 3h1v1h-1zM28 3h1v1h-1zM0 4h1v1h-1zM2 4h1v1h-1zM3 4h1v1h-1zM4 4h1v1h-1zM6 4h1v1h-1zM8 4h1v1h-1zM9 4h1v1h-1zM12 4h1v1h-1zM14 4h1v1h-1zM16 4h1v1h-1zM18 4h1v1h-1zM19 4h1v1h-1zM22 4h1v1h-1zM24 4h1v1h-1zM25 4h1v1h-1zM26 4h1v1h-1zM28 4h1v1h-1zM0 5h1v1h-1zM6 5h1v1h-1zM8 5h1v1h-1zM11 5h1v1h-1zM15 5h1v1h-1zM20 5h1v1h-1zM22 5h1v1h-1zM28 5h1v1h-1zM0 6h1v1h-1zM1 6h1v1h-1zM2 6h1v1h-1zM3 6h1v1h-1zM4 6h1v1h-1zM5 6h1v1h-1zM6 6h1v1h-1zM8 6h1v1h-1zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h1v1h-1zM16 6h1v1h-1zM18 6h1v1h-1zM20 6h1v1h-1zM22 6h1v1h-1zM23 6h1v1h-1zM24 6h1v1h-1zM25 6h1v1h-1zM26 6h1v1h-1zM27 6h1v1h-1zM28 6h1v1h-1zM8 7h1v1h-1zM10 7h1v1h-1zM11 7h1v1h-1zM14 7h1v1h-1zM15 7h1v1h-1zM20 7h1v1h-1zM0 8h1v1h-1zM2 8h1v1h-1zM3 8h1v1h-1zM4 8h1v1h-1zM5 8h1v1h-1zM6 8h1v1h-1zM10 8h1v1h-1zM12 8h1v1h-1zM15 8h1v1h-1zM16 8h1v1h-1zM17 8h1v1h-1zM19 8h1v1h-1zM22 8h1v1h-1zM23 8h1v1h-1zM24 8h1v1h-1zM25 8h1v1h-1zM26 8h1v1h-1zM5 9h1v1h-1zM9 9h1v1h-1zM10 9h1v1h-1zM11 9h1v1h-1zM13 9h1v1h-1zM16 9h1v1h-1zM19 9h1v1h-1zM20 9h1v1h-1zM22 9h1v1h-1zM23 9h1v1h-1zM24 9h1v1h-1zM28 9h1v1h-1zM0 10h1v1h-1zM4 10h1v1h-1zM5 10h1v1h-1zM6 10h1v1h-1zM7 10h1v1h-1zM8 10h1v1h-1zM9 10h1v1h-1zM10 10h1v1h-1zM12 10h1v1h-1zM13 10h1v1h-1zM14 10h1v1h-1zM15 10h1v1h-1zM16 10h1v1h-1zM17 10h1v1h-1zM18 10h1v1h-1zM20 10h1v1h-1zM23 10h1v1h-1zM24 10h1v1h-1zM2 11h1v1h-1zM4 11h1v1h-1zM5 11h1v1h-1zM8 11h1v1h-1zM13 11h1v1h-1zM15 11h1v1h-1zM18 11h1v1h-1zM19 11h1v1h-1zM20 11h1v1h-1zM21 11h1v1h-1zM22 11h1v1h-1zM23 11h1v1h-1zM24 11h1v1h-1zM25 11h1v1h-1zM27 11h1v1h-1zM0 12h1v1h-1zM1 12h1v1h-1zM3 12h1v1h-1zM4 12h1v1h-1zM5 12h1v1h-1zM6 12h1v1h-1zM7 12h1v1h-1zM8 12h1v1h-1zM11 12h1v1h-1zM14 12h1v1h-1zM15 12h1v1h-1zM17 12h1v1h-1zM19 12h1v1h-1zM25 12h1v1h-1zM26 12h1v1h-1zM5 13h1v1h-1zM7 13h1v1h-1zM8 13h1v1h-1zM11 13h1v1h-1zM12 13h1v1h-1zM16 13h1v1h-1zM17 13h1v1h-1zM18 13h1v1h-1zM19 13h1v1h-1zM20 13h1v1h-1zM21 13h1v1h-1zM22 13h1v1h-1zM23 13h1v1h-1zM24 13h1v1h-1zM28 13h1v1h-1zM0 14h1v1h-1zM1 14h1v1h-1zM2 14h1v1h-1zM4 14h1v1h-1zM6 14h1v1h-1zM7 14h1v1h-1zM9 14h1v1h-1zM11 14h1v1h-1zM12 14h1v1h-1zM15 14h1v1h-1zM16 14h1v1h-1zM20 14h1v1h-1zM21 14h1v1h-1zM23 14h1v1h-1zM25 14h1v1h-1zM26 14h1v1h-1zM0 15h1v1h-1zM2 15h1v1h-1zM4 15h1v1h-1zM9 15h1v1h-1zM14 15h1v1h-1zM16 15h1v1h-1zM19 15h1v1h-1zM23 15h1v1h-1zM24 15h1v1h-1zM27 15h1v1h-1zM0 16h1v1h-1zM1 16h1v1h-1zM2 16h1v1h-1zM3 16h1v1h-1zM5 16h1v1h-1zM6 16h1v1h-1zM8 16h1v1h-1zM9 16h1v1h-1zM11 16h1v1h-1zM12 16h1v1h-1zM16 16h1v1h-1zM17 16h1v1h-1zM25 16h1v1h-1zM26 16h1v1h-1zM0 17h1v1h-1zM3 17h1v1h-1zM5 17h1v1h-1zM7 17h1v1h-1zM9 17h1v1h-1zM10 17h1v1h-1zM13 17h1v1h-1zM14 17h1v1h-1zM17 17h1v1h-1zM18 17h1v1h-1zM19 17h1v1h-1zM20 17h1v1h-1zM21 17h1v1h-1zM22 17h1v1h-1zM23 17h1v1h-1zM24 17h1v1h-1zM26 17h1v1h-1zM28 17h1v1h-1zM0 18h1v1h-1zM3 18h1v1h-1zM4 18h1v1h-1zM6 18h1v1h-1zM7 18h1v1h-1zM10 18h1v1h-1zM13 18h1v1h-1zM14 18h1v1h-1zM15 18h1v1h-1zM16 18h1v1h-1zM18 18h1v1h-1zM22 18h1v1h-1zM24 18h1v1h-1zM26 18h1v1h-1zM0 19h1v1h-1zM2 19h1v1h-1zM4 19h1v1h-1zM7 19h1v1h-1zM11 19h1v1h-1zM12 19h1v1h-1zM13 19h1v1h-1zM16 19h1v1h-1zM19 19h1v1h-1zM20 19h1v1h-1zM21 19h1v1h-1zM23 19h1v1h-1zM24 19h1v1h-1zM27 19h1v1h-1zM0 20h1v1h-1zM4 20h1v1h-1zM6 20h1v1h-1zM7 20h1v1h-1zM8 20h1v1h-1zM10 20h1v1h-1zM12 20h1v1h-1zM14 20h1v1h-1zM17 20h1v1h-1zM19 20h1v1h-1zM20 20h1v1h-1zM21 20h1v1h-1zM22 20h1v1h-1zM23 20h1v1h-1zM24 20h1v1h-1zM26 20h1v1h-1zM27 20h1v1h-1zM28 20h1v1h-1zM8 21h1v1h-1zM9 21h1v1h-1zM10 21h1v1h-1zM11 21h1v1h-1zM17 21h1v1h-1zM18 21h1v1h-1zM20 21h1v1h-1zM24 21h1v1h-1zM25 21h1v1h-1zM26 21h1v1h-1zM27 21h1v1h-1zM28 21h1v1h-1zM0 22h1v1h-1zM1 22h1v1h-1zM2 22h1v1h-1zM3 22h1v1h-1zM4 22h1v1h-1zM5 22h1v1h-1zM6 22h1v1h-1zM11 22h1v1h-1zM12 22h1v1h-1zM15 22h1v1h-1zM16 22h1v1h-1zM17 22h1v1h-1zM19 22h1v1h-1zM20 22h1v1h-1zM22 22h1v1h-1zM24 22h1v1h-1zM25 22h1v1h-1zM26 22h1v1h-1zM0 23h1v1h-1zM6 23h1v1h-1zM8 23h1v1h-1zM9 23h1v1h-1zM10 23h1v1h-1zM11 23h1v1h-1zM12 23h1v1h-1zM14 23h1v1h-1zM15 23h1v1h-1zM16 23h1v1h-1zM18 23h1v1h-1zM20 23h1v1h-1zM24 23h1v1h-1zM27 23h1v1h-1zM28 23h1v1h-1zM0 24h1v1h-1zM2 24h1v1h-1zM3 24h1v1h-1zM4 24h1v1h-1zM6 24h1v1h-1zM8 24h1v1h-1zM9 24h1v1h-1zM10 24h1v1h-1zM11 24h1v1h-1zM15 24h1v1h-1zM17 24h1v1h-1zM20 24h1v1h-1zM21 24h1v1h-1zM22 24h1v1h-1zM23 24h1v1h-1zM24 24h1v1h-1zM26 24h1v1h-1zM0 25h1v1h-1zM2 25h1v1h-1zM3 25h1v1h-1zM4 25h1v1h-1zM6 25h1v1h-1zM8 25h1v1h-1zM10 25h1v1h-1zM12 25h1v1h-1zM14 25h1v1h-1zM16 25h1v1h-1zM18 25h1v1h-1zM20 25h1v1h-1zM25 25h1v1h-1zM26 25h1v1h-1zM27 25h1v1h-1zM28 25h1v1h-1zM0 26h1v1h-1zM2 26h1v1h-1zM3 26h1v1h-1zM4 26h1v1h-1zM6 26h1v1h-1zM8 26h1v1h-1zM14 26h1v1h-1zM15 26h1v1h-1zM18 26h1v1h-1zM21 26h1v1h-1zM22 26h1v1h-1zM23 26h1v1h-1zM24 26h1v1h-1zM25 26h1v1h-1zM26 26h1v1h-1zM27 26h1v1h-1zM0 27h1v1h-1zM6 27h1v1h-1zM9 27h1v1h-1zM10 27h1v1h-1zM11 27h1v1h-1zM15 27h1v1h-1zM16 27h1v1h-1zM19 27h1v1h-1zM20 27h1v1h-1zM22 27h1v1h-1zM23 27h1v1h-1zM24 27h1v1h-1zM25 27h1v1h-1zM27 27h1v1h-1zM0 28h1v1h-1zM1 28h1v1h-1zM2 28h1v1h-1zM3 28h1v1h-1zM4 28h1v1h-1zM5 28h1v1h-1zM6 28h1v1h-1zM8 28h1v1h-1zM9 28h1v1h-1zM11 28h1v1h-1zM12 28h1v1h-1zM13 28h1v1h-1zM14 28h1v1h-1zM17 28h1v1h-1zM19 28h1v1h-1zM22 28h1v1h-1zM23 28h1v1h-1zM24 28h1v1h-1zM26 28h1v1h-1z"/></svg>`;
 const DOCK=`<svg class="apill" viewBox="0 0 300 100" aria-hidden="true"><rect class="pc-barra" x="8" y="8" width="284" height="16" rx="5"/>
  <text x="20" y="19.5" class="pc-t f">Safari</text><rect class="pc-voce" x="56" y="9.5" width="30" height="13" rx="4"/><text x="62" y="19.5" class="pc-t">File</text>
  <g class="pc-menu"><rect x="56" y="26" width="118" height="38" rx="6"/><rect class="pc-riga" x="64" y="33" width="60" height="4" rx="2"/><rect class="pc-voce" x="60" y="43" width="110" height="16" rx="4"/><text x="66" y="54.5" class="pc-t">${T_("Aggiungi al Dock")}…</text></g>
  <rect class="pc-dock" x="90" y="72" width="120" height="22" rx="8"/>${[98,120,142].map(x=>`<rect class="pc-ic" x="${x}" y="76" width="14" height="14" rx="4"/>`).join("")}
  <g class="pc-ev"><rect x="184" y="75" width="16" height="16" rx="4.5"/><text x="192" y="86.5">EV</text></g></svg>`;
 PASSI.mac=[[S('<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><path d="M3.5 9.5h17M7 7.3h3"/>'),"Menu File, in alto","Nella barra di Safari"],[ICO.piu,"Aggiungi al Dock","Scegli la voce e conferma"]];
 PASSI.win=[[ICO.menu,"Apri il menu del browser","I tre puntini in alto a destra"],[ICO.scar,"Installa EdgeValor","Scegli la voce e conferma"]];
 // ---------- v9.623 INSTALLAZIONE SU MISURA DEL BROWSER (Ya, 25/12/2026: "quando uno lo installa il suo browser e'
 //   riconosciuto e lo trasforma in app"; sul suo Mac l'app creata da Chrome non partiva piu' dopo aver tolto Chrome).
 //   browser() riconosce il programma in uso; passiMiei() da' i passi giusti per quel programma su quel dispositivo;
 //   legame() dice, solo quando serve, da quale programma dipendera' l'app (se lo si toglie, l'app non si apre piu').
 //   Programmi di sistema che non si tolgono (Safari su Mac e iPhone, Edge su Windows, Chrome su Android): nessun avviso.
 //   DEBUG: console "[EdgeValor] installa app: finestra" con dispositivo, browser e strada scelta.
 const browser=()=>/FBAN|FBAV|Instagram|TikTok|Telegram|Line\//i.test(UA)?"interno":/EdgiOS|Edg\/|EdgA\//.test(UA)?"edge":/OPR\/|OPiOS|Opera/.test(UA)?"opera"
   :/SamsungBrowser/.test(UA)?"samsung":/FxiOS|Firefox\//.test(UA)?"firefox":/CriOS|Chrome\/|Chromium/.test(UA)?"chrome":/Safari\//.test(UA)?"safari":"altro";
 const tn=(t,n)=>T_(t).replace("#",n);                 // testo con il nome del programma al posto di #
 const NOMEB={edge:"Microsoft Edge",opera:"Opera",samsung:"Samsung Internet",firefox:"Firefox",chrome:"Chrome",safari:"Safari"};
 // il programma da cui dipendera' l'app, o "" se e' un programma di sistema (non si puo' togliere)
 const legame=s=>{const b=browser();if(!NOMEB[b])return "";
  if(b=="safari"||(s=="win"&&b=="edge")||(s=="android"&&b=="chrome")||s=="ios")return "";return NOMEB[b];};
 const NOTA=s=>{const n=legame(s);return n?`<p class="apnota">${T_("L'app si apre con #: se lo disinstalli non parte più.").replace("#",n)}${s=="mac"?" "+T_("Senza questo legame: apri EdgeValor in Safari e scegli File › Aggiungi al Dock."):""}</p>`:"";};
 // passi per il dispositivo in uso quando il browser non offre l'installazione con un clic
 function passiMiei(s){const b=browser();
  if(b=="interno")return {ill:"",righe:[[ICO.menu,"Apri il menu ··· di questa pagina","In alto o in basso a destra"],[ICO.cond,s=="ios"?"Scegli «Apri in Safari»":"Scegli «Apri nel browser»","Poi premi di nuovo «Installa l'app»"]]};
  // v9.836 iPhone con iOS 26: Condividi sta dentro i tre puntini, a destra dell'indirizzo. iPad: Condividi e' in alto a destra, mai in basso
  const v=+((/Version\/(\d+)/.exec(UA)||[])[1]||0),pad=/iPad/.test(UA)||ipad();
  if(s=="ios"&&b=="safari"&&pad)return {ill:"",righe:[[ICO.cond,"Tocca Condividi","In alto a destra in Safari"]].concat(PASSI.ios.slice(1,3))};
  if(s=="ios"&&b=="safari"&&v>=26)return {ill:"",righe:[[ICO.menu,"Tocca i tre puntini ···","Accanto all'indirizzo, in basso a destra"],[ICO.cond,"Condividi › Aggiungi alla schermata Home","Lascia acceso «Apri come app web»"],PASSI.ios[2]]};
  if(s=="ios")return {ill:ILL.app,righe:b=="safari"?PASSI.ios.slice(0,3):[[ICO.cond,"Tocca Condividi",tn("Nella barra dell'indirizzo di #",NOMEB[b]||T_("questo browser"))]].concat(PASSI.ios.slice(1,3))};
  if(s=="android")return {ill:"",righe:b=="samsung"?[[ICO.menu,"Tocca il menu ☰","In basso a destra in Samsung Internet"],[ICO.piu,"Aggiungi pagina a › Schermata Home","Conferma con «Aggiungi»"],PASSI.android[2]]
    :b=="firefox"?[[ICO.menu,"Tocca il menu ⋮","In alto o in basso a destra in Firefox"],[ICO.scar,"Installa","Oppure «Aggiungi a schermata Home»"],PASSI.android[2]]
    :b=="chrome"?PASSI.android.slice(0,3):[[ICO.menu,"Tocca il menu ⋮",tn("Nel menu di #",NOMEB[b]||T_("questo browser"))],PASSI.android[1],PASSI.android[2]]};
  // computer
  // v9.836 Firefox su Windows crea le app dalla versione 143 (Mozilla: icona delle app web nella barra dell'indirizzo); su Mac ancora no
  const ff=+((/Firefox\/(\d+)/.exec(UA)||[])[1]||0);
  if(b=="firefox"&&s=="win"&&ff>=143)return {ill:"",righe:[[ICO.scar,"Premi l'icona delle app web","Nella barra dell'indirizzo di Firefox, a destra"],[ICO.tel,"Aggiungi alla barra delle applicazioni","EdgeValor si apre in una finestra sua"]]};
  if(b=="firefox")return {ill:"",fermo:true,righe:[[ICO.scar,"Firefox non crea app dai siti",tn("Apri EdgeValor con #, già presente sul tuo computer",s=="mac"?"Safari":"Microsoft Edge")],[ICO.cond,"Copia il link e aprilo lì","Poi premi «Installa l'app» in alto"]]};
  if(s=="mac"&&b=="safari")return {ill:DOCK,righe:PASSI.mac};
  if(b=="edge")return {ill:"",righe:[[ICO.menu,"Apri il menu ···","In alto a destra in Microsoft Edge"],[ICO.scar,"Altri strumenti › App › Installa questo sito come app","Scegli la voce e conferma"]]};
  if(b=="chrome")return {ill:"",righe:[[ICO.menu,"Apri il menu ⋮","In alto a destra in Chrome"],[ICO.scar,"Trasmetti, salva e condividi › Installa EdgeValor","Scegli la voce e conferma"]]};
  return {ill:"",righe:PASSI.win};}
 // simboli dei dispositivi, stesso tratto delle altre icone del terminale (telefono con tacca, telefono con foro, portatile, monitor)
 const DISP={ios:S('<rect x="6.5" y="2.5" width="11" height="19" rx="2.8"/><path d="M10.3 2.8v.7a.8.8 0 0 0 .8.8h1.8a.8.8 0 0 0 .8-.8v-.7M10.5 18.8h3"/>'),
  android:S('<rect x="6.5" y="2.5" width="11" height="19" rx="2"/><circle cx="12" cy="5.4" r=".7"/><path d="M9.5 18.8h5"/>'),
  mac:S('<rect x="4.5" y="5" width="15" height="10.5" rx="1.6"/><path d="M2 19h20M10 19c0-.8.6-1.2 1.2-1.2h1.6c.6 0 1.2.4 1.2 1.2"/>'),
  win:S('<rect x="3" y="4" width="18" height="12.5" rx="1.6"/><path d="M12 16.5V20M8 20h8"/>')};
 const righe=L=>L.map(([i,t,d])=>`<div class="appa"><span class="apn">${i}</span><span><b>${T_(t)}</b><small>${T_(d)}</small></span></div>`).join("");
 const TESTA=`<h3 id="apt">${T_("Installa EdgeValor")}</h3><p class="apsub">${T_("Telefono e computer, con lo stesso account.")}</p>`;
 const SEG=`<div class="apseg ap4" role="tablist">${Object.keys(NOMI).map(k=>`<button type="button" role="tab" data-s="${k}">${DISP[k]}<span>${NOMI[k]}</span></button>`).join("")}</div><div class="appas"></div>`;
 async function chiedi(){const x=invito;if(!x)return false;invito=null;let ok=false;
  try{x.prompt();ok=(await x.userChoice).outcome=="accepted";}catch(e){console.warn("[EdgeValor] installa app:",e);}
  console.log("[EdgeValor] installa app:",qui(),ok?"installata":"rimandata");if(ok)segna();voce();return ok;}
 function linguette(C,fine){const io=qui(),corpo=C.querySelector(".appas");
  const mostra=s=>{C.querySelectorAll(".apseg button").forEach(b=>{const on=b.dataset.s==s;b.classList.toggle("on",on);b.setAttribute("aria-selected",on);});
   const mio=s==io;
   if(mio&&app())corpo.innerHTML=`<p class="apfatto">${T_("È già installata su questo dispositivo.")}</p>`;
   else if(mio&&invito)corpo.innerHTML=`<div class="apuno"><img src="/icona-192.png" width="64" height="64" alt=""><p>${T_("Un clic e trovi EdgeValor tra le tue app.")}</p></div><button type="button" class="apora" data-inst>${T_("Installa")}</button>${NOTA(s)}`;
   else if(mio){const m=passiMiei(s);   // v9.623 passi del browser in uso
    corpo.innerHTML=m.ill+righe(m.righe)+(m.fermo?`<button type="button" class="apora" data-copia>${T_("Copia il link")}</button><p class="apesito" aria-live="polite"></p>`:NOTA(s));}
   else if(tel(s)&&!tel(io))corpo.innerHTML=`<div class="apqrw">${QR}<div><b>${T_("Inquadra con la fotocamera")}</b><small>${T_("EdgeValor si apre sul telefono, già sui passi giusti.")}</small></div></div>`;
   else if(!tel(s)&&tel(io))corpo.innerHTML=righe([[ICO.cond,"Invia il link al computer","Lo apri lì e premi «Installa l'app» in alto"]])+`<button type="button" class="apora" data-invia>${T_("Invia il link")}</button><p class="apesito" aria-live="polite"></p>`;
   else corpo.innerHTML=righe([[ICO.scar,tel(s)?"Apri edgevalor.com su quel telefono":"Apri edgevalor.com su quel computer",tel(s)?"Entra: i passi compaiono da soli":"Premi «Installa l'app» in alto"]]);
   console.log("[EdgeValor] installa app: finestra",{linguetta:s,dispositivo:io,browser:browser(),un_clic:!!(mio&&invito),legame:mio?legame(s):""});
   const cp=corpo.querySelector("[data-copia]");if(cp)cp.onclick=async()=>{const es=corpo.querySelector(".apesito");
    try{await navigator.clipboard.writeText(LINK);es.textContent=T_("Link copiato: incollalo nell'altro browser.");es.classList.add("ok");}catch(e){es.textContent="edgevalor.com/terminale";}};
   const b=corpo.querySelector("[data-inst]");if(b)b.onclick=async()=>{if(await chiedi())fine();else mostra(s);};
   const v=corpo.querySelector("[data-invia]");if(v)v.onclick=async()=>{const es=corpo.querySelector(".apesito");
    try{if(navigator.share){await navigator.share({title:"EdgeValor",url:LINK});return;}await navigator.clipboard.writeText(LINK);es.textContent=T_("Link copiato: incollalo sul computer.");es.classList.add("ok");}
    catch(e){if(e&&e.name=="AbortError")return;es.textContent="edgevalor.com/terminale";}};};
  C.querySelectorAll(".apseg button").forEach(b=>b.onclick=()=>mostra(b.dataset.s));return mostra;}
 function apri(quale){if(W)return;
  W=document.createElement("div");W.className="apw";
  W.innerHTML=`<div class="apbox" role="dialog" aria-modal="true" aria-labelledby="apt"><button type="button" class="apx" aria-label="${T_("Chiudi")}">&#x2715;</button>${TESTA}${SEG}</div>`;
  document.body.appendChild(W);requestAnimationFrame(()=>W&&W.classList.add("on"));
  const esc=e=>{if(e.key=="Escape")chiudi();};document.addEventListener("keydown",esc);
  function chiudi(){if(!W)return;const w=W;W=null;document.removeEventListener("keydown",esc);w.classList.remove("on");setTimeout(()=>w.remove(),200);}
  linguette(W,chiudi)(quale||qui());W.querySelector(".apx").onclick=chiudi;W.onclick=e=>{if(e.target==W)chiudi();};}
 async function installa(){if(invito){await chiedi();return;}apri();}
 // la voce sparisce quando EdgeValor e' gia' aperto come app
 function voce(){document.documentElement.classList.toggle("eb-app",app());}
 voce();{const v=document.getElementById("appapri");if(v)v.onclick=installa;}
 // ---------- v9.241 TUTORIAL A PASSI (Ya, 05/12/2026: "tutti gli utenti, compresi me, almeno una volta lo devono vedere")
 //   Finestra con 3 passi e i pallini di avanzamento: 1) installa l'app (saltato se EdgeValor e' gia' aperto come app),
 //   2) attiva le notifiche, 3) dove sono gli alert di mercato (solo Premium: la campanella in alto viene evidenziata).
 //   Si apre da sola UNA volta per dispositivo a chi ha fatto l'accesso (chiave locale ebTourApp), mai sopra altre finestre.
 const KT="ebTourApp",premium=()=>!!(window.ebAccount&&ebAccount.premium&&ebAccount.premium());
 const visto=()=>{try{return localStorage.getItem(KT)==="1";}catch(e){return true;}};
 const segna=()=>{try{localStorage.setItem(KT,"1");}catch(e){}};
 // la campanella: in alto sul PC, bolla in basso a destra sul telefono (quella visibile)
 const campanella=()=>[document.querySelector('.hdbtn[data-k="nov"]'),document.querySelector(".nvfab")].find(x=>x&&x.getClientRects().length);
// v9.241 DISEGNI ANIMATI dei passi (Ya: "un disegno leggero di qualche secondo... dove cliccare"): SVG con animazioni CSS
 //   (stile.css .apill), ciclo di 4 secondi; il dito (.aptap) mostra dove toccare. Con "riduci movimento" restano fermi.
 const ILL={
  app:`<svg class="apill" viewBox="0 0 280 120" aria-hidden="true"><rect class="ap-tel" x="98" y="6" width="84" height="108" rx="14"/>
   <rect class="ap-sch" x="104" y="16" width="72" height="80" rx="6"/><rect class="ap-bar" x="104" y="98" width="72" height="10" rx="3"/>
   <path class="ap-cond" d="M140 99.5v6M137 102l3-3 3 3"/>
   <g class="ap-foglio"><rect x="108" y="46" width="64" height="44" rx="6"/><rect class="ap-voce" x="113" y="66" width="54" height="10" rx="3"/><text x="140" y="73.5">Aggiungi a Home</text></g>
   <g class="ap-icona"><rect x="128" y="24" width="24" height="24" rx="6"/><text x="140" y="40">EV</text></g>
   <circle class="aptap" cx="140" cy="103" r="9"/></svg>`,
  notifiche:`<svg class="apill" viewBox="0 0 280 120" aria-hidden="true"><rect class="ap-tel" x="98" y="6" width="84" height="108" rx="14"/>
   <rect class="ap-sch" x="104" y="16" width="72" height="88" rx="6"/>
   <g class="ap-banner"><rect x="108" y="22" width="64" height="24" rx="6"/><rect class="ap-ev" x="112" y="27" width="14" height="14" rx="4"/><rect class="ap-riga" x="130" y="28" width="36" height="4" rx="2"/><rect class="ap-riga c" x="130" y="36" width="26" height="4" rx="2"/></g>
   <g class="ap-sw"><rect x="116" y="62" width="48" height="12" rx="6"/><circle cx="122" cy="68" r="4.5"/></g>
   <g class="ap-sw b"><rect x="116" y="80" width="48" height="12" rx="6"/><circle cx="122" cy="86" r="4.5"/></g>
   <path class="ap-onda" d="M190 30a14 14 0 0 1 0 20M198 24a24 24 0 0 1 0 32"/><circle class="aptap" cx="158" cy="68" r="9"/></svg>`,
  mercato:`<svg class="apill" viewBox="0 0 280 120" aria-hidden="true"><g class="ap-camp"><path d="M126 70V58a14 14 0 0 1 28 0v12l5 5h-38z"/><path d="M135 80a5 5 0 0 0 10 0"/></g>
   <circle class="ap-pallino" cx="153" cy="49" r="6"/>
   ${[30,50,70].map((y,i)=>`<g class="ap-riga2"><rect x="178" y="${y+3}" width="34" height="5" rx="2.5"/></g><g class="ap-sw ap-sw${i}"><rect x="220" y="${y}" width="24" height="12" rx="6"/><circle cx="226" cy="${y+6}" r="4.5"/></g>`).join("")}
   <path class="ap-linea" d="M30 84l18-10 14 6 18-22 16 8"/><circle class="aptap" cx="140" cy="62" r="9"/></svg>`};
 function tour(){if(W||document.querySelector(".cmodal,.ugw,.alw,.apw"))return false;
  const P=[];if(!app())P.push("app");P.push("notifiche");if(premium())P.push("mercato");
  let i=0;
  W=document.createElement("div");W.className="apw aptour";
  W.innerHTML=`<i class="apluce" hidden></i><div class="apbox" role="dialog" aria-modal="true" aria-labelledby="apt">
   <button type="button" class="apx" aria-label="${T_("Chiudi")}">&#x2715;</button><div class="apc"></div>
   <div class="apfoot"><div class="apdots">${P.map(()=>"<i></i>").join("")}</div>
    <button type="button" class="apind">${T_("Indietro")}</button><button type="button" class="apav"></button></div></div>`;
  document.body.appendChild(W);requestAnimationFrame(()=>W&&W.classList.add("on"));
  const C=W.querySelector(".apc"),luce=W.querySelector(".apluce");
  function disegna(){const k=P[i];luce.hidden=true;
   W.querySelectorAll(".apdots i").forEach((x,j)=>x.classList.toggle("on",j==i));
   W.querySelector(".apind").style.visibility=i?"visible":"hidden";
   W.querySelector(".apav").textContent=i==P.length-1?T_("Fatto"):T_("Avanti");
   const passo=`<span class="apstep">${T_("Passo")} ${i+1} ${T_("di")} ${P.length}</span>`;
   if(k=="app"){C.innerHTML=passo+TESTA+SEG;linguette(C,()=>{if(i<P.length-1){i++;disegna();}else chiudi();})(qui());}   // v9.605
   else if(k=="notifiche"){const ios=qui()=="ios";
    C.innerHTML=`${passo}<h3 id="apt">${T_("Attiva le notifiche")}</h3><p class="apsub">${T_("Gli alert arrivano anche a terminale chiuso.")}</p>${ILL.notifiche}
     <button type="button" class="apora apatt">${T_("Attiva su questo dispositivo")}</button><p class="apesito" aria-live="polite"></p>
     ${ios?`<div class="appa"><span class="apn">${ICO.camp}</span><span><b>${T_("Impostazioni › Notifiche › EdgeValor")}</b><small>${T_("Attiva queste tre voci:")}</small></span></div>
     <div class="apios">${IOS3.map(x=>`<div>${T_(x)}<i aria-hidden="true"></i></div>`).join("")}</div>`
     :!android()?"":`<div class="appa"><span class="apn">${ICO.ing}</span><span><b>${T_("Impostazioni › App › EdgeValor › Notifiche")}</b><small>${T_("Attiva le notifiche e consenti i popup")}</small></span></div>`}`;
    const b=C.querySelector(".apatt"),es=C.querySelector(".apesito");
    b.onclick=async()=>{if(/iP(hone|ad|od)/.test(navigator.userAgent)&&!app()){es.textContent=T_("Su iPhone prima aggiungi EdgeValor alla schermata Home (passo 1), poi aprilo da lì.");return;}
     if(!window.ebAllerte||!ebAllerte.iscrivi){es.textContent=T_("Notifiche disponibili dopo l'accesso.");return;}
     b.disabled=true;const ok=await ebAllerte.iscrivi().catch(()=>false);b.disabled=false;
     es.textContent=ok?T_("Notifiche attive su questo dispositivo."):T_("Non attivate: consenti le notifiche nelle impostazioni del browser.");es.classList.toggle("ok",!!ok);};}
   else{C.innerHTML=`${passo}<h3 id="apt">${T_("Alert di mercato")}</h3><p class="apsub">${matchMedia("(max-width:900px)").matches?T_("Sono nel Profilo: tocca il menu ☰ in alto a sinistra, poi Profilo."):T_("Sono nel Profilo, in fondo alla barra a sinistra.")}</p>${ILL.mercato}
     <ul class="aplst"><li>${T_("Cambio di fase dell'economia")}</li><li>${T_("Paura sui mercati (VIX)")}</li><li>${T_("Novità sulla tua watchlist")}</li><li>${T_("Rotazione dei portafogli")}</li></ul>
     <button type="button" class="apora apmk">${T_("Apri gli alert di mercato")}</button>`;
    C.querySelector(".apmk").onclick=()=>{chiudi();setTimeout(()=>window.ebNovMercato&&ebNovMercato(),250);};
    const c=[document.getElementById("pfapri"),document.getElementById("smenu")].find(x=>x&&x.getClientRects().length&&x.getBoundingClientRect().width>0),r=c&&c.getClientRects().length?c.getBoundingClientRect():null;
    // anello sopra il velo, con la campanella disegnata dentro (il pulsante vero resta sotto la sfocatura)
    if(r){luce.hidden=false;luce.innerHTML="";Object.assign(luce.style,{left:(r.left-6)+"px",top:(r.top-6)+"px",width:(r.width+12)+"px",height:(r.height+12)+"px",
     borderRadius:"14px"});}}}
  W.querySelector(".apav").onclick=()=>{if(i<P.length-1){i++;disegna();}else chiudi();};
  W.querySelector(".apind").onclick=()=>{if(i>0){i--;disegna();}};
  const esc=e=>{if(e.key=="Escape")chiudi();};document.addEventListener("keydown",esc);
  function chiudi(){if(!W)return;segna();const w=W;W=null;document.removeEventListener("keydown",esc);w.classList.remove("on");setTimeout(()=>w.remove(),200);}
  W.querySelector(".apx").onclick=chiudi;W.onclick=e=>{if(e.target==W)chiudi();};
  disegna();return true;}
 // apertura automatica, una volta: a chi ha fatto l'accesso, dopo il consenso e senza altre finestre aperte
 let giri=0;const prova=setInterval(()=>{if(visto()||++giri>40){clearInterval(prova);return;}
  const st=window.ebAccount&&ebAccount.stato&&ebAccount.stato();if(!st||!st.sessione||!st.profilo)return;
  if(document.querySelector(".cmodal,.ugw,.alw,.apw,.cons,#consenso:not([hidden])"))return;
  if(tour())clearInterval(prova);},15e3);
 window.ebApp={apri,app,android,tour,installa};
 window.ebNovApp=()=>{if(!tour())apri();return document.querySelector(".apbox");};   // Novita'
 // link diretto: edgevalor.com/terminale/?app=1 apre il tutorial
 if(/[?&]app=1\b/.test(location.search))setTimeout(()=>apri(),1200);
}catch(e){console.warn("[EdgeValor] installa app",e);}})();
