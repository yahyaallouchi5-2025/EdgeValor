-- v9.704 (30/12/2026) AGENTE EDGEVALOR, RISPOSTE AVANZATE: limiti per utente, contatore della spesa e libreria dei calcoli riusciti.
-- PERCHE' (Ya, 30/12/2026): "Integra quello piu' economico" (Claude Haiku 5.5), "se finiscono i token dovrebbe tornare in switch senza problemi",
--   "quindi esiste un contatore?", "che il nostro modello impari anche da haiku", "la libreria deve conservare dati che aiuta il modello".
-- FLUSSO: terminale (web/agente/7_lettore.js) -> funzione agente-lettore (chiave ANTHROPIC_API_KEY nei Secret, mai qui) -> queste funzioni.
-- COSA RESTA: per utente solo il NUMERO di domande del giorno (impronta che cambia ogni giorno, come per i voti). Nella libreria: domanda ripulita,
--   programma e lingua, SENZA sapere chi l'ha scritta; le domande personali (eta', stipendio, famiglia, debiti) non entrano (filtro nella funzione).
-- STATO: applicato il 30/12/2026 alle 21:17 (migrazioni agente_lettore e agente_lettore_restituisci), provato prima su un database vuoto.
-- LIMITI: Premium 40 al giorno, Basic 5; tetto del mese in dollari (privato.agente_regole). Oltre, risponde l'agente interno.
-- DEBUG: select * from privato.agente_spesa order by giorno desc limit 7;   select id,stato,usi,domanda from privato.agente_libreria order by id desc limit 20;
create table if not exists privato.agente_regole (
  uno boolean primary key default true check (uno),
  acceso boolean not null default true,
  tetto_mese numeric not null default 10,
  al_giorno_premium int not null default 40,
  al_giorno_basic int not null default 5
);
insert into privato.agente_regole (uno) values (true) on conflict do nothing;
create table if not exists privato.agente_uso (giorno date not null, chi text not null, n int not null default 0, primary key (giorno, chi));
create table if not exists privato.agente_spesa (
  giorno date primary key, domande int not null default 0, libreria int not null default 0, errori int not null default 0,
  t_in bigint not null default 0, t_cache bigint not null default 0, t_scritti bigint not null default 0, t_out bigint not null default 0,
  dollari numeric not null default 0, ultimo_errore text, bene timestamptz, male timestamptz   -- ultima riuscita e ultimo guasto
);
create table if not exists privato.agente_libreria (
  id bigint generated always as identity primary key,
  gettone uuid not null default gen_random_uuid() unique,             -- lo conosce solo chi ha appena ricevuto la risposta: serve per dire com'e' andata
  creato timestamptz not null default now(), ultimo timestamptz not null default now(),
  lingua text not null check (lingua in ('it', 'en')),
  domanda text not null check (char_length(domanda) between 3 and 600),
  impronta text not null,                                             -- domanda normalizzata: stessa impronta = stessa domanda
  parole text[] not null default '{}',
  programma text not null check (char_length(programma) <= 9000),
  stato text not null default 'attesa' check (stato in ('attesa', 'attivo', 'sospeso')),
  usi int not null default 0, su int not null default 0, giu int not null default 0,
  sagoma text, nomi text[] not null default '{}'                      -- la domanda con i mercati in bianco ("quanti anni @1 ha chiuso in rialzo") e i mercati di partenza
);
-- fino a 4 versioni della stessa risposta (30/12/2026: "e' monotono"): se ne sceglie una a caso, le piu' votate piu' spesso
drop index if exists privato.agente_libreria_attivi;
create index if not exists agente_libreria_impronta on privato.agente_libreria (lingua, impronta) where stato = 'attivo';
create index if not exists agente_libreria_sagoma on privato.agente_libreria (lingua, sagoma) where stato = 'attivo' and sagoma is not null;
create index if not exists agente_libreria_parole on privato.agente_libreria using gin (parole) where stato = 'attivo';
alter table privato.agente_regole enable row level security; alter table privato.agente_uso enable row level security;
alter table privato.agente_spesa enable row level security; alter table privato.agente_libreria enable row level security;
revoke all on privato.agente_regole, privato.agente_uso, privato.agente_spesa, privato.agente_libreria from public, anon, authenticated;

-- 1. PRENDI: puo' fare questa domanda? c'e' gia' un calcolo identico? quali esempi vicini aiutano il modello?
create or replace function public.agente_lettore_prendi(p_utente uuid, p_impronta text, p_parole text[], p_lingua text, p_libreria boolean, p_sagoma text default null, p_solo boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  oggi date := (now() at time zone 'Europe/Rome')::date; r privato.agente_regole; v_sale text; v_chi text; v_prem boolean; lim int; quanti int; speso numeric; v record; es jsonb;
begin
  select * into r from privato.agente_regole;
  v_prem := privato.e_premium(p_utente);
  insert into privato.agente_sale (giorno) values (oggi) on conflict do nothing;
  select sale into v_sale from privato.agente_sale where giorno = oggi;
  v_chi := md5(p_utente::text || v_sale || 'lettore');
  delete from privato.agente_uso where giorno < oggi;
  delete from privato.agente_libreria where stato = 'attesa' and creato < now() - interval '2 days' or stato <> 'attivo' and creato < now() - interval '90 days'
    or ultimo < now() - interval '12 months';
  -- la stessa domanda, gia' risolta: costo zero, non conta nel limite
  if p_libreria then
    select id, gettone, programma, count(*) over () quante into v from privato.agente_libreria where stato = 'attivo' and lingua = p_lingua and impronta = p_impronta order by random() * (1 + greatest(su - giu, 0)) desc limit 1;
    if found then
      update privato.agente_libreria set usi = usi + 1, ultimo = now() where id = v.id;
      insert into privato.agente_spesa (giorno, libreria) values (oggi, 1) on conflict (giorno) do update set libreria = privato.agente_spesa.libreria + 1;
      return jsonb_build_object('ok', true, 'programma', v.programma, 'gettone', v.gettone, 'varianti', v.quante);
    end if;
    -- la stessa domanda su un altro mercato: stesso calcolo, stessa frase, numeri nuovi
    if p_sagoma is not null then
      select id, gettone, programma, nomi, count(*) over () quante into v from privato.agente_libreria where stato = 'attivo' and lingua = p_lingua and sagoma = p_sagoma order by random() * (1 + greatest(su - giu, 0)) desc limit 1;
      if found then
        update privato.agente_libreria set usi = usi + 1, ultimo = now() where id = v.id;
        insert into privato.agente_spesa (giorno, libreria) values (oggi, 1) on conflict (giorno) do update set libreria = privato.agente_spesa.libreria + 1;
        return jsonb_build_object('ok', true, 'programma', v.programma, 'gettone', v.gettone, 'nomi', v.nomi, 'varianti', v.quante);
      end if;
    end if;
  end if;
  if p_solo then return jsonb_build_object('ok', false, 'motivo', 'spento'); end if;                -- solo libreria: risposte finite o modello fermo
  if not r.acceso then return jsonb_build_object('ok', false, 'motivo', 'spento'); end if;
  select coalesce(sum(dollari), 0) into speso from privato.agente_spesa where giorno >= date_trunc('month', oggi)::date;
  if speso >= r.tetto_mese then return jsonb_build_object('ok', false, 'motivo', 'tetto'); end if;
  lim := case when exists (select 1 from auth.users a join privato.admin b on lower(b.email) = lower(a.email) where a.id = p_utente) then 1000        -- il fondatore prova senza limite; il tetto di spesa vale anche per lui
              when v_prem then r.al_giorno_premium else r.al_giorno_basic end;
  perform pg_advisory_xact_lock(hashtextextended('agente_lettore' || v_chi, 0));
  select n into quanti from privato.agente_uso where giorno = oggi and chi = v_chi;
  if coalesce(quanti, 0) >= lim then return jsonb_build_object('ok', false, 'motivo', 'limite', 'limite', lim, 'premium', v_prem, 'altri', r.al_giorno_premium); end if;
  insert into privato.agente_uso (giorno, chi, n) values (oggi, v_chi, 1) on conflict (giorno, chi) do update set n = privato.agente_uso.n + 1;
  -- i due calcoli riusciti piu' vicini: almeno 3 parole in comune
  select coalesce(jsonb_agg(jsonb_build_object('d', x.domanda, 'p', x.programma)), '[]'::jsonb) into es from (
    select l.domanda, l.programma, (select count(*) from unnest(l.parole) w where w = any (p_parole)) c from privato.agente_libreria l
    where l.stato = 'attivo' and l.parole && p_parole order by c desc, l.su - l.giu desc, l.usi desc limit 2) x where x.c >= 3;
  return jsonb_build_object('ok', true, 'esempi', es, 'restano', lim - coalesce(quanti, 0) - 1, 'premium', v_prem);
end $$;

-- 2. REGISTRA: quanto e' costata, e il calcolo in attesa di sapere se ha funzionato
create or replace function public.agente_lettore_registra(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare oggi date := (now() at time zone 'Europe/Rome')::date; g uuid; e text := left(p->>'errore', 200); d text;
begin
  insert into privato.agente_spesa as s (giorno, domande, errori, t_in, t_cache, t_scritti, t_out, dollari, ultimo_errore, bene, male)
    values (oggi, 1, (e is not null)::int, coalesce((p->>'t_in')::bigint, 0), coalesce((p->>'t_cache')::bigint, 0), coalesce((p->>'t_scritti')::bigint, 0),
            coalesce((p->>'t_out')::bigint, 0), coalesce((p->>'dollari')::numeric, 0), e, case when e is null then now() end, case when e is not null then now() end)
    on conflict (giorno) do update set domande = s.domande + 1, errori = s.errori + excluded.errori, t_in = s.t_in + excluded.t_in, t_cache = s.t_cache + excluded.t_cache,
      t_scritti = s.t_scritti + excluded.t_scritti, t_out = s.t_out + excluded.t_out, dollari = s.dollari + excluded.dollari, ultimo_errore = coalesce(excluded.ultimo_errore, s.ultimo_errore),
      bene = coalesce(excluded.bene, s.bene), male = coalesce(excluded.male, s.male);
  if e is null and coalesce((p->>'libreria')::boolean, false) and p->>'programma' is not null then
    d := privato.senza_riservati(p->>'domanda', 600);
    if d is not null and char_length(d) >= 3 and char_length(p->>'programma') <= 9000 then
      insert into privato.agente_libreria (lingua, domanda, impronta, parole, programma, sagoma, nomi)
        values (p->>'lingua', d, p->>'impronta', array(select jsonb_array_elements_text(p->'parole')), p->>'programma', p->>'sagoma',
                array(select jsonb_array_elements_text(coalesce(p->'nomi', '[]'::jsonb)))) returning gettone into g;
    end if;
  end if;
  return jsonb_build_object('gettone', g);
end $$;

-- 3. ESITO: il calcolo ha girato bene (diventa attivo), si e' rotto, oppure la risposta ha preso un pollice
create or replace function public.agente_lettore_esito(p_gettone uuid, p_esito text) returns void
language plpgsql security definer set search_path = '' as $$
declare v privato.agente_libreria;
begin
  select * into v from privato.agente_libreria where gettone = p_gettone for update;
  if not found then return; end if;
  if p_esito = 'riuscito' and v.stato = 'attesa' then
    if (select count(*) from privato.agente_libreria where stato = 'attivo' and lingua = v.lingua and (impronta = v.impronta or sagoma = v.sagoma)) >= 4 then delete from privato.agente_libreria where id = v.id;
    else update privato.agente_libreria set stato = 'attivo' where id = v.id; end if;
  elsif p_esito = 'rotto' then update privato.agente_libreria set stato = 'sospeso' where id = v.id and usi < 3;
  elsif p_esito = 'su' then update privato.agente_libreria set su = su + 1 where id = v.id;
  elsif p_esito = 'giu' then update privato.agente_libreria set giu = giu + 1, stato = case when giu + 1 > su then 'sospeso' else stato end where id = v.id;
  end if;
end $$;
revoke all on function public.agente_lettore_prendi(uuid, text, text[], text, boolean, text, boolean), public.agente_lettore_registra(jsonb), public.agente_lettore_esito(uuid, text) from public, anon, authenticated;
grant execute on function public.agente_lettore_prendi(uuid, text, text[], text, boolean, text, boolean), public.agente_lettore_registra(jsonb), public.agente_lettore_esito(uuid, text) to service_role;

-- 3b. una domanda andata a vuoto (crediti finiti, rete, chiave) non conta nel limite dell'utente
create or replace function public.agente_lettore_restituisci(p_utente uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare oggi date := (now() at time zone 'Europe/Rome')::date;
begin
  update privato.agente_uso u set n = greatest(u.n - 1, 0) from privato.agente_sale s
    where s.giorno = oggi and u.giorno = oggi and u.chi = md5(p_utente::text || s.sale || 'lettore');
end $$;
revoke all on function public.agente_lettore_restituisci(uuid) from public, anon, authenticated;
grant execute on function public.agente_lettore_restituisci(uuid) to service_role;

-- 4. CONTATORE per il fondatore (Registro anomalie, riquadro "Agente")
create or replace function public.admin_agente_lettore() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare oggi date := (now() at time zone 'Europe/Rome')::date; m date := date_trunc('month', (now() at time zone 'Europe/Rome')::date)::date;
begin
  if not privato.e_admin() then raise exception 'non autorizzato'; end if;
  return (select jsonb_build_object('oggi', coalesce(sum(domande) filter (where giorno = oggi), 0), 'mese', coalesce(sum(domande), 0),
      'libreria', coalesce(sum(libreria), 0), 'errori', coalesce(sum(errori), 0), 'dollari', round(coalesce(sum(dollari), 0), 4),
      'ultimo_errore', (select ultimo_errore from privato.agente_spesa where ultimo_errore is not null order by giorno desc limit 1),
      'fermo', coalesce(max(male) > coalesce(max(bene), '-infinity'::timestamptz), false),
      'tetto', (select tetto_mese from privato.agente_regole), 'acceso', (select acceso from privato.agente_regole),
      'premium', (select al_giorno_premium from privato.agente_regole), 'basic', (select al_giorno_basic from privato.agente_regole),
      'calcoli', (select count(*) from privato.agente_libreria where stato = 'attivo')) from privato.agente_spesa where giorno >= m);
end $$;
revoke all on function public.admin_agente_lettore() from public, anon;
grant execute on function public.admin_agente_lettore() to authenticated;
