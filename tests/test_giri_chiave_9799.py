# -*- coding: utf-8 -*-
"""v9.799 (quinta ispezione, 01/01/2027) email e notifiche non partono da fuori: le funzioni chiamate dall'orologio del database
controllano la chiave del giro PRIMA di fare qualsiasi cosa. Da fuori resta solo {"veloce": true} di "allerte" (chiesto dal grafico)."""
import os
import re
import unittest

F = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "supabase", "functions")


def leggi(n):
    with open(os.path.join(F, n, "index.ts"), encoding="utf-8") as f:
        return f.read()


class ChiaveDeiGiri(unittest.TestCase):
    def test_controllo_presente(self):
        for n in ("allerte", "allerte-mercato", "opportunita", "email-abbonamento", "email-campagne"):
            s = leggi(n)
            self.assertIn('from "../_comune/giro.ts"', s, n)
            self.assertTrue("if (!(await nostro(req))) return chiuso();" in s or n == "email-abbonamento" and ".prova && !suo) return chiuso();" in s, n)

    def test_controllo_prima_degli_invii(self):
        # dentro Deno.serve la prova (e il giro) vengono dopo il controllo della chiave
        for n, dopo in (("allerte", "sempre_premium=is.true"), ("opportunita", "await prova(esito)"), ("email-abbonamento", 'rpc("email_admin")'), ("email-campagne", 'rpc("email_admin")')):
            s = leggi(n)
            s = s[s.index("Deno.serve("):]
            self.assertLess(s.index("await nostro(req)"), s.index(dopo), n)

    def test_la_chiave_non_e_nel_codice(self):
        s = open(os.path.join(F, "_comune", "giro.ts"), encoding="utf-8").read()
        self.assertIsNone(re.search(r"[0-9a-f]{40,}", s))
        self.assertIn("giro_chiave_ok", s)

    def test_livelli_opportunita(self):
        # gli avvisi della card Opportunita' leggono il file protetto del sito, non la copia dell'archivio (che non possono aprire)
        from cot_radar import ritracciamenti as R, sorveglianza as S
        self.assertIsNone(R.per_avvisi(None))
        d = R.per_avvisi({"al": "2026-12-31", "etf": [{"t": "EWL", "n": "Svizzera", "stato": "vicino", "c": 50, "pe": -1, "s200": 48}, {"t": "SPY", "n": "x", "stato": "neutro"}]})
        self.assertEqual([x["t"] for x in d["etf"]], ["EWL"])
        self.assertNotIn("s200", d["etf"][0])
        self.assertIn("livelli_opp.json", leggi("opportunita"))
        self.assertIsNone(S.avvisi_opportunita(lambda: {"ok": True}))
        self.assertIn("Opportunità", S.avvisi_opportunita(lambda: {"ok": False}))


if __name__ == "__main__":
    unittest.main()
