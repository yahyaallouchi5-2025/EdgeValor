"""v9.496 (Ya: "allacciare i cablaggi al reset anomalia") nuove riparazioni della sorveglianza e del tasto
"Riavvia i controlli": sito, calendario, Strategy, archivio COT; mai due avvii dello stesso giro troppo vicini."""
import unittest
from datetime import datetime, timezone

from cot_radar import sorveglianza as s


class Riparazioni(unittest.TestCase):
    def setUp(self):
        self.ora = datetime(2026, 12, 19, 23, 0, tzinfo=timezone.utc)
        self.chiamate = []

    def chiama(self, url, token, corpo):
        self.chiamate.append((url.split("/")[-2], corpo))
        return True

    def test_una_partenza_per_giro(self):
        prob = ['Ultimo aggiornamento del sito con esito "parziale".', "Calendario economico (fonti pubbliche): dati fermi",
                "Strategy: lettura delle dichiarazioni SEC: file non leggibile.", "Strategy: ultimo acquisto letto: file non leggibile.",
                "Archivio COT completo (ramo dati-cot): dati fermi"]
        mem, az = s.ripara(prob, {}, self.ora, "tok", chiama=self.chiama, in_corso=lambda t: [])
        self.assertEqual([c[0] for c in self.chiamate], ["sito.yml", "azioni.yml", "dati-cot.yml"])
        self.assertEqual(self.chiamate[1][1]["inputs"], {"area": "usa"})
        self.assertEqual(set(mem), {"sito", "strategy", "datacot"})
        self.assertEqual(len(az), 3)

    def test_niente_raffica(self):
        prec = {"riparazioni": {"sito": "2026-12-19T22:00:00Z"}}
        s.ripara(['Ultimo aggiornamento del sito con esito "parziale".'], prec, self.ora, "tok", chiama=self.chiama, in_corso=lambda t: [])
        self.assertEqual(self.chiamate, [])

    def test_riparabili(self):
        self.assertTrue(s.riparabile("Strategy: ultimo acquisto letto: file non leggibile."))
        self.assertTrue(s.riparabile('Ultimo aggiornamento del sito con esito "parziale".'))
        self.assertFalse(s.riparabile("Magnifiche 7: dati fermi"))


if __name__ == "__main__":
    unittest.main()
