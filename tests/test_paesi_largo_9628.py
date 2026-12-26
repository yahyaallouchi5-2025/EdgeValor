# -*- coding: utf-8 -*-
"""v9.628 scheda Paesi da telefono: la riga "Ordina" che scorre non deve allargare la pagina (Controllo visivo: 394 su 390)."""
import os
import unittest

WEB = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")


class RigheCheScorrono(unittest.TestCase):
    def test_riferimento_dei_posizionati(self):
        with open(os.path.join(WEB, "stile.css"), encoding="utf-8") as fh:
            s = fh.read()
        self.assertIn(".pegruppi,#pefiltri,.peth{position:relative}", s)
        i = s.index("@media (max-width:760px){\n .pegruppi,#pefiltri,.peth{flex-wrap:nowrap!important;overflow-x:auto")
        j = s.index(".pegruppi,#pefiltri,.peth{position:relative}")
        self.assertTrue(0 < j - i < 1500)                      # dentro la stessa regola da telefono


if __name__ == "__main__":
    unittest.main()


class EtichettaRisultatoCot(unittest.TestCase):
    """v9.628 (Ya, 25/12/2026) nella scheda Live la vista si chiama "Risultato COT" (prima "Comportamento COT")."""

    def test_nome_della_vista(self):
        with open(os.path.join(WEB, "js", "13_verifica.js"), encoding="utf-8") as fh:
            s = fh.read()
        self.assertIn('>Risultato COT</button>', s)
        self.assertNotIn('>Comportamento COT</button>', s)
        with open(os.path.join(WEB, "js", "00k_lingua.js"), encoding="utf-8") as fh:
            self.assertIn('"Risultato COT":"COT results"', fh.read())


class FiltroCarryConCot(unittest.TestCase):
    """v9.628 (Ya, 25/12/2026) il filtro "Carry con COT" non c'e' piu' nella tabella delle coppie; la colonna Carry resta."""

    def test_filtro_tolto(self):
        with open(os.path.join(WEB, "js", "05_forex.js"), encoding="utf-8") as fh:
            s = fh.read()
        self.assertNotIn('F=="Carry con COT"', s)
        self.assertNotIn('concat(D.carry?["Carry con COT"]', s)
        self.assertIn("const crCella=", s)


class DalVivoColoreDelSegno(unittest.TestCase):
    """v9.628 Portafogli, "Dal vivo": i due risultati hanno il colore del segno, anche mentre si scorre il grafico."""

    def test_classi(self):
        with open(os.path.join(WEB, "js", "21_portafogli.js"), encoding="utf-8") as fh:
            s = fh.read()
        self.assertIn('<b data-npv="p" class="${npCl(u(S.p))}">', s)
        self.assertIn('V("p").className=npCl(S.p[i])', s)
        with open(os.path.join(WEB, "stile.css"), encoding="utf-8") as fh:
            self.assertIn(".np-vivo .np-num b.down{color:var(--s)}", fh.read())


class PulsanteAssetAllocation(unittest.TestCase):
    """v9.628 (Ya, 25/12/2026, OK all'anteprima) card "Il tuo portafoglio": il pulsante porta all'asset allocation."""

    def test_testo_e_arrivo(self):
        with open(os.path.join(WEB, "js", "04i_benvenuto.js"), encoding="utf-8") as fh:
            s = fh.read()
        self.assertIn('L("Analizza l\'asset allocation","Analyse the asset allocation")', s)
        self.assertNotIn('L("Vedi cosa comprare e quanto"', s)
        self.assertIn('document.querySelector("#port .np-all")', s)


class InterruttoriUnoStile(unittest.TestCase):
    """v9.628 (Ya, 25/12/2026, OK all'anteprima) due sole forme di interruttore, alte 36 px, "scelto" verde acqua."""

    def test_regole(self):
        with open(os.path.join(WEB, "stile.css"), encoding="utf-8") as fh:
            s = fh.read()
        self.assertIn(".wrap .vfswitch,.wrap .m7seg,.wrap .m7per,.wrap .phper{display:inline-flex;flex-wrap:nowrap;align-items:stretch;gap:2px;padding:3px;height:36px", s)
        self.assertIn(".wrap .filters button,.wrap .vfchip button,.wrap .nm-mk button{height:36px", s)
        self.assertIn(".wrap .vfswitch button.on,.wrap .m7seg button.on,.wrap .m7per button.on,.wrap .phper button.on{background:var(--acc);color:#04211e", s)


class CandeleLetturaMancata(unittest.TestCase):
    """v9.628 grafico EdgeValor: una lettura fallita non resta in memoria e si riprova una volta prima di TradingView."""

    def test_memoria_e_secondo_tentativo(self):
        with open(os.path.join(WEB, "js", "13c_candele.js"), encoding="utf-8") as fh:
            s = fh.read()
        self.assertIn("if(x==null){delete cache[url];", s)
        self.assertIn("&&O.manca&&(S.riletto||0)<2){S.riletto=(S.riletto||0)+1;S.B.d=null;", s)   # v9.629: due nuovi tentativi
        self.assertLess(s.index("&&O.manca&&(S.riletto||0)<2)"), s.index("O.manca();return;}"))
        self.assertIn('ebErrore("Grafico: candele non arrivate"', s)                         # v9.629: il motivo nel Registro anomalie
        self.assertLess(s.index('ebErrore("Grafico: candele non arrivate"'), s.index("O.manca();return;}"))


class IngleseGiro1(unittest.TestCase):
    """v9.628 primo giro di traduzioni mancanti (confronto tra pagina italiana e inglese)."""

    def test_voci(self):
        with open(os.path.join(WEB, "js", "00t_lingua.js"), encoding="utf-8") as fh:
            s = fh.read()
        for k in ('"Prima necessità (XLP)": "Consumer staples (XLP)"', '"VIX sopra 30": "VIX above 30"', "insiders, latest", "events since"):
            self.assertIn(k, s)


class StatoDatiNelMenu(unittest.TestCase):
    """v9.628 (Ya, 25/12/2026) "1 dato in ritardo" sta nel menu del Profilo, non piu' nel piede della barra laterale."""

    def test_non_si_sposta_nel_piede(self):
        with open(os.path.join(WEB, "js", "03c_sidebar.js"), encoding="utf-8") as fh:
            s = fh.read()
        self.assertNotIn("piede.append(sdati)", s)
        self.assertNotIn("piede.append(stato)", s)
        with open(os.path.join(WEB, "stile.css"), encoding="utf-8") as fh:
            c = fh.read()
        self.assertIn(".pfbox2.v3 .pfaltro>#sdati{order:4;", c)
        self.assertNotIn(".pfbox2.v3 #sdati,.pfbox2.v3 #status{display:none}", c)
