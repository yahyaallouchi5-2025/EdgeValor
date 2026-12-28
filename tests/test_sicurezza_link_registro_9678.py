"""v9.678 (prova di sicurezza del 28/12/2026): nel Registro anomalie diventano collegamento solo gli indirizzi dei giri di
questo progetto su GitHub; un indirizzo arrivato dentro il messaggio di un errore resta testo."""
import os, re
JS = open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web", "js", "14b_anomalie.js"), encoding="utf-8").read()


def test_solo_i_giri_del_progetto_diventano_collegamento():
    m = re.search(r"const GIRO_OK=/(.+?)/;", JS)
    rx = re.compile(m.group(1).replace("\\/", "/"))
    assert rx.match("https://github.com/yahyaallouchi5-2025/EdgeValor/actions/runs/52312612973")
    for u in ("https://evil.example/login", "https://github.com/altro/EdgeValor/actions/runs/1",
              "https://github.com/yahyaallouchi5-2025/EdgeValor/actions/runs/1/../../x", "https://github.com.evil.example/yahyaallouchi5-2025/EdgeValor/actions/runs/1"):
        assert not rx.match(u), u
    assert "u=>GIRO_OK.test(u)?" in JS
