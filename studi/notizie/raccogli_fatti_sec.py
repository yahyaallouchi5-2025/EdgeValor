# -*- coding: utf-8 -*-
"""
raccogli_fatti_sec.py - RACCOLTA dei fatti ufficiali delle aziende USA del sito, per misurare quali notizie contano davvero.

PERCHE' (Ya, 30/12/2026: l'agente delle notizie "deve fare dei ragionamenti strategici", "acquisti importanti da CEO o aziende, previsione
di una cattiva o positiva notizia"): prima di farglielo dire si misura che cosa e' successo al titolo dopo ogni tipo di fatto.
Questo passo scarica e basta; i conti si fanno fuori, con i prezzi del ramo "azioni".

FONTI (SEC, dati pubblici): archivi trimestrali dei moduli 3/4/5 (acquisti e vendite di dirigenti, consiglieri e grandi azionisti) e
elenco dei depositi di ogni azienda (8-K con le voci, 13D, offerte di acquisto, bilanci in ritardo, nuove azioni...).
USCITA: studio_out/fatti_sec.json.gz
  acq = [ticker, data di deposito, data operazione, chi (CIK), ruolo, prezzo, azioni, possedute dopo, D/I]
        ruolo: lettere O dirigente, D consigliere, T oltre il 10%, C amministratore delegato, F direttore finanziario
  ven = {ticker: {mese di deposito: [valore venduto, persone, valore di CEO e CFO]}}
  fatti = {ticker: [[data, ora UTC, modulo, voci]]}
USO: python studi/raccogli_fatti_sec.py   (SEC_CONTATTO solo dai Secrets)
"""
import csv
import gzip
import io
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
import zipfile
from datetime import date

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cot_radar import fondamentali as F   # noqa: E402
from studio_insider_base import URL_SEC, _data, _tabella   # noqa: E402

DAL = 2010
MODULI = re.compile(r"^(8-K(/A)?|SC 13D(/A)?|SCHEDULE 13D(/A)?|NT 10-[KQ]|DEFM14A|PREM14A|SC TO-[TI]|SC 14D9|425|S-4|424B5|10-K(/A)?|10-Q|25|15-12B)$")
CEO = re.compile(r"\b(CEO|C\.E\.O|CHIEF EXECUTIVE|PRINCIPAL EXECUTIVE|PRESIDENT (AND|&) CEO)\b", re.I)
CFO = re.compile(r"\b(CFO|C\.F\.O|CHIEF FINANCIAL|PRINCIPAL FINANCIAL)\b", re.I)
PAUSA = .13                      # la SEC accetta 10 richieste al secondo


def _get(url, ua, timeout=120):
    for n in range(3):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": ua, "Accept-Encoding": "identity"})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            time.sleep(2 + 4 * n)
        except Exception:                                       # noqa: BLE001
            time.sleep(2 + 4 * n)
    return None


def _n(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def moduli4(q, ua, per_cik, acq, ven):
    grezzo = None
    for u in URL_SEC:
        grezzo = _get(u.format(q=q), ua)
        if grezzo:
            break
    if not grezzo:
        print(q, "non scaricato", flush=True)
        return
    z = zipfile.ZipFile(io.BytesIO(grezzo))
    dep, chi = {}, {}
    for x in _tabella(z, "SUBMISSION.TSV"):
        try:
            t = per_cik.get(int(x.get("ISSUERCIK") or 0))
        except ValueError:
            t = None
        d = _data(x.get("FILING_DATE"))
        if t and d and str(x.get("DOCUMENT_TYPE", "")).startswith("4"):
            dep[x.get("ACCESSION_NUMBER")] = (t, d)
    for x in _tabella(z, "REPORTINGOWNER.TSV"):
        a = x.get("ACCESSION_NUMBER")
        if a in dep and a not in chi:
            r, tit = str(x.get("RPTOWNER_RELATIONSHIP") or ""), str(x.get("RPTOWNER_TITLE") or "")
            s = ("O" if "Officer" in r else "") + ("D" if "Director" in r else "") + ("T" if "TenPercent" in r else "")
            chi[a] = (x.get("RPTOWNERCIK"), s + ("C" if CEO.search(tit) else "") + ("F" if CFO.search(tit) else ""))
    n = 0
    vv = {}
    for x in _tabella(z, "NONDERIV_TRANS.TSV"):
        a = x.get("ACCESSION_NUMBER")
        if a not in dep or a not in chi:
            continue
        c = str(x.get("TRANS_CODE", "")).strip().upper()
        if c not in ("P", "S"):
            continue
        q1, p1 = _n(x.get("TRANS_SHARES")), _n(x.get("TRANS_PRICEPERSHARE"))
        if not q1 or not p1:
            continue
        t, d = dep[a]
        k, r = chi[a]
        if c == "P":
            acq.append([t, d, _data(x.get("TRANS_DATE")), k, r, round(p1, 4), round(q1, 2), _n(x.get("SHRS_OWND_FOLWNG_TRANS")),
                        str(x.get("DIRECT_INDIRECT_OWNERSHIP") or "")[:1]])
            n += 1
        else:
            v = vv.setdefault((t, d[:7]), [0, set(), 0])
            v[0] += q1 * p1
            v[1].add(k)
            if "C" in r or "F" in r:
                v[2] += q1 * p1
    for (t, m), v in vv.items():
        w = ven.setdefault(t, {}).setdefault(m, [0, 0, 0])
        w[0] += round(v[0])
        w[1] += len(v[1])
        w[2] += round(v[2])
    print(q, "depositi", len(dep), "acquisti", n, flush=True)
    time.sleep(.4)


def depositi(cik, ua):
    out = []

    def agg(f):
        for i, m in enumerate(f.get("form") or []):
            d = f["filingDate"][i]
            if d >= f"{DAL}-01-01" and MODULI.match(m):
                out.append([d, str(f["acceptanceDateTime"][i])[11:16], m, f["items"][i] or ""])
    j = _get(f"https://data.sec.gov/submissions/CIK{cik:010d}.json", ua, 60)
    time.sleep(PAUSA)
    if not j:
        return None
    j = json.loads(j)
    agg(j["filings"]["recent"])
    for f in j["filings"].get("files") or []:
        if f.get("filingTo", "9999") < f"{DAL}-01-01":
            continue
        k = _get("https://data.sec.gov/submissions/" + f["name"], ua, 60)
        time.sleep(PAUSA)
        if k:
            agg(json.loads(k))
    return sorted(out)


def main():
    ua = F._ua()
    if not ua:
        raise SystemExit("manca SEC_CONTATTO")
    base = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    with open(os.path.join(base, "studi", "titoli_fatti.csv"), encoding="utf-8") as fh:
        tit = {r[0]: int(r[1]) for r in csv.reader(fh) if len(r) == 2}
    per_cik = {}
    for t, c in tit.items():
        per_cik.setdefault(c, t)
    acq, ven, fatti = [], {}, {}
    t0 = time.time()
    oggi = date.today()
    for i, (t, c) in enumerate(sorted(tit.items())):
        try:
            f = depositi(c, ua)
        except Exception as e:                                  # noqa: BLE001
            print(t, "depositi non letti", type(e).__name__, flush=True)
            f = None
        if f is not None:
            fatti[t] = f
        if i % 100 == 99:
            print(i + 1, "aziende", round(time.time() - t0), "s", flush=True)
    os.makedirs("studio_out", exist_ok=True)

    def salva():
        with gzip.open("studio_out/fatti_sec.json.gz", "wt", encoding="utf-8") as fh:
            json.dump({"v": 1, "agg": oggi.isoformat(), "acq": acq, "ven": ven, "fatti": fatti}, fh, separators=(",", ":"))
    salva()
    print("fatti:", sum(len(v) for v in fatti.values()), "di", len(fatti), "aziende", round(time.time() - t0), "s", flush=True)
    for anno in range(DAL, oggi.year + 1):
        for q in range(1, 5):
            if (anno, q) >= (oggi.year, (oggi.month - 1) // 3 + 1):
                break
            if time.time() - t0 > 5200:
                print("tempo finito a", anno, q)
                break
            try:
                moduli4(f"{anno}q{q}", ua, per_cik, acq, ven)
            except Exception as e:                              # noqa: BLE001
                print(anno, q, "saltato", type(e).__name__, e, flush=True)
        salva()
    print("acquisti:", len(acq), "aziende con vendite:", len(ven), round(time.time() - t0), "s", flush=True)


if __name__ == "__main__":
    main()
