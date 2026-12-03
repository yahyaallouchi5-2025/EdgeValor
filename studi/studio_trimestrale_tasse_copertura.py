# -*- coding: utf-8 -*-
"""
studio_trimestrale_tasse_copertura.py - v9.175 INTERVENTI SUL PORTAFOGLIO (Ya, 03/12/2026: "i 5 interventi, chiudi").

DUE DOMANDE, regole fissate PRIMA di guardare i numeri (non si cambiano dopo):

A) FALSI SEGNALI E CONTROLLO MENSILE vs TRIMESTRALE, DOPO LE TASSE
   - "falso segnale" (whipsaw) = un mercato esce per il filtro di trend e RIENTRA entro 2 controlli mensili:
     si conta quante volte succede per profilo e quanto costa (ordini in piu').
   - varianti: M = come il sito (controllo del trend ogni mese, ribilancio lento);
               T = controllo del trend SOLO a inizio trimestre (gennaio, aprile, luglio, ottobre).
   - misura: come il sito (euro senza copertura, liquidita' al tasso BCE, acquisto prudente, azioni scelte = S&P 500,
     costi 0,10%) e DOPO LE TASSE italiane del regime amministrato (simula_tasse: 26%, Treasury 12,5%, zainetto
     per ETC e redditi diversi, bollo 0,2%), vendendo tutto l'ultimo giorno.
   - T entra solo se FUORI CAMPIONE (2016+) il rendimento NETTO annuo migliora di almeno 0,3 punti E il drawdown non
     peggiora di oltre 1 punto, E nello STUDIO (2006-2015) il netto non scende di oltre 0,3 punti.

B) TREASURY COPERTI DAL CAMBIO (per l'investitore in euro)
   - variante H = la quota Treasury 10 anni (US10Y) in un ETF con copertura EUR: rendimento dell'ETF in dollari + la
     differenza tra tasso BCE e T-bill USA a 3 mesi (costo/guadagno della copertura), senza effetto del cambio.
     Costo in piu' dell'ETF coperto: 0,10% l'anno.
   - H entra solo se FUORI CAMPIONE il rapporto rendimento/volatilita' migliora E il drawdown non peggiora di oltre
     1 punto, E nello STUDIO il rapporto non scende di oltre 0,05.

USO: python studi/studio_trimestrale_tasse_copertura.py <cartella storico>  -> studi/risultati_trimestrale_copertura.txt
"""
import csv
import os
import sys
from datetime import date

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from cot_radar import portafogli as P          # noqa: E402

TAGLIO = "2016-01-01"
TER_COPERTURA = 0.10                           # % l'anno in piu' per la classe coperta


def piano(prof, g, giorni, trimestrale=False):
    """Calendario come il sito (ribilancio lento). trimestrale=True: il trend si guarda solo a inizio trimestre,
    negli altri mesi resta la composizione decisa al trimestre."""
    out, prec, storia, ult = {}, None, [], None
    for i in giorni:
        if trimestrale and ult is not None and g.date[i][5:7] not in P.TRIMESTRI:
            storia.append((g.date[i], ult))
            continue
        pesi, _, _ = P.scegli(prof, g, i, {})
        insieme = frozenset(k for k in pesi if k != "CASH")
        if prec is None or insieme != prec or g.date[i][5:7] in P.TRIMESTRI:
            out[i] = pesi
        prec, ult = insieme, pesi
        storia.append((g.date[i], pesi))
    return out, storia


def falsi_segnali(storia):
    """Uscite per trend seguite da un rientro entro 2 controlli: (falsi, uscite totali)."""
    dentro = [set(k for k, w in p.items() if k != "CASH" and w > 0) for _, p in storia]
    falsi = uscite = 0
    for j in range(1, len(dentro)):
        for k in dentro[j - 1] - dentro[j]:
            uscite += 1
            if any(k in dentro[x] for x in range(j + 1, min(j + 3, len(dentro)))):
                falsi += 1
    return falsi, uscite


def leggi_serie(cartella, nome):
    with open(os.path.join(cartella, nome + ".csv"), encoding="utf-8") as f:
        rd = csv.reader(f)
        next(rd, None)
        return {r[0]: float(r[1]) for r in rd if len(r) == 2 and r[1] not in ("", ".")}


def ief_coperto(px, fx, te, tb):
    """Prezzo sintetico in dollari che, convertito in euro, rende come l'ETF IEF coperto: IEF x (cambio/cambio0)
    x carry (tasso BCE - T-bill - TER) maturato giorno per giorno."""
    out, f0, ult_fx, ult_te, ult_tb, carry, d_prec = [], None, None, 0.0, 0.0, 1.0, None
    for d, p in px["IEF"]:
        ult_fx = fx.get(d, ult_fx)
        ult_te = te.get(d, ult_te)
        ult_tb = tb.get(d, ult_tb)
        if not ult_fx:
            continue
        if d_prec:
            gg = (date.fromisoformat(d) - date.fromisoformat(d_prec)).days
            carry *= (1 + (ult_te - ult_tb - TER_COPERTURA) / 100) ** (gg / 365)
        f0 = f0 or ult_fx
        out.append((d, p * ult_fx / f0 * carry))
        d_prec = d
    return out


def misura(g, curva, liq=None):
    a = [(d, v) for d, v in curva if d < TAGLIO]
    b = [(d, v) for d, v in curva if d >= TAGLIO]
    return P.statistiche(a, liq), P.statistiche(b, liq)


def netto(g, piani, i0, i1, fx, te, sost):
    """Rendimento annuo netto (vendendo tutto alla fine) e drawdown della curva netta tra gli indici i0 e i1."""
    pi = {i: w for i, w in piani.items() if i0 <= i < i1}
    if i0 not in pi:                                     # parte con la composizione in vigore
        prima = [i for i in piani if i < i0]
        if prima:
            pi[i0] = piani[max(prima)]
    gg = P.Griglia({t: [(d, v) for d, v in s if d <= g.date[i1 - 1]] for t, s in g._px.items()})
    curva, fin, tasse = P.simula_tasse(gg, pi, i0, sostituisci=sost, fx=fx, tassi=te)
    anni = (date.fromisoformat(g.date[i1 - 1]) - date.fromisoformat(g.date[i0])).days / 365.25
    dd, _ = P._dd_rec(curva)
    return ((fin / 100) ** (1 / anni) - 1) * 100, dd


def main():
    cartella = sys.argv[1]
    px = P.prezzi(scarica=None, cartella=cartella)
    fx, te = P.cambio_eur(cartella), P.tassi_eur(cartella)
    tb = leggi_serie(cartella, "DTB3")
    px["IEF_H"] = ief_coperto(px, fx, te, tb)
    g = P.Griglia(px)
    g._px = px
    giorni = P.date_ribilancio(g)
    i_taglio = next(i for i, d in enumerate(g.date) if d >= TAGLIO)
    righe = [f"STUDIO MENSILE vs TRIMESTRALE (dopo le tasse) e TREASURY COPERTI - {date.today().isoformat()}",
             f"Periodo {g.date[giorni[0]]} - {g.date[-1]}. Misura del sito: euro, liquidita' al tasso BCE, acquisto "
             "prudente, azioni scelte = S&P 500, costi 0,10%. STUDIO = fino al 2015, VERIFICA = dal 2016.", ""]
    sost = {"AZ": "SPY"}
    esiti = {}
    for prof in P.PROFILI:
        pid = prof["id"]
        righe.append(f"=== {prof['nome']} ===")
        pm, sm = piano(prof, g, giorni)
        pt, st = piano(prof, g, giorni, trimestrale=True)
        fm, um = falsi_segnali(sm)
        ft, ut = falsi_segnali(st)
        anni = (len(g.date) - giorni[0]) / 252
        righe.append(f"A) falsi segnali (esce e rientra entro 2 mesi): mensile {fm} su {um} uscite "
                     f"({fm / anni:.1f} l'anno) | trimestrale {ft} su {ut} ({ft / anni:.1f} l'anno)")
        r = {}
        for nome, pi in (("M", pm), ("T", pt)):
            s_n, s_dd = netto(g, pi, giorni[0], i_taglio, fx, te, sost)
            v_n, v_dd = netto(g, pi, i_taglio, len(g.date), fx, te, sost)
            r[nome] = (s_n, s_dd, v_n, v_dd)
            righe.append(f"   {nome}: netto annuo studio {s_n:5.2f}%  dd {s_dd:6.1f}% | verifica {v_n:5.2f}%  dd {v_dd:6.1f}%")
        m, t = r["M"], r["T"]
        ok_t = t[2] >= m[2] + 0.3 and t[3] >= m[3] - 1 and t[0] >= m[0] - 0.3
        esiti[pid + "_T"] = ok_t
        righe.append(f"   ESITO trimestrale: {'ENTRA' if ok_t else 'scartato (resta il mensile)'}")
        # B) Treasury coperti
        lordo = {}
        for nome, s in (("senza copertura", dict(sost)), ("coperti (H)", dict(sost, US10Y="IEF_H"))):
            c = P.simula_prudente(g, pm, giorni[0], sostituisci=s, fx=fx, tassi=te)
            lordo[nome] = misura(g, c)
        rv = lambda x: x["cagr"] / x["vol"] if x["vol"] else 0
        for nome, (a, b) in lordo.items():
            righe.append(f"B) Treasury {nome:16}: studio {a['cagr']:5.2f}% vol {a['vol']:4.1f} dd {a['maxdd']:6.1f} R/V {rv(a):.3f}"
                         f" | verifica {b['cagr']:5.2f}% vol {b['vol']:4.1f} dd {b['maxdd']:6.1f} R/V {rv(b):.3f}")
        (a0, b0), (a1, b1) = lordo["senza copertura"], lordo["coperti (H)"]
        ok_h = rv(b1) > rv(b0) and b1["maxdd"] >= b0["maxdd"] - 1 and rv(a1) >= rv(a0) - 0.05
        esiti[pid + "_H"] = ok_h
        righe.append(f"   ESITO Treasury coperti: {'ENTRA' if ok_h else 'scartato (restano senza copertura)'}")
        righe.append("")
    righe.append("ESITI: " + ", ".join(f"{k} {'ENTRA' if v else 'no'}" for k, v in esiti.items()))
    testo = "\n".join(righe)
    print(testo)
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "risultati_trimestrale_copertura.txt"), "w",
              encoding="utf-8") as fh:
        fh.write(testo + "\n")


if __name__ == "__main__":
    main()
