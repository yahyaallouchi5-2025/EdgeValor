"""v9.568 schede azienda: dati di un'altra societa' buttati anche quando la descrizione e' giusta; ISIN delle correzioni validi."""
import json
import os
import tempfile
from datetime import date
from unittest import mock

from cot_radar import profili as P

RAD = os.path.join(os.path.dirname(__file__), "..", "cot_radar")
BASE = {"it": None, "en": None, "ceo": [], "borse": [], "acq": [], "da": [], "dip": [], "isin": []}
MIND = dict(BASE, nome="Mindbody", sede="San Luis Obispo", paese="Stati Uniti d'America", web="https://mindbodyonline.com", fond="2001")
MEDIO = dict(BASE, nome="Mediobanca", sede="Milano", paese="Italia", web="https://www.mediobanca.com", fond="1946", isin=["IT0000062957"])


def _giro(trovato):
    cart = tempfile.mkdtemp()
    D = {"Q1": MIND, "Q2": MEDIO}
    with mock.patch.object(P, "trova_item", lambda lotto: {"MB.MI": "Q1"}), \
            mock.patch.object(P, "fatti", lambda q: {x: D[x] for x in q}), \
            mock.patch.object(P, "per_nome", lambda l: {"MB.MI": trovato} if trovato else {}), \
            mock.patch.object(P, "riassunto", lambda u: None), mock.patch.object(P, "traduci", lambda d: d), \
            mock.patch.object(P, "desc_da_wikipedia", lambda *a, **k: {"testo": "Mediobanca è una banca italiana.", "lingua": "it", "url": "u"}):
        P.aggiorna(cart, oggi=date(2026, 12, 23), el=[{"t": "MB.MI", "nome": "Mediobanca"}], pausa=0)
    return json.load(open(os.path.join(cart, "pubblico", "profili", "MB.MI.json"), encoding="utf-8"))


def test_elemento_sbagliato_sostituito_con_quello_giusto():
    p = _giro("Q2")
    assert (p["sede"], p["paese"], p["isin"]) == ("Milano", "Italia", "IT0000062957") and "Mediobanca" in p["desc"]["testo"]


def test_elemento_sbagliato_senza_alternativa_lascia_vuoto():
    p = _giro(None)
    assert p["sede"] is None and p["sito"] is None and p["paese"] is None and p["desc"]


def test_certificato_americano_non_e_l_isin_del_titolo():
    assert P.scegli_isin(["US4567881085"], "INFY.NS") is None
    assert P.scegli_isin(["NL0010273215"], "STMMI.MI") == "NL0010273215"


def test_isin_delle_correzioni_con_cifra_di_controllo_giusta():
    def valido(i):
        s = "".join(str(int(c, 36)) for c in i[:-1])
        t = sum(sum(divmod(int(c) * (2 if k % 2 == 0 else 1), 10)) for k, c in enumerate(reversed(s)))
        return len(i) == 12 and (10 - t % 10) % 10 == int(i[-1])
    C = json.load(open(os.path.join(RAD, "correzioni_profili.json"), encoding="utf-8"))
    assert not [(t, m["isin"]) for t, m in C.items() if m.get("isin") and not valido(m["isin"])]
    assert C["GE"]["isin"] == "US3696043013" and C["NG.L"]["isin"] == "GB00BDR05C01"
