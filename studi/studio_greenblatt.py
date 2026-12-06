# -*- coding: utf-8 -*-
"""
studio_greenblatt.py - LA "FORMULA" DI GREENBLATT (The Big Secret for the Small Investor, 2011) SUI DATI VERI - Ya, 06/12/2026.
Solo studio: non tocca il sito ne' i portafogli.

IDEA DEL LIBRO: comprare aziende insieme "a buon mercato" (rendimento degli utili alto) e "buone" (alto rendimento sul
  capitale investito). Nel libro: 13,9% l'anno contro 7,6% dell'S&P 500 dal 1990 al 2010. Qui si rifa' dal 2010 in poi,
  sull'universo com'era ogni anno (aziende fallite e delistate incluse), con i costi.

DATI (gli stessi degli studi Buffett e "onesto"):
  - bilanci SEC 10-K dal 2009, usati solo dopo la data di deposito (ramo studio-buffett, sec_bilanci_storia.py v8.42);
  - prezzi mensili rettificati di 22.609 titoli USA anche delistati (ramo studio-delistate);
  - capitalizzazione = chiusura corretta solo per i frazionamenti x azioni dichiarate alla SEC (cap_prezzi.json.gz, EODHD).
UNIVERSO (ogni mese): le 500 azioni piu' scambiate dei 12 mesi prima, con bilancio abbinato; esclusi per nome banche,
  assicurazioni e immobiliari (come nel libro, dove sono esclusi i finanziari).

MISURE (note alla fine del mese di scelta):
  - EBIT = utile operativo dell'ultimo 10-K (non piu' vecchio di 18 mesi), deve essere > 0;
  - valore d'impresa = capitalizzazione + debito a lungo - cassa;   RENDIMENTO DEGLI UTILI = EBIT / valore d'impresa;
  - capitale investito = patrimonio netto + debito a lungo - cassa;  RENDIMENTO SUL CAPITALE = EBIT / capitale investito.
    (Il libro usa capitale circolante + immobilizzazioni nette: nei dati SEC raccolti non ci sono, si usa la misura
     dello studio ROIC. Limite dichiarato.)
  - classifica combinata = posizione nel rendimento degli utili + posizione nel rendimento sul capitale (piu' bassa = meglio).

REGOLE FISSATE PRIMA DI VEDERE I RISULTATI
  - scelta UNA VOLTA L'ANNO a fine marzo (i 10-K di dicembre sono gia' depositati), tenuta 12 mesi, pesi uguali
    (come suggerisce il libro: comprare e tenere un anno);
  - G1 = le 30 migliori della classifica combinata;  G2 = il quinto migliore della classifica combinata;
    G3 = le 30 con il rendimento degli utili piu' alto (solo "a buon mercato", per capire da dove viene l'effetto);
  - confronto = tutte le aziende dell'universo con i dati completi, pesi uguali, stessa scelta annuale; piu' SPY;
  - costi: S.COSTO sul giro del portafoglio (come gli altri studi);
  - sviluppo 2010-2017, verifica 2018 in poi; ENTRA solo se batte il confronto in rendimento composto e in
    rendimento/volatilita' in ENTRAMBI i periodi, rende almeno il 2,6% l'anno e la t sul vantaggio mensile in verifica
    e' almeno 2 (stessa regola dello studio Buffett).
USO: python studi/studio_greenblatt.py <cartella delistate> <cartella bilanci SEC con cap_prezzi.json.gz> <cartella storico>
"""
import gzip
import json
import os
import re
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "tools"))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cot_radar import satellite as S                     # noqa: E402
import studio_onesto as O                                # noqa: E402
from studio_buffett import (abbina, carica_bilanci, valore_anno, valore_bil, azioni, fattore,   # noqa: E402
                            fine_mese, rendimento, tstat, _mesi_fra, MIN_RENDIMENTO)

VIA = re.compile(r"\b(BANK|BANCORP|BANCSHARES|FINANCIAL|INSURANCE|REIT|REALTY|TRUST|ASSURANCE)\b")
DAL, CAMBIO = "2010-03", "2018-01"     # prima scelta a fine marzo 2010; verifica dal 2018
N_TOP = 30


def misure(b, fm, cp):
    """(rendimento degli utili, rendimento sul capitale) noti a fine mese 'fm', oppure None."""
    eb = valore_anno(b, ("ebit",), fm)
    if not eb or eb[3] <= 0 or _mesi_fra(eb[1], fm) > 18:
        return None
    fp = eb[1]
    pn = valore_bil(b, ("pn",), fm, fp)
    deb = valore_bil(b, ("debito", "debito_lungo"), fm, fp) or 0.0
    cassa = valore_bil(b, ("cassa",), fm, fp) or 0.0
    a1 = azioni(b, fm)
    if pn is None or not cp or not a1 or _mesi_fra(a1[1], fm) > 6:
        return None
    px = cp["c"].get(fm[:7])
    if not px:
        return None
    cap = px * a1[3] * fattore(cp["s"], a1[1])
    ev, ci = cap + deb - cassa, pn + deb - cassa
    if ev <= 0 or ci <= 0:
        return None
    return eb[3] / ev, eb[3] / ci


def scelte(md):
    """{codice: (ey, roc)} -> {regola: [codici]}."""
    if not md:
        return {}
    c = list(md)
    rk_ey = {x: i for i, x in enumerate(sorted(c, key=lambda x: -md[x][0]))}
    rk_rc = {x: i for i, x in enumerate(sorted(c, key=lambda x: -md[x][1]))}
    comb = sorted(c, key=lambda x: (rk_ey[x] + rk_rc[x], rk_ey[x]))
    return {"G1 formula, migliori 30": comb[:N_TOP],
            "G2 formula, quinto migliore": comb[:max(1, len(comb) // 5)],
            "G3 solo a buon mercato, 30": sorted(c, key=lambda x: -md[x][0])[:N_TOP],
            "Confronto (tutte con dati)": c}


def main():
    cart, csec, cst = sys.argv[1], sys.argv[2], sys.argv[3]
    el, dati = O.carica(cart)
    tt = O.titoli(dati)
    nomi = json.load(open(os.path.join(csec, "sec_nomi.json")))
    scambi = {c: sum(cv.values()) for c, (_, cv) in tt.items()}
    mappa = {t: c for t, c in abbina(el, nomi, scambi).items() if t in tt and not VIA.search((el[t].get("n") or "").upper())}
    bil = carica_bilanci(csec, set(mappa.values()))
    cap = {t: {"c": dict((m, p) for m, p in v["c"]), "s": [tuple(x) for x in v["s"]]}
           for t, v in json.load(gzip.open(os.path.join(csec, "cap_prezzi.json.gz"), "rt")).items()}
    print(f"titoli abbinati a un bilancio: {len(mappa)} (usciti dalla borsa: "
          f"{sum(1 for t in mappa if el[t]['stato'] == 'delistata')}); con prezzi per la capitalizzazione: {len(cap)}")
    spy = O.spy_mensile(cst)
    ultimo_m = max(max(x.p) for x, _ in tt.values()) - 1
    t0 = S._n(DAL)
    serie, prima, scelta, copertura = {}, {}, {}, []
    for t in range(t0, ultimo_m):
        ym = S._ym(t)
        if ym.endswith("-03") or not scelta:         # nuova scelta una volta l'anno, a fine marzo
            fm = fine_mese(ym)
            md = {}
            for x in O.universo_onesto(tt, t):
                c = x.t
                if c in mappa and mappa[c] in bil:
                    m = misure(bil[mappa[c]], fm, cap.get(c))
                    if m:
                        md[c] = m
            copertura.append((ym[:4], len(md)))
            scelta = scelte(md)
        for k, cod in scelta.items():
            r, prima[k] = rendimento(tt, sorted(cod), t, prima.get(k, {}))
            serie.setdefault(k, []).append((S._ym(t + 1), r, len(cod)))
        a, b = spy.get(t), spy.get(t + 1)
        serie.setdefault("SPY", []).append((S._ym(t + 1), b / a - 1 if a and b else 0.0, 1))
    print("aziende con dati completi a ogni scelta annuale:", dict(copertura))
    print(f"periodo {S._ym(t0 + 1)} - {S._ym(ultimo_m)}")
    rif = "Confronto (tutte con dati)"
    print(f"\n{'':32}{'SVILUPPO 2010-2017':^30}|{'VERIFICA 2018+':^30}|")
    print(f"{'':32}" + ("  CAGR   Vol  MaxDD   R/V  tit|" * 2) + "  t verif.")
    ris = {}
    for k, rs in serie.items():
        st = [(m, r) for m, r, _ in rs if m < CAMBIO]
        ve = [(m, r) for m, r, _ in rs if m >= CAMBIO]
        n1 = sum(n for m, _, n in rs if m < CAMBIO) / max(1, len(st))
        n2 = sum(n for m, _, n in rs if m >= CAMBIO) / max(1, len(ve))
        ris[k] = (O.stat(st), O.stat(ve), n1, n2)
    esiti = {}
    for k, (a, b, n1, n2) in ris.items():
        ex = [r - q for (m, r, _), (_, q, _) in zip(serie[k], serie[rif]) if m >= CAMBIO]
        tv = tstat(ex)
        esito = ""
        if k.startswith("G"):
            ra, rb = ris[rif][0], ris[rif][1]
            ok = bool(a and b and a["cagr"] > ra["cagr"] and b["cagr"] > rb["cagr"] and (a["rv"] or 0) > ra["rv"]
                      and (b["rv"] or 0) > rb["rv"] and min(a["cagr"], b["cagr"]) >= MIN_RENDIMENTO and tv >= 2)
            esito = "  ENTRA" if ok else "  scartata"
            esiti[k] = ok
        f = lambda s, n: (f"{s['cagr']:6.1f}{s['vol']:6.1f}{s['maxdd']:7.1f}{(s['rv'] or 0):6.2f}{n:5.0f}|"  # noqa: E731
                          if s else f"{'(vuota)':^30}|")
        print(f"{k:32}{f(a, n1)}{f(b, n2)}{tv:6.2f}{esito}")
    # rendimento anno per anno (aprile -> marzo), per vedere i periodi lunghi sotto il confronto di cui parla il libro
    print("\nANNO PER ANNO (da aprile a marzo, %):")
    chiavi = [k for k in serie if k != "SPY"] + ["SPY"]
    print(f"{'anno':8}" + "".join(f"{k[:14]:>16}" for k in chiavi))
    anni = sorted({m[:4] for m, _, _ in serie["SPY"]})
    for an in anni:
        riga = []
        for k in chiavi:
            v = 1.0
            for m, r, _ in serie[k]:
                if (m[:4] == an and m[5:7] >= "04") or (m[:4] == str(int(an) + 1) and m[5:7] <= "03"):
                    v *= 1 + r
            riga.append(f"{(v - 1) * 100:16.1f}")
        print(f"{an:8}" + "".join(riga))
    print("\nESITI:", json.dumps(esiti))


if __name__ == "__main__":
    main()
