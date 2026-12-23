"""v9.582: sulla landing gira il video nella lingua della pagina."""
from cot_radar import vetrina


def test_video_nella_lingua():
    for l in ("it", "en"):
        h = vetrina.video_html(l)
        assert f"reel_pc3_{l}.mp4" in h and h.count("<video") == 1
