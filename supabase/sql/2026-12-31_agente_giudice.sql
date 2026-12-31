-- v9.753 (31/12/2026) AGENTE EDGEVALOR, IL GIUDICE: prima di mostrare una risposta si controlla che risponda davvero alla domanda.
-- PERCHE' (Ya, 31/12/2026): "Posso comprare le mie azioni tramite api del mio broker?" riceveva due strategie sull'azionario; "ultime news?" la Fed di tre settimane prima.
--   L'agente riconosceva una parola e rispondeva su quella. Adesso il modello esterno legge domanda e risposta e dice se la risposta e' quella giusta; se no se ne prepara un'altra.
-- FLUSSO: web/agente/7_lettore.js (giudica) -> funzione agente-lettore, campo "giudica" -> queste funzioni. Costo misurato: circa 0,0001 dollari a controllo.
-- LIMITI: a parte da quello delle risposte avanzate (Premium 300 al giorno, Basic 60); stesso tetto di spesa del mese (privato.agente_regole.tetto_mese).
-- COSA RESTA: quante risposte controllate e quante respinte, al giorno. Delle respinte si tengono domanda ripulita, risposta e motivo, SENZA sapere chi ha scritto:
--   servono a correggere l'agente. Le domande personali non entrano (filtro nella funzione). Dopo 60 giorni si cancellano.
-- DEBUG: select giorno, giudizi, respinte from privato.agente_spesa order by giorno desc limit 7;   select * from privato.agente_respinte order by id desc limit 20;
alter table privato.agente_regole add column if not exists giudizi_premium int not null default 300, add column if not exists giudizi_basic int not null default 60;
alter table privato.agente_spesa add column if not exists giudizi int not null default 0, add column if not exists respinte int not null default 0;
create table if not exists privato.agente_respinte (
  id bigint generated always as identity primary key,
  creato timestamptz not null default now(),
  lingua text not null check (lingua in ('it', 'en')),
  domanda text not null check (char_length(domanda) between 3 and 600),
  risposta text not null check (char_length(risposta) <= 700),
  motivo text not null default '' check (char_length(motivo) <= 160)
);
alter table privato.agente_respinte enable row level security;
revoke all on privato.agente_respinte from public, anon, authenticated;

create or replace function public.agente_giudice_prendi(p_utente uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare oggi date := (now() at time zone 'Europe/Rome')::date; r privato.agente_regole; v_sale text; v_chi text; lim int; quanti int; speso numeric;
begin
  select * into r from privato.agente_regole;
  if not r.acceso then return jsonb_build_object('ok', false, 'motivo', 'spento'); end if;
  select coalesce(sum(dollari), 0) into speso from privato.agente_spesa where giorno >= date_trunc('month', oggi)::date;
  if speso >= r.tetto_mese then return jsonb_build_object('ok', false, 'motivo', 'tetto'); end if;
  insert into privato.agente_sale (giorno) values (oggi) on conflict do nothing;
  select sale into v_sale from privato.agente_sale where giorno = oggi;
  v_chi := md5(p_utente::text || v_sale || 'giudice');
  lim := case when exists (select 1 from auth.users a join privato.admin b on lower(b.email) = lower(a.email) where a.id = p_utente) then 3000
              when privato.e_premium(p_utente) then r.giudizi_premium else r.giudizi_basic end;
  perform pg_advisory_xact_lock(hashtextextended('agente_giudice' || v_chi, 0));
  select n into quanti from privato.agente_uso where giorno = oggi and chi = v_chi;
  if coalesce(quanti, 0) >= lim then return jsonb_build_object('ok', false, 'motivo', 'limite'); end if;
  insert into privato.agente_uso (giorno, chi, n) values (oggi, v_chi, 1) on conflict (giorno, chi) do update set n = privato.agente_uso.n + 1;
  return jsonb_build_object('ok', true, 'restano', lim - coalesce(quanti, 0) - 1);
end $$;

create or replace function public.agente_giudice_registra(p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare oggi date := (now() at time zone 'Europe/Rome')::date; no boolean := coalesce((p->>'respinta')::boolean, false); d text;
begin
  insert into privato.agente_spesa as s (giorno, giudizi, respinte, t_in, t_cache, t_scritti, t_out, dollari)
    values (oggi, 1, no::int, coalesce((p->>'t_in')::bigint, 0), coalesce((p->>'t_cache')::bigint, 0), coalesce((p->>'t_scritti')::bigint, 0), coalesce((p->>'t_out')::bigint, 0), coalesce((p->>'dollari')::numeric, 0))
    on conflict (giorno) do update set giudizi = s.giudizi + 1, respinte = s.respinte + excluded.respinte, t_in = s.t_in + excluded.t_in, t_cache = s.t_cache + excluded.t_cache,
      t_scritti = s.t_scritti + excluded.t_scritti, t_out = s.t_out + excluded.t_out, dollari = s.dollari + excluded.dollari;
  if no and p->>'domanda' is not null then
    d := privato.senza_riservati(p->>'domanda', 600);
    if d is not null and char_length(d) >= 3 then
      insert into privato.agente_respinte (lingua, domanda, risposta, motivo) values (case when p->>'lingua' = 'en' then 'en' else 'it' end, d, left(coalesce(p->>'risposta', ''), 700), left(coalesce(p->>'motivo', ''), 160));
      delete from privato.agente_respinte where creato < now() - interval '60 days';
    end if;
  end if;
end $$;
revoke all on function public.agente_giudice_prendi(uuid), public.agente_giudice_registra(jsonb) from public, anon, authenticated;
grant execute on function public.agente_giudice_prendi(uuid), public.agente_giudice_registra(jsonb) to service_role;
