# -*- coding: utf-8 -*-
"""v9.784 (1/1/2027) LA DOMANDA INTERA: "quale ha corso di piu'?" si riscrive con l'argomento di prima.
Nella prima prova dal vivo la pagina lasciava cadere il campo nuovo (partono solo i campi elencati in 51_agente.js) e il server
rispondeva come a una domanda normale, consumando una risposta avanzata. Qui si controlla che i tre pezzi si parlino."""
import os
import unittest

QUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def leggi(*p):
    with open(os.path.join(QUI, *p), encoding="utf-8") as fh:
        return fh.read()


class DomandaIntera(unittest.TestCase):
    def test_il_campo_passa_dalla_pagina_al_server(self):
        pagina, lettore, server = leggi("web", "js", "51_agente.js"), leggi("web", "agente", "7_lettore.js"), leggi("supabase", "functions", "agente-lettore", "index.ts")
        self.assertIn("intera:1,s:H", lettore)                                   # l'agente lo chiede
        self.assertIn("x.intera=1;x.s=c.s.slice(-3)", pagina)                    # la pagina lo lascia passare, con tre turni al massimo
        self.assertIn('typeof j.q=="string"', pagina)                            # e riconosce la risposta
        self.assertIn("if (b.intera) {", server)                                 # il server lo serve prima delle risposte avanzate
        self.assertLess(server.index("if (b.intera) {"), server.index('rpc("agente_lettore_prendi"'))


if __name__ == "__main__":
    unittest.main()
