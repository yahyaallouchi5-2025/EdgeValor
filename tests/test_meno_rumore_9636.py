"""v9.636 MENO RUMORE nell'Azionario (Ya, 26/12/2026): niente parole ripetute su ogni riga o card.
- Classifica, colonna Forza: resta barra + numero colorati; il livello (Forte/Neutro/Debole) sta nel fumetto e in aria-label.
- Card degli indici: "punti" RESTA (chiesto da Ya il 25/12: senza unita' i valori sembravano prezzi; prova test_indici_9613)."""
import os, unittest
QUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def leggi(p):
    with open(os.path.join(QUI, p), encoding="utf-8") as f:
        return f.read()
class MenoRumore(unittest.TestCase):
    def test_forza_senza_parola_ripetuta(self):
        s = leggi("web/js/22_azioni.js")
        riga = [r for r in s.split("\n") if 'class="azpt fz' in r][0]
        self.assertNotIn("<small>", riga)                              # niente "FORTE" sotto ogni numero
        self.assertIn('aria-label="Forza ${v} su 100: ${l[1]}"', riga)   # il livello resta per fumetto e lettori di schermo
        self.assertIn(".azpt.fzd b{color:var(--s)}", leggi("web/stile.css"))   # i deboli si riconoscono dal colore
class VolatilitaUnitaUnaVolta(unittest.TestCase):
    """v9.637 tabella Volatilita' e rischio: "l'anno" e "punti l'anno" stanno nell'intestazione, non sotto ogni numero."""
    def test_unita_solo_in_testa(self):
        s = leggi("web/js/13d_vol_rischio.js")
        self.assertEqual(s.count("<small>l'anno</small>"), 0)
        self.assertEqual(s.count("<small>punti l'anno</small>"), 0)
        self.assertEqual(s.count("""<em class="vr-u">l'anno</em>"""), 1)
        self.assertEqual(s.count("""<em class="vr-u">punti l'anno</em>"""), 1)

if __name__ == "__main__":
    unittest.main()
