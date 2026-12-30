# -*- coding: utf-8 -*-
"""v9.700 LINGUA DI PARTENZA: la scelta dell'utente vince sempre; chi non ha scelto parte in italiano se e' in Italia o ha il dispositivo in
italiano, altrimenti in inglese. La regola vera di web/index.html gira qui in Node con fuso e lingua finti."""
import json
import os
import re
import shutil
import subprocess

import pytest

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CASI = [  # (scelta salvata, fuso, lingua del dispositivo) -> inglese?
    (None, "Europe/Rome", "it-IT", False), (None, "Europe/Rome", "en-US", False), (None, "Europe/Vatican", "de-DE", False),
    (None, "Europe/London", "en-GB", True), (None, "America/New_York", "en-US", True), (None, "Asia/Dubai", "ar-AE", True),
    (None, "Europe/Zurich", "it-CH", False), (None, "Europe/Berlin", "it-IT", False), (None, "Europe/Berlin", "de-DE", True),
    ("it", "America/New_York", "en-US", False), ("en", "Europe/Rome", "it-IT", True), (None, "", "en-US", False),
]


@pytest.mark.skipif(not shutil.which("node"), reason="serve Node")
def test_regola_della_lingua():
    t = open(os.path.join(R, "web", "index.html"), encoding="utf-8").read()
    pezzo = re.search(r"const fuoriItalia=.*?if\(EN\)window\.__ebEN=1;", t, re.S).group(0)
    js = """const casi=%s;const out=casi.map(([s,z,l])=>{const window={},navigator={language:l,languages:[l]},localStorage={getItem:()=>s},
      Intl={DateTimeFormat:()=>({resolvedOptions:()=>({timeZone:z})})};%s return !!window.__ebEN===EN&&EN;});console.log(JSON.stringify(out));""" % (json.dumps([c[:3] for c in CASI]), pezzo)
    r = subprocess.run(["node", "-e", js], capture_output=True, text=True, timeout=30)
    assert r.returncode == 0, r.stderr
    assert json.loads(r.stdout) == [c[3] for c in CASI]


def test_il_dizionario_segue_la_stessa_regola():
    a = open(os.path.join(R, "web", "js", "00a_lingua.js"), encoding="utf-8").read()
    assert 'window.__ebEN?"en":"it"' in a and "AUTO" not in a.split("const EB_EN=")[0]
