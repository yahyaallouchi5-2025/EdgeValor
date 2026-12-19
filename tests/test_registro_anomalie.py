# -*- coding: utf-8 -*-
"""v9.13 registro anomalie (sorveglianza.py): COT in ritardo, riepilogo Telegram, fonti, aperte/chiuse."""
import unittest
import unittest.mock
from datetime import datetime, timezone

from cot_radar import sorveglianza as S
from cot_radar.admin import pubblico

MAR = datetime(2026, 11, 24, 15, 0, tzinfo=timezone.utc)       # martedi': ultimo COT atteso = dati del 17/11
OK_IND = {"generato": "2026-11-24 12:00", "anomalia": None}
OK_LIVE = {"quando": MAR.timestamp() - 600}


def stato(**k):
    s = {"creato": "2026-11-24 14:00:00", "esito": "ok", "fonti": {"cot": "online", "fred": "online"}, "cot_ultimo": "2026-11-17"}
    s.update(k)
    return s


class Controlli(unittest.TestCase):
    def test_tutto_regolare(self):
        self.assertEqual(S.problemi(MAR, stato(), OK_IND, OK_LIVE, cursore={"riepilogo_cot": "2026-11-17"}), [])

    def test_cot_in_ritardo(self):
        p = S.problemi(MAR, stato(cot_ultimo="2026-11-10"), OK_IND, OK_LIVE)
        self.assertTrue(any(x.startswith("Report COT del 17/11") for x in p), p)

    def test_cot_dentro_la_tolleranza(self):
        ven = datetime(2026, 12, 4, 22, 0, tzinfo=timezone.utc)   # venerdi' 23:00 a Roma: uscito da 1h30, non e' ritardo
        p = S.problemi(ven, stato(creato="2026-12-04 22:00:00", cot_ultimo="2026-11-24"), OK_IND, None)
        self.assertFalse(any("Report COT" in x for x in p), p)

    def test_cot_rinviato_dalla_festa(self):
        # Thanksgiving: il report del 24/11 esce lunedi' 30/11. Sabato 28/11 non e' ritardo
        sab = datetime(2026, 11, 28, 12, 0, tzinfo=timezone.utc)
        p = S.problemi(sab, stato(creato="2026-11-28 10:00:00"), {"generato": "2026-11-28 10:00"}, None)
        self.assertFalse(any("Report COT" in x for x in p), p)

    # v9.493 controllo attivo solo con Telegram acceso: qui si prova la logica a Telegram acceso
    @__import__('unittest').mock.patch('cot_radar.sorveglianza._telegram_spento', return_value=False)
    def test_riepilogo_telegram_mancante(self, _spento):
        p = S.problemi(MAR, stato(), OK_IND, OK_LIVE, cursore={"riepilogo_cot": "2026-11-10"})
        self.assertTrue(any(x.startswith("Riepilogo COT del 17/11") for x in p), p)
        # cursore non leggibile: nessun falso allarme
        self.assertEqual(S.problemi(MAR, stato(), OK_IND, OK_LIVE, cursore=None), [])

    def test_fonte_offline(self):
        p = S.problemi(MAR, stato(fonti={"cot": "online", "fred": "cache", "fred_riserva": 3}), OK_IND, OK_LIVE)
        self.assertEqual([x for x in p if x.startswith("Fonte")],
                         ["Fonte FRED non raggiunta nell'ultimo aggiornamento: in uso i dati salvati (cache)."])

    def test_cot_ultimo_pubblico(self):
        self.assertEqual(pubblico({"esito": "ok", "cot_ultimo": "2026-11-17", "voci": [1]}), {"esito": "ok", "cot_ultimo": "2026-11-17"})


class Registro(unittest.TestCase):
    def test_aperta_poi_chiusa(self):
        t1 = datetime(2026, 11, 24, 10, 23, tzinfo=timezone.utc)
        r = S.aggiorna_registro(None, ["Sito non aggiornato da 31 ore (ultima pubblicazione x)."], t1)
        self.assertEqual(r["esito"], "anomalie")
        self.assertEqual(r["aperte"][0]["area"], "Sito")
        self.assertEqual(r["aperte"][0]["dal"], "2026-11-24 11:23")              # ora italiana
        t2 = datetime(2026, 11, 24, 11, 23, tzinfo=timezone.utc)
        r = S.aggiorna_registro(r, ["Sito non aggiornato da 32 ore (ultima pubblicazione x)."], t2)
        self.assertEqual(len(r["aperte"]), 1)
        self.assertEqual(r["aperte"][0]["dal"], "2026-11-24 11:23")              # stessa anomalia: resta la data d'inizio
        self.assertIn("32 ore", r["aperte"][0]["testo"])
        t3 = datetime(2026, 11, 24, 12, 23, tzinfo=timezone.utc)
        r = S.aggiorna_registro(r, [], t3)
        self.assertEqual((r["esito"], r["ok_dal"], r["aperte"]), ("ok", "2026-11-24 13:23", []))
        self.assertEqual(r["chiuse"][0]["al"], "2026-11-24 13:23")
        self.assertEqual([g["n"] for g in r["giri"]], [0, 1, 1])
        r = S.aggiorna_registro(r, [], datetime(2026, 11, 24, 13, 23, tzinfo=timezone.utc))
        self.assertEqual(r["ok_dal"], "2026-11-24 13:23")                       # tutto ok: la data non si sposta

    def test_registro_rovinato(self):
        r = S.aggiorna_registro({"aperte": "x", "giri": [1, {"t": "a", "n": 0}]}, [], MAR)
        self.assertEqual(r["esito"], "ok")
        self.assertEqual(len(r["giri"]), 2)

    def test_aree(self):
        self.assertEqual(S.area("Ultimo giro \"Sito\" fallito: u"), "Workflow")
        self.assertEqual(S.area("Riepilogo COT del 17/11 non inviato"), "Telegram")
        self.assertEqual(S.area("Prezzi fermi da oltre una settimana"), "Azionario")


if __name__ == "__main__":
    unittest.main()


class TestEmailAdmin(unittest.TestCase):
    """v9.20 avvisi solo per email privata. v9.31: i problemi riparabili si segnalano solo se restano al controllo
    dopo (la riparazione automatica non e' bastata), mai due volte; "tutto regolare" solo dopo un avviso."""
    def test_email(self):
        from cot_radar import sorveglianza as s
        from datetime import datetime, timezone
        ora = datetime(2026, 11, 24, 17, 0, tzinfo=timezone.utc)
        inv = []
        f = lambda o, t, e: (inv.append(o), True)[1]
        # problema NON riparabile: email subito, una volta sola
        esito, avv = s.avvisa_email({}, ["Sito non aggiornato da 31 ore (x)."], ora, {}, f)
        self.assertTrue(esito)
        reg = dict(s.aggiorna_registro({}, ["Sito non aggiornato da 31 ore (x)."], ora), avvisate=avv)
        self.assertEqual(s.avvisa_email(reg, ["Sito non aggiornato da 32 ore (x)."], ora, {}, f)[0], None)
        self.assertTrue(s.avvisa_email(reg, [], ora, {}, f)[0])
        self.assertEqual(len(inv), 2)
        self.assertIn("regolare", inv[1])
        self.assertIsNone(s.telegram("x", {"TELEGRAM_BOT_TOKEN": "a", "TELEGRAM_ADMIN_CHAT": "b"}))

    def test_riparabile_aspetta_un_giro(self):
        from cot_radar import sorveglianza as s
        from datetime import datetime, timezone
        ora = datetime(2026, 11, 24, 17, 0, tzinfo=timezone.utc)
        inv = []
        f = lambda o, t, e: (inv.append(t), True)[1]
        live = ["Prezzi live fermi da 80 minuti a borsa aperta."]
        self.assertEqual(s.avvisa_email({}, live, ora, {}, f), (None, []))          # primo giro: si ripara, niente email
        reg = s.aggiorna_registro({}, live, ora)
        self.assertEqual(s.avvisa_email(reg, [], ora, {}, f), (None, []))           # riparato: nessuna email
        esito, avv = s.avvisa_email(reg, ["Prezzi live fermi da 140 minuti a borsa aperta."], ora, {}, f,
                                    azioni=["Prezzi live: ciclo riavviato in automatico."])
        self.assertTrue(esito)                                                      # ancora fermo dopo un'ora: email
        self.assertIn("Riparazioni automatiche", inv[0])
        self.assertEqual(len(avv), 1)


class TestRiparazione(unittest.TestCase):
    """v9.31 riavvio del ciclo live (al massimo ogni 2 ore) e rilancio UNA volta di un giro fallito."""
    def test_ripara(self):
        from cot_radar import sorveglianza as s
        from datetime import datetime, timedelta, timezone
        ora = datetime(2026, 11, 25, 12, 0, tzinfo=timezone.utc)
        chiamate = []
        ch = lambda url, tok, corpo: (chiamate.append(url), True)[1]
        prob = ["Prezzi live fermi da 90 minuti a borsa aperta.",
                'Ultimo giro "Sito" fallito al passo "Pubblica": https://github.com/a/b/actions/runs/123']
        mem, az = s.ripara(prob, {}, ora, "t", ch, lambda tok: [])
        self.assertEqual(len(chiamate), 2)
        self.assertTrue(chiamate[0].endswith("prezzi-live-continuo.yml/dispatches"))
        self.assertTrue(chiamate[1].endswith("workflows/sito.yml/dispatches"))
        self.assertIn("run_123", mem)
        self.assertEqual(len(az), 2)
        # un'ora dopo: il live non si riavvia di nuovo, il giro 123 non si rilancia una seconda volta
        mem2, az2 = s.ripara(prob, {"riparazioni": mem}, ora + timedelta(hours=1), "t", ch, lambda tok: [])
        self.assertEqual(len(chiamate), 2)
        self.assertEqual(az2, [])
        # tre ore dopo il live si puo' riavviare di nuovo
        s.ripara(prob, {"riparazioni": mem2}, ora + timedelta(hours=3), "t", ch, lambda tok: [])
        self.assertEqual(len(chiamate), 3)
        self.assertTrue(s.riparabile(prob[1]) and not s.riparabile("Sito non aggiornato da 31 ore."))

    def test_passo_fallito_nel_testo(self):
        from cot_radar import sorveglianza as s
        from datetime import datetime, timezone
        mar = datetime(2026, 11, 10, 15, 0, tzinfo=timezone.utc)
        p = s.problemi(mar, {"creato": "2026-11-10 05:40:00", "esito": "ok"}, {"generato": "2026-11-10 12:00"},
                       {"quando": mar.timestamp() - 600}, {"Sito": ("failure", "https://x/runs/9", "Pubblica")})
        self.assertTrue(any('al passo "Pubblica"' in x for x in p))


class TestFontiParziali(unittest.TestCase):
    """v9.52: una fonte "parziale" (qualche serie mancata in un solo giro) non e' un'anomalia; "cache" si'."""
    def test_parziale_non_segnalata(self):
        from datetime import datetime, timezone
        from cot_radar import sorveglianza as S
        ora = datetime.now(timezone.utc)
        st = {"creato": ora.astimezone(__import__("zoneinfo").ZoneInfo("Europe/Rome")).strftime("%Y-%m-%d %H:%M:%S"), "esito": "ok",
              "fonti": {"cot": "online", "fred": "parziale", "ecb": "parziale", "fred_riserva": 0}}
        self.assertFalse([x for x in S.problemi(ora, stato=st) if x.startswith("Fonte ")])
        st["fonti"]["fred"] = "cache"
        self.assertEqual([x for x in S.problemi(ora, stato=st) if x.startswith("Fonte ")],
                         ["Fonte FRED non raggiunta nell'ultimo aggiornamento: in uso i dati salvati (cache)."])


class TestStaffettaLive(unittest.TestCase):
    """v9.53 ciclo live a staffetta: riavvio che spegne il ciclo bloccato e controllo "serve il giro dopo"."""
    def test_riavvio_spegne_ciclo_bloccato(self):
        from cot_radar import sorveglianza as s
        from datetime import datetime, timezone
        ora = datetime(2026, 11, 25, 12, 0, tzinfo=timezone.utc)
        chiamate = []
        ch = lambda url, tok, corpo: (chiamate.append(url), True)[1]
        s.ripara(["Prezzi live fermi da 90 minuti a borsa aperta."], {}, ora, "t", ch, lambda tok: [77])
        self.assertEqual(len(chiamate), 2)
        self.assertTrue(chiamate[0].endswith("runs/77/cancel"))                  # prima si spegne il ciclo fermo
        self.assertTrue(chiamate[1].endswith("prezzi-live-continuo.yml/dispatches"))

    def test_borsa_entro(self):
        from cot_radar import live
        from datetime import datetime, timezone
        cal = {"borse": {}}
        # venerdi' 27/11/2026 07:00 UTC: l'Europa apre alle 08:00 UTC -> serve il giro dopo
        self.assertTrue(live.borsa_entro(6.5, datetime(2026, 11, 27, 7, 0, tzinfo=timezone.utc), cal))
        # sabato 12:00 UTC: tutto chiuso fino a domenica sera (Sydney apre domenica 23:00 UTC)
        self.assertFalse(live.borsa_entro(6.5, datetime(2026, 11, 28, 12, 0, tzinfo=timezone.utc), cal))
        # domenica 18:00 UTC: Sydney apre entro 6,5 ore -> si', il ciclo riparte da solo per la settimana
        self.assertTrue(live.borsa_entro(6.5, datetime(2026, 11, 29, 18, 0, tzinfo=timezone.utc), cal))
        # festa: con il calendario che segna chiuse tutte le borse nel giorno, niente giro inutile
        fest = {"borse": {b: {"festivi": {"2026-11-27": "x", "2026-11-26": "x"}} for b in ("US", "XETRA", "TO", "AU")}}
        self.assertFalse(live.borsa_entro(1, datetime(2026, 11, 27, 9, 0, tzinfo=timezone.utc), fest))


class TestRegistroPrivato(unittest.TestCase):
    """v9.54 il registro va in Supabase; sul ramo pubblico resta solo un segnaposto senza contenuto."""
    def test_senza_token_niente_rete(self):
        from cot_radar import sorveglianza as s
        self.assertIsNone(s.registro_remoto({}))                   # fuori da GitHub Actions: nessuna lettura
        self.assertIsNone(s.registro_remoto({}, {"aperte": []}))   # ... e nessun salvataggio

    def test_segnaposto_pubblico(self):
        import json, os, tempfile
        from cot_radar import sorveglianza as s
        d = tempfile.mkdtemp()
        s.scrivi_registro({"v": 1, "privato": True, "agg": "2026-11-27 14:00"}, d)
        dati = json.load(open(os.path.join(d, "anomalie.json"), encoding="utf-8"))
        self.assertEqual(set(dati), {"v", "privato", "agg"})       # niente aperte, chiuse, link o azioni


class TestErroriTerminale(unittest.TestCase):
    """v9.56 errori del terminale: anomalia solo se si ripetono (almeno 3 volte in 2 ore per sezione)."""
    def test_soglia_e_raggruppamento(self):
        from cot_radar import sorveglianza as s
        err = [{"sezione": "Grafico", "messaggio": "x is undefined", "n": 2},
               {"sezione": "Grafico", "messaggio": "y is null", "n": 1},
               {"sezione": "Settori", "messaggio": "z", "n": 1}]
        p = s.problemi_terminale(err)
        self.assertEqual(len(p), 1)                                   # Settori (1 volta) non e' un'anomalia
        self.assertIn('sezione "Grafico"', p[0])
        self.assertIn("3 volte", p[0])
        self.assertIn("x is undefined", p[0])                         # il messaggio piu' frequente
        self.assertEqual(s.area(p[0]), "Terminale")
        self.assertEqual(s.problemi_terminale(None), [])
        self.assertEqual(s.problemi_terminale([{"n": 9}, "rotto"]), [])
