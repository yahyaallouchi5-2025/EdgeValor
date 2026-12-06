# -*- coding: utf-8 -*-
"""
studio_pesi_minimi.py - v9.270 (Gemini/Ya, 06/12/2026): le quote sotto il 3% (es. petrolio WTI al 2,1%) servono?

REGOLE FISSATE PRIMA (come gli altri studi):
  - misura del sito: euro, acquisto prudente, Treasury coperti, liquidita' al tasso BCE, costo 0,10%, difesa e freno attivi;
  - varianti: V1 = quote sotto SOGLIA -> liquidita'; V2 = quote sotto SOGLIA ridistribuite in proporzione sugli altri
    mercati tenuti (liquidita' esclusa); SOGLIA 3% (e 2% come controllo);
  - si adotta solo se: R/V fuori campione (dal 2016) migliora, drawdown fuori campione non peggiora oltre 1 punto,
    R/V dello studio (2006-2015) non peggiora oltre 0,05, rendimento fuori campione >= 90% di quello attuale.
Uso: python3 studi/studio_pesi_minimi.py <cartella storico> <satellite.json>
"""
import sys, json
sys.path.insert(0, '.')
from cot_radar import portafogli as P

cart, satf = sys.argv[1], sys.argv[2]
px = P.prezzi(scarica=None, cartella=cart)
ss = P.serie_satellite(json.load(open(satf)), [d for d, _ in px['SPY']])
if ss:
    px['SAT'] = ss
fx, te = P.cambio_eur(cart), P.tassi_eur(cart)
ih = P.ief_coperto(px['IEF'], fx, te, P.tassi_usa(cart))
if ih:
    px['IEF_H'] = ih
g = P.Griglia(px)
giorni = P.date_ribilancio(g)
P.CRESCITA_CALO.update(P.fasi_crescita(cart))
sost = P._coperti(g, fx, {'AZ': 'SPY'})


def taglia(pesi, soglia, modo):
    """Toglie le quote (liquidita' esclusa) sotto 'soglia' punti: in liquidita' (V1) o sugli altri mercati (V2)."""
    piccole = {k: w for k, w in pesi.items() if k != 'CASH' and 0 < w * 100 < soglia}
    if not piccole:
        return pesi
    out = {k: w for k, w in pesi.items() if k not in piccole}
    q = sum(piccole.values())
    altri = {k: w for k, w in out.items() if k != 'CASH' and w > 0}
    if modo == 'cash' or not altri:
        out['CASH'] = out.get('CASH', 0) + q
    else:
        t = sum(altri.values())
        for k, w in altri.items():
            out[k] = w + q * w / t
    return out


def piano(pr, soglia=None, modo=None):
    out, prec, n_piccole = {}, None, 0
    for i in giorni:
        pesi, _, _ = P.scegli(pr, g, i, {})
        if soglia:
            n_piccole += sum(1 for k, w in pesi.items() if k != 'CASH' and 0 < w * 100 < soglia)
            pesi = taglia(pesi, soglia, modo)
        ins = frozenset(k for k in pesi if k != 'CASH')
        if pr.get('difesa_calo') and P.CRESCITA_CALO.get(P._mese_meno(g.date[i][:7], 1)):
            ins |= {'_difesa'}
        if pr.get('freno_tech') and P.tecnologia_debole(g, i):
            ins |= {'_tech'}
        if prec is None or ins != prec or g.date[i][5:7] in P.TRIMESTRI:
            out[i] = pesi
        prec = ins
    return out, n_piccole


def stat(out):
    c = P.simula_prudente(g, out, giorni[0], sostituisci=sost, fx=fx, tassi=te)
    st, oo = P.statistiche(P._tagli(c, al='2015-12-31')), P.statistiche(P._tagli(c, dal=P.OOS_DAL))
    rv = lambda s: round(s['cagr'] / s['vol'], 3) if s['vol'] else None
    return {'oos': (oo['cagr'], oo['vol'], oo['maxdd'], rv(oo)), 'studio': (st['cagr'], st['maxdd'], rv(st)),
            'tot': (P.statistiche(c)['cagr'], P.statistiche(c)['maxdd'])}


for prof in P.PROFILI:
    base, _ = piano(prof)
    b = stat(base)
    print(prof['id'], 'ATTUALE', b)
    for soglia in (3, 2):
        for modo in ('cash', 'altri'):
            o, n = piano(prof, soglia, modo)
            r = stat(o)
            ok = (r['oos'][3] > b['oos'][3] and r['oos'][2] >= b['oos'][2] - 1 and r['studio'][2] >= b['studio'][2] - 0.05
                  and r['oos'][0] >= 0.9 * b['oos'][0])
            print('  soglia %d%% %-5s quote piccole %3d' % (soglia, modo, n), r, 'ADOTTABILE' if ok else 'no')
