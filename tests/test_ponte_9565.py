# v9.565 sezione "ponte" della landing: testi nelle due lingue, collegamenti alle sezioni, immagini presenti e leggere
import os
from cot_radar import vetrina as V


def test_ponte_testi_e_collegamenti():
    it, en = V.video_html("it"), V.video_html("en")
    assert "Il portafoglio è solo <em>il punto di partenza.</em>" in it
    assert "The portfolio is only <em>the starting point.</em>" in en
    for h in (it, en):
        assert 'href="#disegno"' in h and 'href="#simulatore"' in h and h.count("<video") == 1 and h.count("<h2>") == 1
    assert "ponte_sim_it.avif" in it and "ponte_sim_en.avif" in en and "Scopri" not in en


def test_ponte_immagini():
    for f in V.IMG_PONTE:
        p = os.path.join(V.WEB_DIR, "media", f)
        b = open(p, "rb").read()
        assert b[4:12] == b"ftypavif" and 1000 < len(b) < 40000, f
        assert any(f in V.video_html(x) for x in ("it", "en")), f


def test_ponte_css_e_video():
    s = open(os.path.join(V.WEB_DIR, "home.html"), encoding="utf-8").read()
    assert '".vsez .scr,.vpo-st"' in s and "transform:matrix3d(" in s and "translate(-960px,-96px)" in s
