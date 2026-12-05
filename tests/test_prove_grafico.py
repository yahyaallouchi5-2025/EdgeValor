"""v9.228 guardie sul grafico a schermo intero (Ya, 05/12/2026: prezzo in diretta fermo e alert che non rispondevano).

A schermo intero la finestra del grafico (.vfc-w) esce dalla scheda e va nel body (portale, v9.218), con position:fixed.
Due errori nati da li' non devono tornare:
  1) "offsetParent" di un elemento fixed vale sempre null: non si usa per sapere se il grafico e' visibile;
  2) i gesti agganciati al contenitore della scheda (box) non arrivano piu': si agganciano alla finestra (W0).
Le prove vere con il browser sono in cot_radar/prove_grafico.py (giro "Controllo visivo" e prima di ogni pubblicazione);
qui si controlla anche che quelle prove restino eseguibili (righe che cercano nel codice del terminale).
"""
import os
import re
import unittest

from cot_radar import controllo_visivo, prove_grafico

WEB = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web", "js")


def leggi(nome):
    with open(os.path.join(WEB, nome), encoding="utf-8") as f:
        return f.read()


def senza_commenti(js):
    return "\n".join(r.split("//")[0] if not re.search(r"https?:$", r.split("//")[0]) else r for r in js.split("\n"))


class GraficoSchermoIntero(unittest.TestCase):
    def setUp(self):
        self.js = senza_commenti(leggi("13c_candele.js"))

    def test_visibile_senza_offsetparent(self):
        self.assertNotIn("W0.offsetParent", self.js,
                         "a schermo intero .vfc-w e' position:fixed: offsetParent vale null e il tempo reale si chiude")

    def test_gesti_sulla_finestra_non_sulla_scheda(self):
        for vietato in ("box.addEventListener(", "box.setPointerCapture(", "box.releasePointerCapture("):
            self.assertNotIn(vietato, self.js,
                             "a schermo intero il grafico esce da box: i gesti vanno agganciati a W0 (" + vietato + ")")

    def test_il_portale_esiste_ancora(self):
        # se un giorno il portale cambia, queste guardie e le prove vanno riviste insieme
        self.assertIn("document.body.appendChild(W0)", self.js)


class ProveEseguibili(unittest.TestCase):
    def test_riga_del_piano_basic(self):
        self.assertIn("const EB_PREMIUM=!!D.premium;", leggi("01_base.js"),
                      "prove_grafico.prova_basic sostituisce questa riga per simulare il piano Basic")

    def test_versione_delle_condizioni(self):
        self.assertRegex(leggi("25_consenso.js"), r'CONSENSO_VERSIONE="[^"]+"')

    def test_ganci_usati_dalle_prove(self):
        js = leggi("13c_candele.js") + leggi("12_grafico.js") + leggi("46b_allerte.js") + leggi("04g_prezzi_lista.js")
        for gancio in ("ebCandele.tempoReale", "vfc-yadd", "vfc-alm", "vfc-aldel", "vfc-ale", "alw-ok", "alw-x",
                       "vfc-nome", "vfc-clk", "vfc-lb", "tvlock-b", "tvlock-x", "ebLiveOk.rinnova", "function chiudiGrafico", "grafici_disegni", "disegniAccount", 'data-a="li"'):
            self.assertIn(gancio, js, "le prove del grafico cercano \"%s\"" % gancio)

    def test_il_controllo_visivo_lancia_le_prove(self):
        import inspect
        self.assertIn("prove_grafico.controlla()", inspect.getsource(controllo_visivo.main))
        self.assertTrue(callable(prove_grafico.controlla))


if __name__ == "__main__":
    unittest.main()
