# -*- coding: utf-8 -*-
"""IL CORRETTORE DELLE FRASI DI CASA (Ya, 31/12/2026). Le regole girano in Node (tests/agente_correttore.js); qui le cose che non si devono rompere:
il server usa le stesse regole del terminale, la funzione non contiene chiavi e il database non risponde a chi non deve."""
import os
import re
import shutil
import subprocess
import unittest

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def leggi(*p):
    with open(os.path.join(R, *p), encoding="utf-8") as f:
        return f.read()


class Correttore(unittest.TestCase):
    def test_stesse_regole_nel_terminale_e_sul_server(self):
        self.assertEqual(leggi("web", "agente", "7f_correttore.js"), leggi("supabase", "functions", "agente-correttore", "regole.js"),
                         "copiare web/agente/7f_correttore.js in supabase/functions/agente-correttore/regole.js")

    def test_le_prove_in_node(self):
        node = shutil.which("node")
        if not node:
            self.skipTest("node non installato")
        v = subprocess.run([node, "-e", "console.log(process.features.typescript||'')"], capture_output=True, text=True).stdout.strip()
        if not v:
            self.skipTest("questa versione di node non legge i file .ts")
        r = subprocess.run([node, os.path.join(R, "tests", "agente_correttore.js")], capture_output=True, text=True, timeout=180)
        self.assertEqual(r.returncode, 0, (r.stdout + r.stderr)[-3000:])

    def test_nessuna_chiave_e_nessun_dato_della_persona(self):
        t = leggi("supabase", "functions", "agente-correttore", "index.ts")
        self.assertNotRegex(t, r"sk-ant-")
        self.assertIn('Deno.env.get("ANTHROPIC_API_KEY")', t)
        ponte = leggi("web", "js", "51_agente.js")
        corpo = ponte[ponte.index("window.ebAgenteFrasi="):ponte.index('const CODA="ebAgenteVoti"')]
        self.assertIn("body:JSON.stringify({l:l==\"en\"?\"en\":\"it\",f:N.map(x=>({t:x.t,v:x.v}))})", corpo)
        self.assertNotIn("email", corpo)

    def test_il_database_risponde_solo_a_chi_deve(self):
        t = leggi("supabase", "sql", "2026-12-31_agente_correttore.sql")
        self.assertRegex(t, r"revoke all on function public\.frasi_prendi\(uuid, text, jsonb\), public\.frasi_scrivi\(jsonb\) from public, anon, authenticated")
        for n in re.findall(r"create or replace function (public\.\w+)", t):
            self.assertRegex(t, r"revoke all on function [^;]*" + re.escape(n) + r"\(")
        self.assertEqual(t.count("security definer"), t.count("set search_path = ''"))


if __name__ == "__main__":
    unittest.main()
