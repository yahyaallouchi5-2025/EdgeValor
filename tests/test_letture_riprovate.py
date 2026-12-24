# -*- coding: utf-8 -*-
"""v9.601 sorveglianza._json: le letture riprovano dopo 3 e 10 secondi solo per i guasti passeggeri.
Rete e attese sono finte: il test non si collega e non aspetta."""
import contextlib
import http.client
import io
import unittest
import urllib.error
from unittest import mock

from cot_radar import sorveglianza as S

URL = "https://esempio.test/dati.json?t=1"


def http_err(codice):
    return urllib.error.HTTPError(URL, codice, "errore", {}, io.BytesIO(b""))


class LettureRiprovate(unittest.TestCase):
    def chiama(self, esiti, **k):
        """esiti = cosa risponde la rete a ogni tentativo. Ritorna (risultato o errore, tentativi, attese, registro)."""
        reg = io.StringIO()
        finti = [io.BytesIO(e) if isinstance(e, bytes) else e for e in esiti]
        with mock.patch.object(S.urllib.request, "urlopen", side_effect=finti) as rete, \
                mock.patch.object(S.time, "sleep") as pausa, contextlib.redirect_stdout(reg):
            try:
                r = S._json(URL, **k)
            except Exception as e:
                r = e
        return r, rete.call_count, [c.args[0] for c in pausa.call_args_list], reg.getvalue()

    def test_prima_lettura_buona(self):
        self.assertEqual(self.chiama([b'{"a": 1}']), ({"a": 1}, 1, [], ""))

    def test_guasti_passeggeri(self):
        for e in (urllib.error.URLError("rete"), TimeoutError(), ConnectionResetError(), http.client.IncompleteRead(b""),
                  http_err(403), http_err(408), http_err(425), http_err(429), http_err(500), http_err(503), http_err(599)):
            with self.subTest(errore=repr(e)):
                r, n, attese, _ = self.chiama([e, e, b'{"a": 1}'])
                self.assertEqual((r, n, attese), ({"a": 1}, 3, [3, 10]))

    def test_tre_tentativi_poi_errore(self):
        r, n, attese, _ = self.chiama([http_err(503)] * 3)
        self.assertEqual((r.code, n, attese), (503, 3, [3, 10]))

    def test_errori_veri_subito(self):
        for c in (400, 401, 404, 410):
            with self.subTest(codice=c):
                r, n, attese, _ = self.chiama([http_err(c)])
                self.assertEqual((r.code, n, attese), (c, 1, []))

    def test_403_con_token_subito(self):
        r, n, attese, _ = self.chiama([http_err(403)], token="segreto")
        self.assertEqual((r.code, n, attese), (403, 1, []))

    def test_contenuto_rovinato_subito(self):
        r, n, attese, _ = self.chiama([b"<html>"])
        self.assertIsInstance(r, ValueError)
        self.assertEqual((n, attese), (1, []))

    def test_scritture_mai_ripetute(self):
        for metodo in ("POST", "PATCH"):
            for e in (http_err(503), urllib.error.URLError("rete")):
                with self.subTest(metodo=metodo, errore=repr(e)):
                    r, n, attese, _ = self.chiama([e], metodo=metodo, corpo={"a": 1})
                    self.assertIs(r, e)
                    self.assertEqual((n, attese), (1, []))

    def test_registro_senza_token(self):
        _, _, _, reg = self.chiama([http_err(503), b"{}"], token="segreto")
        self.assertIn("riprovo tra 3 secondi: https://esempio.test/dati.json\n", reg)
        self.assertNotIn("segreto", reg)


if __name__ == "__main__":
    unittest.main()
