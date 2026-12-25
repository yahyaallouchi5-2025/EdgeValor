# -*- coding: utf-8 -*-
"""v9.612 correzioni nate dall'analisi logica del 25/12/2026: tasto indietro con il grafico aperto, indirizzo cambiato a
terminale aperto, zero senza colore nella scheda Live, prova delle notifiche. Provate nel browser in 9 casi, su telefono e
computer; qui si controlla che i pezzi restino al loro posto."""
import inspect
import os
import unittest

JS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web", "js")


def leggi(n):
    with open(os.path.join(JS, n), encoding="utf-8") as fh:
        return fh.read()


class Logica(unittest.TestCase):
    def test_grafico_nella_cronologia(self):
        s = leggi("12_grafico.js")
        self.assertIn("history.pushState({tvGrafico:1,ebN:(st.ebN||0)+1}", s)          # una voce all'apertura
        self.assertIn("if(!st.tvGrafico)history.pushState", s)                           # una sola, anche cambiando grafico
        self.assertIn('if(chi==="utente"&&eraAperto)', s)                                # X, Esc, clic fuori: via anche la voce
        self.assertIn("!(st&&(st.tvGrafico||st.vfcFull))", s)                            # lo schermo intero non chiude il grafico
        for chiusura in ('$("tvchiudi").onclick=()=>chiudiGrafico("utente")', 'chiudiGrafico("utente");});'):
            self.assertIn(chiusura, s)
        self.assertNotIn('$("tvchiudi").onclick=chiudiGrafico;', s)                      # passerebbe l'evento come argomento

    def test_voce_del_grafico_riusata_dalla_scheda(self):
        self.assertIn("delete s2.tvGrafico", leggi("03_navigazione.js"))

    def test_indirizzo_cambiato_a_terminale_aperto(self):
        s = leggi("03_navigazione.js")
        self.assertIn('addEventListener("hashchange"', s)
        self.assertIn("if(on&&on.dataset.t==t)return;", s)                               # stessa scheda: nessun doppio passaggio

    def test_live_zero_senza_colore(self):
        s = leggi("13_verifica.js")
        self.assertIn('const col=x=>{x=ebZ(x,2);', s)
        self.assertNotIn('class="num up">${pc(x.mfe)}', s)
        self.assertNotIn('class="num down">${pc(x.mae)}', s)

    def test_prova_notifiche_ha_la_cartella(self):
        from cot_radar import notifiche
        for f in (notifiche.prova, notifiche.prova_notizie):
            self.assertIn("cartella", inspect.signature(f).parameters)


if __name__ == "__main__":
    unittest.main()
