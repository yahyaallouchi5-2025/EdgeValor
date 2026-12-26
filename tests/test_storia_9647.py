"""v9.647 PIU' STORIA (Ya, 26/12/2026: CHYM "davvero poco storico"; "stessa cosa con i 3 profili").
- Grafico: nel giornaliero le prime candele senza MA 200 si tolgono solo se costano al massimo un quarto della storia;
  un titolo giovane (CHYM: 387 sedute dalla quotazione) si vede tutto, prima ne restavano 188.
- Confronto profili: anni dal 2016 (inizio del test fuori campione), non piu' solo anno scorso e anno in corso;
  etichetta "Simulato" sugli anni prima del registro dal vivo; righe compatte e (i) sulla riga dell'etichetta su telefono."""
import os, unittest
from cot_radar import portafogli as PF
QUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def leggi(p):
    with open(os.path.join(QUI, p), encoding="utf-8") as f:
        return f.read()
class Storia(unittest.TestCase):
    def test_grafico_titoli_giovani(self):
        s = leggi("web/js/13c_candele.js")
        self.assertIn("if(k>0&&GIOR(tf)&&k>B.length*.25){", s)
        self.assertLess(s.index("if(k>0&&GIOR(tf)&&k>B.length*.25){"), s.index("else if(k>0){(S.tag=S.tag||{})[tf]=true;"))
        # 387 sedute, taglio di 199: piu' di un quarto -> nessun taglio; 1000 sedute: il taglio resta
        self.assertGreater(199, 387 * .25)
        self.assertLess(199, 1000 * .25)
    def test_confronto_dal_fuori_campione(self):
        self.assertEqual(PF.OOS_DAL[:4], "2016")
        self.assertIn('"anni": anni_mesi(g, giorni_c, cp, int(OOS_DAL[:4])),', leggi("cot_radar/portafogli.py"))
    def test_confronto_interfaccia(self):
        s, css = leggi("web/js/21_portafogli.js"), leggi("web/stile.css")
        self.assertIn('const simY=!nSim?"":nSim>=nTot?"Simulato":"Simulato fino a "', s)      # si dice quando i mesi sono simulati
        self.assertIn('<span class="pcf-nb">${txt.slice(i+1)}${iI(info)}</span>', s)          # ultima parola e (i) insieme
        self.assertIn(".pcf-bar .pcfy{max-width:100%;overflow-x:auto;", css)                  # 11 anni: la riga scorre, la pagina no
        self.assertIn(".pcf-nb{white-space:nowrap}", css)
if __name__ == "__main__":
    unittest.main()
