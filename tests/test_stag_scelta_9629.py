# -*- coding: utf-8 -*-
"""v9.628 Stagionalita' semplice: periodo scelto trascinando sul grafico, con le stesse regole del server.

La prova dei numeri (stessa finestra del server = stessi risultati) gira nel browser con i dati veri
(strumento di prova stagsel.py). Qui si controlla che i pezzi siano al loro posto e che le regole coincidano."""
import os
import unittest

RADICE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class PeriodoScelto(unittest.TestCase):
    def setUp(self):
        with open(os.path.join(RADICE, "web", "js", "10c_stag_smart.js"), encoding="utf-8") as fh:
            self.js = fh.read()

    def test_stesse_soglie_del_server(self):
        from cot_radar import stagionale_curva as sc
        self.assertEqual((sc.ANNI_MIN, sc.QUOTA_MIN, [sc.soglia_t(n) for n in (10, 15, 20, 25)], sc.SPOSTA), (10, 0.70, [5.2, 4.2, 3.85, 3.7], 3))
        self.assertIn('const sogliaT=n=>n>=25?3.7:n>=20?3.85:n>=15?4.2:5.2;', self.js)
        self.assertIn('if(st.n<10)no.push("anni");', self.js)
        self.assertIn("/st.n<0.70)no.push(\"quota\");", self.js)
        self.assertIn('if(Math.abs(st.t)<(una?3:sogliaT(st.n)))no.push("t");', self.js)
        self.assertIn("for(const sp of [-3,3])", self.js)
        self.assertIn("e=piu(e,5);", self.js)                    # periodo qualsiasi: un'entrata ogni 5 giorni, come il server
        self.assertIn("diffG(e,Z.d[i])>7||diffG(u,Z.d[j])>7", self.js)   # buco nei dati attorno alla finestra

    def test_trascinamento_e_viste(self):
        for pezzo in ('svg.addEventListener("pointerdown"', 'svg.addEventListener("pointerup"', "if(gg<3){", 'data-tab="${k}"',
                      "function mesiV(", "function giorniV(", "function oreV(", 'T("Finestra scelta")', "data-torna"):
            self.assertIn(pezzo, self.js)
        with open(os.path.join(RADICE, "web", "stile.css"), encoding="utf-8") as fh:
            c = fh.read()
        self.assertIn(".sgs-svg{touch-action:pan-y;", c)          # in verticale la pagina continua a scorrere
        self.assertIn(".sgs-bar.fitte .v{display:none}", c)        # molte barre: niente numeri uno sull'altro

    def test_storia_mancante_niente_giri_a_vuoto_e_registro_anomalie(self):
        self.assertIn("NO[sym]=Date.now();", self.js)                       # si ricorda il mancato arrivo
        self.assertIn("else if(mancata(sym))S.sel=null;", self.js)          # e non richiede i file a ogni ridisegno
        self.assertIn("else if(!Z&&mancata(sym))corpo3=", self.js)
        self.assertIn('ebErrore("Stagionalità, periodo scelto"', self.js)   # guasto dei dati -> Registro anomalie


if __name__ == "__main__":
    unittest.main()
