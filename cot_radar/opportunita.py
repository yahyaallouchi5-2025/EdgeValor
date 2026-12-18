# -*- coding: utf-8 -*-
"""
opportunita.py - v9.173 MESSAGGI TELEGRAM "OPPORTUNITA'" SULLE CRYPTO (Ya, 03/12/2026: "messaggi Telegram 'Opportunita'', OK").

REGOLA (la stessa dello studio studi/studio_bande_momentum.py, promossa fuori campione sulle crypto: 321 operazioni dal
2019, 32% in guadagno, +1,3 volte il rischio in media al netto dei costi):
  - entrata: CHIUSURA giornaliera sopra il massimo (sotto il minimo) delle 55 giornate precedenti;
  - stop iniziale: 2 ATR a 20 giorni dal prezzo di entrata, toccato anche dentro la giornata;
  - uscita: chiusura sotto il minimo (sopra il massimo) delle 27 giornate precedenti, oppure lo stop;
  - una posizione alla volta per crypto. Giornata = chiusura delle 17 di New York (23:00 in Italia, ora solare),
    come le candele del grafico (ramo "orari", pubblico/d1); sabato e domenica stanno nella candela del lunedi'.
Le posizioni NON si memorizzano: a ogni giro si ricalcola tutta la storia dalle candele, cosi' lo stato non va mai
fuori strada (stesso risultato a ogni giro).

MESSAGGI (testi approvati da Ya nell'anteprima del 02/12, senza le etichette ESEMPIO):
  1) lunedi': "Livelli della settimana" (distanza dai livelli a 55 giorni in ATR, ▼/▲) + operazioni in corso;
  2) "livello in vista": chiusura entro 1 ATR dal livello, una volta per livello (non tutti i giorni);
  3) "rottura confermata": stop, uscita, controvalore con rischio 1% su 10.000 €, storico della regola;
  4) "operazione chiusa": prezzo di uscita e risultato in volte il rischio.
Si manda dalle 07:45 alle 21:00 ora italiana (fuori: si aspetta il giro dopo). Se le candele di ieri non ci sono
ancora (giro "orari" in ritardo) non si manda nulla: meglio un messaggio dopo che uno sbagliato.
CURSORE: storico/segnali/opportunita.json (eventi gia' mandati, livelli "in vista" gia' segnalati, ultimo lunedi').
Primo avvio: gli eventi passati si segnano come gia' mandati (nessun arretrato).
Chat: TELEGRAM_OPPORTUNITA_CHAT_ID se c'e', altrimenti TELEGRAM_CHAT_ID (il canale dei segnali).

USO:  python -m cot_radar.opportunita storico              (giro normale)
      python -m cot_radar.opportunita anteprima storico    (stampa i messaggi senza inviare ne' salvare)
"""
import json
import math
import os
import sys
import urllib.request
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from .log import log
from . import config

ROMA = ZoneInfo("Europe/Rome")
NY = ZoneInfo("America/New_York")
SORGENTE = "https://raw.githubusercontent.com/yahyaallouchi5-2025/EdgeValor/orari/pubblico/d1/"
SITO = "https://edgevalor.com/terminale/#btc"
CRYPTO = [("BTC", "Bitcoin"), ("ETH", "Ethereum"), ("SOL", "Solana"), ("BNB", "BNB"), ("XRP", "XRP"),
          ("ADA", "Cardano"), ("DOGE", "Dogecoin"), ("LTC", "Litecoin"), ("BCH", "Bitcoin Cash")]
N_IN, N_OUT, N_ATR, K_STOP = 55, 27, 20, 2.0
COSTO = 0.20                       # % del prezzo, andata e ritorno (come nello studio)
VISTA = 1.0                        # "livello in vista" entro 1 ATR
ELENCO = 1.5                       # nel messaggio del lunedi' si elencano le crypto entro 1,5 ATR
CAPITALE, RISCHIO = 10000, 0.01
STORICO = "Storico della regola su 9 crypto, dal 2019 (fuori campione): 321 operazioni · 32% in guadagno · " \
          "risultato medio +1,3 volte il rischio. Perdite frequenti e piccole, guadagni rari e grandi."
CURSORE = "opportunita.json"
GIORNI_IT = ["Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato", "Domenica"]


# --------------------------------------------------------------------------- numeri all'italiana
def cifre(v):
    a = abs(v)
    if a >= 1000:
        return 0
    if a >= 100:
        return 1
    if a >= 10:
        return 2
    if a >= 1:
        return 3
    return max(4, 3 - math.floor(math.log10(a))) if a > 0 else 4


def num(v, d=None):
    d = cifre(v) if d is None else d
    s = f"{abs(v):,.{d}f}".replace(",", "X").replace(".", ",").replace("X", ".")
    return ("−" if v < 0 else "") + s


def num1(v):
    return num(v, 1)


# --------------------------------------------------------------------------- candele e regola
def completate(righe, adesso):
    """Solo le giornate gia' chiuse (17:00 di New York del giorno). righe = [[giorno, o, h, l, c], ...]."""
    out = []
    for r in righe:
        g = datetime.strptime(r[0], "%Y-%m-%d").replace(hour=17, tzinfo=NY)
        if g <= adesso and r[4] > 0:
            out.append(r)
    return out


def giorno_atteso(adesso):
    """Ultima giornata di mercato (lun-ven) gia' chiusa alle 17 di New York."""
    t = adesso.astimezone(NY)
    d = t.date() if t.hour >= 17 else t.date() - timedelta(days=1)
    while d.weekday() >= 5:
        d -= timedelta(days=1)
    return d.isoformat()


def atr_serie(B, n=N_ATR):
    out, a = [None] * len(B), None
    for i in range(1, len(B)):
        tr = max(B[i][2] - B[i][3], abs(B[i][2] - B[i - 1][4]), abs(B[i][3] - B[i - 1][4]))
        a = tr if a is None else (a * (n - 1) + tr) / n
        out[i] = a if i >= n else None
    return out


def simula(B):
    """Eventi della regola su tutta la storia. -> (eventi, posizione aperta o None, atr)
    evento = {"tipo": "apertura"|"chiusura", "giorno", "verso", "prezzo", "stop", ...}"""
    c = [b[4] for b in B]
    A = atr_serie(B)
    ev, pos = [], None
    for i in range(N_IN + 1, len(B)):
        if pos:
            v, px, st, i0 = pos["verso"], pos["prezzo"], pos["stop"], pos["i"]
            colpito = (v > 0 and B[i][3] <= st) or (v < 0 and B[i][2] >= st)
            if colpito:
                esce = st if (v > 0 and B[i][1] > st) or (v < 0 and B[i][1] < st) else B[i][1]
                motivo = "stop"
            elif (v > 0 and c[i] < min(b[3] for b in B[i - N_OUT:i])) or \
                 (v < 0 and c[i] > max(b[2] for b in B[i - N_OUT:i])):
                esce, motivo = c[i], "uscita"
            else:
                esce = None
            if esce is not None:
                r = (v * (esce - px) - px * COSTO / 100) / (K_STOP * A[i0])
                ev.append({"tipo": "chiusura", "giorno": B[i][0], "verso": v, "prezzo": esce, "motivo": motivo,
                           "entrata": px, "dal": B[i0][0], "r": r})
                pos = None
                continue
        if pos is None and A[i]:
            hi, lo = max(b[2] for b in B[i - N_IN:i]), min(b[3] for b in B[i - N_IN:i])
            s = 1 if c[i] > hi else -1 if c[i] < lo else 0
            if s:
                pos = {"verso": s, "prezzo": c[i], "stop": c[i] - s * K_STOP * A[i], "i": i, "giorno": B[i][0]}
                ev.append({"tipo": "apertura", "giorno": B[i][0], "verso": s, "prezzo": c[i], "stop": pos["stop"],
                           "livello": hi if s > 0 else lo})
    return ev, pos, A[-1] if A else None


def stato(sigla, B):
    """Tutto quello che serve ai messaggi per una crypto (B = candele chiuse)."""
    ev, pos, atr = simula(B)
    ult = B[-1]
    su, giu = max(b[2] for b in B[-N_IN:]), min(b[3] for b in B[-N_IN:])
    out = {"sigla": sigla, "giorno": ult[0], "chiusura": ult[4], "atr": atr, "max55": su, "min55": giu,
           "max27": max(b[2] for b in B[-N_OUT:]), "min27": min(b[3] for b in B[-N_OUT:]),
           "dist_su": (su - ult[4]) / atr if atr else None, "dist_giu": (ult[4] - giu) / atr if atr else None,
           "eventi": ev, "pos": pos}
    return out


# --------------------------------------------------------------------------- testi
NOMI = dict(CRYPTO)


def _data(giorno):
    d = datetime.strptime(giorno, "%Y-%m-%d")
    return f"{d.day:02d}/{d.month:02d}"


def msg_settimana(stati, oggi):
    righe, oltre, vicini_su = [], 0, False
    lista = []
    for s in stati:
        if s["pos"] or s["atr"] is None:
            continue
        if s["dist_su"] <= s["dist_giu"]:
            lista.append((s["dist_su"], "▲", s["sigla"], s["max55"]))
        else:
            lista.append((s["dist_giu"], "▼", s["sigla"], s["min55"]))
    for d, fr, sig, liv in sorted(lista):
        if d <= ELENCO:
            righe.append(f"{fr} <b>{sig}</b>   {num(liv)}   a {num1(max(d, 0))} ATR")
            vicini_su = vicini_su or fr == "▲"
        else:
            oltre += 1
    t = [f"<b>Livelli della settimana · crypto</b>",
         "Distanza dal livello di rottura a 55 giorni, in giorni normali di movimento (ATR).", ""]
    t += righe or ["Nessuna crypto entro 1,5 ATR dai livelli."]
    if oltre:
        t.append(f"<i>altre {oltre} oltre 1,5 ATR</i>")
    aperte = [s for s in stati if s["pos"]]
    if aperte:
        t += ["", "<b>Operazioni in corso</b>"]
        for s in aperte:
            p = s["pos"]
            uscita = s["min27"] if p["verso"] > 0 else s["max27"]
            t.append(f"{'▲' if p['verso'] > 0 else '▼'} <b>{s['sigla']}</b> dal {_data(p['giorno'])} · "
                     f"stop {num(p['stop'])} · uscita in chiusura {'sotto' if p['verso'] > 0 else 'sopra'} {num(uscita)}")
    t += ["", "▼ = livello al ribasso più vicino, ▲ = al rialzo." + ("" if vicini_su or not righe else
                                                                   " Nessuna crypto vicina ai massimi.")]
    return "\n".join(t)


def msg_vista(s, verso):
    liv = s["max55"] if verso > 0 else s["min55"]
    d = s["dist_su"] if verso > 0 else s["dist_giu"]
    fr = "▲" if verso > 0 else "▼"
    return "\n".join([
        f"{fr} <b>{s['sigla']} · livello in vista</b>",
        f"{NOMI[s['sigla']]} è a {num1(max(d, 0))} ATR dal {'massimo' if verso > 0 else 'minimo'} a 55 giorni.", "",
        f"Livello  <b>{num(liv)}</b>",
        f"Ultima chiusura  {num(s['chiusura'])}", "",
        f"<i>Conta solo la chiusura giornaliera {'sopra' if verso > 0 else 'sotto'} il livello (23:00 ora italiana). "
        "C'è tempo per prepararsi.</i>"])


def msg_rottura(sigla, e):
    v = e["verso"]
    fr = "▲" if v > 0 else "▼"
    dist = abs(e["stop"] / e["prezzo"] - 1)
    ctrv = CAPITALE * RISCHIO / dist if dist else 0
    return "\n".join([
        f"{fr} <b>{sigla} · rottura confermata</b>",
        f"Chiusura {'sopra il massimo' if v > 0 else 'sotto il minimo'} a 55 giorni.", "",
        f"Chiusura  <b>{num(e['prezzo'])}</b>",
        f"Stop iniziale  {num(e['stop'])} ({'−' if v > 0 else '+'}{num1(dist * 100)}%)",
        f"Uscita  chiusura {'sotto il minimo' if v > 0 else 'sopra il massimo'} a 27 giorni", "",
        f"Con rischio 1% su 10.000 €: controvalore massimo circa {num(round(ctrv, -1), 0)} €.", "",
        f"<i>{STORICO}</i>"])


def msg_chiusa(sigla, e):
    r = e["r"]
    come = "stop" if e["motivo"] == "stop" else "uscita a 27 giorni"
    return "\n".join([
        f"<b>{sigla} · operazione chiusa</b>",
        f"{'▲ al rialzo' if e['verso'] > 0 else '▼ al ribasso'} dal {_data(e['dal'])} a {num(e['entrata'])}", "",
        f"Uscita  {num(e['prezzo'])} ({come})",
        f"Risultato  <b>{'+' if r > 0 else '−' if r < 0 else ''}{num1(abs(r))} volte il rischio</b>", "",
        "<i>Nell'archivio del gruppo ogni operazione resta con il suo esito.</i>"])


# --------------------------------------------------------------------------- giro
def leggi_d1(sigla, cartella=None):
    nome = f"{sigla}-USD.CC.json"
    if cartella:
        with open(os.path.join(cartella, nome)) as fh:
            return json.load(fh).get("d") or []
    with urllib.request.urlopen(SORGENTE + nome, timeout=30) as r:
        return json.load(r).get("d") or []


def leggi_cursore(cartella):
    try:
        with open(os.path.join(cartella, CURSORE)) as fh:
            return json.load(fh)
    except (OSError, ValueError):
        return None


def componi(stati, cur, adesso):
    """-> (messaggi [(testo, chiave)], nuovo cursore). Nessun invio qui."""
    primo = cur is None
    cur = dict(cur or {})
    inviati = set(cur.get("inviati") or [])
    viste = dict(cur.get("viste") or {})
    roma = adesso.astimezone(ROMA)
    lunedi = (roma.date() - timedelta(days=roma.weekday())).isoformat()
    msgs = []
    if roma.weekday() == 0 and cur.get("settimana") != lunedi and not primo:
        msgs.append((msg_settimana(stati, roma.date()), "settimana:" + lunedi))
    for s in stati:
        sig = s["sigla"]
        for e in s["eventi"]:
            k = f"{sig}:{e['giorno']}:{e['tipo']}"
            if k in inviati:
                continue
            if primo or e["giorno"] != s["giorno"]:          # solo gli eventi dell'ultima chiusura
                inviati.add(k)
                continue
            msgs.append((msg_rottura(sig, e) if e["tipo"] == "apertura" else msg_chiusa(sig, e), "ev:" + k))
        # livello in vista: una volta per livello, solo senza operazione in corso e senza rottura nell'ultima chiusura
        if s["pos"] or s["atr"] is None:
            continue
        for verso, d, liv in ((1, s["dist_su"], s["max55"]), (-1, s["dist_giu"], s["min55"])):
            kv = f"{sig}:{verso}"
            if d <= VISTA:
                if viste.get(kv) != liv:
                    if primo:
                        viste[kv] = liv
                    else:
                        msgs.append((msg_vista(s, verso), "vista:" + kv + ":" + repr(liv)))
            elif d > VISTA * 2:
                viste.pop(kv, None)                          # lontano di nuovo: si potra' riavvisare
    nuovo = {"inviati": sorted(inviati), "viste": viste, "settimana": cur.get("settimana") or (lunedi if primo else None),
             "ultimo_giro": adesso.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%MZ")}
    return msgs, nuovo


def segna(cur, chiave):
    """Aggiorna il cursore dopo un invio riuscito."""
    tipo, resto = chiave.split(":", 1)
    if tipo == "settimana":
        cur["settimana"] = resto
    elif tipo == "ev":
        cur["inviati"] = sorted(set(cur["inviati"]) | {resto})
    elif tipo == "vista":
        sig, verso, liv = resto.split(":", 2)
        cur["viste"][f"{sig}:{verso}"] = float(liv)


def tastiera():
    return json.dumps({"inline_keyboard": [[{"text": "Apri il grafico", "url": SITO}]]})


def invia(token, chat, testo):
    from .notifiche import invia_telegram
    return invia_telegram(token, chat, testo, tastiera())


def esegui(cartella, env=None, adesso=None, invio=True, d1=None):
    env = os.environ if env is None else env
    adesso = adesso or datetime.now(timezone.utc)
    roma = adesso.astimezone(ROMA)
    atteso = giorno_atteso(adesso)
    stati, vecchi = [], []
    for sig, _ in CRYPTO:
        try:
            B = completate(leggi_d1(sig, d1), adesso)
        except Exception as e:                                 # una crypto senza dati non ferma le altre
            log.error("opportunita: %s non letta (%s)", sig, type(e).__name__)
            vecchi.append(sig)
            continue
        if len(B) < 260:
            vecchi.append(sig)
            continue
        if B[-1][0] < atteso:
            vecchi.append(sig)
            continue
        stati.append(stato(sig, B))
    esito = {"giorno": atteso, "crypto": len(stati), "in_ritardo": vecchi}
    if vecchi:
        # dati di ieri non ancora arrivati (giro "orari" saltato o in ritardo): si aspetta il giro dopo
        esito["esito"] = "dati_in_ritardo"
        return esito, []
    cur = leggi_cursore(cartella)
    msgs, nuovo = componi(stati, cur, adesso)
    esito["messaggi"] = len(msgs)
    if not invio:
        esito["esito"] = "anteprima"
        return esito, msgs
    if not (roma.hour * 60 + roma.minute >= 7 * 60 + 45 and roma.hour < 21) and msgs and cur is not None:
        esito["esito"] = "fuori_orario"
        return esito, msgs
    token = env.get("TELEGRAM_BOT_TOKEN")
    chat = env.get("TELEGRAM_OPPORTUNITA_CHAT_ID") or env.get("TELEGRAM_CHAT_ID")
    if not getattr(config, "CANALE_TELEGRAM_AUTO", True) and not env.get("CANALE_TELEGRAM_FORZA"):
        # v9.454 canale manuale: gli eventi si segnano come visti senza mandarli (riaccendendo, niente arretrato)
        salvo = nuovo
        for _testo, chiave in msgs:
            segna(salvo, chiave)
        os.makedirs(cartella, exist_ok=True)
        with open(os.path.join(cartella, CURSORE), "w") as fh:
            json.dump(salvo, fh, ensure_ascii=False, separators=(",", ":"))
        log.info("opportunita: canale Telegram automatico spento, %d messaggi non inviati", len(msgs))
        esito.update(esito="canale_spento", inviati=0)
        return esito, msgs
    if msgs and not (token and chat):
        esito["esito"] = "telegram_non_configurato"
        return esito, msgs
    ok = 0
    salvo = nuovo                    # eventi vecchi gia' segnati; quelli mandati si aggiungono uno a uno
    for testo, chiave in msgs:
        if not invia(token, chat, testo):
            esito["esito"] = "telegram_errore"
            break
        segna(salvo, chiave)
        ok += 1
    else:
        esito["esito"] = "ok"
    esito["inviati"] = ok
    os.makedirs(cartella, exist_ok=True)
    with open(os.path.join(cartella, CURSORE), "w") as fh:
        json.dump(salvo, fh, ensure_ascii=False, separators=(",", ":"))
    return esito, msgs


def main(argv):
    if argv and argv[0] == "anteprima":
        esito, msgs = esegui(os.path.join(argv[1] if len(argv) > 1 else "storico", "segnali"), invio=False)
        print(json.dumps(esito, ensure_ascii=False))
        for t, k in msgs:
            print("-" * 40, k, "\n" + t)
        return 0
    if not argv:
        print(__doc__)
        return 2
    esito, _ = esegui(os.path.join(argv[0], "segnali"))
    print("esito opportunita:", json.dumps(esito, ensure_ascii=False))
    return 1 if esito.get("esito") == "telegram_errore" else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
