# -*- coding: utf-8 -*-
"""v9.629 (Ya, 25/12/2026: "cerco l'oro e mi esce di nuovo TradingView"): uno strumento che ha il nostro grafico non
passa piu' a TradingView quando le candele non arrivano; i guasti silenziosi del motore vanno nel Registro anomalie."""
import os
import unittest

RADICE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def leggi(*p):
    with open(os.path.join(RADICE, *p), encoding="utf-8") as fh:
        return fh.read()


class NienteTradingView(unittest.TestCase):
    def test_candele_mancanti_riquadro_riprova(self):
        g = leggi("web", "js", "12_grafico.js")
        i = g.index("manca:()=>{")
        pezzo = g[i:g.index("}}});};", i)]
        self.assertNotIn("usaTV()", pezzo)                              # niente piu' ripiego
        self.assertIn('class="tvriprova"', pezzo)
        self.assertIn("fatto=false;parti();", pezzo)                    # Riprova ridisegna il nostro grafico
        self.assertEqual(g.count("usaTV();"), 1)                        # resta solo per chi non ha le candele (apriGrafico)
        self.assertIn(".tvriprova{", leggi("web", "stile.css"))

    def test_dollaro_composito_sul_nostro_grafico(self):
        self.assertIn('if(spec=="a:USD"&&ebCandele.simbolo("DXY"))return {k:"DXY"};', leggi("web", "js", "12_grafico.js"))

    def test_guasti_del_motore_nel_registro(self):
        self.assertIn('ebErrore("Grafico: motore non caricato"', leggi("web", "js", "12_grafico.js"))
        c = leggi("web", "js", "13c_candele.js")
        self.assertIn('ebErrore("Grafico: avvio del motore",e)', c)
        self.assertIn('ebErrore("Grafico: candele non arrivate"', c)


if __name__ == "__main__":
    unittest.main()
