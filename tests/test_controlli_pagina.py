# v9.589 autocontrollo delle metriche (50_controlli.js) e tasti di ripristino del Registro anomalie
import os, re
R = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")
L = lambda p: open(os.path.join(R, p), encoding="utf-8").read()

def test_metriche_collegate_alle_anomalie():
    s = L("js/50_controlli.js")
    assert 'ebErrore("Metrica: "+nome' in s and "window.ebControlli=" in s
    nomi = re.findall(r'^\s*\["([^"]+)",\(\)', s, re.M)
    assert len(nomi) >= 15 and len(nomi) == len(set(nomi))            # nessuna metrica doppia
    assert "ebControlli.rotte()" in L("js/14b_anomalie.js")

def test_ripristino_due_tocchi():
    s = L("js/14b_anomalie.js")
    for wf in ("sito.yml", "ripristino.yml"):
        assert '["%s",' % wf in s
    assert "if(CF!=k){CF=k;" in s                                      # conferma prima di avviare
    assert "localStorage.clear" not in s                               # la ricarica pulita non tocca lista e impostazioni
    f = open(os.path.join(os.path.dirname(R), "supabase/functions/riavvia/index.ts"), encoding="utf-8").read()
    assert '"sito.yml", "ripristino.yml"' in f
