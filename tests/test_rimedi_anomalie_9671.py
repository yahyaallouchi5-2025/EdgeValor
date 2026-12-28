"""v9.671 (Ya, 28/12/2026): analisi del Registro anomalie.
  1) falsi allarmi tolti dalla sorveglianza: candele "ferme" solo per feste e fine settimana; conti delle azioni il lunedi';
  2) rimedio a un click accanto a ogni anomalia aperta (web/js/14b_anomalie.js) con i giri ammessi nella funzione "riavvia"."""
import os, re
from datetime import date, datetime, timezone
from cot_radar import sorveglianza as S

QUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JS = open(os.path.join(QUI, "web", "js", "14b_anomalie.js"), encoding="utf-8").read()
TS = open(os.path.join(QUI, "supabase", "functions", "riavvia", "index.ts"), encoding="utf-8").read()


def test_feriali_persi_salta_feste_e_fine_settimana():
    assert S.feriali_persi(date(2026, 12, 28), date(2026, 12, 23)) == 1      # 24 e 25 feste, 26 e 27 fine settimana
    assert S.feriali_persi(date(2026, 12, 16), date(2026, 12, 11)) == 3      # settimana normale: lun, mar, mer
    assert S.feriali_persi(date(2026, 12, 14), date(2026, 12, 11)) == 1


def test_candele_ferme_a_natale_non_sono_anomalia():
    dati = {"d": [["2026-12-22", 1, 1, 1, 1], ["2026-12-23", 1, 1, 1, 1]]}
    out = S.candele_d1(datetime(2026, 12, 28, 0, 46, tzinfo=timezone.utc), leggi=lambda s: dati)
    assert not [x for x in out if "FTSEMIB" in x and "ferme" in x]
    vecchi = {"d": [["2026-12-10", 1, 1, 1, 1], ["2026-12-11", 1, 1, 1, 1]]}
    out = S.candele_d1(datetime(2026, 12, 16, 9, 0, tzinfo=timezone.utc), leggi=lambda s: vecchi)
    assert [x for x in out if "FTSEMIB" in x and "ferme" in x]              # guasto vero: resta segnalato


def test_conti_il_lunedi_aspettano_il_giro_della_sera():
    c = {"AAPL": {"agg": "2026-12-25T22:09:00+00:00"}}
    assert S.problemi_conti(datetime(2026, 12, 28, 12, 39, tzinfo=timezone.utc), c) == []     # lunedi' 12:39 UTC: 63 ore
    assert S.problemi_conti(datetime(2026, 12, 29, 9, 0, tzinfo=timezone.utc), c)             # martedi': giro saltato
    v = {"AAPL": {"agg": "2026-12-15T22:09:00+00:00"}}
    assert S.problemi_conti(datetime(2026, 12, 17, 12, 0, tzinfo=timezone.utc), v)            # nei feriali resta 36 ore


def test_ogni_giro_dei_rimedi_e_ammesso_dalla_funzione():
    ammessi = set(re.findall(r'"([a-z-]+\.yml)"', TS.split("const CONSENTITI")[1].split("];")[0]))
    usati = set(re.findall(r'"([a-z-]+\.yml)"', JS.split("const GIRI=")[1].split("function rimedio")[0]))
    assert usati and usati <= ammessi, usati - ammessi
    assert '"azioni.yml": { area: "usa" }' in TS and "inputs: INPUT[wf]" in TS


def test_rimedio_solo_sulle_anomalie_aperte_e_un_solo_tasto():
    assert JS.count('class="anvista anrim"') == 1 and 'class="ansol"' in JS
    assert "window.ebAnomalie=Object.assign(window.ebAnomalie||{},{rimedio})" in JS
    assert JS.count(",true)).join") == 3          # da questa pagina, aperte, in verifica: non le risolte
