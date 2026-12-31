-- (31/12/2026) AGENTE EDGEVALOR, IL CORRETTORE DELLE FRASI DI CASA: libreria delle frasi rilette da Haiku, tetto di spesa e interruttore.
-- PERCHE' (Ya, 31/12/2026): "ogni volta che le frasi vengono generate da quello fatto in casa, Haiku fa una correzione sulle librerie in autonomia".
-- FLUSSO: terminale (web/agente/7f_correttore.js) -> funzione agente-correttore -> frasi_prendi -> Haiku -> controlli -> frasi_scrivi. Il terminale legge le correzioni con agente_frasi().
-- COSA RESTA: modelli di frasi NOSTRE con i segnaposto e un esempio con i valori di mercato del giorno. Mai la domanda, mai chi l'ha fatta: per utente solo il NUMERO di frasi del giorno,
--   con un'impronta che cambia ogni giorno (privato.agente_sale, come per i voti).
-- STATO: applicato al database vero il 31/12/2026 (v9.742). Provato su un database vuoto (tests/sql_agente_correttore.sql). Va applicato PRIMA della funzione e del terminale nuovo.
-- SPEGNERE:  update privato.frasi_regole set acceso = false;     (le correzioni gia' in libreria restano; per toglierle tutte: set mostra = false)
-- TOGLIERE UNA CORREZIONE:  update privato.agente_frasi set stato = 'sospesa' where id = ID;
-- DEBUG:  select id, stato, motivo, modello, nuova from privato.agente_frasi order by id desc limit 20;   select * from privato.frasi_regole;
create table if not exists privato.frasi_regole (
  uno boolean primary key default true check (uno),
  acceso boolean not null default true,                   -- manda frasi nuove a Haiku
  mostra boolean not null default true,                   -- usa le correzioni in libreria
  tetto_giorno numeric not null default 0.05,             -- dollari al giorno
  al_giorno_utente int not null default 30,               -- frasi nuove al giorno per utente
  fermo_fino timestamptz                                  -- si riempie da solo: crediti finiti, chiave non valida, troppe richieste
);
insert into privato.frasi_regole (uno) values (true) on conflict do nothing;
create table if not exists privato.frasi_giorno (giorno date primary key, frasi int not null default 0, corrette int not null default 0, dubbie int not null default 0, errori int not null default 0, dollari numeric not null default 0);
create table if not exists privato.agente_frasi (
  id bigint generated always as identity primary key,
  firma text not null unique check (char_length(firma) between 12 and 1100),   -- modello + tipo e ordine dei numeri
  lingua text not null check (lingua in ('it', 'en')),
  modello text not null check (char_length(modello) between 12 and 700),
  nuova text check (char_length(nuova) <= 1100),
  stato text not null default 'in_corso' check (stato in ('in_corso', 'ok', 'corretta', 'dubbia', 'sospesa')),
  motivo text, esempio text,
  creato timestamptz not null default now(), agg timestamptz not null default now()
);
create index if not exists agente_frasi_corrette on privato.agente_frasi (id desc) where stato = 'corretta';
alter table privato.frasi_regole enable row level security; alter table privato.frasi_giorno enable row level security; alter table privato.agente_frasi enable row level security;
revoke all on privato.frasi_regole, privato.frasi_giorno, privato.agente_frasi from public, anon, authenticated;

-- 1. PRENDI: quali di queste frasi non sono mai state lette, e si puo' ancora spendere?
create or replace function public.frasi_prendi(p_utente uuid, p_lingua text, p_frasi jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare oggi date := (now() at time zone 'Europe/Rome')::date; r privato.frasi_regole; v_sale text; v_chi text; quanti int; nuove text[]; pronte jsonb;
begin
  select * into r from privato.frasi_regole;
  if not r.acceso or not coalesce((select acceso from privato.agente_regole), false) then return jsonb_build_object('ok', false, 'motivo', 'spento'); end if;
  if r.fermo_fino > now() then return jsonb_build_object('ok', false, 'motivo', 'fermo'); end if;
  if coalesce((select dollari from privato.frasi_giorno where giorno = oggi), 0) >= r.tetto_giorno
     or coalesce((select sum(dollari) from privato.agente_spesa where giorno >= date_trunc('month', oggi)::date), 0) >= (select tetto_mese from privato.agente_regole)
    then return jsonb_build_object('ok', false, 'motivo', 'tetto'); end if;
  if r.mostra then
    select coalesce(jsonb_agg(jsonb_build_object('k', f.firma, 't', f.nuova)), '[]'::jsonb) into pronte
      from privato.agente_frasi f where f.stato = 'corretta' and f.firma in (select x->>'k' from jsonb_array_elements(p_frasi) x);
  end if;
  insert into privato.agente_sale (giorno) values (oggi) on conflict do nothing;
  select sale into v_sale from privato.agente_sale where giorno = oggi;
  v_chi := md5(p_utente::text || v_sale || 'frasi');
  perform pg_advisory_xact_lock(hashtextextended('agente_frasi' || v_chi, 0));
  select n into quanti from privato.agente_uso where giorno = oggi and chi = v_chi;
  if coalesce(quanti, 0) >= r.al_giorno_utente then return jsonb_build_object('ok', false, 'motivo', 'limite'); end if;
  -- una lettura interrotta a meta' si puo' riprendere dopo 10 minuti
  delete from privato.agente_frasi where stato = 'in_corso' and agg < now() - interval '10 minutes';
  with messe as (
    insert into privato.agente_frasi (firma, lingua, modello)
      select distinct on (x->>'k') x->>'k', p_lingua, x->>'t' from jsonb_array_elements(p_frasi) x
       where char_length(x->>'k') between 12 and 1100 and char_length(x->>'t') between 12 and 700 limit 6
      on conflict (firma) do nothing returning firma)
  select coalesce(array_agg(firma), '{}') into nuove from messe;
  if cardinality(nuove) > 0 then
    insert into privato.agente_uso (giorno, chi, n) values (oggi, v_chi, cardinality(nuove)) on conflict (giorno, chi) do update set n = privato.agente_uso.n + excluded.n;
  end if;
  return jsonb_build_object('ok', true, 'nuove', to_jsonb(nuove), 'pronte', coalesce(pronte, '[]'::jsonb));
end $$;

-- 2. SCRIVI: esito, spesa, pausa automatica. Le correzioni scartate e i dubbi vanno nel Registro anomalie (al massimo 10 al giorno; tutte restano qui)
create or replace function public.frasi_scrivi(p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare oggi date := (now() at time zone 'Europe/Rome')::date; e text := left(p->>'errore', 200); x jsonb; v_id bigint; v_mod text; gia int; n_ok int := 0; n_co int := 0; n_du int := 0; f int := coalesce((p->>'fermo')::int, 0);
begin
  select dubbie into gia from privato.frasi_giorno where giorno = oggi;
  for x in select * from jsonb_array_elements(coalesce(p->'esiti', '[]'::jsonb)) loop
    update privato.agente_frasi set stato = x->>'stato', nuova = left(x->>'nuova', 1100), motivo = left(x->>'motivo', 200), esempio = left(x->>'esempio', 700), agg = now()
      where firma = x->>'k' and stato = 'in_corso' and x->>'stato' in ('ok', 'corretta', 'dubbia') and (x->>'stato' <> 'corretta' or coalesce(x->>'nuova', '') <> '')
      returning id, modello into v_id, v_mod;
    if not found then continue; end if;
    if x->>'stato' = 'corretta' then n_co := n_co + 1; elsif x->>'stato' = 'ok' then n_ok := n_ok + 1;
    else
      n_du := n_du + 1;
      if coalesce(gia, 0) + n_du <= 10 then perform public.segnala_errore('Agente: correttore frasi', '#' || v_id || ' ' || coalesce(x->>'motivo', '') || ' | ' || coalesce(x->>'esempio', v_mod)); end if;
    end if;
  end loop;
  -- quelle senza risposta tornano libere: si riprovera'
  delete from privato.agente_frasi where stato = 'in_corso' and firma in (select jsonb_array_elements_text(coalesce(p->'prese', '[]'::jsonb)));
  insert into privato.frasi_giorno as g (giorno, frasi, corrette, dubbie, errori, dollari) values (oggi, n_ok + n_co + n_du, n_co, n_du, (e is not null)::int, coalesce((p->>'dollari')::numeric, 0))
    on conflict (giorno) do update set frasi = g.frasi + excluded.frasi, corrette = g.corrette + excluded.corrette, dubbie = g.dubbie + excluded.dubbie, errori = g.errori + excluded.errori, dollari = g.dollari + excluded.dollari;
  -- la spesa entra anche nel conto unico dell'Agente: vale il tetto del mese e si vede nel contatore del Registro
  insert into privato.agente_spesa as s (giorno, t_in, t_out, dollari) values (oggi, coalesce((p->>'t_in')::bigint, 0), coalesce((p->>'t_out')::bigint, 0), coalesce((p->>'dollari')::numeric, 0))
    on conflict (giorno) do update set t_in = s.t_in + excluded.t_in, t_out = s.t_out + excluded.t_out, dollari = s.dollari + excluded.dollari;
  if f > 0 then
    update privato.frasi_regole set fermo_fino = now() + make_interval(mins => least(f, 1440));
    if f >= 60 then perform public.segnala_errore('Agente: correttore frasi', 'in pausa per ' || (f / 60) || ' ore: ' || coalesce(e, '')); end if;
  end if;
end $$;

-- 3. LEGGI: le frasi corrette, per il terminale (una volta al giorno). Solo modelli, nessun dato di nessuno
create or replace function public.agente_frasi() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('k', x.firma, 't', x.nuova)), '[]'::jsonb)
  from (select firma, nuova from privato.agente_frasi where stato = 'corretta' and (select mostra from privato.frasi_regole) order by id desc limit 1500) x
$$;

-- 4. IL FONDATORE: vedere e togliere
create or replace function public.admin_agente_frasi() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if privato.e_admin() is not true then raise exception 'solo admin' using errcode = '42501'; end if;
  return jsonb_build_object('regole', (select to_jsonb(r) from privato.frasi_regole r), 'giorni', (select coalesce(jsonb_agg(g order by g.giorno desc), '[]'::jsonb) from (select * from privato.frasi_giorno order by giorno desc limit 7) g),
    'ultime', (select coalesce(jsonb_agg(to_jsonb(f) order by f.id desc), '[]'::jsonb) from (select id, lingua, stato, motivo, modello, nuova, esempio, agg from privato.agente_frasi where stato in ('corretta', 'dubbia', 'sospesa') order by id desc limit 60) f));
end $$;
create or replace function public.admin_agente_frasi_stato(p_id bigint, p_stato text) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if privato.e_admin() is not true then raise exception 'solo admin' using errcode = '42501'; end if;
  if p_stato not in ('corretta', 'sospesa', 'ok') then raise exception 'stato non valido'; end if;
  update privato.agente_frasi set stato = p_stato, agg = now() where id = p_id and (p_stato <> 'corretta' or nuova is not null);
  return found;
end $$;
revoke all on function public.frasi_prendi(uuid, text, jsonb), public.frasi_scrivi(jsonb) from public, anon, authenticated;
revoke all on function public.agente_frasi(), public.admin_agente_frasi(), public.admin_agente_frasi_stato(bigint, text) from public, anon;
grant execute on function public.frasi_prendi(uuid, text, jsonb), public.frasi_scrivi(jsonb) to service_role;
grant execute on function public.agente_frasi(), public.admin_agente_frasi(), public.admin_agente_frasi_stato(bigint, text) to authenticated;
