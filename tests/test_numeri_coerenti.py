# v9.550 numeri che sembravano contraddirsi: griglia del mese "dal 1993" spiegata; anno di fondazione coerente col testo
import os, re
R = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")
L = lambda p: open(os.path.join(R, p), encoding="utf-8").read()

def test_griglia_del_mese_dice_da_quando():
    assert 'class="phmda">con i pesi di oggi, dal ${m.anni[0].a}</em>' in L("js/21_portafogli.js")

def test_fondazione_dal_testo():
    s = L("js/22_azioni.js")
    assert "const annoFond=p=>" in s and 'fatti.push("Fondata: "+annoFond(pr))' in s and "annoFond(p)))" in s
    # stessa regola in Python: solo frasi esplicite, solo se piu' vecchia
    rx = re.compile(r"(?:fondat[ao]|founded|established|costituita)\b[^.;]{0,40}?\b(?:nel|in)\s+(1[6-9]\d\d|20[0-2]\d)\b", re.I)
    assert rx.findall("casa automobilistica italiana fondata da Enzo Ferrari nel 1947 a Maranello") == ["1947"]
    assert rx.findall("è il gruppo automobilistico nato nel 2021 dalla fusione di FCA e PSA") == []
    assert rx.findall("Fondata da X. Nel 1990 apre la sede") == []
