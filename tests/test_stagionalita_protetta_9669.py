"""v9.669 (Ya, 27/12/2026: "dati non piu' scaricabili da fuori"): la Stagionalita' oraria entra nel sito protetta con
la chiave Premium (orari_sito.py) e nel ramo "orari" si chiude con ARCHIVIO_KEY (chiusi.py, tipo "orari").
Restano in chiaro, per scelta: l'elenco degli strumenti, EUR/USD (assaggio del Basic, v9.650) e il file "semplice"
per i link condivisi (v9.631)."""
import json
import os
import pathlib

from cot_radar import chiusi, orari_sito, premium

R = pathlib.Path(__file__).resolve().parents[1]
TAB = {"s": "GBPUSD.FOREX", "n": "GBP/USD", "ora": {"tutti": {"9": [10, 60, 0.1, 0.2, -0.1, 2, 1.5, 1]}},
       "smart": {"anni": {"10": {"dal": 2016, "al": 2025}}}}


def _file():
    return {"indice.json": json.dumps({"simboli": [{"s": "EURUSD.FOREX"}, {"s": "GBPUSD.FOREX"}]}).encode(),
            "EURUSD.FOREX.json": json.dumps(dict(TAB, s="EURUSD.FOREX", n="EUR/USD")).encode(),
            "GBPUSD.FOREX.json": json.dumps(TAB).encode(),
            "oresett/GBPUSD.FOREX.json": json.dumps({"s": "GBPUSD.FOREX", "w": {"1": [1, 2]}}).encode(),
            "oresett/EURUSD.FOREX.json": json.dumps({"s": "EURUSD.FOREX", "w": {"1": [1, 2]}}).encode()}


def test_nel_sito_le_tabelle_sono_protette(tmp_path, monkeypatch):
    monkeypatch.setattr(premium, "file_premium", lambda obj, basic=None: {"__p": {"id": "x", "iv": "y", "c": "z"}})
    p, c, s = orari_sito.scrivi(_file(), str(tmp_path))
    assert (p, c, s) == (2, 3, 2)
    leggi = lambda n: json.loads((tmp_path / n).read_text(encoding="utf-8"))
    assert list(leggi("GBPUSD.FOREX.json")) == ["__p"] and list(leggi("oresett/GBPUSD.FOREX.json")) == ["__p"]
    assert "ora" in leggi("EURUSD.FOREX.json") and "w" in leggi("oresett/EURUSD.FOREX.json")   # assaggio del Basic
    assert "simboli" in leggi("indice.json")


def test_file_semplice_senza_tabelle_orarie(tmp_path, monkeypatch):
    monkeypatch.setattr(premium, "file_premium", lambda obj, basic=None: {})
    orari_sito.scrivi(_file(), str(tmp_path))
    d = json.loads((tmp_path / "semplice" / "GBPUSD.FOREX.json").read_text(encoding="utf-8"))
    assert set(d) == {"s", "n", "smart"} and d["n"] == "GBP/USD"         # quello che serve ai link condivisi, niente "ora"


def test_senza_chiave_nessun_dato_premium_esce(tmp_path, monkeypatch):
    monkeypatch.setattr(premium, "file_premium", lambda obj, basic=None: {})   # chiave della pubblicazione assente
    orari_sito.scrivi(_file(), str(tmp_path))
    assert json.loads((tmp_path / "GBPUSD.FOREX.json").read_text(encoding="utf-8")) == {}


def test_nomi_solo_primo_livello_e_oresett():
    n = orari_sito._nomi(["pubblico/indice.json", "pubblico/GBPUSD.FOREX.json", "pubblico/oresett/GBPUSD.FOREX.json",
                          "pubblico/h1/GBPUSD.FOREX.json", "pubblico/d1/x.json", "altro/y.json", "pubblico/z.txt"])
    assert n == ["GBPUSD.FOREX.json", "indice.json", "oresett/GBPUSD.FOREX.json"]      # candele e prezzi restano fuori


def test_chiusura_nel_ramo_con_esclusioni(tmp_path, monkeypatch):
    monkeypatch.setenv("ARCHIVIO_KEY", "una frase di prova lunga abbastanza 123")
    for n, b in _file().items():
        q = tmp_path / "pubblico" / n
        q.parent.mkdir(parents=True, exist_ok=True)
        q.write_bytes(b)
    (tmp_path / "pubblico" / "h1").mkdir()
    (tmp_path / "pubblico" / "h1" / "GBPUSD.FOREX.json").write_text("[]")
    assert chiusi.elenco(str(tmp_path), "orari") == ["pubblico/GBPUSD.FOREX.json", "pubblico/oresett/GBPUSD.FOREX.json"]
    assert chiusi.chiudi(str(tmp_path), "orari") == 2
    assert not (tmp_path / "pubblico" / "GBPUSD.FOREX.json").exists()
    assert (tmp_path / "pubblico" / "EURUSD.FOREX.json").exists() and (tmp_path / "pubblico" / "indice.json").exists()
    assert (tmp_path / "pubblico" / "h1" / "GBPUSD.FOREX.json").exists()               # le candele non si toccano
    assert chiusi.apri(str(tmp_path), "orari") == 2
    assert json.loads((tmp_path / "pubblico" / "GBPUSD.FOREX.json").read_text()) == TAB


def test_scheda_legge_prima_dal_sito():
    s = (R / "web/js/10b_stag_roma.js").read_text(encoding="utf-8")
    assert 'fetch("../orari/"+nome' in s and "return leggiJ(BASE+nome);" in s
    assert 'leggiS(encodeURIComponent(sy)+".json")' in s and 'leggiS("indice.json")' in s
    assert '"../orari/oresett/"' in (R / "web/js/10c_stag_smart.js").read_text(encoding="utf-8")
    assert "https://edgevalor.com/orari/semplice/" in (R / "cot_radar/pagine_pubbliche.py").read_text(encoding="utf-8")
