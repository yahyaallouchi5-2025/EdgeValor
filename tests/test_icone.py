"""v9.391 icone dell'app: ogni icona del manifest esiste tra quelle scritte sul sito ed e' un PNG della misura dichiarata."""
import base64
import json
import os
import struct
import sys
import unittest

RADICE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, RADICE)
from cot_radar import vetrina  # noqa: E402


class TestIcone(unittest.TestCase):
    def test_manifest(self):
        with open(os.path.join(RADICE, "web", "manifest.json"), encoding="utf-8") as f:
            m = json.load(f)
        self.assertEqual(m["start_url"], "/terminale/")            # mai cambiare: l'app installata diventerebbe un'altra
        self.assertNotIn("id", m)
        tipi = set()
        for ic in m["icons"]:
            nome = ic["src"].lstrip("/")
            self.assertIn(nome, vetrina.ICONE, nome)
            png = base64.b64decode(vetrina.ICONE[nome])
            self.assertEqual(png[:8], b"\x89PNG\r\n\x1a\n")
            w, h = struct.unpack(">II", png[16:24])
            self.assertEqual(f"{w}x{h}", ic["sizes"])
            tipi.add(ic["purpose"])
        self.assertEqual(tipi, {"any", "maskable"})

    def test_iphone(self):
        with open(os.path.join(RADICE, "web", "index.html"), encoding="utf-8") as f:
            self.assertIn('<link rel="apple-touch-icon" href="/icona-mask-512.png">', f.read())


if __name__ == "__main__":
    unittest.main()
