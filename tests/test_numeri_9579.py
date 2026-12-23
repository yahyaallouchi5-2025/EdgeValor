"""v9.579: numeri scritti a mano letti bene in italiano e in inglese (alert, conto)."""
import json
import re
import shutil
import subprocess

try:
    import pytest
except ImportError:                 # sul server del sito i test girano con unittest, senza pytest
    import unittest
    raise unittest.SkipTest("serve pytest")


@pytest.mark.skipif(not shutil.which("node"), reason="serve node")
def test_numero():
    s = open("web/js/01_base.js", encoding="utf-8").read()
    f = re.search(r"function ebNumero.*?\nconst fx=", s, re.S).group(0).rsplit("\n", 1)[0]
    casi = [("it-IT", "1,1286", 1.11, 1.1286), ("en-US", "1.1286", 1.11, 1.1286), ("it-IT", "1.1286", 1.11, 1.1286),
            ("en-US", "1.128", 1.11, 1.128), ("it-IT", "4.550", 4500, 4550), ("en-US", "4.550", 4500, 4550), ("en-US", "4,550.5", 4500, 4550.5),
            ("it-IT", "45.883,9", 44000, 45883.9), ("it-IT", "10.000", None, 10000), ("en-US", "10,000", None, 10000),
            ("en-US", "10.5", None, 10.5), ("it-IT", "1.250.000", None, 1250000), ("it-IT", "abc", 1, None), ("it-IT", "0,125", None, 0.125)]
    for loc, t, rif, atteso in casi:
        out = subprocess.run(["node", "-e", f"const EB_LOC={json.dumps(loc)};{f};console.log(JSON.stringify(ebNumero({json.dumps(t)},{json.dumps(rif)})))"],
                             capture_output=True, text=True, check=True).stdout
        assert json.loads(out) == atteso, (loc, t, out)
