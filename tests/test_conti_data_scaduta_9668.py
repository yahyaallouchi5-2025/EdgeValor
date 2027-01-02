"""v9.668: la "prossima data dei conti" passata da piu' di 2 giorni senza risultato non si mostra (dato non affidabile
si scarta). Controllo del 28/12/2026: su 1.424 file dei conti, 1 aveva la prossima data scaduta (ITX.MC, 02/12)."""
import pathlib
S = (pathlib.Path(__file__).resolve().parents[1] / "web" / "js" / "22_azioni.js").read_text(encoding="utf-8")


def test_scarto_in_un_punto_solo_al_caricamento():
    assert ".then(premJ).then(contiValidi).then(j=>{" in S                 # v9.836 poi si segna la data unica dei prossimi conti
    assert S.count("contiValidi") == 2                                  # definizione + unico uso nel caricamento


def test_due_giorni_di_margine_e_resto_del_file_intatto():
    assert 'Date.parse(j.p.d+"T23:59:00Z")<Date.now()-2*864e5' in S
    assert "Object.assign({},j,{p:null})" in S                          # si toglie solo la prossima data
