# -*- coding: utf-8 -*-
"""agente.py - v9.700 AGENTE EDGEVALOR: prepara i file che il terminale scarica solo quando servono.

I sorgenti stanno in web/agente/ (uno per compito, letti in ordine di nome):
  1_capire.js     capisce la domanda (oggetti, argomento, intenzione) con una piccola rete neurale addestrata da noi
  2_sapere.js     le risposte con i dati veri della pagina
  3_ragiona.js    le analisi calcolate sul momento dalla storia dei prezzi
  3b_legami.js    cause ed effetti ("cosa succede all'oro se la Fed alza i tassi?")
  3c_idee.js      gli spunti di oggi: contrasti, accordi, legami insoliti, ognuno con cosa lo conferma e cosa lo smentisce
  3d_replica.js   copiare i grandi investitori: chi ha funzionato, con che ritardo e con che rischio
  3e_controllo.js il controllore: verifica ogni risposta, copre quelle segnalate, ricorda le lezioni, "mentre non c'eri"
  3f_dove.js      dove e quando: ora esatta, paese dell'utente dal fuso del dispositivo, borse aperte
  3g_laboratorio.js indicatori creati parlando, "c'e' gia'", prova dei segnali, quale indicatore e' piu' adatto a un mercato
  4_dialogo.js    la conversazione, la memoria, i toni, la nota proattiva
  5_volto.js      la chat, i grafici, la visita guidata
  6_voce.js       parlare invece di scrivere e la conversazione dal vivo (trascrizione e voce del browser)
  agente.css      lo stile
  sapere.json     la conoscenza (strumenti/assistente/compila.py)   rete.json  i pesi della rete (strumenti/assistente/addestra.py)
  indicatori.json lo studio degli indicatori (studi/indicatori/compila.py), scaricato solo alla prima domanda che lo usa

Sul sito diventano cinque file accanto al terminale: agente.js, agente.css, agente_sapere.json, agente_rete.json, agente_indicatori.json. La pagina
principale contiene solo il pulsante (web/js/51_agente.js) e l'impronta dei file (data-agente="..." sul tag del terminale):
chi non apre l'agente non scarica nulla di pesante, e una versione nuova si scarica da sola perche' cambia l'impronta.
Se manca qualcosa la pagina resta com'e' e il pulsante non compare."""
import hashlib
import json
import logging
import os
import urllib.request

from . import leggero

log = logging.getLogger(__name__)
DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web", "agente")
CODICE = ("1_capire.js", "2_sapere.js", "3_ragiona.js", "3b_legami.js", "3c_idee.js", "3d_replica.js", "3e_controllo.js", "3f_dove.js", "3g_laboratorio.js", "3g2_grammatica.js", "3g3_discorso.js", "3h_classifiche.js", "3i_conti.js", "3j_calcoli.js", "3k_paesi.js", "3l_seguito.js", "3m_livelli.js", "3n_metodo.js", "3o_mente.js", "3p_candele.js", "3q_notizie.js", "3r_statistica.js", "3s_fornitori.js", "3t_tavola.js", "3u_quadro.js", "3v_conti.js", "3w_prova.js", "3x_guardiano.js", "3y_analista.js", "3y2_banco.js", "3y3_storia.js", "3y4_regole.js", "3y4b_serie.js", "3y5_vita.js", "3z_casi.js", "3z2_casi.js", "3z3_casi.js", "3z4_basic.js", "3z5_temi.js", "3z6_seguiti.js", "3z7_misure.js", "3z8_domande.js", "3z9_racconta.js", "3z9b_giornate.js", "3z9c_primi_passi.js", "3z9d_conti_comuni.js", "3z9e_anno.js", "3z9f_cause.js", "3z9g_recinto.js", "3z9h_diretto.js", "3z9i_seguito.js", "3z9l_allora.js", "3z9m_sedute.js", "3z9n_conti_veri.js", "3z9o_in_euro.js", "3z9p_lingue.js", "3z9q_subito.js", "3z9r_confronti.js", "3z9s_avvisi.js", "3z9t_identita.js", "3z9u_profili_veri.js", "3z9v_stato_e_fisco.js", "3z9w_cot_e_quote.js", "3z9x_due_mercati.js", "3z9y_conti_rapidi.js", "3z9za_prestiti_e_perdite.js", "3z9zb_rendimenti.js", "3z9zc_conti_di_scuola.js", "3z9zd_ore_e_tagli.js", "3z9ze_dati_giusti.js", "3z9zf_due_serie.js", "3z9zg_composizione.js", "3z9zh_difese.js", "4_dialogo.js", "5_volto.js", "5b_grafici.js", "5c_scarica.js",
          "6_voce.js", "7_lettore.js", "7b_disegni.js", "7c_analista.js", "7d_occhiata.js", "7d2_parole.js", "7d3b_parole_analista.js", "7d3c_manuale.js", "7d3e_fatti.js", "7d3f_fatti_larghi.js", "7d4_figure.js", "7d5_scelta.js", "7d5b_pesi.js", "7d6_accanto.js", "7d3_parole_finanza.js", "7e_formule.js", "7f_correttore.js")
TAG = '<script id="ebapp" type="text/plain"'


def _leggi(nome):
    with open(os.path.join(DIR, nome), encoding="utf-8") as f:
        return f.read()


STUDIO_MESE = "https://raw.githubusercontent.com/yahyaallouchi5-2025/EdgeValor/orari/pubblico/studio_mese.json"


def _indicatori(rete=None):
    """Lo studio degli indicatori: quello rifatto da solo questo mese (studio_mese.py, ramo "orari") se e' piu' recente e completo, altrimenti quello del
    progetto. Si legge dalla rete solo durante la costruzione vera del sito su GitHub: in prova e in locale vale sempre il file del progetto."""
    mio = _leggi("indicatori.json")
    try:
        if rete is None:
            if os.environ.get("GITHUB_ACTIONS") != "true" or os.environ.get("PYTEST_CURRENT_TEST"):
                return mio
            with urllib.request.urlopen(STUDIO_MESE, timeout=20) as r:
                rete = r.read().decode("utf-8")
        d, m = json.loads(rete)["dati"], json.loads(mio)
        if d.get("v") == m.get("v") and d.get("al", "") > m.get("al", "") and set(d["g"]) == set(m["g"]):
            d.update({k: m[k] for k in ("str", "cand") if k in m})       # strategie e candele vengono da altri studi
            log.info("agente: studio degli indicatori aggiornato al %s", d["al"])
            return json.dumps(d, ensure_ascii=False, separators=(",", ":"))
    except Exception as e:                                           # noqa: BLE001  senza rete o al primo mese il file non c'e'
        log.info("agente: studio del mese non letto (%s), uso quello del progetto", type(e).__name__)
    return mio


def componi():
    """{nome del file sul sito: contenuto}. I commenti restano nel progetto (EB_COMMENTI=1 li tiene)."""
    con = os.environ.get("EB_COMMENTI") == "1"
    js = "".join((_leggi(n) if con else leggero.senza_commenti_js(_leggi(n), n)).rstrip() + "\n" for n in CODICE)
    css = _leggi("agente.css")
    return {"agente.js": js, "agente.css": css if con else leggero.senza_commenti_css(css),
            "agente_sapere.json": _leggi("sapere.json"), "agente_rete.json": _leggi("rete.json"),
            "agente_indicatori.json": _indicatori()}


def impronta(files):
    h = hashlib.sha1()
    for n in sorted(files):
        h.update(n.encode() + b"\0" + files[n].encode("utf-8"))
    return h.hexdigest()[:10]


def monta(page, dove):
    """Scrive i file nella cartella `dove` e mette l'impronta sul tag del terminale. -> pagina (uguale a prima se non riesce)."""
    try:
        if page.count(TAG) != 1:
            log.warning("agente: tag del terminale non trovato, agente non montato")
            return page
        files = componi()
        for nome, testo in files.items():
            with open(os.path.join(dove, nome), "w", encoding="utf-8") as f:
                f.write(testo)
        imp = impronta(files)
        log.info("agente: %d KB in %d file, impronta %s", sum(len(t) for t in files.values()) // 1024, len(files), imp)
        return page.replace(TAG, TAG + f' data-agente="{imp}"', 1)
    except (OSError, ValueError) as e:
        log.warning("agente: non montato (%s: %s)", type(e).__name__, e)
        return page
