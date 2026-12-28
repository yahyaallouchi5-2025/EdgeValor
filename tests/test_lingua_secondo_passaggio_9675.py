"""v9.675 (Ya, 28/12/2026: "EN deve passare tutto il terminale in inglese e viceversa"). Giro completo in inglese, computer e
telefono, con tutte le (i) aperte e i pannelli dei Portafogli: restavano in italiano alcune parole della (i) della scheda
Paesi (traduzioni aggiunte DOPO il primo giro del traduttore), le scritte delle barre dei giorni nella Volatilita',
"Correlazione con" nel Confronto profili e la descrizione della barra delle Magnifiche 7."""
import os
L = open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web", "js", "00t_lingua.js"), encoding="utf-8").read()


def test_secondo_passaggio_dopo_tutti_i_dizionari():
    i = L.index("setTimeout(()=>{try{giro(document.body);")
    assert i < L.index(' giro(document.body);document.title=')          # dentro il traduttore (solo in inglese)
    assert L.count("setTimeout(()=>{try{giro(document.body);") == 1


def test_voci_aggiunte():
    for k in ('"Mon: #% (ultimo anno #%)":"Mon: #% (last year #%)"', '"Correlazione con":"Correlation with"',
              '"Peso delle # #%. Le altre # aziende: #%":"Weight of the # #%. The other # companies: #%"', '{"PIL":"GDP"}'):
        assert k in L, k
