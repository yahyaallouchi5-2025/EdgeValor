# v9.548 scheda Portafogli: prima cosa comprare, poi lo storico, poi il registro dal vivo
import os
R = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web")
L = lambda p: open(os.path.join(R, p), encoding="utf-8").read()

def test_ordine_vista_oggi():
    s = L("js/21_portafogli.js")
    a = s.index('${vista=="oggi"?`\n'); b = s.index('${vista=="conto"?(PREM?')
    o = s[a:b]
    assert o.index("composizione(p)") < o.index("${testa()}") < o.index("${hero(p)}") < o.index('class="pdash-qui"')
    # il registro si stacca PRIMA di riscrivere la pagina e torna al segnaposto: non viene mai cancellato
    d = s.index("function disegna(){const p=P.profili.find")
    assert s.index("el.parentNode.insertBefore(pd,el)", d) < s.index("el.innerHTML=`<h2>Portafogli modello</h2>", d) < s.index("q.replaceWith(pd)", d)
    assert "Cosa comprare e quanto <span" in s and "con le stesse regole</b>" in s

def test_registro_dal_vivo():
    s = L("js/04h_port_dash.js")
    assert 'T("Registro dal vivo")' in s and "const SETT=" in s and "SETT<26" in s
    assert '"Registro dal vivo": "Live record"' in L("js/00t_lingua.js")

def test_css_telefono():
    c = L("stile.css")
    assert '#portc[data-vista="oggi"]>.pgrid3{display:contents}' in c and '#portc[data-vista="oggi"]>#pdash{order:4}' in c
