-- v9.792 (1/1/2027) AGENTE EDGEVALOR, LA SCUOLA DEI GRAFICI: Haiku sceglie il grafico per migliaia di domande scritte da noi, la rete di casa impara da quelle scelte.
-- PERCHE' (Ya, 1/1/2027): "che generi il grafico in base al contesto... lo alleniamo su Haiku, per poi tramandarlo al nostro in locale".
-- COSA C'E' DENTRO: solo domande delle nostre prove con la risposta del terminale. MAI domande di utenti.
-- FLUSSO: io (Claude) carico le righe con il connettore -> funzione agente-scuola, azione "invia" (lotto di Haiku, meta' prezzo) -> "raccogli" scrive le scelte qui -> si scaricano e si allena la rete (scuola_grafici/allena.py)
-- CHI PUO' CHIAMARLA: solo chi passa la chiave di privato.scuola_chiave, che nasce qui a caso e non esce mai dal database (la legge net.http_post nella stessa query).
-- DEBUG: select giro, count(*), count(g) from privato.scuola_grafici_scelte group by 1;   select * from privato.scuola_lotti;
create table if not exists privato.scuola_chiave (uno boolean primary key default true check (uno), chiave uuid not null default gen_random_uuid());
insert into privato.scuola_chiave default values on conflict do nothing;
create table if not exists privato.scuola_grafici (id int primary key, q text not null check (char_length(q) <= 200), t text not null check (char_length(t) <= 1600), m jsonb not null default '[]', l text not null default 'it');
create table if not exists privato.scuola_grafici_scelte (id int not null references privato.scuola_grafici on delete cascade, giro smallint not null, g text, o jsonb, mesi int, b jsonb, primary key (id, giro));
create table if not exists privato.scuola_lotti (lotto text primary key, giro smallint not null, quante int not null, creato timestamptz not null default now(), raccolto timestamptz, dollari numeric not null default 0, errori int not null default 0);
create table if not exists privato.scuola_testi (lotto text not null, id text not null, testo text not null, primary key (lotto, id));
alter table privato.scuola_testi enable row level security;
alter table privato.scuola_chiave enable row level security; alter table privato.scuola_grafici enable row level security;
alter table privato.scuola_grafici_scelte enable row level security; alter table privato.scuola_lotti enable row level security;
revoke all on privato.scuola_chiave, privato.scuola_grafici, privato.scuola_grafici_scelte, privato.scuola_lotti, privato.scuola_testi from public, anon, authenticated;

create or replace function public.agente_scuola(p_chiave text, p_azione text, p jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if p_chiave is null or not exists (select 1 from privato.scuola_chiave where chiave::text = p_chiave) then return jsonb_build_object('no', 'chiave'); end if;
  if p_azione = 'righe' then
    return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'q', q, 't', t, 'm', m, 'l', l) order by id) from privato.scuola_grafici where id >= (p->>'da')::int and id < (p->>'da')::int + (p->>'quante')::int), '[]');
  elsif p_azione = 'carica' then
    insert into privato.scuola_grafici (id, q, t, m, l) select (x->>'id')::int, x->>'q', x->>'t', x->'m', x->>'l' from jsonb_array_elements(p->'righe') x
      on conflict (id) do update set q = excluded.q, t = excluded.t, m = excluded.m, l = excluded.l;
  elsif p_azione = 'lotto' then
    insert into privato.scuola_lotti (lotto, giro, quante) values (p->>'lotto', (p->>'giro')::smallint, (p->>'quante')::int);
  elsif p_azione = 'giro' then
    return (select to_jsonb(x) from privato.scuola_lotti x where lotto = p->>'lotto');
  elsif p_azione = 'scelte' then
    insert into privato.scuola_grafici_scelte (id, giro, g, o, mesi, b)
      select (x->>'id')::int, (p->>'giro')::smallint, x->>'g', x->'o', (x->>'m')::int, x->'b' from jsonb_array_elements(p->'righe') x
      on conflict (id, giro) do update set g = excluded.g, o = excluded.o, mesi = excluded.mesi, b = excluded.b;
  elsif p_azione = 'testi' then
    insert into privato.scuola_testi (lotto, id, testo) select p->>'lotto', x->>'id', x->>'testo' from jsonb_array_elements(p->'righe') x on conflict (lotto, id) do update set testo = excluded.testo;
  elsif p_azione = 'fine' then
    update privato.scuola_lotti set raccolto = now(), dollari = (p->>'dollari')::numeric, errori = (p->>'errori')::int where lotto = p->>'lotto';
  else return jsonb_build_object('no', 'azione'); end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.agente_scuola(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.agente_scuola(text, text, jsonb) to service_role;
