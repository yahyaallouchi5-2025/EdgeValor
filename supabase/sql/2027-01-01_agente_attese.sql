-- v9.760 (Ya, 1/1/2027: "chiedo una domanda all'agente, esco, app aperta o chiusa: mi deve arrivare la risposta con notifica").
-- Il telefono ferma l'app quando va in secondo piano: la risposta la finisce il server (agente-lettore), resta qui finche' l'utente torna e poi si cancella.
-- COSA RESTA: solo se l'utente e' uscito, solo la risposta (non la domanda), al massimo 24 ore, una per utente. Chi resta nella chat non lascia niente.
-- CHI LEGGE: nessuno dal browser. Le funzioni sono riservate a service_role; agente-lettore controlla l'utente dal suo accesso.
create table if not exists privato.agente_attese (
  id uuid primary key, utente uuid not null references auth.users(id) on delete cascade, creata timestamptz not null default now(),
  uscita timestamptz, tornata timestamptz, lavoro timestamptz, fatto timestamptz, avviso timestamptz, dati jsonb);
create unique index if not exists agente_attese_utente on privato.agente_attese (utente);
alter table privato.agente_attese enable row level security;

-- una sola funzione, sette azioni: 'inizia' (il server comincia a scrivere), 'esce', 'torna', 'chiudi', 'finisce', 'stato', 'avvisa' (prenota la notifica: mai due volte)
create or replace function public.agente_attesa(p_azione text, p_id uuid, p_utente uuid, p_dati jsonb default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r privato.agente_attese;
begin
  if p_id is null or p_utente is null then return null; end if;
  delete from privato.agente_attese where creata < now() - interval '24 hours' or (utente = p_utente and id <> p_id);
  select * into r from privato.agente_attese where id = p_id for update;
  if found and r.utente <> p_utente then return null; end if;
  if not found then
    if p_azione not in ('inizia', 'esce') then return null; end if;
    insert into privato.agente_attese (id, utente) values (p_id, p_utente) on conflict do nothing;
    select * into r from privato.agente_attese where id = p_id for update;
    if not found then return null; end if;
  end if;
  if p_azione = 'inizia' then
    if r.dati is not null then delete from privato.agente_attese where id = p_id; return jsonb_build_object('pronta', r.dati); end if;
    if r.lavoro is not null and r.fatto is null and r.lavoro > now() - interval '70 seconds' then return jsonb_build_object('attendi', true); end if;
    update privato.agente_attese set lavoro = now(), fatto = null where id = p_id;
    return jsonb_build_object('ok', true);
  elsif p_azione = 'esce' then
    update privato.agente_attese set uscita = now(), tornata = null where id = p_id;
  elsif p_azione = 'torna' then
    update privato.agente_attese set tornata = now() where id = p_id;
  elsif p_azione = 'chiudi' then                                       -- la chat ha gia' mostrato la risposta: qui non resta niente
    delete from privato.agente_attese where id = p_id; return null;
  elsif p_azione = 'finisce' then
    if r.uscita is null then delete from privato.agente_attese where id = p_id; return jsonb_build_object('avvisa', false); end if;
    update privato.agente_attese set fatto = now(), dati = case when pg_column_size(p_dati) < 60000 then p_dati end,
      avviso = case when r.tornata is null and p_dati is not null then coalesce(r.avviso, now()) else r.avviso end where id = p_id;
    return jsonb_build_object('avvisa', r.tornata is null and r.avviso is null and p_dati is not null);
  elsif p_azione = 'avvisa' then
    if r.tornata is not null or r.avviso is not null or r.lavoro is not null then return jsonb_build_object('avvisa', false); end if;
    update privato.agente_attese set avviso = now() where id = p_id;
    return jsonb_build_object('avvisa', true);
  end if;
  return jsonb_build_object('lavora', r.lavoro is not null and r.fatto is null, 'fatto', r.fatto is not null, 'tornata', r.tornata is not null);
end $$;
revoke all on function public.agente_attesa(text, uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.agente_attesa(text, uuid, uuid, jsonb) to service_role;
