# -*- coding: utf-8 -*-
"""v9.614 (Ya: "cancello il mio commento e dopo esce segnalato"): un commento eliminato dal suo autore non e' un commento
da moderare. Il server lo distingue con la spunta "eliminato"; qui si controlla che pagina e script restino allineati."""
import os
import unittest

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def leggi(*p):
    with open(os.path.join(R, *p), encoding="utf-8") as fh:
        return fh.read()


class CommentoEliminato(unittest.TestCase):
    def test_riga_moderazione(self):
        s = leggi("web", "js", "44b_comunita.js")
        self.assertIn('c.eliminato?" · "+T("eliminato dall\'autore"):c.nascosto?', s)
        self.assertIn('<div class="cvmodb">${c.eliminato?"":c.nascosto?', s)          # niente "Rimetti" sugli eliminati
        self.assertIn("MOD.filter(c=>c.segnalazioni>0).length", s)                     # "segnalato" solo se segnalato
        self.assertIn('T("commento nascosto")', s)
        self.assertIn('eliminato:"Questo commento è stato eliminato dal suo autore', s)

    def test_script_del_database(self):
        q = leggi("supabase", "sql", "2026-12-25_cv_commento_eliminato.sql")
        self.assertIn("add column if not exists eliminato boolean not null default false", q)
        self.assertIn("set nascosto = true, eliminato = (c.utente = u)", q)            # solo l'autore elimina per sempre
        self.assertIn("where (k.nascosto and not k.eliminato) or exists(", q)          # fuori dalla Moderazione se non segnalato
        self.assertIn("if el then return json_build_object('ok',false,'errore','eliminato')", q)
        self.assertEqual(q.count("if not privato.e_admin() then raise exception"), 2)  # le due funzioni admin restano protette
        self.assertEqual(q.count("set search_path to ''"), 3)

    def test_inglese(self):
        self.assertIn('"eliminato dall\'autore":"deleted by the author"', leggi("web", "js", "00s_lingua.js"))


if __name__ == "__main__":
    unittest.main()
