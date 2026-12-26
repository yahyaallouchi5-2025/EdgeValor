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
if __name__ == "__main__":
    unittest.main()
