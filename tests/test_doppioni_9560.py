# v9.560 doppioni, seconda passata: Segnali attivi chiuso, Macro con un solo modo di scegliere, NUPL sotto, etichette distinte
import os
R = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")
L = lambda p: open(os.path.join(R, p), encoding="utf-8").read()
def test_segnali_attivi_parte_chiuso():
    s = L("js/04_dashboard.js")
    assert 'localStorage.getItem("ebSegnaliAperti")=="1"' in s and "window.ebScreener.apri=" in s and 'class="scapri"' in s
def test_macro_un_solo_selettore():
    s = L("js/07_macro.js")                                            # v9.597 niente scelta da fare: elenco gia' pieno, il tocco apre il dettaglio
    assert "mksel" not in s and "Scegli uno strumento" not in s and "data-str=" in s
def test_crypto_e_cot():
    c = L("js/38b_onchain.js")
    assert c.count('${seg("') == 2 and "ST.sot]" not in c              # v9.583 un selettore per l'indicatore, uno per il periodo
    s = L("js/06_strumenti.js")
    assert "fc-metro" not in s and 'data-set="' in s and 'data-mer="' in s   # v9.597 settori una volta sola
