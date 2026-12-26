"""v9.642 LINK CONDIVISI CON L'ANTEPRIMA DELLA FINESTRA SCELTA: pagina creata al volo dal servizio Cloudflare
(cloudflare/live-ws, link.edgevalor.com/s/<SIMBOLO>?...). Qui si controllano le regole di sicurezza scritte nel codice;
il comportamento e' provato con node (strumento di prova /tmp/wk/prova.mjs nell'ambiente di lavoro)."""
import os, unittest
QUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def leggi(p):
    with open(os.path.join(QUI, p), encoding="utf-8") as f:
        return f.read()
class LinkAlVolo(unittest.TestCase):
    def test_regole(self):
        s = leggi("cloudflare/live-ws/src/index.js")
        self.assertIn('if (u.pathname.startsWith("/s/")) return condivisa(u);', s)
        self.assertLess(s.index('return condivisa(u);'), s.index('if (!ok(o)) return new Response("origine non ammessa"'))   # prima del controllo dell'origine
        self.assertIn(r'/^\/s\/([A-Z0-9.\-]{2,20})\/?$/', s)                       # solo simboli validi
        self.assertIn(r'/^[A-Za-z0-9]{8,24}$/.test(i)', s)                         # immagine: solo un identificativo, mai un percorso
        self.assertIn('return Response.redirect(SITO + "/terminale/", 302);', s)   # link non valido -> terminale
        self.assertIn('const esc = (t) => String(t).replace(/[&<>"\']/g', s)       # ogni testo nella pagina passa da qui
        self.assertIn('pattern = "link.edgevalor.com", custom_domain = true', leggi("cloudflare/live-ws/wrangler.toml"))
class LinkNelTerminale(unittest.TestCase):
    """v9.643 il pulsante Condividi usa link.edgevalor.com e, con l'accesso fatto, carica l'immagine della finestra scelta."""
    def test_condividi(self):
        s = leggi("web/js/10c_stag_smart.js")
        self.assertIn('A.file("istantanee/x/"+id+".png",blob,"image/png")', s)
        self.assertIn('if(A&&A.file&&A.stato().sessione)', s)                       # senza accesso: nessun caricamento, link senza immagine
        self.assertIn('u+="&i="+id;', s)
        self.assertIn('ebErrore("Stagionalità: immagine del link non caricata"', s)  # guasto -> Registro anomalie
        self.assertIn("function cartaPNG(nome,a,f,fatto)", s)
        self.assertLess(s.index("/*CALCOLO-FINE*/"), s.index("function cartaPNG("))   # fuori dal blocco copiato nella pagina pubblica

if __name__ == "__main__":
    unittest.main()
