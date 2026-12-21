# v9.532 (Ya, 21/12/2026) la testata del sito resta incollata in alto, ma NESSUN altro <header> deve esserlo:
# nella pagina pubblica dell'idea il <header> dell'idea (mercato, Long/Short, titolo) si sovrapponeva alla testata.
import os, re, unittest
W = os.path.join(os.path.dirname(__file__), "..", "web", "landing.html")

class TestTestata(unittest.TestCase):
    def test_solo_la_testata_e_fissa(self):
        css = open(W, encoding="utf-8").read()
        self.assertIn("#testata{position:sticky", css)
        self.assertIsNone(re.search(r"(^|[}\s])header\{[^}]*position:sticky", css))

if __name__ == "__main__":
    unittest.main()
