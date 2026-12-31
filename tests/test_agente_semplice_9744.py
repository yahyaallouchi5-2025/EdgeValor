"""v9.744 "Spiegalo piu' semplice": frasi complete e professionali per ogni voce, esempio di oggi scritto per intero (tests/agente_semplice.js)."""
import json, os, shutil, subprocess, unittest
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class Semplice(unittest.TestCase):
    @unittest.skipUnless(shutil.which("node"), "serve node")
    def test_tutte_le_voci(self):
        z = subprocess.run(["node", os.path.join(R, "tests", "agente_semplice.js")], capture_output=True, text=True, timeout=300)
        self.assertEqual(z.returncode, 0, z.stdout[-3000:] + z.stderr[-800:])

    def test_stessa_versione_nella_sorgente(self):
        with open(os.path.join(R, "web", "agente", "sapere.json"), encoding="utf-8") as f:
            c = {x["id"]: x for x in json.load(f)["concetti"]}
        with open(os.path.join(R, "strumenti", "assistente", "toni.txt"), encoding="utf-8") as f:
            righe = [r.split("|") for r in f.read().split("\n") if r.strip() and not r.startswith("#")]
        for r in righe:
            self.assertEqual([c[r[0]]["fi"], c[r[0]]["fe"]], r[1:3], r[0])


if __name__ == "__main__":
    unittest.main()
