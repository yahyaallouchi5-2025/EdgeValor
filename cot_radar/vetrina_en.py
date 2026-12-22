# -*- coding: utf-8 -*-
"""
vetrina_en.py - v9.325 LANDING IN INGLESE (Ya, 10/12/2026: "landing subito in inglese, chiudila").

COME FUNZIONA (la via piu' semplice, un solo modello da mantenere):
  vetrina.html_home(..., lang="en") costruisce la home ITALIANA con i numeri veri e con le parti dinamiche gia' in
  inglese (domande, date, nomi dei mercati COT, prossimo evento); poi traduci() qui sotto:
    1) sostituisce i testi fissi del modello web/home.html con la tabella IT -> EN (prima le frasi piu' lunghe);
    2) nei soli testi visibili (mai dentro <style> o <script>) scrive i numeri all'inglese: 36.240 -> 36,240,
       −17,0% -> −17.0%, "36,240 €" -> "€36,240";
    3) sistema testa e link: lang="en", canonical /en/, hreflang, link interni assoluti, terminale in inglese.
  Se dopo la traduzione resta una frase italiana nota (controllo RESTI), la pagina inglese NON si pubblica: meglio
  nessuna pagina che una pagina mezza italiana (la home italiana esce comunque).
"""
import re

# testi fissi del modello (web/home.html) e frasi delle parti in JavaScript - IT esatto -> EN
TESTI = [
    # testa
    ("EdgeValor · Il portafoglio del mese in 10 minuti, con i dati", "EdgeValor · Your monthly portfolio in 10 minutes, backed by data"),
    ("EdgeValor è il terminale italiano di analisi quantitativa dei mercati: tre portafogli modello con ISIN, regole provate sui dati dal ",
     "EdgeValor is a quantitative market analysis terminal: three model portfolios with ISINs, rules tested on data since "),
    (" e risultati registrati dal vivo. Azionario globale, macro, paesi e report COT.",
     " and results recorded live. Global equities, macro, countries and COT reports."),
    ("Tre portafogli modello con ISIN, regole provate sui dati dal ", "Three model portfolios with ISINs, rules tested on data since "),
    (" e risultati registrati dal vivo. Analisi quantitativa, non opinioni.", " and results recorded live. Quantitative analysis, not opinions."),
    ("EdgeValor, terminale di analisi dei mercati", "EdgeValor, market analysis terminal"),
    ("Portafogli modello EdgeValor dal ", "EdgeValor model portfolios since "),
    ("Yahya Allouchi, fondatore di EdgeValor", "Yahya Allouchi, founder of EdgeValor"),
    # testata e apertura
    (">Come funziona<", ">How it works<"), (">Il grafico<", ">The chart<"), (">Simulatore<", ">Simulator<"), (">Strumenti<", ">Tools<"),
    (">Prezzi<", ">Pricing<"), (">Domande<", ">FAQ<"), (">Accedi<", ">Log in<"),
    ("Analisi quantitativa dei mercati", "Quantitative market analysis"),
    # v9.566 titolo dell'apertura su tre righe: si traduce tutto insieme (le righe si spezzano in punti diversi)
    ('<span>Il portafoglio </span><span>è solo il punto </span><em class="g">di partenza.</em>',
     '<span>The portfolio </span><span>is only the </span><em class="g">starting point.</em>'),
    ("Un portafoglio modello da replicare sul tuo broker. Regole provate dal ", "A model portfolio to replicate at your broker. Rules tested since "),
    (", risultati registrati dal vivo.", ", results recorded live."),
    ("Prova Premium per ", "Try Premium for "), (" giorni", " days"), ("Prova Premium", "Try Premium"),
    ("Guarda il terminale", "See the terminal"),
    ("Solo email", "Email only"), ("Senza carta", "No card"), ("Nessun rinnovo automatico", "No automatic renewal"),
    (">Conservativo<", ">Conservative<"), (">Moderato<", ">Moderate<"), (">Aggressivo<", ">Aggressive<"),
    (" · costi inclusi", " · costs included"), (">oggi<", ">today<"),
    ("Rendimento annuo", "Annual return"), ("media dal ", "average since "), ("Drawdown massimo", "Maximum drawdown"),
    ("Mesi positivi", "Positive months"), ("su tutti i mesi", "of all months"),
    ("Prossima rotazione", "Next rotation"), ("Ribilanciamento mensile", "Monthly rebalancing"),
    ("Non gestiamo denaro", "We don't manage money"), ("Compri tu, dal tuo broker", "You buy, at your broker"),
    ("Senza leva", "No leverage"), ("Solo ETF e azioni", "ETFs and stocks only"),
    ("Dati dal ", "Data since "), ("Fuori campione dal ", "Out of sample since "),
    ("Tutto registrato", "Everything recorded"), ("Anche i mesi negativi", "Negative months too"),
    # come funziona
    ("Tre passi. Una volta al mese.", "Three steps. Once a month."),
    ("Pensato per chi parte da zero e non vuole passare le ore davanti ai grafici.",
     "Built for beginners who don't want to spend hours in front of charts."),
    ("Scegli il profilo", "Choose your profile"),
    ("Conservativo, Moderato o Aggressivo, in base al drawdown che sei disposto ad accettare.",
     "Conservative, Moderate or Aggressive, based on the drawdown you are willing to accept."),
    ("Questionario di 1 minuto", "1-minute questionnaire"), ("Copia gli ISIN", "Copy the ISINs"),
    ("Il terminale ti dice cosa comprare e quante quote, sul tuo capitale. Funziona con qualsiasi broker.",
     "The terminal shows which instruments and how many units, for your capital. Works with any broker."),
    ("ETF e azioni in euro", "ETFs and stocks in euros"), ("Segui la rotazione", "Follow the rotation"),
    ("A inizio mese ti indica cosa cambia. Il resto del mese non devi fare nulla.",
     "At the start of the month it shows what changes. The rest of the month there is nothing to do."),
    ("Avviso e conto alla rovescia", "Alert and countdown"), ("Ribilanciamento del portafoglio.", "Portfolio rebalancing."),
    ("Rotazione mensile: mantieni ciò che resta, compri ciò che entra, vendi ciò che esce.",
     "Monthly rotation: keep what stays, buy what comes in, sell what goes out."),
    (">Azioni USA<", ">US stocks<"), (">Treasury 10 anni<", ">10-year Treasury<"), (">Oro<", ">Gold<"),
    (">Azioni emergenti<", ">Emerging stocks<"), (">Liquidità<", ">Cash<"), (">Azioni europee<", ">European stocks<"),
    (">Resta<", ">Stays<"), (">Esce<", ">Out<"), (">Entra<", ">In<"),
    ("Esempio di rotazione", "Rotation example"), ("restano ·", "stay ·"), ("esce ·", "out ·"), ("</b> entra</span>", "</b> in</span>"),
    ("da 10.000 € nel ", "from 10.000 € in "),
    ("Registro dal vivo", "Live record"), ("Ogni mese registrato, anche quelli negativi. Niente ritocchi.",
     "Every month recorded, negative ones too. No retouching."),
    (" a oggi · in totale, in euro", " to today · total, in euros"),
    ("Storico simulato dal ", "Simulated history since "),
    (" con commissioni, spread e costi degli ETF. I risultati passati non garantiscono quelli futuri.",
     " with commissions, spreads and ETF costs. Past results do not guarantee future results."),
    # grafico
    ("Vuoi approfondire? C'è il terminale completo.", "Want to go deeper? The full terminal is there."),
    ("Un'azione · ", "A stock · "),   # v9.433 scheda del grafico di un'azione
    ("Il nostro grafico su ogni mercato: candele giornaliere, settimanali e mensili, indicatori a scelta e alert con un tocco.",
     "Our chart on every market: daily, weekly and monthly candles, indicators of your choice and one-tap alerts."),
    (">Indicatori<", ">Indicators<"), ("Alert sul prezzo", "Price alerts"), ("Notizie sul grafico", "News on the chart"),
    ("Profili salvati", "Saved layouts"), (" giornaliero con un alert", " daily with an alert"), ("Grafico ", "Chart "),
    ('<button class="on">G</button><button>S</button><button>M</button>', '<button class="on">D</button><button>W</button><button>M</button>'),
    # strumenti
    ("Oltre il portafoglio", "Beyond the portfolio"), ("I dati che ti servono. Niente di più.", "The data you need. Nothing more."),
    ("Alert sugli earnings", "Earnings alerts"),
    ("Le aziende della tua watchlist: ti avvisiamo appena escono i conti.", "Companies on your watchlist: we alert you as soon as results are out."),
    ("Conti usciti · utile sopra le stime", "Results out · earnings above estimates"),
    ("La tua watchlist · adesso", "Your watchlist · now"), ("Acquisti di un insider", "Insider purchase"),
    ("La tua watchlist · ieri", "Your watchlist · yesterday"),
    ("Opportunità su indici ed ETF", "Index and ETF setups"),
    ("Fuori dal portafoglio: quando entrare, tenere e uscire, con l'ISIN da copiare.",
     "Outside the portfolio: entry and exit thresholds, with the ISIN to copy."),
    (">1 · Entrata<", ">1 · Entry<"), (">2 · Mantieni<", ">2 · Hold<"), (">3 · Liquida<", ">3 · Sell<"),
    ("Dove si posizionano i grandi", "Where the big players are positioned"),
    ("Speculatori e grandi investitori, ogni settimana.", "Speculators and large investors, every week."),
    ("Tutti i mercati, un posto", "All markets, one place"), ("Ogni scheda con la sua analisi.", "Every tab with its own analysis."),
    (">Stagionalità<", ">Seasonality<"), (">Volatilità<", ">Volatility<"), (">Correlazioni<", ">Correlations<"),
    (">Paesi<", ">Countries<"), ("Potere d'acquisto", "Purchasing power"),
    ("Inflazione, carburanti, bollette e mutuo. Con la community.", "Inflation, fuel, utility bills and mortgages. With the community."),
    (">Benzina<", ">Petrol<"), (">Gasolio<", ">Diesel<"),
    ("Commenta cosa vedi nel tuo paese", "Comment on what you see in your country"),
    # fondatore e fiducia
    ("Ho costruito EdgeValor per investire con regole chiare, senza rumore né previsioni. Ogni numero che vedi qui è lo stesso che uso per gestire il mio portafoglio personale.",
     "I built EdgeValor to invest with clear rules, without noise or predictions. Every number you see here is the same one I use to manage my personal portfolio."),
    ("· Fondatore di EdgeValor · Analisi quantitativa dal 2019", "· Founder of EdgeValor · Quantitative analysis since 2019"),
    ("Non siamo un broker", "We are not a broker"), ("Non chiediamo denaro da investire", "We never ask for money to invest"),
    ("Ti scriviamo solo se sei registrato", "We only email registered users"),
    # prezzi
    ("Inizia con ", "Start with "), (" giorni di Premium.", " days of Premium."), ("Poi scegli tu. Nessun rinnovo nascosto.", "Then you decide. No hidden renewals."),
    (">Annuale<", ">Yearly<"), (">Mensile<", ">Monthly<"), ("per sempre", "forever"),
    ("Quadro economico e clima di mercato", "Economic overview and market sentiment"), ("Paesi del mondo", "Countries of the world"), ("Anche nel Basic", "Also in Basic"),
    ("Andamento dei portafogli", "Portfolio performance"), ("Inizia con Basic", "Start with Basic"),
    (" GIORNI DI PROVA", "-DAY TRIAL"), ("/ mese", "/ month"), (" all'anno · €", " a year · €"),
    ("Paghi mese per mese, disdici quando vuoi", "Pay monthly, cancel anytime"),
    ("Portafogli completi", "Full portfolios"), (": pesi, ISIN e quote", ": weights, ISINs and units"),
    ("Azionario globale", "Global equities"), (", aziende ed ETF", ", companies and ETFs"),
    ("Analisi sul grafico EdgeValor e backtest", "Analysis on the EdgeValor chart and backtests"), ("Community e notifiche in app", "Community and in-app notifications"),
    ("Stagionalità, volatilità e correlazioni", "Seasonality, volatility and correlations"),
    ("Alert su watchlist, earnings e insider", "Watchlist, earnings and insider alerts"), ("Tutto il Basic", "Everything in Basic"),
    # domande e chiusura
    ("Prima di entrare.", "Before you start."), ("Il prossimo portafoglio parte il", "The next portfolio starts on"),
    ("Entra adesso e arriva alla rotazione con il tuo profilo già scelto.", "Join now and reach the rotation with your profile already chosen."),
    (">Chi siamo<", ">About us<"), (">Il metodo<", ">The method<"), (">Report COT<", ">COT reports<"),
    (">Termini<", ">Terms<"), (">Avvertenze<", ">Risk notice<"), (">Recensioni<", ">Reviews<"),
    (">Canale Telegram<", ">Telegram channel<"), ("<span>Seguici</span>", "<span>Follow us</span>"), ("EdgeValor su Instagram", "EdgeValor on Instagram"), ("Canale Telegram di EdgeValor", "EdgeValor Telegram channel"), ("Vuoi scrivermi? Telegram", "Want to write to me? Telegram"),
    ("Piattaforma a finalità esclusivamente educativa e informativa: non è un intermediario finanziario né un servizio di consulenza. "
     "Le analisi non costituiscono raccomandazioni personalizzate. Investire comporta il rischio di perdere parte o tutto il capitale; "
     "i risultati passati non garantiscono quelli futuri.",
     "A platform for educational and informational purposes only: it is not a financial intermediary or an advisory service. "
     "The analyses are not personalised recommendations. Investing involves the risk of losing part or all of your capital; "
     "past results do not guarantee future results."),
    ('<a href="en/" hreflang="en" lang="en">English</a>', '<a href="/" hreflang="it" lang="it">Italiano</a>'),
    # v9.499 fondo pagina unico (vetrina.PIEDE)
    ('<a href="/en/" hreflang="en" lang="en">English</a>', '<a href="/" hreflang="it" lang="it">Italiano</a>'),
    ("Analisi quantitativa dei mercati: portafogli modello, azionario, macro, paesi e report COT. Dati, non opinioni.",
     "Quantitative market analysis: model portfolios, equities, macro, countries and COT reports. Data, not opinions."),
    ('aria-label="Prodotto"><h4>Prodotto<', 'aria-label="Product"><h4>Product<'),
    ('aria-label="Società"><h4>Società<', 'aria-label="Company"><h4>Company<'),
    ('aria-label="Politiche e sicurezza"><h4>Politiche e sicurezza<', 'aria-label="Policies and security"><h4>Policies and security<'),
    (">Il terminale<", ">The terminal<"), (">Report COT settimanali<", ">Weekly COT reports<"),
    (">Domande frequenti<", ">FAQ<"), (">Contatti<", ">Contact<"), (">Fonti dei dati<", ">Data sources<"),
    (">Recensioni su Trustpilot<", ">Reviews on Trustpilot<"), (">Termini di utilizzo<", ">Terms of use<"),
    (">Avvertenze sui rischi<", ">Risk notice<"), (">Privacy e statistiche<", ">Privacy and analytics<"),
    (">Diritto d'autore<", ">Copyright<"), (">Stato dei servizi<", ">Service status<"),
    ("EdgeValor · Tutti i diritti riservati", "EdgeValor · All rights reserved"),
    ("<b>AVVERTENZA E RISCHIO DI INVESTIMENTO</b>", "<b>INVESTMENT RISK WARNING</b>"),
    ("EdgeValor è una piattaforma a finalità esclusivamente educativa e informativa, dedicata allo studio e all’analisi dei mercati finanziari. "
     "Non è un intermediario finanziario né un prestatore di servizi di investimento. Le informazioni, le analisi, gli indicatori, i segnali, "
     "i punteggi e le elaborazioni statistiche presenti sulla piattaforma non costituiscono consulenza finanziaria, raccomandazioni "
     "personalizzate o sollecitazioni all’investimento. I modelli e le elaborazioni hanno natura statistica e non garantiscono risultati "
     "futuri. Le performance passate non sono indicative di quelle future. Investire comporta il rischio di perdere parte o tutto il "
     "capitale. Nel caso di strumenti a leva, futures, forex e CFD, le perdite possono anche superare il capitale inizialmente investito. "
     "Ogni decisione di investimento deve essere valutata autonomamente dall’utente, che ne assume la piena responsabilità.",
     "EdgeValor is a platform for educational and informational purposes only, dedicated to the study and analysis of financial markets. "
     "It is not a financial intermediary or an investment services provider. The information, analyses, indicators, signals, scores and "
     "statistical outputs on the platform do not constitute financial advice, personalised recommendations or solicitations to invest. "
     "Models and outputs are statistical in nature and do not guarantee future results. Past performance is not indicative of future "
     "results. Investing involves the risk of losing part or all of your capital. With leveraged instruments, futures, forex and CFDs, "
     "losses can exceed the capital initially invested. Every investment decision must be assessed independently by the user, who "
     "takes full responsibility for it."),
]

# frasi italiane che NON devono restare nella pagina inglese (controllo finale: se ne resta una, niente pagina EN)
RESTI = ["Seguici", "Tutti i diritti", "Avvertenze sui rischi", "Stato dei servizi", "AVVERTENZA", "Prova Premium", "Come funziona", "Drawdown massimo", "Rendimento annuo", "Prossima rotazione", "Disdici",
         "Ribilanciamento", "Registro dal vivo", "Inizia con", "per sempre", "Domande", "costi inclusi", "Esempio di rotazione",
         "Il portafoglio del mese", "punto di partenza", "Un portafoglio modello", "Non siamo un broker", "Potere d'acquisto", "Mantieni", "Liquida", "gennaio", "novembre", " nel ", "Dal ", "entra"]

MESI_EN = ("January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
           "November", "December")
GIORNI_EN = ("Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun")
# prossimo evento del grafico (agenda.py, per codice)
EVENTI_EN = {"fomc": "Fed", "ecb": "ECB", "us-nfp": "US payrolls", "us-cpi": "US CPI", "us-pce": "US PCE", "us-ppi": "US PPI",
             "us-gdp": "US GDP", "us-retail-sales": "US retail sales", "us-durable": "US durable goods",
             "us-claims": "US jobless claims", "us-jolts": "US JOLTS", "us-ism-manufacturing": "US ISM manufacturing",
             "us-ism-services": "US ISM services", "eu-cpi": "Eurozone CPI"}
LINK_INTERNI = ("chi-siamo/", "metodo/", "cot/", "prezzi/", "faq/", "legale/")


def domande(v):
    """Le 6 domande della home in inglese (stessi numeri della versione italiana)."""
    return [("What is EdgeValor?",
             f"A quantitative analysis terminal: model portfolios with ISINs, global equities, macro, countries and COT "
             f"reports, with rules tested on data since {v['dal']}."),
            ("Do I need experience?",
             "No. Choose your profile with a one-minute questionnaire and copy the ISINs into your broker. Once a month "
             "the terminal shows what changes."),
            ("Does EdgeValor manage my money?",
             "No. EdgeValor is not a broker, never asks for money to invest and never touches your account: you buy, at "
             "your broker."),
            ("Do the results include costs?",
             f"Yes: commissions, spreads and ETF costs are included. The history starts in {v['dal']} and has been "
             f"verified out of sample since {v['oos']}; since {v['reg_dal']} every month is recorded live, negative ones too."),
            ("How much does it cost?",
             f"Basic has no cost. Premium costs €{v['p_mese']} a month or €{v['p_anno']} a year, with a "
             f"{v['prova']}-day trial and no card."),
            ("Can I lose money?",
             "Yes. Any investment can lose value and past results do not guarantee future results. EdgeValor is for "
             "educational purposes and is not financial advice.")]


def data_en(d):
    """datetime -> "2 November 2026"."""
    return f"{d.day} {MESI_EN[d.month - 1]} {d.year}"


def _numeri(t):
    """Numeri all'inglese in un testo visibile: 36.240 -> 36,240 ; 6,3% -> 6.3% ; "36,240 €" -> "€36,240"."""
    t = re.sub(r"(?<=\d)\.(?=\d{3}(?!\d))", "\x00", t)          # punto delle migliaia (segnaposto)
    t = re.sub(r"(?<=\d),(?=\d)", ".", t).replace("\x00", ",")
    return re.sub(r"(?<![\d.,])([+−-]?)(\d[\d,]*(?:\.\d+)?) €", r"\1€\2", t)


def _testi_visibili(html, f):
    """Applica f solo ai testi fuori dai tag e fuori da <style>/<script>."""
    out, i = [], 0
    for m in re.finditer(r"<!--.*?-->|<(style|script)\b.*?</\1>|<[^>]+>", html, re.S | re.I):
        out.append(f(html[i:m.start()]))
        out.append(m.group(0))
        i = m.end()
    out.append(f(html[i:]))
    return "".join(out)


def traduci(html):
    """Home italiana (gia' con le parti dinamiche in inglese) -> home inglese. None se resta del testo italiano."""
    for it, en in sorted(TESTI, key=lambda p: -len(p[0])):
        html = html.replace(it, en)
        html = html.replace(it.replace("'", "&#x27;"), en.replace("'", "&#x27;"))   # testi passati da escape()
    html = re.sub(r">Dal (\d{1,2} [A-Z][a-z]+ \d{4}) to today", r">From \1 to today", html)
    html = _testi_visibili(html, _numeri)
    # testa e link: lingua, indirizzo canonico, versioni linguistiche, link interni assoluti, terminale in inglese
    html = html.replace('<html lang="it">', '<html lang="en">').replace('content="it_IT"', 'content="en_US"')
    html = html.replace('<link rel="canonical" href="https://edgevalor.com/">', '<link rel="canonical" href="https://edgevalor.com/en/">')
    html = html.replace('<meta property="og:url" content="https://edgevalor.com/">', '<meta property="og:url" content="https://edgevalor.com/en/">')
    for p in LINK_INTERNI:
        html = html.replace(f'href="{p}', f'href="/{p}')
    html = html.replace('var dest="terminale/"', 'try{localStorage.setItem("ebLang","en");}catch(e){}var dest="/terminale/"')
    html = html.replace('"inLanguage":"it"', '"inLanguage":"en"')
    visibile = re.sub(r"<!--.*?-->|<(style|script)\b.*?</\1>|<[^>]+>", " ", html, flags=re.S | re.I)
    resti = [r for r in RESTI if r in visibile]
    if resti:
        from .log import log
        log.warning("landing inglese non pubblicata: testo italiano rimasto %s", resti[:5])
        return None
    return html


def hreflang():
    """Link alle due versioni della home (stessi in entrambe le pagine)."""
    return ('<link rel="alternate" hreflang="it" href="https://edgevalor.com/">'
            '<link rel="alternate" hreflang="en" href="https://edgevalor.com/en/">'
            '<link rel="alternate" hreflang="x-default" href="https://edgevalor.com/">')
