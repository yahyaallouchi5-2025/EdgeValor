# v9.374 crescita a maggioranza di 3 indicatori (anticipatore OCSE, produzione industriale, vendite o PIL mensile)
import json
import unittest

from cot_radar import economie as E
from cot_radar import quadro as Q


def serie(dal, valori):
    """{mese: valore} a partire dal mese `dal`."""
    return {Q.mm(dal, i): v for i, v in enumerate(valori)}


class DirezioneAttivita(unittest.TestCase):
    def test_media_a_3_mesi_contro_6_mesi_prima(self):
        su = E.direzione_attivita(serie("2025-01", [100 + i for i in range(12)]))
        giu = E.direzione_attivita(serie("2025-01", [100 - i for i in range(12)]))
        self.assertEqual(min(su), "2025-09")              # servono 9 mesi di dati
        self.assertTrue(all(su.values()))
        self.assertFalse(any(giu.values()))

    def test_un_mese_anomalo_non_gira_la_direzione(self):
        v = [100 + i for i in range(12)]
        v[-1] = v[-2] - 3                                  # ultimo mese in forte calo, media a 3 mesi ancora sopra
        self.assertTrue(E.direzione_attivita(serie("2025-01", v))["2025-12"])

    def test_buco_nei_dati_salta_il_mese(self):
        s = serie("2025-01", [100 + i for i in range(12)])
        del s["2025-11"]
        d = E.direzione_attivita(s)
        self.assertNotIn("2025-11", d)
        self.assertNotIn("2025-12", d)

    def test_variazione(self):
        s = serie("2025-01", [100] * 6 + [110] * 6)
        self.assertAlmostEqual(E.variazione_attivita(s, "2025-12"), 10.0)
        self.assertIsNone(E.variazione_attivita(s, "2025-05"))


class Voto(unittest.TestCase):
    M = ["2026-0%d" % i for i in range(1, 7)]

    def test_maggioranza_2_su_3(self):
        cli = {m: False for m in self.M}
        a = {m: True for m in self.M}
        b = {m: True for m in self.M}
        self.assertTrue(all(E.direzione_voto(cli, [a, b]).values()))
        self.assertFalse(any(E.direzione_voto(cli, [a, {m: False for m in self.M}]).values()))

    def test_senza_altri_indicatori_resta_l_anticipatore(self):
        cli = {"2026-01": True, "2026-02": False, "2026-03": True}
        self.assertEqual(E.direzione_voto(cli, []), cli)

    def test_parita_tiene_la_direzione_di_prima(self):
        cli = {"2026-01": False, "2026-02": False, "2026-03": True, "2026-04": True}
        a = {"2026-01": False, "2026-02": False, "2026-03": False, "2026-04": True}
        v = E.direzione_voto(cli, [a])
        self.assertEqual(v, {"2026-01": False, "2026-02": False, "2026-03": False, "2026-04": True})

    def test_dato_vecchio_oltre_3_mesi_non_vota(self):
        cli = {m: True for m in self.M}
        vecchio = {"2026-01": False}
        altro = {"2026-01": False}
        v = E.direzione_voto(cli, [vecchio, altro])
        self.assertFalse(v["2026-04"])                    # a 3 mesi di distanza vota ancora: 1 su, 2 giu
        self.assertTrue(v["2026-05"])                     # a 4 mesi non vota piu': resta il solo anticipatore
        self.assertTrue(v["2026-06"])


class Fase(unittest.TestCase):
    def dati(self):
        cli = serie("2024-01", [100 - 0.2 * i for i in range(30)])          # anticipatore in calo
        cpi = serie("2024-01", [2.0] * 30)                                   # inflazione ferma sotto il 3%
        su = serie("2024-01", [100 + i for i in range(30)])
        return cli, cpi, su

    def test_senza_att_resta_la_regola_di_prima(self):
        cli, cpi, _ = self.dati()
        st = E.fase(cli, cpi, None)
        self.assertFalse(st["cresce"])
        self.assertNotIn("voti", st)

    def test_due_indicatori_in_aumento_battono_l_anticipatore(self):
        cli, cpi, su = self.dati()
        st = E.fase(cli, cpi, None, att={"ip": su, "ret": su})
        self.assertTrue(st["cresce"])
        self.assertEqual(st["regime"], "Ripresa")
        self.assertEqual((st["voti"]["su"], st["voti"]["tot"]), (2, 3))
        self.assertEqual([x["k"] for x in st["voti"]["ind"]], ["cli", "ip", "ret"])
        self.assertFalse(st["voti"]["ind"][0]["su"])
        json.dumps(st)                                    # il risultato deve essere serializzabile

    def test_att_vuota_o_sporca_non_rompe(self):
        cli, cpi, _ = self.dati()
        for att in ({}, {"ip": {}}, {"ip": {"2025-Q1": 3, "x": "y"}}, {"ip": {"2025-01": float("nan")}}):
            st = E.fase(cli, cpi, None, att=att)
            self.assertFalse(st["cresce"])
            self.assertNotIn("voti", st)

    def test_indicatore_fermo_da_mesi_non_vota_e_non_compare(self):
        cli, cpi, su = self.dati()
        vecchio = {m: v for m, v in su.items() if m <= "2025-06"}            # fermo a un anno prima
        st = E.fase(cli, cpi, None, att={"ip": vecchio, "ret": su})
        self.assertEqual([x["k"] for x in st["voti"]["ind"]], ["cli", "ret"])
        self.assertEqual(st["voti"]["tot"], 2)


class Scarico(unittest.TestCase):
    def test_una_fonte_giu_non_ferma_le_altre(self):
        csv = "REF_AREA,MEASURE,TIME_PERIOD,OBS_VALUE\n" + "".join(
            "USA,%s,%s,%s\n" % (mis, Q.mm("2023-01", i), 100 + i) for mis in ("PRVM", "TOVM") for i in range(30))

        def get(url, timeout=120):
            if "oecd" in url:
                return csv
            raise OSError("fonte giu'")

        def post(url, corpo, timeout=120):
            raise OSError("fonte giu'")

        out = E.scarica_attivita(get=get, post=post)
        self.assertEqual(sorted(out), ["usa"])
        self.assertEqual(sorted(out["usa"]), ["ip", "ret"])
        self.assertEqual(len(out["usa"]["ip"]), 30)

    def test_serie_troppo_corta_scartata(self):
        csv = "REF_AREA,MEASURE,TIME_PERIOD,OBS_VALUE\nUSA,PRVM,2026-01,100\n"
        out = E.scarica_attivita(get=lambda u, timeout=120: csv if "oecd" in u else (_ for _ in ()).throw(OSError()),
                                 post=lambda *a, **k: (_ for _ in ()).throw(OSError()))
        self.assertEqual(out, {})

    def test_economie_attive(self):
        self.assertEqual(set(E.ATT_ECONOMIE), {"usa", "eur", "gbr", "can"})   # Giappone e Australia: regola di prima
        self.assertEqual({e for e, _, _ in E.FONTI_ATT}, set(E.ATT_ECONOMIE))




class Etichette(unittest.TestCase):
    """v9.375 con la crescita in calo il nome lo decide il livello dell'inflazione (3%), non il verso."""

    def test_stagflazione_solo_dal_3_per_cento(self):
        self.assertEqual(E.regime(False, True, 2.3, 1.4), "Rallentamento")     # Giappone 12/2026: in salita ma al 2,3%
        self.assertEqual(E.regime(False, True, 3.7, 3.2), "Stagflazione")
        self.assertEqual(E.regime(False, False, 4.5, 6.0), "Stagflazione")     # in calo ma ancora alta
        self.assertEqual(E.regime(False, False, 2.0, 2.9), "Rallentamento")
        self.assertEqual(E.regime(False, False, 3.0, 3.0), "Stagflazione")

    def test_con_la_crescita_in_salita_non_cambia(self):
        self.assertEqual(E.regime(True, True, 2.3, 1.4), "Espansione")
        self.assertEqual(E.regime(True, False, 3.7, 4.2), "Ripresa")
        self.assertEqual(E.regime(True, False, 3.5, 3.4), "Espansione")        # ferma sopra il 3%


if __name__ == "__main__":
    unittest.main()
