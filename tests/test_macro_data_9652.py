"""v9.652: nel dettaglio di ogni driver della scheda Macro compare la data del dato ("Dato del"), perche' il VIX della
Fed arriva un giorno dopo quello della scheda Volatilita'. Il Controllo visivo misura i fumetti (i) come li apre un
utente: portati a schermo e dopo che l'evento di apertura li ha messi in posizione."""
import os, unittest
QUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def leggi(p):
    with open(os.path.join(QUI, p), encoding="utf-8") as f:
        return f.read()
class Macro(unittest.TestCase):
    def test_data_del_driver(self):
        s = leggi("web/js/07_macro.js")
        self.assertIn('${d.al?`<div><dt>Dato del</dt><dd>${esc(String(d.al).split("-").reverse().join("/"))}</dd></div>`:""}', s)
    def test_controllo_visivo_apre_come_un_utente(self):
        s = leggi("cot_radar/controllo_visivo.py")
        self.assertIn('d.scrollIntoView({block:"center",behavior:"instant"});await dorme(30);d.open=true;await dorme(60);', s)
        self.assertIn("for(let i=0;b&&d.open&&fuori(b)&&i<14;i++)await dorme(60);", s)   # v9.653 aspetta il posizionamento
        self.assertIn('await prova("pagina"', s)
        self.assertIn('await prova("grafico"', s)
if __name__ == "__main__":
    unittest.main()
