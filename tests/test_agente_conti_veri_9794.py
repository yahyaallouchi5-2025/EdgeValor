# -*- coding: utf-8 -*-
"""v9.794 Le due ispezioni del 1/1/2027: conti dell'Agente, account Basic, registri chiusi nel ramo storico, ricarica della pagina."""
import os
import pathlib
import shutil
import subprocess
import tempfile
import unittest
from unittest import mock

R = pathlib.Path(__file__).resolve().parent.parent
leggi = lambda *p: (R.joinpath(*p)).read_text(encoding="utf-8")


class ContiVeri(unittest.TestCase):
    def test_conti(self):
        node = shutil.which("node")
        if not node:
            self.skipTest("node non installato")
        r = subprocess.run([node, os.path.join(R, "tests", "agente_conti_veri_9794.js")], capture_output=True, text=True, timeout=240)
        self.assertEqual(r.returncode, 0, (r.stdout + r.stderr)[-3000:])


class Grafici(unittest.TestCase):
    def test_rete(self):
        node = shutil.which("node")
        if not node:
            self.skipTest("node non installato")
        r = subprocess.run([node, os.path.join(R, "tests", "agente_grafici_9795.js")], capture_output=True, text=True, timeout=240)
        self.assertEqual(r.returncode, 0, (r.stdout + r.stderr)[-3000:])


class RegistriChiusi(unittest.TestCase):
    """Nel ramo storico (pubblico) nessun file con segnali, azioni o ingressi Premium resta in chiaro."""

    def test_registri_cifrati(self):
        from cot_radar import chiusi
        with tempfile.TemporaryDirectory() as d, mock.patch.dict(os.environ, {"ARCHIVIO_KEY": "una frase di prova lunga abbastanza"}):
            nomi = ["segnali/registro.jsonl", "segnali/prova_contro.jsonl", "segnali/fotografia.json", "forecaster/registro.jsonl",
                    "ritracciamenti/registro.json", "ritracciamenti/oggi.json", "portafogli/ultimo.json"]
            for n in nomi + ["segnali/notificati.json", "stati.json"]:
                p = os.path.join(d, n)
                os.makedirs(os.path.dirname(p), exist_ok=True)
                with open(p, "w", encoding="utf-8") as f:
                    f.write('{"strumento": "GBPCAD"}')
            self.assertEqual(chiusi.chiudi(d, "storico"), len(nomi))
            for n in nomi:
                self.assertFalse(os.path.exists(os.path.join(d, n)), n)
                self.assertNotIn(b"GBPCAD", open(os.path.join(d, n + ".enc"), "rb").read())
            self.assertTrue(os.path.exists(os.path.join(d, "segnali/notificati.json")))     # il cursore serve in chiaro alla sorveglianza
            self.assertEqual(chiusi.apri(d, "storico"), len(nomi))
            self.assertIn("GBPCAD", open(os.path.join(d, nomi[0]), encoding="utf-8").read())

    def test_nessuno_legge_il_registro_in_chiaro(self):
        for p in list((R / "supabase/functions").glob("*/index.ts")) + list((R / "web/js").glob("*.js")):
            self.assertNotRegex(p.read_text(encoding="utf-8"), r"storico/(?:segnali/registro|forecaster/registro|ritracciamenti)", p.name)

    def test_i_giri_aprono_prima(self):
        for w in ("sito.yml", "notifiche.yml"):
            self.assertIn("cot_radar.chiusi apri storico storico", leggi(".github/workflows", w))


class Pagina(unittest.TestCase):
    def test_non_ricarica_mentre_l_agente_risponde(self):
        b = leggi("web/js/01_base.js")
        self.assertIn('ag.classList.contains("pensa")', b.split("function occupato()", 1)[1][:600])
        self.assertRegex(b, r"(?m)^setInterval\(\(\)=>ricarica\(\),30000\);")

    def test_nota_servizio_esterno_nel_fumetto(self):
        """Ya, 1/1/2027: la spiegazione sta nel fumetto (i), non dentro le risposte."""
        self.assertNotIn("letto da un servizio esterno", leggi("web/agente/7_lettore.js"))
        self.assertEqual(leggi("web/agente/5_volto.js").count("letto da un servizio esterno"), 1)


if __name__ == "__main__":
    unittest.main()
