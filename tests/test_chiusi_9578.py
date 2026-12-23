"""v9.578: dati Premium cifrati nei rami azioni e storico."""
import json
import os
import subprocess

try:
    import pytest
except ImportError:                 # sul server del sito i test girano con unittest, senza pytest
    import unittest
    raise unittest.SkipTest("serve pytest")

from cot_radar import azioni, chiusi, satellite, sorveglianza

pytest.importorskip("cryptography")
K = "frase-di-prova-lunga-abbastanza-123"


def scrivi(base, nome, obj):
    p = os.path.join(str(base), nome)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, "w") as f:
        json.dump(obj, f)


@pytest.fixture
def az(tmp_path):
    scrivi(tmp_path, "pubblico/titoli/AAA.json", {"segreto": 1})
    scrivi(tmp_path, "pubblico/satellite.json", {"titoli": ["AAA"]})
    scrivi(tmp_path, "pubblico/utili/AAA.json", {"u": []})
    scrivi(tmp_path, "pubblico/mag7.json", {"aggiornato": "2026-12-22", "indici": {"sp500": {"peso7": 33}, "ndx": {"peso7": 45}},
                                           "titoli": [{"t": t, "p": 10, "w_sp": 1, "w_ndx": 2, "x": "privato"} for t in "ABCDEFG"]})
    scrivi(tmp_path, "stato.json", {})
    return tmp_path


def test_azioni_andata_e_ritorno(az, monkeypatch):
    monkeypatch.setenv("ARCHIVIO_KEY", K)
    monkeypatch.setattr(chiusi, "PEZZO", 100)
    prima = {n: open(az / n, "rb").read() for n in chiusi.elenco(str(az), "azioni")}
    assert chiusi.chiudi(str(az), "azioni") == 3
    assert not (az / "pubblico/titoli/AAA.json").exists() and (az / "pubblico/utili/AAA.json").exists()
    assert b"segreto" not in b"".join(p.read_bytes() for p in (az / "chiuso").iterdir())
    assert "privato" not in (az / "pubblico/mag7_stato.json").read_text()
    chiusi.apri(str(az), "azioni")
    assert {n: open(az / n, "rb").read() for n in chiusi.elenco(str(az), "azioni")} == prima


def test_senza_chiave_resta_come_prima_ma_mai_sopra_file_chiusi(az, monkeypatch):
    monkeypatch.delenv("ARCHIVIO_KEY", raising=False)
    assert chiusi.chiudi(str(az), "azioni") == 0 and (az / "pubblico/titoli/AAA.json").exists()
    monkeypatch.setenv("ARCHIVIO_KEY", K)
    chiusi.chiudi(str(az), "azioni")
    for sbagliata in ("", K + "x"):
        monkeypatch.setenv("ARCHIVIO_KEY", sbagliata)
        assert chiusi.main(["", "apri", str(az), "azioni"]) == 1


def test_storico_non_riscrive_se_uguale(tmp_path, monkeypatch):
    monkeypatch.setenv("ARCHIVIO_KEY", K)
    scrivi(tmp_path, "portafogli/ultimo.json", {"composizione": [1]})
    scrivi(tmp_path, "segnali/opportunita.json", {})
    chiusi.chiudi(str(tmp_path), "storico")
    q = tmp_path / "portafogli/ultimo.json.enc"
    b = q.read_bytes()
    assert not (tmp_path / "portafogli/ultimo.json").exists() and (tmp_path / "segnali/opportunita.json").exists()
    chiusi.apri(str(tmp_path), "storico")
    chiusi.chiudi(str(tmp_path), "storico")
    assert q.read_bytes() == b
    chiusi.apri(str(tmp_path), "storico")
    scrivi(tmp_path, "portafogli/ultimo.json", {"composizione": [2]})
    chiusi.chiudi(str(tmp_path), "storico")
    assert q.read_bytes() != b


def test_dal_ramo_al_sito(az, tmp_path_factory, monkeypatch):
    """Il giro vero: ramo chiuso su un'origine git, poi copia nel sito e lettura delle azioni scelte."""
    monkeypatch.setenv("ARCHIVIO_KEY", K)
    chiusi.chiudi(str(az), "azioni")
    g = lambda d, *a: subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@t"] + list(a), cwd=d, check=True, capture_output=True)
    g(az, "init", "-q", "-b", "azioni"); g(az, "add", "-A"); g(az, "commit", "-qm", "x")
    casa = tmp_path_factory.mktemp("casa")
    g(casa, "init", "-q"); g(casa, "remote", "add", "origin", str(az))
    monkeypatch.chdir(casa)
    monkeypatch.setattr(azioni, "_premium", lambda d: None)
    monkeypatch.setattr(azioni, "_schede_a_mano", lambda d: None)
    assert azioni.copia_nel_sito(str(casa / "sito"))
    assert json.load(open(casa / "sito/azioni/titoli/AAA.json")) == {"segreto": 1}
    assert (casa / "sito/azioni/utili/AAA.json").exists()
    assert satellite.leggi() == {"titoli": ["AAA"]}


def test_la_sorveglianza_accetta_il_riassunto(az, monkeypatch):
    from datetime import datetime, timezone
    monkeypatch.delenv("ARCHIVIO_KEY", raising=False)
    chiusi.chiudi(str(az), "azioni")
    m7 = json.load(open(az / "pubblico/mag7_stato.json"))
    assert sorveglianza.problemi_mag7(datetime(2026, 12, 23, 8, tzinfo=timezone.utc), m7) == []
