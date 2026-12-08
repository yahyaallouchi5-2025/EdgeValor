"""v9.297 Potere d'acquisto per paese (cot_radar/potere.py): lettura JSON-stat di Eurostat, metriche, indice base 2021."""
import unittest

from cot_radar import potere, costo_vita


def jsonstat(serie, dim="coicop18"):
    """serie = {(paese, codice): {periodo: valore}} -> risposta JSON-stat minima come quella di Eurostat."""
    geo = sorted({p for p, _ in serie}); cod = sorted({c for _, c in serie}); tempi = sorted({t for v in serie.values() for t in v})
    dims = ["freq", dim, "geo", "time"]; sz = [1, len(cod), len(geo), len(tempi)]
    val = {}
    for (p, c), pts in serie.items():
        for t, v in pts.items():
            pos = ((0 * len(cod) + cod.index(c)) * len(geo) + geo.index(p)) * len(tempi) + tempi.index(t)
            val[str(pos)] = v
    cat = lambda l: {"category": {"index": {x: i for i, x in enumerate(l)}}}
    return {"id": dims, "size": sz, "value": val,
            "dimension": {"freq": cat(["M"]), dim: cat(cod), "geo": cat(geo), "time": cat(tempi)}}


class Potere(unittest.TestCase):
    def test_leggi(self):
        s = {("IT", "TOTAL"): {"2026-10": 5.6, "2026-11": 5.6}, ("DE", "FOOD"): {"2026-11": 1.2}}
        self.assertEqual(potere.leggi(jsonstat(s), "coicop18"), s)

    def test_paese(self):
        eu = {"hicp_a": {"IT": {"TOTAL": {"2026-10": 5.6, "2026-11": 5.8}, "NRG": {"2026-11": 32.4}}},
              "hicp_i": {"IT": {"TOTAL": {"2021-01": 100.0, "2026-11": 128.7}}},
              "pil": {"IT": {"v": {"2026-Q2": 0.2, "2026-Q3": 0.1}}}}
        x = potere.paese(eu, "IT")
        self.assertEqual(x["k"]["TOTAL"]["v"], 5.8)
        self.assertEqual(x["k"]["TOTAL"]["prima"], 5.6)
        self.assertEqual(x["k"]["pil"]["al"], "2026-Q3")
        self.assertEqual(x["idx"]["TOTAL"], [100.0, 128.7])
        self.assertEqual(x["mesi"], ["2021-01", "2026-11"])
        self.assertIsNone(potere.paese(eu, "DE"))                  # senza prezzi il paese non compare
        self.assertEqual(list(potere.tutti(eu)), ["IT"])

    def test_scarica_isolato(self):
        def finto(url):
            if "une_rt_m" in url:
                raise OSError("rete")
            if "prc_hicp_minr" in url and "RCH_A" in url:
                return jsonstat({("IT", "TOTAL"): {"2026-11": 5.6}})
            return jsonstat({})
        eu = potere.scarica({"disocc": {"IT": {"v": {"2026-09": 6.4}}}}, get=finto)
        self.assertEqual(eu["hicp_a"]["IT"]["TOTAL"], {"2026-11": 5.6})
        self.assertEqual(eu["disocc"]["IT"]["v"], {"2026-09": 6.4})       # fonte ferma: resta la copia

    def test_mutuo_e_fattori(self):
        bce = {"mir_GR_F": {"2025-10": 4.0, "2026-10": 4.5}, "eur": {"2026-%02d-%02d" % (m, d): 1.10 for m in (10, 11) for d in range(1, 28)}}
        m = costo_vita.mutuo_paese(bce, "EL")                      # Grecia: EL per Eurostat, GR per la BCE
        self.assertEqual(m["var"]["a12"], 0.5)
        self.assertIsNone(costo_vita.mutuo_paese(bce, "CH"))
        fred = {"brent": {"2026-11-%02d" % d: 90.0 + d for d in range(1, 29)}, "gas": {"2026-09-01": 10.0, "2026-10-01": 11.0}}
        f = costo_vita.fattori(fred, bce)
        self.assertEqual(f["gas"]["m1"], 10.0)
        self.assertEqual(f["gas"]["v"], round(11.0 / 0.293071 / 1.10))
        self.assertIn("brent", f)


if __name__ == "__main__":
    unittest.main()
