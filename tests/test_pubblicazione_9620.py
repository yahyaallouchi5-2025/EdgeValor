# -*- coding: utf-8 -*-
"""v9.620 chiave di pubblicazione chiesta con il segreto del giro, con la richiesta di prima come riserva."""
import io
import json
import os
import unittest
import urllib.error

from cot_radar import premium as P


class Finta:
    def __init__(self, corpo):
        self.b = io.BytesIO(json.dumps(corpo).encode())

    def __enter__(self):
        return self.b

    def __exit__(self, *a):
        return False


class Segreto(unittest.TestCase):
    def test_impronta_stabile_e_mai_il_segreto_in_chiaro(self):
        s = P.segreto_pubblicazione({"ARCHIVIO_KEY": "chiave-di-prova"})
        self.assertEqual(len(s), 64)
        self.assertNotIn("chiave-di-prova", s)
        self.assertEqual(s, P.segreto_pubblicazione({"ARCHIVIO_KEY": "chiave-di-prova"}))
        self.assertIsNone(P.segreto_pubblicazione({}))

    def test_con_il_segreto_chiama_la_funzione_nuova(self):
        viste = []

        def apri(req, timeout=0):
            viste.append(json.loads(req.data.decode()))
            return Finta({"id": 7, "k": "x"})
        self.assertEqual(P._chiedi_chiave({"ARCHIVIO_KEY": "k"}, apri)["id"], 7)
        self.assertEqual(list(viste[0]), ["p_segreto"])
        self.assertEqual(len(viste), 1)

    def test_se_la_funzione_nuova_non_risponde_usa_quella_di_prima(self):
        viste = []

        def apri(req, timeout=0):
            corpo = json.loads(req.data.decode())
            viste.append(corpo)
            if corpo:
                raise urllib.error.HTTPError(req.full_url, 404, "non trovata", {}, None)
            return Finta({"id": 8, "k": "y"})
        self.assertEqual(P._chiedi_chiave({"ARCHIVIO_KEY": "k"}, apri)["id"], 8)
        self.assertEqual(viste[1], {})

    def test_senza_secret_una_sola_richiesta_come_prima(self):
        viste = []

        def apri(req, timeout=0):
            viste.append(json.loads(req.data.decode()))
            return Finta({"id": 9, "k": "z"})
        P._chiedi_chiave({}, apri)
        self.assertEqual(viste, [{}])

    def test_script_del_database_nel_progetto(self):
        radice = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        q = open(os.path.join(radice, "supabase", "sql", "2026-12-25_nuova_pubblicazione_segreto.sql"), encoding="utf-8").read()
        self.assertIn("create or replace function public.nuova_pubblicazione(p_segreto text)", q)
        self.assertIn("if imp is distinct from attesa then raise exception 'non autorizzato'", q)
        self.assertIn("-- revoke execute on function public.nuova_pubblicazione() from anon", q)   # passo 2: solo a mano, dopo la verifica


if __name__ == "__main__":
    unittest.main()
