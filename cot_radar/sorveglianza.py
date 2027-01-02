# -*- coding: utf-8 -*-
"""
sorveglianza.py - v7.24 ALLARME QUANDO QUALCOSA SI FERMA (per l'admin, non per gli iscritti).

PERCHE'
  Nel novembre 2026 il sito e' rimasto fermo per ore (pubblicazione di GitHub Pages bloccata) e i giri automatici
  delle azioni sono partiti con 9 ore di ritardo: ce ne siamo accorti solo guardando a mano. Ora un controllo
  automatico ogni ora lo segnala.

COSA CONTROLLA (workflow sorveglianza.yml, ogni ora)
  1) sito pubblicato: stato.json del sito, campo "creato" (ora italiana), non piu' vecchio di ORE_SITO;
  2) Azionario: azioni/indice.json, campo "generato" (ora italiana), non piu' vecchio di ORE_AZIONI;
  3) prezzi live: live.json nel ramo "live", campo "quando" (secondi), fresco durante le ore di borsa;
  4) ultimo giro CONCLUSO dei workflow principali (Sito, Azioni, Prezzi live, Test): nessuno fallito;
  6) v7.66 archivio storico (archivio.json del sito): nessuna serie FERMA (ultimo dato troppo vecchio per il suo passo);
  7) v7.66 stagionalita' oraria: ricalcolata ogni notte; workflow Orari e Pattern tra quelli sorvegliati;
  5) v7.27 titoli tolti dalla borsa o con i prezzi fermi (azioni/eventi_titoli.json): da togliere dall'elenco CSV.
  8) v9.13 fonti dell'ultimo aggiornamento (COT, FRED, BCE) non raggiunte: il sito usa i dati salvati;
  9) v9.13 report COT uscito ma non ancora nel sito (calendario CFTC con le festivita' USA);
 10) v9.13 riepilogo COT settimanale su Telegram non inviato (cursore notificati.json del ramo "storico").
 12) v9.166 GIRI PROGRAMMATI NON PARTITI (Azioni Asia / Europa / USA, Orari): GitHub a volte avvia i giri giornalieri
     con ore di ritardo o li salta (02/12/2026: il giro Azioni USA delle 21:35 UTC non e' partito). Un'ora dopo
     l'orario, se il giro non ha scritto i suoi dati, la sorveglianza lo AVVIA da sola (una volta, riparazione nel
     registro); anomalia con email solo se dopo ORE_GIRO_MANCATO ore i dati non ci sono ancora.
 13) v9.166 prezzi del grafico nel giro live (live.json "graf"): almeno MIN_GRAF simboli a borsa aperta;
 14) v9.166 ponte del tempo reale (Supabase prezzi-ws): risponde e ha la chiave EODHD.

REGISTRO ANOMALIE (v9.13, solo per il fondatore)
  Ogni giro scrive anomalie.json nel ramo "anomalie": anomalie aperte (da quando), chiuse (con durata), ultimi giri
  con esito OK/anomalie. Il terminale lo legge nel Profilo, sotto "Dati aggiornati", solo con l'account fondatore
  (web/js/14b_anomalie.js). Nessun dato personale: solo testi dei controlli.
  Nel fine settimana (e il lunedi' mattina) le soglie si allungano: le borse sono chiuse e i giri non partono.

COME AVVISA (v9.20 Ya: avvisi RISERVATI al fondatore, niente Telegram, nessun iscritto vede nulla)
  - EMAIL privata all'admin (Secrets SMTP_USER, SMTP_PASSWORD, ADMIN_EMAIL, gli stessi di notifiche.yml) solo quando
    compare un problema NUOVO rispetto al giro prima (registro anomalie precedente) e una quando tutto torna regolare;
  - se l'email non e' configurata o non parte, ripiego: issue GitHub come prima.
  (prima della v9.20) apre una "issue" su GitHub con l'etichetta "sorveglianza" (GitHub manda una mail e una notifica sull'app):
    una sola issue aperta alla volta; se cambiano i problemi aggiunge un commento, mai doppioni;
  - quando tutto torna a posto commenta "risolto" e la CHIUDE da sola;
  Nessuna chiave nel codice: il token di GitHub e' quello del workflow.

USO: python -m cot_radar.sorveglianza            (giro normale, nel workflow)
     python -m cot_radar.sorveglianza --prova    (stampa i problemi senza aprire issue)
"""
import http.client
import json
import os
import smtplib
import ssl
from email.message import EmailMessage
import sys
import time
import urllib.error
import urllib.request
from datetime import date, datetime, timedelta, timezone

# v7.59 nome del repository automatico (resta valido se viene rinominato)
REPO = os.environ.get("GITHUB_REPOSITORY") or "yahyaallouchi5-2025/cot-radar"
SITO = "https://" + REPO.split("/")[0] + ".github.io/" + REPO.split("/")[1] + "/"
LIVE = "https://raw.githubusercontent.com/" + REPO + "/live/live.json"
# v9.35 ACCESSO CON GOOGLE (26/11/2026: per alcune ore nessuno poteva entrare con Google perche' nel client OAuth
#   "EdgeValor sito" di Google Cloud mancava l'indirizzo di ritorno di Supabase). Ad ogni giro si prova la partenza
#   dell'accesso: Supabase -> Google. Se Google rifiuta la richiesta (errore 400, es. redirect_uri_mismatch) e' un'anomalia.
#   URI di reindirizzamento OBBLIGATORIO nel client Google: CALLBACK_GOOGLE (non toglierlo mai).
SUPABASE = "https://cwwmqujccwzmqougtedh.supabase.co"
CALLBACK_GOOGLE = SUPABASE + "/auth/v1/callback"
ACCEDI_GOOGLE = SUPABASE + "/auth/v1/authorize?provider=google&redirect_to=https%3A%2F%2Fedgevalor.com%2Fterminale%2F"
ORE_SITO = 30            # il sito si ricostruisce almeno 2 volte al giorno nei feriali
ORE_AZIONI = 30          # tre giri al giorno (Asia, Europa, USA)
ORE_FINE_SETTIMANA = 64  # venerdi' sera -> lunedi' mattina
MIN_LIVE = 75            # prezzi live: ogni 15 minuti a borsa aperta (GitHub puo' ritardare)
WORKFLOW = {"sito.yml": "Sito", "azioni.yml": "Azioni", "prezzi-live-continuo.yml": "Prezzi live", "test.yml": "Test",
            "orari.yml": "Orari", "pattern.yml": "Pattern",     # v7.66
            "controllo-visivo.yml": "Controllo visivo",          # v9.24 difetti grafici (cot_radar/controllo_visivo.py)
            # v9.149 (Ya, 02/12: ogni flusso collegato alla spia) applicazione degli aggiornamenti e messaggi Telegram
            "aggiornamento-compresso.yml": "Aggiornamento", "aggiornamento.yml": "Aggiornamento (patch)",
            "notifiche.yml": "Notifiche Telegram",
            "dati-cot.yml": "Dati COT"}                         # v9.150 archivio COT del sabato e del martedi
ORARI = "https://raw.githubusercontent.com/" + REPO + "/orari/pubblico/indice.json"
FEED_NOTIZIE = "https://raw.githubusercontent.com/" + REPO + "/anomalie/feed.json"      # v9.753 notizie dell'agente (feed.py), un giro ogni ora
SMART_MIN = 50           # v9.617 strumenti minimi con la Stagionalita' semplice (oggi 71 su 75)
ORE_ORARI = 54           # la stagionalita' oraria si ricalcola ogni notte (anche nel fine settimana)
# v9.805 i prezzi giornalieri presi dalla fonte ogni ora (yahoo/): la chiusura piu' lunga delle borse e' di 4-5 giorni (Pasqua, Natale). Il cacao e' rimasto
#   fermo 15 giorni, dal 18/12/2026, sotto la soglia di 14: con 7 giorni l'avviso sarebbe partito il 26/12
FERMO_PREZZI = 7
MARGINE_ARCHIVIO = 11    # giorni: i cambi della Fed escono una volta a settimana (fino a 11 giorni di distanza)
ETICHETTA = "sorveglianza"
CURSORE_OPP = "https://raw.githubusercontent.com/" + REPO + "/storico/segnali/opportunita.json"   # v9.173
ORE_OPPORTUNITA = 30
# v9.189 GRANDI INVESTITORI (miliardari.py, moduli 13F della SEC): il file si riscrive a ogni giro azioni (3 al giorno
# nei feriali) solo se la SEC risponde. Piu' vecchio di ORE_13F = la SEC non si legge piu'. Un investitore fermo al
# trimestre prima quando la scadenza di legge (45 giorni) e' passata da GIORNI_13F_MARGINE giorni = deposito non trovato.
MILIARDARI = "https://raw.githubusercontent.com/" + REPO + "/azioni/pubblico/miliardari.json"
MAG7 = "https://raw.githubusercontent.com/" + REPO + "/azioni/pubblico/mag7.json"   # v9.196
# v9.428 CONTI DELLE AZIONI (utili_az.py, fonte Nasdaq): file di 3 grandi aziende USA; fermi da piu' di ORE_CONTI ore
#   = anomalia (dall'08 al 16/12/2026 sono rimasti fermi senza che nessun controllo lo dicesse). Riparazione: giro USA
#   delle Azioni avviato in automatico, al massimo una volta ogni ORE_TRA_CONTI ore.
CONTI_AZ = "https://raw.githubusercontent.com/" + REPO + "/azioni/pubblico/utili/%s.json"
CONTI_CAMPIONE = ("AAPL", "MSFT", "JPM")
ORE_CONTI = 36
ORE_CONTI_LUNEDI = 76      # v9.671 venerdi' 22:10 UTC -> lunedi' 22:10 UTC (72 ore) piu' il margine del giro
ORE_TRA_CONTI = 6
ORE_13F = 96               # copre il fine settimana (venerdi' sera -> lunedi' mattina) con margine
GIORNI_13F_MARGINE = 3
CURSORE_TG = "https://raw.githubusercontent.com/" + REPO + "/storico/segnali/notificati.json"   # v9.13 riepilogo COT
ORE_COT = 5              # v9.13 ore dopo l'uscita ufficiale del COT prima di dire "non ancora nel sito"
ORE_RIEPILOGO = 12       # v9.13 ore dopo l'uscita del COT entro cui deve partire il riepilogo Telegram (di notte attende)
GIRI_REG = 72            # v9.13 giri tenuti nel registro anomalie (3 giorni, uno all'ora)
CHIUSE_REG = 40          # v9.13 anomalie chiuse tenute nel registro
UA = {"User-Agent": "cot-radar/sorveglianza"}


# --------------------------------------------------------------------------- regole (pure, testate)
# v9.166 giri programmati da sorvegliare: (nome, workflow, ora UTC, giorni 0=lunedi', area da passare, dato da guardare,
#   minuti PRIMA dell'orario da cui un giro vale: per le Azioni la chiusura delle borse dell'area (un giro partito prima
#   della chiusura non ha i prezzi di chiusura: Asia 08:00 UTC, Europa 16:35, USA 21:05), per gli Orari 12 ore)
PIANO = (("Azioni Asia", "azioni.yml", "10:35", (0, 1, 2, 3, 4), "asia", "asia", 155),
         ("Azioni Europa", "azioni.yml", "17:15", (0, 1, 2, 3, 4), "europa", "europa", 40),
         ("Azioni USA", "azioni.yml", "21:35", (0, 1, 2, 3, 4), "usa", "usa", 30),
         ("Orari", "orari.yml", "02:17", (0, 1, 2, 3, 4, 5, 6), None, "orari", 720))
ATTESA_GIRO = 3          # v9.523 (era 15) minuti dopo l'orario: se il giro non ha scritto i dati si avvia da qui.
#                          Storia dei giri 10-20/12/2026: GitHub avvia i giri programmati con 2-7 ore di ritardo OGNI
#                          giorno, quindi il vero orologio e' questo ciclo: non ha senso aspettare un quarto d'ora.
#                          (commento storico) minuti dopo l'orario: se il giro non ha scritto i dati si avvia da qui
#                          v9.200 (era 60): GitHub avvia i giri programmati con 1-4 ore di ritardo o li salta (registro
#                          03-04/12: Asia, Europa e USA riavviati 2-3 ore dopo). Ora il ciclo si sveglia apposta 15 minuti
#                          dopo ogni orario (prossimo_controllo) e, se il giro non e' partito, lo avvia subito.
ORE_GIRO_MANCATO = 3     # ore dopo l'orario: se i dati non ci sono ancora e' un'anomalia (email)
MIN_GRAF = 40            # v9.166 simboli minimi nei prezzi del grafico (giro live: ~51 su 55)
PONTE = "https://cwwmqujccwzmqougtedh.supabase.co/functions/v1/prezzi-ws"
GIORNI_PORT = 2          # v9.159 giorni di borsa senza prezzi nei portafogli prima dell'anomalia


def giorni_borsa_persi(adesso, al):
    """v9.159 giorni dal lunedi' al venerdi' dopo 'al' (AAAA-MM-GG) fino a IERI compreso: il prezzo di chiusura di oggi
    arriva solo a sera, quindi oggi non conta. Venerdi' -> lunedi' = 0."""
    try:
        d = datetime.strptime(str(al)[:10], "%Y-%m-%d").date()
    except ValueError:
        return 0
    ieri, n = adesso.date() - timedelta(days=1), 0
    while d < ieri:
        d += timedelta(days=1)
        if d.weekday() < 5:
            n += 1
    return n


# v9.671 (Registro anomalie del 28/12/2026) FESTE FISSE in cui le borse europee e USA sono chiuse (mese, giorno): a
#   Natale 2026 "Candele giornaliere di FTSEMIB.INDX ferme al 23/12" e "Candele orarie ferme da 5 giorni" erano falsi
#   allarmi (24 e 25 chiuse, poi il fine settimana: 5 giorni di calendario ma nessun giorno di borsa perso).
FESTE_FISSE = ((12, 24), (12, 25), (12, 26), (12, 31), (1, 1))


def salti_orari(orari, adesso):
    """v9.801 (Ya, 01/01/2027: "salto tra ore della stessa seduta oltre 5 volte il normale = anomalia") frasi sugli indici le cui ore hanno ancora un salto
    dopo la ricostruzione (orari.ora_tronca) e sulle ore piatte in piu' di 2 giorni su 10 nell'ultimo mese (orari.ultimo_mese_piatto). Solo gli ultimi due mesi: un mese vecchio non si puo' piu' aggiustare e l'avviso resterebbe aperto per sempre."""
    out, mesi = [], {adesso.strftime("%Y-%m"), (adesso.replace(day=1) - timedelta(days=1)).strftime("%Y-%m")}
    for sym, r in sorted((orari.get("salti") or {}).items()):
        b = [x for x in (r or {}).get("restano") or [] if len(x) == 4 and x[0] in mesi]
        if b:
            m, h, x, n = b[-1]
            out.append("Candele orarie di %s: salto di %s punti base dopo l'ora %s di New York (%s), di solito %s." % (sym, x, h, m, n))
        for h, n, t in ((r or {}).get("mese") or [])[:3]:
            out.append("Candele orarie di %s: l'ora delle %02d UTC e' piatta in %s giorni su %s nell'ultimo mese, mentre le ore vicine si muovono." % (sym, h, n, t))
    return out


def feriali_persi(oggi, ultimo):
    """v9.671 giorni dal lunedi' al venerdi', feste fisse escluse, DOPO 'ultimo' e fino a 'oggi' compreso (date).
    Serve da seconda condizione ai controlli "candele ferme": un dato fermo solo per feste e fine settimana non e' un guasto.
    DEBUG: python -c "from datetime import date; from cot_radar import sorveglianza as s; print(s.feriali_persi(date(2026,12,28), date(2026,12,23)))" -> 1"""
    n, d = 0, ultimo
    while d < oggi:
        d += timedelta(days=1)
        if d.weekday() < 5 and (d.month, d.day) not in FESTE_FISSE:
            n += 1
    return n


def soglia_ore(adesso, base):
    """Ore massime di "vecchiaia" accettate: base nei feriali, ORE_FINE_SETTIMANA da sabato a lunedi' alle 12 UTC."""
    wd = adesso.weekday()                      # 0 = lunedi'
    if wd >= 5 or (wd == 0 and adesso.hour < 12):
        return max(base, ORE_FINE_SETTIMANA)
    return base


def borsa_aperta(adesso, cal=None):
    """True se Xetra o Wall Street sono aperte da almeno 45 minuti (v7.25: con le festivita' del calendario, cosi'
    Natale o Thanksgiving non danno falsi allarmi sui prezzi live)."""
    from . import orari_borse as O
    prima = adesso - timedelta(minutes=45)
    return any(O.aperta(b, adesso, cal) and O.aperta(b, prima, cal) for b in ("XETRA", "US"))


def _ore(adesso, quando):
    return (adesso - quando).total_seconds() / 3600


def _roma(testo, formato):
    """v7.66 data e ora scritte in ORA ITALIANA (dalla v7.63 lo e' anche "creato" di stato.json; prima si leggeva
    come UTC e il sito sembrava 1-2 ore piu' fresco del vero) -> istante esatto, ora legale compresa."""
    from zoneinfo import ZoneInfo
    return datetime.strptime(testo, formato).replace(tzinfo=ZoneInfo("Europe/Rome"))


def archivio_fermo(adesso, archivio):
    """v7.66 serie dell'archivio FERME: [(file, ultima data)]. Una serie e' ferma se l'ultimo dato e' piu' vecchio di
    3 volte il suo passo tipico + MARGINE_ARCHIVIO giorni (giornaliera 14 giorni, settimanale 32, mensile ~100); i prezzi yahoo/ dopo FERMO_PREZZI giorni."""
    out = []
    for nome, v in sorted((archivio or {}).items()):
        try:
            ultimo, passo = datetime.strptime(v[0], "%Y-%m-%d").date(), max(1, int(v[1]))
        except (TypeError, ValueError, IndexError):
            continue
        limite = FERMO_PREZZI if nome.startswith("yahoo/") and passo == 1 else 3 * min(passo, 31) + MARGINE_ARCHIVIO
        if (adesso.date() - ultimo).days > limite:
            out.append((nome, v[0]))
    return out


def orari_cot(adesso, ultimo, tolleranza_ore=ORE_COT):
    """v9.13 calendario COT (calendario.weekly_schedule) calcolato all'istante `adesso` invece che all'ora del PC:
    data attesa, ritardo, ultima uscita reale (ora italiana)."""
    from . import calendario as C
    vero = C.utcnow
    C.utcnow = lambda: adesso.astimezone(timezone.utc).replace(tzinfo=None)
    try:
        return C.calendario_cot(ultimo, tolleranza_ore=tolleranza_ore)   # v9.483 due uscite a settimana
    finally:
        C.utcnow = vero


def _gm(iso):
    """2026-11-17 -> 17/11"""
    return iso[8:10] + "/" + iso[5:7]


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


def _senza_redirect(url):
    """(stato HTTP, Location, inizio del corpo) senza seguire i reindirizzamenti."""
    import urllib.error
    apri = urllib.request.build_opener(_NoRedirect)
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (EdgeValor sorveglianza)"})
    try:
        r = apri.open(req, timeout=30)
        return r.status, r.headers.get("Location") or "", r.read(20000).decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, e.headers.get("Location") or "", (e.read(20000) or b"").decode("utf-8", "replace")


def accesso_google(prova=None):
    """None se l'accesso con Google parte bene, altrimenti la frase del problema (per problemi()).
    prova(url) -> (stato, location, corpo): sostituibile nei test."""
    prova = prova or _senza_redirect
    try:
        st, loc, _ = prova(ACCEDI_GOOGLE)
        if st not in (301, 302, 303, 307) or "accounts.google.com" not in loc:
            return "Accesso con Google non parte: Supabase risponde %s invece di mandare a Google." % st
        st2, loc2, corpo = prova(loc)
    except Exception as e:                                          # rete giu': non e' un guasto dell'accesso
        print("controllo accesso Google non eseguito (%s)" % type(e).__name__)
        return None
    codici = ("redirect_uri_mismatch", "invalid_client", "deleted_client", "unauthorized_client", "disabled_client",
              "access_denied", "invalid_request")
    errore = next((c for c in codici if c in corpo or c in loc2), "")
    if st2 >= 400 or "/signin/oauth/error" in loc2 or errore:
        return ("Accesso con Google bloccato (Google: %s): nessuno puo' entrare con Google. Controlla in Google Cloud, "
                "client OAuth \"EdgeValor sito\", che tra gli URI di reindirizzamento ci sia %s."
                % (errore or "errore %s" % st2, CALLBACK_GOOGLE))
    return None


def ultimo_orario(adesso, hhmm, giorni):
    """v9.166 ultimo istante (UTC) dell'orario hh:mm di un giorno ammesso, entro gli ultimi 3 giorni; None se nessuno."""
    h, m = (int(x) for x in hhmm.split(":"))
    for d in range(3):
        t = (adesso - timedelta(days=d)).replace(hour=h, minute=m, second=0, microsecond=0)
        if t <= adesso and t.weekday() in giorni:
            return t
    return None


def giri_mancati(adesso, az_stato=None, orari=None):
    """v9.166 giri programmati che non hanno scritto i loro dati: [(nome, workflow, area, orario UTC, minuti passati)].
    az_stato = stato.json del ramo "azioni" (aree: {asia|europa|usa: {quando: ora italiana}}); orari = indice del ramo
    "orari" (agg: ora italiana). Si guarda solo da ATTESA_GIRO minuti a 20 ore dopo l'orario; dati illeggibili = niente
    (ci pensano i controlli di freschezza 2 e 7)."""
    out = []
    for nome, wf, hhmm, giorni, area, dato, prima in PIANO:
        t = ultimo_orario(adesso, hhmm, giorni)
        if t is None:
            continue
        minuti = (adesso - t).total_seconds() / 60
        if minuti < ATTESA_GIRO or minuti > 20 * 60:
            continue
        try:
            q = (orari or {})["agg"] if dato == "orari" else (az_stato or {})["aree"][dato]["quando"]
            ultimo = _roma(q[:16], "%Y-%m-%d %H:%M")
        except (TypeError, KeyError, ValueError):
            continue
        if ultimo < t - timedelta(minutes=prima):       # giro fatto prima della chiusura (o troppo vecchio) = mancato
            out.append((nome, wf, area, t, minuti))
    return out


# v9.523 OROLOGIO DEI GIRI (Ya, 20/12/2026: "tutto deve girare come un orologio svizzero"; "l'anomalia deve essere
#   una rarita'"). Storia vera dei giri (API di GitHub, 10-20/12): il Pattern doveva girare 12 volte al giorno ed e'
#   partito 4-5 volte a orari casuali; gli Orari 2 volte su 3; i prezzi live del lunedi' 14/12 sono ripartiti solo alle
#   10:34 UTC perche' GitHub non ha avviato le partenze della domenica sera e del mattino. Questo ciclo invece si
#   sveglia puntuale: ora avvia LUI i giri all'orario, e gli orari di GitHub restano come riserva.
#   (nome, workflow, ora UTC, giorni 0=lunedi'). Un giro si avvia solo se dopo l'orario non ne e' gia' partito uno e
#   se quel workflow non ha un giro in coda o in corso (per i prezzi live: il ciclo e' gia' acceso).
PIANO_AVVII = tuple(("Pattern", "pattern.yml", "%02d:08" % h, (0, 1, 2, 3, 4, 5, 6))
                    for h in (1, 2, 5, 6, 9, 10, 13, 14, 17, 18, 21, 22)) + (
    ("Prezzi live", "prezzi-live-continuo.yml", "22:41", (6, 0, 1, 2, 3)),
    ("Prezzi live", "prezzi-live-continuo.yml", "06:41", (0, 1, 2, 3, 4)),
    ("Controllo visivo", "controllo-visivo.yml", "05:41", (0, 1, 2, 3, 4, 5, 6)),
    ("Controllo visivo", "controllo-visivo.yml", "17:41", (0, 1, 2, 3, 4, 5, 6)),
    ("Sito", "sito.yml", "05:30", (0, 1, 2, 3, 4)),
    ("Sito", "sito.yml", "22:15", (0, 1, 2, 3, 4)))
MINUTI_AVVIO = 90        # un orario vale per 90 minuti: oltre non si avvia piu' (ci pensa l'orario dopo)
RILANCI_GIORNO = 2       # v9.523 rilanci automatici di un giro fallito, per workflow, nelle 24 ore (vedi ripara)


def ultimo_giro_creato(wf, token):
    """v9.523 istante (UTC) in cui e' stato creato l'ultimo giro del workflow, qualunque sia il suo stato; None se
    non si legge."""
    js = _prova(lambda: _json("https://api.github.com/repos/%s/actions/workflows/%s/runs?per_page=1" % (REPO, wf), token))
    try:
        return datetime.strptime(js["workflow_runs"][0]["created_at"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)
    except (TypeError, KeyError, IndexError, ValueError):
        return None


def avvii_all_orario(adesso, mem, token, chiama=None, in_corso=None, ultimo=None, piano=None):
    """v9.523 avvia i giri di PIANO_AVVII il cui orario e' passato da ATTESA_GIRO..MINUTI_AVVIO minuti e che GitHub
    non ha ancora avviato. mem = memoria (chiave "avvio_<nome>_<data>_<ora>": un orario si guarda una volta sola).
    -> elenco di frasi "<nome>: avviato all'orario (hh:mm UTC)." (funzionamento normale, NON riparazioni).
    DEBUG: registro del workflow Sorveglianza, righe "orologio: ..."."""
    chiama, in_corso, ultimo = chiama or _api, in_corso or attivi, ultimo or ultimo_giro_creato
    fatte, ora, usati = [], adesso.strftime("%Y-%m-%dT%H:%M:%SZ"), set()
    for nome, wf, hhmm, giorni in (piano if piano is not None else PIANO_AVVII):
        t = ultimo_orario(adesso, hhmm, giorni)
        if t is None or not token:
            continue
        minuti = (adesso - t).total_seconds() / 60
        k = "avvio_%s_%s" % (nome.replace(" ", "_"), t.strftime("%Y-%m-%d_%H%M"))
        if minuti < ATTESA_GIRO or minuti > MINUTI_AVVIO or k in mem or wf in usati:
            continue
        usati.add(wf)                                   # al massimo un avvio per workflow a controllo
        creato = ultimo(wf, token)
        if creato is not None and creato >= t - timedelta(minutes=2):
            print("orologio: %s delle %s gia' partito (GitHub o un altro avvio)" % (nome, hhmm))
            mem[k] = ora
            continue
        if in_corso(wf, token):
            print("orologio: %s delle %s non serve, un giro e' gia' in coda o in corso" % (nome, hhmm))
            mem[k] = ora
            continue
        if chiama("https://api.github.com/repos/%s/actions/workflows/%s/dispatches" % (REPO, wf), token, {"ref": "main"}):
            mem[k] = ora
            print("orologio: %s delle %s avviato" % (nome, hhmm))
            fatte.append("%s: avviato all'orario (%s UTC)." % (nome, hhmm))
        else:
            print("orologio: %s delle %s NON avviato (GitHub ha rifiutato la richiesta)" % (nome, hhmm))
    return fatte


def prossimo_controllo(adesso, passo=3600):
    """v9.200 secondi da aspettare prima del prossimo controllo: di norma un'ora, ma se prima arriva un orario del PIANO
    ci si sveglia ATTESA_GIRO + 2 minuti dopo quell'orario (cosi' un giro non partito si avvia entro un quarto d'ora).
    Mai meno di 5 minuti. Il ciclo di sorveglianza.yml legge il numero dal file PROSSIMO_FILE."""
    meglio = passo
    for _nome, _wf, hhmm, giorni in [x[:4] for x in PIANO] + list(PIANO_AVVII):   # v9.523 anche gli orari dell'orologio
        h, m = (int(x) for x in hhmm.split(":"))
        for d in range(2):
            t = (adesso + timedelta(days=d)).replace(hour=h, minute=m, second=0, microsecond=0) + timedelta(minutes=ATTESA_GIRO + 2)
            sec = (t - adesso).total_seconds()
            if t.weekday() in giorni and 300 <= sec < meglio:
                meglio = sec
    return int(meglio)


def ponte_tempo_reale(prova=None):
    """v9.166 controllo del ponte Supabase prezzi-ws (GET senza WebSocket: {ok, chiave}). None = funziona."""
    try:
        js = prova() if prova else _json(PONTE)
    except Exception as e:
        return "Tempo reale: il ponte prezzi-ws non risponde (%s)." % type(e).__name__
    if not (js or {}).get("ok"):
        return "Tempo reale: il ponte prezzi-ws risponde con un errore."
    if not js.get("chiave"):
        return "Tempo reale: manca la chiave EODHD nei Secrets delle Edge Functions."
    return None


REGISTRATORE = "https://cwwmqujccwzmqougtedh.supabase.co/functions/v1/registra-ore?stato=1"
MINUTI_REGISTRATORE = 15


def registratore_ore(adesso, prova=None):
    """v9.231 (Ya, 05/12/2026: candela H4 di Bitcoin diversa da TradingView) registra-ore salva il prezzo ogni 2 minuti,
    7 giorni su 7: senza, le ore del fine settimana mancano e le candele a 1 e 4 ore partono dal prezzo sbagliato.
    {ultima} = ora dell'ultimo prezzo di Bitcoin registrato. None = funziona; altrimenti la frase dell'anomalia."""
    try:
        js = prova() if prova else _json(REGISTRATORE)
    except Exception as e:
        return "Candele orarie: il registratore dei prezzi (registra-ore) non risponde (%s)." % type(e).__name__
    ult = (js or {}).get("ultima")
    if not ult:
        return "Candele orarie: nessun prezzo registrato nelle ultime 24 ore (registra-ore fermo)."
    try:
        t = datetime.fromisoformat(str(ult).replace("Z", "+00:00"))
    except ValueError:
        return "Candele orarie: ora dell'ultimo prezzo registrato non leggibile."
    minuti = (adesso - t).total_seconds() / 60
    if minuti > MINUTI_REGISTRATORE:
        return ("Candele orarie: il registratore dei prezzi e' fermo da %d minuti (ultimo prezzo di Bitcoin %s UTC). "
                "Le candele a 1 e 4 ore restano senza le ore recenti." % (minuti, t.strftime("%d/%m %H:%M")))
    return None


AVVISI_AZIONI = "https://cwwmqujccwzmqougtedh.supabase.co/functions/v1/allerte-mercato?prova=1"


def avvisi_azioni(prova=None):
    """v9.725 (31/12/2026) gli avvisi sulla watchlist (Forza, acquisti di gruppo, grossi investitori) leggono davvero i dati? La funzione risponde con quanti
    titoli e fondi ha letto, senza mandare niente. Prima leggeva file spostati e nessuno se ne accorgeva. None = funziona."""
    try:
        js = prova() if prova else _json(AVVISI_AZIONI)
    except Exception as e:
        return "Avvisi azioni: la funzione allerte-mercato non legge i dati delle azioni (%s)." % type(e).__name__
    vuoti = [n for k, n in (("forza", "Forza"), ("investitori", "grossi investitori")) if not (js or {}).get(k)]
    return "Avvisi azioni: nessun dato letto per %s, quegli avvisi non partono." % " e ".join(vuoti) if vuoti else None


AVVISI_OPP = "https://cwwmqujccwzmqougtedh.supabase.co/functions/v1/opportunita?stato=1"


def avvisi_opportunita(prova=None):
    """v9.799 gli avvisi della card Opportunita' leggono i livelli del giorno? Il 1/1/2027 la copia che leggevano era stata cifrata e la
    funzione taceva senza errori. La risposta dice solo la data dei livelli e quanti sono. None = funziona."""
    try:
        js = prova() if prova else _json(AVVISI_OPP)
    except Exception as e:
        return "Avvisi Opportunità: la funzione opportunita non risponde (%s)." % type(e).__name__
    return None if (js or {}).get("ok") else "Avvisi Opportunità: i livelli del giorno non si leggono, quegli avvisi non partono."


# v9.241 CANDELE GIORNALIERE DEL GRAFICO (ramo orari, pubblico/d1): controllo di Ya del 05/12/2026 dopo la candela
#   di Bitcoin "di lunedi'" vista il sabato. Un mercato per tipo: cripto (tutti i giorni di calendario UTC), forex e
#   azioni USA (giorni di borsa). Anomalia se: una data e' nel futuro, mancano giorni recenti, il file e' fermo.
D1 = "https://raw.githubusercontent.com/" + REPO + "/orari/pubblico/d1/%s.json"
D1_CONTROLLO = (("BTC-USD.CC", "cripto"), ("EURUSD.FOREX", "forex"), ("SPY.US", "usa"),
                # v9.438 (pulizia dei prezzi del 17/12/2026) i casi trovati fermi o sbagliati: FTSE MIB e FTSE 100 (riserva
                #   Yahoo), tassi Fed Funds e SOFR (riserva Fed di New York), un ETF frazionato (XLK, 2 per 1 il 05/12/2025)
                ("FTSEMIB.INDX", "usa"), ("FTSE.INDX", "usa"), ("DFF.FRED", "tassi"), ("SOFR.FRED", "tassi"), ("XLK.US", "usa"))


def candele_d1(adesso, leggi=None):
    """Frasi delle anomalie delle candele giornaliere ([] = tutto regolare). leggi(sym) -> {"d": [[giorno, o, h, l, c]]}."""
    leggi = leggi or (lambda s: _json(D1 % s + "?t=%d" % adesso.timestamp()))
    from zoneinfo import ZoneInfo
    out, oggi = [], adesso.date()
    ny = (adesso.astimezone(ZoneInfo("America/New_York")) + timedelta(hours=7)).date()   # giorno di borsa del forex
    for sym, tipo in D1_CONTROLLO:
        try:
            righe = (leggi(sym) or {}).get("d") or []
            giorni = sorted({date.fromisoformat(r[0]) for r in righe})
        except Exception as e:                          # noqa: BLE001
            out.append("Candele giornaliere di %s non lette (%s)." % (sym, type(e).__name__))
            continue
        if not giorni:
            out.append("Candele giornaliere di %s: file vuoto." % sym)
            continue
        limite = ny if tipo == "forex" else oggi
        futuri = [g for g in giorni if g > limite]
        if futuri:
            out.append("Candele giornaliere di %s: candela con data nel futuro (%s)." % (sym, futuri[0].strftime("%d/%m")))
        if tipo == "cripto":
            manca = [oggi - timedelta(days=i) for i in range(2, 9) if oggi - timedelta(days=i) not in giorni]
            if manca:
                out.append("Candele giornaliere di %s: mancano %d giorni dell'ultima settimana (%s)."
                           % (sym, len(manca), ", ".join(g.strftime("%d/%m") for g in manca[:3])))
        elif (oggi - giorni[-1]).days > (6 if tipo == "tassi" else 4) and feriali_persi(oggi, giorni[-1]) > 2:
            # tassi: escono con 1-2 giorni di ritardo. v9.671 e almeno 3 giorni di borsa persi (feste escluse)
            out.append("Candele giornaliere di %s ferme al %s." % (sym, giorni[-1].strftime("%d/%m")))
        # v9.438 frazionamento non rettificato: il grafico mostrerebbe un crollo o un balzo mai avvenuti
        if sym.endswith(".US"):
            from .stagionalita_orari import frazionamenti
            for g, k in frazionamenti(righe):
                out.append("Candele giornaliere di %s: frazionamento del %s non rettificato (prezzo diviso per %g in un giorno)."
                           % (sym, g, k))
    return out


def problemi(adesso, stato=None, indice=None, live=None, giri=None, cal=None, eventi=None, archivio=None, orari=None,
             cursore=None, accesso=None, az_stato=None, ponte=None, opp=None, gi=None, m7=None, conti=None):
    """Lista di frasi (in italiano) con cio' che non va. Vuota = tutto regolare.
    stato = stato.json del sito; indice = azioni/indice.json; live = live.json; giri = {nome: (conclusione, url)};
    cursore = notificati.json (v9.13, riepilogo COT su Telegram)."""
    out = []
    # 16) v9.189 grandi investitori (13F SEC): None = controllo non richiesto (test); {} = file non letto
    if gi is not None:
        out += problemi_13f(adesso, gi)
    # 17) v9.196 Magnifiche 7 (mag7.py): stesso schema, None = non richiesto
    if m7 is not None:
        out += problemi_mag7(adesso, m7)
    # 18) v9.428 conti delle azioni (esiti e prossime date): None = non richiesto
    if conti is not None:
        out += problemi_conti(adesso, conti)
    # 15) v9.173 messaggi Telegram "Opportunita'" (opportunita.py): il cursore registra l'ultimo giro riuscito
    # v9.493 Telegram spento (config.TELEGRAM_SPENTO, canale gestito da Ya a mano): niente controllo di Opportunita'
    if isinstance(opp, dict) and opp.get("ultimo_giro") and not _telegram_spento():
        try:
            ultimo = datetime.strptime(opp["ultimo_giro"], "%Y-%m-%dT%H:%MZ").replace(tzinfo=timezone.utc)
            if (adesso - ultimo).total_seconds() > ORE_OPPORTUNITA * 3600:
                out.append("Opportunità Telegram: nessun giro riuscito da %d ore (candele crypto in ritardo o workflow "
                           "fermo)" % ((adesso - ultimo).total_seconds() // 3600))
        except (TypeError, ValueError):
            pass
    # 0) v9.35 accesso con Google (frase gia' pronta da accesso_google(); None = funziona)
    if accesso:
        out.append(accesso)
    # 1) sito
    try:
        creato = _roma(stato["creato"], "%Y-%m-%d %H:%M:%S")
        h = _ore(adesso, creato)
        if h > soglia_ore(adesso, ORE_SITO):
            out.append("Sito non aggiornato da %d ore (ultima pubblicazione %s ora italiana)." % (h, stato["creato"][:16]))
        if stato.get("esito") in ("errori", "critico", "parziale"):   # v7.66 in pubblico gli errori sono "parziale"
            out.append("Ultimo aggiornamento del sito con esito \"%s\"." % stato["esito"])
    except (TypeError, KeyError, ValueError):
        out.append("stato.json del sito non leggibile: il sito potrebbe essere giu'.")
    # 8) v9.13 fonti non raggiunte nell'ultimo aggiornamento ("fred_riserva" = serie prese da fonti di riserva: va bene)
    for k, v in sorted(((stato or {}).get("fonti") or {}).items()):
        # v9.52 (Ya, 26/11/2026: "anomalie infinite"): "parziale" = qualche serie non arrivata in UN giro (FRED ha spesso
        #   singhiozzi di pochi minuti) e gia' al giro dopo torna "online". Non e' un guasto: niente mail. Se una serie
        #   resta davvero ferma lo segnala il controllo 6 (archivio: serie ferme), con il nome della serie.
        #   Restano anomalia "cache" / "assente" / "manutenzione" (fonte giu' del tutto).
        if k != "fred_riserva" and v not in ("online", "parziale"):
            # v9.500 COT in copia ma gia' l'ultimo report uscito (la CFTC era giu' solo per un giro): non e' un'anomalia
            if k == "cot" and v == "cache":
                from . import paracadute
                if paracadute._cot_completo((stato or {}).get("cot_ultimo")):
                    continue
            out.append("Fonte %s non raggiunta nell'ultimo aggiornamento: in uso i dati salvati (%s)." % (k.upper(), v))
    # 11) v9.159 PORTAFOGLI (Ya, 02/12/2026: "ci tengo al portafoglio, tutto collegato alla spia"): prezzi fermi o scheda
    #   di riserva. Il sito puo' ricostruirsi "ok" con i prezzi dei portafogli fermi: qui si guarda la data vera.
    if (stato or {}).get("port_riserva"):
        out.append("Portafogli: calcolo non riuscito, online l'ultima scheda salvata con l'avviso di manutenzione.")
    pal = (stato or {}).get("port_al")
    if pal:
        g = giorni_borsa_persi(adesso, pal)
        if g > GIORNI_PORT:
            out.append("Portafogli: prezzi fermi al %s (%d giorni di borsa senza aggiornamento)." % (pal, g))
    # 18) v9.281 CARD OPPORTUNITA' della Dashboard (ritracciamenti.py): prezzi degli ETF fermi, ETF senza prezzi,
    #   vantaggio statistico "in verifica" (registro reale o ultimi 12 mesi sotto i criteri dello studio).
    ritr = (stato or {}).get("ritr")
    if isinstance(ritr, dict):
        if ritr.get("al"):
            g = giorni_borsa_persi(adesso, ritr["al"])
            if g > GIORNI_PORT:
                out.append("Opportunità: prezzi degli ETF fermi al %s (%d giorni di borsa senza aggiornamento)." % (ritr["al"], g))
        if ritr.get("mancanti"):
            out.append("Opportunità: prezzi assenti per %s." % ", ".join(ritr["mancanti"]))
        if ritr.get("stato") == "verifica":
            out.append("Opportunità: vantaggio statistico in verifica (registro reale o ultimi 12 mesi sotto i criteri "
                       "dello studio): controllare prima di continuare a mostrarla.")
    # 19) v9.286 SCHEDA COSTO DELLA VITA: carburanti MASE fermi da piu' di 12 giorni (escono ogni settimana),
    #   indici delle bollette o gas europeo fermi da piu' di 3 mesi (escono ogni mese, con circa 1 mese di ritardo).
    cv = (stato or {}).get("cv")
    if isinstance(cv, dict):
        try:
            g = (adesso.date() - date.fromisoformat(cv["carb"])).days
            if g > 12:
                out.append("Costo della vita: prezzi dei carburanti fermi al %s (%d giorni)." % (cv["carb"], g))
        except (KeyError, TypeError, ValueError):
            out.append("Costo della vita: data dei carburanti assente.")
        #   v9.306 bollettino carburanti UE (settimanale, esce di lunedi' con qualche giorno di ritardo): fermo da 16 giorni
        if "ue" in cv:
            try:
                g = (adesso.date() - date.fromisoformat(cv["ue"])).days
                if g > 16:
                    out.append("Costo della vita: carburanti in Europa fermi al %s (%d giorni)." % (cv["ue"], g))
            except (TypeError, ValueError):
                out.append("Costo della vita: carburanti in Europa assenti (bollettino UE non letto).")
        #   v9.294 anche i tassi dei mutui (BCE, mensili con circa 5 settimane di ritardo)
        if cv.get("pa_n") is not None and cv["pa_n"] < 20:          # v9.297 meno di 20 paesi su 29: Eurostat incompleto
            out.append("Costo della vita: potere d'acquisto per paese con solo %d paesi su 29." % cv["pa_n"])
        for k, nome in (("luce", "indici delle bollette"), ("gas_eu", "prezzo del gas europeo"), ("mutuo", "tassi dei mutui"),
                        ("pa_it", "prezzi per paese (Eurostat)")):
            m = cv.get(k)
            if m and (adesso.year * 12 + adesso.month) - (int(m[:4]) * 12 + int(m[5:7])) > 3:
                out.append("Costo della vita: %s fermi a %s." % (nome, m))
    # 20) v9.398 SCHEDA ON-CHAIN (onchain.py): anomalie dei dati (salti, MVRV fuori scala), dati fermi, pagina rimasta
    #   sull'ultimo calcolo valido. Il dato esce con un giorno di ritardo: fermo = piu' di 4 giorni.
    oc = (stato or {}).get("oc")
    if isinstance(oc, dict):
        for m in oc.get("anom") or []:
            out.append("On-chain: %s." % m)
        if oc.get("vecchio"):
            out.append("On-chain: nuovo calcolo non riuscito, online l'ultimo valido (dati del %s)." % (oc.get("al") or "?"))
        try:
            g = (adesso.date() - date.fromisoformat(oc["al"])).days
            if g > 4 and not any("fermi" in m for m in oc.get("anom") or []):
                out.append("On-chain: dati fermi al %s (%d giorni)." % (oc["al"], g))
        except (KeyError, TypeError, ValueError):
            pass
    # 9-10) v9.13 COT: report uscito ma non nel sito; riepilogo settimanale su Telegram non partito
    ultimo = (stato or {}).get("cot_ultimo")
    if ultimo:
        try:
            c = orari_cot(adesso, ultimo)
            if c["late"]:
                out.append("Report COT del %s (uscito %s) non ancora nel sito: ultimo dato del %s."
                           % (_gm(c["expected"]), c["last_pub"].strftime("%d/%m %H:%M"), _gm(ultimo)))
            elif cursore is not None and not _telegram_spento():   # v9.493 riepilogo su Telegram spento
                from zoneinfo import ZoneInfo
                ora_it = adesso.astimezone(ZoneInfo("Europe/Rome")).replace(tzinfo=None)
                inviato = (cursore or {}).get("riepilogo_cot") or ""
                if inviato < ultimo and _ore(ora_it, c["last_pub"]) > ORE_RIEPILOGO:
                    out.append("Riepilogo COT del %s non inviato su Telegram (ultimo inviato: %s)."
                               % (_gm(ultimo), _gm(inviato) if inviato else "nessuno"))
        except (TypeError, ValueError, KeyError):
            out.append("Data dell'ultimo COT nel sito non leggibile (%s)." % ultimo)
    # 2) Azionario (ora italiana: si confronta con un margine di 2 ore, il fuso non conta a queste soglie)
    try:
        gen = _roma(indice["generato"], "%Y-%m-%d %H:%M")
        h = _ore(adesso, gen)
        if h > soglia_ore(adesso, ORE_AZIONI) + 2:
            out.append("Azionario non aggiornato da %d ore (ultimo giro %s ora italiana)." % (h, indice["generato"]))
        if indice.get("anomalia"):
            out.append("Azionario in anomalia (codice %s)." % (indice["anomalia"] or {}).get("codice", "?"))
    except (TypeError, KeyError, ValueError):
        out.append("azioni/indice.json non leggibile.")
    # 3) prezzi live (solo a borsa aperta)
    if borsa_aperta(adesso, cal):
        try:
            m = (adesso.timestamp() - float(live["quando"])) / 60
            if m > MIN_LIVE:
                out.append("Prezzi live fermi da %d minuti a borsa aperta." % m)
            # 13) v9.166 prezzi del grafico (giro fresco ma con pochi simboli = richiesta EODHD rotta a meta')
            elif "graf" in live and len(live.get("graf") or {}) < MIN_GRAF:
                out.append("Prezzi del grafico: solo %d simboli nel giro live (attesi almeno %d)."
                           % (len(live.get("graf") or {}), MIN_GRAF))
        except (TypeError, KeyError, ValueError):
            out.append("live.json non leggibile a borsa aperta.")
    # 12) v9.166 giri programmati non partiti: anomalia solo dopo ORE_GIRO_MANCATO ore (prima li avvia la riparazione)
    for nome, wf, area_g, t, minuti in giri_mancati(adesso, az_stato, orari):
        if minuti >= ORE_GIRO_MANCATO * 60:
            out.append("Giro \"%s\" delle %s UTC non fatto: GitHub non l'ha avviato e il riavvio non ha scritto i dati."
                       % (nome, t.strftime("%H:%M")))
    # 14) v9.166 ponte del tempo reale (frase gia' pronta da ponte_tempo_reale(); None = funziona)
    if ponte:
        out.append(ponte)
    # 4) workflow
    for nome, g in sorted((giri or {}).items()):
        concl, url, passo = (tuple(g) + (None, None, None))[:3]          # v9.31 terzo valore: passo fallito
        if concl in ("failure", "timed_out", "startup_failure"):
            out.append("Ultimo giro \"%s\" fallito%s: %s" % (nome, " al passo \"%s\"" % passo if passo else "", url))
    # 6) v7.66 archivio storico: serie che nessun giro aggiorna piu'
    fermi = archivio_fermo(adesso, archivio)
    if fermi:
        out.append("Archivio: %d serie ferme: %s." % (len(fermi), ", ".join("%s (ultimo dato %s)" % f for f in fermi[:12])
                                                      + (" e altre" if len(fermi) > 12 else "")))
    # 7) v7.66 stagionalita' oraria (ramo "orari"): ricalcolo notturno
    if orari is not None:
        try:
            h = _ore(adesso, _roma(orari["agg"], "%Y-%m-%d %H:%M"))
            if h > ORE_ORARI:
                out.append("Stagionalita' oraria non ricalcolata da %d ore (ultimo calcolo %s ora italiana)." % (h, orari["agg"]))
        except (TypeError, KeyError, ValueError):
            out.append("Indice della stagionalita' oraria non leggibile.")
        # v9.617 STAGIONALITA' SEMPLICE: scritta dallo stesso giro, una volta al giorno. Se l'indice la dichiara
        #   (chiave "smart": assente finche' il primo giro nuovo non e' passato) deve coprire almeno SMART_MIN strumenti.
        try:
            sm = orari.get("smart")
            if isinstance(sm, dict) and int(sm.get("n", 0)) < SMART_MIN:
                out.append("Stagionalita' semplice calcolata solo per %d strumenti (attesi almeno %d): controllare il giro Orari."
                           % (int(sm.get("n", 0)), SMART_MIN))
        except (TypeError, ValueError):
            out.append("Stagionalita' semplice: conteggio non leggibile nell'indice.")
        # v9.157 STIME FMP: se il file esiste (chiave inserita) deve essere di al massimo 3 giorni
        #   (main mette in orari["_stime"] il file letto dal ramo "orari"; None = chiave non ancora inserita)
        try:
            st = orari.get("_stime")
            if isinstance(st, dict) and st.get("agg"):
                h = _ore(adesso, datetime.strptime(st["agg"], "%Y-%m-%dT%H:%MZ").replace(tzinfo=timezone.utc))
                if h > 72:
                    out.append("Stime delle notizie (FMP) non aggiornate da %d ore." % h)
        except (TypeError, ValueError, KeyError):
            pass
        # v9.148 CANDELE ORARIE FERME (Ya, 02/12: "dove manca un collegamento alla spia di anomalia, collegalo"): un
        #   simbolo ancora vivo (ultima candela negli ultimi 60 giorni) ma fermo da 5 giorni o piu' = download rotto
        #   (i 23 ETF USA del 02/12 erano fermi di 1 giorno per un ritardo di EODHD: sotto la soglia, si riprendono da soli).
        try:
            oggi = adesso.date()
            fermi_h = sorted(x["s"] for x in orari.get("simboli") or []
                             if x.get("al") and 5 <= (oggi - datetime.strptime(x["al"][:10], "%Y-%m-%d").date()).days <= 60
                             and feriali_persi(oggi, datetime.strptime(x["al"][:10], "%Y-%m-%d").date()) > 2)   # v9.671
            if fermi_h:
                out.append("Candele orarie ferme da 5 giorni o piu': %s." % ", ".join(fermi_h[:12])
                           + (" e altre" if len(fermi_h) > 12 else ""))
        except (TypeError, KeyError, ValueError, AttributeError):
            pass
        out += salti_orari(orari, adesso)
    # 5) v9.39 i titoli TOLTI DALLA BORSA non sono piu' un'anomalia: il terminale li gestisce gia' da solo (etichetta
    #    "tolto dalla borsa", fuori da vetrina, titoli in sconto e portafogli). Finiscono tra le "Riparate da sole"
    #    (eventi_automatici) e Claude li toglie dall'elenco nel suo controllo del registro. Restano anomalia i PREZZI
    #    FERMI, che possono essere un guasto dei dati.
    ev = eventi or {}
    dl = sorted(ev.get("delistati") or {})
    fe = sorted(set(ev.get("fermi") or {}) - set(dl))
    if fe:
        out.append("Prezzi fermi da oltre una settimana (sospesi o delistati?): %s."
                   % ", ".join("%s dal %s" % (t, ev["fermi"][t]) for t in fe))
    return out


def eventi_automatici(eventi):
    """v9.39 eventi del mercato gestiti in automatico (non anomalie): frasi per le "Riparate da sole" del registro."""
    ev = eventi or {}
    return ["%s (%s) tolto dalla borsa: escluso in automatico da vetrina, titoli in sconto e portafogli."
            % (t, (ev["delistati"][t] or {}).get("nome") or "?") for t in sorted(ev.get("delistati") or {})]


# --------------------------------------------------------------------------- registro anomalie (v9.13)
AREE = (("Sito", ("Sito ", "stato.json", "Ultimo aggiornamento del sito")), ("Fonti", ("Fonte ",)),
        ("COT", ("Report COT", "Data dell'ultimo COT")), ("Telegram", ("Riepilogo COT", "Opportunità Telegram")),
        ("Azionario", ("Azionario", "Avvisi azioni:", "azioni/indice", "Titoli tolti", "Prezzi fermi da")),
        ("Prezzi live", ("Prezzi live", "live.json")), ("Workflow", ("Ultimo giro",)), ("Archivio", ("Archivio",)),
        ("Stagionalità", ("Stagionalita'", "Indice della stagionalita'")), ("Accesso", ("Accesso con Google",)),
        ("Terminale", ("Terminale: ",)), ("Portafogli", ("Portafogli:",)),
        ("Giri programmati", ("Giro \"",)), ("Tempo reale", ("Tempo reale:", "Prezzi del grafico:")),
        ("Grandi investitori", ("Grandi investitori:",)), ("Magnifiche 7", ("Magnifiche 7:",)),
        ("Opportunità", ("Opportunità:",)),                                     # v9.281 card della Dashboard
        ("Costo della vita", ("Costo della vita:",)),                           # v9.286 scheda della pagina Mercati
        ("On-chain", ("On-chain:",)))                                           # v9.398 ciclo on-chain di Bitcoin


# v9.56 ERRORI DEL TERMINALE (Ya: "collega sempre al log di anomalie"): ogni volta che una sezione si rompe per un
# visitatore la pagina lo segnala (public.segnala_errore). Diventa un'anomalia solo se si ripete: un errore isolato
# (rete del visitatore, estensione del browser) non fa partire email.
SOGLIA_ERRORI = 3          # volte nelle ultime 2 ore, per sezione
# v9.702 la scatola nera dell'agente (51_agente.js): un'app che si interrompe si segnala anche una volta sola
SUBITO_ERRORI = ("Agente: app interrotta", "Agente: schermo fermo")


def _stato_o_file(url, adesso):
    """v9.578 i file Premium del ramo azioni sono cifrati: la sorveglianza legge <nome>_stato.json (solo date e controlli);
    se manca (ramo non ancora riscritto) legge il file intero come prima."""
    t = "?t=%d" % adesso.timestamp()
    return _prova(lambda: _json(url.replace(".json", "_stato.json") + t)) or _prova(lambda: _json(url + t)) or {}


def problemi_13f(adesso, gi):
    """v9.189 frasi sui portafogli 13F: file non scritto da ORE_13F ore (SEC non letta) e investitori senza il 13F
    dell'ultimo trimestre chiuso quando la scadenza di legge e' passata. gi = pubblico/miliardari.json del ramo azioni."""
    if not isinstance(gi, dict) or not gi:
        return ["Grandi investitori: miliardari.json non leggibile."]
    out = []
    try:
        agg = datetime.strptime(gi["agg"], "%Y-%m-%d %H:%M").replace(tzinfo=timezone.utc)
        h = (adesso - agg).total_seconds() / 3600
        if h > ORE_13F:
            out.append("Grandi investitori: dati SEC non letti da %d ore (ultimo giro %s UTC)." % (h, gi["agg"]))
    except (KeyError, TypeError, ValueError):
        out.append("Grandi investitori: data dell'ultimo giro non leggibile.")
    # ultimo trimestre chiuso e sua scadenza (fine trimestre + 45 giorni + margine)
    from datetime import date, timedelta
    oggi = adesso.date()
    t = (oggi.month - 1) // 3                                       # trimestri interi gia' chiusi quest'anno
    fine = date(oggi.year, 3 * t, 1) if t else date(oggi.year - 1, 12, 1)
    fine = (fine.replace(day=28) + timedelta(days=4)).replace(day=1) - timedelta(days=1)   # ultimo giorno del mese
    if oggi > fine + timedelta(days=45 + GIORNI_13F_MARGINE):
        indietro = [s.get("chi", "?") for s in gi.get("investitori") or [] if (s.get("periodo") or "") < fine.isoformat()]
        if indietro:
            out.append("Grandi investitori: 13F del trimestre al %s non trovato per %s (scadenza SEC passata)."
                       % (fine.strftime("%d/%m/%Y"), ", ".join(indietro)))
    return out


def problemi_conti(adesso, conti):
    """v9.428 frasi sui conti delle azioni: conti = {ticker: pubblico/utili/<T>.json} di CONTI_CAMPIONE ({} = non letti).
    Vale l'aggiornamento piu' recente dei tre: se e' piu' vecchio di ORE_CONTI (fine settimana compreso) e' un'anomalia."""
    agg = []
    for v in (conti or {}).values():
        try:
            agg.append(datetime.fromisoformat(str(v.get("agg"))).astimezone(timezone.utc))
        except (AttributeError, TypeError, ValueError):
            pass
    if not agg:
        return ["Conti delle azioni fermi: file dei conti non leggibili."]
    h = (adesso - max(agg)).total_seconds() / 3600
    # v9.671 i conti li riscrive solo il giro USA della sera (dal lunedi' al venerdi'): dal venerdi' sera al lunedi' sera
    #   passano circa 72 ore. Con la soglia di prima ogni lunedi' dalle 12 UTC scattava l'anomalia e partiva un giro USA
    #   in piu' (28/12/2026, "fermi da 63 ore"). Sabato, domenica e lunedi' valgono ORE_CONTI_LUNEDI.
    soglia = max(ORE_CONTI, ORE_CONTI_LUNEDI) if adesso.weekday() in (5, 6, 0) else ORE_CONTI
    if h > soglia:
        return ["Conti delle azioni fermi da %d ore (ultimo aggiornamento %s UTC): esiti e prossime date non si aggiornano."
                % (h, max(agg).strftime("%d/%m %H:%M"))]
    return []


# v9.483 (Ya: "trova un modo per questo labirinto... anche se la fonte si chiamera' pinco pallino") sentinella generica
# dei dati fermi: non guarda la fonte (indirizzo, formato, nome) ma solo l'ultima data scritta nel file che il sito
# legge. Se una fonte cambia nome o indirizzo, il file smette di avanzare e arriva l'email al fondatore, qualunque
# sia la causa. Riga = (nome, indirizzo del file, come leggere la data, giorni massimi di calendario).
FRESCHEZZA = [
    ("Archivio COT completo (ramo dati-cot)", "https://raw.githubusercontent.com/" + REPO + "/dati-cot/manifest.json",
     lambda j: j["report"]["legacy_futures"]["al"], 14),        # report settimanale: 14 giorni coprono le feste
    ("Strategy: lettura delle dichiarazioni SEC", "https://raw.githubusercontent.com/" + REPO +
     "/azioni/pubblico/strategy_btc.json", lambda j: j["agg"], 4),
    ("Strategy: ultimo acquisto letto", "https://raw.githubusercontent.com/" + REPO +
     "/azioni/pubblico/strategy_btc.json", lambda j: j["p"][-1][0], 75),   # fermo oltre 75 giorni = lettura da rivedere
    # v9.486 calendario economico: "pub" = ultimo giro riuscito delle fonti pubbliche (settimana + valori usciti)
    ("Calendario economico (fonti pubbliche)", "https://raw.githubusercontent.com/" + REPO + "/storico/calendario_eco.json",
     lambda j: max(j["pub"], j.get("letto") or ""), 4),   # v9.732 "letto" = la fonte ha risposto, anche senza novita' (feste)
    # v9.503 (in fondo: gli indici delle righe precedenti restano uguali) Sharpe, Sortino e Calmar di Bitcoin: il calcolo gira ogni sera con l'area USA delle azioni
    ("Bitcoin: Sharpe, Sortino e Calmar", "https://raw.githubusercontent.com/" + REPO +
     "/azioni/pubblico/btc_rischio.json", lambda j: j["d"][-1][0], 4),
]


def problemi_freschezza(adesso, letti, tabella=None):
    """letti = {indirizzo: json o None}. Frase per ogni file illeggibile, senza data o con la data piu' vecchia del
    massimo consentito. Mai un'eccezione: un file strano diventa una frase, non un errore della sorveglianza."""
    out = []
    oggi = adesso.date() if hasattr(adesso, "date") else adesso
    for nome, url, data_di, giorni in (tabella or FRESCHEZZA):
        j = letti.get(url)
        if j is None:
            out.append("%s: file non leggibile." % nome)
            continue
        try:
            d = date.fromisoformat(str(data_di(j))[:10])
        except Exception:                                   # formato cambiato: lo si dice, non si cade
            out.append("%s: data non trovata nel file (formato cambiato?)." % nome)
            continue
        if (oggi - d).days > giorni:
            out.append("%s: dati fermi al %s (%d giorni, massimo %d)." % (nome, d.isoformat(), (oggi - d).days, giorni))
    return out


# v9.524 COPERTURA DELL'AZIONARIO (azioni.copertura -> azioni/pubblico/copertura.json, riscritto a ogni giro Azioni).
#   Quote minime sul numero dei titoli, prese dai valori del 20/12/2026 con un margine (descrizioni 100%, intraday 78%,
#   utili 73%, notizie 64%, dividendi 58%): sotto la quota = un modulo ha smesso di coprire una parte dell'elenco.
COPERTURA = "https://raw.githubusercontent.com/" + REPO + "/azioni/pubblico/copertura.json"
QUOTE_COPERTURA = (("descrizioni", "con la descrizione dell'azienda", 0.98), ("intraday", "con i prezzi intraday", 0.62),
                   ("utili", "con utili e prossime date", 0.58), ("notizie", "con le notizie", 0.50),
                   ("dividendi", "con i dividendi", 0.46))
GIORNI_COPERTURA = 5      # venerdi' sera -> lunedi' mattina con margine


def problemi_copertura(adesso, c):
    """v9.524 frasi sulla copertura dell'Azionario; c = copertura.json (None = non letto)."""
    if not isinstance(c, dict) or not c.get("titoli"):
        return ["Azionario: copertura dei dati non leggibile (copertura.json)."]
    out, n = [], int(c["titoli"])
    try:
        g = (adesso.date() - date.fromisoformat(str(c.get("agg"))[:10])).days
        if g > GIORNI_COPERTURA:
            out.append("Azionario: copertura dei dati non ricalcolata da %d giorni." % g)
    except ValueError:
        out.append("Azionario: data della copertura non leggibile.")
    for k, cosa, quota in QUOTE_COPERTURA:
        v = int(c.get(k) or 0)
        if v < quota * n:
            out.append("Azionario: solo %d titoli su %d %s (attesi almeno %d)." % (v, n, cosa, int(quota * n) + 1))
    altra = c.get("altra_societa") or []
    if altra:
        out.append("Azionario: descrizione di un'altra società per %s." % ", ".join(altra[:12]))
    return out


def problemi_mag7(adesso, m7):
    """v9.196 (Ya: "le Magnifiche 7 non devono mai andare in anomalia") frasi su pubblico/mag7.json del ramo azioni:
    file non leggibile, dati fermi (piu' di 1 giorno di borsa perso: oggi la chiusura arriva a sera), titoli mancanti
    o senza peso/prezzo, peso delle 7 fuori da un intervallo plausibile (dato di azioni sbagliato)."""
    if not isinstance(m7, dict) or not m7:
        return ["Magnifiche 7: mag7.json non leggibile."]
    out = []
    agg = m7.get("aggiornato") or ""
    persi = giorni_borsa_persi(adesso, agg) if agg else 99
    if persi > 1:                                                  # 1 = festivo USA tollerato
        out.append("Magnifiche 7: dati fermi al %s (%d giorni di borsa persi)." % (agg or "?", persi))
    tit = m7.get("titoli") or []
    ok = [t for t in tit if t.get("p") and t.get("w_sp") and t.get("w_ndx")]
    if len(ok) < 7:
        manca = sorted({"AAPL", "MSFT", "NVDA", "AMZN", "GOOGL", "META", "TSLA"} - {t.get("t") for t in ok})
        out.append("Magnifiche 7: dati incompleti per %s." % ", ".join(manca or ["?"]))
    ind = m7.get("indici") or {}
    for k, nome, lo, hi in (("sp500", "S&P 500", 15, 50), ("ndx", "Nasdaq-100", 30, 75)):
        p = (ind.get(k) or {}).get("peso7")
        if p is None or not lo <= p <= hi:
            out.append("Magnifiche 7: peso sull'indice %s non plausibile (%s%%)." % (nome, p))
    return out


# v9.661 (Registro anomalie del 27/12/2026) avvisi che NON sono guasti: la pagina li manda per tenere traccia, ma il
#   visitatore ha avuto i suoi dati. "Dati: usata la copia di riserva" = il servizio principale ha risposto "troppe
#   richieste" (HTTP 429) e il terminale ha letto dalla copia di riserva (web/js/01_base.js, v9.634). Prima finiva nel
#   conteggio rosso come "sezione non disponibile per i visitatori", che non era vero. Resta nel registro del giro.
RECUPERI = ("Dati: usata la copia di riserva",)


def problemi_terminale(errori, soglia=SOGLIA_ERRORI):
    """[{sezione, messaggio, n}] -> frasi per il registro (una per sezione, con l'errore piu' frequente)."""
    per = {}
    recuperi = 0
    for e in errori or []:
        if not isinstance(e, dict) or not e.get("sezione"):
            continue
        if str(e["sezione"]).startswith(RECUPERI):
            recuperi += int(e.get("n") or 0)
            continue
        x = per.setdefault(e["sezione"], {"n": 0, "msg": "", "max": 0})
        n = int(e.get("n") or 0)
        x["n"] += n
        if n > x["max"]:
            x["max"], x["msg"] = n, str(e.get("messaggio") or "")
    if recuperi:
        print("copia di riserva usata %d volte nelle ultime 2 ore (il visitatore ha avuto i dati: non e' un'anomalia)" % recuperi)
    return ["Terminale: sezione \"%s\" non disponibile per i visitatori (%d volte nelle ultime 2 ore): %s"
            % (sez, x["n"], x["msg"][:260 if sez.startswith(SUBITO_ERRORI) else 140] or "errore senza testo") for sez, x in sorted(per.items()) if x["n"] >= (1 if sez.startswith(SUBITO_ERRORI) else soglia)]


def area(testo):
    """Area del terminale a cui appartiene un problema (per il registro)."""
    for nome, inizi in AREE:
        if any(testo.startswith(i) for i in inizi):
            return nome
    return "Altro"


def chiave(testo):
    """Stessa anomalia anche se cambiano i numeri ("da 31 ore" -> "da 32 ore"): i numeri non contano."""
    import re
    return re.sub(r"\d+", "#", testo)


def aggiorna_registro(reg, prob, adesso):
    """Registro anomalie aggiornato con i problemi di questo giro (orari in ora italiana, "AAAA-MM-GG HH:MM").
    aperte = problemi ancora presenti (dal = prima volta visto); chiuse = risolti (al = primo giro regolare);
    giri = esito degli ultimi giri; ok_dal = da quando e' tutto regolare."""
    from zoneinfo import ZoneInfo
    ora = adesso.astimezone(ZoneInfo("Europe/Rome")).strftime("%Y-%m-%d %H:%M")
    reg = reg if isinstance(reg, dict) else {}
    prima = {a.get("k"): a for a in reg.get("aperte") or [] if isinstance(a, dict)}
    aperte = []
    for p in prob:
        k = chiave(p)
        a = prima.pop(k, None) or {"k": k, "area": area(p), "dal": ora}
        a.update(testo=p, visto=ora)
        aperte.append(a)
    chiuse = [dict(a, al=ora) for a in prima.values()] + [c for c in reg.get("chiuse") or [] if isinstance(c, dict)]
    giri = [{"t": ora, "n": len(prob)}] + [g for g in reg.get("giri") or [] if isinstance(g, dict)]
    ok_dal = None if prob else (reg.get("ok_dal") if reg.get("esito") == "ok" and reg.get("ok_dal") else ora)
    return {"v": 1, "agg": ora, "esito": "anomalie" if prob else "ok", "ok_dal": ok_dal,
            "aperte": aperte, "chiuse": chiuse[:CHIUSE_REG], "giri": giri[:GIRI_REG]}


def scrivi_registro(reg, cartella):
    os.makedirs(cartella, exist_ok=True)
    with open(os.path.join(cartella, "anomalie.json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump(reg, f, ensure_ascii=False, indent=1)
        f.write("\n")


def leggi_json(percorso):
    try:
        with open(percorso, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def testo_issue(prob, adesso):
    righe = "\n".join("- " + p for p in prob)
    return ("Controllo automatico del %s UTC.\n\n%s\n\nLa issue si chiude da sola quando tutto torna regolare."
            % (adesso.strftime("%Y-%m-%d %H:%M"), righe))


# --------------------------------------------------------------------------- rete
# v9.601 una lettura fallita una volta sola creava falsi allarmi "file non leggibile": si riprova dopo 3 e 10 secondi
ATTESE_LETTURA = (3, 10)


RAW_RAMI = "https://raw.githubusercontent.com/"
RISERVA_RAMI = "https://cdn.jsdelivr.net/gh/"


def _riserva(url):
    """Indirizzo della copia di riserva di un file dei rami orari, azioni, storico o dati-cot; None per tutto il resto."""
    if not url.startswith(RAW_RAMI):
        return None
    pezzi = url[len(RAW_RAMI):].split("?")[0].split("/", 3)       # utente / repo / ramo / percorso
    if len(pezzi) < 4 or pezzi[2] not in ("orari", "azioni", "storico", "dati-cot"):
        return None
    # v9.635 MAI dalla copia i file che dicono "cosa e' gia' stato inviato" (storico/segnali/: cursori di Telegram e delle
    #   opportunita'): la copia puo' essere indietro di ore, e un cursore vecchio farebbe credere "non inviato" (allarme
    #   falso e, peggio, un invio doppio se parte la riparazione). Per quelli resta solo il servizio principale.
    if pezzi[2] == "storico" and pezzi[3].startswith("segnali/"):
        return None
    return "%s%s/%s@%s/%s?r=%d" % (RISERVA_RAMI, pezzi[0], pezzi[1], pezzi[2], pezzi[3], int(time.time() // 3600))


def _json(url, token=None, metodo="GET", corpo=None):
    h = dict(UA)
    if token:
        h.update({"Authorization": "Bearer " + token, "Accept": "application/vnd.github+json"})
    dati = json.dumps(corpo).encode() if corpo is not None else None
    if dati:
        h["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=dati, headers=h, method=metodo)
    # v9.601 solo le LETTURE riprovano: una scrittura (issue, commento) ripetuta potrebbe uscire doppia
    attese = ATTESE_LETTURA if metodo == "GET" and dati is None else ()
    for giro in range(len(attese) + 1):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.load(r)
        except (OSError, http.client.HTTPException) as e:
            if giro >= len(attese) or not _passeggero(e, token):
                # v9.634 il servizio dei rami (raw.githubusercontent.com) ogni tanto non risponde per decine di secondi
                #   (26/12/2026: "Indice della stagionalita' oraria non leggibile", "Candele di SPY.US non lette", poi
                #   tornati da soli). Il terminale ora legge dalla copia di riserva (web/js/01_base.js): prima di dare
                #   l'allarme la sorveglianza prova la stessa copia. Se risponde, i dati ci sono: nessuna anomalia.
                #   Mai per il ramo "live" (la copia puo' essere indietro di ore: sembrerebbe un prezzo fermo).
                ris = _riserva(url) if metodo == "GET" and dati is None and not token else None
                if ris:
                    try:
                        with urllib.request.urlopen(urllib.request.Request(ris, headers=dict(UA)), timeout=30) as r2:
                            print("lettura dalla copia di riserva (il servizio principale non risponde): %s" % url.split("?")[0])
                            return json.load(r2)
                    except (OSError, http.client.HTTPException, ValueError):
                        pass
                raise                                         # errore vero o tentativi finiti: decide chi ha chiamato
            # nel registro solo l'indirizzo senza parametri, mai il token
            print("lettura non riuscita (%s), riprovo tra %d secondi: %s"
                  % (getattr(e, "code", None) or type(e).__name__, attese[giro], url.split("?")[0]))
            time.sleep(attese[giro])


def _passeggero(e, token=None):
    """v9.601 True se l'errore di lettura puo' sparire da solo in pochi secondi: rete, 403 senza token (limite di
    richieste anonime), 408, 425, 429 e 5xx. Un 404 e' un file che manca davvero: False, si segnala subito."""
    if isinstance(e, urllib.error.HTTPError):                 # va controllato prima: e' anche un OSError
        return e.code in (408, 425, 429) or 500 <= e.code <= 599 or (e.code == 403 and not token)
    return True                                               # connessione caduta, tempo scaduto, risposta interrotta


def _prova(fn):
    try:
        return fn()
    except Exception:
        return None


def giri_workflow(token):
    """{nome: (conclusione, url, passo)} dell'ultimo giro CONCLUSO di ogni workflow sorvegliato.
    v9.31 passo = nome del primo passo fallito (None se il giro e' andato bene): la diagnosi arriva gia' nell'email."""
    out = {}
    for f, nome in WORKFLOW.items():
        js = _prova(lambda: _json("https://api.github.com/repos/%s/actions/workflows/%s/runs?status=completed&per_page=1"
                                  % (REPO, f), token))
        runs = (js or {}).get("workflow_runs") or []
        if runs:
            r, passo = runs[0], None
            if r.get("conclusion") in ("failure", "timed_out") and r.get("jobs_url"):
                jobs = (_prova(lambda: _json(r["jobs_url"], token)) or {}).get("jobs") or []
                passo = next((st.get("name") for j in jobs for st in j.get("steps") or []
                              if st.get("conclusion") in ("failure", "timed_out")), None)
            out[nome] = (r.get("conclusion"), r.get("html_url"), passo)
    return out


# --------------------------------------------------------------------------- v9.31 RIPARAZIONE AUTOMATICA
# Idea di Ya (25/11/2026): "anomalie praticamente ogni giorno". Le due piu' frequenti sono guasti passeggeri di GitHub:
#   - il ciclo dei prezzi live si ferma (GitHub non avvia la partenza programmata) -> si riavvia da solo;
#   - un giro fallisce per un errore di rete o di un fornitore -> si avvia UNA volta un giro nuovo sul codice attuale.
# L'email parte solo se il problema e' ancora li' al controllo dopo (un'ora): niente email per i guasti che si
# riparano da soli. Le riparazioni restano scritte nel registro (campo "azioni"), visibile solo al fondatore.
ORE_TRA_RIAVVII = 2      # il ciclo live si riavvia al massimo una volta ogni 2 ore (mai a raffica)
GIORNI_MEMORIA = 3       # dopo 3 giorni si dimenticano le riparazioni fatte


def _telegram_spento():
    """v9.493 True se l'invio a Telegram e' spento (i controlli dei messaggi Telegram non hanno senso)."""
    try:
        from . import config
        return bool(getattr(config, "TELEGRAM_SPENTO", False))
    except Exception:
        return False


# v9.496 (Ya, 19/12/2026: "devi allacciare i cablaggi al reset anomalia, darmi la possibilita' di resettare") altre
#   riparazioni automatiche, usate dalla sorveglianza oraria e dal tasto "Riavvia i controlli" del Registro anomalie:
#   (inizio del testo dell'anomalia, workflow da avviare, input, chiave di memoria, ore minime tra due avvii)
RIPARAZIONI = (("Ultimo aggiornamento del sito con esito", "sito.yml", None, "sito", 3),
               ("Calendario economico (fonti pubbliche)", "sito.yml", None, "sito", 3),
               ("Strategy:", "azioni.yml", {"area": "usa"}, "strategy", 6),
               ("Archivio COT completo", "dati-cot.yml", None, "datacot", 6),
               # v9.524 copertura dell'Azionario calata o non ricalcolata: un giro USA la riscrive (e riprende i moduli)
               ("Azionario: solo", "azioni.yml", {"area": "usa"}, "copertura", 12),
               ("Azionario: copertura dei dati", "azioni.yml", {"area": "usa"}, "copertura", 12))


def riparabile(testo):
    """True se la sorveglianza prova a riparare da sola questo problema."""
    return (testo.startswith("Prezzi live fermi") or testo.startswith("Ultimo giro \"") or testo.startswith("Conti delle azioni fermi da")
            or any(testo.startswith(r[0]) for r in RIPARAZIONI))


def _api(url, token, corpo):
    """POST all'API di GitHub che risponde senza contenuto (204/201). True se accettata."""
    h = dict(UA, Authorization="Bearer " + token, Accept="application/vnd.github+json")
    h["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=json.dumps(corpo or {}).encode(), headers=h, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return 200 <= r.status < 300
    except Exception as e:
        print("riparazione non accettata (%s)" % type(e).__name__)
        return False


def live_in_corso(token):
    """v9.53 id dei giri del ciclo live ancora accesi (in corso). Servono al riavvio: dalla v9.53 una partenza nuova
    NON spegne piu' quella accesa (resta in attesa), quindi un ciclo acceso ma fermo va spento a mano prima."""
    js = _prova(lambda: _json("https://api.github.com/repos/%s/actions/workflows/prezzi-live-continuo.yml/runs"
                              "?status=in_progress&per_page=5" % REPO, token))
    return [r["id"] for r in (js or {}).get("workflow_runs") or [] if r.get("id")]


def ripara(prob, prec, adesso, token, chiama=None, in_corso=None):
    """Prova a riparare i problemi riparabili. -> (memoria aggiornata, elenco delle azioni fatte in questo giro).
    memoria = {"live": iso dell'ultimo riavvio, "run_<id>": iso del rilancio}; chiama, in_corso = funzioni per i test."""
    import re
    chiama = chiama or _api
    in_corso = in_corso or live_in_corso
    mem = {k: v for k, v in ((prec or {}).get("riparazioni") or {}).items()
           if isinstance(v, str) and _eta_ore(adesso, v) < GIORNI_MEMORIA * 24}
    azioni, ora = [], adesso.strftime("%Y-%m-%dT%H:%M:%SZ")
    base = "https://api.github.com/repos/%s/actions/" % REPO
    for p in prob:
        if p.startswith("Prezzi live fermi"):
            if "live" in mem and _eta_ore(adesso, mem["live"]) < ORE_TRA_RIAVVII:
                continue
            # v9.53 prezzi fermi con un ciclo ancora acceso = ciclo bloccato: prima lo si spegne, poi si riparte
            for rid in (in_corso(token) if token else []):
                chiama(base + "runs/%s/cancel" % rid, token, {})
            if token and chiama(base + "workflows/prezzi-live-continuo.yml/dispatches", token, {"ref": "main"}):
                mem["live"] = ora
                azioni.append("Prezzi live: ciclo riavviato in automatico.")
        # v9.31b si avvia un giro NUOVO sul codice piu' recente (non si rifa' il giro vecchio: il 25/11 il rilancio
        # del "Test" fallito ripeteva il codice di prima della correzione e falliva di nuovo)
        # v9.428 conti fermi: giro USA delle Azioni (aggiorna i conti dal Nasdaq), al massimo ogni ORE_TRA_CONTI ore
        if p.startswith("Conti delle azioni fermi da"):
            if "conti" in mem and _eta_ore(adesso, mem["conti"]) < ORE_TRA_CONTI:
                continue
            if token and chiama(base + "workflows/azioni.yml/dispatches", token, {"ref": "main", "inputs": {"area": "usa"}}):
                mem["conti"] = ora
                azioni.append("Conti delle azioni: giro USA avviato in automatico.")
            continue
        # v9.496 riparazioni dalla tabella RIPARAZIONI (una sola volta per chiave nello stesso giro)
        rip = next((r for r in RIPARAZIONI if p.startswith(r[0])), None)
        if rip:
            _, wf, inp, k, ore = rip
            if k in mem and _eta_ore(adesso, mem[k]) < ore:
                continue
            corpo = {"ref": "main", "inputs": inp} if inp else {"ref": "main"}
            if token and chiama(base + "workflows/%s/dispatches" % wf, token, corpo):
                mem[k] = ora
                azioni.append("%s: %s avviato in automatico." % (p.split(":")[0].split(" con ")[0], WORKFLOW.get(wf, wf)))
            continue
        m = re.match(r'Ultimo giro "(.+?)" fallito.*?/runs/(\d+)', p)
        file = next((f for f, n in WORKFLOW.items() if m and n == m.group(1)), None)
        if m and file and "run_" + m.group(2) not in mem:
            # v9.523 TETTO AI RILANCI (16-17/12/2026: il Controllo visivo aveva trovato un difetto VERO e veniva
            #   rilanciato ogni ora, 30 volte, fallendo sempre; il 19/12 lo stesso con i Dati COT). Un giro che fallisce
            #   ancora dopo RILANCI_GIORNO rilanci nelle 24 ore non e' un guasto passeggero: resta anomalia aperta.
            fatti = [k for k, v in mem.items() if k.startswith("rl_%s_" % file) and _eta_ore(adesso, v) < 24]
            if len(fatti) >= RILANCI_GIORNO:
                print("rilanci: %s gia' rilanciato %d volte nelle 24 ore, non si insiste" % (file, len(fatti)))
                continue
            if token and chiama(base + "workflows/%s/dispatches" % file, token, {"ref": "main"}):
                mem["run_" + m.group(2)] = ora
                mem["rl_%s_%s" % (file, m.group(2))] = ora
                azioni.append("%s: nuovo giro avviato in automatico." % m.group(1))
    return mem, azioni


def attivi(wf, token):
    """v9.168 giri del workflow in coda o in corso (GitHub tiene UN solo giro in attesa per gruppo: un secondo avvio
    cancella quello in attesa; il 03/12 l'avvio "europa" e' stato cancellato dall'avvio "usa" partito subito dopo)."""
    n = 0
    for st in ("queued", "in_progress"):
        js = _prova(lambda: _json("https://api.github.com/repos/%s/actions/workflows/%s/runs?status=%s&per_page=5"
                                  % (REPO, wf, st), token))
        n += len((js or {}).get("workflow_runs") or [])
    return n


def avvia_mancati(mancati, mem, adesso, token, chiama=None, in_corso=None):
    """v9.166 avvia UNA volta ogni giro programmato non partito (workflow_dispatch, con l'area per le Azioni).
    mancati = giri_mancati(...); mem = memoria delle riparazioni (chiave "giro_<nome>_<data>"). -> azioni fatte.
    v9.168 al massimo UN avvio per workflow a giro, e nessuno se quel workflow ha gia' un giro in coda o in corso:
    l'area dopo si avvia al controllo dell'ora successiva."""
    chiama = chiama or _api
    in_corso = in_corso or attivi
    fatte, ora, usati = [], adesso.strftime("%Y-%m-%dT%H:%M:%SZ"), set()
    for nome, wf, area_g, t, minuti in mancati:
        k = "giro_%s_%s" % (nome.replace(" ", "_"), t.strftime("%Y-%m-%d"))
        if k in mem or not token or wf in usati:
            continue
        usati.add(wf)
        if in_corso(wf, token):
            continue
        corpo = {"ref": "main", "inputs": {"area": area_g}} if area_g else {"ref": "main"}
        if chiama("https://api.github.com/repos/%s/actions/workflows/%s/dispatches" % (REPO, wf), token, corpo):
            mem[k] = ora
            # v9.523 entro 45 minuti dall'orario e' il funzionamento normale dell'orologio, non una riparazione
            fatte.append(("%s: avviato all'orario (%s UTC)." if minuti < 45 else
                          "%s: giro delle %s UTC non partito, avviato in automatico.") % (nome, t.strftime("%H:%M")))
    return fatte


def _eta_ore(adesso, iso):
    try:
        return (adesso - datetime.strptime(iso, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)).total_seconds() / 3600
    except ValueError:
        return 1e9


def telegram(testo, env):
    """v9.20 (Ya) disattivato: gli avvisi della sorveglianza non vanno su Telegram (vedi email_admin)."""
    return None


AVVISO_ADMIN = SUPABASE + "/functions/v1/avviso-admin"


REGISTRO_REMOTO = SUPABASE + "/functions/v1/registro-anomalie"


def _oidc(env):
    """Token OIDC di GitHub Actions (audience edgevalor-avvisi), None fuori da GitHub Actions. Mai stampato nei log."""
    url_t, tok = env.get("ACTIONS_ID_TOKEN_REQUEST_URL"), env.get("ACTIONS_ID_TOKEN_REQUEST_TOKEN")
    if not (url_t and tok):
        return None
    req = urllib.request.Request(url_t + "&audience=edgevalor-avvisi", headers={"Authorization": "Bearer " + tok})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)["value"]


def registro_remoto(env, dati=None, completo=False):
    """v9.54 REGISTRO PRIVATO (Ya: "dobbiamo vederlo solo io e te"): il registro sta in Supabase (funzione
    registro-anomalie), non piu' su un ramo pubblico di GitHub. dati=None -> legge il registro del giro prima (dict o
    None); dati=dict -> lo salva (True/False). Nessun token: None (prova in locale)."""
    try:
        oidc = _oidc(env)
        if not oidc:
            return None
        h = {"Authorization": "Bearer " + oidc, "Content-Type": "application/json"}
        if dati is None:
            req = urllib.request.Request(REGISTRO_REMOTO, headers=h)
        else:
            req = urllib.request.Request(REGISTRO_REMOTO, data=json.dumps({"dati": dati}, ensure_ascii=False).encode(),
                                         method="POST", headers=h)
        with urllib.request.urlopen(req, timeout=30) as r:
            js = json.load(r)
        if dati is None:
            if completo:                                      # v9.56 anche gli errori del terminale
                return js if js.get("ok") else None
            return js.get("dati") if js.get("ok") and isinstance(js.get("dati"), dict) else None
        return js.get("ok") is True
    except Exception as e:                                    # mai il token nei log: solo il tipo di errore
        print("registro privato non raggiunto (%s)" % type(e).__name__)
        return None if dati is None else False


def email_via_supabase(oggetto, testo, env):
    """v9.37 email all'admin (e in copia al team) tramite la funzione avviso-admin, autenticata con il token OIDC di
    GitHub Actions (permesso id-token: write nel workflow): nessuna password da custodire.
    True = inviata, None = token OIDC non disponibile (fuori da GitHub Actions), False = errore."""
    url_t, tok = env.get("ACTIONS_ID_TOKEN_REQUEST_URL"), env.get("ACTIONS_ID_TOKEN_REQUEST_TOKEN")
    if not (url_t and tok):
        return None
    try:
        req = urllib.request.Request(url_t + "&audience=edgevalor-avvisi", headers={"Authorization": "Bearer " + tok})
        with urllib.request.urlopen(req, timeout=30) as r:
            oidc = json.load(r)["value"]
        corpo = json.dumps({"oggetto": oggetto, "testo": testo}).encode()
        req = urllib.request.Request(AVVISO_ADMIN, data=corpo, method="POST",
                                     headers={"Authorization": "Bearer " + oidc, "Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=30) as r:
            return json.load(r).get("ok") is True
    except Exception as e:                                    # mai il token nei log: solo il tipo di errore
        print("email via Supabase non inviata (%s)" % type(e).__name__)
        return False


def email_admin(oggetto, testo, env):
    """v9.20 email privata al fondatore (v9.92: solo a lui, niente copia al team). True = inviata, None = non configurata, False = errore (si ripiega sulla issue)."""
    utente, password, dest = env.get("SMTP_USER"), env.get("SMTP_PASSWORD"), env.get("ADMIN_EMAIL")
    if not (utente and password and dest):
        return email_via_supabase(oggetto, testo, env)      # v9.37 strada principale: niente SMTP da configurare
    msg = EmailMessage()
    msg["Subject"], msg["From"], msg["To"] = oggetto, utente, dest
    # v9.92 (Ya 29/11): niente piu' copia al team (TEAM_EMAIL ignorato): le email vanno solo al fondatore
    msg.set_content(testo + "\n\nRegistro completo: terminale, account fondatore, riga \"Registro anomalie\".")
    try:
        with smtplib.SMTP_SSL(env.get("SMTP_HOST", "smtp.gmail.com"), int(env.get("SMTP_PORT", "465")),
                              context=ssl.create_default_context(), timeout=30) as srv:
            srv.login(utente, password)
            srv.send_message(msg)
        return True
    except (smtplib.SMTPException, OSError) as e:
        print("email all'admin non inviata (%s)" % type(e).__name__)
        return False


def avvisa_email(prec, prob, adesso, env, invia=None, azioni=()):
    """Decide l'email al fondatore. -> (esito, avvisate): esito True/False/None come email_admin (None = nessuna
    email); avvisate = chiavi dei problemi gia' segnalati (si salvano nel registro: mai due email per lo stesso).
    v9.31: un problema riparabile (prezzi live, giro fallito) si segnala solo se c'era gia' al controllo prima,
    cioe' se la riparazione automatica non e' bastata. L'email "tutto regolare" parte solo dopo un avviso.
    invia = funzione per i test; azioni = riparazioni fatte in questo giro (scritte nell'email)."""
    invia = invia or email_admin
    prec = prec or {}
    prima = {a.get("k") for a in prec.get("aperte") or [] if isinstance(a, dict)}
    gia = {k for k in prec.get("avvisate") or [] if isinstance(k, str)}
    ora_k = {chiave(p) for p in prob}
    from zoneinfo import ZoneInfo
    ora = adesso.astimezone(ZoneInfo("Europe/Rome")).strftime("%d/%m %H:%M")
    nuovi = [p for p in prob if chiave(p) not in gia and (not riparabile(p) or chiave(p) in prima)]
    if nuovi:
        corpo = "Controllo automatico delle %s (ora italiana).\n\n- " % ora + "\n- ".join(prob)
        if azioni:
            corpo += "\n\nRiparazioni automatiche tentate:\n- " + "\n- ".join(azioni)
        esito = invia("EdgeValor: anomalia (%s)" % ora, corpo, env)
        return esito, sorted((gia | {chiave(p) for p in nuovi}) & ora_k)
    if not prob and gia:
        return invia("EdgeValor: tutto di nuovo regolare (%s)" % ora, "Tutto di nuovo regolare dalle %s." % ora, env), []
    return None, sorted(gia & ora_k)


def avvisa(prob, adesso, token, env):
    """Apre/aggiorna/chiude l'unica issue "sorveglianza"."""
    api = "https://api.github.com/repos/%s/issues" % REPO
    aperte = _json(api + "?state=open&labels=" + ETICHETTA, token) or []
    issue = aperte[0] if aperte else None
    if prob:
        corpo = testo_issue(prob, adesso)
        if issue is None:
            _json(api, token, "POST", {"title": "Sorveglianza: qualcosa si e' fermato", "body": corpo,
                                       "labels": [ETICHETTA]})
            telegram("\n".join(prob), env)
        else:
            ultimo = _json(issue["comments_url"], token) or []
            precedente = (ultimo[-1]["body"] if ultimo else issue.get("body") or "")
            if any(p not in precedente for p in prob):        # problemi nuovi: commento + Telegram
                _json(issue["comments_url"], token, "POST", {"body": corpo})
                telegram("\n".join(prob), env)
    elif issue is not None:
        _json(issue["comments_url"], token, "POST", {"body": "Tutto di nuovo regolare (%s UTC). Chiudo."
                                                              % adesso.strftime("%Y-%m-%d %H:%M")})
        _json(issue["url"], token, "PATCH", {"state": "closed"})
        telegram("Tutto di nuovo regolare.", env)


def notizie(adesso, uscita, prima=None):
    """v9.753 IL FEED DELLE NOTIZIE dell'agente (feed.py): un giro ogni ora, nello stesso ramo "anomalie". Mai bloccante per i controlli:
    se qualcosa va storto si riscrive il file del giro prima, cosi' l'agente non resta senza notizie."""
    prima = prima if prima is not None else _prova(lambda: _json(FEED_NOTIZIE + "?t=%d" % adesso.timestamp())) or {}
    try:
        from . import feed
        parole = feed.parole_nostre(_prova(lambda: _oidc(os.environ)))
        r = feed.aggiorna(uscita, adesso, prima=prima, parole=parole)
        try:                                                         # v9.800 archivio di 45 giorni e giro delle aziende a rotazione (feed.archivia)
            vecchio = _prova(lambda: _json(FEED_NOTIZIE.replace("feed.json", feed.ARCHIVIO) + "?t=%d" % adesso.timestamp())) or {}
            feed.archivia(uscita, r, adesso, prima=vecchio, parole=parole)
        except Exception as e:                                       # noqa: BLE001  l'archivio non ferma mai le notizie di oggi
            print("archivio delle notizie non aggiornato (%s: %s)" % (type(e).__name__, str(e)[:120]))
            if (locals().get("vecchio") or {}).get("L"):
                with open(os.path.join(uscita, feed.ARCHIVIO), "w", encoding="utf-8", newline="\n") as f:
                    json.dump(vecchio, f, ensure_ascii=False)
        return r
    except Exception as e:                                           # noqa: BLE001
        print("feed delle notizie non aggiornato (%s: %s)" % (type(e).__name__, str(e)[:120]))
        if prima.get("L"):
            with open(os.path.join(uscita, "feed.json"), "w", encoding="utf-8", newline="\n") as f:
                json.dump(prima, f, ensure_ascii=False)
        return prima


def main(argv):
    adesso = datetime.now(timezone.utc)
    env = os.environ
    token = env.get("GITHUB_TOKEN")
    stato = _prova(lambda: _json(SITO + "stato.json?t=%d" % adesso.timestamp()))
    indice = _prova(lambda: _json(SITO + "azioni/indice.json?t=%d" % adesso.timestamp()))
    live = _prova(lambda: _json(LIVE))
    eventi = _prova(lambda: _json(SITO + "azioni/eventi_titoli.json?t=%d" % adesso.timestamp()))
    giri = giri_workflow(token) if token else {}
    from . import orari_borse
    archivio = _prova(lambda: _json(SITO + "archivio.json?t=%d" % adesso.timestamp()))
    orari = _prova(lambda: _json(ORARI)) or {}
    if isinstance(orari, dict):                         # v9.157 stime FMP (solo se il file esiste)
        orari["_stime"] = _prova(lambda: _json(ORARI.replace("/indice.json", "/stime/calendario.json")))
    cursore = _prova(lambda: _json(CURSORE_TG))
    az_stato = _prova(lambda: _json("https://raw.githubusercontent.com/%s/azioni/stato.json?t=%d" % (REPO, adesso.timestamp())))
    prob = problemi(adesso, stato, indice, live, giri, orari_borse.leggi_remoto(), eventi, archivio, orari, cursore,
                    accesso=accesso_google(), az_stato=az_stato,
                    ponte=" ".join(x for x in [ponte_tempo_reale(), registratore_ore(adesso), avvisi_azioni(), avvisi_opportunita()] + candele_d1(adesso) if x) or None,
                    opp=_prova(lambda: _json(CURSORE_OPP + "?t=%d" % adesso.timestamp())),
                    gi=_stato_o_file(MILIARDARI, adesso),   # v9.578 prima il riassunto pubblico, poi il file intero
                    m7=_stato_o_file(MAG7, adesso),
                    conti={t: x for t in CONTI_CAMPIONE for x in [_prova(lambda t=t: _json(CONTI_AZ % t + "?t=%d" % adesso.timestamp()))] if x})
    # v9.54/v9.56 registro privato: registro del giro prima ed errori del terminale delle ultime 2 ore
    # v9.483 sentinella dei dati fermi (ogni file letto una volta sola anche se compare in piu' righe)
    letti = {u: _prova(lambda u=u: _json(u + "?t=%d" % adesso.timestamp())) for u in {r[1] for r in FRESCHEZZA}}
    prob += problemi_freschezza(adesso, letti)
    prob += problemi_copertura(adesso, _prova(lambda: _json(COPERTURA + "?t=%d" % adesso.timestamp())))   # v9.524
    # v9.753 il feed dell'agente: se nessun giro lo aggiorna da un giorno finisce nel Registro (assente = non ancora partito, non e' un'anomalia)
    notizie_prima = _prova(lambda: _json(FEED_NOTIZIE + "?t=%d" % adesso.timestamp()))
    if notizie_prima:
        prob += problemi_freschezza(adesso, {FEED_NOTIZIE: notizie_prima}, [("Notizie dell'agente (feed)", FEED_NOTIZIE, lambda j: j["agg"], 1)])
    remoto = registro_remoto(env, completo=True) or {}
    prob += problemi_terminale(remoto.get("errori"))
    print("\n".join(prob) if prob else "Tutto regolare.")
    # v9.54 registro del giro prima: dal posto privato (Supabase); il file del ramo resta solo come riserva del passaggio
    prec = (remoto.get("dati") if isinstance(remoto.get("dati"), dict) else None) or leggi_json(env.get("ANOMALIE_PREC") or "") or {}
    if prec.get("privato"):                                   # il ramo pubblico ora contiene solo il segnaposto
        prec = {}
    reg = aggiorna_registro(prec, prob, adesso)
    mem, azioni, avvisate = prec.get("riparazioni") or {}, [], prec.get("avvisate") or []
    if "--prova" not in argv:
        # v9.31 prima si prova a riparare da soli, poi si decide se scrivere al fondatore
        mem, azioni = ripara(prob, prec, adesso, token)
        # v9.166 giri programmati non partiti: si avviano da qui (una volta per giro)
        azioni += avvia_mancati(giri_mancati(adesso, az_stato, orari), mem, adesso, token)
        # v9.523 orologio: giri avviati all'orario (Pattern, prezzi live, Controllo visivo, Sito)
        azioni += avvii_all_orario(adesso, mem, token)
        # v9.39 titoli tolti dalla borsa: una riga sola per titolo tra le "Riparate da sole" (mai ripetuta)
        gia = {x.get("testo") for x in prec.get("azioni") or [] if isinstance(x, dict)}
        azioni = azioni + [a for a in eventi_automatici(eventi) if a not in gia]
        # v9.20 email privata; la issue GitHub solo se l'email non e' configurata o non parte
        esito, avvisate = avvisa_email(prec, prob, adesso, env,
                                       azioni=[a for a in azioni if "avviato all'orario" not in a])
        configurata = (env.get("SMTP_USER") and env.get("SMTP_PASSWORD") and env.get("ADMIN_EMAIL")) or \
            env.get("ACTIONS_ID_TOKEN_REQUEST_URL")
        if token and (not configurata or esito is False):
            avvisa(prob, adesso, token, env)
    # v9.13 registro anomalie: il workflow mette il file precedente in ANOMALIE_PREC e pubblica ANOMALIE_OUT
    from zoneinfo import ZoneInfo
    quando = adesso.astimezone(ZoneInfo("Europe/Rome")).strftime("%Y-%m-%d %H:%M")
    # v9.523 gli avvii all'orario sono il funzionamento normale: vanno in "avvii", fuori dalle riparazioni ("azioni")
    puntuali = [a for a in azioni if "avviato all'orario" in a]
    azioni = [a for a in azioni if a not in puntuali]
    reg.update(riparazioni=mem, avvisate=avvisate,
               avvii=([{"t": quando, "testo": a} for a in puntuali] + [x for x in prec.get("avvii") or [] if isinstance(x, dict)])[:40],
               azioni=([{"t": quando, "testo": a} for a in azioni] + [x for x in prec.get("azioni") or [] if isinstance(x, dict)])[:30])
    # v9.54 il registro va SOLO nel posto privato; sul ramo pubblico "anomalie" resta un segnaposto senza contenuto
    if "--prova" not in argv:
        salvato = registro_remoto(env, reg)
        print("registro privato salvato" if salvato else "registro privato NON salvato (riprova al giro dopo)")
    # v9.200 quando fare il prossimo controllo (letto dal ciclo di sorveglianza.yml)
    if env.get("PROSSIMO_FILE"):
        try:
            with open(env["PROSSIMO_FILE"], "w") as f:
                f.write(str(prossimo_controllo(adesso)))
        except OSError:
            pass
    uscita = env.get("ANOMALIE_OUT")
    if uscita:
        scrivi_registro({"v": 1, "privato": True, "agg": quando}, uscita)
        notizie(adesso, uscita, notizie_prima)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
