# -*- coding: utf-8 -*-
"""v9.746 Registro anomalie: le correzioni del correttore si vedono e si tolgono con un tasto; i crediti finiti non sono un'anomalia (scelta di Ya, 31/12/2026)."""
import os
import re
import unittest

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class Correzioni(unittest.TestCase):
    def setUp(self):
        with open(os.path.join(R, "web", "js", "14b_anomalie.js"), encoding="utf-8") as f:
            self.t = f.read()

    def test_si_leggono_e_si_cambiano_solo_dal_fondatore(self):
        self.assertIn('ebAccount.rpc("admin_agente_frasi")', self.t)
        self.assertIn('ebAccount.rpc("admin_agente_frasi_stato",{p_id:id,p_stato:st})', self.t)
        self.assertRegex(self.t, r"function leggiFrasi\(\)\{if\(!admin\(\)")
        # il tasto delle frasi si ferma prima di "segna come vista"
        self.assertLess(self.t.index("cambiaFrase(b);return;"), self.t.index('b.dataset.si=="*"'))

    def test_i_testi_passano_da_esc(self):
        corpo = self.t[self.t.index("const correzioni="):self.t.index("function cambiaFrase")]
        for m in re.findall(r"\$\{(?!T\(|n\(|k\?|k\[|\+x\.id|L\.|x\.stato==)([^}]*)", corpo):
            self.assertTrue(m.startswith("esc("), m)

    def test_crediti_finiti_non_sono_un_guasto(self):
        self.assertIn("if(LT&&!senzaCrediti()&&(LT.fermo||", self.t)


if __name__ == "__main__":
    unittest.main()
