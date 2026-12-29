"""v9.687 (Ya, 29/12/2026): nel pannello Iscritti del fondatore c'e' il tasto "+7 giorni". Usa la funzione gia' esistente
admin_scadenza (Premium fino a una data): 7 giorni sommati alla scadenza se ancora attiva, altrimenti da adesso."""
import os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JS = open(os.path.join(R, "web", "js", "40_admin.js"), encoding="utf-8").read()


def test_tasto_sette_giorni():
    assert 'data-a="sett" title="Aggiunge 7 giorni di Premium">+7 giorni</button>' in JS


def test_sette_giorni_si_sommano_alla_scadenza_attiva():
    assert 'if(a=="sett"){const base=Math.max(Date.now(),u&&u.premium_fino?Date.parse(u.premium_fino):0);fino=new Date(base+7*GIORNO).toISOString();' in JS
    assert 'const f=conData?await ebAccount.rpc("admin_scadenza",{utente:id,fino})' in JS


def test_la_i_spiega_il_tasto():
    assert "+7 giorni aggiunge una settimana, +1 mese 30 giorni, +1 anno 365" in JS
