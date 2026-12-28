-- v9.677 (Ya, 28/12/2026) MI PIACE SUI COMMENTI della Community: un tocco per dire "letto, mi piace" senza dover rispondere.
-- Solo "Mi piace", con il numero: niente "Non mi piace" sui commenti (in una community piccola un voto negativo a una
-- risposta scoraggia chi scrive; per il dissenso c'e' la risposta scritta, per gli abusi c'e' "Segnala").
-- Si puo' mettere anche al proprio commento. Un tocco lo mette, un altro lo toglie.
-- 1) tabella: una riga per utente e commento. Si legge e si scrive SOLO dalle funzioni qui sotto (nessun accesso diretto).
create table if not exists public.idee_commenti_piace (
  utente   uuid        not null,
  commento bigint      not null references public.idee_commenti(id) on delete cascade,
  creato   timestamptz not null default now(),
  primary key (utente, commento)
);
create index if not exists idee_commenti_piace_commento on public.idee_commenti_piace(commento);
alter table public.idee_commenti_piace enable row level security;
revoke all on public.idee_commenti_piace from anon, authenticated;

-- 2) notifica all'autore del commento: tipo nuovo 'piace'
alter table public.idee_notifiche drop constraint if exists idee_notifiche_tipo_check;
alter table public.idee_notifiche add constraint idee_notifiche_tipo_check
  check (tipo = any (array['su'::text, 'giu'::text, 'commento'::text, 'segui'::text, 'piace'::text]));

-- 3) mette o toglie il Mi piace -> {ok, piace (true = adesso c'e'), n (quanti in tutto)}
create or replace function public.idee_commento_piace(p_id bigint)
 returns json language plpgsql security definer set search_path to ''
as $function$
declare u uuid := auth.uid(); c public.idee_commenti; ora boolean;
begin
  if u is null or not privato.idee_ok() then return json_build_object('ok', false, 'errore', 'accesso'); end if;
  select * into c from public.idee_commenti where id = p_id and not nascosto;
  if not found or not exists (select 1 from public.idee i where i.id = c.idea and not i.nascosta
                              and (i.pubblica or i.utente = u or privato.e_admin())) then
    return json_build_object('ok', false, 'errore', 'assente');
  end if;
  delete from public.idee_commenti_piace where utente = u and commento = p_id;
  if found then ora := false;
  else
    insert into public.idee_commenti_piace(utente, commento) values (u, p_id) on conflict do nothing;
    ora := true;
    if c.utente <> u then
      perform privato.idee_nick(u);
      perform privato.idee_notifica(c.utente, u, 'piace', c.idea);
    end if;
  end if;
  return json_build_object('ok', true, 'piace', ora,
    'n', (select count(*) from public.idee_commenti_piace where commento = p_id));
end $function$;
revoke execute on function public.idee_commento_piace(bigint) from anon, public;
grant execute on function public.idee_commento_piace(bigint) to authenticated;

-- 4) apertura dell'idea: ogni commento porta anche 'piace' (quanti) e 'mio_piace' (se l'ho messo io). Il resto e' uguale.
create or replace function public.idee_apri(p_id bigint)
 returns json language plpgsql stable security definer set search_path to ''
as $function$
declare u uuid := auth.uid(); i public.idee;
begin
  if u is null or not privato.idee_ok() then return json_build_object('ok', false, 'errore', 'accesso'); end if;
  select * into i from public.idee where id = p_id and (not nascosta or privato.e_admin()) and (pubblica or utente = u or privato.e_admin());
  if not found then return json_build_object('ok', false, 'errore', 'assente'); end if;
  return json_build_object('ok', true, 'idea', privato.idee_riga(i, u), 'autore', privato.idee_autore(i.utente, u),
    'commenti', (select coalesce(json_agg(json_build_object('id', c.id, 'testo', c.testo, 'creato', c.creato, 'mio', c.utente = u,
        'nick', coalesce((select nick from public.cv_profili where utente = c.utente), '?'), 'modificato', c.modificato,
        'piace', (select count(*) from public.idee_commenti_piace k where k.commento = c.id),
        'mio_piace', exists(select 1 from public.idee_commenti_piace k where k.commento = c.id and k.utente = u),
        'segnalato', exists(select 1 from public.idee_segnalazioni z where z.commento = c.id and z.utente = u),
        'segnalazioni', case when privato.e_admin() then (select count(*) from public.idee_segnalazioni z where z.commento = c.id) end) order by c.creato), '[]'::json)
      from public.idee_commenti c where c.idea = p_id and not c.nascosto));
end $function$;
