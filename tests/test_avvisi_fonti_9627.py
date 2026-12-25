# -*- coding: utf-8 -*-
"""v9.627 gli avvisi tecnici sulle fonti (es. "Il bilancio Fed ... non e' ancora su FRED") li vede solo il fondatore."""
import os
import unittest

WEB = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")


class AvvisiFontiSoloFondatore(unittest.TestCase):
    def test_classe_e_regola(self):
        with open(os.path.join(WEB, "js", "02_stato.js"), encoding="utf-8") as fh:
            s = fh.read()
        self.assertEqual(s.count('<div class="alert alfonte '), 2)          # avviso della fonte + "sono usciti dati nuovi"
        self.assertIn("if(s.msg&&!SUL_SITO&&!/^Download /.test(s.name))", s)   # v9.628 sul sito l'avviso non compare piu' per nessuno
        self.assertIn('<div class="alert red"><b>DATI DIMOSTRATIVI:</b>', s)  # questo resta per tutti
        with open(os.path.join(WEB, "stile.css"), encoding="utf-8") as fh:
            self.assertIn("html:not(.eb-admin) #alerts .alert.alfonte{display:none!important}", fh.read())

    def test_errore_di_pagina_resta_per_tutti(self):
        with open(os.path.join(WEB, "js", "01_base.js"), encoding="utf-8") as fh:
            self.assertIn('class="alert red js-err"', fh.read())             # "Ricarica la pagina" serve all'utente


if __name__ == "__main__":
    unittest.main()
