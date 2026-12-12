# -*- coding: utf-8 -*-
"""v9.364 titoli dei grandi investitori aggiunti da soli all'elenco dell'Azionario (elenco_extra.py)."""
import json
import os
import tempfile
import unittest
from datetime import date

from cot_radar import azioni as A
from cot_radar import elenco_extra as E

OGGI = date(2026, 12, 12)


def cartella_con(mil):
    c = tempfile.mkdtemp()
    os.makedirs(os.path.join(c, "pubblico"))
    with open(os.path.join(c, "pubblico", "miliardari.json"), "w") as f:
        json.dump(mil, f)
    return c


MIL = {"investitori": [{"pos": [{"t": "AAPL", "nome": "APPLE INC"}, {"t": "EWY", "nome": "ISHARES INC"}, {"t": None, "nome": "SENZA"}],
                        "vendute": [{"t": "ALLY", "nome": "ALLY FINL INC"}], "mosse": [{"t": "brk.b", "nome": "BERKSHIRE"}]}],
       "piu_venduti": [{"t": "ZZZZ", "nome": "NON ESISTE"}, {"t": "TROPPOLUNGO1", "nome": "x"}]}


def finta(t):
    return {"EWY": {"nome": "iShares MSCI South Korea ETF", "tipo": "etf", "s": "ETF"},
            "ALLY": {"nome": "Ally Financial Inc.", "tipo": "azione", "s": "fin"}, "MUTA": False}.get(t)


class ElencoExtra(unittest.TestCase):
    def test_mostrati_normalizza_e_scarta(self):
        m = E.mostrati(cartella_con(MIL))
        self.assertEqual(sorted(m), ["AAPL", "ALLY", "BRK-B", "EWY", "ZZZZ"])

    def test_aggiunge_solo_i_mancanti_e_ricorda_i_non_trovati(self):
        c = cartella_con(MIL)
        chiesti = []

        def get(t):
            chiesti.append(t)
            return finta(t)
        r = E.aggiorna(c, ["AAPL", "BRK-B"], OGGI, get=get, pausa=0)
        self.assertEqual((chiesti, r["aggiunti"]), (["ALLY", "EWY", "ZZZZ"], ["ALLY", "EWY"]))
        t = {x["t"]: x for x in E.titoli(c)}
        self.assertEqual(t["EWY"], {"t": "EWY", "nome": "iShares MSCI South Korea ETF", "s": "ETF", "l": ["grandi"]})
        self.assertEqual(t["ALLY"]["s"], "fin")
        # secondo giro: niente da chiedere (i trovati restano, il non trovato si riprova solo dopo RIPROVA giorni)
        chiesti.clear()
        E.aggiorna(c, ["AAPL", "BRK-B"], OGGI, get=get, pausa=0)
        self.assertEqual(chiesti, [])
        E.aggiorna(c, ["AAPL", "BRK-B"], date(2027, 1, 5), get=get, pausa=0)
        self.assertEqual(chiesti, ["ZZZZ"])

    def test_fonte_muta_non_segna_il_ticker_come_inesistente(self):
        c = cartella_con({"investitori": [{"pos": [{"t": "MUTA", "nome": "x"}]}]})
        E.aggiorna(c, [], OGGI, get=finta, pausa=0)
        self.assertEqual((E.titoli(c), E._leggi(c)["no"]), ([], {}))

    def test_un_titolo_aggiunto_resta_anche_se_sparisce_dai_portafogli(self):
        c = cartella_con(MIL)
        E.aggiorna(c, ["AAPL", "BRK-B"], OGGI, get=finta, pausa=0)
        with open(os.path.join(c, "pubblico", "miliardari.json"), "w") as f:
            json.dump({"investitori": []}, f)
        E.aggiorna(c, ["AAPL"], OGGI, get=finta, pausa=0)
        self.assertEqual(sorted(x["t"] for x in E.titoli(c)), ["ALLY", "EWY"])

    def test_file_mancante_o_rotto(self):
        c = tempfile.mkdtemp()
        self.assertEqual((E.titoli(c), E.mostrati(c)), ([], {}))
        with open(os.path.join(c, E.FILE), "w") as f:
            f.write("{rotto")
        self.assertEqual(E.titoli(c), [])


class ElencoAzioni(unittest.TestCase):
    def tearDown(self):
        A.EXTRA[:] = []

    def test_elenco_comprende_gli_extra_senza_doppioni(self):
        base = A.elenco()
        c = cartella_con(MIL)
        E.aggiorna(c, [x["t"] for x in base], OGGI, get=finta, pausa=0)
        self.assertEqual(A.carica_extra(c), 2)
        tutti = A.elenco()
        self.assertEqual(len(tutti), len(base) + 2)
        ewy = [x for x in tutti if x["t"] == "EWY"][0]
        self.assertEqual((ewy["l"], ewy["s"], A.area("EWY")), (["grandi"], "ETF", "usa"))
        self.assertIn("grandi", A.LISTINI)
        # un extra uguale a un titolo del CSV non entra due volte
        A.EXTRA.append({"t": base[0]["t"], "nome": "doppione", "s": "tech", "l": ["grandi"]})
        self.assertEqual(len(A.elenco()), len(base) + 2)


if __name__ == "__main__":
    unittest.main()
