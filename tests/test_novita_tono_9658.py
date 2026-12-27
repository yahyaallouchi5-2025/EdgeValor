"""v9.658 (Ya, 27/12/2026): le Novita' comunicano solo la novita', in modo professionale. Niente riferimenti a cosa
non andava ("prima...", "non... piu'", "corretto", "errore"...): agli utenti sembrerebbero errori gravi. Le correzioni
si spiegano a Ya. Il controllo vale per le voci dal 25/12/2026 in poi (quelle che oggi stanno nella finestra)."""
import os, re, unittest
QUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VIETATE = (r"(^|[.:] )prima\b", r"non [^.]{0,40}\bpi[uù]\b", r"\bcorrett", r"\berror", r"\bbug\b", r"\btolt[eoia]\b",
           r"\bsistemat", r"\brisolt", r"\bdifett", r"\bsbagliat", r"\bnascost")
class TonoNovita(unittest.TestCase):
    def test_solo_la_novita(self):
        with open(os.path.join(QUI, "web/js/39_novita.js"), encoding="utf-8") as f:
            righe = [l for l in f.read().splitlines() if l.strip().startswith("{d:")]
        trovate = [re.search(r'd:"([^"]+)",t:"([^"]+)",x:"([^"]+)"', l) for l in righe]
        recenti = [m.groups() for m in trovate if m and m.group(1) >= "2026-12-25"]
        self.assertGreater(len(recenti), 5)
        for d, t, x in recenti:
            for v in VIETATE:
                self.assertIsNone(re.search(v, (t + " " + x).lower()), "voce del %s: %r contiene %s" % (d[:10], t, v))
if __name__ == "__main__":
    unittest.main()
