# -*- coding: utf-8 -*-
"""v9.619 copertina dei video della pagina iniziale: senza, un video che non parte lascia lo schermo nero."""
import os
import re
import unittest

from cot_radar import vetrina as V


class Copertine(unittest.TestCase):
    def test_ogni_video_ha_la_sua_copertina_nel_progetto(self):
        self.assertEqual(len(V.copertine()), 6)                      # tre video, italiano e inglese
        for f in V.copertine():
            p = os.path.join(V.WEB_DIR, "media", f)
            self.assertTrue(os.path.exists(p), f)
            self.assertLess(os.path.getsize(p), 60_000, f)           # leggere: non rallentano la pagina

    def test_i_tre_video_la_usano_nelle_due_lingue(self):
        for lang in ("it", "en"):
            h = V.video_html(lang) + V.simulatore_html(lang) + V.disegno_html(lang)
            video = re.findall(r"<video[^>]*>", h)
            self.assertEqual(len(video), 3)
            for v in video:
                self.assertRegex(v, r'poster="/media/reel_[a-z0-9]+_%s\.avif"' % lang)

    def test_senza_file_niente_attributo(self):
        self.assertEqual(V.copertina("video_che_non_esiste.mp4"), "")


if __name__ == "__main__":
    unittest.main()
