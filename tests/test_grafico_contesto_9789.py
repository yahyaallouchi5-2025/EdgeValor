# -*- coding: utf-8 -*-
"""v9.789 (1/1/2027) IL GRAFICO LO SCEGLIE IL CONTESTO.
Ya: "che lui genera il grafico in base al contesto, non per forza come motore deterministico".
Il modello sceglie tipo, mercato e periodo; i dati li mette il terminale. Qui si controlla che:
  - i tre pezzi si parlino (pagina, agente, server) e che il server lo serva prima delle risposte avanzate;
  - una cifra che non e' nella risposta faccia buttare le barre: un grafico non puo' inventare numeri;
  - la risposta del modello si legga anche se e' sporca, e un tipo sconosciuto non passi;
  - niente che riguardi la persona (piano personale, messaggi delicati) parta per il servizio."""
import json
import os
import re
import subprocess
import unittest

QUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def leggi(*p):
    with open(os.path.join(QUI, *p), encoding="utf-8") as fh:
        return fh.read()


def nodo(prog, *arg):
    r = subprocess.run(["node", "--no-warnings", "-e", prog, *arg], capture_output=True, text=True, timeout=60)
    if r.returncode:
        raise AssertionError(r.stderr[:600])
    return json.loads(r.stdout)


class GraficoDalContesto(unittest.TestCase):
    def test_i_tre_pezzi_si_parlano(self):
        pagina, lettore, server = leggi("web", "js", "51_agente.js"), leggi("web", "agente", "7_lettore.js"), leggi("supabase", "functions", "agente-lettore", "index.ts")
        self.assertIn("figura:String(testo)", lettore)
        self.assertIn("x.figura=String(c.figura).slice(0,1600)", pagina)
        self.assertIn('typeof j.g=="string"', pagina)
        self.assertIn("if (b.figura) {", server)
        self.assertLess(server.index("if (b.figura) {"), server.index('rpc("agente_lettore_prendi"'))

    def test_niente_di_personale_parte(self):
        fig, dis = leggi("web", "agente", "7d4_figure.js"), leggi("web", "agente", "7b_disegni.js")
        self.assertIn("if(r.piano||r.premessa||r.forn)return null;", fig)
        i = dis.index("async function accompagna(")
        self.assertRegex(dis[i:i + 200], r"r\.guardia\|\|r\.umano\|\|r\.fai\|\|r\.aMe")

    def test_le_barre_usano_solo_cifre_della_risposta(self):
        prog = ("globalThis.EB_AGENTE={sa:{tx:a=>a,lingua:()=>globalThis.L||'it'},norma:x=>x};require(process.argv[1]);const F=EB_AGENTE.figure,o=[];console.info=()=>{};"
                "const g=(b,t,l)=>{globalThis.L=l||'it';const z=F.barreDaTesto({t:'Prova',u:'%',b},t);o.push(z?z.x.join('|')+'='+z.strati[0].y.join('|'):null);};"
                "g([['oro',-45],['argento',-75.5]],'oro \u221245%, argento \u221275,5%');"      # giuste, con il segno meno tipografico
                "g([['oro',-45],['argento',-70]],'oro \u221245%, argento \u221275,5%');"        # una cifra inventata
                "g([['a',1342],['b',2500]],'da 1.342 a 2.500 euro');"                            # migliaia all'italiana
                "g([['a',1342],['b',2.5]],'from 1,342 to 2.5','en');"                            # all'inglese
                "g([['oro',1],['oro',2]],'1 e 2');"                                              # due barre con lo stesso nome
                "g([['oro',1]],'1');"                                                            # una barra sola non e' un confronto
                "console.log(JSON.stringify(o));")
        o = nodo(prog, os.path.join(QUI, "web", "agente", "7d4_figure.js"))
        self.assertEqual(o[0], "oro|argento=-45|-75.5")
        self.assertIsNone(o[1])
        self.assertEqual(o[2], "a|b=1342|2500")
        self.assertEqual(o[3], "a|b=1342|2.5")
        self.assertIsNone(o[4])
        self.assertIsNone(o[5])

    def test_la_scelta_del_modello_si_legge(self):
        s = leggi("supabase", "functions", "agente-lettore", "modelli.ts")
        i, j = s.index("export const TIPI_FIGURA"), s.index("// ---------- LA DOMANDA INTERA")
        pezzo = s[i:j]
        prog = ("const M=require('module');if(!M.stripTypeScriptTypes){console.log('null');process.exit(0);}const js=M.stripTypeScriptTypes(process.argv[1]).replace(/^export /gm,'');"
                "const figura=new Function(js+';return figura;')();"
                "console.log(JSON.stringify(['{\"g\":\"drawdown\",\"o\":[\"GOLD\"],\"m\":240}','Ecco: {\"g\":\"nessuno\"}','{\"g\":\"torta\"}','niente',"
                "'{\"g\":\"prezzo\",\"o\":[\"GO<b>LD\"],\"m\":9999}','{\"g\":\"barre\",\"t\":\"T\",\"u\":\"%\",\"b\":[[\"a\",1],[\"b\",\"2\"],[\"c\",3]]}','{\"g\":\"barre\",\"b\":[[\"a\",1]]}'].map(figura)));")
        o = nodo(prog, pezzo)
        if o is None:
            self.skipTest("node senza stripTypeScriptTypes")
        self.assertEqual(o[0], {"g": "drawdown", "o": ["GOLD"], "m": 240})
        self.assertEqual(o[1]["g"], "nessuno")
        self.assertIsNone(o[2])
        self.assertIsNone(o[3])
        self.assertEqual(o[4]["m"], 0)
        self.assertNotIn("<", o[4]["o"][0])
        self.assertEqual(o[5]["b"], [["a", 1], ["c", 3]])
        self.assertIsNone(o[6])

    def test_i_tipi_del_server_si_sanno_disegnare(self):
        tipi = re.findall(r'"(\w+)"', re.search(r"TIPI_FIGURA = \[(.*?)\]", leggi("supabase", "functions", "agente-lettore", "modelli.ts")).group(1))
        fig, dis = leggi("web", "agente", "7d4_figure.js"), leggi("web", "agente", "7b_disegni.js")
        casa = set(re.findall(r'"(\w+)"', re.search(r"DISEGNI=new Set\(\[(.*?)\]\)", fig).group(1)))
        for t in tipi:
            if t in casa:
                self.assertRegex(dis, r"async %s\(ev,c\)" % t, t)
            else:
                self.assertIn('j.g=="%s"' % t, fig, t)


if __name__ == "__main__":
    unittest.main()
