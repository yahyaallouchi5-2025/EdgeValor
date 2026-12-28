"""v9.674 (Ya, 28/12/2026: revisione dei PDF, "dove manca lo aggiungi, dove e' in piu' lo togli"), provata scaricando
davvero ogni PDF da computer e telefono:
  - elenco Azionario: 66 pagine e 5 MB -> primi 200 titoli dei filtri scelti (8 pagine); indici su due righe;
  - Portafoglio: blocco "Dal vivo" al posto della ciambella (doppione dei totali per classe), freccia disegnata, nota dei
    risultati non piu' sopra il piede, niente quarta pagina quasi vuota, avviso a pie' di pagina sempre intero."""
import os
J = lambda n: open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web", "js", n), encoding="utf-8").read()
AZ, PO, PDF = J("22_azioni.js"), J("21_portafogli.js"), J("01b_pdf.js")


def test_elenco_azioni_con_tetto_e_indici_su_due_righe():
    assert "const PDF_MAX=200," in AZ and "righe=tutteR.slice(0,PDF_MAX)" in AZ
    assert "primi ${righe.length} di ${tutteR.length.toLocaleString(EB_LOC)}" in AZ
    assert "perR=I.length>8?Math.ceil(I.length/2):I.length" in AZ


def test_portafoglio_dal_vivo_al_posto_della_ciambella():
    pdf = PO.split("async function pdfPort()")[1].split("// ridisegna mantenendo la posizione")[0]
    assert 'E.sezione(d,y+30,"Dal vivo"' in pdf and "npSerie(p.id)" in pdf and "npVerdetto(p,S.d[0])" in pdf
    assert "Composizione del mese" not in pdf and "d.anello(" not in pdf
    assert '"->"' not in pdf and "y=d.serve(y,185,T);y=E.sezione(d,y+26,\"Risultati per periodo\")" in pdf
    assert "if(basta||(ir>=2&&y+h>d.PH-46)){basta=true;return;}" in pdf


def test_avviso_a_pie_di_pagina_mai_tagliato():
    assert "const AV=av.slice(fonte?fonte.length+3:0)" in PDF
