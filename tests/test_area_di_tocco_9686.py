"""v9.686 (analisi UI/UX del 29/12/2026): sugli schermi a tocco la stella della watchlist e i tasti (i) hanno un'area
di tocco invisibile di circa 40px. L'aspetto non cambia e col mouse non cambia nulla."""
import os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CSS = open(os.path.join(R, "web", "stile.css"), encoding="utf-8").read()


def test_area_di_tocco_solo_sugli_schermi_a_tocco():
    i = CSS.index("/* v9.686 (analisi UI/UX")
    blocco = CSS[i:i + 1100]
    assert "@media (pointer:coarse){" in blocco
    assert ".stl::after{inset:-6px}" in blocco                                               # 28 + 6 + 6 = 40px
    assert "button.info::after,details.info>summary::after{inset:-10px}" in blocco           # 19 + 10 + 10 = 39px
    assert "gi-tk" not in blocco.split("*/")[1]                                              # i ticker hanno gia' la loro area
