# -*- coding: utf-8 -*-
"""v9.629 (Ya, 26/12/2026): mirino sui grafici dei Portafogli; Stagionalita' con periodi 5-30 anni, drawdown e volatilita'
dentro la finestra, confronto tra periodi, selezione precisa, pagina ferma al cambio di vista, tutte le ore scritte.
Le prove di comportamento girano nel browser con i dati veri (strumenti di prova mirino.py, stagnuova.py, stagsalto.py)."""
import os
import unittest
from datetime import date, timedelta

RADICE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def leggi(*p):
    with open(os.path.join(RADICE, *p), encoding="utf-8") as fh:
        return fh.read()


class MirinoPortafogli(unittest.TestCase):
    def test_simulato_e_dal_vivo(self):
        s = leggi("web", "js", "21_portafogli.js")
        self.assertIn('<g class="phg-mir" style="display:none">', s)           # gruppo del mirino nel grafico Simulato
        self.assertIn("var hMir=null", s)                                       # var: hGraf puo' girare prima di quella riga
        self.assertIn("hMirRaf=requestAnimationFrame(hMirino)", s)              # un disegno per fotogramma
        self.assertIn('class="np-tip" hidden', s)                               # riquadro dei dati nel "Dal vivo"
        self.assertIn('e.pointerType!="touch"', s)                              # col dito resta finche' non si tocca fuori
        c = leggi("web", "stile.css")
        self.assertIn(".phg-s{touch-action:pan-y;", c)
        self.assertIn(".np-g b.np-pt.p,.np-g b.np-pt.b{position:absolute;width:10px;height:10px;", c)   # punto di 10 px (era 52)


class Stagionalita(unittest.TestCase):
    def setUp(self):
        self.js = leggi("web", "js", "10c_stag_smart.js")

    def test_periodi_dal_server(self):
        from cot_radar import stagionale_curva as S
        self.assertEqual(S.ANNI, (5, 10, 15, 20, 25, 30))
        d, p, pts = date(2000, 1, 3), 100.0, []
        while d <= date(2026, 2, 20):
            if d.weekday() < 5:
                p *= 1.0002
                pts.append((d.isoformat(), p))
            d += timedelta(days=1)
        r = S.analizza(pts, date(2026, 3, 1))
        self.assertEqual(sorted(r["anni"], key=int), ["5", "10", "15", "20", "25"])    # 30 solo con 30 anni interi
        self.assertIsNone(r["anni"]["5"]["finestra"])

    def test_pagina_ferma_e_ore(self):
        i = self.js.index("function ridisegna(){")
        pezzo = self.js[i:i + 400]
        self.assertLess(pezzo.index("y=scrollY"), pezzo.index(".remove()"))     # posizione letta PRIMA di togliere le card
        self.assertIn('box.style.minHeight=h+"px"', pezzo)
        self.assertIn("barreV(V,stretto,3)", self.js)                           # ore: tutte le etichette
        self.assertIn(".sgs-corpo3{min-height:", leggi("web", "stile.css"))      # terza card ad altezza fissa

    def test_rischio_confronto_selezione(self):
        for pezzo in ("function rischio(Z,anni,f){", 'T("Drawdown medio")', 'T("Volatilità annua")', '["dd","Drawdown"]',
                      "const COLP={5:", "data-cfr=", "fe.eredita=true", 'class="sgs-man"', "data-reg=", "{passive:false}",
                      "raf=requestAnimationFrame("):
            self.assertIn(pezzo, self.js)


if __name__ == "__main__":
    unittest.main()


class FinestraSimulato(unittest.TestCase):
    """v9.630 (Ya, 26/12/2026): mirino del grafico di dettaglio col dito, punto esatto, riga di lettura che non copre nulla."""

    def test_mirino_del_dettaglio(self):
        s = leggi("web", "js", "21_portafogli.js")
        i = s.index(" function suggerimento(box,p){")
        pezzo = s[i:s.index("v9.592 NUOVA PAGINA PORTAFOGLI", i)]
        self.assertNotIn('addEventListener("mousemove"', pezzo)            # non piu' solo mouse
        self.assertIn('svg.addEventListener("pointerdown",muovi)', pezzo)
        self.assertIn("requestAnimationFrame(disegna)", pezzo)
        self.assertNotIn("getPointAtLength", pezzo)                        # punto dai dati, non cercato sul tracciato
        self.assertIn('<div class="ptip pread"', s)                        # riga di lettura tra chip e grafico
        self.assertLess(s.index('<div class="ptip pread"'), s.index('class="pcurva" data-t0='))
        c = leggi("web", "stile.css")
        self.assertIn(".pcurva{touch-action:pan-y;", c)
        self.assertIn(".ptip.pread{position:static;", c)
