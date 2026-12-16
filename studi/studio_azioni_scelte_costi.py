# -*- coding: utf-8 -*-
"""
studio_azioni_scelte_costi.py - AZIONI SCELTE (fino a 20) CONTRO SOLO S&P 500, CON COMMISSIONI VERE (Ya, 16/12/2026:
"troppe azioni che si trovano nello stesso indice dell'SP500, quindi andiamo a pagare il triplo di commissione").

DATI E SCELTA DEI TITOLI: identici a studio_numero_variabile.py, variante TUTTI20 (= regola del sito da dicembre 2026):
  ogni mese le 500 azioni USA piu' scambiate IN QUEL MOMENTO (anche fallite o comprate), filtri del motore, fino a 20
  titoli a pari peso, filtro di mercato sull'S&P 500 (sotto la media a 10 mesi -> liquidita').
NOVITA' DI QUESTO STUDIO: la quota e' simulata in EURO, con il capitale vero di chi la segue:
  - quota = 15% del capitale (Aggressivo); capitali 5.000 / 10.000 / 25.000 / 50.000 euro;
  - commissione FISSA a ordine: 1 euro (broker economico), 2,95 euro, 5 euro; piu' 0,05% di spread su ogni acquisto
    o vendita (titoli grandi e liquidi);
  - ogni titolo comprato, venduto o ripesato = 1 ordine.
DUE MODI DI SEGUIRE LE AZIONI SCELTE (fissati prima di vedere i risultati):
  MENSILE   ogni mese la quota torna a pari peso tra i tenuti (come il sito): ordini su quasi tutti i titoli
  TRIMESTRE  AGGIUNTA DICHIARATA DOPO I PRIMI RISULTATI (troppi ordini): come SOLO_CAMBI ma la lista si aggiorna solo
            ogni 3 mesi (il filtro di mercato resta mensile)
  SOLO_CAMBI si vendono solo i titoli che escono e si comprano solo quelli che entrano (con il ricavato e la
            liquidita'); chi resta non si tocca (pesi liberi di muoversi) -> molti meno ordini
CONTRO: S&P 500 (SPY, dividendi inclusi) con lo stesso filtro di mercato: 1 ordine solo quando il filtro cambia.
NOTA AZIONI INTERE: con 15% di 10.000 euro e 20 titoli ogni titolo vale ~75 euro, meno del prezzo di una sola
  azione di molte societa' USA: senza un broker con frazioni di azione la regola non si puo' seguire. Qui si assume
  il broker con frazioni (il caso piu' favorevole alle azioni scelte).
PERIODI: 2005-2015 studio, 2016-oggi verifica.
USO: python studi/studio_azioni_scelte_costi.py <cartella ramo studio-delistate> <cartella storico (yahoo/SPY.csv)>
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "tools"))
from cot_radar import satellite as S          # noqa: E402
import studio_onesto as O                     # noqa: E402
from studio_numero_variabile import sotto_media   # noqa: E402

QUOTA = 0.15
CAPITALI = (5000, 10000, 25000, 50000)
COMMISSIONI = (0.0, 1.0, 2.95, 5.0)
SPREADS = (0.0005, 0.0015)   # solo spread; spread + cambio euro/dollaro del broker
SPREAD = 0.0005
TETTO = 20


def simula(tt, cand, sp, dal, al, capitale, fee, modo, SPREAD=SPREAD):
    """Valore in euro della quota mese per mese. Ritorna (rendimenti mensili, ordini totali, commissioni totali)."""
    v0 = capitale * QUOTA
    pos, cassa = {}, v0                 # pos: codice -> euro investiti nel titolo
    out, ordini, spese = [], 0, 0.0
    for t in range(dal, al):
        inizio = cassa + sum(pos.values())
        if modo == "SPY":
            dentro = not sotto_media(sp, t)
            if dentro != bool(pos):
                ordini += 1
                tot = cassa + sum(pos.values())
                spese += fee + SPREAD * tot
                tot -= fee + SPREAD * tot
                pos, cassa = ({"SPY": tot}, 0.0) if dentro else ({}, tot)
        else:
            if sotto_media(sp, t):
                scelti = []
            else:
                scelti = [x["t"] for x in cand[t][:TETTO]]
                if modo == "TRIMESTRE" and pos and t % 3:      # tra un trimestre e l'altro non si tocca nulla
                    scelti = list(pos)
            if modo == "MENSILE":
                tot = cassa + sum(pos.values())
                obj = {c: tot / len(scelti) for c in scelti} if scelti else {}
                mese = 0.0
                for c in set(obj) | set(pos):
                    d = abs(obj.get(c, 0) - pos.get(c, 0))
                    if d > 0.01:
                        ordini += 1
                        mese += fee + SPREAD * d
                spese += mese
                tot_dopo = tot - mese
                pos = {c: tot_dopo / len(scelti) for c in scelti} if scelti else {}
                cassa = 0.0 if scelti else tot_dopo
            else:   # SOLO_CAMBI e TRIMESTRE
                for c in [c for c in pos if c not in scelti]:
                    ordini += 1
                    costo = fee + SPREAD * pos[c]
                    spese += costo
                    cassa += pos.pop(c) - costo
                nuovi = [c for c in scelti if c not in pos]
                if nuovi and cassa > 0:
                    ognuno = cassa / len(nuovi)
                    for c in nuovi:
                        ordini += 1
                        costo = fee + SPREAD * ognuno
                        spese += costo
                        pos[c] = ognuno - costo
                    cassa = 0.0
        # rendimento del mese t -> t+1
        nuovo = {}
        for c, e in pos.items():
            if c == "SPY":
                r = sp[t + 1] / sp[t] - 1
            else:
                ti = tt[c][0]
                a, b = ti.p.get(t), ti.p.get(t + 1)
                r = b / a - 1 if a and b and -0.95 <= b / a - 1 <= 3.0 else 0.0
            nuovo[c] = e * (1 + r)
        pos = nuovo
        fine = cassa + sum(pos.values())
        if fine <= 0:                       # le commissioni si sono mangiate tutta la quota
            out.append((S._ym(t + 1), -1.0))
            break
        out.append((S._ym(t + 1), fine / inizio - 1 if inizio > 0 else 0.0))
    return out, ordini, spese


def main():
    cart, cst = sys.argv[1], sys.argv[2]
    el, dati = O.carica(cart)
    tt = O.titoli(dati)
    sp = O.spy_mensile(cst)
    ultimo = min(max(max(x.p) for x, _ in tt.values()) - 1, max(sp) - 1)
    dal = S._n("2005-01")
    print("candidati mese per mese...", flush=True)
    cand = {t: O.scegli(O.universo_onesto(tt, t), t, None) for t in range(dal, ultimo)}
    f = lambda s: f"{s['cagr']:6.1f}%{s['maxdd']:7.1f}%" if s and s["maxdd"] > -99.9 else "  quota azzerata"
    anni = (ultimo - dal) / 12
    print(f"\nperiodo {S._ym(dal)} - {S._ym(ultimo)} ({anni:.0f} anni). Quota = 15% del capitale.")
    print(f"{'':30}{'2005-2015':^15}|{'2016-oggi':^15}| ordini/anno  commissioni/anno (euro)")
    for cap in CAPITALI:
        print(f"\n--- capitale {cap} euro (quota {cap*QUOTA:.0f} euro) ---")
        for spr in SPREADS:
          for fee in COMMISSIONI:
            for modo in ("SPY", "MENSILE", "SOLO_CAMBI", "TRIMESTRE"):
                rs, n, spese = simula(tt, cand, sp, dal, ultimo, cap, fee, modo, spr)
                st = O.stat([x for x in rs if x[0] < "2016-01"])
                vf = O.stat([x for x in rs if x[0] >= "2016-01"])
                print(f"{modo:11} sp {spr*100:.2f}% comm. {fee:4.2f} {f(st)} |{f(vf)} | {n/anni:7.0f}   {spese/anni:9.0f}")


def finestre(a, b, n):
    """Quante finestre mobili di n mesi (su tutte quelle possibili) la serie a batte la serie b, e quante volte il
    drawdown di a dentro la finestra e' peggiore di quello di b. a, b = [(mese, rendimento)] sugli stessi mesi."""
    va, vb = [r for _, r in a], [r for _, r in b]
    vinte = dd_peggio = tot = 0
    for k in range(len(va) - n + 1):
        ca = cb = 1.0
        pa = pb = 1.0
        da = db = 0.0
        for j in range(k, k + n):
            ca *= 1 + va[j]
            cb *= 1 + vb[j]
            pa, pb = max(pa, ca), max(pb, cb)
            da, db = min(da, ca / pa - 1), min(db, cb / pb - 1)
        tot += 1
        vinte += ca > cb
        dd_peggio += da < db - 1e-9
    return vinte, dd_peggio, tot


def dopo_tasse(rs, annuale, t=0.26):
    """Rendimento annuo dopo l'imposta italiana del 26%. annuale=True: guadagni realizzati ogni anno (azioni che
    ruotano), perdite riportate avanti; False: imposta pagata solo alla fine (ETF tenuto)."""
    v, rip, inizio, anno = 1.0, 0.0, 1.0, None
    for ym, r in rs:
        if annuale and anno and ym[:4] != anno:
            gu = v - inizio - rip
            if gu > 0:
                v, rip = v - t * gu, 0.0
            else:
                rip = -gu
            inizio = v
        anno = ym[:4]
        v *= 1 + r
    gu = (v - inizio - rip) if annuale else v - 1
    if gu > 0:
        v -= t * gu
    return (v ** (12 / len(rs)) - 1) * 100


def prova_finestre(tt, cand, sp, dal, al):
    """PROVA DI ROBUSTEZZA: non solo la media, ma QUANTE VOLTE le azioni scelte (SOLO_CAMBI, il modo piu' economico)
    battono l'S&P 500 con lo stesso filtro, su ogni finestra mobile di 12 e 36 mesi dal 2005, e dopo le tasse.
    Spread + cambio 0,15%. REGOLA FISSATA PRIMA: per tenere le azioni scelte servono almeno 6 finestre su 10 vinte a
    3 anni E rendimento dopo tasse migliore in entrambi i periodi, per i capitali tipici (10.000 e 25.000 euro)."""
    print("\n=== QUANTE VOLTE LE AZIONI SCELTE BATTONO L'S&P 500 (finestre mobili, spread+cambio 0,15%) ===")
    print(f"{'':28}{'1 anno: vinte':>15}{'3 anni: vinte':>15}{'3 anni: DD peggiore':>21}"
          f"{'dopo tasse 05-15':>18}{'dopo tasse 16-oggi':>20}")
    for cap in (10000, 25000, 50000):
        for fee in (0.0, 1.0, 2.95):
            a, _, _ = simula(tt, cand, sp, dal, al, cap, fee, "SOLO_CAMBI", 0.0015)
            b, _, _ = simula(tt, cand, sp, dal, al, cap, fee, "SPY", 0.0015)
            if any(r <= -1.0 for _, r in a):
                print(f"capitale {cap:>6} comm. {fee:4.2f}   quota azzerata dalle commissioni")
                continue
            v1, _, t1 = finestre(a, b, 12)
            v3, d3, t3 = finestre(a, b, 36)
            ta = [dopo_tasse([x for x in s_ if x[0] < "2016-01"], ann) for s_, ann in ((a, True), (b, False))]
            tb = [dopo_tasse([x for x in s_ if x[0] >= "2016-01"], ann) for s_, ann in ((a, True), (b, False))]
            print(f"capitale {cap:>6} comm. {fee:4.2f}   {v1 * 10 / t1:5.1f} su 10   {v3 * 10 / t3:5.1f} su 10"
                  f"   {d3 * 10 / t3:5.1f} su 10      {ta[0]:5.1f}% vs {ta[1]:4.1f}%   {tb[0]:5.1f}% vs {tb[1]:4.1f}%")


if __name__ == "__main__":
    main()
    if "--finestre" in sys.argv:
        _el, _d = O.carica(sys.argv[1])
        _tt = O.titoli(_d)
        _sp = O.spy_mensile(sys.argv[2])
        _al = min(max(max(x.p) for x, _ in _tt.values()) - 1, max(_sp) - 1)
        _dal = S._n("2005-01")
        _cand = {t: O.scegli(O.universo_onesto(_tt, t), t, None) for t in range(_dal, _al)}
        prova_finestre(_tt, _cand, _sp, _dal, _al)
