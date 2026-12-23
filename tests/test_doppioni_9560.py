# v9.560 doppioni, seconda passata: Segnali attivi chiuso, Macro con un solo modo di scegliere, NUPL sotto, etichette distinte
import os
R = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")
L = lambda p: open(os.path.join(R, p), encoding="utf-8").read()
def test_segnali_attivi_parte_chiuso():
    s = L("js/04_dashboard.js")
    assert 'localStorage.getItem("ebSegnaliAperti")=="1"' in s and "window.ebScreener.apri=" in s and 'class="scapri"' in s
def test_macro_un_solo_selettore():
    s = L("js/07_macro.js")
    assert "mksel" not in s and 'class="mkcambia"' in s and "${esc(x.it||x.name)}</button>" in s
def test_crypto_e_cot():
    c = L("js/38b_onchain.js")
    assert c.count('${seg("') == 2 and "ST.sot]" not in c              # v9.583 un selettore per l'indicatore, uno per il periodo
    s = L("js/06_strumenti.js")
    assert "Nel mese: acquisti in aumento" in s and '<em class="fc-et">Posizione</em>' in s and "nel mese</span>" not in s
