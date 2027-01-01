# -*- coding: utf-8 -*-
"""
pagine_pubbliche.py - v8.07 PAGINE PUBBLICHE per i "sitelink" di Google (Ya, 18/11/2026):
  /prezzi/  /accedi/  /metodo/  /faq/
Google mostra le sotto-voci sotto il risultato (come "Seleziona il tuo piano", "Registrati"...) solo se il sito ha
piu' pagine vere, ognuna con titolo e descrizione propri e collegata dal menu. Prima c'erano solo home e note legali.

COME FUNZIONA
  Le pagine riusano stile, sfondo e pie' di pagina della home gia' costruita (vetrina.html): qui cambia solo il centro.
  PREZZI (decisi da Ya): Basic gratis; Premium 27,00 EUR al mese oppure 19,99 EUR al mese con il piano annuale (239,88 EUR in un unico pagamento)
    v9.14 (Ya, 24/11/2026): dal 1/12/2026 39,99 EUR al mese oppure 29,99 con l'annuale (359,88 EUR) e prova di 7 giorni.
    La pagina si costruisce col listino del giorno; in piu' uno script cambia i numeri da solo a mezzanotte del 1/12
    (prima della ricostruzione del mattino). v9.18 la striscia delle campagne stagionali arriva da campagne.py.
    (il risparmio in % e in euro e' CALCOLATO qui sotto, non scritto a mano).
    v8.12: "Attiva Premium" porta al terminale (?premium=1) dove si paga con PayPal (abbonamento con rinnovo automatico).
    Prima (v8.07-8.11): "Contattaci" -> l'utente lasciava l'email -> arrivava al titolare (web3forms, la stessa
    chiave pubblica dell'Assistenza) che gli manda le istruzioni.
  ACCEDI: manda il link di accesso con Supabase (come il terminale) e riporta al terminale.
DEBUG: python -c "from cot_radar import pagine_pubbliche as p; print(p.RISP, p.eu(p.ANNO_TOT))"
"""
import os
import re

from urllib.parse import quote   # v8.23 indirizzo di ritorno del pulsante Google
from .config import SITO_PUBBLICO, SUPABASE_PUBBLICA, SUPABASE_URL, TELEGRAM_CANALE
from .log import log
from .pagina import statistiche
RAW_D1 = "https://raw.githubusercontent.com/yahyaallouchi5-2025/EdgeValor/orari/pubblico/d1/"   # v9.447 prezzo di oggi nella pagina /x/

TG = TELEGRAM_CANALE
from datetime import datetime
from zoneinfo import ZoneInfo
CAMBIO = datetime(2026, 12, 1, tzinfo=ZoneInfo("Europe/Rome"))  # v9.14 nuovo listino e prova di 7 giorni
NUOVI = datetime.now(ZoneInfo("Europe/Rome")) >= CAMBIO
LISTINO_VECCHIO, LISTINO_NUOVO = (27.00, 19.99), (39.99, 29.99)
# v9.182 (Ya, 04/12/2026, variante B): 12,90 EUR al mese oppure 99 EUR all'anno in un solo pagamento (8,25 al mese).
#   Decisione: prezzo vicino ai terminali generici finche' non c'e' uno storico live lungo; chi era gia' abbonato
#   resta sul suo piano PayPal.
LISTINO_B = (12.90, 99.00 / 12)
# v9.594 (Ya, 24/12/2026) 19,99 EUR al mese oppure 155,88 all'anno in un solo pagamento (12,99 al mese). Come 01c_prezzi.js.
LISTINO_C = (19.99, 155.88 / 12)
MENSILE, ANNUALE = LISTINO_C   # euro al mese: mensile, e annuale (pagato in un'unica rata)
PROVA = 7 if datetime.now(ZoneInfo("Europe/Rome")) >= datetime(2026, 11, 24, 20, 40, tzinfo=ZoneInfo("Europe/Rome")) else 14   # v9.20 (Ya) 7 giorni da oggi
#                                  # giorni di prova Premium per chi si registra (privato.nuovo_utente)
RISP = round((1 - ANNUALE / MENSILE) * 100)                  # sconto dell'annuale in %
ANNO_TOT, ANNO_RISP = ANNUALE * 12, (MENSILE - ANNUALE) * 12
eu = lambda v: ("%.2f" % v).replace(".", ",")

CSS = """
/* pagine interne (prezzi, accedi, metodo, domande) */
.pag{padding-top:64px;padding-bottom:96px}.pag .titsez{margin-bottom:40px}.pag h1{min-height:0!important;font:800 clamp(32px,4.6vw,54px)/1.08 "Inter Display","Inter",system-ui;letter-spacing:-1.6px;margin:12px 0 14px}
.voci a.qui{color:var(--ink)}
.cambio{display:inline-flex;padding:5px;border-radius:14px;border:1px solid var(--line);background:rgba(10,22,48,.7);margin-bottom:26px}
.cambio button{display:flex;align-items:center;gap:8px;padding:10px 18px;border:0;border-radius:10px;background:transparent;color:var(--mute);font:700 14.5px "Inter",system-ui;cursor:pointer;transition:background .2s,color .2s}
.cambio button.on{background:rgba(46,196,182,.14);color:var(--ink)}
.cambio em{font-style:normal;font-size:12px;font-weight:800;padding:3px 8px;border-radius:99px;color:#03141a;background:var(--acc)}
.prezzo{display:flex;align-items:baseline;gap:8px;margin:14px 0 4px}.prezzo b{font:800 46px/1 "Inter Display","Inter",system-ui;letter-spacing:-1.6px}
.prezzo span{color:var(--mute);font-size:15px}.prezzo s{color:var(--mute);font-size:18px}
.sotto{min-height:22px;margin:0 0 20px;font-size:14.5px;color:var(--mute)}.sotto b{color:var(--su,#4fd6a3)}
.piano.pro .ptag{color:#2a1d00;border-color:transparent;background:linear-gradient(135deg,#ffe7a3,#f3c75f 55%,#c9962b);box-shadow:0 4px 14px rgba(243,199,95,.25)}
.piano .btn{margin-top:26px;width:100%}.piano ul{flex:1;align-content:start}
.piano li.no{color:var(--mute);opacity:.75;text-decoration:none}.piano li.no::before{filter:grayscale(1);opacity:.5}
.passi .dato i{display:inline-grid;place-items:center;width:28px;height:28px;border-radius:50%;background:rgba(46,196,182,.14);color:var(--acc);font:800 13.5px "Inter",system-ui;font-style:normal;margin-bottom:10px}
.nota .vivo{display:inline-block;width:8px;height:8px;border-radius:50%;background:#4fd6a3;box-shadow:0 0 0 4px rgba(79,214,163,.18);margin-right:10px;vertical-align:1px}
.nota{margin-top:22px;text-align:center;color:var(--mute);font-size:14.5px}
.modulo{max-width:520px;margin:0 auto;padding:30px 32px;border-radius:24px;border:1px solid var(--line);background:linear-gradient(180deg,rgba(11,29,66,.7),rgba(7,20,49,.5))}
.modulo h3{font:750 22px/1.25 "Inter Display","Inter",system-ui;margin:0 0 6px}.modulo p{margin:0 0 18px;color:var(--ink2);font-size:15.5px}
.gbtn{display:flex;align-items:center;justify-content:center;gap:10px;height:48px;border-radius:14px;background:#fff;color:#1f1f1f;font:650 15px "Inter",system-ui;text-decoration:none;transition:box-shadow .15s,transform .15s}
.gbtn:hover{box-shadow:0 6px 18px rgba(0,0,0,.25);transform:translateY(-1px)}.gbtn svg{width:20px;height:20px}
.oppure{display:flex;align-items:center;gap:12px;margin:18px 0;font-size:12.5px;color:var(--mute)}.oppure:before,.oppure:after{content:"";flex:1;height:1px;background:var(--line)}
.modulo label{display:block;font-size:13px;font-weight:700;color:var(--mute);margin:0 0 6px}
.modulo input,.modulo select{width:100%;padding:14px 16px;border-radius:12px;border:1px solid var(--line);background:#060f24;color:var(--ink);font:500 16px "Inter",system-ui;margin-bottom:14px}
.modulo input:focus,.modulo select:focus{outline:0;border-color:var(--acc)}
.modulo .btn{width:100%}.modulo small{display:block;margin-top:12px;color:var(--mute);font-size:13px;text-align:center}.modulo small a{color:inherit}
.modulo .esito{min-height:20px;margin:12px 0 0;font-size:14.5px;text-align:center;color:var(--ink2)}.modulo .ok{text-align:center}.modulo .ok b{display:block;font:750 20px "Inter Display","Inter",system-ui;margin-bottom:6px}
.modulo .trap{position:absolute;left:-9999px}
.contatto{margin-top:56px;scroll-margin-top:90px}
.passi{display:grid;grid-template-columns:repeat(4,1fr);gap:18px;margin-top:28px}
.passo{padding:26px;border-radius:22px;border:1px solid var(--line);background:rgba(10,22,48,.7)}
.passo i{display:grid;place-items:center;width:34px;height:34px;border-radius:10px;font:800 15px "Inter",system-ui;font-style:normal;color:#03141a;background:var(--acc);margin-bottom:14px}
.passo b{display:block;font:750 18px "Inter Display","Inter",system-ui;margin-bottom:6px}.passo p{margin:0;color:var(--ink2);font-size:15px}
.sez2{margin-top:72px}.sez2 h2{font:800 clamp(24px,3vw,34px)/1.15 "Inter Display","Inter",system-ui;letter-spacing:-.8px;margin:0 0 8px}.sez2>p{margin:0;color:var(--ink2);max-width:720px}
.fine{margin-top:64px;display:flex;flex-wrap:wrap;gap:14px;align-items:center}
@media (max-width:900px){.passi{grid-template-columns:1fr 1fr}.pag{padding-top:36px;padding-bottom:70px}}
@media (max-width:640px){.passi{grid-template-columns:1fr}.piani{grid-template-columns:1fr}.per{grid-template-columns:1fr}.modulo{padding:24px 20px}.cambio{display:flex}.cambio button{flex:1;justify-content:center;padding:10px 8px}
 .voci{display:none}.piano{padding:26px 22px}}
"""


def testata(qui):
    # v9.499 stesso logo della home (icona EV + EdgeValor) al posto del vecchio "EDGE / VALOR" su due righe; "Il terminale"
    #   portava a /#pilastri, sezione che la home nuova non ha piu': ora a "Come funziona" (/#come)
    v = [("/#come", "Il terminale", ""), ("/metodo/", "Il metodo", "metodo"), ("/cot/", "Report COT", "cot"), ("/prezzi/", "Prezzi", "prezzi"), ("/faq/", "Domande", "faq")]
    return ('<header id="testata" class="su"><div class="box"><a class="blogo" href="/" aria-label="EdgeValor"><svg class="evm" viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="evgt" gradientUnits="userSpaceOnUse" x1="6" y1="6" x2="26" y2="26"><stop offset="0" stop-color="#3ee0cf"/><stop offset="1" stop-color="#5b9bff"/></linearGradient></defs><rect x="1" y="1" width="30" height="30" rx="9" fill="#0b1426" stroke="url(#evgt)" stroke-width="2"/><g fill="none" stroke="url(#evgt)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M14 8.5H7.5V23.5H13"/><path d="M7.5 16H11.5"/><path d="M14 8.5L19 23.5L24.5 8.5"/></g></svg><b>Edge<span class="g">Valor</span></b></a>'
            '<nav class="voci">' + "".join(f'<a href="{u}"{" class=qui" if k == qui else ""}>{t}</a>' for u, t, k in v) +
            f'<a href="{TG}" target="_blank" rel="noopener">Telegram</a></nav><a class="btn pri pic" href="/accedi/">Accedi</a></div></header>')


FRECCIA = '<svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'

PREZZI = f"""
<div class="titsez"><small>EdgeValor Premium</small><h1>Investi in euro, con le tasse italiane già calcolate.</h1>
 <p>Portafogli pronti per il tuo broker: ISIN da copiare, pesi e rotazioni ogni mese. Bastano 10 minuti al mese.</p></div>
<div class="cambio" role="group" aria-label="Durata"><button type="button" data-d="m">Mensile</button><button type="button" class="on" data-d="a">Annuale <em>&minus;{RISP}%</em></button></div>
<div class="piani">
 <div class="piano"><span class="ptag">Basic</span><h3>Per conoscere il terminale</h3>
  <div class="prezzo"><b>0 &euro;</b><span>sempre</span></div><p class="sotto">Nessuna carta richiesta.</p>
  <ul><li>Report COT e posizionamento degli speculatori</li><li>Quadro economico e clima del mercato</li><li>Paesi, crypto e notizie</li><li>Canale Telegram</li><li class="no">Portafogli modello e ISIN</li><li class="no">Selezione quantitativa delle azioni</li><li class="no">Prezzi in tempo reale</li></ul>
  <a class="btn sec" href="/accedi/">Crea l'account</a></div>
 <div class="piano pro"><span class="ptag">Premium</span><h3>Consigliato</h3>
  <div class="prezzo"><b data-prezzo>{eu(ANNUALE)} &euro;</b><span>al mese</span></div>
  <p class="sotto" data-sotto>{eu(ANNO_TOT)} &euro; all'anno, in un solo pagamento &middot; <b>mensile {eu(MENSILE)} &euro;</b></p>
  <ul><li>3 portafogli modello in euro, con ISIN per il tuo broker</li><li>Tasse italiane, bollo e zainetto già nei numeri</li><li>Selezione quantitativa delle azioni, con tutte le uscite</li><li>Grafici in tempo reale, livelli e calcolo del rischio</li><li>Stagionalità, volatilità e correlazioni</li><li>Opportunità su Telegram</li></ul>
  <a class="btn pri" href="/terminale/?premium=1">{FRECCIA}Prova Premium per <span data-prova>{PROVA}</span> giorni</a>
  <p class="sotto" style="margin:12px 0 0;text-align:center">Paghi con PayPal o carta. Si rinnova da solo, disdici quando vuoi.</p></div>
</div>
<div class="titsez" style="margin-top:64px;margin-bottom:22px"><h2 style="font:800 28px/1.2 'Inter Display','Inter',system-ui;margin:0">Come funziona</h2></div>
<div class="per passi">
 <div class="dato"><i>1</i><b>Scegli il profilo</b><p>Conservativo, Moderato o Aggressivo, in base al rischio che accetti.</p></div>
 <div class="dato"><i>2</i><b>Copia gli ISIN</b><p>Ogni mese strumenti e pesi da comprare, con gli ordini già calcolati sul tuo capitale.</p></div>
 <div class="dato"><i>3</i><b>Segui i risultati netti</b><p>Rendimenti dopo tasse, costi e cambio, registrati mese per mese.</p></div>
</div>
<p class="nota"><span class="vivo"></span>Registro live dal 1° novembre 2026 &middot; disdici quando vuoi</p>
<script>(function(){{
 // v9.594 listino unico: 19,99 al mese oppure 155,88 all'anno (12,99 al mese); il pulsante Mensile/Annuale cambia i numeri
 var e=function(v){{return v.toFixed(2).replace(".",",")+" \\u20ac"}},M=e({MENSILE}),A=e({ANNUALE}),TOT=e({ANNO_TOT});
 var S=document.querySelector("[data-sotto]"),TA=TOT+" all'anno, in un solo pagamento &middot; <b>mensile "+M+"</b>";
 document.querySelectorAll(".cambio button").forEach(function(b){{b.onclick=function(){{var a=b.dataset.d=="a";
  document.querySelectorAll(".cambio button").forEach(function(x){{x.classList.toggle("on",x==b)}});
  document.querySelector("[data-prezzo]").textContent=a?A:M;S.innerHTML=a?TA:"Paghi mese per mese &middot; <b>annuale "+A+" al mese</b>";}}}});
}})();</script>
"""

ACCEDI = f"""
<div class="titsez" style="margin-left:auto;margin-right:auto;text-align:center"><small>Accesso</small><h1>Entra nel terminale.</h1>
 <p>Niente password: ti arriva un link via email. Se è la prima volta, parte la prova di {PROVA} giorni.</p></div>
<form class="modulo" id="facc" novalidate>
 <a class="gbtn" href="{SUPABASE_URL}/auth/v1/authorize?provider=google&amp;redirect_to={quote(SITO_PUBBLICO + "terminale/", safe="")}"><svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"/></svg>Continua con Google</a>
 <div class="oppure"><span>oppure con il link via email</span></div>
 <label for="am">La tua email</label><input id="am" type="email" placeholder="nome@esempio.it" autocomplete="email" required>
 <button class="btn pri">{FRECCIA}Mandami il link</button><p class="esito" role="status"></p><small>Per la prova non serve la carta.</small></form>
"""

METODO = f"""
<div class="titsez"><small>Il metodo</small><h1>Dati, non opinioni.</h1>
 <p>Gli algoritmi di EdgeValor filtrano i dati e lasciano passare solo ciò che ha una probabilità statistica a favore: l'edge. Il resto resta fuori dal terminale.</p></div>
<div class="per">
 <div class="dato"><b>Dal 2006</b><p>I portafogli sono provati su vent'anni di storico e messi sotto stress nelle crisi del 2008 e del 2020. Gli anni dal 2016 servono solo da verifica.</p></div>
 <div class="dato"><b>Andamento live</b><p>Il mese in corso si segue mentre accade. Alla chiusura il suo risultato resta scritto, anche quando è negativo.</p></div>
 <div class="dato"><b>10 minuti</b><p>Un portafoglio si completa in 10 minuti: ogni strumento ha il codice ISIN da copiare nel tuo broker. Senza leva.</p></div>
</div>
<div class="sez2"><h2>Come nasce un portafoglio</h2><p>Tre profili di rischio, solo acquisti, un controllo al mese.</p>
 <div class="passi">
  <div class="passo"><i>1</i><b>Dati pubblici</b><p>Prezzi di borsa, CFTC, Federal Reserve, BCE e Fondo Monetario.</p></div>
  <div class="passo"><i>2</i><b>Filtro di trend</b><p>Un mercato sotto la sua media di lungo periodo va in pausa nella liquidità.</p></div>
  <div class="passo"><i>3</i><b>Prova sullo storico</b><p>Numeri in euro, costi inclusi, sempre con il drawdown accanto al rendimento.</p></div>
  <div class="passo"><i>4</i><b>Rotazione mensile</b><p>Il primo giorno di borsa del mese si controlla. Poi non si tocca nulla.</p></div>
 </div></div>
<div class="fine"><a class="btn pri" href="/accedi/">{FRECCIA}Inizia la prova</a><a class="btn sec" href="/prezzi/">Vedi i piani</a></div>
"""

# v8.30 le domande stanno in domande.py (una sola fonte per home, /faq/ e dati strutturati per Google):
#       qui resta solo la cornice; "__FAQ__" si sostituisce in crea() (import li', per evitare il giro di import)
FAQ = ('<div class="titsez"><small>Domande frequenti</small><h1>Le risposte, prima di entrare.</h1></div><div class="faq">__FAQ__' +
       f'</div><div class="fine"><a class="btn pri" href="/accedi/">{FRECCIA}Inizia la prova</a><a class="btn sec" href="{TG}" target="_blank" rel="noopener">Iscriviti al canale Telegram</a></div>')

# v9.70 CHI SIAMO (Ya, 28/11/2026): chi c'e' dietro, cosa fa il terminale e cosa NON e'. Serve a chi arriva da un motore di
#       ricerca o da un assistente AI e vuole sapere se il sito e' serio. "__CHI__" = la presentazione del fondatore, presa
#       dalla home in crea() (una sola fonte per testo e foto).
CHI = f"""
<div class="titsez"><small>Chi siamo</small><h1>Un terminale di dati, con un nome e un volto.</h1>
 <p>EdgeValor è un progetto italiano indipendente. Raccoglie dati pubblici sui mercati e li mette in ordine, in un solo posto.</p></div>
__CHI__
<div class="sez2"><h2>Cosa fa il terminale</h2><p>Ogni indicatore è provato sullo storico prima di entrare.</p>
 <div class="per">
  <div class="dato"><b>Portafogli modello</b><p>Tre profili di rischio provati dal 2006, con un controllo al mese e il drawdown sempre accanto al rendimento.</p></div>
  <div class="dato"><b>Quadro dei mercati</b><p>Clima di mercato, fase delle grandi economie, tassi, posizioni dei grandi operatori dal report COT.</p></div>
  <div class="dato"><b>Aziende e stagionalità</b><p>Azionario per settore, schede delle aziende e comportamento storico degli strumenti nei mesi dell'anno.</p></div>
 </div></div>
<div class="sez2"><h2>Cosa non è</h2>
 <div class="per">
  <div class="dato"><b>Non è un servizio di segnali</b><p>È uno strumento di dati. Non dice cosa comprare o vendere: mostra i numeri e come sono stati calcolati.</p></div>
  <div class="dato"><b>Non è consulenza</b><p>Nessuna raccomandazione personalizzata. Ogni decisione resta di chi investe.</p></div>
  <div class="dato"><b>Non promette rendimenti</b><p>I risultati passati non garantiscono quelli futuri. I mesi negativi restano scritti come quelli positivi.</p></div>
 </div></div>
<div class="sez2"><h2>Da dove arrivano i dati</h2>
 <p>CFTC, Federal Reserve, Banca Centrale Europea, Fondo Monetario Internazionale, OCSE, BIS e prezzi di borsa. <a href="/legale/#fonti">Elenco delle fonti</a></p></div>
<div class="sez2"><h2>Contatti</h2>
 <p>Scrivi al fondatore su Telegram: <a href="https://t.me/Yahya_1294" target="_blank" rel="noopener">@Yahya_1294</a>. Le analisi settimanali escono sul <a href="{TG}" target="_blank" rel="noopener">canale Telegram</a>. Per segnalazioni e richieste: <a href="/legale/#contatti">contatti</a>.</p></div>
<div class="fine"><a class="btn pri" href="/accedi/">{FRECCIA}Inizia la prova</a><a class="btn sec" href="/metodo/">Leggi il metodo</a></div>
"""
CSS_CHI = ".pag .chialtro summary{display:none}.sez2 p a{color:var(--acc)}.pag .chi{margin-top:8px}.pag .sez2 .per{margin-top:28px}"

PAGINE = {"prezzi": ("Prezzi · EdgeValor", f"Prova Premium per {PROVA} giorni, senza carta. Poi Basic oppure Premium a {eu(MENSILE)} € al mese o {eu(ANNUALE)} € al mese con il piano annuale.", PREZZI),
          "accedi": ("Accedi o registrati · EdgeValor", f"Entra nel terminale EdgeValor con la tua email: nessuna password, {PROVA} giorni di Premium in prova.", ACCEDI),
          "metodo": ("Il metodo · EdgeValor", "Come nascono i portafogli modello di EdgeValor: dati pubblici, filtro di trend, prova su vent'anni di storico e rotazione mensile.", METODO),
          "chi-siamo": ("Chi siamo · EdgeValor", "Chi c'è dietro EdgeValor: il fondatore Yahya Allouchi, cosa fa il terminale, da dove arrivano i dati e come contattarci. Uno strumento di dati, non un servizio di segnali.", CHI),
          "faq": ("Domande frequenti · EdgeValor", "Cos'è EdgeValor, cosa analizza (report COT, stagionalità, correlazioni, azionario, macro, paesi del mondo), canale Telegram, prezzi e rischi.", FAQ)}


# --- script del modulo di accesso (ES5, come la home). v8.19: tolto il vecchio modulo "Richiesta Premium"
#     (ora Premium si attiva da solo con l'abbonamento PayPal nel terminale)
JS_ACCEDI = """<script>(function(){var f=document.getElementById("facc");if(!f)return;var es=f.querySelector(".esito"),b=f.querySelector("button"),t=b.innerHTML;
 f.addEventListener("submit",function(e){e.preventDefault();var m=document.getElementById("am").value.trim().toLowerCase();
  if(!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(m)){es.textContent="L'email non sembra valida.";return;}
  b.disabled=true;es.textContent="";
  // v8.19 email temporanee rifiutate prima di mandare il link (lista nel database)
  fetch("__API__/rest/v1/rpc/email_temporanea",{method:"POST",headers:{apikey:"__PUB__","Content-Type":"application/json"},body:JSON.stringify({p_email:m})})
  .then(function(r){return r.ok?r.json():false;}).catch(function(){return false;}).then(function(tmp){
  if(tmp===true){b.disabled=false;es.textContent="Le email temporanee non sono accettate: usa la tua email personale.";return;}
  fetch("__API__/auth/v1/otp?redirect_to="+encodeURIComponent("__TERM__"),{method:"POST",headers:{apikey:"__PUB__","Content-Type":"application/json"},
   body:JSON.stringify({email:m,create_user:true,data:(function(){try{var c=localStorage.getItem("ebInvito");return c?{codice_invito:c}:{};}catch(e){return {};}})()})})
  .then(function(r){if(!r.ok)throw r.status;f.innerHTML='<div class="ok"><b>Link inviato.</b><p>Apri l’email e tocca il link per entrare.</p></div>';})
  .catch(function(s){b.disabled=false;b.innerHTML=t;es.textContent=s==429?"Troppe richieste: riprova tra qualche minuto.":"Invio non riuscito. Riprova tra poco.";});});});})();</script>"""


# v9.28 PAGINA /offerte/: il link "Non ricevere piu' offerte" in fondo alle email delle campagne porta qui con il codice
#       personale (?no=...). La pagina chiama la funzione email-campagne, che spegne le offerte per quel profilo.
#       Non e' nella sitemap e non va su Google (noindex). Le email di servizio sull'account continuano ad arrivare.
OFFERTE = f"""
<div class="titsez" style="margin-left:auto;margin-right:auto;text-align:center"><small>Email</small><h1 id="otit">Un momento…</h1>
 <p id="otxt">Sto aggiornando la tua scelta.</p></div>
<div id="omot" class="omot" hidden></div>
<div class="fine" style="justify-content:center;text-align:center"><a class="btn sec" href="/terminale/">Torna al terminale</a></div>
"""
# v9.447 IMMAGINE DEL GRAFICO CONDIVISA (Ya, 17/12/2026: "come TradingView: chi apre il link vede il mercato e per usare il
#   grafico deve accedere"). edgevalor.com/x/?i=<id>: legge dallo spazio pubblico "istantanee" di Supabase l'immagine
#   (x/<id>.png) e i suoi dati (x/<id>.json: strumento, nome, timeframe, prezzo, ora). Immagine grande, clic = schermo
#   intero; "Apri il grafico" porta al terminale su quel mercato e timeframe (chi non ha fatto l'accesso passa dall'accesso
#   e il grafico si apre dopo: localStorage "ebApri", 03_navigazione.js). Prezzo di oggi dal file giornaliero pubblico.
#   Le immagini non scadono. Pagina fuori da Google (noindex) e fuori dalla sitemap.
ISTANTANEA = """
<div class="xtit"><div><h1 id="xnome">Grafico condiviso</h1><p id="xsub">Carico l'immagine…</p></div>
 <button type="button" class="btn sec" id="xcp">Copia link</button></div>
<button type="button" class="xfr" id="xfr" aria-label="Guarda a schermo intero"><img id="ximg" alt="Grafico condiviso"><span>Schermo intero</span></button>
<div class="xcta"><div><h2>Analizza con il terminale</h2><p>Disegna, cambia timeframe e aggiungi indicatori su questo mercato. 7 giorni di prova.</p></div>
 <a class="btn pri" id="xapri" href="/terminale/">Apri il grafico</a></div>
<div class="xvel" id="xvel" hidden><img id="xbig" alt=""><button type="button" class="xchiudi" aria-label="Chiudi">&times;</button></div>
"""
CSS_ISTANTANEA = """
.xtit{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-bottom:18px}
.xtit h1{margin:0;font:800 clamp(26px,3.4vw,38px)/1.1 "Inter Display","Inter",system-ui;letter-spacing:-1px}
.xtit p{margin:6px 0 0;color:var(--mute);font-size:15px}.xtit p b{color:var(--ink2)}.xtit p b.su{color:var(--su,#38d39f)}.xtit p b.giu{color:var(--giu,#f2716b)}
.xfr{position:relative;display:block;width:100%;padding:0;border:1px solid var(--line);border-radius:18px;overflow:hidden;background:#0b0f17;cursor:zoom-in}
.xfr img{display:block;width:100%;height:auto;min-height:200px}
.xfr span{position:absolute;right:12px;top:12px;padding:6px 12px;border-radius:99px;background:rgba(5,11,24,.8);border:1px solid var(--line);color:var(--ink2);font:600 13px "Inter",system-ui;opacity:0;transition:opacity .2s}
.xfr:hover span{opacity:1}
.xcta{display:flex;align-items:center;justify-content:space-between;gap:18px;flex-wrap:wrap;margin-top:20px;padding:20px 22px;border:1px solid var(--line);border-radius:18px;background:rgba(11,29,66,.45)}
.xcta h2{margin:0 0 4px;font-size:20px}.xcta p{margin:0;color:var(--ink2)}
.xvel{position:fixed;inset:0;z-index:100;background:rgba(3,7,15,.94);display:flex;align-items:center;justify-content:center;padding:16px;cursor:zoom-out}
.xvel[hidden]{display:none}.xvel img{max-width:100%;max-height:100%;object-fit:contain;border-radius:8px}
.xchiudi{position:absolute;right:16px;top:16px;width:42px;height:42px;border-radius:12px;border:1px solid var(--line);background:rgba(11,23,48,.9);color:var(--ink);font-size:24px;cursor:pointer}
@media (max-width:640px){.xcta{padding:18px}.xcta .btn{width:100%;justify-content:center}.xtit .btn{display:none}}
"""
JS_ISTANTANEA = """<script>(function(){var API="__API__",RAW="__RAW__";
 var id=(location.search.match(/[?&]i=([A-Za-z0-9]{10})(?:&|$)/)||[])[1],$=function(x){return document.getElementById(x);};
 function sub(h){$("xsub").innerHTML=h;}
 if(!id){$("xnome").textContent="Immagine non trovata";sub("Il link non è completo.");$("xfr").hidden=true;return;}
 var url=API+"/storage/v1/object/public/istantanee/x/"+id;
 $("ximg").src=url+".png";$("xbig").src=url+".png";
 $("ximg").onerror=function(){$("xnome").textContent="Immagine non trovata";sub("Il link non è valido o l'immagine non c'è più.");$("xfr").hidden=true;};
 $("xfr").onclick=function(){$("xvel").hidden=false;};$("xvel").onclick=function(){$("xvel").hidden=true;};
 addEventListener("keydown",function(e){if(e.key=="Escape")$("xvel").hidden=true;});
 $("xcp").onclick=function(){try{navigator.clipboard.writeText(location.href);$("xcp").textContent="Link copiato";}catch(e){}};
 var TF={h:"1 ora","4h":"4 ore",d:"giornaliero",w:"settimanale",m:"mensile"};
 var DEC=null;   // decimali del prezzo di allora: il prezzo di oggi si scrive con gli stessi
 function num(v){if(v==null)return "–";var d=DEC!=null?DEC:(v>=1000?2:v>=1?4:5);return Number(v).toLocaleString("it-IT",{minimumFractionDigits:d,maximumFractionDigits:d});}
 fetch(url+".json").then(function(r){if(!r.ok)throw new Error(r.status);return r.json();}).then(function(m){
  if(m.p!=null){var dp=String(m.p).split(".")[1];DEC=Math.min(6,dp?dp.length:0);}
  var nome=(m.nome||"Grafico")+" · "+(TF[m.tf]||m.tf||"");$("xnome").textContent=nome;document.title=nome+" · EdgeValor";
  var d=new Date(m.t),p=function(n){return String(n).padStart(2,"0");};
  var testo="Condiviso il "+p(d.getDate())+"/"+p(d.getMonth()+1)+"/"+d.getFullYear()+" alle "+p(d.getHours())+":"+p(d.getMinutes())+(m.p!=null?" · prezzo allora <b>"+num(m.p)+"</b>":"");sub(testo);
  if(m.s){var h="#g="+encodeURIComponent(m.s)+(m.tf?"&tf="+m.tf:"");$("xapri").href="/terminale/"+h;
   $("xapri").onclick=function(){try{localStorage.setItem("ebApri",JSON.stringify({h:h,t:Date.now()}));}catch(e){}};}
  // prezzo di oggi: ultima chiusura del file giornaliero pubblico dello strumento (se c'e')
  if(m.sym&&m.p!=null)fetch(RAW+encodeURIComponent(m.sym)+".json").then(function(r){return r.ok?r.json():null;}).then(function(x){
   var u=x&&x.d&&x.d.length?+x.d[x.d.length-1][4]:null;if(!u)return;var v=(u/m.p-1)*100;if(Math.abs(v)<0.005)v=0;
   sub(testo+" · oggi <b class=\\""+(v>=0?"su":"giu")+"\\">"+num(u)+" ("+(v>=0?"+":"")+v.toFixed(2).replace(".",",")+"%)</b>");}).catch(function(){});
 }).catch(function(){sub("Grafico condiviso da un utente EdgeValor.");});
})();</script>"""
# v9.490 IDEA PUBBLICA DELLA COMMUNITY (Ya, 19/12/2026: "pubblica significa che la vede anche chi non e' iscritto; chi vuole
#   commentare deve chiedere l'accesso, iscriversi"). edgevalor.com/idea/?id=<n>: legge l'idea con la funzione pubblica
#   idee_vedi (solo idee pubbliche e non nascoste, solo il nome utente, mai l'email) e mostra grafico, analisi, voti e
#   commenti. Mi piace / Non mi piace / Commenta -> finestra "accedi o registrati" (7 giorni di Premium) che porta al
#   terminale sull'idea (?idea=<n>, dopo l'accesso si apre li'). Fuori da Google (noindex) e dalla sitemap.
# v9.499 (Ya, 20/12/2026: "non assomiglia a TradingView... pulizia, semplicita', senza rumore") stesso schema della pagina
#   dell'idea nel terminale (v9.494) e dell'idea pubblica di TradingView: riga con mercato, direzione e data, titolo grande,
#   subito il grafico (immagine orizzontale), barra delle azioni con i numeri, analisi, scheda dell'autore con Segui,
#   "N commenti" con la casella gia' aperta e Pubblica. Tolti "Community EdgeValor", "Copia link", "Giornaliero", "di ..."
#   e il riquadro finale. Ogni azione (mi piace, commento, Segui) apre l'invito ad accedere o registrarsi.
#   Su PC due colonne (autore e mercato a destra), su telefono una colonna: azioni, analisi, autore, commenti.
IDEA = """
<article class="ipv" id="ipart"><p class="ipvuoto" id="ipst">Carico l'idea…</p></article>
<div class="ipov" id="ipov" hidden role="dialog" aria-modal="true" aria-labelledby="ipovt"><div class="ipovb">
 <h2 id="ipovt">Partecipa alla Community</h2>
 <p>Per mettere mi piace, commentare e seguire gli autori serve un account EdgeValor. Registrati: hai <b>7 giorni di Premium</b> con tutto il terminale.</p>
 <div class="ipovf"><button type="button" class="btn sec" id="ipno">Non ora</button><a class="btn pri" id="ipsi" href="/terminale/">Accedi o registrati</a></div></div></div>
"""
CSS_IDEA = """
.ipv{max-width:1400px;margin:0 auto}
.ipvuoto{margin:0;padding:40px 20px;text-align:center;color:var(--mute)}
.iphm{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:13.5px;color:var(--mute)}
.ipsym{display:inline-flex;align-items:center;gap:8px;font:700 15px "Inter",system-ui;color:var(--ink)}
.ipsi{width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font:800 12px "Inter",system-ui;font-style:normal;color:#03141a;background:var(--acc);flex:none}
.ipsi.g{width:42px;height:42px;font-size:17px}
.ipd{font:700 11.5px "Inter",system-ui;padding:4px 9px;border-radius:7px;display:inline-flex;gap:5px;align-items:center;letter-spacing:.02em;white-space:nowrap}
.ipd.l{background:rgba(31,196,140,.16);color:#3fe0a6;border:1px solid rgba(31,196,140,.45)}
.ipd.s{background:rgba(255,77,77,.14);color:#ff7a7a;border:1px solid rgba(255,77,77,.45)}
.ipd.n{background:rgba(154,163,177,.14);color:var(--ink2);border:1px solid rgba(154,163,177,.4)}
.ipv h1{margin:10px 0 16px;font:800 clamp(24px,2.4vw,34px)/1.18 "Inter Display","Inter",system-ui;letter-spacing:-.5px;overflow-wrap:anywhere}
.iprv{border:1px solid var(--line);border-radius:14px;overflow:hidden;background:#0b0d11}
.ipcols{display:grid;grid-template-columns:minmax(0,1fr) 320px;grid-template-areas:"main side" "com side";column-gap:28px;margin-top:16px;align-items:start}
.ipmain{grid-area:main;min-width:0}.ipside{grid-area:side;display:flex;flex-direction:column;gap:12px;position:sticky;top:90px}.ipcom{grid-area:com;min-width:0}
.ipaz{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:0 0 16px}.ipaz>i{flex:1}
.ipb{display:inline-flex;align-items:center;gap:7px;height:38px;padding:0 14px;border-radius:10px;border:1px solid var(--line);background:rgba(13,21,38,.8);color:var(--ink);font:600 13.5px "Inter",system-ui;cursor:pointer;white-space:nowrap;transition:border-color .15s,background .15s,transform .1s}
.ipb:hover,.ipb:focus-visible{border-color:var(--acc);background:rgba(46,196,182,.08)}.ipb:active{transform:scale(.97)}
.ipb svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.iptx{color:var(--ink2);font-size:16px;line-height:1.65;max-width:82ch;overflow-wrap:anywhere}.iptx p{margin:0 0 12px}
.ipau,.ipmerc{display:flex;align-items:center;gap:12px;padding:12px 14px;border:1px solid var(--line);border-radius:14px;background:rgba(13,21,38,.8)}
.ipa{width:42px;height:42px;border-radius:50%;display:grid;place-items:center;font:800 17px "Inter",system-ui;color:#0b1220;flex:none}
.ipa.p{width:32px;height:32px;font-size:13px}
.ipau>div{flex:1;min-width:0}.ipau b{display:block;font-size:15px;color:var(--ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ipau small{color:var(--mute);font-size:12.5px}
.ipseg{height:34px;padding:0 16px;border-radius:9px;border:0;background:var(--acc);color:#04201d;font:700 13px "Inter",system-ui;cursor:pointer;flex:none}.ipseg:hover{filter:brightness(1.08)}
.ipmerc{text-decoration:none;color:inherit;transition:border-color .15s,background .15s}.ipmerc:hover{border-color:var(--acc);background:rgba(46,196,182,.08)}
.ipmerc>span{flex:1;min-width:0}.ipmerc b{display:block;font:800 16px "Inter",system-ui;color:var(--ink)}.ipmerc em{font-style:normal;color:var(--mute);margin-left:6px}.ipmerc small{color:var(--mute);font-size:12.5px}
.ipmerc>svg{width:18px;height:18px;fill:none;stroke:var(--mute);stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex:none}
.ipcom{border-top:1px solid var(--line);padding-top:20px;margin-top:20px}.ipcom h2{margin:0 0 12px;font-size:20px}
.ipinp{display:flex;flex-direction:column;gap:8px;padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:rgba(4,12,30,.6);transition:border-color .15s}
.ipinp:focus-within{border-color:var(--acc)}
.ipinp textarea{all:unset;box-sizing:border-box;width:100%;min-height:46px;font:15px/1.5 "Inter",system-ui;color:var(--ink);white-space:pre-wrap}
.ipinp textarea::placeholder{color:var(--mute)}.ipinp .ipseg{align-self:flex-end}
.ipc{display:flex;gap:10px;padding:12px 0;border-bottom:1px solid rgba(255,255,255,.06)}.ipc:last-child{border-bottom:0}.ipc>div{min-width:0}
.ipc b{font-size:14px}.ipc small{color:var(--mute);margin-left:8px;font-size:12.5px}.ipc p{margin:3px 0 0;color:var(--ink2);overflow-wrap:anywhere}
.ipcl{margin-top:6px}
body{background:#0a0d13!important}.cielo,.aurora{display:none!important}.pag{padding-top:36px;padding-bottom:24px}footer{margin-top:28px;padding-top:44px;background:none}
.iprv,.ipau,.ipmerc,.ipinp,.ipb{border-color:#1e242e}.ipau,.ipmerc,.ipinp,.ipb{background:#11151c}
.ipov{position:fixed;inset:0;z-index:120;background:rgba(3,7,15,.82);display:flex;align-items:center;justify-content:center;padding:16px}
.ipov[hidden]{display:none}.ipovb{max-width:440px;width:100%;padding:24px;border-radius:18px;border:1px solid var(--line);background:#0d1526;box-shadow:0 24px 60px rgba(0,0,0,.5)}
.ipovb h2{margin:0 0 8px;font-size:21px}.ipovb p{margin:0 0 18px;color:var(--ink2);line-height:1.55}.ipovf{display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap}
@media (max-width:1000px){.ipcols{grid-template-columns:1fr;grid-template-areas:"main" "side" "com"}.ipside{position:static;margin-top:4px}}
@media (max-width:600px){.ipv h1{font-size:23px;margin-bottom:12px}.iprv{border-radius:10px}.ipaz{gap:6px}.ipb{padding:0 11px}.iplab{display:none}.iptx{font-size:15.5px}.ipovf .btn{width:100%;justify-content:center}}
"""
JS_IDEA = """<script>(function(){var API="__API__",PUB="__PUB__",$=function(x){return document.getElementById(x);};
 var id=(location.search.match(/[?&]id=([0-9]{1,12})(?:&|$)/)||location.pathname.match(/\\/idea\\/([0-9]{1,12})\\/?$/)||[])[1],art=$("ipart");
 function es(t){return String(t==null?"":t).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
 function fine(t){art.innerHTML='<p class="ipvuoto">'+t+'</p>';}
 var TFC={h:"1H","4h":"4H",d:"1D",w:"1W",m:"1M"};
 function lunga(s){var d=new Date(s);return d.toLocaleDateString("it-IT",{day:"numeric",month:"short",year:"numeric"})+" · "+d.toLocaleTimeString("it-IT",{hour:"2-digit",minute:"2-digit"});}
 function corta(s){var d=new Date(s),m=(Date.now()-d)/6e4;if(m<60)return Math.max(1,Math.round(m))+" min fa";if(m<1440)return Math.round(m/60)+" h fa";return d.toLocaleDateString("it-IT",{day:"numeric",month:"short"});}
 var COL=["#2ec4b6","#e9b44c","#8fb4ff","#f2a0c0","#9be29b","#ffb27a","#c3a6ff","#7fd6e8"];
 function av(n,cl){n=String(n||"?");var h=0;for(var i=0;i<n.length;i++)h=(h*31+n.charCodeAt(i))>>>0;return '<span class="ipa '+(cl||"")+'" style="background:'+COL[h%COL.length]+'" aria-hidden="true">'+es(n[0].toUpperCase())+'</span>';}
 function num(n){return Number(n||0).toLocaleString("it-IT");}
 var SU='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11v9H4v-9zM7 11l4-8a2 2 0 0 1 3 2l-1 5h6a2 2 0 0 1 2 2l-2 7a2 2 0 0 1-2 1H7"/></svg>',
  GIU='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 13V4h3v9zM17 13l-4 8a2 2 0 0 1-3-2l1-5H5a2 2 0 0 1-2-2l2-7a2 2 0 0 1 2-1h10"/></svg>',
  COM='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>',
  LNK='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/></svg>',
  FR='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
 if(!id){fine("Il link non è completo.");return;}
 var dest="/terminale/?idea="+id+"#idee";$("ipsi").href=dest;
 function ricorda(){try{localStorage.setItem("ebIdeaLink",JSON.stringify({id:+id,t:Date.now()}));}catch(e){}}   // l'idea si apre anche dopo la registrazione
 $("ipsi").onclick=ricorda;
 function invita(){$("ipov").hidden=false;try{$("ipsi").focus();}catch(e){}}
 $("ipno").onclick=function(){$("ipov").hidden=true;};$("ipov").onclick=function(e){if(e.target==$("ipov"))$("ipov").hidden=true;};
 addEventListener("keydown",function(e){if(e.key=="Escape")$("ipov").hidden=true;});
 fetch(API+"/rest/v1/rpc/idee_vedi",{method:"POST",headers:{"Content-Type":"application/json",apikey:PUB,Authorization:"Bearer "+PUB},body:JSON.stringify({p_id:+id})})
 .then(function(r){return r.json();}).then(function(j){
  if(!j||!j.ok){fine("Questa idea non c'è più oppure non è pubblica.");return;}
  var x=j.idea,cm=j.commenti||[],a=j.autore||{},img=API+"/storage/v1/object/public/istantanee/x/"+encodeURIComponent(x.img)+".png";
  var dir=x.dir>0?'<span class="ipd l">▲ Long</span>':x.dir<0?'<span class="ipd s">▼ Short</span>':'<span class="ipd n">→ Neutro</span>';
  /* v9.609 la direzione non si ripete se e' gia' nel titolo ("BTC Long") */if(/\\b(long|short)\\b/i.test(x.titolo||""))dir="";
  var ini=es(String(x.nome||"?").slice(0,1)),tf=es(TFC[x.tf]||x.tf);
  document.title=x.titolo+" · "+x.nick+" · EdgeValor";
  console.log("[EdgeValor] idea pubblica",id,x.nome,x.tf,cm.length+" commenti");
  art.innerHTML='<header><div class="iphm"><span class="ipsym"><i class="ipsi">'+ini+'</i>'+es(x.nome)+'</span>'+dir+'<span>'+lunga(x.creata)+'</span></div><h1>'+es(x.titolo)+'</h1></header>'+
   '<div class="iprv" id="iprv"></div>'+
   '<div class="ipcols"><div class="ipmain">'+
    '<div class="ipaz"><button type="button" class="ipb" data-inv title="Mi piace">'+SU+'<span>'+num(x.su)+'</span></button><button type="button" class="ipb" data-inv title="Non mi piace">'+GIU+'<span>'+num(x.giu)+'</span></button>'+
     '<button type="button" class="ipb" id="ipvaicm" title="Commenti">'+COM+'<span>'+num(cm.length)+'</span></button><i></i><button type="button" class="ipb" id="ipcp">'+LNK+'<span class="iplab">Condividi</span></button></div>'+
    '<div class="iptx">'+String(x.testo||"").split(/\\n+/).map(function(p){return "<p>"+es(p)+"</p>";}).join("")+'</div></div>'+
   '<aside class="ipside"><div class="ipau">'+av(x.nick)+'<div><b>'+es(x.nick)+'</b><small>'+num(a.idee)+' '+(a.idee==1?"idea":"idee")+' · '+num(a.follower)+' follower</small></div><button type="button" class="ipseg" data-inv>Segui</button></div>'+
    '<a class="ipmerc" href="'+dest+'"><i class="ipsi g">'+ini+'</i><span><b>'+es(String(x.nome||"").toUpperCase())+' <em>'+tf+'</em></b><small>Apri sul grafico dal vivo</small></span>'+FR+'</a></aside>'+
   '<div class="ipcom" id="ipcom"><h2>'+num(cm.length)+' '+(cm.length==1?"commento":"commenti")+'</h2>'+
    '<form class="ipinp" id="ipform"><textarea id="iptxt" rows="2" maxlength="1000" placeholder="Scrivi un commento" aria-label="Scrivi un commento"></textarea><button type="submit" class="ipseg">Pubblica</button></form>'+
    '<div class="ipcl">'+cm.map(function(c){return '<div class="ipc">'+av(c.nick,"p")+'<div><b>'+es(c.nick)+'</b><small>'+corta(c.creato)+'</small><p>'+es(c.testo)+'</p></div></div>';}).join("")+'</div></div></div>';
  /* v9.491 riquadro "Com'e' andata" (web/js/44e_rivedi.js, copiato in questa pagina): Analisi, schermo intero, Play e mirino */
  if(window.ebRivedi)ebRivedi($("iprv"),{serie:x.serie||null,tf:x.tf,t:Date.parse(x.creata),prezzo:+x.prezzo||0,img:img,titolo:x.titolo,en:false});
  else $("iprv").innerHTML='<img src="'+img+'" alt="" style="display:block;width:100%">';
  Array.prototype.forEach.call(art.querySelectorAll("[data-inv]"),function(b){b.onclick=invita;});
  art.querySelector(".ipmerc").onclick=ricorda;
  $("ipform").onsubmit=function(e){e.preventDefault();invita();};          // il commento si scrive dopo l'accesso
  $("ipvaicm").onclick=function(){$("ipcom").scrollIntoView({behavior:"smooth",block:"start"});setTimeout(function(){try{$("iptxt").focus({preventScroll:true});}catch(e){}},400);};
  $("ipcp").onclick=function(){var b=$("ipcp"),l=b.querySelector(".iplab"),u=location.origin+"/idea/"+id+"/";
   function ok(){l.textContent="Link copiato";b.title="Link copiato";setTimeout(function(){l.textContent="Condividi";},2200);}
   if(navigator.share&&matchMedia("(pointer:coarse)").matches){navigator.share({title:x.titolo,url:u}).catch(function(){});return;}
   try{navigator.clipboard.writeText(u).then(ok,function(){});}catch(e){}};
 }).catch(function(){fine("Idea non disponibile ora. Riprova tra poco.");});
})();</script>"""
# v9.499 PAGINA DI STATO (Ya, 20/12/2026: fondo pagina come TradingView, "Pagina di stato"). edgevalor.com/stato/ legge
#   /stato.json (gia' pubblico, solo date e si/no: admin.CAMPI_PUBBLICI) e prova l'accesso (auth/v1/health di Supabase).
#   Una riga per servizio con pallino verde (operativo), giallo (in ritardo) o rosso (non raggiungibile). Niente dettagli
#   interni. Soglie: sito 30 h, report COT 12 giorni (esce il venerdi', festivita' comprese), portafogli 5 giorni.
#   DEBUG: console "[EdgeValor] stato dei servizi ..."
STATO = """
<div class="titsez"><small>Stato dei servizi</small><h1 id="sttit">Controllo in corso…</h1><p class="stsub" id="stsub"></p></div>
<div class="stl" id="stl" aria-live="polite"></div>
"""
CSS_STATO = """
.stsub{color:var(--mute);margin:8px 0 0}
.stl{max-width:860px;margin:26px 0 0;border:1px solid var(--line);border-radius:16px;overflow:hidden;background:rgba(11,29,66,.25)}
.str{display:flex;align-items:center;gap:14px;padding:16px 20px;border-top:1px solid var(--line)}.str:first-child{border-top:0}
.str>div{flex:1;min-width:0}.str b{display:block;color:var(--ink);font-size:15.5px}.str small{color:var(--mute);font-size:13px}
.stp{display:inline-flex;align-items:center;gap:8px;font:600 13.5px "Inter",system-ui;white-space:nowrap}
.stp i{width:10px;height:10px;border-radius:50%;flex:none}
.stp.v{color:#3fe0a6}.stp.v i{background:#3fe0a6;box-shadow:0 0 0 4px rgba(63,224,166,.15)}
.stp.g{color:#f5c451}.stp.g i{background:#f5c451;box-shadow:0 0 0 4px rgba(245,196,81,.15)}
.stp.r{color:#ff7a7a}.stp.r i{background:#ff7a7a;box-shadow:0 0 0 4px rgba(255,122,122,.15)}
#sttit.v{color:#3fe0a6}#sttit.g{color:#f5c451}#sttit.r{color:#ff7a7a}
@media (max-width:600px){.str{padding:14px 16px;gap:10px}.stp span{display:none}}
"""
JS_STATO = """<script>(function(){var API="__API__",PUB="__PUB__",$=function(x){return document.getElementById(x);};
 function giorni(s){if(!s)return 999;var t=Date.parse(String(s).length<=10?s+"T12:00:00+01:00":String(s).replace(" ","T")+"+01:00");return isNaN(t)?999:(Date.now()-t)/864e5;}
 function dd(s){var t=Date.parse(String(s).length<=10?s+"T12:00:00+01:00":String(s).replace(" ","T")+"+01:00");if(isNaN(t))return "—";var d=new Date(t);
  return d.toLocaleDateString("it-IT",{day:"numeric",month:"short"})+(String(s).length>10?", "+d.toLocaleTimeString("it-IT",{hour:"2-digit",minute:"2-digit",timeZone:"Europe/Rome"}):"");}
 var L={v:"Operativo",g:"In ritardo",r:"Non raggiungibile"};
 function riga(nome,det,st){return '<div class="str"><div><b>'+nome+'</b><small>'+det+'</small></div><span class="stp '+st+'"><i></i><span>'+L[st]+'</span></span></div>';}
 function mostra(r){var peg=r.some(function(x){return x[2]=="r";})?"r":r.some(function(x){return x[2]=="g";})?"g":"v";
  $("sttit").textContent={v:"Tutti i servizi funzionano",g:"Alcuni dati sono in ritardo",r:"Un servizio non risponde"}[peg];$("sttit").className=peg;
  $("stl").innerHTML=r.map(function(x){return riga(x[0],x[1],x[2]);}).join("");
  $("stsub").textContent="Controllato alle "+new Date().toLocaleTimeString("it-IT",{hour:"2-digit",minute:"2-digit"})+". La pagina si aggiorna da sola ogni 5 minuti.";
  console.log("[EdgeValor] stato dei servizi",peg,JSON.stringify(r.map(function(x){return x[0]+":"+x[2];})));}
 function prova(){
  var acc=fetch(API+"/auth/v1/health",{headers:{apikey:PUB}}).then(function(r){return r.ok;}).catch(function(){return false;});
  var st=fetch("/stato.json?t="+Date.now(),{cache:"no-store"}).then(function(r){return r.ok?r.json():null;}).catch(function(){return null;});
  Promise.all([st,acc]).then(function(v){var s=v[0],a=v[1],r=[];
   if(!s){r.push(["Terminale e sito","Stato non disponibile in questo momento","r"]);}
   else{var f=s.fonti||{};
    r.push(["Terminale e sito","Ultimo aggiornamento: "+dd(s.creato),s.esito=="fallito"?"r":giorni(s.creato)>1.25?"g":"v"]);
    r.push(["Prezzi e grafici",s.mercato?"Prezzi dei mercati aggiornati":"Prezzi in aggiornamento",s.mercato?"v":"g"]);
    r.push(["Report COT","Ultimo report: "+dd(s.cot_ultimo),giorni(s.cot_ultimo)>12?"g":"v"]);
    r.push(["Portafogli modello","Dati al "+dd(s.port_al),(s.port_riserva||giorni(s.port_al)>5)?"g":"v"]);
    r.push(["Dati macro (Fed e BCE)",f.fred=="online"&&f.ecb=="online"?"Fonti ufficiali collegate":"Una fonte usa la copia più recente",f.fred=="online"&&f.ecb=="online"?"v":"g"]);
    if(s.oc)r.push(["Indicatori on-chain","Dati al "+dd(s.oc.al),s.oc.vecchio?"g":"v"]);}
   r.push(["Accesso e account",a?"Accesso e registrazione attivi":"Il servizio di accesso non risponde",a?"v":"r"]);
   mostra(r);});}
 prova();setInterval(prova,300000);
})();</script>"""
# v9.33 MOTIVO (facoltativo) dopo la disiscrizione: scelte a pillola + nota + Invia -> funzione motivo-uscita (email a Ya)
CSS_OFFERTE = """
.omot{max-width:560px;margin:36px auto 0;padding:22px;border-radius:18px;border:1px solid var(--line);background:rgba(11,29,66,.45);display:flex;flex-direction:column;gap:14px}
.omot[hidden]{display:none}.omot h2{margin:0;font-size:17px;color:var(--ink)}.omot h2 span{margin-left:8px;font-size:13px;font-weight:500;opacity:.65}
.omch{display:flex;flex-wrap:wrap;gap:8px}
.omch button{border:1px solid var(--line);background:rgba(4,12,30,.6);color:var(--ink);opacity:.85;font:600 14px "Inter",system-ui;padding:9px 15px;border-radius:99px;cursor:pointer;transition:border-color .15s,opacity .15s,transform .15s}
.omch button:hover{opacity:1;border-color:var(--acc);transform:translateY(-1px)}.omch button.on{opacity:1;border-color:var(--acc);background:rgba(46,196,182,.14)}
.omot textarea{width:100%;box-sizing:border-box;min-height:84px;resize:vertical;padding:12px 14px;border-radius:12px;border:1px solid var(--line);background:rgba(4,12,30,.6);color:var(--ink);font:15px/1.5 "Inter",system-ui}
.omot textarea:focus{outline:none;border-color:var(--acc)}
.omot .btn{align-self:flex-end;padding:11px 22px}.omot .btn:disabled{opacity:.4;cursor:not-allowed;transform:none}
.omes{margin:0;font-size:14px}.omes:empty{display:none}.omok{margin:0;text-align:center;font-weight:600;color:var(--acc)}
@media (max-width:560px){.omot{padding:18px 16px}.omot .btn{align-self:stretch}}
"""
JS_OFFERTE = """<script>(function(){var t=document.getElementById("otit"),p=document.getElementById("otxt");
 var no=(location.search.match(/[?&]no=([0-9a-fA-F-]{36})/)||[])[1];
 function fine(a,b){t.textContent=a;p.textContent=b;}
 // v9.33 motivo facoltativo: una scelta (obbligatoria per inviare) e una nota libera
 function motivo(){var m=document.getElementById("omot"),scelto="",M=[["troppe_email","Troppe email"],["non_interessa","Le offerte non mi interessano"],["costo","Costa troppo"],["altro","Altro"]];
  m.innerHTML='<h2>Ci dici perché?<span>Facoltativo</span></h2><div class="omch" role="radiogroup" aria-label="Motivo">'+M.map(function(x){return '<button type="button" role="radio" aria-checked="false" data-m="'+x[0]+'">'+x[1]+'</button>';}).join("")+
   '</div><textarea maxlength="500" placeholder="Vuoi aggiungere qualcosa? Lo leggo personalmente." aria-label="Nota facoltativa"></textarea><button type="button" class="btn pri" disabled>Invia</button><p class="omes" role="status" aria-live="polite"></p>';
  m.hidden=false;var bs=m.querySelectorAll(".omch button"),ok=m.querySelector(".btn"),es=m.querySelector(".omes");
  Array.prototype.forEach.call(bs,function(b){b.onclick=function(){scelto=b.getAttribute("data-m");ok.disabled=false;
   Array.prototype.forEach.call(bs,function(x){x.classList.toggle("on",x==b);x.setAttribute("aria-checked",x==b?"true":"false");});};});
  ok.onclick=function(){if(!scelto)return;ok.disabled=true;ok.textContent="Invio…";
   fetch("__API__/functions/v1/motivo-uscita",{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({tipo:"offerte",motivo:scelto,nota:m.querySelector("textarea").value.trim(),no:no})})
   .then(function(r){return r.json();}).then(function(j){if(!j||!j.ok)throw 0;m.innerHTML='<p class="omok">Grazie, ricevuto.</p>';})
   .catch(function(){ok.disabled=false;ok.textContent="Invia";es.textContent="Invio non riuscito. Riprova tra poco.";});};}
 if(!no){fine("Link non valido","Apri il link dall'email, oppure spegni le offerte dal tuo Profilo nel terminale.");return;}
 fetch("__API__/functions/v1/email-campagne",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({no:no})})
 .then(function(r){return r.json();}).then(function(j){if(j&&j.ok){fine("Fatto.","Non riceverai più email con le offerte. Le email sul tuo account continuano ad arrivare. Puoi riattivarle quando vuoi dal Profilo.");motivo();}
  else fine("Link non valido","Il link non è più attivo. Puoi spegnere le offerte dal tuo Profilo nel terminale.");})
 .catch(function(){fine("Non riuscito","Riprova tra poco, oppure spegni le offerte dal tuo Profilo nel terminale.");});})();</script>"""


# v9.631 STAGIONALITA' CONDIVISA (Ya, 26/12/2026: "la condivisione come nella Community: chi apre il link vede l'analisi,
#   e' curioso, clicca e arriva sul terminale; se non e' registrato viene invitato a farlo"). edgevalor.com/stagionalita/
#   ?s=<simbolo>&e=<MM-GG entrata>&g=<giorni>&a=<anni>&d=<data di condivisione>. La pagina legge gli stessi file pubblici
#   del terminale (ramo orari) e usa lo STESSO calcolo (blocco CALCOLO di web/js/10c_stag_smart.js, copiato da _stag_calcolo):
#   grafico dei 12 mesi con la finestra, numeri sugli anni scelti (a favore, rendimento medio, drawdown, volatilita'),
#   anno per anno e "Prima e dopo": cosa diceva la statistica il giorno della condivisione e com'e' andata davvero da allora.
#   "Apri nel terminale" porta a /terminale/?stag=... (dopo l'accesso la scheda si apre su quella finestra).
#   Fuori da Google (noindex) e dalla sitemap.
STAG = """
<article class="spv" id="spart"><p class="spvuoto" id="spst">Carico la stagionalità…</p></article>
"""
CSS_STAG = """
.spv{max-width:1100px;margin:0 auto}.spvuoto{margin:0;padding:40px 20px;text-align:center;color:var(--mute)}
.sph{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:13.5px;color:var(--mute)}.sph b{color:var(--ink);font:700 15px "Inter",system-ui}
.spb{font:700 11.5px "Inter",system-ui;padding:4px 9px;border-radius:7px;white-space:nowrap}.spb.ok{background:rgba(31,196,140,.16);color:#3fe0a6;border:1px solid rgba(31,196,140,.45)}.spb.neu{color:#e8eef8;background:rgba(120,170,255,.16)}.spb.no{background:rgba(154,163,177,.14);color:var(--ink2);border:1px solid rgba(154,163,177,.4)}
.spv h1{margin:10px 0 6px;font:800 clamp(26px,3vw,38px)/1.15 "Inter Display","Inter",system-ui;letter-spacing:-.5px}.spv h1 i{font-style:normal;color:var(--acc);margin:0 10px}
.spsub{margin:0 0 16px;color:var(--ink2);font-size:15.5px}
.spg{display:grid;grid-template-columns:minmax(0,1.7fr) minmax(280px,1fr);gap:16px;align-items:stretch}
.spc{border:1px solid var(--line);border-radius:16px;background:rgba(13,21,38,.8);padding:16px 18px;min-width:0}
.spc h2{margin:0 0 10px;font:700 12px "Inter",system-ui;letter-spacing:.08em;text-transform:uppercase;color:var(--mute)}
.spsvg{width:100%;height:auto;display:block}.spl{fill:none;stroke:#9fb0c8;stroke-width:1.8;stroke-linejoin:round}.splf{fill:none;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}.splf.up{stroke:#3fe0a6}.splf.down{stroke:#ff7a7a}
.spfin.up{fill:rgba(31,196,140,.14)}.spfin.down{fill:rgba(255,77,77,.13)}.spgr{stroke:rgba(255,255,255,.07)}.spax{fill:#8b97a8;font:11.5px "Inter",system-ui}
.spn{margin:0;display:grid}.spn>div{display:flex;justify-content:space-between;align-items:baseline;gap:12px;padding:11px 0;border-top:1px solid var(--line)}.spn>div:first-child{border-top:0;padding-top:2px}
.spn dt{color:var(--ink2);font-size:14.5px}.spn dd{margin:0;font:700 16px "Inter",system-ui;color:var(--ink);font-variant-numeric:tabular-nums;white-space:nowrap}.spn dd.up{color:#3fe0a6}.spn dd.down{color:#ff7a7a}.spn dd small{margin-left:8px;font-size:12px;font-weight:600;color:var(--mute)}
.spcta{display:flex;flex-direction:column;gap:8px;margin-top:14px}
.spbtn{display:flex;align-items:center;justify-content:center;gap:8px;height:46px;border-radius:12px;background:var(--acc);color:#04201d;font:750 15px "Inter",system-ui;text-decoration:none;transition:filter .15s,transform .1s}.spbtn:hover,.spbtn:focus-visible{filter:brightness(1.1)}.spbtn:active{transform:scale(.98)}.spbtn svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}.spcta p{margin:0;font-size:13px;color:var(--mute);text-align:center}
.spdopo{margin-top:16px}.spd2{display:grid;grid-template-columns:1fr 1fr;gap:12px}.spd2>div{border:1px solid var(--line);border-radius:12px;padding:12px 14px;background:rgba(4,12,30,.5)}
.spd2 small{display:block;color:var(--mute);font-size:12.5px;margin-bottom:6px}.spd2 b{font:800 22px "Inter Display","Inter",system-ui;font-variant-numeric:tabular-nums}.spd2 b.up{color:#3fe0a6}.spd2 b.down{color:#ff7a7a}.spd2 span{display:block;margin-top:4px;color:var(--ink2);font-size:13.5px}
.spbar{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:5px;align-items:end;margin-top:4px}.spbar>div{display:grid;justify-items:center;gap:4px}
.spbar i{display:block;width:100%;height:84px;border-radius:5px;background:linear-gradient(to top,var(--c) var(--h),rgba(255,255,255,.05) var(--h))}.spbar .up{--c:#2fbf8f}.spbar .down{--c:#e06a6a}.spbar span{font-size:11px;color:var(--mute);font-variant-numeric:tabular-nums}
.spbar em{font-style:normal;font-size:11px;font-weight:650;font-variant-numeric:tabular-nums;white-space:nowrap}.spbar em.up{color:#3fe0a6}.spbar em.down{color:#ff7a7a}
@media(max-width:820px){.spg{grid-template-columns:1fr}.spd2{grid-template-columns:1fr}.spbar em{display:none}.spax{font-size:12.5px}.spc{padding:14px}}
"""
JS_STAG = r"""<script>(function(){
  var $=function(i){return document.getElementById(i)},q=new URLSearchParams(location.search),sym=(q.get("s")||(location.pathname.match(/\/stagionalita\/([^\/]+)\//)||[])[1]||"").toUpperCase()   /* v9.637 il simbolo sta anche nel percorso (/stagionalita/EURUSD.FOREX/) */,E=q.get("e")||"",G=+q.get("g")||0,A=q.get("a")||"10",DC=q.get("d")||"";
  var EB_RAW="__RAW__",MB=["gen","feb","mar","apr","mag","giu","lug","ago","set","ott","nov","dic"],st=$("spst"),art=$("spart");
  function no(t){st.textContent=t;console.warn("[EdgeValor] stagionalita condivisa:",t);}
  if(!/^[A-Z0-9.\-]{2,20}$/.test(sym)||!/^\d\d-\d\d$/.test(E)||G<3||G>364)return no("Link non valido.");
  __CALCOLO__
  var C=window.ebStagScelta,gm=function(iso){var p=iso.split("-");return (+p[2])+" "+MB[+p[1]-1];},fx=function(v,d){return v.toLocaleString("it-IT",{minimumFractionDigits:d,maximumFractionDigits:d});},
      sg=function(v,d){d=d==null?2:d;return (v>0?"+":v<0?"−":"")+fx(Math.abs(v),d)+"%";},cl=function(v){return v>0?"up":v<0?"down":"";},esc=function(t){return String(t).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];});};
  // v9.669 prima il file "semplice" del sito (solo nome e Stagionalita' semplice: orari_sito.py), poi quello del ramo
  var leggi=function(u){return fetch(u).then(function(r){return r.ok?r.json():null;}).catch(function(){return null;});};
  leggi("https://edgevalor.com/orari/semplice/"+encodeURIComponent(sym)+".json").then(function(X){return X&&X.smart?X:leggi(EB_RAW+"orari/pubblico/"+encodeURIComponent(sym)+".json");}).then(function(X){
    var sm=X&&X.smart;if(!sm||!sm.anni)return no("Questo strumento non ha la stagionalità.");var a=sm.anni[A]||sm.anni["10"];if(!a)return no("Periodo non disponibile.");
    return C.serie(sym).then(function(Z){if(!Z)return no("Dati non disponibili in questo momento. Riprova tra poco.");
      var anni=[];for(var y=+a.dal;y<=+a.al;y++)anni.push(y);
      var oggi=sm.oggi,ent=oggi.slice(0,4)+"-"+E;if(ent<oggi)ent=(+oggi.slice(0,4)+1)+"-"+E;
      var f=C.finestraScelta(Z,anni,oggi,Math.max(0,C.diffG(ent,oggi)),G);if(!f)return no("Storia insufficiente per questa finestra.");
      var R=C.rischio(Z,anni,f),su=f.verso=="rialzo",k=su?"up":"down";
      // grafico: anno medio da gennaio a dicembre (base 100) con la fascia della finestra
      var tel=innerWidth<700,c=a.curva,W=tel?380:720,H=tel?240:300,L=tel?8:14,Rm=tel?8:12,T=12,B=tel?24:26,mn=Math.min.apply(0,c),mx=Math.max.apply(0,c),pad=(mx-mn)*0.08||1,lo=mn-pad,hi=mx+pad,
          Xp=function(i){return L+i/364*(W-L-Rm);},Yp=function(v){return T+(hi-v)/(hi-lo)*(H-T-B);},gd=function(iso){var d=new Date(iso+"T12:00:00Z");return Math.min(364,Math.round((d-Date.UTC(d.getUTCFullYear(),0,1,12))/864e5));};
      var e=gd(f.entrata),u=e+G,pezzi=u<=364?[[e,u]]:[[e,364],[0,u-365]],lin=function(x0,x1){var o=[];for(var i=x0;i<=x1;i++)o.push(Xp(i).toFixed(1)+","+Yp(c[i]).toFixed(1));return o.join(" ");};
      var gr="";for(var m=0;m<12;m++){var gi=Math.round((Date.UTC(2025,m,1)-Date.UTC(2025,0,1))/864e5);gr+='<line class="spgr" x1="'+Xp(gi).toFixed(1)+'" x2="'+Xp(gi).toFixed(1)+'" y1="'+T+'" y2="'+(H-B)+'"/>'+(tel&&m%2?'':'<text class="spax" x="'+(Xp(gi)+3).toFixed(1)+'" y="'+(H-7)+'">'+MB[m]+'</text>');}
      var svg='<svg class="spsvg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Andamento medio nell\'anno">'+gr+pezzi.map(function(p){return '<rect class="spfin '+k+'" x="'+Xp(p[0]).toFixed(1)+'" y="'+T+'" width="'+(Xp(p[1])-Xp(p[0])).toFixed(1)+'" height="'+(H-T-B)+'" rx="4"/>';}).join("")+
        '<polyline class="spl" points="'+lin(0,364)+'"/>'+pezzi.map(function(p){return '<polyline class="splf '+k+'" points="'+lin(p[0],p[1])+'"/>';}).join("")+'</svg>';
      // prima e dopo: dal giorno della condivisione. L'ultima finestra iniziata da allora, con il prezzo vero.
      var dopo="";if(/^\d{4}-\d\d-\d\d$/.test(DC)&&DC<=oggi){var e1=DC.slice(0,4)+"-"+E;if(e1<DC)e1=(+DC.slice(0,4)+1)+"-"+E;var u1=C.piu(e1,G),ult=Z.d[Z.d.length-1];
        var corpo;if(e1>ult)corpo='<div><small>Dal vivo</small><b>—</b><span>La finestra si apre il '+gm(e1)+' '+e1.slice(0,4)+'.</span></div>';
        else{var i0=0;while(i0<Z.d.length&&Z.d[i0]<e1)i0++;i0=Math.max(0,i0-1);var fine=u1<ult?u1:ult,j=Z.d.length-1;while(j>0&&Z.d[j]>fine)j--;var r=(Z.p[j]/Z.p[i0]-1)*100;
          corpo='<div><small>Dal vivo, dal '+gm(e1)+' '+e1.slice(0,4)+(u1<ult?' al '+gm(u1):' a oggi')+'</small><b class="'+cl(r)+'">'+sg(r)+'</b><span>'+(u1<ult?'Finestra chiusa.':'Finestra in corso: giorno '+C.diffG(ult,e1)+' di '+G+'.')+'</span></div>';}
        dopo='<section class="spc spdopo"><h2>Prima e dopo</h2><div class="spd2"><div><small>La statistica alla condivisione ('+gm(DC)+' '+DC.slice(0,4)+')</small><b class="'+k+'">'+sg(f.media)+'</b><span>Rendimento medio in '+f.n+' anni, '+f.a_favore+' su '+f.n+' '+(su?'in rialzo':'in ribasso')+'.</span></div>'+corpo+'</div></section>';}
      var an=f.anni,mxa=Math.max.apply(0,an.map(function(x){return Math.abs(x[1]);}))||1;
      var bar='<div class="spbar" style="--n:'+an.length+'">'+an.map(function(x){return '<div><em class="'+cl(x[1])+'">'+sg(x[1],1)+'</em><i class="'+cl(x[1])+'" style="--h:'+Math.max(4,Math.abs(x[1])/mxa*100).toFixed(0)+'%"></i><span>'+String(x[0]).slice(2)+'</span></div>';}).join("")+'</div>';
      var term="/terminale/?stag="+encodeURIComponent(sym)+"&e="+E+"&g="+G+"&a="+encodeURIComponent(A);
      document.title=(X.n||sym)+": "+gm(f.entrata)+" → "+gm(f.uscita)+" · EdgeValor";
      art.innerHTML='<div class="sph"><b>'+esc(X.n||sym)+'</b><span>Stagionalità · '+a.dal+'–'+a.al+'</span><span class="spb '+(f.affidabile?"neu":"no")+'">'+(f.affidabile?"Regolare":"Non regolare")+'</span></div>'+
        '<h1>'+gm(f.entrata)+'<i>→</i>'+gm(f.uscita)+'</h1><p class="spsub">'+G+' giorni · storicamente '+((f.media==0||(f.media>0)==su)?(su?"al rialzo":"al ribasso"):(su?"sopra la media":"sotto la media"))+'</p>'+   /* v9.640 stessa regola del terminale (dicitura in 10c_stag_smart.js) */
        '<div class="spg"><section class="spc"><h2>L\'anno medio, da gennaio a dicembre</h2>'+svg+'</section>'+
        '<section class="spc"><h2>La finestra in '+f.n+' anni</h2><dl class="spn"><div><dt>Anni '+(su?"in rialzo":"in ribasso")+'</dt><dd class="'+k+'">'+f.a_favore+' su '+f.n+'</dd></div><div><dt>Rendimento medio</dt><dd class="'+cl(f.media)+'">'+sg(f.media)+'</dd></div>'+
        '<div><dt>Periodo qualsiasi</dt><dd>'+sg(f.tipico)+'</dd></div>'+(R?'<div><dt>Drawdown medio</dt><dd class="down">'+sg(R.medio)+'</dd></div><div><dt>Drawdown massimo</dt><dd class="down">'+sg(R.max)+'<small>'+R.maxAnno+'</small></dd></div>'+(R.vol!=null?'<div><dt>Volatilità annua</dt><dd>'+fx(R.vol,1)+'%</dd></div>':''):'')+'</dl>'+
        '<div class="spcta"><a class="spbtn" href="'+term+'">Apri nel terminale<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a><p>Cambia strumento, periodo e anni. Con la registrazione hai 7 giorni di Premium.</p></div></section></div>'+
        dopo+'<section class="spc" style="margin-top:16px"><h2>Anno per anno</h2>'+bar+'</section>';
      console.log("[EdgeValor] stagionalita condivisa",sym,f.entrata,f.uscita,A,"anni",f.a_favore+"/"+f.n);});
  }).catch(function(e){no("Dati non disponibili in questo momento. Riprova tra poco.");console.warn(e);});
})();</script>"""


def _stag_calcolo():
    """v9.631 il blocco di calcolo della Stagionalita' semplice (tra CALCOLO-INIZIO e CALCOLO-FINE di web/js/10c_stag_smart.js),
    da incollare nella pagina pubblica: un solo codice. "" se i segni non ci sono (la pagina non viene scritta)."""
    web = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")
    try:
        with open(os.path.join(web, "js", "10c_stag_smart.js"), encoding="utf-8") as fh:
            js = fh.read()
        i, j = js.index("/*CALCOLO-INIZIO"), js.index("/*CALCOLO-FINE*/")
        return js[i:j].replace("</script", "<\\/script")
    except (OSError, ValueError) as e:
        log.warning("stagionalita' condivisa: blocco di calcolo non trovato (%s)", e)
        return ""


def cornice(home):
    """(testa, piede) della home gia' costruita: le pagine pubbliche riusano stile, sfondo e pie' di pagina.
    None se la home non ha la forma attesa."""
    try:
        testa = home[:home.index("</head>")]
        piede = home[home.index("<footer"):home.index("</footer>") + 9]     # v9.499 anche <footer class="pd">
    except ValueError:
        return None
    piede = piede.replace('href="#', 'href="/#')
    # v8.39 tutti i collegamenti relativi della home (faq/, prezzi/, cot/...) diventano assoluti: nelle pagine interne
    # "faq/" portava a /prezzi/faq/ (pagina inesistente)
    piede = re.sub(r'href="(?![a-z]+:|/|\{)', 'href="/', piede)
    piede = piede.replace('href="/#faq"', 'href="/faq/"').replace('href="/#metodo"', 'href="/metodo/"').replace('href="/#accesso"', 'href="/prezzi/"')
    return testa, piede


def scrivi(cartella, percorso, titolo, desc, corpo, testa, piede, qui="", extra="", css="", head="", og=None):
    """Scrive cartella/<percorso>/index.html con la cornice della home. percorso senza slash ("cot/2026-11-10").
    css = regole in piu' per questa pagina, head = blocchi in piu' nella <head> (es. dati strutturati).
    og = {"titolo", "desc", "img"} (v9.495): anteprima del link su Telegram/WhatsApp/X con la SUA immagine e il SUO testo
    al posto di quelli della home (titolo e desc gia' sicuri per l'HTML)."""
    t = re.sub(r"<title>.*?</title>", lambda m: f"<title>{titolo}</title>", testa, count=1, flags=re.S)
    t = re.sub(r'<meta name="description" content="[^"]*">', lambda m: f'<meta name="description" content="{desc}">', t, count=1)
    t = re.sub(r'<link rel="canonical" href="[^"]*">', lambda m: f'<link rel="canonical" href="{SITO_PUBBLICO}{percorso}/">', t, count=1)
    t = re.sub(r'<script type="application/ld\+json">.*?</script>', "", t, flags=re.S)       # i dati strutturati sono della home
    t = re.sub(r'<meta property="og:(title|description|url)" content="[^"]*">', "", t)
    t = t.replace("</style>", CSS + css + "</style>", 1) + head
    if og:
        t = re.sub(r'<meta (?:property="og:(?:image[^"]*|type)"|name="twitter:(?:image|title|description)")[^>]*>\n?', "", t)
        t += (f'<meta property="og:title" content="{og["titolo"]}">\n<meta property="og:description" content="{og["desc"]}">\n'
              f'<meta property="og:url" content="{SITO_PUBBLICO}{percorso}/">\n<meta property="og:type" content="article">\n'
              f'<meta property="og:image" content="{og["img"]}">\n<meta property="og:image:alt" content="{og["titolo"]}">\n'
              f'<meta name="twitter:title" content="{og["titolo"]}">\n<meta name="twitter:description" content="{og["desc"]}">\n'
              f'<meta name="twitter:image" content="{og["img"]}">\n')
    html = (t + '</head>\n<body><div class="cielo"></div><div class="aurora a1"></div><div class="aurora a2"></div>\n' + testata(qui) +
            f'\n<main><div class="box pag">{corpo}</div></main>\n' + piede + "\n" + extra +
            # v9.611 statistiche anonime anche qui (prezzi, accesso, report COT, idee...): prima le avevano solo home e terminale
            "\n<script>" + statistiche() + "</script></body></html>")
    os.makedirs(os.path.join(cartella, percorso), exist_ok=True)
    with open(os.path.join(cartella, percorso, "index.html"), "w", encoding="utf-8") as fh:
        fh.write(html)
    return SITO_PUBBLICO + percorso + "/"


def fondatore(home):
    """Il riquadro "Il fondatore" della home (<div class="chi ...">), con il testo tutto aperto. "" se la home non lo ha."""
    m = re.search(r'<div class="chi appare">.*?</details></div>\s*</div>', home, re.S)
    if not m:
        log.warning("chi siamo: riquadro del fondatore non trovato nella home")
        return ""
    return m.group(0).replace('class="chi appare"', 'class="chi"').replace('<details class="chialtro">', '<details class="chialtro" open>')


def _idee_pubbliche():
    """v9.495 elenco delle idee pubbliche della Community (rpc idee_pubbliche_elenco, chiave pubblica): [] se non risponde.
    Serve per le pagine /idea/<id>/ con l'anteprima del link come TradingView (grafico, titolo, inizio dell'analisi)."""
    import json
    import urllib.request
    try:
        req = urllib.request.Request(SUPABASE_URL + "/rest/v1/rpc/idee_pubbliche_elenco", data=b"{}", method="POST",
                                     headers={"apikey": SUPABASE_PUBBLICA, "Authorization": "Bearer " + SUPABASE_PUBBLICA,
                                              "Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=25) as r:
            v = json.load(r)
        return v if isinstance(v, list) else []
    except Exception as e:                                   # mai bloccante: resta la pagina /idea/?id=
        log.warning(f"pagine pubbliche: elenco delle idee non letto ({type(e).__name__})")
        return []


def pagine_idee(cartella, testa, piede, extra, css, idee=None):
    """v9.495 (Ya, 19/12/2026: "il link condiviso come TradingView") una pagina per idea pubblica, /idea/<id>/, uguale a
    /idea/ ma con l'anteprima del link: immagine del grafico, "<titolo> su <mercato> di <autore>" e l'inizio dell'analisi.
    Scrive anche idea/elenco.json (id con la pagina pronta: il terminale usa il link bello solo per quelle).
    -> numero di pagine scritte."""
    import html as _h
    import json
    idee = _idee_pubbliche() if idee is None else idee
    fatte = []
    for x in idee:
        try:
            i = int(x["id"])
            titolo = _h.escape(f'{x.get("titolo") or ""} su {x.get("nome") or ""} di {x.get("nick") or "?"}'.strip(), quote=True)
            testo = " ".join(str(x.get("testo") or "").split())
            desc = _h.escape(testo[:197] + ("…" if len(testo) > 197 else ""), quote=True)
            img = SUPABASE_URL + "/storage/v1/object/public/istantanee/x/" + quote(str(x.get("img") or "")) + ".png"
            scrivi(cartella, f"idea/{i}", titolo + " · EdgeValor", desc, IDEA, testa, piede, extra=extra, css=css,
                   head='<meta name="robots" content="noindex">', og={"titolo": titolo, "desc": desc, "img": img})
            fatte.append(i)
        except Exception as e:
            log.warning(f"pagine pubbliche: pagina dell'idea {x.get('id')} non scritta ({type(e).__name__}: {e})")
    os.makedirs(os.path.join(cartella, "idea"), exist_ok=True)
    with open(os.path.join(cartella, "idea", "elenco.json"), "w", encoding="utf-8") as fh:
        json.dump({"id": fatte}, fh)
    log.info(f"pagine pubbliche: {len(fatte)} pagine di idee con anteprima del link")
    return len(fatte)


def _orari_json(nome, timeout=15):
    """Un file JSON del ramo "orari" (pubblico/<nome>): prima dal servizio principale, poi dalla copia di riserva
    (stessa regola del terminale, v9.634). None se non si legge: chi chiama salta lo strumento, mai un errore."""
    import json
    import urllib.request
    base = RAW_D1.split("d1/")[0]
    for u in (base + nome, base.replace("https://raw.githubusercontent.com/", "https://cdn.jsdelivr.net/gh/").replace("/orari/", "@orari/") + nome):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "EdgeValor"}), timeout=timeout) as r:
                return json.load(r)
        except Exception as e:
            log.info(f"pagine pubbliche: {nome} non letto da {u.split('/')[2]} ({type(e).__name__})")
    return None


def pagine_stag(cartella, testa, piede, extra, css, strumenti=None):
    """v9.637 (Ya, 26/12/2026: "l'anteprima ancora prima del click", come le Idee) una pagina per strumento,
    /stagionalita/<SIMBOLO>/, uguale a /stagionalita/ ma con l'anteprima del link: immagine con la curva media dell'anno e
    la prossima finestra (cot_radar/stag_img.py), titolo "Stagionalita' di <nome>".
    Scrive anche stagionalita/elenco.json (simboli con la pagina pronta: il terminale usa il link nuovo solo per quelli).
    strumenti = [(simbolo, nome, smart)] gia' letti (prove); None = si leggono dal ramo "orari", solo sul sito vero
    (serve GITHUB_REPOSITORY: nelle prove e in locale non si fa rete). -> numero di pagine scritte."""
    import html as _h
    import json
    from concurrent.futures import ThreadPoolExecutor
    try:                                              # v9.639 senza la libreria delle immagini (Pillow: c'e' nel giro del
        from . import stag_img                        #   sito, non in quello delle prove) niente anteprime, mai un errore:
    except ImportError as e:                          #   le pagine pubbliche si creano lo stesso e i link restano quelli di prima
        log.warning(f"pagine pubbliche: anteprime della stagionalita' saltate, libreria delle immagini assente ({e})")
        return 0
    if strumenti is None:
        strumenti = []
        if os.environ.get("GITHUB_REPOSITORY"):
            ind = _orari_json("indice.json") or {}
            simboli = [x.get("s") for x in ind.get("simboli") or [] if re.fullmatch(r"[A-Z0-9.\-]{2,20}", str(x.get("s") or ""))]
            with ThreadPoolExecutor(max_workers=8) as ex:                      # 73 file piccoli: letti insieme, pochi secondi
                for s, j in zip(simboli, ex.map(lambda s: _orari_json(s + ".json"), simboli)):
                    if j and j.get("smart"):
                        strumenti.append((s, j.get("n") or s, j["smart"]))
    fatte = []
    for s, nome, smart in strumenti:
        try:
            if not stag_img.crea(nome, smart, os.path.join(cartella, "stagionalita", s, "anteprima.jpg")):
                continue
            titolo = _h.escape(f"Stagionalità di {nome}", quote=True)
            desc = _h.escape(f"Andamento medio dell'anno e finestra stagionale di {nome}: quante volte è andata così e quanto ha reso.", quote=True)
            v = str((smart or {}).get("oggi") or "")                            # cambia a ogni ricalcolo: l'anteprima si rinnova
            scrivi(cartella, f"stagionalita/{s}", titolo + " · EdgeValor", desc, STAG, testa, piede, extra=extra, css=css,
                   head='<meta name="robots" content="noindex">',
                   og={"titolo": titolo, "desc": desc, "img": f"{SITO_PUBBLICO}stagionalita/{s}/anteprima.jpg?v={v}"})
            fatte.append(s)
        except Exception as e:
            log.warning(f"pagine pubbliche: pagina della stagionalita' di {s} non scritta ({type(e).__name__}: {e})")
    os.makedirs(os.path.join(cartella, "stagionalita"), exist_ok=True)
    with open(os.path.join(cartella, "stagionalita", "elenco.json"), "w", encoding="utf-8") as fh:
        json.dump({"s": fatte}, fh)
    log.info(f"pagine pubbliche: {len(fatte)} pagine di stagionalita' con anteprima del link")
    return len(fatte)


def pagina_404(cartella, testa, piede):
    """v9.495 pagina 404 del sito (prima c'era quella di GitHub): /idea/<id>/ non ancora generata -> /idea/?id=<id>
    (la pagina dell'idea si apre comunque), il resto -> messaggio con i collegamenti al terminale e alla home."""
    js = ('<script>(function(){var m=location.pathname.match(/^\\/idea\\/([0-9]{1,12})\\/?$/);'
          'if(m)location.replace("/idea/?id="+m[1]);})();</script>')
    corpo = ('<div class="intro"><h1>Pagina non trovata</h1><p>Il collegamento non esiste più o è scritto male.</p>'
             '<p><a class="btn pri" href="/terminale/">Apri il terminale</a> <a class="btn" href="/">Torna alla home</a></p></div>')
    scrivi(cartella, "_404", "Pagina non trovata · EdgeValor", "Pagina non trovata.", corpo, testa, piede,
           head='<meta name="robots" content="noindex">' + js)
    sorg = os.path.join(cartella, "_404", "index.html")
    os.replace(sorg, os.path.join(cartella, "404.html"))
    os.rmdir(os.path.join(cartella, "_404"))


def _rivedi():
    """v9.491 JS (web/js/44e_rivedi.js) e CSS (blocco RIVEDI di web/stile.css) del riquadro "Com'e' andata".
    Se mancano, la pagina /idea/ mostra solo l'immagine (nessun errore)."""
    web = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")
    try:
        with open(os.path.join(web, "js", "44e_rivedi.js"), encoding="utf-8") as fh:
            js = fh.read().replace("</script", "<\\/script")
        with open(os.path.join(web, "stile.css"), encoding="utf-8") as fh:
            css = fh.read()
        m = re.search(r"/\* RIVEDI inizio.*?\*/(.*?)/\* RIVEDI fine \*/", css, re.S)
        css = m.group(1).strip() if m else ""
        log.info(f"pagine pubbliche: riquadro com'e' andata {len(js)} caratteri JS, {len(css)} CSS")
        return js, css
    except OSError as e:
        log.info(f"pagine pubbliche: riquadro com'e' andata non letto ({e})")
        return "", ""


def crea(cartella, home):
    """Scrive le 4 pagine in cartella/<nome>/index.html partendo dall'HTML della home. -> elenco degli indirizzi (sitemap)."""
    c = cornice(home)
    if not c:
        log.warning("pagine pubbliche non create: la home non ha la forma attesa")
        return []
    testa, piede = c
    extra = {"accedi": JS_ACCEDI.replace("__API__", SUPABASE_URL).replace("__PUB__", SUPABASE_PUBBLICA).replace("__TERM__", SITO_PUBBLICO + "terminale/")}
    from . import domande                                    # v8.30 domande frequenti (fonte unica)
    fatte = []
    for nome, (titolo, desc, corpo) in PAGINE.items():
        corpo = corpo.replace("__FAQ__", domande.html(aperta=True))
        head = domande.dati_strutturati() if nome == "faq" else ""        # v8.30 FAQPage anche su /faq/
        css = ""
        if nome == "chi-siamo":                                  # v9.70 presentazione del fondatore presa dalla home, tutta aperta
            corpo, css = corpo.replace("__CHI__", fondatore(home)), CSS_CHI
            head = ('<script type="application/ld+json">{"@context":"https://schema.org","@type":"AboutPage","url":"' + SITO_PUBBLICO +
                    'chi-siamo/","name":"Chi siamo","inLanguage":"it","about":{"@id":"https://edgevalor.com/#org"},'
                    '"mainEntity":{"@id":"https://edgevalor.com/#fondatore"}}</script>')
        if nome == "prezzi":                                     # v9.18 campagna stagionale: striscia e offerta per Google
            from . import campagne
            c = campagne.in_vista()
            corpo = campagne.striscia(c, link="/terminale/?premium=1") + corpo
            head += campagne.dati_strutturati(c, MENSILE, ANNUALE * 12)
            if c and c["da"] <= datetime.now(ZoneInfo("Europe/Rome")):
                desc = f"{c['nome']}: " + campagne._testi(c)[0]
        fatte.append(scrivi(cartella, nome, titolo, desc, corpo, testa, piede, qui=nome, extra=extra.get(nome, ""), head=head, css=css))
    # v9.28 disiscrizione dalle offerte: pagina scritta ma NON restituita (fuori dalla sitemap) e fuori da Google
    scrivi(cartella, "offerte", "Email con le offerte · EdgeValor", "Scegli se ricevere le email con le offerte di EdgeValor.",
           OFFERTE, testa, piede, extra=JS_OFFERTE.replace("__API__", SUPABASE_URL), css=CSS_OFFERTE,
           head='<meta name="robots" content="noindex">')
    # v9.447 pagina delle immagini condivise: fuori dalla sitemap e da Google
    scrivi(cartella, "x", "Grafico condiviso · EdgeValor", "Un grafico condiviso dal terminale EdgeValor.",
           ISTANTANEA, testa, piede, extra=JS_ISTANTANEA.replace("__API__", SUPABASE_URL).replace("__RAW__", RAW_D1), css=CSS_ISTANTANEA,
           head='<meta name="robots" content="noindex">')
    # v9.490 pagina pubblica delle idee della Community: fuori dalla sitemap e da Google
    # v9.491 stesso riquadro "Com'e' andata" del terminale: JS e CSS copiati dai file del sito (un solo codice)
    js_rv, css_rv = _rivedi()
    scrivi(cartella, "idea", "Idea della Community · EdgeValor", "Un'analisi pubblicata nella Community di EdgeValor.",
           IDEA, testa, piede, extra="<script>" + js_rv + "</script>" + JS_IDEA.replace("__API__", SUPABASE_URL).replace("__PUB__", SUPABASE_PUBBLICA), css=CSS_IDEA + css_rv,
           head='<meta name="robots" content="noindex">')
    # v9.495 una pagina per idea pubblica con l'anteprima del link (fuori dalla sitemap) e la pagina 404 del sito
    pagine_idee(cartella, testa, piede, "<script>" + js_rv + "</script>" + JS_IDEA.replace("__API__", SUPABASE_URL).replace("__PUB__", SUPABASE_PUBBLICA), CSS_IDEA + css_rv)
    pagina_404(cartella, testa, piede)
    # v9.631 stagionalita' condivisa dal terminale (link pubblico), fuori dalla sitemap e da Google
    calc = _stag_calcolo()
    if calc:
        scrivi(cartella, "stagionalita", "Stagionalità condivisa · EdgeValor", "Una finestra stagionale condivisa dal terminale EdgeValor.",
               STAG, testa, piede, extra=JS_STAG.replace("__CALCOLO__", calc).replace("__RAW__", RAW_D1.split("orari/")[0]), css=CSS_STAG,
               head='<meta name="robots" content="noindex">')
        # v9.637 una pagina per strumento con l'anteprima del link (grafico della curva e prossima finestra)
        pagine_stag(cartella, testa, piede, JS_STAG.replace("__CALCOLO__", calc).replace("__RAW__", RAW_D1.split("orari/")[0]), CSS_STAG)
    # v9.499 pagina di stato dei servizi (collegata dal fondo pagina), fuori dalla sitemap e da Google
    scrivi(cartella, "stato", "Stato dei servizi · EdgeValor", "Stato dei servizi di EdgeValor: sito, prezzi, report COT, portafogli e accesso.",
           STATO, testa, piede, extra=JS_STATO.replace("__API__", SUPABASE_URL).replace("__PUB__", SUPABASE_PUBBLICA), css=CSS_STATO,
           head='<meta name="robots" content="noindex">')
    return fatte
