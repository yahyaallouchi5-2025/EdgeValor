"""v9.665 (Ya, 27/12/2026: "Vai con anteprima" poi "Si'"): due righe di stato nell'Azionario, mostrate SOLO quando il
dato informa (studi/ampiezza_usa.py e studi/mag7_indici.py, dentro e fuori campione).
  - ampiezza USA (titoli sopra la media a 200 giorni): sotto 30% "compressa", 30-50% "in deterioramento", sopra nessuna riga;
  - Magnifiche 7: "Concentrazione elevata" quando battono l'S&P 500 di oltre 10 punti in 3 mesi.
Il conteggio "N su 7 sopra la media" e' stato scartato: cambia segno tra i due periodi."""
import pathlib, re
R = pathlib.Path(__file__).resolve().parents[1]
AZ = (R / "web/js/22_azioni.js").read_text(encoding="utf-8")
M7 = (R / "web/js/22b_mag7.js").read_text(encoding="utf-8")


def test_ampiezza_soglie_e_niente_riga_sopra_50():
    assert 'stato=q<30?"compressa":q<50?"deter":""' in AZ
    assert "if(!a||!a.stato)return \"\";" in AZ
    assert "const AMP_MIN=300;" in AZ                                   # pochi titoli = dato non affidabile = niente riga


def test_ampiezza_e_un_div_per_il_fumetto():
    assert '<div class="az-amp ' in AZ and '<p class="az-amp' not in AZ   # un <details> dentro un <p> esce dalla riga


def test_concentrazione_solo_oltre_10_punti():
    assert "const CONC_MIN=10;" in M7 and "v!=null&&v>CONC_MIN" in M7
    assert "R.length!=7||R.some(x=>x==null)" in M7                       # servono tutte e 7


def test_spiegazione_in_un_solo_punto():
    assert M7.count("Concentrazione elevata</b>:") == 1                  # nella (i) del riquadro, non in un secondo fumetto
    assert "N su 7" not in M7


def test_niente_parole_vietate_e_inglese():
    for s in (AZ, M7):
        assert not re.search(r"cadut[ae]", s.split("v9.665")[1][:3000], re.I)
    en = (R / "web/js/00t_lingua.js").read_text(encoding="utf-8")
    for k in ("Ampiezza compressa", "Ampiezza in deterioramento", "Concentrazione elevata"):
        assert '"%s":' % k in en
