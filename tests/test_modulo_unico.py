# -*- coding: utf-8 -*-
"""v9.515 "python -m cot_radar.azioni" deve dare a tutti gli altri moduli LA STESSA copia di azioni (elenco con i
titoli aggiuntivi). Prima dividendi, utili, notizie, intraday, eventi e profili ricevevano una seconda copia con
EXTRA vuoto e saltavano ~710 titoli dei listini completi."""
import os
import subprocess
import sys
import unittest

RADICE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

PROVA = r'''
import sys, types
src = open("cot_radar/azioni.py", encoding="utf-8").read()
vecchio = "    sys.exit(main(sys.argv))"
assert src.count(vecchio) == 1
src = src.replace(vecchio, """    from . import dividendi, profili, notizie_az
    EXTRA.append({'t': 'PROVA.L', 'nome': 'p', 's': 'x', 'l': []})
    print('ESITO', dividendi.A is sys.modules['__main__'], profili.A is sys.modules['__main__'],
          any(x['t'] == 'PROVA.L' for x in notizie_az.A.elenco()))""")
import cot_radar
m = types.ModuleType("__main__"); m.__package__ = "cot_radar"; m.__file__ = "cot_radar/azioni.py"
sys.modules["__main__"] = m
exec(compile(src, "cot_radar/azioni.py", "exec"), m.__dict__)
'''


class TestModuloUnico(unittest.TestCase):
    def test_gli_altri_moduli_vedono_la_copia_in_esecuzione(self):
        r = subprocess.run([sys.executable, "-c", PROVA], cwd=RADICE, capture_output=True, text=True, timeout=120,
                           env=dict(os.environ, PYTHONPATH=RADICE))
        self.assertIn("ESITO True True True", r.stdout, r.stderr[-800:])


if __name__ == "__main__":
    unittest.main()
