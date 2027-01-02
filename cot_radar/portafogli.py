# -*- coding: utf-8 -*-
"""
portafogli.py - TRE PORTAFOGLI MODELLO A ROTAZIONE MENSILE (solo acquisto, strumenti spot tipo ETF/ETC)

IDEA
  L'investitore sceglie un profilo (conservativo, moderato, aggressivo) e ogni mese riceve la lista di cosa
  tenere e con che peso. Il profilo decide QUALI mercati sono ammessi e QUANTO rischio si accetta
  (volatilita' obiettivo -> drawdown storico atteso). Ogni ~30 giorni (primo giorno di borsa del mese) il
  portafoglio ruota: restano i mercati ancora favorevoli, escono gli altri, entrano i nuovi.

REGOLE, VERSIONE 3 (dal 28/10/2026; la base e' la versione 2, scelta guardando SOLO lo storico 2006-2015)
  Cambi della v3: quota azioni scelte 5/10/15%, difesa con piu' liquidita' e oro, Treasury e oro SEMPRE presenti
  (niente filtro di trend), ribilancio lento (scambi solo se cambia un mercato o a inizio trimestre).
  ATTENZIONE, onesta': la v3 e' stata decisa guardando TUTTO lo storico 2006-2026, quindi per la v3 il periodo
  "fuori campione" dal 2016 non e' piu' cieco. L'unica verifica davvero pulita e' la linea LIVE (dal 2/11/2026).
  1. Ogni profilo ha una BASE fissa di mercati e pesi (indici azionari, Treasury, oro; Nasdaq, emergenti e
     Bitcoin nell'aggressivo), comprabili a pronti con ETF/ETC. Prezzi rettificati (dividendi inclusi) Yahoo.
  2. FILTRO DI TREND a ogni rotazione mensile: se il prezzo di un mercato e' sotto la sua media a 200 giorni,
     il suo peso va "in pausa" in liquidita' (Treasury 1-3 anni) fino a quando torna sopra. Solo acquisti.
     Dalla v3 il filtro vale per azioni e Bitcoin; Treasury e oro (SEMPRE) restano sempre in portafoglio.
  3. Il punteggio COT di ogni mercato e' mostrato accanto come informazione, ma NON decide i pesi: nello
     storico 2006-2015 il filtro COT (da solo, come conferma o come veto) peggiorava il rendimento a parita'
     di rischio, mentre il filtro di trend dimezzava le cadute (vedi README, "Portafogli modello").
  4. Costi: 0,10% sul capitale che cambia a ogni ribilanciamento.
  5. (v8.33) Ribilanciamento con soglia: si corregge solo uno strumento lontano di almeno 2 punti dal suo peso.
  VERSIONE 1 (ritirata): ingresso solo con COT da BUY + trend e pesi a volatilita' obiettivo. Fuori campione
  rendeva 1-2% l'anno contro l'8% del 60/40, quasi sempre in liquidita'. Le sue rotazioni restano in
  storico/portafogli/rotazioni.json; la versione 2 in rotazioni_v2.json; la versione 3 registra in rotazioni_v3.json.

VERIFICA ONESTA
  - STORICO: dal primo anno con dati sufficienti fino al 31/12/2015;
  - FUORI CAMPIONE (OOS): dal 2016 a oggi, con le STESSE regole (mai ritoccate guardando questo periodo);
  - LIVE: dalla prima rotazione pubblicata sul sito. Ogni rotazione viene salvata nell'archivio
    (storico/portafogli/rotazioni_v2.json) e non viene mai riscritta: la linea live non si puo' "aggiustare".

DATI: storico/yahoo/<TICKER>.csv (copia dei prezzi Yahoo, aggiornata al massimo una volta al giorno).
  Se Yahoo non risponde si usa la copia salvata; senza copia il portafoglio non viene mostrato.
  ATTENZIONE: i termini d'uso di Yahoo riguardano l'uso personale; per un servizio commerciale conviene
  passare a un fornitore con licenza (basta cambiare scarica_yahoo()).

DEBUG: python -c "from cot_radar import portafogli; help(portafogli.calcola)"
"""
import csv
import json
import math
import os
import time
import urllib.parse
import urllib.request
from bisect import bisect_left
from datetime import date, datetime, timedelta, timezone

from .backtest import punteggi
from .calcoli import data_yahoo
from .config import ASSETS, PREZZI_YAHOO, ROOT
from .cot import cot_series
from .log import log

CARTELLA = os.path.join(ROOT, "storico")
YAHOO = "https://query1.finance.yahoo.com/v8/finance/chart/{t}?{q}"

# (chiave COT, ticker Yahoo per lo storico, nome, strumento da comprare, classe)
UNIVERSO = [
    ("SP500", "SPY", "S&P 500", "ETF S&P 500", "azioni"),
    ("NASDAQ", "QQQ", "Nasdaq-100", "ETF Nasdaq-100", "azioni"),
    ("DOW", "DIA", "Dow Jones", "ETF Dow Jones", "azioni"),
    ("RUSSELL", "IWM", "Russell 2000", "ETF Russell 2000 (piccole aziende USA)", "azioni"),
    ("EAFE", "EFA", "Azioni Europa e Asia", "ETF MSCI EAFE (Paesi sviluppati esclusi USA)", "azioni"),
    ("EM", "EEM", "Azioni emergenti", "ETF MSCI Emerging Markets", "azioni"),
    ("US10Y", "IEF", "Treasury 10 anni", "ETF Treasury USA 7-10 anni", "obbligazioni"),
    ("USBOND", "TLT", "Treasury 30 anni", "ETF Treasury USA 20+ anni", "obbligazioni"),
    ("GOLD", "GLD", "Oro", "ETC oro fisico", "metalli"),
    ("SILVER", "SLV", "Argento", "ETC argento fisico", "metalli"),
    ("PLATINUM", "PPLT", "Platino", "ETC platino fisico", "metalli"),
    ("COPPER", "CPER", "Rame", "ETC rame", "materie prime"),
    ("WTI", "USO", "Petrolio WTI", "ETC petrolio WTI", "materie prime"),
    ("NATGAS", "UNG", "Gas naturale", "ETC gas naturale", "materie prime"),
    ("CORN", "CORN", "Mais", "ETC mais", "materie prime"),
    ("WHEAT", "WEAT", "Grano", "ETC grano", "materie prime"),
    ("SOY", "SOYB", "Soia", "ETC soia", "materie prime"),
    ("BTC", "BTC-USD", "Bitcoin", "ETP Bitcoin (o Bitcoin a pronti)", "crypto"),
    ("ETH", "ETH-USD", "Ether", "ETP Ether (o Ether a pronti)", "crypto"),
]
# v9.270 etichetta: nei numeri in euro la liquidita' matura il tasso BCE sui depositi (tasso_liquidita), come XEON.
#   SHY (Treasury USA 1-3 anni) resta solo il prezzo tecnico per le simulazioni in dollari e i dati mancanti.
LIQUIDITA = ("CASH", "SHY", "Liquidità", "Liquidità in euro al tasso BCE (XEON)", "liquidita")
# Quota "Azioni scelte": 5 titoli dell'Azionario a pari peso, scelti ogni mese da satellite.py (workflow delle azioni).
# Nei calcoli e' un mercato sintetico "SAT": prezzo costruito dai rendimenti mensili dello storico simulato e, dal
# live, dai prezzi giornalieri dei titoli registrati (vedi serie_satellite()).
AZIONI_SCELTE = ("AZ", "SAT", "Azioni scelte", "Fino a 20 azioni dell'Azionario a pari peso", "azioni singole")   # v7.61
# Prezzi in piu' che NON entrano nei portafogli: servono alla scheda Correlazioni (correlazioni.py) -> settori USA
# (ETF SPDR) e dollaro (UUP). Scaricati e salvati insieme agli altri, una volta al giorno.
EXTRA = ["XLK", "XLC", "XLY", "XLF", "XLI", "XLE", "XLB", "XLV", "XLP", "XLU", "XLRE", "UUP"]
# v7.66 serie che servono SOLO all'archivio (quadro economico, ciclo del debito, economie leggono yahoo/_GSPC.csv):
# si scaricano ma non entrano nei prezzi dei portafogli. Prima nessuno aggiornava piu' quel file (fermo al 23/10/2026).
#   v7.67: + gli ETF delle borse dei paesi emergenti (paesi.ETF), per la tabella "Paesi emergenti" della Dashboard.
from .paesi import ETF as _ETF_PAESI   # noqa: E402
# v8.69 gli ETF dei paesi gia' usati dai portafogli (SPY) restano nella lista principale, non solo in archivio
SOLO_ARCHIVIO = ["^GSPC"] + sorted(set(_ETF_PAESI.values()) - {u[1] for u in UNIVERSO} - {LIQUIDITA[1]} - set(EXTRA))
BENCH = (("SPY", 0.6), ("IEF", 0.4))          # confronto: classico 60% azioni USA + 40% Treasury, ribilanciato
# v8.55 RIFERIMENTO PER PROFILO (decisione di Ya): stessa quota di azioni del profilo, in azioni MONDIALI (USA,
#   Europa/Asia, emergenti con pesi fissi vicini a quelli dell'indice mondiale) e il resto in Treasury 10 anni,
#   ribilanciato ogni mese e misurato come i portafogli (euro, acquisto prudente). Grafico e tabella dello Storico;
#   Rotazioni, beta e alfa restano contro l'S&P 500.
AZ_MONDO = (("SPY", .65), ("EFA", .25), ("EEM", .10))
BENCH_PROFILO = {"conservativo": .30, "moderato": .50, "aggressivo": .80}


def bench_profilo(quota):
    """Pesi del riferimento con 'quota' di azioni mondiali e il resto in Treasury 10 anni."""
    pesi = {t: round(w * quota, 4) for t, w in AZ_MONDO}
    pesi["IEF"] = round(1 - quota, 4)
    return pesi
TUTTI = {u[0]: u for u in UNIVERSO + [LIQUIDITA, AZIONI_SCELTE]}
# STRUMENTI DA COMPRARE IN EUROPA: gli ETF USA usati per i calcoli (SPY, QQQ, ...) non si possono comprare da un
# conto europeo (manca il documento KID), quindi per ogni mercato si indica un equivalente UCITS / ETC / ETP con ISIN
# (da cercare nell'app del broker). Verificati il 27/10/2026. Classe di accumulo (Acc) dove esiste.
# chiave -> (nome del prodotto, ISIN, nota facoltativa)
STRUMENTI_UE = {
    "SP500": ("iShares Core S&P 500 UCITS ETF (Acc)", "IE00B5BMR087", None),
    "NASDAQ": ("iShares Nasdaq 100 UCITS ETF (Acc)", "IE00B53SZB19", None),
    "EAFE": ("Xtrackers MSCI World ex USA UCITS ETF 1C", "IE0006WW1TQ4",
             "include anche il Canada: è l'equivalente UCITS più vicino all'MSCI EAFE"),
    "EM": ("iShares Core MSCI EM IMI UCITS ETF (Acc)", "IE00BKM4GZ66", None),
    "US10Y": ("iShares $ Treasury Bond 7-10yr UCITS ETF (Acc)", "IE00B3VWN518", None),
    # v9.175 TREASURY COPERTI DAL CAMBIO (Ya, 03/12/2026; studi/studio_trimestrale_tasse_copertura.py): dalla rotazione
    #   di gennaio 2027 il modello compra la classe EUR Hedged. Chi ha gia' la classe senza copertura NON vende
    #   ("prima l'acquisto"): i due ETF contano come lo stesso mercato (EQUIV in 21_portafogli.js).
    "US10Y_H": ("iShares $ Treasury Bond 7-10yr UCITS ETF EUR Hedged (Acc)", "IE000K1VI152",
                "coperto dal cambio: segue i Treasury senza l'effetto euro/dollaro"),
    "GOLD": ("iShares Physical Gold ETC", "IE00B4ND3602", None),
    "BTC": ("iShares Bitcoin ETP", "XS2940466316", None),
    "COPPER": ("WisdomTree Copper (ETC)", "GB00B15KXQ89", "segue i future sul rame: il prezzo include il costo del rinnovo dei contratti"),
    "WTI": ("WisdomTree WTI Crude Oil (ETC)", "GB00B15KXV33", "segue i future sul petrolio WTI: il prezzo include il costo del rinnovo dei contratti"),
    # v7.6 VERSIONE COMPATTA (capitali sotto COMPATTO_SOTTO euro): stesso indice S&P 500 con una quota piu' piccola
    # (Vanguard, Xetra VUAA, ~100-120 euro contro ~700 di SXR8), verificato il 08/11/2026. Non e' un mercato del modello.
    "SP500C": ("Vanguard S&P 500 UCITS ETF (USD) Accumulating", "IE00BFMXXD54",
               "stesso indice S&P 500 con una quota più piccola: per capitali sotto 10.000 €"),
    "CASH": ("Xtrackers II EUR Overnight Rate Swap UCITS ETF 1C", "LU0290358497",
             "liquidità in euro al tasso BCE sui depositi (0% quando il tasso è negativo)"),
}

# I tre profili: stesso motore, rischio diverso. BASE fissa di ETF (chiave -> peso relativo, somma 1) e quota di
# AZIONI SCELTE ("az"): i pesi reali sono base x (1 - az) + az nelle 5 azioni. dd = caduta di riferimento del profilo.
# VERSIONE 3 (28/10/2026, studio tools/backtest_varianti.py, variante "E"):
#   - azioni scelte ridotte a 5/10/15% (prima 10/20/40%): meno rischio sul singolo titolo; lo storico simulato della
#     quota azioni sottostima la sua volatilita', quindi pesi alti davano numeri troppo belli per essere veri;
#   - difesa: meta' dei Treasury 7-10 anni in liquidita' e +5 punti di oro (meno legata ai tassi, dopo il 2022);
#   - Treasury e oro SEMPRE in portafoglio (niente filtro di trend: vedi SEMPRE) e ribilancio LENTO (vedi TRIMESTRI):
#     il turnover scende molto (conservativo da circa 150% a 56% l'anno) = meno costi e meno tasse.
#   Rendimento/rischio 2006-2026 (dollari, senza tasse): conservativo 5,7%/5,0% caduta max -13,7%; moderato 7,4%/6,3%
#   -16,9%; aggressivo 11,8%/9,0% -19,8%. La versione 2 (az 10/20/40%) resta nel registro rotazioni_v2.json.
# VERSIONE 4 (31/10/2026, prima della prima rotazione live; studio tools/backtest_ottimizza.py):
#   - +5% materie prime (2,5% rame + 2,5% petrolio WTI, con il filtro di trend) presi dall'S&P 500: dal 2016 migliora
#     rendimento/volatilita' e drawdown in tutti e tre i profili, in dollari e in euro (peggior mese del moderato da
#     -7,1% a -5,4%). Onesta': nel 2006-2015 il rapporto rendimento/volatilita' era un po' piu' basso (drawdown
#     comunque migliore): e' un'assicurazione contro l'inflazione (2022), non un motore di rendimento.
#   - SCARTATE nello stesso studio: filtro di trend sull'oro, oro al 10%, freno di volatilita' (riducevano il
#     rapporto rendimento/volatilita' fuori campione).
#   - statistiche anche IN EURO senza copertura del cambio (stat_eur), come le vede un investitore italiano.
PROFILI = [
    {"id": "conservativo", "freno_tech": True, "nome": "Conservativo", "rischio": "Basso", "dd": 14, "az": .05, "ciclo": .10,
     "base": {"SP500": .15, "EAFE": .10, "COPPER": .025, "WTI": .025, "US10Y": .225, "GOLD": .15, "CASH": .325},
     "descr": "Protezione del capitale prima di tutto: liquidità, Treasury e oro come cuscinetto sempre presente, "
              "azioni globali, un 5% di rame e petrolio contro l'inflazione e una piccola quota di 5 azioni scelte.",
     # v7.61 testo da dicembre 2026 (la quota delle azioni scelte passa all'S&P 500)
     "descr_dic": "Protezione del capitale prima di tutto: liquidità, Treasury e oro come cuscinetto sempre presente, "
                  "azioni globali e un 5% di rame e petrolio contro l'inflazione."},
    {"id": "moderato", "freno_tech": True, "nome": "Moderato", "rischio": "Medio", "dd": 17, "az": .10, "ciclo": .10,
     "base": {"SP500": .30, "EAFE": .10, "EM": .05, "COPPER": .025, "WTI": .025, "US10Y": .15, "GOLD": .15, "CASH": .20},
     "descr": "Equilibrio tra crescita e difesa: azioni USA, Europa/Asia ed emergenti bilanciate da Treasury, oro, "
              "liquidità e un 5% di rame e petrolio, più un 10% in 5 azioni scelte ogni mese.",
     "descr_dic": "Equilibrio tra crescita e difesa: azioni USA, Europa/Asia ed emergenti bilanciate da Treasury, oro, "
                  "liquidità e un 5% di rame e petrolio."},
    # v9.263 "difesa_calo": con la crescita USA in calo 10 punti degli indici azionari vanno nel Treasury
    #   (studi/studio_aggressivo_difesa.py, 06/12/2026: drawdown migliore in 9 impostazioni su 9)
    {"id": "aggressivo", "freno_tech": True, "nome": "Aggressivo", "rischio": "Alto", "dd": 20, "az": .15, "difesa_calo": .10,
     "base": {"SP500": .35, "NASDAQ": .15, "EAFE": .10, "EM": .10, "COPPER": .025, "WTI": .025, "US10Y": .05, "GOLD": .15, "BTC": .05},
     "descr": "Massima crescita: indici azionari con tecnologia, emergenti, un 5% di rame e petrolio e una piccola quota "
              "di Bitcoin, più il 15% in 5 azioni scelte. Drawdown più ampi, ripagati da un rendimento più alto.",
     "descr_dic": "Massima crescita: indici azionari con tecnologia, emergenti, un 5% di rame e petrolio, una piccola quota "
                  "di Bitcoin e il 15% in azioni scelte ogni mese (fino a 20). Drawdown più ampi, ripagati da un rendimento più alto.",
     # v9.419 da gennaio 2027 la quota delle azioni scelte passa all'S&P 500
     "descr_gen": "Massima crescita: indici azionari con tecnologia, emergenti, un 5% di rame e petrolio e una piccola "
                  "quota di Bitcoin, mai oltre il 5%. Drawdown più ampi, ripagati da un rendimento più alto."},
]
# Mercati SENZA filtro di trend: la difesa resta sempre in portafoglio (il filtro li faceva entrare e uscire di
# continuo: tanti scambi, tasse e costi per un beneficio che nello studio non c'era).
SEMPRE = ("US10Y", "GOLD")
# v7.6 VERSIONE COMPATTA per capitali piccoli (Ya, 08/11/2026): con poche migliaia di euro alcune quote intere non si
# comprano (SXR8 ~700 euro, Nasdaq SXRV ~1.300) e il conto si allontana dal modello. Sotto COMPATTO_SOTTO euro:
#   - il Nasdaq-100 si unisce all'S&P 500 (ci e' gia' dentro per circa il 40%), con il filtro di trend dell'S&P 500;
#   - l'S&P 500 si compra con l'ETF Vanguard (STRUMENTI_UE["SP500C"]), quota piu' piccola, stesso indice.
# Le statistiche della versione compatta sono calcolate a parte (stessa misura onesta: euro, acquisto prudente, costi).
COMPATTO_SOTTO = 10000
UNISCI_COMPATTO = {"NASDAQ": "SP500"}


def _unisci(b):
    base = dict(b)
    for k, dest in UNISCI_COMPATTO.items():
        if k in base:
            base[dest] = base.get(dest, 0) + base.pop(k)
    return base


def profilo_compatto(prof):
    """Copia del profilo con i mercati di UNISCI_COMPATTO uniti al mercato indicato (stessa somma dei pesi).
    v9.439 anche la base nuova (base_nuova, BASE_NUOVA_DAL) si unisce allo stesso modo."""
    out = dict(prof, base=_unisci(prof["base"]))
    if prof.get("base_nuova"):
        out["base_nuova"] = _unisci(prof["base_nuova"])
    return out


# RIBILANCIO LENTO: ogni primo giorno di borsa del mese si CONTROLLA, ma si scambia solo se un mercato entra o esce
# (cambia un trend) oppure a inizio trimestre (gennaio, aprile, luglio, ottobre) per riportare i pesi al loro valore.
TRIMESTRI = ("01", "04", "07", "10")
LIVE_V3_DAL = "2026-11-01"     # la linea live della versione 3 parte dalla prima rotazione con le nuove regole
# v7.1 (Ya, 07/11/2026): dalla rotazione di DICEMBRE 2026 la quota delle "5 azioni scelte" passa all'S&P 500 (ETF).
# Studio tools/studio_onesto.py con lo storico EODHD di 22.609 azioni USA (16.684 delistate): misurate senza bias di
# sopravvivenza, le 5 azioni hanno reso come l'S&P 500 (8,4% l'anno con lo stesso filtro di mercato) ma con il doppio
# della volatilita' (22,7% contro 10,4%) e drawdown -37% contro -23%: nessun vantaggio. I numeri della pagina
# contavano gia' la quota come S&P 500 (misura prudente), quindi le statistiche non cambiano. Lo storico resta com'era.
AZ_FINO = "2026-12-01"
# v7.61 (Ya, 12/11/2026): dopo AZ_FINO la quota resta SOLO in questi profili, con la regola nuova delle azioni scelte
# (fino a 20 titoli, quota divisa tra quelli tenuti: satellite.py). Negli altri passa all'S&P 500 come deciso il 7/11.
AZ_DOPO = ("aggressivo",)
# v9.419 (Ya, 16/12/2026: "e' questione di dati quantitativi"): dalla rotazione di GENNAIO 2027 anche l'Aggressivo
# passa la quota delle azioni scelte all'S&P 500 (ETF in euro, IE00B5BMR087). Studio studi/studio_azioni_scelte_costi.py
# (dati senza bias di sopravvivenza, quota = 15% del capitale, commissioni fisse vere, spread + cambio, tasse 26%):
# le azioni scelte ruotano ~300 ordini l'anno contro 2 dell'S&P 500. Regola fissata prima: tenerle solo se a 3 anni
# battono l'S&P 500 almeno 6 volte su 10 E rendono di piu' dopo le tasse in entrambi i periodi, con 10.000 e 25.000 euro.
# Risultato: con 1 euro a ordine la quota da 10.000 euro si azzera, con 25.000 euro vince 2,5 volte su 10 (3,4% contro
# 6,8% dopo tasse nel 2005-15); anche a 50.000 euro vince 4,9 volte su 10. Solo a commissione zero vincerebbe (6,7 su
# 10) ma con drawdown peggiore 6,8 volte su 10. Il registro dei mesi passati non si riscrive.
AZ_DOPO_FINO = "2027-01-01"
# v9.439 (Ya, 17/12/2026: "vai, con precisione chirurgica") AGGRESSIVO: ORO 20%, INDICI AZIONARI -5 PUNTI dalla rotazione
#   di FEBBRAIO 2027. Studio studi/studio_oro_titoli.py (motore vero, euro, acquisto prudente, costi inclusi), regola di
#   scelta fissata prima: e' l'unica variante che migliora in tutti e due i periodi e in tutte e tre le crisi.
#     attuale       2006-15 10,0% / -15,1% (R/V 0,855)   dal 2016 13,5% / -13,1% (R/V 1,262)   crisi 2008/2020/2022 -10,0/-13,1/-6,3
#     oro 20, -5    2006-15 10,1% / -14,9% (R/V 0,878)   dal 2016 13,6% / -12,8% (R/V 1,283)   crisi                -9,2/-12,8/-6,0
#   I 5 punti si tolgono a S&P 500, Nasdaq-100, Europa/Giappone ed emergenti in proporzione (stessa formula dello studio).
#   Conservativo e Moderato restano al 15% di oro: piu' oro rende di piu' solo dal 2016 (rialzo eccezionale dell'oro) e
#   peggiora il 2006-15 e le crisi. Come per la regola del ciclo (CICLO_DAL): la base nuova vale per lo storico prima del
#   live e da BASE_NUOVA_DAL in poi; i mesi gia' pubblicati dal vivo (novembre 2026 - gennaio 2027) restano com'erano.
BASE_NUOVA_DAL = "2027-02-01"


def _base_oro20(b, meno=0.05, oro=0.05):
    out = dict(b)
    out["GOLD"] = out["GOLD"] + oro
    ind = ("SP500", "NASDAQ", "EAFE", "EM")             # = INDICI_AZ (definito piu' sotto nel file)
    tot = sum(out[k] for k in ind if k in out)
    for k in ind:
        if k in out:
            out[k] = out[k] * (tot - meno) / tot
    assert abs(sum(out.values()) - 1) < 1e-9, sum(out.values())
    return out


for _p in PROFILI:
    if _p["id"] == "aggressivo":
        _p["base_nuova"] = _base_oro20(_p["base"])


def base_di(profilo, giorno):
    """v9.439 pesi base del profilo validi per la rotazione del giorno (la base nuova vale prima del live e da BASE_NUOVA_DAL)."""
    if profilo.get("base_nuova") and (giorno < LIVE_V3_DAL or giorno >= BASE_NUOVA_DAL):
        return profilo["base_nuova"]
    return profilo["base"]


for _p in PROFILI:                                   # mercati ammessi = quelli della base (per la pagina)
    _p["ammessi"] = [k for k in _p["base"] if k != "CASH"] + (["AZ"] if _p.get("az") else [])
INIZIO = "2006-01-01"          # primo ribilanciamento (prima i dati degli ETF sono troppo pochi)
OOS_DAL = "2016-01-01"         # da qui in poi: fuori campione
COSTO = 0.001                  # 0,10% del capitale scambiato
ORDINE_MIN = 0.005             # v8.30 sotto 0,5 punti di peso il ribilanciamento non vale un ordine (si lascia com'e')
# v8.33 RIBILANCIAMENTO CON SOGLIA (Ya, 20/11/2026; studio studi/studio_banda.py, risultati_banda.txt): a ogni
# ribilanciamento uno strumento GIA' tenuto si corregge solo se e' lontano dal suo peso di almeno SOGLIA (2 punti);
# un mercato che entra o esce si compra/vende sempre per intero. Fuori campione (2016-oggi) circa un terzo di ordini
# in meno, rendimento netto uguale o migliore, drawdown quasi uguale, in tutti e tre i profili.
SOGLIA = 0.02
SMA = 200                      # media mobile del filtro di trend (giorni di borsa)
VOL_GIORNI = 63                # finestra della volatilita' (circa 3 mesi)
MIN_STORIA = 260               # giorni di prezzo minimi perche' un mercato sia ammesso


# --------------------------------------------------------------------------- dati Yahoo (con copia locale)
TENTATIVI = 3                  # tentativi di download per ogni ticker, con pausa crescente (2 s, 6 s)
VECCHI_GIORNI = 4              # oltre questi giorni di calendario senza prezzi nuovi la scheda avvisa l'utente
CODICE_ERRORE = "503"          # codice generico mostrato all'utente (i dettagli restano nel registro admin)
ESITO = {}                     # ultimo giro di prezzi(): {"falliti": [ticker], "copia": [ticker]} (per l'avviso)


def _valida(pts):
    """Controllo di qualita' di una serie scaricata: almeno 30 prezzi, date crescenti e senza buchi assurdi
    (salto giornaliero oltre +/-70%: dato rotto). Restituisce la serie o None."""
    if not pts or len(pts) < 30:
        return None
    for (d0, v0), (d1, v1) in zip(pts, pts[1:]):
        if d1 <= d0 or not (0.3 < v1 / v0 < 1.7):
            return None
    return pts


def senza_punte(pts, salto=0.25, vicini=0.08):
    """v7.66 toglie i PREZZI ROTTI DI UN GIORNO: un valore lontano oltre il 25% sia dal giorno prima sia dal giorno
    dopo, mentre quei due sono vicini tra loro (entro l'8%). E' un errore della fonte, non un movimento vero
    (trovati nel rame CPER: 4/12/2014 e 2/2/2015, circa -35% per un solo giorno). Un crollo vero non torna indietro
    il giorno dopo, quindi resta."""
    if not pts or len(pts) < 3:
        return pts
    out = [pts[0]]
    for i in range(1, len(pts) - 1):
        a, b, c = pts[i - 1][1], pts[i][1], pts[i + 1][1]
        if abs(b / a - 1) > salto and abs(b / c - 1) > salto and abs(c / a - 1) < vicini and (b - a) * (b - c) > 0:
            continue
        out.append(pts[i])
    out.append(pts[-1])
    return out


def ripara(pts, massimo=10, coda=5):
    """v9.805 (2/1/2027) UN PREZZO ROTTO NON FERMA TUTTA LA SERIE -> (serie, [punti tolti]).
    Il cacao e' rimasto fermo dal 18/12/2026: nella risposta c'era qualche prezzo assurdo (salto oltre +/-70%) e _valida rifiutava
    tutti i 6.700 giorni, ogni giro. Qui si tolgono solo i punti rotti: quelli lontani oltre il 70% dall'ultimo prezzo buono, se entro
    `coda` sedute la serie torna vicina a quel prezzo, oppure se sono gli ultimi della serie. Un salto che resta (nuova scala,
    contratto diverso) NON si ripara: la serie torna intera e _valida la rifiuta come prima. Oltre `massimo` punti tolti si rinuncia."""
    if not pts or len(pts) < 30:
        return pts, []
    buono = lambda a, b: 0.3 < b / a < 1.7
    out, tolti, i = [pts[0]], [], 1
    while i < len(pts):
        if buono(out[-1][1], pts[i][1]):
            out.append(pts[i])
            i += 1
            continue
        k = next((j for j in range(i + 1, min(len(pts), i + coda + 1)) if buono(out[-1][1], pts[j][1])), None)
        if k is None and len(pts) - i > coda:
            return pts, []                                      # il salto resta: non e' un prezzo rotto
        fine = len(pts) if k is None else k
        tolti += pts[i:fine]
        i = fine
        if len(tolti) > massimo:
            return pts, []
    return out, tolti


def perche_rotta(pts):
    """v9.807 il motivo per cui una serie e' stata rifiutata, per il registro: quanti prezzi, quanti salti oltre il 70% e dove (i primi 3 e l'ultimo), coda della serie."""
    if not pts or len(pts) < 30:
        return ": solo %d prezzi" % len(pts or [])
    s = [(a, b) for a, b in zip(pts, pts[1:]) if not 0.3 < b[1] / a[1] < 1.7]
    return ": %d prezzi, %d salti (%s), ultimi %s" % (
        len(pts), len(s), "; ".join("%s %s -> %s %s" % (a[0], a[1], b[0], b[1]) for a, b in s[:3] + s[3:][-1:]), ", ".join("%s %s" % p for p in pts[-3:]))


def scarica_yahoo(ticker, timeout=20, tentativi=TENTATIVI, attesa=2, da=0):
    """Prezzi giornalieri RETTIFICATI (dividendi e frazionamenti inclusi): [(data, prezzo)], None se fallisce.
    Riprova fino a `tentativi` volte (pausa 2 s, poi 6 s): Yahoo a volte risponde 429/5xx per pochi secondi.
    Una risposta incompleta o con prezzi assurdi conta come fallita: in quel caso resta la copia salvata.
    da: secondi da cui partire (0 = tutta la storia; un valore recente serve a scarica_coda)."""
    q = urllib.parse.urlencode({"period1": int(da), "period2": int(time.time()), "interval": "1d",
                                "events": "div,split", "includeAdjustedClose": "true"})
    for n in range(tentativi):
        try:
            req = urllib.request.Request(YAHOO.format(t=urllib.parse.quote(ticker), q=q),
                                         headers={"User-Agent": "cot-radar/portafogli"})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                js = json.load(r)
            res = js["chart"]["result"][0]
            adj = res["indicators"]["adjclose"][0]["adjclose"]
            out = {}
            for ts, v in zip(res["timestamp"], adj):
                if v is not None and v > 0:
                    out[data_yahoo(ts, res["meta"])] = round(float(v), 6)   # v7.64 fuso della borsa (vedi calcoli.data_yahoo)
            serie, tolti = ripara(sorted(out.items()))
            pts = _valida(serie)
            if pts:
                if tolti:
                    log.warning("Yahoo %s: tolti %d prezzi rotti dalla risposta: %s", ticker, len(tolti),
                                ", ".join("%s %s" % (d, v) for d, v in tolti[:6]))
                return pts
            log.warning("Yahoo %s: risposta incompleta o anomala (tentativo %d/%d)%s", ticker, n + 1, tentativi, perche_rotta(serie))
        except Exception as e:                   # rete, limite di richieste, formato cambiato...
            log.warning("Yahoo %s non disponibile: %s (tentativo %d/%d)", ticker, type(e).__name__, n + 1, tentativi)
        if n + 1 < tentativi and attesa:
            time.sleep(attesa * (3 ** n))
    return None


def attacca_coda(vecchi, coda, comuni=15, scarto=0.01):
    """v9.808 (2/1/2027) LA STORIA SALVATA + GLI ULTIMI MESI -> serie completa, None se i due pezzi non combaciano.
    Perche': per il cacao (CC=F) la richiesta di tutta la storia torna con UN prezzo solo, mentre gli ultimi mesi arrivano bene: il mercato era
    fermo al 18/12/2026. Vale solo per i future, che non hanno dividendi: il passato non si riscrive e i due pezzi si possono unire.
    Controlli: almeno `comuni` giornate in tutti e due i pezzi, nove su dieci uguali entro l'1% (altrimenti e' un altro contratto), coda piu' nuova della copia."""
    if not vecchi or not coda or coda[-1][0] <= vecchi[-1][0]:
        return None
    v = dict(vecchi)
    ins = [(p, v[d]) for d, p in coda if d in v]
    if len(ins) < comuni or sum(abs(a / b - 1) <= scarto for a, b in ins) < 0.9 * len(ins):
        return None
    ultimo = vecchi[-1][0]
    return _valida(vecchi + [x for x in coda if x[0] > ultimo])


# v9.809 i contratti veri dietro la serie continua: radice, borsa, mesi di scadenza (F gennaio, G febbraio, H marzo ... Z dicembre)
CONTRATTI = {"CC=F": ("CC", ".NYB", "HKNUZ"), "KC=F": ("KC", ".NYB", "HKNUZ"), "SB=F": ("SB", ".NYB", "HKNV"), "CT=F": ("CT", ".NYB", "HKNZ")}
LETTERE = "FGHJKMNQUVXZ"


def contratto_vicino(ticker, oggi=None):
    """Il simbolo del contratto in scadenza piu' vicino, quello che la serie continua mostra: cacao a gennaio 2027 -> CCH27.NYB.
    Dal giorno 12 del mese di scadenza si passa al successivo (la borsa smette di scambiarlo verso meta' mese)."""
    if ticker not in CONTRATTI:
        return None
    radice, borsa, mesi = CONTRATTI[ticker]
    d = oggi or date.today()
    for k in range(13):
        anno, mese = d.year + (d.month - 1 + k) // 12, (d.month - 1 + k) % 12 + 1
        if LETTERE[mese - 1] in mesi and not (k == 0 and d.day >= 12):
            return "%s%s%02d%s" % (radice, LETTERE[mese - 1], anno % 100, borsa)
    return None


def attacca_contratto(vecchi, pts, scarto=0.01, comuni=2):
    """La copia salvata + i giorni nuovi del contratto vicino. Gli ultimi `comuni` giorni salvati devono avere lo stesso prezzo del contratto:
    vuol dire che la serie continua era gia' passata a quella scadenza. Altrimenti None (il prezzo di un'altra scadenza non si mescola)."""
    if not vecchi or not pts or pts[-1][0] <= vecchi[-1][0]:
        return None
    c = dict(pts)
    if not all(d in c and abs(c[d] / p - 1) <= scarto for d, p in vecchi[-comuni:]):
        return None
    return _valida(vecchi + [x for x in pts if x[0] > vecchi[-1][0]])


def scarica_coda(ticker, vecchi, giorni=120):
    """v9.808 gli ultimi mesi di un future quando la storia intera non arriva, attaccati alla copia salvata (vedi attacca_coda)."""
    if not ticker.endswith("=F") or not vecchi:
        return None
    da = time.time() - giorni * 86400
    coda = scarica_yahoo(ticker, tentativi=1, da=da)
    pts = attacca_coda(vecchi, coda)
    simbolo = None if pts else contratto_vicino(ticker)
    if simbolo:                                    # v9.809 del cacao non arrivano nemmeno gli ultimi mesi (un prezzo solo): si legge il contratto vero
        coda = scarica_yahoo(simbolo, tentativi=1, da=da)
        pts = attacca_contratto(vecchi, coda)
        log.info("Yahoo %s: letto il contratto %s, %s", ticker, simbolo, "unito alla copia" if pts else "non unito (%d prezzi)" % len(coda or []))
    if coda and not pts:
        log.warning("Yahoo %s: gli ultimi %d prezzi non si attaccano alla copia (fino al %s)", ticker, len(coda), vecchi[-1][0])
    elif pts:
        log.info("Yahoo %s: storia intera assente, aggiunti %d giorni alla copia salvata", ticker, len(pts) - len(vecchi))
    return pts


# --------------------------------------------------------------------------- v6.91 PREZZI IN EURO degli strumenti UCITS
# Per l'ACQUISTO DIRETTO a quote intere (Scalable e gli altri broker vendono solo quote intere con l'ordine normale):
# per ogni ISIN si cerca su Yahoo la quotazione in EURO su Xetra (.DE), poi Borsa Italiana (.MI), poi Francoforte (.F),
# e si prende l'ultimo prezzo. Il simbolo trovato si ricorda (storico/yahoo/_ue.json): la ricerca si fa una volta sola.
# Prezzo INDICATIVO (chiusura dell'ultimo giorno): sul broker durante la giornata cambia di poco.
YAHOO_CERCA = "https://query2.finance.yahoo.com/v1/finance/search?{q}"
BORSE_EUR = (".DE", ".MI", ".F")


def _json(url, timeout=20):
    req = urllib.request.Request(url, headers={"User-Agent": "cot-radar/portafogli"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.load(r)


def prezzi_ue(cartella=CARTELLA, oggi=None, cerca=None, ultimo=None):
    """{chiave strumento: {"sym", "p" (euro), "d" (data)}} per gli strumenti di STRUMENTI_UE. Un download al giorno;
    se Yahoo non risponde restano gli ultimi prezzi salvati. cerca/ultimo: funzioni sostituibili nei test."""
    oggi = (oggi or date.today()).isoformat()
    f = os.path.join(cartella, "yahoo", "_ue.json")
    try:
        with open(f, encoding="utf-8") as fh:
            cache = json.load(fh)
    except (OSError, ValueError):
        cache = {}
    simboli, prezzi = cache.get("simboli", {}), cache.get("prezzi", {})
    simboli_e = cache.get("simboli_eodhd", {})                # v6.97: simboli EODHD (formato "SXR8.XETRA")
    giri = cache.get("giri", 0) if cache.get("giorno") == oggi else 0
    if cache.get("giorno") == oggi and (all(k in prezzi for k in STRUMENTI_UE) or giri >= 3):
        return prezzi                            # gia' fatto oggi: completo, oppure gia' 3 tentativi per i mancanti

    def _cerca(isin):                            # simbolo in euro per l'ISIN (None se non c'e')
        js = _json(YAHOO_CERCA.format(q=urllib.parse.urlencode({"q": isin, "quotesCount": 15, "newsCount": 0})))
        sim = [x.get("symbol", "") for x in js.get("quotes") or []]
        for suf in BORSE_EUR:
            for x in sim:
                if x.endswith(suf):
                    return x
        return None

    def _ultimo(sym):                            # (data, prezzo) in euro dell'ultima seduta, None se non e' in euro
        q = urllib.parse.urlencode({"range": "5d", "interval": "1d"})
        res = _json(YAHOO.format(t=urllib.parse.quote(sym), q=q))["chart"]["result"][0]
        if (res["meta"].get("currency") or "").upper() != "EUR":
            return None
        pts = [(datetime.fromtimestamp(t, tz=timezone.utc).date().isoformat(), c)
               for t, c in zip(res.get("timestamp") or [], res["indicators"]["quote"][0]["close"]) if c]
        return pts[-1] if pts else None

    from . import fonte                          # v8.76 il fornitore scelto (vedi fonte.py)
    usa_eodhd = fonte.attivo() and cerca is None and ultimo is None   # nei test (cerca/ultimo finti) solo quelli
    cerca, ultimo = cerca or _cerca, ultimo or _ultimo
    for k, (_, isin, _) in STRUMENTI_UE.items():
        if k in prezzi and prezzi[k].get("d") and cache.get("giorno") == oggi:
            continue                             # questo l'abbiamo gia' oggi: si cercano solo i mancanti
        if usa_eodhd:                            # 1) EODHD: quotazione in euro su Xetra (poi Francoforte, Parigi...)
            try:
                se = simboli_e.get(isin) or fonte.cerca_eur(isin)
                x = fonte.ultimo_eur(se) if se else None
                if x:
                    simboli_e[isin] = se
                    prezzi[k] = {"sym": se, "p": round(float(x[1]), 4), "d": x[0], "fonte": fonte.nome()}
                    continue
            except Exception as e:
                log.warning("%s: prezzo in euro di %s non disponibile (%s): provo Yahoo", fonte.nome(), k, type(e).__name__)
        try:                                     # 2) Yahoo come riserva (es. Treasury 7-10 anni)
            sym = simboli.get(isin) or cerca(isin)
            if not sym:
                continue
            simboli[isin] = sym
            x = ultimo(sym)
            if x:
                prezzi[k] = {"sym": sym, "p": round(float(x[1]), 4), "d": x[0]}
            time.sleep(0.5)
        except Exception as e:                   # un ETF senza prezzo non deve fermare gli altri
            log.warning("prezzo in euro di %s (%s) non disponibile: %s", k, isin, type(e).__name__)
    try:
        os.makedirs(os.path.dirname(f), exist_ok=True)
        with open(f, "w", encoding="utf-8") as fh:
            json.dump({"giorno": oggi, "giri": giri + 1, "simboli": simboli, "simboli_eodhd": simboli_e, "prezzi": prezzi}, fh,
                      indent=1, sort_keys=True)
    except OSError:
        pass
    return prezzi


def _in_euro(pr, fx):
    """{"p", "val"} -> prezzo in euro (USD diviso il cambio dollari-per-euro piu' recente), None se non convertibile."""
    if not pr or not pr.get("p"):
        return None
    if (pr.get("val") or "").upper() == "EUR":
        return round(pr["p"], 2)
    if (pr.get("val") or "").upper() == "USD" and fx:
        return round(pr["p"] / fx[max(fx)], 2)
    return None


def _file(cartella, ticker):
    return os.path.join(cartella, "yahoo", ticker.replace("^", "_") + ".csv")


def _leggi(cartella, ticker):
    try:
        with open(_file(cartella, ticker), encoding="utf-8") as f:
            rd = csv.reader(f)
            next(rd, None)
            return [(r[0], float(r[1])) for r in rd if len(r) == 2]
    except (OSError, ValueError):
        return []


def _scrivi(cartella, ticker, pts):
    f = _file(cartella, ticker)
    os.makedirs(os.path.dirname(f), exist_ok=True)
    with open(f + ".tmp", "w", encoding="utf-8", newline="") as fh:
        w = csv.writer(fh)
        w.writerow(["data", "valore"])
        w.writerows(pts)
    os.replace(f + ".tmp", f)


SOLO_EODHD = {"^EGX30": "EGX30.INDX"}          # v9.103 indice -> simbolo EODHD (borsa dell'Egitto nella tabella Paesi)


def scarica_auto(ticker):
    """v6.97 EODHD come fonte principale degli ETF USA (SPY, QQQ, GLD...) e del Bitcoin; Yahoo per i future (=F)
    e come riserva se EODHD non risponde. Stesso formato di scarica_yahoo: [(data, prezzo rettificato)] o None."""
    if ticker in SOLO_EODHD:                      # v9.103 indici locali che Yahoo non ha (es. Egitto): solo EODHD
        from . import eodhd
        return _valida(eodhd.serie(SOLO_EODHD[ticker], "2000-01-01")) if eodhd.attivo() else None
    from . import fonte                          # v8.76 il fornitore scelto (vedi fonte.py)
    if fonte.attivo() and fonte.simbolo(ticker) and not ticker.startswith("^"):   # indici: sempre Yahoo (dal 1970)
        pts = _valida(fonte.scarica_etf(ticker))
        if pts:
            return pts
        log.info("%s %s non disponibile: provo Yahoo", fonte.nome(), ticker)
    return scarica_yahoo(ticker)


def prezzi(scarica=scarica_auto, cartella=CARTELLA, oggi=None, pausa=0.8):
    """{ticker: [(data, prezzo)]} per tutto l'universo + liquidita'. Scarica al massimo una volta al giorno;
    un download nuovo sostituisce la copia solo se e' completo (non piu' corto e non piu' vecchio).
    I prezzi rettificati di Yahoo cambiano all'indietro a ogni dividendo: per questo la copia si sostituisce
    intera invece di aggiungere solo i giorni nuovi."""
    oggi = (oggi or date.today()).isoformat()
    meta_f = os.path.join(cartella, "yahoo", "_meta.json")
    try:
        with open(meta_f, encoding="utf-8") as f:
            meta = json.load(f)
    except (OSError, ValueError):
        meta = {}
    out, cambiato = {}, False
    ESITO.clear()
    ESITO.update({"falliti": [], "copia": []})
    di_fila = 0                                        # fallimenti consecutivi: a 3 Yahoo e' giu', si smette
    # v6.59: in coda anche i prezzi dei mercati COT che FRED non copre (storico.prezzi_usd li legge da qui)
    gia = set(u[1] for u in UNIVERSO) | {LIQUIDITA[1]} | set(EXTRA)
    for t in ([u[1] for u in UNIVERSO] + [LIQUIDITA[1]] + EXTRA + sorted({v[0] for v in PREZZI_YAHOO.values()} - gia)
              + SOLO_ARCHIVIO):
        vecchi = _leggi(cartella, t)
        if meta.get(t) != oggi and scarica:
            # Yahoo fermo: niente altri tentativi in questo giro (il workflow non resta appeso per mezz'ora),
            # si usano le copie e si riprova al giro successivo
            nuovi = scarica(t) if di_fila < 3 else None
            if not nuovi and di_fila < 3 and scarica is scarica_auto:   # v9.808 storia intera assente: bastano gli ultimi mesi (solo future)
                nuovi = scarica_coda(t, vecchi)
            if nuovi and not t.endswith("-USD"):       # v7.66 prezzi rotti di un giorno (non per le cripto)
                nuovi = senza_punte(nuovi)
            di_fila = 0 if nuovi else di_fila + 1
            if pausa:
                time.sleep(pausa)
            if nuovi and len(nuovi) >= 0.95 * len(vecchi) and (not vecchi or nuovi[-1][0] >= vecchi[-1][0]):
                _scrivi(cartella, t, nuovi)
                vecchi, meta[t], cambiato = nuovi, oggi, True
            else:                                      # download fallito o peggiore della copia: si tiene la copia
                ESITO["falliti"].append(t)
                if vecchi:
                    ESITO["copia"].append(t)
        if vecchi and t not in SOLO_ARCHIVIO:
            out[t] = vecchi
    if cambiato:
        os.makedirs(os.path.dirname(meta_f), exist_ok=True)
        with open(meta_f, "w", encoding="utf-8") as f:
            json.dump(meta, f, indent=1, sort_keys=True)
    return out


def prezzi_demo(inizio="2000-01-03", fine=None):
    """Prezzi FINTI (passeggiata casuale, sempre uguale) per la modalita' --demo: servono solo a vedere la scheda."""
    import random
    rnd = random.Random(7)
    fine = fine or date.today().isoformat()
    giorni, d = [], date.fromisoformat(inizio)
    while d.isoformat() <= fine:
        if d.weekday() < 5:
            giorni.append(d.isoformat())
        d += timedelta(days=1)
    out = {}
    # v6.59: in coda anche i prezzi dei mercati COT che FRED non copre (storico.prezzi_usd li legge da qui)
    gia = set(u[1] for u in UNIVERSO) | {LIQUIDITA[1]} | set(EXTRA)
    for t in [u[1] for u in UNIVERSO] + [LIQUIDITA[1]] + EXTRA + sorted({v[0] for v in PREZZI_YAHOO.values()} - gia):
        v, pts = 100.0, []
        mu, sg = (0.0001, 0.001) if t == LIQUIDITA[1] else (0.0003, 0.011)
        for g in giorni:
            v *= math.exp(rnd.gauss(mu, sg))
            pts.append((g, round(v, 4)))
        out[t] = pts
    return out


# --------------------------------------------------------------------------- strumenti di calcolo
class Griglia:
    """Prezzi di tutti i mercati sulle stesse date (calendario di borsa USA, quello dello SPY).
    I giorni mancanti di un mercato ripetono l'ultimo prezzo noto; prima del primo prezzo: None."""

    def __init__(self, px, base="SPY"):
        self.date = [d for d, _ in px[base]]
        self.pos = {d: i for i, d in enumerate(self.date)}
        self.p = {}
        for t, pts in px.items():
            dd = dict(pts)
            col, ultimo, n = [], None, 0
            for d in self.date:
                if d in dd:
                    ultimo, n = dd[d], n + 1
                col.append(ultimo)
            self.p[t] = col
        self.n = {t: [0] * len(self.date) for t in px}            # quanti giorni di storia ha ogni mercato
        for t, col in self.p.items():
            c = 0
            for i, v in enumerate(col):
                c += v is not None
                self.n[t][i] = c

    def rend(self, t, i):
        """Rendimento del giorno i (prezzo i / prezzo i-1 - 1); 0 se manca."""
        c = self.p.get(t)
        if not c or i == 0 or c[i] is None or c[i - 1] is None:
            return 0.0
        return c[i] / c[i - 1] - 1


def _std(x):
    if len(x) < 2:
        return None
    m = sum(x) / len(x)
    return math.sqrt(sum((v - m) ** 2 for v in x) / (len(x) - 1))


def segnali_cot(righe_cot):
    """{chiave: [(martedi', punteggio)]} point-in-time per i mercati dell'universo (stessa formula del sito)."""
    serie = cot_series(righe_cot)
    codici = {a[0]: a[1] for a in ASSETS}
    out = {}
    for k, *_ in UNIVERSO:
        s = serie.get(codici.get(k))
        if s:
            out[k] = sorted((d, v[0]) for d, v in punteggi(s).items())
    return out


def cot_al(sc, giorno):
    """Ultimo punteggio COT GIA' PUBBLICATO al giorno dato (report del martedi', pubblico il venerdi')."""
    if not sc:
        return None
    limite = (date.fromisoformat(giorno) - timedelta(days=4)).isoformat()   # martedi' + 3 = venerdi' < giorno
    i = bisect_left(sc, (limite, float("inf"))) - 1
    return sc[i] if i >= 0 else None


def primo_feriale(anno, mese):
    """Primo giorno feriale del mese (salta sabato, domenica e il 1 gennaio, chiuso in tutte le borse)."""
    d = date(anno, mese, 1)
    while d.weekday() >= 5 or (d.month == 1 and d.day == 1):
        d += timedelta(days=1)
    return d


def date_ribilancio(g, dal=INIZIO):
    """Primo giorno di borsa di ogni mese, da 'dal' in poi."""
    out, mese = [], None
    for i, d in enumerate(g.date):
        if d >= dal and d[:7] != mese:
            out.append(i)
            mese = d[:7]
    return out


# v9.263 FASE DELLA CRESCITA USA (produzione industriale, FRED INDPRO): {mese "AAAA-MM": True se in calo}, nota a fine
#   mese con 2 mesi di ritardo dei dati: crescita annua del mese m-2 contro quella del mese m-5 (come lo studio).
#   Si riempie in calcola(); vuota = nessuna difesa (test, file mancante).
CRESCITA_CALO = {}
INDICI_AZ = ("SP500", "NASDAQ", "EAFE", "EM")


def _mese_meno(ym, k):
    a, m = int(ym[:4]), int(ym[5:7]) - k
    while m < 1:
        a, m = a - 1, m + 12
    return f"{a:04d}-{m:02d}"


def fasi_crescita(cartella):
    """{mese: True se la crescita annua della produzione industriale (dato di 2 mesi prima) e' scesa rispetto a 3
    mesi prima}. Dati: <cartella>/INDPRO.csv (FRED). {} se il file manca."""
    f = os.path.join(cartella, "INDPRO.csv")
    if not os.path.exists(f):
        return {}
    v = {}
    with open(f, encoding="utf-8") as fh:
        for r in fh:
            p = r.strip().split(",")
            try:
                v[p[0][:7]] = float(p[-1])
            except (ValueError, IndexError):
                continue
    annua = lambda ym: (v[ym] / v[_mese_meno(ym, 12)] - 1) if ym in v and _mese_meno(ym, 12) in v else None
    out = {}
    if not v:
        return out
    ult = max(v)
    a, m = int(min(v)[:4]) + 1, 1
    while f"{a:04d}-{m:02d}" <= _mese_meno(ult, -2):
        ym = f"{a:04d}-{m:02d}"
        g1, g0 = annua(_mese_meno(ym, 2)), annua(_mese_meno(ym, 5))
        if g1 is not None and g0 is not None:
            out[ym] = g1 <= g0
        a, m = (a + 1, 1) if m == 12 else (a, m + 1)
    return out


def difesa_calo(pesi, punti):
    """Toglie fino a 'punti' agli indici azionari TENUTI (in proporzione) e li mette nel Treasury (US10Y)."""
    tenuti = {k: w for k, w in pesi.items() if k in INDICI_AZ and w > 0}
    tot = sum(tenuti.values())
    if not tot or not punti:
        return pesi
    q = min(punti, tot)
    out = dict(pesi)
    for k, w in tenuti.items():
        out[k] = w - q * w / tot
    out["US10Y"] = out.get("US10Y", 0) + q
    return out


# v9.377 CICLO ECONOMICO A 4 FASI (Ya, 13/12/2026: "il taramento in base all'economia"). Conservativo e Moderato.
#   A ogni rotazione fino a CICLO punti (10) si spostano in base alla fase USA, nota con i dati gia' pubblicati:
#     crescita = produzione industriale (CRESCITA_CALO, la stessa della difesa dell'Aggressivo, dato di 2 mesi prima);
#     inflazione = in salita o in calo a 6 mesi con soglia di 0,3 punti (INFL_SALE, dato di 2 mesi prima).
#   Ripresa (crescita su, inflazione giu')        liquidita' e Treasury -> indici azionari tenuti
#   Espansione (su, su)                           Treasury e liquidita' -> rame e petrolio tenuti (meta' dei punti)
#   Stagflazione (giu', su)                       indici azionari -> oro
#   Rallentamento (giu', giu')                    indici azionari -> Treasury
#   Prova sul motore completo, 2006-2026, euro, costi inclusi (studio del 13/12/2026):
#     Conservativo 4,8% / -7,9% -> 5,2% / -7,2%   (2006-15: 4,5 -> 5,0; dal 2016: 5,0 -> 5,3)
#     Moderato     6,3% / -10,6% -> 6,8% / -9,5%  (2006-15: 5,7 -> 6,1; dal 2016: 6,9 -> 7,4)
#   Regge con 5, 10 e 15 punti e con i dati piu' vecchi di un mese; con le fasi spostate di 6, 12 e 18 mesi
#   (controprova) il risultato e' peggiore di oggi. NON attivo sull'Aggressivo: +0,1 punti, peggio nel 2006-15 e nel 2025.
#   I mesi gia' pubblicati dal vivo (novembre e dicembre 2026) restano com'erano: la regola vale dalle rotazioni
#   prima del live (storico) e da CICLO_DAL in poi.
CICLO_DAL = "2027-01-01"
CICLO_SCAMBIA = False          # il cambio di fase da solo non fa scambiare (vedi nota in calcola: provato, non conviene)
SOGLIA_INFL_CICLO = 0.30
INFL_SALE = {}                 # {mese: True se l'inflazione USA sale}; si riempie in calcola(); vuota = regola spenta
FASI_CICLO = {(True, False): "Ripresa", (True, True): "Espansione", (False, True): "Stagflazione", (False, False): "Rallentamento"}


def fasi_inflazione(cartella):
    """{mese: True se l'inflazione annua USA (CPI, FRED) e' salita di oltre 0,3 punti in 6 mesi, False se e' scesa di
    oltre 0,3; in mezzo resta la direzione del mese prima}. Dati: <cartella>/CPIAUCSL.csv. {} se il file manca."""
    f = os.path.join(cartella, "CPIAUCSL.csv")
    if not os.path.exists(f):
        return {}
    v = {}
    with open(f, encoding="utf-8") as fh:
        for r in fh:
            p = r.strip().split(",")
            try:
                v[p[0][:7]] = float(p[-1])
            except (ValueError, IndexError):
                continue
    from .quadro import colma                # un mese mai pubblicato (ottobre 2025) si stima dai due vicini
    v = colma(v)
    annua = {m: (v[m] / v[_mese_meno(m, 12)] - 1) * 100 for m in v if _mese_meno(m, 12) in v}
    out, prec = {}, None
    for m in sorted(annua):
        m6 = _mese_meno(m, 6)
        if m6 not in annua:
            continue
        d = annua[m] - annua[m6]
        prec = True if d > SOGLIA_INFL_CICLO else False if d < -SOGLIA_INFL_CICLO else (prec if prec is not None else d > 0)
        out[m] = prec
    return out


def fase_ciclo(giorno):
    """Fase del ciclo USA valida per la rotazione del giorno 'AAAA-MM-GG' (None se mancano i dati)."""
    calo, sale = CRESCITA_CALO.get(_mese_meno(giorno[:7], 1)), INFL_SALE.get(_mese_meno(giorno[:7], 2))
    if calo is None or sale is None:
        return None
    return FASI_CICLO[(not calo, sale)]


def ciclo_attivo(profilo, giorno):
    """La regola del ciclo vale per questo profilo in questa data? (i mesi live gia' pubblicati restano com'erano)"""
    return bool(profilo.get("ciclo")) and (giorno < LIVE_V3_DAL or giorno >= CICLO_DAL)


def _sposta(pesi, da, a, q):
    """Sposta fino a q (in proporzione ai pesi tenuti) dai mercati 'da' ai mercati 'a' TENUTI; se nessuno dei mercati
    di arrivo e' tenuto (in pausa sotto la media a 200 giorni) la quota va in liquidita'."""
    src = {k: w for k, w in pesi.items() if k in da and w > 0}
    tot = sum(src.values())
    if not tot or not q:
        return pesi
    q = min(q, tot)
    out = dict(pesi)
    for k, w in src.items():
        out[k] = w - q * w / tot
    dst = {k: pesi[k] for k in a if pesi.get(k, 0) > 0 and k != "CASH"}
    if not dst:
        out["CASH"] = out.get("CASH", 0) + q
    else:
        td = sum(dst.values())
        for k, w in dst.items():
            out[k] = out[k] + q * w / td
    return out


def ciclo(pesi, fase, q):
    """Composizione dopo lo spostamento del ciclo (vedi la tabella sopra). fase None = nessuno spostamento."""
    if fase == "Ripresa":
        return _sposta(pesi, {"CASH", "US10Y"}, set(INDICI_AZ), q)
    if fase == "Espansione":
        return _sposta(pesi, {"US10Y", "CASH"}, {"COPPER", "WTI"}, q / 2)
    if fase == "Stagflazione":
        return _sposta(pesi, set(INDICI_AZ), {"GOLD"}, q)
    if fase == "Rallentamento":
        return _sposta(pesi, set(INDICI_AZ), {"US10Y"}, q)
    return pesi


# v9.268 FRENO TECNOLOGIA ("S4", studi/studio_sp500_regime.py, robustezza 06/12/2026): quando il Nasdaq-100 fa peggio
#   dell'S&P 500 (rapporto QQQ/SPY sotto la sua media a 200 giorni: le 7 magnifiche perdono forza), la quota USA tenuta
#   (S&P 500 + Nasdaq-100) scende a META' e l'altra meta' va in liquidita'. Tutti e 3 i profili. Dati fino al giorno prima.
FRENO_TECH = 0.5


def tecnologia_debole(g, i, n=SMA):
    """True se al giorno i (dati fino a i-1) il rapporto QQQ/SPY e' sotto la sua media degli ultimi n giorni."""
    cache = g.__dict__.setdefault("_tech", {})          # memoria per griglia (una griglia nuova riparte da zero)
    if i in cache:
        return cache[i]
    q, s_ = g.p.get("QQQ"), g.p.get("SPY")
    out = False
    if q and s_:
        r = [q[j] / s_[j] for j in range(max(0, i - n), i) if q[j] and s_[j]]
        out = len(r) >= n * 0.9 and r[-1] < sum(r) / len(r)
    cache[i] = out
    return out


def freno_tech(pesi, frazione=FRENO_TECH):
    """Toglie 'frazione' di S&P 500 e Nasdaq-100 tenuti e la mette in liquidita'."""
    q = sum(pesi.get(k, 0) for k in ("SP500", "NASDAQ")) * frazione
    if q <= 0:
        return pesi
    out = dict(pesi)
    for k in ("SP500", "NASDAQ"):
        if k in out:
            out[k] = out[k] * (1 - frazione)
    out["CASH"] = out.get("CASH", 0) + q
    return out


def regola_base(score, trend_ok):
    """Regola della versione 2: conta solo il trend (prezzo sopra la media a 200 giorni). score e' ignorato."""
    return trend_ok


def scegli(profilo, g, i, sc, regola=None, giorno=None):
    """Composizione del profilo al giorno i: ({chiave: peso}, dettagli dei mercati tenuti, mercati in pausa).
    Ogni mercato della base tiene il suo peso se regola(score COT, trend) e' vera, altrimenti il peso va in
    liquidita'. I mercati non ancora quotati abbastanza a lungo (es. Bitcoin prima del 2015) sono liquidita'."""
    regola = regola or regola_base
    # v6.62: giorno puo' essere passato da fuori quando i = len(g.date), cioe' la rotazione del primo giorno di borsa
    # del mese NON ancora nei prezzi: la scelta usa comunque solo i dati fino a i-1 (la chiusura precedente).
    giorno = giorno or g.date[i]
    pesi, info, esclusi = {}, {}, []
    az0 = profilo.get("az", 0)                                  # quota originale (scala la base)
    az = az0 if (giorno < AZ_FINO or (profilo.get("id") in AZ_DOPO and giorno < AZ_DOPO_FINO)) else 0   # v7.1/v7.61/v9.419
    if az:
        # QUOTA AZIONI SCELTE: accesa solo se l'S&P 500 e' sopra la sua media a 200 giorni (filtro di MERCATO:
        # nel 2008 senza filtro la quota perdeva il 55%), altrimenti va in liquidita' come gli ETF in pausa.
        spy = g.p.get("SPY") or []
        fin = [v for v in spy[max(0, i - SMA):i] if v is not None]
        sma = sum(fin) / len(fin) if len(fin) >= SMA * 0.9 else None
        trend = round((spy[i - 1] / sma - 1) * 100, 1) if sma and spy[i - 1] else None
        if "SAT" not in g.p or g.p["SAT"][i - 1 if i else 0] is None:
            pesi["CASH"] = az                                   # dati delle azioni assenti: quota in liquidita'
            esclusi.append({"k": "AZ", "score": None, "trend": None, "base": round(az * 100, 1),
                            "motivo": "dati dell'Azionario non disponibili in questo aggiornamento: quota in liquidità"})
        elif sma and spy[i - 1] > sma:
            vol = _std([g.rend("SAT", j) for j in range(max(1, i - VOL_GIORNI), i)])
            pesi["AZ"] = az
            info["AZ"] = {"k": "AZ", "vol": (vol or 0) * math.sqrt(252), "score": None, "trend": trend, "base": az}
        else:
            pesi["CASH"] = az
            esclusi.append({"k": "AZ", "score": None, "trend": trend, "base": round(az * 100, 1),
                            "motivo": "S&P 500 sotto la media a 200 giorni: le azioni scelte sono in pausa nella liquidità"})
    for k, w in base_di(profilo, giorno).items():          # v9.439 base valida in questa data
        w = w * (1 - az0)                                       # la base occupa cio' che resta dopo la quota azioni
        if k == "SP500" and az0 and not az:
            w += az0                                            # v7.1: quota delle 5 azioni -> S&P 500 (stesso filtro)
        if k == "CASH":
            pesi["CASH"] = pesi.get("CASH", 0) + w
            continue
        t = TUTTI[k][1]
        if t not in g.p or g.n[t][i - 1 if i else 0] < MIN_STORIA:
            pesi["CASH"] = pesi.get("CASH", 0) + w            # mercato non ancora disponibile
            continue
        col = g.p[t]
        finestra = [v for v in col[max(0, i - SMA):i] if v is not None]
        sma = sum(finestra) / len(finestra) if len(finestra) >= SMA * 0.9 else None
        x = cot_al(sc.get(k), giorno)
        score = x[1] if x else None
        trend = round((col[i - 1] / sma - 1) * 100, 1) if sma else None
        if k in SEMPRE or (sma and regola(score if score is not None else 0, col[i - 1] > sma)):
            vol = _std([g.rend(t, j) for j in range(max(1, i - VOL_GIORNI), i)])
            pesi[k] = pesi.get(k, 0) + w
            info[k] = {"k": k, "vol": (vol or 0) * math.sqrt(252), "score": score, "trend": trend, "base": w}
        else:
            pesi["CASH"] = pesi.get("CASH", 0) + w
            esclusi.append({"k": k, "score": score, "trend": trend, "base": round(w * 100, 1),
                            "motivo": "prezzo sotto la media a 200 giorni: peso in pausa nella liquidità"})
    # v9.263 difesa con la crescita USA in calo (fase nota a fine del mese prima della rotazione)
    if profilo.get("difesa_calo") and CRESCITA_CALO.get(_mese_meno(giorno[:7], 1)):
        pesi = difesa_calo(pesi, profilo["difesa_calo"])
    if profilo.get("freno_tech") and 0 < i <= len(g.date) and tecnologia_debole(g, min(i, len(g.date))):
        pesi = freno_tech(pesi)                                 # v9.268 tecnologia debole: quota USA a meta'
    if ciclo_attivo(profilo, giorno):                           # v9.377 spostamento del ciclo economico
        prima = pesi
        pesi = ciclo(pesi, fase_ciclo(giorno), profilo["ciclo"])
        # lo spostamento VERO di questa rotazione (la scheda mostra questo, non quello teorico: se i mercati di
        # partenza non bastano i punti sono meno di 10; se quelli di arrivo sono in pausa la quota va in liquidita')
        d = {k: round((pesi.get(k, 0) - prima.get(k, 0)) * 100, 1) for k in set(pesi) | set(prima)}
        g.__dict__.setdefault("_ciclo", {})[(profilo.get("id"), tuple(sorted(profilo["base"])), giorno)] = {
            "a": sorted(([k, v] for k, v in d.items() if v >= 0.05), key=lambda x: -x[1]),
            "da": sorted(([k, -v] for k, v in d.items() if v <= -0.05), key=lambda x: -x[1])}
    pesi = {k: round(v, 4) for k, v in pesi.items() if v >= 0.005}
    return pesi, info, esclusi


def _ticker(k):
    """Chiave del portafoglio -> ticker dei prezzi (le chiavi del benchmark sono gia' ticker)."""
    return TUTTI[k][1] if k in TUTTI else k


# v9.802 TETTO VERO (deciso da Ya il 02/01/2027: "Bitcoin non deve superare il 5% dell'esposizione presente"). La quota base resta 5% x 85% = 4,2% e la regola di
#   entrata e uscita non cambia. Prima il 5% era solo la partenza: tra un ribilanciamento e l'altro (soglia di 2 punti, controllo trimestrale) il Bitcoin e' arrivato al
#   20,5% nel 2013 e al 15,6% dopo il 2016. Adesso, il giorno dopo averlo superato, si vende l'eccesso e si torna alla quota base; gli altri mercati lo ricevono in proporzione.
#   PROVA  studi/studio_bitcoin_quota.py (fuori campione dal 2016): 12,1% l'anno invece di 13,7%, drawdown -9,8% invece di -10,5%, danno con Bitcoin a -90% 4,6 punti invece di 14.
#          Circa 2 vendite l'anno dal 2021. Provati anche hold, quote piu' piccole e 20 mercati al suo posto (studio_bitcoin_sostituto.py): nessuno meglio.
TETTO = {"BTC": 0.05}


class Ritaglio(dict):
    """Piano del giorno che corregge SOLO i mercati sopra il tetto: {mercato: peso a cui tornare}. con_soglia lo riconosce e lascia gli altri come sono."""


def sotto_tetto(pesi, obiettivo):
    """Pesi senza nessun mercato sopra il suo tetto: chi lo supera torna all'obiettivo, l'eccesso va agli altri in proporzione."""
    for k, m in TETTO.items():
        w = pesi.get(k, 0)
        if w > m + 1e-9:
            nuovo = min(m, obiettivo.get(k, m))
            resto = sum(v for h, v in pesi.items() if h != k) or 1.0
            pesi = {h: nuovo if h == k else v * (1 - nuovo) / resto for h, v in pesi.items()}
    return pesi


def controlla_tetto(piani, i, quote, base):
    """Alla chiusura del giorno i: se un mercato ha superato il tetto, domani si vende l'eccesso (piani[i + 1], modificato sul posto). base = ultimi pesi decisi."""
    tot = sum(quote.values())
    fuori = {k: base.get(k, m) for k, m in TETTO.items() if tot > 0 and quote.get(k, 0) / tot > m + 1e-9}
    if fuori and i + 1 not in piani:                     # se domani c'e' gia' un ribilanciamento ci pensa con_soglia
        piani[i + 1] = Ritaglio(fuori)


def con_soglia(vecchi, obiettivo, soglia=SOGLIA):
    """Pesi dopo il ribilanciamento: soglia di ribilanciamento (_con_soglia) e poi tetto (sotto_tetto)."""
    return sotto_tetto(dict(vecchi) if isinstance(obiettivo, Ritaglio) else _con_soglia(vecchi, obiettivo, soglia), obiettivo)


def _con_soglia(vecchi, obiettivo, soglia=SOGLIA):
    """v8.33 Pesi DOPO il ribilanciamento con la soglia. vecchi = pesi attuali (somma 1), obiettivo = pesi del modello.
    Gli strumenti gia' tenuti e lontani meno della soglia restano come sono; la differenza si distribuisce tra quelli
    da correggere (in proporzione al loro obiettivo). Se esce un mercato e tutti gli altri sono vicini, si ribilancia
    tutto (la vendita va comunque fatta). Primo acquisto (vecchi vuoto) = obiettivo."""
    if not vecchi or soglia <= 0:
        return dict(obiettivo)
    fermi = {k: vecchi[k] for k in obiettivo if k in vecchi and abs(vecchi[k] - obiettivo[k]) < soglia}
    muovi = {k: w for k, w in obiettivo.items() if k not in fermi}
    if not muovi:
        if set(vecchi) - set(obiettivo):
            return dict(obiettivo)
        return {k: vecchi[k] for k in obiettivo}
    resto, tot = 1.0 - sum(fermi.values()), sum(muovi.values()) or 1.0
    # v9.146 ENTRA UN MERCATO MA TUTTI GLI ALTRI SONO VICINI AL PESO: i "fermi" valgono gia' il 100% e al nuovo
    #   restava ~0 (anche -1e-16: peso negativo -> divisione per zero nelle tasse, portafogli non calcolati il 02/12).
    #   Una rotazione va comunque fatta: si ribilancia tutto sul modello.
    if resto <= 1e-9 and any(w > 0 for w in muovi.values()):
        return dict(obiettivo)
    out = dict(fermi)
    out.update({k: resto * w / tot for k, w in muovi.items()})
    return out


def _ribilancia(valore, quote, nuovi):
    """Nuove quote dopo il ribilanciamento (costo sul capitale scambiato). -> (valore, quote).
    v8.33: nuovi = obiettivo del modello, corretto con la soglia (con_soglia)."""
    tot = sum(quote.values()) or 1.0
    vecchi = {k: v / tot for k, v in quote.items()}
    nuovi = con_soglia(vecchi, nuovi)
    scambio = sum(abs(nuovi.get(k, 0) - vecchi.get(k, 0)) for k in set(nuovi) | set(vecchi))
    valore *= (1 - COSTO * scambio)
    return valore, {k: valore * w for k, w in nuovi.items()}


def simula_prudente(g, pianificati, dal_i, al_i=None, sostituisci=None, fx=None, tassi=None, traccia=None, scambi=None):
    """v6.87 - IL NUMERO ONESTO DEL PORTAFOGLIO (in pagina, PDF, confronti):
      - ACQUISTO PRUDENTE: decisione sulla chiusura del giorno prima, acquisto alla CHIUSURA del giorno di rotazione
        (abbiamo solo prezzi di chiusura). Il movimento del giorno di rotazione resta al portafoglio VECCHIO: e' un
        po' peggio dell'acquisto reale alle 09:00, quindi il numero non e' mai gonfiato;
      - IN EURO (fx = {data: dollari per 1 euro}): ogni mercato rende in dollari x variazione del cambio, senza copertura;
        la LIQUIDITA' matura il tasso BCE sui depositi (tassi, come l'ETF overnight XEON). Senza fx: in dollari;
      - sostituisci = {"AZ": "SPY"}: versione PRUDENTE delle 5 azioni (rendono come l'S&P 500, nessun merito di
        selezione): toglie il possibile vantaggio del bias di sopravvivenza (lo storico usa i titoli di OGGI).
    Stessi pesi, stesse date e stessi costi di simula()."""
    al_i = len(g.date) - 1 if al_i is None else al_i
    sost = _coperti(g, fx, sostituisci)                 # v9.175 Treasury coperti nei numeri in euro
    cambio, tasso, ult_fx, ult_t = [], [], None, 0.0
    for d in g.date:
        ult_fx = (fx or {}).get(d, ult_fx)
        ult_t = (tassi or {}).get(d, ult_t)
        cambio.append(ult_fx)
        tasso.append(ult_t)
    valore, curva, quote = 100.0, [], {}
    pianificati, base = dict(pianificati), {}            # v9.802 copia: il tetto aggiunge i suoi giorni senza toccare il calendario di chi chiama
    for i in range(dal_i, al_i + 1):
        if quote:
            f = cambio[i - 1] / cambio[i] if fx and cambio[i] and cambio[i - 1] else 1.0
            if fx:
                gg = (date.fromisoformat(g.date[i]) - date.fromisoformat(g.date[i - 1])).days
                r_cash = (1 + tasso_liquidita(tasso[i]) / 100) ** (gg / 365) - 1
            nuove = {k: v * (1 + r_cash) if (fx and k == "CASH") else
                     v * (1 + g.rend(_ticker(sost.get(k, k)), i)) * f for k, v in quote.items()}
            # v7.4 traccia = [[i0, i1, {chiave: guadagno}]]: guadagno (in valuta del portafoglio) di ogni componente
            # nelle finestre delle crisi storiche, per dire CHI ha difeso il portafoglio (vedi crisi())
            for i0, i1, acc in traccia or ():
                if i0 < i <= i1:
                    for k in nuove:
                        acc[k] = acc.get(k, 0.0) + nuove[k] - quote[k]
            quote = nuove
            valore = sum(quote.values())
        if i in pianificati:                       # acquisto alla chiusura del giorno di rotazione
            if scambi is not None:                 # v7.51 capitale scambiato (quota del portafoglio, 1 = 100%)
                tot = sum(quote.values()) or 1.0
                vec = {k: v / tot for k, v in quote.items()}
                nuo = con_soglia(vec, pianificati[i])     # v8.33 pesi veri dopo la soglia
                scambi.append((g.date[i], sum(abs(nuo.get(k, 0) - vec.get(k, 0)) for k in set(nuo) | set(vec)) if quote else None,
                               # v8.30 ORDINI al broker: strumenti con un cambio di peso di almeno 0,5 punti (con la
                               # commissione fissa conta il numero di ordini, non solo il capitale scambiato)
                               # la LIQUIDITA' resta sul conto del broker (nessun ETF da comprare): non e' un ordine
                               sum(1 for k in set(nuo) | set(vec) if k != "CASH" and abs(nuo.get(k, 0) - vec.get(k, 0)) >= ORDINE_MIN)))
            base = base if isinstance(pianificati[i], Ritaglio) else pianificati[i]
            valore, quote = _ribilancia(valore, quote, pianificati[i])
        controlla_tetto(pianificati, i, quote, base)
        curva.append((g.date[i], valore))
    return curva


# --------------------------------------------------------------------------- v7.4 CRISI STORICHE (stress test)
# Come si e' comportato ogni profilo nelle grandi crisi da quando esiste il modello (2006). Le finestre sono FISSE e
# decise prima di guardare i risultati: dal massimo dell'S&P 500 prima della crisi al suo minimo (chiusure). Nessuna
# previsione: serve a vedere se la diversificazione (Treasury, oro, materie prime, liquidita' del filtro di trend)
# ha fatto il suo lavoro, e quale ingrediente ha difeso in quale tipo di crisi.
# (id, nome, motore della crisi, massimo S&P 500, minimo S&P 500)
CRISI = [
    ("2008", "Crisi finanziaria", "crescita", "2007-10-09", "2009-03-09"),
    ("2011", "Debito europeo", "crescita", "2011-04-29", "2011-10-03"),
    ("2015", "Cina e petrolio", "crescita", "2015-05-21", "2016-02-11"),
    ("2018", "Fed e dazi", "tassi in rialzo", "2018-09-20", "2018-12-24"),
    ("2020", "Pandemia", "liquidità", "2020-02-19", "2020-03-23"),
    ("2022", "Inflazione e guerra", "inflazione", "2022-01-03", "2022-10-12"),
    ("2025", "Dazi USA", "dazi", "2025-02-19", "2025-04-08"),
]
# componenti del portafoglio raggruppati per il "chi ha difeso"
GRUPPI = {"SP500": "Azioni", "NASDAQ": "Azioni", "DOW": "Azioni", "RUSSELL": "Azioni", "EAFE": "Azioni", "EM": "Azioni",
          "AZ": "Azioni", "US10Y": "Treasury", "USBOND": "Treasury", "GOLD": "Oro", "SILVER": "Oro",
          "COPPER": "Materie prime", "WTI": "Materie prime", "NATGAS": "Materie prime", "BTC": "Bitcoin",
          "ETH": "Bitcoin", "CASH": "Liquidità"}
# mappa dei mercati in ogni crisi (in euro): settori USA (ETF SPDR) e le difese
MAPPA_CRISI = [("XLK", "Tecnologia"), ("XLC", "Comunicazione"), ("XLY", "Beni voluttuari"), ("XLP", "Beni di prima necessità"),
               ("XLV", "Salute"), ("XLF", "Finanza"), ("XLI", "Industria"), ("XLE", "Energia"), ("XLB", "Materiali"),
               ("XLU", "Servizi pubblici"), ("XLRE", "Immobiliare"), ("IEF", "Treasury 10 anni"), ("GLD", "Oro"),
               ("USO", "Petrolio WTI")]


def _indice_data(g, d):
    """Indice dell'ultimo giorno di borsa <= d (None se d e' prima dei dati)."""
    i = None
    for j, x in enumerate(g.date):
        if x > d:
            break
        i = j
    return i


def _in_eur_i(g, fx, t, i0, i1):
    """Rendimento % di un mercato tra i giorni i0 e i1, in euro senza copertura (in dollari se manca il cambio)."""
    c = g.p.get(t) or []
    if i1 >= len(c) or c[i0] is None or c[i1] is None:
        return None
    r = c[i1] / c[i0]
    if fx:
        f0 = f1 = None
        for j in range(i0, -1, -1):
            f0 = fx.get(g.date[j])
            if f0:
                break
        for j in range(i1, -1, -1):
            f1 = fx.get(g.date[j])
            if f1:
                break
        if f0 and f1:
            r *= f0 / f1
    return round((r - 1) * 100, 1)


def _recupero(curva, i0, i_min):
    """Mesi (di calendario, arrotondati) dal massimo pre-crisi al ritorno sopra quel valore; None = non ancora."""
    v0 = curva[i0][1]
    for d, v in curva[i_min:]:
        if v >= v0:
            return round((date.fromisoformat(d) - date.fromisoformat(curva[i0][0])).days / 30.44)
    return None


def finestre_crisi(g, dal_i):
    """[(crisi, i0, i1)] delle crisi che cadono dentro lo storico del modello."""
    out = []
    for c in CRISI:
        i0, i1 = _indice_data(g, c[3]), _indice_data(g, c[4])
        if i0 is not None and i1 is not None and i0 >= dal_i and i1 > i0:
            out.append((c, i0, i1))
    return out


def crisi_profilo(g, piani, dal_i, fx=None, tassi=None):
    """Per ogni crisi: rendimento nella finestra, drawdown massimo dentro la finestra, mesi per tornare al valore
    pre-crisi e contributo di ogni gruppo (in punti % del valore all'inizio della crisi). Stessa curva onesta della
    pagina (euro, acquisto prudente, 5 azioni = S&P 500, costi)."""
    fin = finestre_crisi(g, dal_i)
    tr = [[i0 - dal_i, i1 - dal_i, {}] for _, i0, i1 in fin]       # la curva parte da dal_i
    tr_abs = [[i0, i1, acc] for (_, i0, i1), (_, _, acc) in zip(fin, tr)]
    curva = simula_prudente(g, piani, dal_i, sostituisci={"AZ": "SPY"}, fx=fx, tassi=tassi, traccia=tr_abs)
    out = []
    for (c, i0, i1), (a, b, acc) in zip(fin, tr):
        v0 = curva[a][1]
        tratto = [v for _, v in curva[a:b + 1]]
        mx, dd = v0, 0.0
        for v in tratto:
            mx = max(mx, v)
            dd = min(dd, v / mx - 1)
        gr = {}
        for k, x in acc.items():
            gr[GRUPPI.get(k, "Azioni")] = gr.get(GRUPPI.get(k, "Azioni"), 0.0) + x
        out.append({"id": c[0], "r": round((curva[b][1] / v0 - 1) * 100, 1), "dd": round(dd * 100, 1),
                    "rec": _recupero(curva, a, b),
                    "contrib": {k: round(v / v0 * 100, 1) for k, v in sorted(gr.items(), key=lambda x: x[1])}})
    return out


def crisi_mercati(g, dal_i, fx=None):
    """Elenco delle crisi con l'S&P 500 (in euro, comprato e tenuto: rendimento, drawdown, recupero) e la mappa dei
    mercati (settori USA e difese) nella stessa finestra."""
    out = []
    spy = [(d, v) for d, v in zip(g.date, g.p["SPY"]) if v is not None]
    eur = dict(in_euro(spy, fx)) if fx else dict(spy)               # S&P 500 in euro (cambio del giorno o l'ultimo)
    for c, i0, i1 in finestre_crisi(g, dal_i):
        sp = [(d, eur[d]) for d in g.date[i0:] if d in eur]
        mx, dd = sp[0][1], 0.0
        for _, v in sp[:i1 - i0 + 1]:
            mx = max(mx, v)
            dd = min(dd, v / mx - 1)
        mappa = [{"t": t, "n": n, "r": _in_eur_i(g, fx, t, i0, i1)} for t, n in MAPPA_CRISI
                 if (g.n.get(t) or [0] * len(g.date))[i0] > 0]
        out.append({"id": c[0], "nome": c[1], "motore": c[2], "dal": g.date[i0], "al": g.date[i1],
                    "giorni": i1 - i0, "sp": {"r": _in_eur_i(g, fx, "SPY", i0, i1), "dd": round(dd * 100, 1),
                                              "rec": _recupero(sp, 0, i1 - i0)},
                    "mappa": sorted([m for m in mappa if m["r"] is not None], key=lambda m: -m["r"])})
    return out


# --------------------------------------------------------------------------- v7.8 TASSE ITALIANE (regime amministrato)
# Il broker trattiene le tasse a ogni vendita (Scalable in Italia). Regole usate (persona fisica residente):
#   - ETF azionari: guadagno = reddito di CAPITALE, 26% subito; la PERDITA va nello "zainetto" (redditi diversi) e
#     NON si compensa con guadagni di altri ETF;
#   - ETF di titoli di Stato (Treasury, white list): 12,5% sul guadagno; la perdita entra nello zainetto al 48,08%;
#   - ETC/ETP (oro, rame, petrolio, Bitcoin) e azioni singole: REDDITI DIVERSI al 26%: il guadagno usa prima lo
#     zainetto (perdite dei 4 anni precedenti), la perdita va nello zainetto;
#   - liquidita': interessi tassati al 26%; imposta di bollo 0,2% l'anno sul valore del conto (31 dicembre).
# Costo medio ponderato per ogni strumento (come il regime amministrato). Le tasse escono dal conto il giorno della
# vendita. "Netto finale" = come se si vendesse tutto l'ultimo giorno (per confrontare con chi compra e tiene).
# Le tasse si pagano con la vendita stessa: si vende un po' di piu' per pagarle (calcolo ripetuto fino a stabilita').
CLASSE_FISCALE = {"US10Y": "stato", "USBOND": "stato",
                  "GOLD": "diversi", "SILVER": "diversi", "PLATINUM": "diversi", "COPPER": "diversi", "WTI": "diversi",
                  "NATGAS": "diversi", "CORN": "diversi", "WHEAT": "diversi", "SOY": "diversi", "BTC": "diversi",
                  "ETH": "diversi", "AZ": "diversi"}             # il resto: ETF azionari ("etf"); CASH a parte
ALIQUOTA, ALIQ_STATO, QUOTA_STATO, BOLLO, ANNI_ZAINETTO = 0.26, 0.125, 0.4808, 0.002, 4


def simula_tasse(g, pianificati, dal_i, sostituisci=None, fx=None, tassi=None):
    """Come simula_prudente (euro, acquisto alla chiusura, costi) ma con le tasse italiane del regime amministrato.
    -> (curva netta [(data, valore)], valore netto se si vende tutto l'ultimo giorno, tasse pagate in totale)."""
    sost = _coperti(g, fx, sostituisci)                 # v9.175
    cambio, tasso, ult_fx, ult_t = [], [], None, 0.0
    for d in g.date:
        ult_fx = (fx or {}).get(d, ult_fx)
        ult_t = (tassi or {}).get(d, ult_t)
        cambio.append(ult_fx)
        tasso.append(ult_t)
    quote, costo, zaino, curva, pagate = {}, {}, [], [], 0.0    # zaino = [[anno, perdita ancora usabile]]

    def realizza(k, guadagno, anno):
        """Tassa di una vendita (guadagno > 0) o perdita nello zainetto; restituisce le tasse da pagare."""
        cl = CLASSE_FISCALE.get(k, "etf")
        if guadagno < 0:
            zaino.append([anno, -guadagno * (QUOTA_STATO if cl == "stato" else 1.0)])
            return 0.0
        if cl == "stato":
            return guadagno * ALIQ_STATO
        if cl == "diversi":                             # prima si consumano le perdite piu' vecchie ancora valide
            for z in zaino:
                if z[0] >= anno - ANNI_ZAINETTO and z[1] > 0 and guadagno > 0:
                    usa = min(z[1], guadagno)
                    z[1] -= usa
                    guadagno -= usa
        return guadagno * ALIQUOTA

    pianificati, base = dict(pianificati), {}            # v9.802 tetto
    for i in range(dal_i, len(g.date)):
        if i - 1 >= dal_i:
            controlla_tetto(pianificati, i - 1, quote, base)
        if i in pianificati and not isinstance(pianificati[i], Ritaglio):
            base = pianificati[i]
        anno = int(g.date[i][:4])
        if quote:
            f = cambio[i - 1] / cambio[i] if fx and cambio[i] and cambio[i - 1] else 1.0
            nuove = {}
            for k, v in quote.items():
                if k == "CASH":
                    gg = (date.fromisoformat(g.date[i]) - date.fromisoformat(g.date[i - 1])).days
                    r = (1 + tasso_liquidita(tasso[i]) / 100) ** (gg / 365) - 1 if fx else g.rend(_ticker("CASH"), i)
                    nuove[k] = v * (1 + r * (1 - ALIQUOTA))     # interessi gia' netti
                    if not fx:
                        costo[k] = nuove[k]                    # senza euro: la liquidita' non accumula plusvalenze
                else:
                    nuove[k] = v * (1 + g.rend(_ticker(sost.get(k, k)), i)) * f
            quote = nuove
            if i + 1 < len(g.date) and g.date[i + 1][:4] != g.date[i][:4]:      # bollo al 31 dicembre
                b = sum(quote.values()) * BOLLO
                tot = sum(quote.values())
                quote = {k: v * (1 - b / tot) for k, v in quote.items()}
                pagate += b
        if i in pianificati:
            nuovi = pianificati[i]
            if quote:                                          # v8.33 soglia di ribilanciamento
                _t = sum(quote.values()) or 1.0
                nuovi = con_soglia({k: v / _t for k, v in quote.items()}, nuovi)
            if not quote:                                      # primo acquisto
                quote = {k: 100.0 * w for k, w in nuovi.items()}
                costo = dict(quote)
            else:
                valore = sum(quote.values())
                tot = valore or 1.0
                scambio = sum(abs(nuovi.get(k, 0) - quote.get(k, 0) / tot) for k in set(nuovi) | set(quote))
                z0 = [list(z) for z in zaino]
                netto = valore * (1 - COSTO * scambio)
                for _ in range(4):                             # le tasse si pagano vendendo un po' di piu': si itera
                    zaino[:] = [list(z) for z in z0]
                    tassa = 0.0
                    for k, v in quote.items():
                        obiettivo = netto * nuovi.get(k, 0)
                        if k != "CASH" and v > obiettivo + 1e-9:
                            tassa += realizza(k, (v - obiettivo) / v * (v - costo.get(k, v)), anno)
                    netto = (valore - tassa) * (1 - COSTO * scambio)
                pagate += tassa
                for k in set(quote) | set(nuovi):              # costo fiscale: vendite in proporzione, acquisti al prezzo
                    v, obiettivo = quote.get(k, 0.0), netto * nuovi.get(k, 0)
                    if k == "CASH":
                        costo[k] = obiettivo
                    elif obiettivo < v and v > 0:             # v9.146 mai dividere per una quota nulla
                        costo[k] = costo.get(k, v) * (max(obiettivo, 0.0) / v)
                    else:
                        costo[k] = costo.get(k, 0.0) + (obiettivo - v)
                quote = {k: netto * w for k, w in nuovi.items()}
                costo = {k: c for k, c in costo.items() if k in quote}
        curva.append((g.date[i], sum(quote.values()) if quote else 100.0))
    # vendita finale di tutto (per confrontare con chi compra e tiene fino alla fine)
    anno = int(g.date[-1][:4])
    finale = sum(quote.values()) - sum(realizza(k, v - costo.get(k, v), anno) for k, v in quote.items() if k != "CASH")
    return curva, finale, pagate


def robustezza(g, prof, sc, giorni, fx=None, tassi=None, liq=None):
    """v7.11 TEST DI ROBUSTEZZA: lo stesso profilo con il filtro di trend a 150 e 250 giorni invece di 200 (stessa
    misura onesta). Se rendimento e drawdown restano vicini il modello non e' cucito sul passato. Restituisce
    {sma: {"cagr", "maxdd"}} sull'intero storico."""
    global SMA
    out, base = {}, SMA
    try:
        for n in (150, 250):
            SMA = n
            piani, prec = {}, None
            for i in giorni:
                pesi = scegli(prof, g, i, sc)[0]
                ins = frozenset(k for k in pesi if k != "CASH")
                if prec is None or ins != prec or g.date[i][5:7] in TRIMESTRI:
                    piani[i] = pesi
                prec = ins
            st = statistiche(simula_prudente(g, piani, giorni[0], sostituisci={"AZ": "SPY"}, fx=fx, tassi=tassi), liq)
            out[n] = {"cagr": st["cagr"], "maxdd": st["maxdd"]} if st else None
    finally:
        SMA = base
    return out


def profilo_rischio(curva, bench, storia):
    """v9.268 PROFILO DI RISCHIO (Ya, 06/12/2026; studi/studio_profilo_rischio.py): misure di asimmetria del portafoglio
    sull'intero storico, mese per mese, contro l'S&P 500 nella stessa misura (euro, acquisto prudente).
      su / giu: quanta parte del rialzo / del ribasso dell'S&P 500 il portafoglio ha preso, nei mesi in cui l'S&P sale /
                scende (somma dei rendimenti del portafoglio / somma di quelli dell'S&P, in %);
      gp: guadagni dei mesi positivi diviso perdite dei mesi negativi (gp_sp lo stesso per l'S&P 500);
      pos: % di mesi positivi; liq: liquidita' media tenuta (% del capitale, dal piano dei mesi).
    None se mancano le curve."""
    def mesi(c):
        m = {}
        for d, v in c or []:
            m[d[:7]] = v
        k = sorted(m)
        return {b: m[b] / m[a] - 1 for a, b in zip(k[:-1], k[1:])}
    rp, rs = mesi(curva), mesi(bench)
    com = [k for k in rp if k in rs]
    if len(com) < 24:
        return None
    up = [k for k in com if rs[k] > 0]
    dn = [k for k in com if rs[k] < 0]
    gp = lambda r: sum(x for x in r if x > 0) / -sum(x for x in r if x < 0) if any(x < 0 for x in r) else None
    liq = [pp.get("CASH", 0) for _, pp in storia] if storia else []
    return {"su": round(100 * sum(rp[k] for k in up) / sum(rs[k] for k in up)) if up else None,
            "giu": round(100 * sum(rp[k] for k in dn) / sum(rs[k] for k in dn)) if dn else None,
            "gp": round(gp([rp[k] for k in com]), 2), "gp_sp": round(gp([rs[k] for k in com]), 2),
            "pos": round(100 * sum(1 for k in com if rp[k] > 0) / len(com)),
            "pos_sp": round(100 * sum(1 for k in com if rs[k] > 0) / len(com)),
            "liq": round(100 * sum(liq) / len(liq)) if liq else None,
            "dal": com[0], "mesi": len(com)}


def rischio_esteso(curva, liq=None, scambi=None, bench=None):
    """v7.51 RISCHIO E COSTI A CONFRONTO (tabella dei 3 profili). Idee dai libri studiati con Ya (11/2026):
      - Gregoriou, "Hedge Funds: Insights in Performance": volatilita' e Sharpe sottovalutano il rischio quando le
        perdite sono rare ma grandi (asimmetria negativa) -> SORTINO e ASIMMETRIA dei rendimenti mensili;
      - Barber-Odean / Ferri: le operazioni costano -> CAPITALE SCAMBIATO l'anno e COSTO ANNUO stimato.
    curva = [(data, valore)] giornaliera (euro, acquisto prudente); liq = curva della liquidita'; scambi = [(data, quota
    scambiata o None per l'acquisto iniziale)] da simula_prudente. Tutto descrittivo: nessuna regola cambia."""
    if len(curva) < 300:
        return None
    v = [x[1] for x in curva]
    anni = (date.fromisoformat(curva[-1][0]) - date.fromisoformat(curva[0][0])).days / 365.25
    cagr = (v[-1] / v[0]) ** (1 / anni) - 1
    liq_cagr = 0.0
    if liq:
        lq = [x for d, x in liq if curva[0][0] <= d <= curva[-1][0]]
        if len(lq) > 1:
            liq_cagr = (lq[-1] / lq[0]) ** (1 / anni) - 1
    # SORTINO: rendimento annuo oltre la liquidita' diviso la volatilita' dei soli giorni negativi (annualizzata)
    r = [v[i] / v[i - 1] - 1 for i in range(1, len(v))]
    giu = math.sqrt(sum(x * x for x in r if x < 0) / len(r)) * math.sqrt(252)
    sortino = round((cagr - liq_cagr) / giu, 2) if giu else None
    # rendimenti mensili (fine mese su fine mese)
    fm = {}
    for d, x in curva:
        fm[d[:7]] = (d, x)
    mesi = sorted(fm)
    rm = [fm[mesi[i]][1] / fm[mesi[i - 1]][1] - 1 for i in range(1, len(mesi))]
    # PEGGIORI 12 MESI: rendimento piu' basso su 12 mesi consecutivi (fine mese su fine mese)
    peg12 = None
    for i in range(12, len(mesi)):
        x = fm[mesi[i]][1] / fm[mesi[i - 12]][1] - 1
        if peg12 is None or x < peg12[0]:
            peg12 = (x, mesi[i - 12], mesi[i])
    # ASIMMETRIA (skewness) dei rendimenti mensili: negativa = perdite rare ma piu' grandi dei guadagni
    n = len(rm)
    mu = sum(rm) / n
    sd = math.sqrt(sum((x - mu) ** 2 for x in rm) / n) or 1e-12
    asim = sum((x - mu) ** 3 for x in rm) / n / sd ** 3
    # v7.55 CVaR: perdita MEDIA nel 5% dei mesi peggiori (le code della distribuzione, Gregoriou cap. 22 e 24)
    peggiori = sorted(rm)[:max(1, round(len(rm) * 0.05))]
    cvar = sum(peggiori) / len(peggiori)
    # v7.55 DRAWDOWN IN 1 ANNO SU 10: per ogni inizio mese, drawdown massimo nei 12 mesi successivi (252 sedute);
    # il 90 percentile dice quanto si e' perso, almeno, in un anno "brutto" su dieci
    dd12 = []
    inizi = sorted({i for i, (d, _) in enumerate(curva) if i == 0 or d[:7] != curva[i - 1][0][:7]})
    for i0 in inizi:
        if i0 + 252 > len(v):
            break
        picco, peg = v[i0], 0.0
        for x in v[i0:i0 + 252]:
            picco = max(picco, x)
            peg = min(peg, x / picco - 1)
        dd12.append(peg)
    dd90 = sorted(dd12)[int(len(dd12) * 0.1)] if len(dd12) >= 20 else None
    # CAPITALE SCAMBIATO l'anno (escluso l'acquisto iniziale) e COSTO ANNUO con il costo del modello (COSTO)
    sc = [x[1] for x in (scambi or []) if x[1] is not None]
    giro = sum(sc) / anni if sc else (0.0 if scambi else None)       # solo acquisto iniziale: niente scambi
    rot = sum(1 for q in sc if q > 0.005) / anni if sc else (0.0 if scambi else None)
    # v8.30 ORDINI l'anno (escluso l'acquisto iniziale) e ordini dell'acquisto iniziale: servono al terminale per
    # stimare la commissione FISSA del broker sul capitale dell'utente (es. 2 euro a ordine su 5.000 euro)
    od = [x[2] for x in (scambi or []) if len(x) > 2 and x[1] is not None]
    od0 = [x[2] for x in (scambi or []) if len(x) > 2 and x[1] is None]
    # v8.51 BETA e ALFA contro l'S&P 500 (libro CFA Vol. 9, CAPM / alfa di Jensen; studi/risultati_alfa_beta.txt):
    #   regressione dei rendimenti mensili del profilo su quelli dell'S&P 500 misurato allo stesso modo (euro,
    #   acquisto prudente). beta = quanta parte del rischio dell'S&P 500 il profilo prende; alfa = rendimento annuo in
    #   piu' rispetto a quel rischio. t = quanto e' affidabile l'alfa (sopra 2 = difficilmente un caso).
    ba = {}
    if bench:
        fb = {}
        for d, x in bench:
            fb[d[:7]] = x
        cop = [(rm[i - 1], fb[mesi[i]] / fb[mesi[i - 1]] - 1) for i in range(1, len(mesi))
               if mesi[i] in fb and mesi[i - 1] in fb]
        if len(cop) >= 36:
            ys, xs = [c[0] for c in cop], [c[1] for c in cop]
            nx = len(xs)
            mx, my = sum(xs) / nx, sum(ys) / nx
            sxx = sum((q - mx) ** 2 for q in xs)
            if sxx > 0:
                bt = sum((q - mx) * (w - my) for q, w in zip(xs, ys)) / sxx
                al = my - bt * mx
                res = sum((w - al - bt * q) ** 2 for q, w in zip(xs, ys))
                se = math.sqrt(res / (nx - 2) * (1 / nx + mx * mx / sxx)) if nx > 2 else 0
                ba = {"beta": round(bt, 2), "alfa": round(al * 1200, 1), "alfa_t": round(al / se, 1) if se else None}
    return {**ba, "sortino": sortino, "asimmetria": round(asim, 2), "cvar_mese": round(cvar * 100, 1),
            "dd_1su10": round(dd90 * 100, 1) if dd90 is not None else None,
            "peggiori12": [round(peg12[0] * 100, 1), peg12[1], peg12[2]] if peg12 else None,
            "scambiato_anno": round(giro * 100) if giro is not None else None,
            "rotazioni_anno": round(rot, 1) if rot is not None else None,
            "costo_anno": round(giro * COSTO * 100, 2) if giro is not None else None,
            "ordini_anno": round(sum(od) / anni, 1) if scambi and len(scambi[0]) > 2 else None,
            "ordini_iniziali": od0[0] if od0 else None}


def _dd_rec(curva):
    """v7.19 Drawdown peggiore (%) della curva [(data, valore)] e MESI dal picco prima del drawdown al ritorno sopra
    quel picco (None = non ancora tornato in pari)."""
    mx, mxd, peg, picco = 0.0, None, 0.0, None
    for d, v in curva:
        if v > mx:
            mx, mxd = v, d
        if mx and v / mx - 1 < peg:
            peg, picco = v / mx - 1, mxd
    if picco is None:
        return 0.0, 0
    pv = dict(curva)[picco]
    dopo = next((d for d, v in curva if d > picco and v >= pv), None)
    mesi = round((date.fromisoformat(dopo) - date.fromisoformat(picco)).days / 30.44) if dopo else None
    return round(peg * 100, 1), mesi


def tasse_profilo(g, piani, dal_i, fx=None, tassi=None, liq=None):
    """Rendimento annuo prima e dopo le tasse (vendendo tutto alla fine) del profilo e dell'S&P 500 comprato e
    tenuto (tasse solo alla vendita finale + bollo), dal primo ribilancio a oggi.
    v7.19 CONFRONTO (deciso con Ya il 09/11/2026): tre modi di investire lo stesso capitale, dopo le tasse e dal primo
    ribilancio (quindi con il 2008 dentro): il profilo, meta' S&P 500 comprato e tenuto + meta' profilo (due parti
    separate del conto, mai ribilanciate tra loro) e solo S&P 500. Per ognuno: rendimento annuo netto, drawdown
    peggiore e mesi per tornare in pari."""
    lordo = simula_prudente(g, piani, dal_i, sostituisci={"AZ": "SPY"}, fx=fx, tassi=tassi)
    netta, finale, _ = simula_tasse(g, piani, dal_i, sostituisci={"AZ": "SPY"}, fx=fx, tassi=tassi)
    anni = (date.fromisoformat(g.date[-1]) - date.fromisoformat(g.date[dal_i])).days / 365.25
    ca = lambda v: round(((v / 100.0) ** (1 / anni) - 1) * 100, 1)
    sp_c, sp_fin, _ = simula_tasse(g, {dal_i: {"SP500": 1.0}}, dal_i, fx=fx, tassi=tassi)
    sp_l = simula_prudente(g, {dal_i: {"SP500": 1.0}}, dal_i, fx=fx, tassi=tassi)
    a, b = dict(netta), dict(sp_c)
    mix = [(d, (a[d] + b[d]) / 2) for d in sorted(set(a) & set(b))]
    confronto = []
    for k, curva, fin in (("prof", netta, finale), ("mix", mix, (finale + sp_fin) / 2), ("sp", sp_c, sp_fin)):
        dd, rec = _dd_rec(curva)
        confronto.append({"k": k, "netto": ca(fin), "dd": dd, "rec": rec})
    return {"cagr_lordo": ca(lordo[-1][1]), "cagr_netto": ca(finale),
            "sp500_lordo": ca(sp_l[-1][1]), "sp500_netto": ca(sp_fin), "dal": g.date[dal_i], "confronto": confronto}


# --------------------------------------------------------------------------- v6.100 SIMULATORE (punto 6)
# Cosa sarebbe successo a un capitale investito in QUALSIASI mese dello storico (finestre mobili, partenza ogni mese)
# per 1, 3, 5 e 10 anni, sulla stessa curva onesta del sito (euro, acquisto prudente, 5 azioni = S&P 500, costi).
# LEVA MODERATA: rendimento giornaliero x leva, meno il costo del prestito sulla parte presa a prestito
# (tasso BCE + SPREAD_LEVA, ipotesi prudente: il costo reale dipende dal broker). Leva ribilanciata ogni giorno.
# PRELIEVO: per le finestre di 10 anni, il prelievo annuo massimo (in % del capitale iniziale, preso ogni mese) che
# lascia il capitale finale almeno pari a quello iniziale: e' la "rendita" che lo storico avrebbe sostenuto.
ORIZZONTI = (1, 3, 5, 10)
LEVE = (1.0, 1.3, 1.5)
SPREAD_LEVA = 2.0              # punti % sopra il tasso BCE (ipotesi; con leva 1.0 nessun costo)


def _pct(x, q):
    x = sorted(x)
    if not x:
        return None
    k = (len(x) - 1) * q
    a, b = int(math.floor(k)), int(math.ceil(k))
    return x[a] + (x[b] - x[a]) * (k - a)


def con_leva(curva, tassi, leva):
    """Curva giornaliera con leva costante (ribilanciata ogni giorno) e costo del prestito."""
    if leva == 1.0:
        return list(curva)
    out, v, ut = [curva[0]], 100.0, 0.0
    for (d0, a), (d1, b) in zip(curva, curva[1:]):
        ut = tassi.get(d1, ut)
        gg = (date.fromisoformat(d1) - date.fromisoformat(d0)).days
        costo = (leva - 1) * ((ut + SPREAD_LEVA) / 100) * gg / 365
        v *= max(0.0, 1 + leva * (b / a - 1) - costo)
        out.append((d1, v))
    return out


def _mensile(curva):
    """Ultimo valore di ogni mese: [(AAAA-MM, valore)]."""
    m = {}
    for d, v in curva:
        m[d[:7]] = v
    return sorted(m.items())


def _prelievo(rend, lo=0.0, hi=0.4):
    """Prelievo annuo massimo (frazione del capitale iniziale, 1/12 ogni mese) con capitale finale >= iniziale."""
    def finale(w):
        v = 1.0
        for r in rend:
            v = v * (1 + r) - w / 12
            if v <= 0:
                return 0.0
        return v
    if finale(lo) < 1:
        return 0.0
    for _ in range(30):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if finale(mid) >= 1 else (lo, mid)
    return lo


def simulatore(curva, tassi):
    """{"dal", "spread", "leve": {leva: {orizzonte: {p5,p25,p50,p75,p95 (multipli del capitale), perdita (% finestre
    in perdita), dd (drawdown peggiore mediano, %), n}}}, "prelievo": {leva: {p10, p50}} (% annuo, 10 anni)}"""
    if not curva or len(curva) < 300:
        return None
    out = {"dal": curva[0][0], "spread": SPREAD_LEVA, "leve": {}, "prelievo": {},
           # v9.76 (Ya, 28/11/2026: "a leva 1,5 non ci sono indicazioni su quanto vado a pagare") tasso BCE di oggi e
           #   costo di compravendita del modello: la pagina mostra in euro cosa e' gia' tolto dal risultato
           "tasso": round(tassi[max(tassi)], 2) if tassi else None, "costo": COSTO * 100}
    for L in LEVE:
        cl = con_leva(curva, tassi or {}, L)
        gv = [v for _, v in cl]                        # valori GIORNALIERI (per il drawdown vero, anche a meta' mese)
        fine = {}
        for j, (d, _) in enumerate(cl):
            fine[d[:7]] = j                            # indice dell'ultimo giorno di ogni mese
        idx = [fine[m] for m in sorted(fine)]
        val = [gv[j] for j in idx]
        rend = [val[i] / val[i - 1] - 1 for i in range(1, len(val))]
        per_o = {}
        for anni in ORIZZONTI:
            n = anni * 12
            mult, dd = [], []
            for i in range(0, len(val) - n):
                mult.append(val[i + n] / val[i])
                picco, peg = gv[idx[i]], 0.0
                for x in gv[idx[i]:idx[i + n] + 1]:
                    picco = max(picco, x)
                    peg = min(peg, x / picco - 1)
                dd.append(peg)
            if len(mult) < 12:
                continue
            per_o[str(anni)] = {**{f"p{q}": round(_pct(mult, q / 100), 4) for q in (5, 25, 50, 75, 95)},
                                "perdita": round(100 * sum(1 for m in mult if m < 1) / len(mult), 1),
                                "dd": round(100 * _pct(dd, 0.5), 1), "dd_peggiore": round(100 * min(dd), 1),
                                "n": len(mult)}
        out["leve"][str(L)] = per_o
        w = [_prelievo(rend[i:i + 120]) for i in range(0, len(rend) - 120 + 1)]
        if len(w) >= 12:
            out["prelievo"][str(L)] = {"p10": round(100 * _pct(w, 0.10), 1), "p50": round(100 * _pct(w, 0.5), 1)}
    return out


def indice_liquidita(g, tassi, dal_i):
    """Valore di 100 euro tenuti in liquidita' al tasso BCE sui depositi (per "oltre la liquidita'")."""
    v, out, ult = 100.0, [], 0.0
    for i in range(dal_i, len(g.date)):
        ult = tassi.get(g.date[i], ult)
        if i > dal_i:
            gg = (date.fromisoformat(g.date[i]) - date.fromisoformat(g.date[i - 1])).days
            v *= (1 + tasso_liquidita(ult) / 100) ** (gg / 365)
        out.append((g.date[i], v))
    return out


def simula(g, pianificati, dal_i, al_i=None):
    """Valore del portafoglio giorno per giorno. pianificati = {indice giorno: {chiave: peso}}.
    I pesi derivano liberamente tra un ribilanciamento e l'altro (come in un conto reale)."""
    # v6.69 GIORNO DI ROTAZIONE: la composizione e' decisa sulla chiusura del giorno prima (i-1) ed eseguita
    # all'apertura del giorno i, quindi il movimento del giorno i appartiene al portafoglio NUOVO. Prima di v6.69 il
    # rendimento di quel giorno non veniva contato a nessuno (spariva un giorno di borsa a ogni ribilanciamento).
    al_i = len(g.date) - 1 if al_i is None else al_i
    valore, curva, quote = 100.0, [], {}
    pianificati, base = dict(pianificati), {}            # v9.802 tetto
    for i in range(dal_i, al_i + 1):
        if i in pianificati:
            base = base if isinstance(pianificati[i], Ritaglio) else pianificati[i]
            tot = sum(quote.values()) or 1.0
            vecchi = {k: v / tot for k, v in quote.items()}
            nuovi = con_soglia(vecchi, pianificati[i])          # v8.33 soglia di ribilanciamento
            scambio = sum(abs(nuovi.get(k, 0) - vecchi.get(k, 0)) for k in set(nuovi) | set(vecchi))
            valore *= (1 - COSTO * scambio)
            quote = {k: valore * w for k, w in nuovi.items()}
        if quote:
            quote = {k: v * (1 + g.rend(_ticker(k), i)) for k, v in quote.items()}
            valore = sum(quote.values())
        controlla_tetto(pianificati, i, quote, base)
        curva.append((g.date[i], valore))
    return curva


def statistiche(curva, liq=None):
    """CAGR, volatilita', drawdown massimo, peggior mese, % di mesi positivi (niente statistiche per anno solare:
    il portafoglio ruota ogni mese, il rischio si legge mese per mese).
    v6.87: anche CALMAR (rendimento annuo / drawdown massimo), RECUPERO (mesi dal picco prima del drawdown peggiore
    al ritorno sopra quel picco; None = non ancora recuperato) e, con liq = curva della liquidita' in euro,
    OLTRE LA LIQUIDITA' (rendimento annuo meno quello della liquidita' nello stesso periodo)."""
    if len(curva) < 40:
        return None
    v = [x[1] for x in curva]
    anni = (date.fromisoformat(curva[-1][0]) - date.fromisoformat(curva[0][0])).days / 365.25
    r = [v[i] / v[i - 1] - 1 for i in range(1, len(v))]
    picco, dd, dd_data, picco_data, dd_picco = v[0], 0.0, curva[0][0], curva[0][0], curva[0][0]
    for d, x in curva:
        if x > picco:
            picco, picco_data = x, d
        if x / picco - 1 < dd:
            dd, dd_data, dd_picco = x / picco - 1, d, picco_data
    # recupero: dal picco prima del drawdown peggiore al primo giorno di nuovo sopra quel picco
    recupero = None
    if dd < 0:
        livello = dict(curva)[dd_picco]
        dopo = [d for d, x in curva if d > dd_data and x >= livello]
        if dopo:
            a, b = date.fromisoformat(dd_picco), date.fromisoformat(dopo[0])
            recupero = round((b - a).days / 30.44)
    fine_mese = {}
    for d, x in curva:
        fine_mese[d[:7]] = x
    mesi = list(fine_mese.items())
    rm = [(mesi[i][0], mesi[i][1] / mesi[i - 1][1] - 1) for i in range(1, len(mesi))]
    # v9.797 anche il PRIMO mese conta: la sua base e' il primo valore della curva. Prima si partiva dal secondo, e nel registro dal vivo novembre spariva:
    #   "peggior mese +1,2%, mesi positivi 100%" con il totale a -1,7%. Un mese con una sola chiusura e' il punto di partenza, non un mese
    if mesi and sum(1 for d, _ in curva if d[:7] == mesi[0][0]) > 1:
        rm.insert(0, (mesi[0][0], mesi[0][1] / v[0] - 1))
    pm = min(rm, key=lambda x: x[1]) if rm else None
    cagr = round(((v[-1] / v[0]) ** (1 / anni) - 1) * 100, 1) if anni > 0.5 else None
    oltre = liq_cagr = None
    if liq and cagr is not None:
        lq = [x for d, x in liq if curva[0][0] <= d <= curva[-1][0]]
        if len(lq) > 1:
            liq_cagr = round(((lq[-1] / lq[0]) ** (1 / anni) - 1) * 100, 1)
            oltre = round(cagr - liq_cagr, 1)
    return {
        "calmar": round(cagr / abs(dd * 100), 2) if cagr is not None and dd < 0 else None,
        "recupero_mesi": recupero, "recupero_da": dd_picco if dd < 0 else None,
        "liq_cagr": liq_cagr, "oltre_liq": oltre,
        "dal": curva[0][0], "al": curva[-1][0],
        "cagr": cagr,
        "totale": round((v[-1] / v[0] - 1) * 100, 1),
        "vol": round((_std(r) or 0) * math.sqrt(252) * 100, 1),
        "maxdd": round(dd * 100, 1), "maxdd_data": dd_data,
        "peggior_mese": [pm[0], round(pm[1] * 100, 1)] if pm else None,
        "mesi_pos": round(100 * sum(1 for _, x in rm if x > 0) / len(rm)) if rm else None,
    }


def cambio_eur(cartella=CARTELLA):
    """{data: dollari per 1 euro} dall'archivio FRED (storico/DEXUSEU.csv). Vuoto se manca: niente statistiche in euro."""
    try:
        with open(os.path.join(cartella, "DEXUSEU.csv"), encoding="utf-8") as f:
            rd = csv.reader(f)
            next(rd, None)
            return {r[0]: float(r[1]) for r in rd if len(r) == 2 and r[1]}
    except (OSError, ValueError):
        return {}


def in_euro(curva, fx):
    """Curva in dollari -> in euro SENZA copertura: valore / cambio EUR/USD del giorno (o dell'ultimo disponibile)."""
    out, ult = [], None
    for d, v in curva or []:
        ult = fx.get(d, ult)
        if ult:
            out.append((d, v / ult))
    return out


def tasso_liquidita(t):
    """v7.5 REGOLA DELLA LIQUIDITA' (studio 07/11/2026, Ya): con il tasso BCE sui depositi SOTTO ZERO (2014-2022) l'ETF
    overnight (XEON) perde un po' ogni giorno: la liquidita' resta ferma sul conto a 0%. Con il tasso positivo matura
    il tasso BCE (XEON o interessi del conto). Studio 2006-2015 / verifica 2016+: +0,1-0,3% l'anno sulla liquidita',
    nessun drawdown della liquidita' (prima -2,9%). Scartato nello stesso studio: spostare la liquidita' in Treasury
    USA 1-3 anni quando il dollaro e' in trend (EUR/USD sotto la media a 200 giorni): +0,2% l'anno sul Conservativo
    ma drawdown da -7,1% a -9,4% e -10% nel 2008 (la liquidita' diventa una scommessa sul cambio)."""
    return t if t > 0 else 0.0


# --------------------------------------------------------------------------- v9.175 TREASURY COPERTI DAL CAMBIO
# Studio (regole fissate prima, risultati_trimestrale_copertura.txt): la quota Treasury 10 anni (US10Y) in un ETF
# coperto EUR migliora rendimento/volatilita' su tutti e tre i profili (verifica 2016+: 0,96->0,98, 0,98->1,00,
# 1,28->1,34). Rendimento coperto = rendimento dell'ETF in dollari + (tasso BCE - T-bill USA 3 mesi) - 0,10% l'anno,
# senza effetto del cambio. Nei calcoli e' il prezzo sintetico "IEF_H" (in dollari, costruito in modo che convertito
# in euro renda come la classe coperta). La LINEA LIVE non si riscrive: dal LIVE_V3_DAL al COPERTI_DAL "IEF_H" rende
# esattamente come IEF senza copertura (i mesi gia' vissuti restano quelli comprati davvero).
COPERTI_DAL = "2027-01-01"
TER_COPERTURA = 0.10


def tassi_usa(cartella=CARTELLA):
    """{data: T-bill USA a 3 mesi in %} dall'archivio FRED (storico/DTB3.csv). Vuoto se manca."""
    try:
        with open(os.path.join(cartella, "DTB3.csv"), encoding="utf-8") as f:
            rd = csv.reader(f)
            next(rd, None)
            return {r[0]: float(r[1]) for r in rd if len(r) == 2 and r[1] not in ("", ".")}
    except (OSError, ValueError):
        return {}


def ief_coperto(ief, fx, te, tb, live_dal=None, coperti_dal=COPERTI_DAL):
    """Punti [(data, prezzo)] di IEF -> prezzo sintetico "IEF_H" (vedi sopra). [] se mancano cambio o tassi."""
    if not (ief and fx and te and tb):
        return []
    live_dal = live_dal or LIVE_V3_DAL
    out, ult_fx, ult_te, ult_tb, prec = [], None, None, None, None
    for d, p in ief:
        ult_fx, ult_te, ult_tb = fx.get(d, ult_fx), te.get(d, ult_te), tb.get(d, ult_tb)
        if not (ult_fx and p and ult_te is not None and ult_tb is not None):
            continue
        if prec is None:
            out.append((d, p))
        else:
            d0, p0, fx0, v0 = prec
            fattore = p / p0
            if not (live_dal <= d < coperti_dal):              # periodo con la copertura (storico e dal COPERTI_DAL)
                gg = (date.fromisoformat(d) - date.fromisoformat(d0)).days
                fattore *= ult_fx / fx0 * (1 + (ult_te - ult_tb - TER_COPERTURA) / 100) ** (gg / 365)
            out.append((d, v0 * fattore))
        prec = (d, p, ult_fx, out[-1][1])
    return out


def _coperti(g, fx, sost):
    """Con il cambio (numeri in euro) la quota US10Y usa il prezzo coperto, se c'e'. Senza cambio: invariato."""
    if fx and "IEF_H" in g.p:
        s = dict(sost or {})
        s.setdefault("US10Y", "IEF_H")
        return s
    return sost or {}


def tassi_eur(cartella=CARTELLA):
    """{data: tasso BCE sui depositi in %} dall'archivio FRED (storico/ECBDFR.csv, v6.59). Vuoto se manca."""
    try:
        with open(os.path.join(cartella, "ECBDFR.csv"), encoding="utf-8") as f:
            rd = csv.reader(f)
            next(rd, None)
            return {r[0]: float(r[1]) for r in rd if len(r) == 2 and r[1]}
    except (OSError, ValueError):
        return {}


def simula_eur(g, piani, dal_i, fx, tassi):
    """v6.59: il portafoglio COME LO TIENE UN INVESTITORE EUROPEO. Ogni mercato rende (1 + rendimento in dollari) x
    (variazione del cambio EUR/USD); la LIQUIDITA' invece e' in euro (ETF overnight indicato nella scheda) e matura il
    tasso BCE sui depositi del giorno. Stessi ribilanciamenti e costi di simula()."""
    valore, curva, quote, ult_fx, ult_t = 100.0, [], {}, None, 0.0
    cambio, tasso = [], []
    for d in g.date:
        ult_fx = fx.get(d, ult_fx)
        ult_t = tassi.get(d, ult_t)
        cambio.append(ult_fx)
        tasso.append(ult_t)
    piani, base = dict(piani), {}                        # v9.802 tetto
    for i in range(dal_i, len(g.date)):
        if i in piani:
            base = base if isinstance(piani[i], Ritaglio) else piani[i]
            tot = sum(quote.values()) or 1.0
            vecchi = {k: v / tot for k, v in quote.items()}
            nuovi = con_soglia(vecchi, piani[i])                # v8.33 soglia di ribilanciamento
            scambio = sum(abs(nuovi.get(k, 0) - vecchi.get(k, 0)) for k in set(nuovi) | set(vecchi))
            valore *= (1 - COSTO * scambio)
            quote = {k: valore * w for k, w in nuovi.items()}
        if quote and cambio[i] and cambio[i - 1]:          # v6.69: anche il giorno di rotazione (vedi simula)
            f = cambio[i - 1] / cambio[i]                       # se l'euro sale, i dollari valgono meno euro
            gg = (date.fromisoformat(g.date[i]) - date.fromisoformat(g.date[i - 1])).days
            r_eur = (1 + tasso_liquidita(tasso[i]) / 100) ** (gg / 365) - 1
            quote = {k: v * (1 + r_eur) if k == "CASH" else v * (1 + g.rend(_ticker(k), i)) * f
                     for k, v in quote.items()}
            valore = sum(quote.values())
        controlla_tetto(piani, i, quote, base)
        curva.append((g.date[i], valore))
    return curva


def stat_eur(curva, fx):
    """Statistiche in euro (tutto il periodo e dal 2016) oppure None se il cambio non c'e'."""
    e = in_euro(curva, fx)
    if len(e) < 250:
        return None
    return {"totale": statistiche(e), "oos": statistiche(_tagli(e, dal=OOS_DAL))}


def _settimanale(curva):
    """Un punto per settimana (l'ultimo giorno di ogni settimana): basta per il grafico e pesa poco."""
    out, sett = [], None
    for d, x in curva:
        s = date.fromisoformat(d).isocalendar()[:2]
        if s != sett:
            out.append([d, round(x, 2)])
            sett = s
        else:
            out[-1] = [d, round(x, 2)]
    if out and out[0][0] != curva[0][0]:                       # v9.840 il primo giorno c'e' sempre: da li' partono rendimento e grafico
        out.insert(0, [curva[0][0], round(curva[0][1], 2)])
    return out


def coerenza(profili, reale_g):
    """v9.840 LO STESSO NUMERO OVUNQUE: confronta tra loro i valori che la scheda Portafogli mostra in punti diversi. -> elenco delle
    differenze, vuoto se tutto torna. Gira a ogni aggiornamento: finisce nel log e nel Registro anomalie (50_controlli.js)."""
    no = []

    def uguali(chi, cosa, a, b, tol=.11):
        if a is not None and b is not None and abs(a - b) > tol:
            no.append(f"{chi}: {cosa} {a} / {b}")

    for p in profili:
        n, t, per, fa = p["id"], p.get("stat") or {}, p.get("periodi") or {}, p.get("fasi") or {}
        o, tot, anni = t.get("oos") or {}, t.get("totale") or {}, per.get("anni_r") or {}
        if per.get("oos"):
            uguali(n, "rendimento dal 2016", round((per["oos"]["f"] - 1) * 100, 1), o.get("totale"))
            uguali(n, "drawdown dal 2016", per["oos"]["dd"], o.get("maxdd"))
        c = p.get("curva") or []
        if c:
            uguali(n, "rendimento totale", round((c[-1][1] / c[0][1] - 1) * 100, 1), tot.get("totale"), .3)
        u = per.get("1a")
        if u and u["dal"][5:] >= "12-29" and p["curva"][-1][0][5:] >= "12-29":      # l'anno solare e "1 anno" coincidono
            a = p["curva"][-1][0][:4]
            uguali(n, "1 anno e anno " + a, round((u["f"] - 1) * 100, 1), anni.get(a))
            uguali(n, "drawdown 1 anno e anno " + a, u["dd"], (per.get("anni") or {}).get(a))
        scala = [per[k]["dd"] for k in ("1a", "5a", "oos") if per.get(k)] + ([tot["maxdd"]] if tot.get("maxdd") is not None else [])
        if any(b > a + .11 for a, b in zip(scala, scala[1:])):
            no.append(f"{n}: un periodo piu' lungo ha un drawdown piu' piccolo {scala}")
        g = ((reale_g or {}).get("profili") or {}).get(n)
        if g and fa.get("live"):
            uguali(n, "live, rendimento", fa["live"]["tot"], round(g["r"][-1], 1))
            uguali(n, "live, drawdown", fa["live"]["dd"], g["dd"])
    return no


def innesta_live(cp, live):
    """v9.838 UNA STORIA SOLA: simulazione fino al giorno della prima rotazione registrata, poi il REGISTRO dal vivo (titoli veri).
    Prima la curva della pagina restava simulata anche dopo l'avvio del live e la scheda mostrava due risultati diversi per gli
    stessi giorni (Aggressivo, novembre e dicembre 2026: -1,4% sulla curva, -1,7% nel registro)."""
    if not live or len(live) < 2:
        return cp
    dal, base = live[0]
    prima = [x for x in cp if x[0] <= dal]
    if not prima or prima[-1][0] != dal or not base:
        return cp
    k = prima[-1][1] / base
    return prima + [(d, v * k) for d, v in live[1:]]


def fasi(curva, live_dal):
    """v9.838 BACKTEST, VERIFICA e LIVE della sezione "Andamento del capitale", sulle chiusure giornaliere: la pagina non li ricalcola piu'
    sulla curva a un punto per settimana (il live partiva dal 6 novembre invece che dal 2). -> {"bt": {"cagr","dd"}, "ver": ...,
    "live": {"tot", "dd", "da", "a", "base"}}; base = valore della curva il giorno della prima rotazione."""
    def uno(c, annuo):
        picco, dd = 0.0, 0.0
        for _, v in c:
            picco = max(picco, v)
            dd = min(dd, v / picco - 1)
        r = c[-1][1] / c[0][1]
        anni = (date.fromisoformat(c[-1][0]) - date.fromisoformat(c[0][0])).days / 365.25
        return dict({"cagr": round((r ** (1 / anni) - 1) * 100, 1)} if annuo and anni >= 1 else {"tot": round((r - 1) * 100, 1)},
                    dd=round(dd * 100, 1), da=c[0][0], a=c[-1][0])

    fine_sim = live_dal or "9999"
    pezzi = {"bt": [x for x in curva if x[0] < OOS_DAL], "ver": [x for x in curva if OOS_DAL <= x[0] <= fine_sim],
             "live": [x for x in curva if live_dal and x[0] >= live_dal]}
    out = {k: uno(c, k != "live") for k, c in pezzi.items() if len(c) > 1}
    if "live" in out:
        out["live"]["base"] = round(pezzi["live"][0][1], 2)
    return out


def rischio_periodi(curva):
    """v9.838 (Ya, 02/01/2027: "da 1 anno a 5 anni il drawdown non cambia") DRAWDOWN E VOLATILITA' DEI PERIODI DELLA CARD
    "Simulato", sulle chiusure GIORNALIERE come "Tutto". Prima la pagina li calcolava sulla curva a un punto per settimana e
    perdeva i minimi a meta' settimana (Aggressivo, 5 anni: -8,5% invece di -9,2% dell'8 aprile 2025).
    Le date d'inizio sono le stesse di hDal() in 21_portafogli.js.
    v9.840 anche il RENDIMENTO: "1 anno" partiva dal primo punto settimanale dentro il periodo (2 gennaio invece del 31 dicembre) e la
    card diceva +5,7% dove la tabella degli anni diceva +6,9%. Ora ogni periodo parte dall'ultima chiusura fino a quel giorno.
    -> {"1a": {"f" (valore finale / iniziale), "dal", "base", "dd", "vol", "da", "a"}, "5a": ..., "oos": ..., "anni": {"2022": dd
    dentro l'anno}, "anni_r": {"2022": rendimento}, "anni_vol": {"2022": volatilita'}}"""
    ult = date.fromisoformat(curva[-1][0])

    def indietro(n):
        try:
            return ult.replace(year=ult.year - n).isoformat()
        except ValueError:                                  # 29 febbraio: JavaScript passa al 1 marzo
            return date(ult.year - n, 3, 1).isoformat()

    def dd(punti):
        picco, d_picco, peggio = 0.0, "", (0.0, "", "")
        for d, v in punti:
            if v > picco:
                picco, d_picco = v, d
            if v / picco - 1 < peggio[0]:
                peggio = (v / picco - 1, d_picco, d)
        return peggio

    out = {}
    for k, dal in (("1a", indietro(1)), ("5a", indietro(5)), ("oos", OOS_DAL)):
        c = [x for x in curva if x[0] >= dal]
        prima = [x for x in curva if x[0] < dal]
        if k != "oos" and prima and c and c[0][0] > dal:    # il giorno d'inizio era a mercati chiusi: vale la chiusura prima
            c = [prima[-1]] + c
        if len(c) < 40:
            continue
        m, da, a = dd(c)
        s = statistiche(c) or {}
        out[k] = {"f": round(c[-1][1] / c[0][1], 5), "dal": c[0][0], "base": round(c[0][1], 3), "dd": round(m * 100, 1), "da": da, "a": a, "vol": s.get("vol")}
    anni, anni_r, anni_vol, prima = {}, {}, {}, None
    for a in sorted({d[:4] for d, _ in curva}):
        c = ([prima] if prima else []) + [x for x in curva if x[0][:4] == a]
        anni[a], anni_r[a] = round(dd(c)[0] * 100, 1), round((c[-1][1] / c[0][1] - 1) * 100, 1)
        if len(c) > 40:
            anni_vol[a] = (statistiche(c) or {}).get("vol")
        prima = c[-1]
    out.update(anni=anni, anni_r=anni_r, anni_vol=anni_vol)
    return out


def _tagli(curva, dal=None, al=None):
    """Parte della curva tra due date, ribasata a 100."""
    c = [(d, x) for d, x in curva if (dal is None or d >= dal) and (al is None or d <= al)]
    return [(d, x * 100 / c[0][1]) for d, x in c] if c else []


MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre",
        "ottobre", "novembre", "dicembre"]


def rischio_mese(g, pesi, mese, fino_a):
    """IL MESE DI CALENDARIO della rotazione (es. ottobre) in TUTTI gli anni dello storico, tenendo la composizione
    di oggi: per ogni anno rendimento del mese (dalla chiusura dell'ultimo giorno del mese prima a quella dell'ultimo
    giorno del mese, v6.69) e drawdown massimo
    DENTRO il mese (dal punto piu' alto al piu' basso). v9.831: si parte dal primo anno in cui TUTTI i mercati tenuti
    hanno un prezzo. Prima un mercato non ancora quotato contava 0: dieci gennai a 0,0% (1993-2002) entravano nella media. fino_a = 'AAAA-MM' della rotazione attuale (esclusa: non e' finita).
    Restituisce {mese, anni: [{a, r, dd}], peggiore, media, positivi, n, dd_max, mercati: [{k, media, pos, n}]}."""
    inizi = {}
    for i, d in enumerate(g.date):
        inizi.setdefault(d[:7], i)
    chiavi = sorted(inizi)
    anni = []
    for j, ym in enumerate(chiavi[:-1]):
        if ym[5:] != mese or ym >= fino_a:
            continue
        # v6.69: dalla chiusura dell'ultimo giorno del mese prima alla chiusura dell'ultimo giorno del mese
        i0, i1 = max(inizi[ym] - 1, 0), inizi[chiavi[j + 1]] - 1
        quote = []                                           # (peso, colonna prezzi) con prezzo noto al via
        for k, w in pesi.items():
            col = g.p.get(_ticker(k)) or g.p.get(LIQUIDITA[1])
            if col and col[i0] is None:
                quote = None                                 # mercato non ancora quotato: l'anno non si conta
                break
            quote.append((w, col))                           # nessuna serie in archivio (ne' la liquidita'): vale 0
        if quote is None:
            continue
        picco, dd, v = 1.0, 0.0, 1.0
        for i in range(i0, i1 + 1):
            v = sum(w * (c[i] / c[i0] if c else 1.0) for w, c in quote) / (sum(pesi.values()) or 1)
            picco = max(picco, v)
            dd = min(dd, v / picco - 1)
        anni.append({"a": int(ym[:4]), "r": round((v - 1) * 100, 1), "dd": round(dd * 100, 1)})
    if not anni:
        return None
    # stagionalita' di ogni mercato tenuto nello stesso mese (informativa)
    mercati = []
    for k in pesi:
        if k == "CASH":
            continue
        col = g.p.get(_ticker(k))
        rr = [col[inizi[chiavi[j + 1]] - 1] / col[inizi[ym] - 1] - 1 for j, ym in enumerate(chiavi[:-1])
              if ym[5:] == mese and ym < fino_a and inizi[ym] > 0 and col and col[inizi[ym] - 1] is not None
              and g.n[_ticker(k)][inizi[ym] - 1] > 20]
        if len(rr) >= 3:
            mercati.append({"k": k, "media": round(sum(rr) / len(rr) * 100, 1),
                            "pos": round(100 * sum(x > 0 for x in rr) / len(rr)), "n": len(rr)})
    r = [x["r"] for x in anni]
    peg = min(anni, key=lambda x: x["r"])
    return {"mese": MESI[int(mese) - 1], "anni": anni, "n": len(anni),
            "peggiore": [peg["a"], peg["r"]], "media": round(sum(r) / len(r), 1),
            "positivi": sum(x > 0 for x in r), "dd_max": min(x["dd"] for x in anni), "mercati": mercati}


RISCHIO_GIORNI = 252            # v7.41 finestra della quota di rischio (circa un anno di borsa)


def quote_rischio(g, pesi, fx=None, giorni=RISCHIO_GIORNI, fino=None):
    """v7.41 QUANTO RISCHIO PORTA OGNI MERCATO (idea di Ray Dalio: bilanciare il rischio, non il capitale).
    pesi = {chiave: quota 0-1} (CASH compresa: e' liquidita' in euro, rischio zero).
    Rendimenti giornalieri degli ultimi `giorni` giorni di borsa, in EURO senza copertura se c'e' il cambio fx
    ({data: dollari per 1 euro}). Quota di rischio di un mercato = peso x covarianza con il portafoglio / varianza
    del portafoglio: la somma fa 100; puo' essere negativa (il mercato riduce il rischio totale).
    La quota "Azioni scelte" e' contata come l'S&P 500 (stessa scelta prudente dello storico: il prezzo sintetico
    delle 5 azioni ha mesi fermi); il rischio vero di 5 titoli e' piu' alto, e la (i) in pagina lo dice.
    -> {"vol": volatilita' annua % del portafoglio, "giorni": n, "quote": {chiave: %}} oppure None se i dati mancano."""
    fino = len(g.date) - 1 if fino is None else fino
    i0 = max(1, fino - giorni + 1)
    if fino - i0 < 60:
        return None
    cambio, ult = [], None                               # cambio di ogni giorno (ultimo noto), per i rendimenti in euro
    for j in range(i0 - 1, fino + 1):
        ult = (fx or {}).get(g.date[j], ult)
        cambio.append(ult)

    def serie(t):
        out = []
        for n, j in enumerate(range(i0, fino + 1)):
            r = g.rend(t, j)
            if cambio[n] and cambio[n + 1]:
                r = (1 + r) * cambio[n] / cambio[n + 1] - 1
            out.append(r)
        return out

    R = {}
    for k, w in pesi.items():
        if k == "CASH" or w <= 0:
            continue
        t = _ticker("SP500" if k == "AZ" else k)
        if k == "US10Y" and fx and "IEF_H" in g.p and g.date[fino] >= COPERTI_DAL:
            t = "IEF_H"                                      # v9.175 coperti dal cambio
        R[k] = serie(t)
    if not R:
        return None
    n = len(next(iter(R.values())))
    port = [sum(pesi[k] * R[k][j] for k in R) for j in range(n)]
    mp = sum(port) / n
    var = sum((x - mp) ** 2 for x in port) / (n - 1)
    if var <= 0:
        return None
    quote = {}
    for k, s in R.items():
        mk = sum(s) / n
        cov = sum((s[j] - mk) * (port[j] - mp) for j in range(n)) / (n - 1)
        quote[k] = round(pesi[k] * cov / var * 100, 1)
    return {"vol": round(math.sqrt(var * 252) * 100, 1), "giorni": n, "quote": quote}


# --- v7.57 PERDITA DEL MESE (1 volta su 20) e RISCHIO DAL CAMBIO -----------------------------------------------
# Studio del 12/11/2026 (studi/studio_var_cambio.py), a ogni rotazione dal 2006, sviluppo fino al 2015 e verifica dopo:
#   - soglia "normale" (volatilita' x 1,645 x radice di 21, semplice o EWMA): superata solo nello 0-2,5% dei mesi
#     invece del 5% -> troppo pessimista, scartata;
#   - soglia STORICA (5o percentile dei rendimenti a 21 giorni degli ultimi 3 anni, con i pesi di oggi): superata nel
#     3-9% dei mesi, mai respinta dalla prova binomiale -> adottata.
SOGLIA_GIORNI = 756             # 3 anni di borsa: finestra della soglia storica
MESE_BORSA = 21                 # sedute in un mese


def _proforma(g, pesi, fx, i0, fino):
    """Rendimenti giornalieri che i pesi di OGGI avrebbero avuto dal giorno i0 a `fino` (compresi), in EURO se c'e'
    il cambio fx ({data: dollari per 1 euro}). Restituisce (totale, sola parte dovuta al cambio).
    Liquidita' = 0 (e' in euro); "Azioni scelte" = S&P 500, come in quote_rischio."""
    cambio, ult = [], None
    for j in range(i0 - 1, fino + 1):
        ult = (fx or {}).get(g.date[j], ult)
        cambio.append(ult)
    cop = fx and "IEF_H" in g.p and g.date[fino] >= COPERTI_DAL      # v9.175 Treasury coperti: niente cambio
    righe = [(w, "IEF_H" if (cop and k == "US10Y") else _ticker("SP500" if k == "AZ" else k))
             for k, w in pesi.items() if k != "CASH" and w > 0]
    tot, parte = [], []
    for n, j in enumerate(range(i0, fino + 1)):
        f = cambio[n] / cambio[n + 1] - 1 if cambio[n] and cambio[n + 1] else 0.0     # dollaro contro euro, quel giorno
        a = b = 0.0
        for w, t in righe:
            a += w * ((1 + g.rend(t, j)) * (1 + f) - 1)
            b += 0.0 if t == "IEF_H" else w * f
        tot.append(a)
        parte.append(b)
    return tot, parte


def coda_mese(g, pesi, fx=None, fino=None):
    """(soglia, media oltre la soglia) in % per il portafoglio con questi pesi, sugli ultimi 3 anni fino a `fino`:
    soglia = 5o percentile dei rendimenti a 21 giorni (finestre sovrapposte) = perdita superata in ~1 mese su 20;
    media  = v7.63 EXPECTED SHORTFALL (Pearson, "Risk Budgeting", cap. 19): media dei mesi PEGGIORI della soglia,
             cioe' "quando va male davvero, in media si perde questo". (None, None) se i dati mancano."""
    fino = len(g.date) - 1 if fino is None else fino
    i0 = max(1, fino - SOGLIA_GIORNI + 1)
    if fino - i0 < 250:
        return None, None
    r, _ = _proforma(g, pesi, fx, i0, fino)
    if not any(r):
        return 0.0, 0.0                                  # solo liquidita': nessuna oscillazione
    cum = [0.0]
    for x in r:
        cum.append(cum[-1] + math.log(1 + x))
    mesi = sorted(math.exp(cum[k + MESE_BORSA] - cum[k]) - 1 for k in range(len(r) - MESE_BORSA + 1))
    k = int(0.05 * len(mesi))
    peggiori = mesi[:k + 1]
    return round(min(0.0, mesi[k]) * 100, 1), round(min(0.0, sum(peggiori) / len(peggiori)) * 100, 1)


def perdita_mese(g, pesi, fx=None, fino=None):
    """Perdita in % (numero negativo) che il portafoglio di oggi supera in circa 1 mese su 20: 5o percentile dei
    rendimenti a 21 giorni di borsa (finestre sovrapposte) negli ultimi 3 anni, in euro. None se i dati mancano."""
    return coda_mese(g, pesi, fx, fino)[0]


def verifica_mese(g, storia, fx=None):
    """v7.63 VERIFICA DELLA SOGLIA "1 mese su 20" (Pearson, cap. 17; test di Kupiec, 1995). Per ogni rotazione passata:
    soglia calcolata SOLO con i 3 anni prima della rotazione e con i pesi di quella rotazione, poi il risultato vero
    delle 21 sedute successive con gli stessi pesi. Se la soglia e' onesta viene superata in circa il 5% dei mesi.
    Restituisce {n mesi, sup = mesi oltre la soglia, pct, p = probabilita' che lo scarto dal 5% sia caso} o None."""
    n = sup = 0
    for d, pp in storia:
        i = g.pos.get(d)
        if i is None or i + MESE_BORSA - 1 >= len(g.date):
            continue
        soglia = perdita_mese(g, pp, fx, fino=i - 1)
        if soglia is None:
            continue
        r, _ = _proforma(g, pp, fx, i, i + MESE_BORSA - 1)
        vero = 1.0
        for x in r:
            vero *= 1 + x
        n += 1
        sup += (vero - 1) * 100 < soglia
    if n < 60:
        return None
    # test di Kupiec (rapporto di verosimiglianza, 1 grado di liberta'): p alto = superamenti compatibili con il 5%
    p0, ph = 0.05, sup / n
    def ll(p):
        return (n - sup) * math.log(1 - p) + (sup * math.log(p) if sup else 0.0)
    lr = -2 * (ll(p0) - (ll(ph) if 0 < ph < 1 else (0.0 if ph == 0 else ll(p0))))
    pval = math.erfc(math.sqrt(max(lr, 0) / 2))
    return {"n": n, "sup": sup, "pct": round(100 * sup / n, 1), "p": round(pval, 3)}


def quota_cambio(g, pesi, fx, giorni=RISCHIO_GIORNI, fino=None):
    """Quota in % del rischio del portafoglio che viene dal cambio euro/dollaro (covarianza tra la parte cambio e il
    portafoglio, divisa per la varianza del portafoglio). Puo' essere negativa: il dollaro ha attenuato le
    oscillazioni. None senza cambio o senza dati."""
    if not fx:
        return None
    fino = len(g.date) - 1 if fino is None else fino
    i0 = max(1, fino - giorni + 1)
    if fino - i0 < 60:
        return None
    r, f = _proforma(g, pesi, fx, i0, fino)
    n = len(r)
    mr, mf = sum(r) / n, sum(f) / n
    var = sum((x - mr) ** 2 for x in r)
    if var <= 0:
        return None
    return round(sum((y - mf) * (x - mr) for x, y in zip(r, f)) / var * 100)


def dettaglio_mesi(g, piani, giorni, curva, sat=None, n=12, curva_eur=None, sp_eur=None):
    """ULTIMI n MESI CHIUSI di un profilo (v6.52), per la sezione "Ultime rotazioni":
    per ogni mese (da una rotazione all'ultimo giorno di borsa prima della successiva) il risultato netto e il
    drawdown del portafoglio e, per ogni mercato tenuto: peso a inizio mese, rendimento, contributo al totale
    (peso x rendimento, in punti %) e drawdown dentro il mese. Per la quota "Azioni scelte" anche i singoli titoli.
    I pesi sono quelli REALI a inizio mese (le quote derivano tra un ribilanciamento e l'altro, come in simula)."""
    tutti_g, quote, pesi = set(giorni), {}, {}
    piani, base = dict(piani), {}        # v9.802 tetto
    for i in range(giorni[0], len(g.date)):
        if i in piani:
            base = base if isinstance(piani[i], Ritaglio) else piani[i]
        if i in piani:                       # v8.33 con la soglia di ribilanciamento (pesi veri, come in simula)
            _t = sum(quote.values()) or 1.0
            quote = con_soglia({k: v / _t for k, v in quote.items()}, piani[i]) if quote else dict(piani[i])
        if i in tutti_g:                     # pesi a inizio mese: alla chiusura del giorno prima (v6.69)
            tot = sum(quote.values()) or 1.0
            pesi[i] = {k: v / tot for k, v in quote.items()}
        if quote:
            quote = {k: v * (1 + g.rend(_ticker(k), i)) for k, v in quote.items()}
        controlla_tetto(piani, i, quote, base)
    st = {m[0]: m for m in (sat or {}).get("storico") or []}
    # mesi in cui la quota "Azioni scelte" ha DATI VERI (storico mensile o indice live): negli altri il prezzo
    # sintetico resta fermo e mostrerebbe un falso 0%, quindi il dettaglio dice "dati in arrivo"
    mesi_sat = set(st) | {d[:7] for d, _ in (sat or {}).get("live") or []}
    nomi = (sat or {}).get("nomi") or {}
    reg = (sat or {}).get("registro") or {}
    out = []
    for a, b in list(zip(giorni[:-1], giorni[1:]))[-n:]:
        r_t, dd_t = mese_tratto(curva, giorni[0], a, b - 1)
        voci = []
        for k, w in sorted(pesi.get(a, {}).items(), key=lambda x: -x[1]):
            col = g.p.get(_ticker(k))
            a0 = max(a - 1, 0)                   # v6.69: il mese parte dalla chiusura del giorno prima della rotazione
            if not col or col[a0] is None or col[b - 1] is None or w < 0.001:
                continue
            picco, dd = col[a0], 0.0
            for j in range(a, b):
                if col[j] is not None:
                    picco = max(picco, col[j])
                    dd = min(dd, col[j] / picco - 1)
            r = col[b - 1] / col[a0] - 1
            v = {"k": k, "nome": TUTTI[k][2] if k in TUTTI else k, "w": round(w * 100, 1), "r": round(r * 100, 1),
                 "c": round(w * r * 100, 2), "dd": round(dd * 100, 1)}
            if k == "AZ" and sat is not None and g.date[a][:7] not in mesi_sat:
                v.update({"r": None, "c": None, "dd": None, "attesa": True})
            if k == "AZ":
                m = g.date[a][:7]
                if m in st and len(st[m]) > 3:              # storico simulato: rendimento di ogni titolo
                    v["titoli"] = [{"t": t, "n": nomi.get(t, t), "r": round(x * 100, 1)} for t, x in st[m][3].items()]
                elif m in reg:                               # live: i titoli registrati (rendimento non ancora disponibile)
                    v["titoli"] = [{"t": x["t"], "n": x.get("n", x["t"]), "r": None} for x in reg[m].get("titoli", [])]
            voci.append(v)
        m_out = {"mese": g.date[a][:7], "dal": g.date[a], "al": g.date[b - 1], "r": round(r_t, 1),
                 "dd": round(dd_t, 1), "asset": voci}
        # v9.195 (Ya: "si sommano le mensilita' al confronto dei 3 profili?") il mese anche IN EURO con l'acquisto
        #   prudente (stessa misura dei numeri principali della pagina): "re" rendimento, "dde" drawdown del mese
        if curva_eur:
            ce = _mese_eur(curva_eur, g.date[a - 1] if a > 0 else g.date[a], g.date[b - 1])
            if ce:
                m_out["re"], m_out["dde"] = ce
        cfr = confronto_sp(g, curva, giorni[0], a, b - 1)       # v8.54 S&P 500 nello stesso mese + serie del grafico
        if cfr:
            m_out["sp"], m_out["serie"] = cfr
        # v9.260 (Ya, 06/12/2026: "Ultimi 12 mesi" Aggressivo +0,6% contro il +6% del confronto) se ci sono le curve in
        #   euro il risultato del mese, l'S&P 500 e il grafico sono IN EURO con l'acquisto prudente, come ogni altro
        #   numero della pagina; le righe dei mercati restano quelle del mese (rendimento di ogni mercato)
        ce2 = confronto_eur(curva_eur, sp_eur, g.date[a - 1] if a > 0 else g.date[a], g.date[b - 1]) if sp_eur else None
        if ce2:
            (m_out["r"], m_out["dd"]), m_out["sp"], m_out["serie"] = ce2
        out.append(m_out)
    return list(reversed(out))


def confronto_eur(curva, sp, base_d, fine_d):
    """v9.260 MESE IN EURO contro l'S&P 500 in euro (stessa misura dei numeri principali): dalla chiusura di base_d
    (giorno prima della rotazione) a quella di fine_d. Restituisce ((r, dd) del portafoglio, {"r","dd"} dell'S&P 500,
    serie [[data, % portafoglio, % S&P 500]]) oppure None se una delle due curve non copre il tratto."""
    if not curva or not sp:
        return None
    sv = dict(sp)
    bp = bs = None
    pp = ps = None
    ddp = dds = 0.0
    serie = []
    for d, v in curva:
        if d <= base_d:
            bp, bs = v, sv.get(d, bs)               # base: chiusura del giorno prima (S&P 500: ultimo prezzo noto)
            continue
        if d > fine_d:
            break
        if bp is None or bs is None:
            continue
        if not serie:
            serie.append([base_d, 0.0, 0.0])
            pp, ps, us = bp, bs, bs
        us = sv.get(d, us)                          # giorno senza prezzo dell'S&P 500: resta l'ultimo noto
        pp, ps = max(pp, v), max(ps, us)
        ddp, dds = min(ddp, v / pp - 1), min(dds, us / ps - 1)
        serie.append([d, round((v / bp - 1) * 100, 2), round((us / bs - 1) * 100, 2)])
    if len(serie) < 2:
        return None
    r_p, r_s = serie[-1][1], serie[-1][2]
    return (round(r_p, 1), round(ddp * 100, 1)), {"r": round(r_s, 1), "dd": round(dds * 100, 1)}, serie


def _mese_eur(curva, base_d, fine_d):
    """v9.195 (rendimento %, drawdown %) di una curva [(data, valore)] dalla chiusura del giorno base_d (giorno prima
    della rotazione) a quella di fine_d. None se la curva non copre il tratto."""
    base, picco, dd, ult = None, None, 0.0, None
    for d, v in curva:
        if d <= base_d:
            base = v
            continue
        if d > fine_d:
            break
        if base is None:
            return None
        picco = max(picco or base, v)
        dd = min(dd, v / picco - 1)
        ult = v
    if base is None or ult is None:
        return None
    return round((ult / base - 1) * 100, 1), round(dd * 100, 1)


def anni_mesi(g, giorni_c, curva_eur, anno_min):
    """v9.260 RENDIMENTO IN EURO DI OGNI MESE CHIUSO per anno solare (tabella "Confronto dei 3 profili"):
    {"2025": [12 valori], "2026": [...]} dall'anno anno_min in poi; None per i mesi non ancora chiusi.
    Stessa misura di mesi_chiusi["re"]: dalla chiusura del giorno prima della rotazione all'ultimo giorno del mese."""
    out = {}
    for a, b in zip(giorni_c[:-1], giorni_c[1:]):
        m = g.date[a][:7]
        if int(m[:4]) < anno_min:
            continue
        ce = _mese_eur(curva_eur, g.date[a - 1] if a > 0 else g.date[a], g.date[min(b, len(g.date)) - 1])
        out.setdefault(m[:4], [None] * 12)[int(m[5:7]) - 1] = ce[0] if ce else None
    return out


# --------------------------------------------------------------------------- MESE IN CORSO e chiusure mensili
def mese_tratto(curva, off, i0, i1):
    """Rendimento % e drawdown peggiore % del portafoglio dalla chiusura del giorno prima di i0 (decisione) alla
    chiusura del giorno i1 compreso. curva = simula() (parte dal giorno 'off'). Il drawdown e' misurato dal punto piu' alto raggiunto nel mese."""
    # v6.69: base = chiusura del giorno PRIMA della rotazione (il primo giorno del mese conta nel mese)
    base = curva[i0 - 1 - off][1] if i0 - 1 >= off else 100.0
    picco, dd = base, 0.0
    for j in range(i0 - off, i1 - off + 1):
        v = curva[j][1]
        picco = max(picco, v)
        dd = min(dd, v / picco - 1)
    return (curva[i1 - off][1] / base - 1) * 100, dd * 100


def confronto_sp(g, curva, off, i0, i1):
    """v8.54 CONFRONTO CON L'S&P 500 nello STESSO tratto del mese (richiesta di Ya: "come sono andati i mercati
    rispetto al portafoglio"). Stessa base di mese_tratto: chiusura del giorno prima di i0 -> chiusura di i1.
    S&P 500 = SPY con prezzi rettificati (dividendi compresi), nella stessa valuta della curva del mese (dollari),
    comprato e tenuto. Restituisce {"r", "dd"} dell'indice e la serie giornaliera [data, % portafoglio, % S&P 500]
    per il grafico a comparsa delle Rotazioni. None se mancano i prezzi."""
    col = g.p.get("SPY")
    a0 = i0 - 1
    if not col or a0 < off or col[a0] is None:
        return None
    b_p, b_s = curva[a0 - off][1], col[a0]
    serie, picco, dd, ult = [[g.date[a0], 0.0, 0.0]], b_s, 0.0, b_s
    for j in range(i0, i1 + 1):
        v = col[j] if col[j] is not None else ult        # giorno senza prezzo: resta l'ultimo noto
        ult = v
        picco = max(picco, v)
        dd = min(dd, v / picco - 1)
        serie.append([g.date[j], round((curva[j - off][1] / b_p - 1) * 100, 2), round((v / b_s - 1) * 100, 2)])
    return {"r": round((ult / b_s - 1) * 100, 1), "dd": round(dd * 100, 1)}, serie


def ultima_seduta(ym):
    """v9.836 ultima seduta di Wall Street del mese 'AAAA-MM' (date): l'ultimo giorno feriale che non sia il Memorial Day
    (ultimo lunedi' di maggio) o il Venerdi' Santo, le due chiusure che possono cadere a fine mese."""
    from .calendario import festivi_usa
    from .campagne import pasqua
    a, m = int(ym[:4]), int(ym[5:7])
    d = date(a + (m == 12), m % 12 + 1, 1) - timedelta(days=1)
    chiuse = {g for g, n in festivi_usa(a).items() if n == "Memorial Day"} | {pasqua(a) - timedelta(days=2)}
    while d.weekday() >= 5 or d in chiuse:
        d -= timedelta(days=1)
    return d


def mese_chiuso(ultimo, oggi=None):
    """v9.836 (ispezione del 02/01/2027) Il mese dell'ultimo prezzo e' CHIUSO quando la sua ultima seduta e' passata, non
    quando arriva il primo prezzo del mese dopo: con l'ultimo prezzo al 31/12 dicembre restava fuori fino al 4 gennaio
    e la pagina lo mostrava in dollari. Il giorno stesso dell'ultima seduta il prezzo puo' essere ancora provvisorio."""
    oggi = oggi or date.today()
    return ultimo[:10] >= ultima_seduta(ultimo[:7]).isoformat() and oggi.isoformat() > ultimo[:10]


def traccia_reale(lives, sp, dal=None, oggi=None):
    """v9.41 TRACCIA REALE per la home pubblica (box "I portafogli, mese per mese"; Ya, 26/11/2026).
    lives = {id profilo: curva live [(data, valore)]} (rotazioni registrate, titoli veri, euro, acquisto prudente);
    sp = curva dell'S&P 500 misurata allo stesso modo. Solo MESI CHIUSI (il mese in corso non si mostra: ancora aperto).
    Ogni mese: rendimento dall'ultima chiusura del mese prima (o dal giorno della prima rotazione) all'ultima chiusura
    del mese. -> {"dal", "agg" (ultimo mese chiuso), "mesi": ["AAAA-MM"...], "profili": {id: {"tot", "r": [...], "dd"}},
    "sp": {"tot", "r": [...]}} oppure None se non c'e' ancora un mese chiuso."""
    lives = {k: v for k, v in (lives or {}).items() if v}
    if not lives or not sp:
        return None
    inizio = min(c[0][0] for c in lives.values())
    if dal:
        inizio = max(inizio, dal)
    ultimo = max(c[-1][0] for c in lives.values())
    corrente = ultimo[:7]

    def mensili(curva):
        """{mese: valore all'ultima chiusura del mese} + valore di partenza (giorno della prima rotazione)."""
        fine, base = {}, None
        for d, v in curva:
            if d < inizio:
                continue
            if base is None:
                base = v
            fine[d[:7]] = v
        return base, fine

    chiuso = mese_chiuso(ultimo, oggi)                     # v9.836 dicembre e' chiuso la sera del 31, non il 4 gennaio
    mesi = sorted(m for m in mensili(next(iter(lives.values())))[1] if m < corrente or (chiuso and m == corrente))
    if not mesi:
        return None

    def serie(curva):
        base, fine = mensili(curva)
        if base is None or any(m not in fine for m in mesi):
            return None
        r, prec = [], base
        for m in mesi:
            r.append(round((fine[m] / prec - 1) * 100, 1))
            prec = fine[m]
        # v9.187 drawdown massimo sulle chiusure giornaliere, dalla partenza alla fine dell'ultimo mese chiuso
        # v9.191 + drawdown di OGNI mese ("dm"): picco che riparte dalla chiusura del mese prima (scheda Portafogli)
        picco, dd, dm, pm, m_prec, v_prec = None, 0.0, {}, None, None, base
        for d, v in curva:
            if d < inizio or d[:7] > mesi[-1]:
                continue
            picco = v if picco is None else max(picco, v)
            dd = min(dd, v / picco - 1)
            if d[:7] != m_prec:
                pm, m_prec = v_prec, d[:7]
            pm = max(pm, v)
            dm[d[:7]] = min(dm.get(d[:7], 0.0), v / pm - 1)
            v_prec = v
        return {"tot": round((fine[mesi[-1]] / base - 1) * 100, 1), "r": r, "dd": round(dd * 100, 1),
                "dm": [round(dm.get(m, 0.0) * 100, 1) for m in mesi]}

    profili = {k: s for k, s in ((k, serie(c)) for k, c in lives.items()) if s}
    s_sp = serie(sp)
    if not profili or not s_sp:
        return None
    return {"dal": inizio, "agg": mesi[-1], "mesi": mesi, "profili": profili, "sp": s_sp}


def serie_reale(lives, sp, dal=None):
    """v9.191 ANDAMENTO DAL REGISTRO per la Dashboard (Premium): le curve live dei profili e dell'S&P 500 (euro, acquisto
    prudente, come traccia_reale) giorno per giorno dalla partenza a OGGI, mese in corso compreso. Base = chiusura del
    primo giorno del registro (come traccia_reale). -> {"dal", "agg", "date": [...], "profili": {id: {"r": [% ...],
    "dd"}}, "sp": {"r", "dd"}} oppure None."""
    lives = {k: v for k, v in (lives or {}).items() if v}
    if not lives or not sp:
        return None
    inizio = min(c[0][0] for c in lives.values())
    if dal:
        inizio = max(inizio, dal)
    date_ = sorted({d for c in lives.values() for d, _ in c if d >= inizio})
    if len(date_) < 2:
        return None

    def una(curva):
        m = {d: v for d, v in curva}
        base, ult, picco, dd, r = None, None, None, 0.0, []
        for d in date_:
            v = m.get(d, ult)                                  # giorno senza prezzo: resta l'ultimo noto
            if v is None:
                return None
            ult = v
            base = base or v
            picco = v if picco is None else max(picco, v)
            dd = min(dd, v / picco - 1)
            r.append(round((v / base - 1) * 100, 2))
        return {"r": r, "dd": round(dd * 100, 1)}

    profili = {k: x for k, x in ((k, una(c)) for k, c in lives.items()) if x}
    s_sp = una(sp)
    if not profili or not s_sp:
        return None
    return {"dal": date_[0], "agg": date_[-1], "date": date_, "profili": profili, "sp": s_sp}


def allinea_mesi(profili, reale, lives, sp, mostrati, curve=None):
    """v9.836 UN MESE, UN NUMERO (ispezione del 02/01/2027: dicembre dell'Aggressivo -0,9% nelle Rotazioni, +0,9% nel
    Confronto, +1,2% nel registro). Per i mesi chiusi seguiti dal vivo vale SOLO la traccia reale (rotazioni registrate,
    titoli veri, euro): i mesi chiusi, la tabella per anno, il grafico e il riepilogo contro l'S&P 500 la ricopiano.
    Modifica sul posto i profili; mostrati = {id profilo: mesi del riepilogo} (stessi oggetti di "mesi_chiusi")."""
    if not reale:
        return
    for p in profili:
        t, live = reale["profili"].get(p["id"]), lives.get(p["id"])
        if not t:
            continue
        for i, m in enumerate(reale["mesi"]):
            riga = (p.get("anni") or {}).get(m[:4])
            if riga:
                riga[int(m[5:7]) - 1] = t["r"][i]
            x = next((z for z in p.get("mesi_chiusi") or [] if z["mese"] == m), None)
            if x is None:
                continue
            x.update({"r": t["r"][i], "dd": t["dm"][i], "re": t["r"][i], "dde": t["dm"][i]})
            base = max([d for d, _ in live if d[:7] < m] or [reale["dal"]])     # primo mese: il giorno della prima rotazione
            c = confronto_eur(live, sp, base, x["al"])
            if c:
                x["sp"], x["serie"] = dict(c[1], r=reale["sp"]["r"][i], dd=reale["sp"]["dm"][i]), c[2]
        p["cfr_sp"] = riepilogo_sp(mostrati.get(p["id"]) or [], (curve or {}).get(p["id"]), sp)


def chiusure_in_euro(chiusure, reale):
    """v9.836 registro dei mesi chiusi per la pagina: i numeri della traccia reale (euro). Il file salvato resta com'e'
    (curva tecnica in dollari, mai riscritta); un mese che non e' ancora nella traccia non si pubblica."""
    out = []
    for x in chiusure if reale else []:
        if x["mese"] not in reale["mesi"]:
            continue
        i = reale["mesi"].index(x["mese"])
        out.append(dict(x, profili={k: {"r": reale["profili"][k]["r"][i], "dd": reale["profili"][k]["dm"][i],
                                        "sp": reale["sp"]["r"][i]} for k in x["profili"] if k in reale["profili"]}))
    return out


def riepilogo_sp(mesi, curva=None, sp=None):
    """v8.54 RIEPILOGO in cima alle Rotazioni: i mesi mostrati (chiusi + in corso) messi in fila, portafoglio contro
    S&P 500. Rendimento composto, drawdown peggiore sull'intero tratto (calcolato sulla serie giornaliera concatenata,
    non il peggiore dei singoli mesi) e quanti mesi il portafoglio ha fatto meglio su rendimento e su drawdown.
    v9.840 con le due curve giornaliere in euro il conto e' continuo: novembre 2026 parte dal 2 (prima rotazione registrata) e mettendo in
    fila i mesi si perdeva la seduta tra il 30 ottobre e il 2 novembre (S&P 500 +19,7% invece di +18,7%)."""
    mesi = [m for m in mesi if m.get("serie") and m.get("sp")]
    if len(mesi) < 2:
        return None
    out = {"dal": mesi[0]["serie"][0][0], "al": mesi[-1]["serie"][-1][0], "n": len(mesi)}
    for k, col in (("port", 1), ("sp", 2)):
        v, picco, dd = 1.0, 1.0, 0.0
        for m in mesi:
            base = v
            for x in m["serie"][1:]:
                w = base * (1 + x[col] / 100)
                picco = max(picco, w)
                dd = min(dd, w / picco - 1)
            v = base * (1 + m["serie"][-1][col] / 100)
        out[k] = {"r": round((v - 1) * 100, 1), "dd": round(dd * 100, 1)}
    c = confronto_eur(curva, sp, out["dal"], out["al"]) if curva and sp else None
    if c:
        out["port"], out["sp"], out["serie"] = {"r": c[0][0], "dd": c[0][1]}, c[1], c[2]
    out["meglio_r"] = sum(1 for m in mesi if m["r"] > m["sp"]["r"])
    out["meglio_dd"] = sum(1 for m in mesi if m["dd"] > m["sp"]["dd"])
    return out


def giorni_feriali(ym):
    """Numero di giorni feriali (lun-ven) del mese 'AAAA-MM': stima dei giorni di borsa (le festivita' non contano)."""
    a, m = int(ym[:4]), int(ym[5:])
    d, n = date(a, m, 1), 0
    while d.month == m:
        n += d.weekday() < 5
        d += timedelta(days=1)
    return n


def _file_chiusure(cartella):
    return os.path.join(cartella, "portafogli", "chiusure_v3.json")


def leggi_chiusure(cartella=CARTELLA):
    try:
        with open(_file_chiusure(cartella), encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return []


def registra_chiusure(chiusure, nuove, cartella=CARTELLA, scrivi=True):
    """Aggiunge i mesi CHIUSI dal live (rendimento e drawdown finali di ogni profilo). Come il registro delle rotazioni:
    un mese gia' salvato non si tocca piu'. Solo mesi dal LIVE_V3_DAL in poi."""
    out = list(chiusure)
    for n in nuove:
        if n["dal"] >= LIVE_V3_DAL and not any(c["dal"] == n["dal"] for c in out):
            out.append(n)
    if scrivi and len(out) != len(chiusure):
        f = _file_chiusure(cartella)
        os.makedirs(os.path.dirname(f), exist_ok=True)
        with open(f + ".tmp", "w", encoding="utf-8") as fh:
            json.dump(out, fh, indent=1)
        os.replace(f + ".tmp", f)
    return out


# --------------------------------------------------------------------------- registro delle rotazioni live
def _registro(cartella):
    return os.path.join(cartella, "portafogli", "rotazioni_v3.json")


def leggi_rotazioni(cartella=CARTELLA):
    try:
        with open(_registro(cartella), encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return []


def registra(rotazioni, data, composizioni, cartella=CARTELLA, scrivi=True):
    """Aggiunge la rotazione del mese se non c'e' ancora. Le rotazioni gia' salvate non si toccano mai."""
    if any(r["data"] == data for r in rotazioni) or data < LIVE_V3_DAL:
        return rotazioni                     # gia' salvata, oppure precedente all'avvio delle regole attuali
    rot = rotazioni + [{"data": data, "profili": {p: sorted(c.items()) for p, c in composizioni.items()}}]
    if scrivi:
        f = _registro(cartella)
        os.makedirs(os.path.dirname(f), exist_ok=True)
        with open(f + ".tmp", "w", encoding="utf-8") as fh:
            json.dump(rot, fh, indent=1)
        os.replace(f + ".tmp", f)
    return rot


# --------------------------------------------------------------------------- controllo di freschezza + ultima copia buona
def usati():
    """Ticker che servono davvero alla scheda: mercati delle basi, liquidita' e benchmark."""
    return sorted({TUTTI[k][1] for p in PROFILI for k in p["base"]} | {t for t, _ in BENCH})


def controlla_prezzi(px, oggi=None):
    """Avviso per l'utente se i prezzi non sono aggiornati: None se tutto ok, altrimenti
    {"codice", "dal": ultimo giorno aggiornato, "mercati": ticker in ritardo o mancanti}.
    In ritardo = ultimo prezzo piu' vecchio di VECCHI_GIORNI giorni di calendario (copre weekend e festivi USA)."""
    oggi = oggi or date.today()
    limite = (oggi - timedelta(days=VECCHI_GIORNI)).isoformat()
    vecchi = [t for t in usati() if not px.get(t) or px[t][-1][0] < limite]
    if not vecchi:
        return None
    ultimi = [px[t][-1][0] for t in vecchi if px.get(t)]
    return {"codice": CODICE_ERRORE, "dal": min(ultimi) if ultimi else None, "mercati": vecchi, "quando": _adesso()}


def _adesso():
    """Data e ora italiane dell'anomalia ('AAAA-MM-GG HH:MM'), mostrate all'utente nel popup."""
    try:
        from zoneinfo import ZoneInfo
        return datetime.now(ZoneInfo("Europe/Rome")).strftime("%Y-%m-%d %H:%M")
    except Exception:
        return datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M")


def _ultimo_file(cartella):
    return os.path.join(cartella, "portafogli", "ultimo.json")


def salva_ultimo(dati, cartella=CARTELLA):
    """Copia dell'ultima scheda calcolata: se un giro successivo fallisce si mostra questa (con l'avviso)."""
    f = _ultimo_file(cartella)
    os.makedirs(os.path.dirname(f), exist_ok=True)
    with open(f + ".tmp", "w", encoding="utf-8") as fh:
        json.dump(dati, fh, separators=(",", ":"))
    os.replace(f + ".tmp", f)


def leggi_ultimo(cartella=CARTELLA):
    try:
        with open(_ultimo_file(cartella), encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def di_riserva(cartella=CARTELLA, oggi=None):
    """Se il calcolo di oggi non e' riuscito: l'ultima scheda buona con l'avviso di manutenzione (o None)."""
    d = leggi_ultimo(cartella)
    if d:
        d["avviso"] = {"codice": CODICE_ERRORE, "dal": d.get("aggiornato"), "mercati": [], "quando": _adesso()}
    return d


# --------------------------------------------------------------------------- calcolo completo per la pagina
def serie_satellite(sat, date_borsa):
    """Prezzo giornaliero sintetico della quota "Azioni scelte" (ticker SAT) sulle date di borsa dello SPY.
    - storico simulato (rendimenti MENSILI di satellite.py): dentro ogni mese il rendimento e' distribuito in modo
      geometrico sui giorni di borsa (le oscillazioni dentro il mese di questa parte non si vedono: limite noto);
    - live: indice GIORNALIERO dei titoli registrati, attaccato all'ultimo valore dello storico.
    Restituisce [(data, prezzo)] o [] se i dati mancano."""
    if not sat or not sat.get("storico"):
        return []
    per_mese = {}
    for d in date_borsa:
        per_mese.setdefault(d[:7], []).append(d)
    rend = {m: r for m, r, *_ in sat["storico"]}
    mesi = sorted(rend)
    prima = [d for d in date_borsa if d[:7] < mesi[0]]
    if not prima:
        return []
    out, v = [(prima[-1], 100.0)], 100.0                    # base 100 all'ultimo giorno del mese prima
    for m in mesi:
        giorni = per_mese.get(m, [])
        for k, d in enumerate(giorni, 1):
            out.append((d, round(v * (1 + rend[m]) ** (k / len(giorni)), 5)))
        v *= 1 + rend[m]
    lv = sat.get("live") or []
    if lv:
        base, v0 = out[-1][1], lv[0][1] or 1.0
        out += [(d, round(base * x / v0, 5)) for d, x in lv if d > out[-1][0]]
    return out


def duration_empirica(px, cartella=CARTELLA, anni=3):
    """v8.46 di quanto si muove l'ETF se il rendimento del Treasury di riferimento sale di 1 punto (in %), dalla
    regressione dei rendimenti settimanali degli ultimi `anni` anni (libro CFA Vol. 6, studi/risultati_obbligazioni.txt:
    IEF circa -7,4%, SHY circa -1,7%, R2 > 0,9). {chiave del portafoglio: valore}; vuoto se mancano i dati."""
    out = {}
    for k, etf, tasso in (("US10Y", "IEF", "DGS10"), ("CASH", "SHY", "DGS2")):
        f = os.path.join(cartella or "", tasso + ".csv")
        if not os.path.exists(f) or not px.get(etf):
            continue
        tassi = {}
        with open(f, encoding="utf-8") as fh:
            for r in csv.reader(fh):
                try:
                    tassi[r[0][:10]] = float(r[-1])
                except (ValueError, IndexError):
                    pass
        prezzi = dict(px[etf])
        giorni = sorted(d for d in prezzi if d in tassi)
        if not giorni:
            continue
        dal = f"{int(giorni[-1][:4]) - anni}{giorni[-1][4:]}"
        sett = [d for d in giorni if d >= dal][::5]
        x = [tassi[sett[i]] - tassi[sett[i - 1]] for i in range(1, len(sett))]
        y = [(prezzi[sett[i]] / prezzi[sett[i - 1]] - 1) * 100 for i in range(1, len(sett))]
        if len(x) < 100:
            continue
        mx, my = sum(x) / len(x), sum(y) / len(y)
        sxx = sum((a - mx) ** 2 for a in x)
        if sxx > 0:
            out[k] = round(sum((a - mx) * (c - my) for a, c in zip(x, y)) / sxx, 1)
    return out


def calcola(righe_cot, px, cartella=CARTELLA, scrivi=True, oggi=None, sat=None, pue=None):
    """righe_cot = archivio COT; px = prezzi() (ticker -> punti); sat = satellite.json delle azioni scelte (o None:
    la quota va in liquidita'). Restituisce i dati della scheda "Portafogli" oppure None se mancano i prezzi di base
    (SPY e liquidita')."""
    if "SPY" not in px or LIQUIDITA[1] not in px:
        return None
    px_tutti = dict(px)
    CRESCITA_CALO.clear()
    CRESCITA_CALO.update(fasi_crescita(cartella))      # v9.263 fase della crescita USA (difesa dell'Aggressivo)
    INFL_SALE.clear()
    INFL_SALE.update(fasi_inflazione(cartella))        # v9.377 direzione dell'inflazione USA (ciclo a 4 fasi)
    if not INFL_SALE or not CRESCITA_CALO:             # senza dati la regola resta spenta: i numeri tornano quelli di prima
        log.warning("portafogli: ciclo economico SPENTO, mancano i dati (%s): controllare CPIAUCSL.csv e INDPRO.csv",
                    "inflazione" if not INFL_SALE else "crescita")
    log.info("portafogli: ciclo economico: crescita %d mesi, inflazione %d mesi, fase della prossima rotazione %s",
             len(CRESCITA_CALO), len(INFL_SALE), fase_ciclo(date.today().isoformat()))
    ss = serie_satellite(sat, [d for d, _ in px["SPY"]])
    if ss:
        px_tutti["SAT"] = ss
    g = Griglia(px_tutti)
    sc = segnali_cot(righe_cot)
    giorni = date_ribilancio(g)
    if not giorni:
        return None
    ultimo_rib = giorni[-1]
    reale = oggi is None                   # v9.142 giro vero (non un test con una data finta): conta anche l'ora
    oggi = oggi or date.today()
    # v6.62 ROTAZIONE IN ATTESA: e' iniziato un mese nuovo ma i prezzi arrivano solo fino all'ultima chiusura del mese
    # prima (es. domenica 1 novembre: ultimo prezzo venerdi' 30 ottobre). La rotazione del primo giorno di borsa usa
    # SOLO i dati fino alla chiusura precedente, quindi e' gia' decisa: la mostriamo subito (si esegue all'apertura),
    # chiudiamo il mese passato e il conto alla rovescia punta all'apertura di quel giorno, non al mese dopo.
    attesa = None
    if oggi.strftime("%Y-%m") > g.date[-1][:7]:
        attesa = primo_feriale(oggi.year, oggi.month).isoformat()
    rif = date.fromisoformat(attesa or g.date[ultimo_rib])          # rotazione in vigore (o in partenza)
    # v9.142 (Ya, 01/12/2026 ore 22: "In apertura" e "prossimo controllo 01/12" a sera): la rotazione in attesa si
    # esegue alle 09:00 italiane del suo giorno. Da quel momento il mese e' PARTITO anche se i prezzi del giorno non
    # sono ancora arrivati: la prossima rotazione diventa quella del mese dopo e la pagina scrive "In corso".
    partita = False
    if attesa and reale:
        from zoneinfo import ZoneInfo
        ora_it = datetime.now(ZoneInfo("Europe/Rome"))
        partita = (ora_it.date().isoformat(), ora_it.hour) >= (attesa, 9)
    prossima = attesa if (attesa and not partita) else \
        primo_feriale(rif.year + (rif.month == 12), rif.month % 12 + 1).isoformat()
    VIRT = len(g.date)                     # indice "virtuale" del giorno di rotazione in attesa (non ancora nei prezzi)
    giorni_c = giorni + [VIRT] if attesa else giorni               # per chiudere anche l'ultimo mese
    # il mese appena finito va nel registro PERMANENTE delle chiusure solo se i prezzi arrivano all'ultimo giorno
    # feriale del mese (es. venerdi' 30 ottobre): con un ritardo dei dati si vede in pagina ma non si salva, e si
    # salvera' con la rotazione vera (le chiusure salvate non si riscrivono mai).
    fine_mese = ultima_seduta(g.date[-1][:7])
    chiusura_completa = g.date[-1] >= fine_mese.isoformat()

    # benchmark 60/40 ribilanciato ogni mese

    fx = cambio_eur(cartella)                       # v4: per le statistiche in euro
    te = tassi_eur(cartella)                       # v6.59: tasso BCE per la liquidita' in euro
    # v6.87 NUMERO PRINCIPALE = in EURO (liquidita' al tasso BCE) con ACQUISTO PRUDENTE; senza cambio/tassi in archivio
    # si ripiega sui dollari (stesso acquisto prudente). liq = 100 euro in liquidita', per "oltre la liquidita'".
    eur_ok = bool(fx and te)
    fxp, tep = (fx, te) if eur_ok else (None, None)
    if eur_ok and "IEF" in px:                          # v9.175 Treasury coperti dal cambio
        ih = ief_coperto(px["IEF"], fx, te, tassi_usa(cartella))
        if ih:
            px_tutti["IEF_H"] = ih
            g = Griglia(px_tutti)
    liq = indice_liquidita(g, te, giorni[0]) if eur_ok else None
    # v7.56 RIFERIMENTO "tutto S&P 500" (comprato una volta e tenuto): la scelta piu' semplice, misurata come i profili
    # (euro, acquisto prudente). Serve alla tabella "Rischio e costi a confronto": un profilo vale la pena solo se fa
    # meglio di questo su rendimento E rischio.
    sp_sc = []
    sp_p = simula_prudente(g, {giorni[0]: {"SP500": 1.0}}, giorni[0], fx=fxp, tassi=tep, scambi=sp_sc)
    rotazioni = leggi_rotazioni(cartella)
    out_prof, composizioni, comp_reg = [], {}, {}
    corrente, chiusi = [], {}
    mostrati_di = {}                                    # v9.836 mesi del riepilogo, da riallineare alla traccia reale
    curve_di = {}                                       # v9.840 curva giornaliera di ogni profilo (riepilogo contro l'S&P 500)
    lives = {}                                          # v9.41 curve live dei profili (box "Traccia reale")
    # i 5 titoli del mese della rotazione (registrati dal vivo da satellite.py; prima del live: ultima scelta simulata)
    mese_rot = (attesa or g.date[ultimo_rib])[:7]
    satellite_n = 5                                     # regola fino a novembre 2026 (v7.61: poi quota divisa tra i tenuti)
    reg = ((sat or {}).get("registro") or {}).get(mese_rot)
    ante = (sat or {}).get("anteprima") or None       # anteprima dei titoli del mese prossimo (provvisoria)
    if reg:
        titoli_az = [{"t": x["t"], "n": x["n"], "s": x["s"], **({"sost": x["sost"], "sost_n": x.get("sost_n")} if x.get("sost") else {})}
                     for x in reg["titoli"]]                # v6.90: "sost" = al posto di un titolo non acquistabile
    else:
        ult = [x for x in (sat or {}).get("storico") or [] if x[0] == mese_rot]
        titoli_az = [{"t": t, "n": t, "s": None} for t in (ult[0][2] if ult and len(ult[0]) > 2 else [])]
    for prof in PROFILI:
        piani, storia, prec = {}, [], None
        for i in giorni:
            pesi, info, esclusi = scegli(prof, g, i, sc)
            insieme = frozenset(k for k in pesi if k != "CASH")
            # v9.263 anche l'accensione/lo spegnimento della difesa (crescita in calo) e' un cambio da eseguire
            if prof.get("difesa_calo") and CRESCITA_CALO.get(_mese_meno((g.date[i] if i < len(g.date) else (attesa or g.date[-1]))[:7], 1)):
                insieme = insieme | {"_difesa"}
            if prof.get("freno_tech") and tecnologia_debole(g, min(i, len(g.date))):
                insieme = insieme | {"_tech"}
            if CICLO_SCAMBIA and ciclo_attivo(prof, g.date[i] if i < len(g.date) else (attesa or g.date[-1])):
                insieme = insieme | {"_ciclo_%s" % fase_ciclo(g.date[i] if i < len(g.date) else (attesa or g.date[-1]))}
            # RIBILANCIO LENTO: si scambia solo se cambia l'insieme dei mercati o a inizio trimestre
            if prec is None or insieme != prec or g.date[i][5:7] in TRIMESTRI:
                piani[i] = pesi
            prec = insieme
            storia.append((g.date[i], pesi))
        curva = simula(g, piani, giorni[0])          # serie "tecnica" in dollari: mese in corso e mesi chiusi (come prima)
        # v6.87 serie per i NUMERI in pagina: euro + acquisto prudente; principale con le 5 azioni = S&P 500 (prudente),
        # "sel" con la selezione vera dei 5 titoli, "usd" = principale ma in dollari (per chi investe in dollari)
        scambi_cp = []                               # v7.51 capitale scambiato a ogni rotazione (tabella rischio e costi)
        cp = simula_prudente(g, piani, giorni[0], sostituisci={"AZ": "SPY"}, fx=fxp, tassi=tep, scambi=scambi_cp)
        c_sel = simula_prudente(g, piani, giorni[0], fx=fxp, tassi=tep)
        # v7.58 TRASPARENZA: quanto del rendimento dipende dal Bitcoin. Stessa storia con la quota BTC lasciata in
        #   liquidita' (studio del 12/11/2026: nell'Aggressivo il 5% di Bitcoin vale circa 3 punti l'anno).
        senza_btc = None
        if "BTC" in prof["base"]:
            piani_nb = {}
            for i_, pp in piani.items():
                q = {k: w for k, w in pp.items() if k != "BTC"}
                q["CASH"] = round(q.get("CASH", 0) + pp.get("BTC", 0), 4)
                piani_nb[i_] = q
            curva_nb = simula_prudente(g, piani_nb, giorni[0], sostituisci={"AZ": "SPY"}, fx=fxp, tassi=tep)
            st_nb = statistiche(curva_nb, liq)
            senza_btc = {"cagr": st_nb.get("cagr"), "maxdd": st_nb.get("maxdd"), "quota": round(prof["base"]["BTC"] * (1 - prof.get("az", 0)) * 100, 1)} if st_nb else None
        # v7.6 versione compatta: stesso motore con il Nasdaq unito all'S&P 500 (solo se il profilo lo ha)
        compatto = None
        if any(k in prof["base"] for k in UNISCI_COMPATTO):
            pc_ = profilo_compatto(prof)
            piani_c, prec_c = {}, None
            for i in giorni:
                pesi_c = scegli(pc_, g, i, sc)[0]
                ins = frozenset(k for k in pesi_c if k != "CASH")
                if prec_c is None or ins != prec_c or g.date[i][5:7] in TRIMESTRI:
                    piani_c[i] = pesi_c
                prec_c = ins
            cc = simula_prudente(g, piani_c, giorni[0], sostituisci={"AZ": "SPY"}, fx=fxp, tassi=tep)
            pesi_ora = scegli(pc_, g, VIRT, sc, giorno=attesa)[0] if attesa else scegli(pc_, g, ultimo_rib, sc)[0]
            compatto = {"uniti": [[k, v] for k, v in UNISCI_COMPATTO.items() if k in prof["base"]],
                        "pesi": {k: round(w * 100, 1) for k, w in pesi_ora.items()},
                        "stat": {"totale": statistiche(cc, liq), "oos": statistiche(_tagli(cc, dal=OOS_DAL), liq)}}
        c_usd = simula_prudente(g, piani, giorni[0], sostituisci={"AZ": "SPY"})
        pesi, info, esclusi = scegli(prof, g, ultimo_rib, sc)
        comp_reg[prof["id"]] = pesi                # registro live: solo rotazioni gia' nei prezzi (data vera)
        if attesa:                                 # composizione del mese nuovo, decisa sulla chiusura precedente
            pesi, info, esclusi = scegli(prof, g, VIRT, sc, giorno=attesa)
            storia.append((attesa, pesi))
        composizioni[prof["id"]] = pesi
        # linea LIVE: pesi delle rotazioni salvate (mai ricalcolati)
        live = None
        if rotazioni:
            pl = {g.pos[r["data"]]: dict(r["profili"].get(prof["id"], [])) for r in rotazioni if r["data"] in g.pos}
            if pl:
                live = simula_prudente(g, pl, min(pl), fx=fxp, tassi=tep)      # live: titoli veri, in euro
        lives[prof["id"]] = live                                               # v9.41 traccia reale (home)
        cp = innesta_live(cp, live)                                            # v9.838 dopo l'avvio vale il registro
        curve_di[prof["id"]] = cp                                              # v9.840 per il riepilogo contro l'S&P 500
        if senza_btc and live:                                                 # v9.840 stessa fine (il registro) nei due conti
            st_nb = statistiche(innesta_live(curva_nb, live), liq) or {}
            senza_btc.update(cagr=st_nb.get("cagr"), maxdd=st_nb.get("maxdd"))
        # MESE IN CORSO: dal giorno di rotazione (ingresso alla chiusura) a oggi, con i prezzi a fine giornata (EOD).
        # In attesa il mese nuovo non e' ancora iniziato: zero giorni, nessun risultato.
        r_m, dd_m = (0.0, 0.0) if attesa else mese_tratto(curva, giorni[0], ultimo_rib, len(g.date) - 1)
        cfr = None if attesa else confronto_sp(g, curva, giorni[0], ultimo_rib, len(g.date) - 1)   # v8.54
        # v9.260 mese in corso in euro come i mesi chiusi (cp e sp_p, acquisto prudente)
        # v9.836 dal registro dal vivo (titoli veri), come il mese avra' da chiuso: niente salto all'ultimo giorno
        base_m = max(g.date[ultimo_rib - 1], live[0][0]) if live else None
        ce_m = None if (attesa or not eur_ok) else ((confronto_eur(live, sp_p, base_m, g.date[-1]) if live else None) or
                                                    confronto_eur(cp, sp_p, g.date[ultimo_rib - 1], g.date[-1]))
        if ce_m:
            (r_m, dd_m), cfr = ce_m[0], (ce_m[1], ce_m[2])
        corrente.append((prof["id"], {"r": round(r_m, 1), "dd": round(dd_m, 1),
                                      "rr": round(r_m / abs(dd_m), 1) if dd_m <= -0.3 else None,
                                      **({"sp": cfr[0], "serie": cfr[1]} if cfr else {})}))
        # mesi CHIUSI: da una rotazione all'ultimo giorno di borsa prima della successiva
        for a, b in zip(giorni_c[:-1], giorni_c[1:]):
            if g.date[a] >= LIVE_V3_DAL:
                r_c, dd_c = mese_tratto(curva, giorni[0], a, b - 1)
                # v9.109 anche l'S&P 500 nello stesso mese (colonna del registro live in Storico > Live)
                cfr_c = confronto_sp(g, curva, giorni[0], a, b - 1) if b - 1 < len(g.date) else None
                chiusi.setdefault(g.date[a], {"mese": g.date[a][:7], "dal": g.date[a], "al": g.date[min(b, len(g.date)) - 1],
                                              "profili": {}})["profili"][prof["id"]] = {"r": round(r_c, 1), "dd": round(dd_c, 1),
                                                                                         **({"sp": cfr_c[0]["r"]} if cfr_c else {})}
        comp = [{"k": k, "nome": TUTTI[k][2], "strumento": TUTTI[k][3], "classe": TUTTI[k][4],
                 "peso": round(w * 100, 1), "score": info.get(k, {}).get("score"),
                 "trend": info.get(k, {}).get("trend"), "vol": round(info[k]["vol"] * 100, 1) if k in info else None}
                for k, w in sorted(pesi.items(), key=lambda x: (x[0] == "CASH", -x[1]))]
        for c in comp:
            ku = "US10Y_H" if c["k"] == "US10Y" and mese_rot >= COPERTI_DAL[:7] else c["k"]   # v9.175
            u = STRUMENTI_UE.get(ku)
            if u:
                c["ue"] = {"nome": u[0], "isin": u[1], "nota": u[2]}
                if c["k"] == "US10Y" and ku == "US10Y":
                    c["ue"]["nota"] = "dal 1° gennaio 2027 il modello compra la classe coperta dal cambio (EUR Hedged, IE000K1VI152): chi ha già questo ETF lo tiene"
                if (pue or {}).get(ku):                     # v6.91: prezzo di 1 quota in euro (Xetra), indicativo
                    c["ue"].update({"prezzo": pue[ku]["p"], "sym": pue[ku]["sym"], "pd": pue[ku]["d"]})
            if c["k"] == "AZ":
                c["titoli"] = titoli_az
                # v6.91 ACQUISTO DIRETTO: prezzo di 1 azione in euro (USD convertiti col cambio BCE/FRED dell'ultimo
                # giorno) e riserve in ordine di punteggio, per sostituire le azioni che costano piu' della quota
                acq = (sat or {}).get("acquisto") or {}
                if acq.get("mese") == mese_rot:
                    for x in c["titoli"]:
                        x["eur"] = _in_euro((acq.get("prezzi") or {}).get(x["t"]), fx)
                    c["riserve"] = [{"t": r["t"], "n": r["n"], "s": r["s"], "pt": r["pt"], "eur": _in_euro(r, fx)}
                                    for r in acq.get("riserve") or [] if _in_euro(r, fx)]
                # v7.61: quota divisa tra i titoli davvero tenuti (prima di dicembre 2026: sempre 1/5)
                n_tit = len(titoli_az) if mese_rot >= "2026-12" else satellite_n
                c["peso_titolo"] = round(c["peso"] / n_tit, 1) if n_tit else 0
                c["regola20"] = mese_rot >= "2026-12"             # la pagina: riserve senza limite per settore
                # v9.461 (Ya, 18/12/2026) ultimo mese delle azioni scelte nei profili AZ_DOPO: la pagina avvisa che dalla
                #   rotazione di AZ_DOPO_FINO la quota passa all'S&P 500 (decisione v9.419, studio dei costi)
                if prof["id"] in AZ_DOPO and mese_rot < AZ_DOPO_FINO[:7]:
                    c["fino"] = AZ_DOPO_FINO[:7]
                if ante and ante.get("titoli"):
                    c["anteprima"] = ante
        cambi = []
        for (d0, p0), (d1, p1) in zip(storia[-13:-1], storia[-12:]):
            a = set(k for k in p1 if k != "CASH")
            b = set(k for k in p0 if k != "CASH")
            cambi.append({"data": d1, "entrati": sorted(a - b), "usciti": sorted(b - a), "tenuti": sorted(a & b),
                          "liquidita": round(p1.get("CASH", 0) * 100), **({"attesa": True} if d1 == attesa else {})})
        # v7.57: perdita del mese (1 su 20) e quota di rischio dal cambio, di oggi e in media sullo storico del profilo
        rq = quote_rischio(g, pesi, fxp)
        if rq:
            rq["mese95"], rq["es95"] = coda_mese(g, pesi, fxp)     # v7.63 + media dei mesi peggiori
            rq["verifica"] = verifica_mese(g, storia, fxp)          # v7.63 la soglia ha tenuto nel passato?
            rq["cambio"] = quota_cambio(g, pesi, fxp)
            passate = [q for q in (quota_cambio(g, pp, fxp, fino=g.pos[d] - 1) for d, pp in storia if d in g.pos) if q is not None]
            rq["cambio_media"] = round(sum(passate) / len(passate)) if len(passate) >= 24 else None
        # v7.61: da dicembre 2026 (AZ_FINO) la quota delle azioni scelte resta solo nei profili AZ_DOPO; negli altri
        # la base la mostra dentro l'S&P 500 e la descrizione e' quella nuova (descr_dic)
        dic = (attesa or g.date[ultimo_rib]) >= AZ_FINO
        gen = (attesa or g.date[ultimo_rib]) >= AZ_DOPO_FINO          # v9.419 da gennaio 2027 nessun profilo
        az_on = prof.get("az", 0) if (not dic or (prof["id"] in AZ_DOPO and not gen)) else 0
        base_out = [{"k": k, "nome": TUTTI[k][2],
                     "peso": round((w * (1 - prof.get("az", 0)) + (prof.get("az", 0) - az_on if k == "SP500" else 0)) * 100)}
                    for k, w in prof["base"].items()]
        # v8.55 riferimento del profilo (stessa quota di azioni): curva e statistiche come il benchmark generale
        bp, q_az = None, BENCH_PROFILO.get(prof["id"])
        if q_az is not None and all(t in px for t, _ in AZ_MONDO) and "IEF" in px:
            c_rif = simula_prudente(g, {i: bench_profilo(q_az) for i in giorni}, giorni[0], fx=fxp, tassi=tep)
            bp = {"nome": f"{round(q_az * 100)}% azioni mondiali e {round((1 - q_az) * 100)}% Treasury",
                  "corto": f"{round(q_az * 100)}/{round((1 - q_az) * 100)}", "curva": _settimanale(c_rif), "periodi": rischio_periodi(c_rif),
                  "stat": {"storico": statistiche(_tagli(c_rif, al=OOS_DAL), liq),
                           "oos": statistiche(_tagli(c_rif, dal=OOS_DAL), liq), "totale": statistiche(c_rif, liq)}}
        # v8.54 mesi delle "Ultime rotazioni" (chiusi + in corso), dal piu' vecchio: base del riepilogo contro l'S&P 500
        mc = dettaglio_mesi(g, piani, giorni_c, curva, sat, curva_eur=cp, sp_eur=sp_p if eur_ok else None)
        righe_rot = {c["data"][:7] for c in cambi}
        mostrati = [m for m in reversed(mc) if m["mese"] in righe_rot]
        if not attesa:
            mostrati.append(dict(corrente)[prof["id"]])
        out_prof.append({
            "id": prof["id"], "nome": prof["nome"], "descr": (prof.get("descr_gen") or prof.get("descr_dic")) if gen else prof.get("descr_dic") if dic else prof["descr"],
            "dd_rif": prof["dd"],
            # v9.263 difesa con la crescita USA in calo: stato del mese e quota dei mesi con la difesa dal 2006
            **({"difesa": {"punti": round(prof["difesa_calo"] * 100),
                           "attiva": bool(CRESCITA_CALO.get(_mese_meno(mese_rot, 1))),
                           "quota": round(100 * sum(1 for i in giorni if CRESCITA_CALO.get(_mese_meno(g.date[i][:7], 1)))
                                          / max(1, len(giorni)))}} if prof.get("difesa_calo") and CRESCITA_CALO else {}),
            # v9.377 ciclo economico: fase valida per la rotazione mostrata e punti spostati (None se non ancora attivo)
            **({"ciclo": {"punti": round(prof["ciclo"] * 100), "fase": fase_ciclo(attesa or g.date[ultimo_rib]),
                          "attivo": ciclo_attivo(prof, attesa or g.date[ultimo_rib]), "dal": CICLO_DAL,
                          **(g.__dict__.get("_ciclo", {}).get((prof["id"], tuple(sorted(prof["base"])),
                                                                attesa or g.date[ultimo_rib])) or {"a": [], "da": []})}}
               if prof.get("ciclo") and INFL_SALE and CRESCITA_CALO else {}),
            "rischio": prof.get("rischio"),
            "az": round(az_on * 100),
            "base": base_out + ([{"k": "AZ", "nome": TUTTI["AZ"][2], "peso": round(az_on * 100)}] if az_on else []),
            "ammessi": [{"k": k, "nome": TUTTI[k][2]} for k in prof["ammessi"] if k != "AZ" or az_on],
            "composizione": comp, "esclusi": esclusi,
            "rischio_quote": rq,                                      # v7.41 quanto rischio porta ogni mercato (+ v7.57)
            "mese": rischio_mese(g, pesi, mese_rot[5:7], mese_rot),
            "corrente": {"mese": MESI[int(mese_rot[5:7]) - 1], "dal": attesa or g.date[ultimo_rib], "al": g.date[-1],
                         "gg": 0 if attesa else len(g.date) - ultimo_rib, "tot": giorni_feriali(mese_rot),
                         "live": (attesa or g.date[ultimo_rib]) >= LIVE_V3_DAL, **({"attesa": True} if attesa else {}),
                         **dict(corrente)[prof["id"]]},
            # v6.87: "stat" e' IN EURO (se c'e' il cambio), acquisto prudente, 5 azioni prudenti (= S&P 500)
            "valuta": "EUR" if eur_ok else "USD",
            "stat": {"storico": statistiche(_tagli(cp, al=OOS_DAL), liq),
                     "oos": statistiche(_tagli(cp, dal=OOS_DAL), liq),
                     "totale": statistiche(cp, liq),
                     "live": statistiche(live, liq) if live else None},
            "stat_eur": {"totale": statistiche(cp, liq), "oos": statistiche(_tagli(cp, dal=OOS_DAL), liq)}
                        if eur_ok else None,
            "rischio_ext": rischio_esteso(cp, liq, scambi_cp, sp_p),     # v7.51 tabella "Rischio e costi a confronto"
            "profilo_rischio": profilo_rischio(cp, sp_p, storia),      # v9.268 riquadro "Profilo di rischio" (Storico)
            "freno_tech": ({"attivo": tecnologia_debole(g, min(ultimo_rib if not attesa else len(g.date), len(g.date))),
                            "quota": round(100 * sum(1 for i in giorni if tecnologia_debole(g, i)) / max(1, len(giorni)))}
                           if prof.get("freno_tech") and "QQQ" in g.p else None),
            "stat_sel": {"totale": statistiche(c_sel, liq), "oos": statistiche(_tagli(c_sel, dal=OOS_DAL), liq)},
            "stat_usd": {"totale": statistiche(c_usd), "oos": statistiche(_tagli(c_usd, dal=OOS_DAL))},
            **({"senza_btc": senza_btc} if senza_btc else {}),        # v7.58
            "curva": _settimanale(cp), "periodi": rischio_periodi(cp), "fasi": fasi(cp, live[0][0] if live else None), "live_dal": live[0][0] if live else None,
            "sim": simulatore(cp, tep if eur_ok else {}),       # v6.100: simulatore (finestre mobili, leva, prelievo)
            "crisi": crisi_profilo(g, piani, giorni[0], fxp, tep),   # v7.4: stress test sulle crisi storiche
            "compatto": compatto,                                     # v7.6: versione per capitali piccoli
            "tasse": tasse_profilo(g, piani, giorni[0], fxp, tep) if eur_ok else None,   # v7.8 dopo le tasse
            "robusto": robustezza(g, prof, sc, giorni, fxp, tep, liq),              # v7.11 media 150/250 giorni
            "rotazioni": list(reversed(cambi)),
            "mesi_chiusi": mc,
            # v9.260 confronto per anno solare. v9.647 (Ya, 26/12/2026: "piu' storico anche nei 3 profili") non piu' solo
            #   l'anno scorso e quello in corso: tutti gli anni del test fuori campione (OOS_DAL, dal 2016), gli stessi
            #   della sezione "Test fuori campione" in fondo alla tabella. Gli anni prima del 2016 sono serviti a tarare il
            #   modello e non si mostrano mese per mese.
            "anni": anni_mesi(g, giorni_c, cp, int(OOS_DAL[:4])),
            "cfr_sp": riepilogo_sp(mostrati_di.setdefault(prof["id"], mostrati)),        # v8.54 riepilogo contro l'S&P 500 dei mesi mostrati
            "bench_p": bp,                           # v8.55 riferimento del profilo (Storico)
        })
    registra(rotazioni, g.date[ultimo_rib], comp_reg, cartella, scrivi=scrivi)
    da_salvare = [c for c in chiusi.values() if not (attesa and c["al"] == g.date[-1] and not chiusura_completa)]
    chiusure = registra_chiusure(leggi_chiusure(cartella), da_salvare, cartella, scrivi=scrivi)
    if attesa and not chiusura_completa:          # in pagina il mese chiuso si vede lo stesso (provvisorio)
        chiusure = chiusure + [c for c in chiusi.values() if c["al"] == g.date[-1] and
                               not any(x["dal"] == c["dal"] for x in chiusure)]
    reale_m = traccia_reale(lives, sp_p, LIVE_V3_DAL, oggi)
    allinea_mesi(out_prof, reale_m, lives, sp_p, mostrati_di, curve_di)
    reale_gg = serie_reale(lives, sp_p, LIVE_V3_DAL)
    diversi = coerenza(out_prof, reale_gg)
    for riga in diversi:
        log.warning("portafogli: due numeri diversi per lo stesso dato: %s", riga)
    avviso = controlla_prezzi(px, oggi)
    if avviso:          # ERRORE nel registro: l'admin riceve la mail (job "avviso-admin"), l'utente vede l'avviso
        log.error("portafogli: prezzi Yahoo non aggiornati dal %s (%s); falliti in questo giro: %s",
                  avviso["dal"], ", ".join(avviso["mercati"]), ", ".join(ESITO.get("falliti", [])) or "nessuno")
    out = {
        "aggiornato": g.date[-1], "rotazione": attesa or g.date[ultimo_rib], "prossima": prossima,
        "az_fino": AZ_FINO,                                   # v7.29 per "Cosa fare oggi" (quota azioni -> S&P 500)
        **({"attesa": True, "decisa_al": g.date[-1]} if attesa else {}), **({"partita": True} if partita else {}),
        "dal": g.date[giorni[0]], "oos_dal": OOS_DAL, "fonte": "Yahoo Finance (prezzi rettificati)",
        "profili": out_prof, "chiusure": chiusure_in_euro(chiusure, reale_m),
        "reale": reale_m,   # v9.41 mesi chiusi dal vivo, per la home pubblica
        "coerenza": diversi, "reale_g": reale_gg,   # v9.191 andamento giornaliero dal registro (Dashboard, Premium)
        # v6.87: benchmark misurato come i portafogli (euro, acquisto prudente)
        # v8.52 (decisione di Ya): il riferimento del grafico e della tabella e' l'S&P 500, non piu' il 60/40.
        #   E' lo stesso riferimento di beta e alfa in "Rischio e costi": un solo metro di paragone in tutta la pagina.
        "bench": {"nome": "S&P 500", "curva": _settimanale(sp_p), "periodi": rischio_periodi(sp_p),
                  "stat": {"storico": statistiche(_tagli(sp_p, al=OOS_DAL), liq),
                           "oos": statistiche(_tagli(sp_p, dal=OOS_DAL), liq), "totale": statistiche(sp_p, liq)},
                  "stat_eur": {"totale": statistiche(sp_p, liq)} if eur_ok else None} if sp_p else None,
        "sp500": {"nome": "S&P 500", "stat": {"totale": statistiche(sp_p, liq)},
                  "rischio_ext": rischio_esteso(sp_p, liq, sp_sc)} if sp_p else None,
        "valuta": "EUR" if eur_ok else "USD",
        "crisi": crisi_mercati(g, giorni[0], fxp),          # v7.4: crisi storiche (S&P 500 e mappa dei mercati)
        # v7.5: tasso BCE sui depositi in vigore (la scheda dice se la liquidita' va in XEON o resta sul conto)
        "tasso_bce": te[max(te)] if te else None,
        # v7.6 "Il mio conto": tutti gli strumenti acquistabili (anche quelli in pausa) con l'ultimo prezzo in euro
        "strumenti": {k: {"nome": v[0], "isin": v[1], **({"prezzo": pue[k]["p"]} if (pue or {}).get(k) else {})}
                      for k, v in STRUMENTI_UE.items() if k != "CASH"},
        # v7.6 versione compatta: soglia e strumento S&P 500 con la quota piccola (prezzo in euro se c'e')
        "compatto": {"sotto": COMPATTO_SOTTO,
                     "sp500": {"nome": STRUMENTI_UE["SP500C"][0], "isin": STRUMENTI_UE["SP500C"][1],
                               **({"prezzo": pue["SP500C"]["p"], "pd": pue["SP500C"]["d"]} if (pue or {}).get("SP500C") else {})}},
        "avviso": avviso,
        "duration": duration_empirica(px, cartella),           # v8.46 rischio tassi di Treasury e liquidita'
        "azioni": {"live_dal": (sat or {}).get("live_dal"), "nota": (sat or {}).get("nota"),
                   "disponibili": bool(ss)},
    }
    if scrivi:
        salva_ultimo(out, cartella)
    return out
