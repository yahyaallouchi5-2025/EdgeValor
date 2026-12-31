-- v9.718 (31/12/2026) una ricetta di calcolo entra in libreria solo dopo una rilettura: quando il calcolo riesce resta 'provata' e non viene riusata
-- ne' fa da esempio finche' non la si approva. Applicata il 31/12/2026 (migrazione agente_libreria_solo_ricette_lette).
-- APPROVARE:  update privato.agente_libreria set stato='attivo' where id in (...);   DA LEGGERE: select id, domanda, programma from privato.agente_libreria where stato='provata';
alter table privato.agente_libreria drop constraint agente_libreria_stato_check;
alter table privato.agente_libreria add constraint agente_libreria_stato_check check (stato = any (array['attesa','provata','attivo','sospeso']));
-- public.agente_lettore_esito: 'riuscito' porta da 'attesa' a 'provata' (prima: 'attivo'); il resto e' uguale
