-- PROVA della migrazione 2026-12-31_agente_giudice.sql SOLO SU UN DATABASE VUOTO (mai su quello vero: crea tabelle e utenti finti).
-- Uso: createdb prova; psql -v ON_ERROR_STOP=1 -d prova -f tests/sql_agente_giudice.sql      (alla fine scrive "PROVE SUPERATE")
do $$ begin if exists (select 1 from pg_namespace where nspname in ('auth', 'privato')) then raise exception 'questo database non e'' vuoto'; end if; end $$;
do $$ begin create role anon; create role authenticated; create role service_role; exception when duplicate_object then null; end $$;
create schema privato; create schema auth;
create table auth.users (id uuid primary key, email text); create table privato.admin (email text);
create table privato.agente_regole (uno boolean primary key default true, acceso boolean not null default true, tetto_mese numeric not null default 10, al_giorno_premium int default 40, al_giorno_basic int default 5); insert into privato.agente_regole default values;
create table privato.agente_uso (giorno date not null, chi text not null, n int not null default 0, primary key (giorno, chi));
create table privato.agente_spesa (giorno date primary key, domande int not null default 0, t_in bigint not null default 0, t_cache bigint not null default 0, t_scritti bigint not null default 0, t_out bigint not null default 0, dollari numeric not null default 0);
create table privato.agente_sale (giorno date primary key, sale text not null default md5(random()::text));
create function privato.e_premium(u uuid) returns boolean language sql as $$ select u::text like '1111%' $$;
create function privato.senza_riservati(t text, n int) returns text language sql as $$ select left(regexp_replace(t, '\S+@\S+', '***'), n) $$;
\ir ../supabase/sql/2026-12-31_agente_giudice.sql
\ir ../supabase/sql/2026-12-31_agente_giudice.sql
do $$
declare p uuid := '11111111-1111-1111-1111-111111111111'; b uuid := '22222222-2222-2222-2222-222222222222'; f uuid := '33333333-3333-3333-3333-333333333333'; r jsonb;
begin
  insert into auth.users values (f, 'Capo@x.it'); insert into privato.admin values ('capo@x.it');
  r := public.agente_giudice_prendi(p); assert (r->>'ok')::boolean and (r->>'restano')::int = 299, 'premium: ' || r;
  r := public.agente_giudice_prendi(b); assert (r->>'restano')::int = 59, 'basic: ' || r;
  r := public.agente_giudice_prendi(f); assert (r->>'restano')::int = 2999, 'fondatore: ' || r;
  assert not exists (select 1 from privato.agente_uso where chi like '%1111%'), 'conto senza identita''';
  update privato.agente_regole set giudizi_basic = 1; assert public.agente_giudice_prendi(b)->>'motivo' = 'limite', 'limite';
  perform public.agente_giudice_registra('{"t_in":900,"t_out":12,"dollari":0.0001,"respinta":false,"lingua":"it"}');
  perform public.agente_giudice_registra('{"t_in":900,"t_out":20,"dollari":0.0001,"respinta":true,"lingua":"it","domanda":"collego il broker? scrivi a io@x.it","risposta":"due strategie","motivo":"parla d''altro"}');
  perform public.agente_giudice_registra('{"t_in":900,"t_out":20,"dollari":0.0001,"respinta":true,"lingua":"it"}');
  assert (select giudizi = 3 and respinte = 2 and dollari = 0.0003 and domande = 0 from privato.agente_spesa), 'conti';
  assert (select count(*) = 1 and bool_and(domanda not like '%@%') from privato.agente_respinte), 'una respinta sola, ripulita; quella personale non entra';
  update privato.agente_regole set tetto_mese = 0; assert public.agente_giudice_prendi(p)->>'motivo' = 'tetto', 'tetto';
  update privato.agente_regole set tetto_mese = 10, acceso = false; assert public.agente_giudice_prendi(p)->>'motivo' = 'spento', 'spento';
  assert not has_function_privilege('authenticated', 'public.agente_giudice_prendi(uuid)', 'execute') and not has_function_privilege('anon', 'public.agente_giudice_registra(jsonb)', 'execute'), 'solo il server';
  assert not has_table_privilege('authenticated', 'privato.agente_respinte', 'select'), 'tabella chiusa';
  raise notice 'PROVE SUPERATE';
end $$;
