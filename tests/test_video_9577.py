"""v9.577: il video della landing usa la lingua della pagina solo se il file nuovo esiste."""
import os
from cot_radar import vetrina


def test_senza_file_resta_il_video_di_prima(tmp_path, monkeypatch):
    monkeypatch.setattr(vetrina, "WEB_DIR", str(tmp_path))
    assert vetrina.reel_file("en") == "reel_pc2.mp4"


def test_con_il_file_vince_quello_nella_lingua(tmp_path, monkeypatch):
    monkeypatch.setattr(vetrina, "WEB_DIR", str(tmp_path))
    os.makedirs(tmp_path / "media")
    (tmp_path / "media" / "reel_pc3_en.mp4").write_bytes(b"x")
    assert vetrina.video_src(vetrina.reel_file("en")) == "/media/reel_pc3_en.mp4"
    assert vetrina.reel_file("it") == "reel_pc2.mp4"
