-- PROVA della migrazione 2026-12-31_agente_correttore.sql SOLO SU UN DATABASE VUOTO (mai su quello vero: crea tabelle e utenti finti).
-- Uso: createdb prova; psql -v ON_ERROR_STOP=1 -d prova -f tests/sql_agente_correttore.sql      (alla fine scrive "PROVE SUPERATE")
do $$ begin if exists (select 1 from pg_namespace where nspname in ('auth', 'privato')) then raise exception 'questo database non e'' vuoto'; end if; end $$;
do $$ begin create role anon; create role authenticated; create role service_role; exception when duplicate_object then null; end $$;
create schema privato; create schema auth;
create table privato.agente_regole (uno boolean primary key default true, acceso boolean not null default true, tetto_mese numeric not null default 10); insert into privato.agente_regole default values;
create table privato.agente_uso (giorno date not null, chi text not null, n int not null default 0, primary key (giorno, chi));
create table privato.agente_spesa (giorno date primary key, domande int not null default 0, t_in bigint not null default 0, t_out bigint not null default 0, dollari numeric not null default 0);
create table privato.agente_sale (giorno date primary key, sale text not null default md5(random()::text));
create table privato.segnalate (s text, m text);
create function public.segnala_errore(p_sezione text, p_messaggio text) returns void language sql as $$ insert into privato.segnalate values (p_sezione, p_messaggio) $$;
create function privato.e_admin() returns boolean language sql as $$ select current_setting('prova.admin', true) = 'si' $$;
\ir ../supabase/sql/2026-12-31_agente_correttore.sql
\ir ../supabase/sql/2026-12-31_agente_correttore.sql
do $$
declare u uuid := '11111111-1111-1111-1111-111111111111'; F jsonb := '[{"k":"it|frase di prova numero uno|n|","t":"frase di prova uno"},{"k":"it|frase di prova numero due|n|","t":"frase di prova due"},{"k":"it|frase di prova numero tre|n|","t":"frase di prova tre"}]'; r jsonb; i int;
begin
  r := public.frasi_prendi(u, 'it', F); assert (r->>'ok')::boolean and jsonb_array_length(r->'nuove') = 3, 'prima volta: ' || r;
  r := public.frasi_prendi(u, 'it', F); assert jsonb_array_length(r->'nuove') = 0, 'la stessa frase non riparte: ' || r;
  perform public.frasi_scrivi(jsonb_build_object('prese', jsonb_build_array(F->0->>'k', F->1->>'k', F->2->>'k'), 'dollari', 0.0003, 't_in', 1000, 't_out', 400, 'fermo', 0, 'esiti', jsonb_build_array(
    jsonb_build_object('k', F->0->>'k', 'stato', 'corretta', 'nuova', 'frase corretta uno'), jsonb_build_object('k', F->1->>'k', 'stato', 'dubbia', 'motivo', 'scartata: verso diverso', 'esempio', 'esempio due'))));
  assert (select count(*) from privato.agente_frasi) = 2, 'quella senza risposta torna libera';
  assert (select count(*) from privato.segnalate where s = 'Agente: correttore frasi' and m like '#% scartata: verso diverso | esempio due') = 1, 'lo scarto va nel Registro';
  assert jsonb_array_length(public.agente_frasi()) = 1 and public.agente_frasi()->0->>'t' = 'frase corretta uno', 'solo le corrette';
  assert (select dollari from privato.agente_spesa) = 0.0003 and (select dollari from privato.frasi_giorno) = 0.0003, 'spesa nei due conti';
  r := public.frasi_prendi(u, 'it', F); assert jsonb_array_length(r->'nuove') = 1 and r->'pronte'->0->>'t' = 'frase corretta uno', 'pronte: ' || r;
  assert (select n from privato.agente_uso) = 4 and not exists (select 1 from privato.agente_uso where chi like '%1111%'), 'conto senza identita''';
  -- tetto del giorno, limite, crediti finiti, interruttore
  update privato.frasi_giorno set dollari = 0.05; assert public.frasi_prendi(u, 'it', F)->>'motivo' = 'tetto', 'tetto del giorno'; update privato.frasi_giorno set dollari = 0;
  update privato.agente_regole set tetto_mese = 0; assert public.frasi_prendi(u, 'it', F)->>'motivo' = 'tetto', 'tetto del mese'; update privato.agente_regole set tetto_mese = 10;
  update privato.frasi_regole set al_giorno_utente = 4; assert public.frasi_prendi(u, 'it', F)->>'motivo' = 'limite', 'limite per utente'; assert (public.frasi_prendi('22222222-2222-2222-2222-222222222222', 'it', F)->>'ok')::boolean, 'un altro utente puo'''; update privato.frasi_regole set al_giorno_utente = 30;
  perform public.frasi_scrivi('{"prese":[],"esiti":[],"errore":"HTTP 400 credit balance","fermo":360}'); assert public.frasi_prendi(u, 'it', F)->>'motivo' = 'fermo', 'crediti finiti';
  assert exists (select 1 from privato.segnalate where m like 'in pausa per 6 ore%'), 'la pausa si vede nel Registro'; update privato.frasi_regole set fermo_fino = now() - interval '1 minute'; assert (public.frasi_prendi(u, 'it', F)->>'ok')::boolean, 'riparte da solo';
  update privato.frasi_regole set acceso = false; assert public.frasi_prendi(u, 'it', F)->>'motivo' = 'spento', 'interruttore'; assert jsonb_array_length(public.agente_frasi()) = 1, 'spento: le corrette restano'; update privato.frasi_regole set mostra = false; assert jsonb_array_length(public.agente_frasi()) = 0, 'mostra = false'; update privato.frasi_regole set acceso = true, mostra = true;
  -- al massimo 10 segnalazioni al giorno
  delete from privato.segnalate; for i in 1..14 loop perform public.frasi_prendi(gen_random_uuid(), 'it', jsonb_build_array(jsonb_build_object('k', 'it|frase dubbia numero ' || i || '|n|', 't', 'frase dubbia ' || i || ' xx'))); perform public.frasi_scrivi(jsonb_build_object('prese', '[]'::jsonb, 'esiti', jsonb_build_array(jsonb_build_object('k', 'it|frase dubbia numero ' || i || '|n|', 'stato', 'dubbia', 'motivo', 'x')))); end loop;
  assert (select count(*) from privato.segnalate) = 9, 'segnalazioni del giorno: ' || (select count(*) from privato.segnalate);
  -- solo il fondatore vede e toglie
  begin perform public.admin_agente_frasi(); raise exception 'aperta a tutti'; exception when insufficient_privilege then null; end;
  perform set_config('prova.admin', 'si', true); assert jsonb_array_length(public.admin_agente_frasi()->'ultime') = 16, 'elenco'; assert public.admin_agente_frasi_stato((select id from privato.agente_frasi where stato = 'corretta'), 'sospesa'), 'stato cambiato';
  assert jsonb_array_length(public.agente_frasi()) = 0, 'tolta';
end $$;
do $$ begin
  assert not has_function_privilege('authenticated', 'public.frasi_prendi(uuid,text,jsonb)', 'execute') and not has_function_privilege('anon', 'public.agente_frasi()', 'execute') and not has_function_privilege('authenticated', 'public.frasi_scrivi(jsonb)', 'execute'), 'permessi troppo larghi';
  assert has_function_privilege('authenticated', 'public.agente_frasi()', 'execute') and has_function_privilege('service_role', 'public.frasi_prendi(uuid,text,jsonb)', 'execute'), 'permessi mancanti';
  assert not has_table_privilege('authenticated', 'privato.agente_frasi', 'select'), 'tabella leggibile';
end $$;
select 'PROVE SUPERATE' as esito;
