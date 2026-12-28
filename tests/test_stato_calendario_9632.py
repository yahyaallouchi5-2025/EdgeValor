# -*- coding: utf-8 -*-
"""v9.632 (Ya, 26/12/2026): nome della fonte accanto a "dato in ritardo"; tasso BCE e PCE dalle fonti ufficiali."""
import os
import unittest

RADICE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def leggi(*p):
    with open(os.path.join(RADICE, *p), encoding="utf-8") as fh:
        return fh.read()


class StatoDatiECalendario(unittest.TestCase):
    """v9.632: nome della fonte accanto a "dato in ritardo"; tasso BCE e PCE dalle fonti ufficiali."""

    def test_nome_della_fonte(self):
        s = leggi("web", "js", "35_sidebar.js")
        self.assertIn('(rit==1?"1 dato in ritardo":rit+" dati in ritardo")+quali', s)
        self.assertIn('.split(":")[0].trim()', s)

    def test_bce_e_pce(self):
        from cot_radar import calendario_pub as P
        from datetime import datetime, timezone
        testo = "TIME_PERIOD,OBS_VALUE\n2026-09-16,2.65\n2026-12-23,2.9\n"
        serie = P._bce(testo)
        self.assertEqual(serie[datetime.now(timezone.utc).strftime("%Y-%m-%d")], 2.9)      # il tasso in vigore vale fino a oggi
        t = datetime(2026, 12, 17, 13, 15, tzinfo=timezone.utc)
        self.assertEqual(P._calcola(serie, "g7", None, t), 2.9)                             # decisione del 17/12: 2,90
        self.assertEqual(P.TOLL["PCE"], 0.3)
        self.assertEqual(P.TOLL["PCE core"], 0.3)


class DisoccupazioneUK(unittest.TestCase):
    def test_mese_prima(self):
        from cot_radar import calendario_pub as P
        serie = {"2026-08-01": 4.6, "2026-09-01": 4.7, "2025-12-01": 5.2}
        self.assertEqual(P._calcola(serie, "vp", "2026-10", None), 4.7)      # "ott 2026" del calendario = settembre dell'ONS
        self.assertEqual(P._calcola(serie, "vp", "2026-01", None), 5.2)      # gennaio -> dicembre dell'anno prima
        self.assertEqual(P.UFFICIALI[("GB", "Disoc.")][2], "vp")


class AggiornamentoERiprova(unittest.TestCase):
    """v9.633 (Ya, 26/12/2026): pillola "Nuova versione disponibile · Aggiorna" e nuovi tentativi della Stagionalita'."""

    def test_pillola_versione(self):
        s = leggi("web", "js", "01_base.js")
        self.assertIn('function avvisoVersione(){if(!window.__nuovaVersione||document.getElementById("ebnv"))return;', s)
        self.assertEqual(s.count("ricarica();avvisoVersione();"), 2)       # dopo entrambi i controlli (dati e pagina)
        self.assertIn('sessionStorage.setItem("ebRitorno"', s[s.index("function avvisoVersione"):s.index("function controllaVersione")])
        self.assertIn(".ebnv{position:fixed;", leggi("web", "stile.css"))

    def test_stagionalita_riprova(self):
        s = leggi("web", "js", "10b_stag_roma.js")
        self.assertIn("const leggiJ=(u,n=3)=>", s)
        self.assertIn('leggiS("indice.json")', s)                         # v9.669 prima dal sito...
        self.assertIn("return leggiJ(BASE+nome);", s)                     # ...poi dal ramo, con i nuovi tentativi di prima
        self.assertIn("R.ko=true;avviato=false;", s)                       # riaprendo la scheda si riprova
        self.assertIn('id="srriprova"', s)
        self.assertIn('ebErrore("Stagionalità: dati non arrivati"', s)


class CopiaDiRiserva(unittest.TestCase):
    """v9.634: le letture fallite dei rami orari, azioni e storico passano dalla seconda rete; il ramo live mai."""

    def test_riserva(self):
        s = leggi("web", "js", "01_base.js")
        self.assertIn('const EB_RISERVA="https://cdn.jsdelivr.net/gh/yahyaallouchi5-2025/"+EB_REPO+"@";', s)
        self.assertIn('if(!/^(orari|azioni|storico|pattern)$/.test(ramo))return vera(u,o);', s)      # "live" escluso: mai prezzi vecchi
        self.assertIn('(o&&o.method&&o.method!="GET")', s)                                    # solo letture
        self.assertIn('"r="+Math.floor(Date.now()/36e5)', s)                                  # mai un file tenuto 7 giorni dal browser
        self.assertIn('ebErrore("Dati: usata la copia di riserva"', s)

    def test_riserva_della_sorveglianza(self):
        from cot_radar import sorveglianza as S
        u = "https://raw.githubusercontent.com/yahyaallouchi5-2025/EdgeValor/orari/pubblico/indice.json?t=1"
        self.assertTrue(S._riserva(u).startswith("https://cdn.jsdelivr.net/gh/yahyaallouchi5-2025/EdgeValor@orari/pubblico/indice.json?r="))
        self.assertIsNone(S._riserva(u.replace("/orari/", "/live/")))          # prezzi di adesso: mai dalla copia
        self.assertIsNone(S._riserva("https://api.github.com/repos/x/y"))
        b = "https://raw.githubusercontent.com/yahyaallouchi5-2025/EdgeValor/storico/"
        self.assertIsNone(S._riserva(b + "segnali/notificati.json"))                 # v9.635 cursori: mai dalla copia (invii doppi)
        self.assertIsNone(S._riserva(b + "segnali/opportunita.json"))
        self.assertIsNotNone(S._riserva(b + "calendario_eco.json"))
        self.assertIsNotNone(S._riserva(b.replace("/storico/", "/dati-cot/") + "manifest.json"))
