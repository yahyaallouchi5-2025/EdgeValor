# -*- coding: utf-8 -*-
"""v9.575 le correzioni delle schede azienda vanno online a ogni pubblicazione, prima della cifratura."""
import json
from cot_radar import azioni as A


def test_correzioni_applicate_nella_copia(tmp_path, monkeypatch):
    src = tmp_path / "dati" / "pubblico" / "profili"
    src.mkdir(parents=True)
    (src / "TSLA.json").write_text(json.dumps({"t": "TSLA", "sede": "Austin", "paese": "Israele"}), encoding="utf-8")
    (src / "WEB.AX.json").write_text(json.dumps({"t": "WEB.AX", "vuoto": 1}), encoding="utf-8")
    visti = {}
    monkeypatch.setattr(A, "_premium", lambda d: visti.update({t: json.load(open(f"{d}/profili/{t}.json", encoding="utf-8")) for t in ("TSLA", "WEB.AX")}))
    assert A.copia_nel_sito(str(tmp_path / "sito"), cartella_locale=str(tmp_path / "dati"))
    assert visti["TSLA"]["paese"] == "Stati Uniti d'America"
    assert "WebBeds" in visti["WEB.AX"]["desc"]["testo"] and visti["WEB.AX"]["isin"] == "AU000000WEB7"
    assert json.loads((src / "TSLA.json").read_text(encoding="utf-8"))["paese"] == "Israele"      # l'originale non si tocca
