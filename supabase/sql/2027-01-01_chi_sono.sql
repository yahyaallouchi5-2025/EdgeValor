-- v9.800 (Ya, 01/01/2027) CHE COSA FA OGNI AZIENDA: una frase in italiano e una in inglese, scritte una volta sola dalla funzione chi-sono
-- Nessun dato di utenti. Le frasi sono pubbliche (stanno nel sito), la tabella no: si scrive solo con il ruolo di servizio.
create table if not exists privato.chi_sono (t text primary key, n text, it text not null default '', en text not null default '', soldi_it text not null default '', soldi_en text not null default '', agg timestamptz not null default now());
alter table privato.chi_sono enable row level security;
revoke all on privato.chi_sono from public, anon, authenticated;

create or replace function public.chi_sono_mancanti(p text[], quanti int default 24) returns text[] language sql stable security definer set search_path to '' as
$$ select coalesce(array_agg(x), '{}') from (select x from unnest(p) x where not exists (select 1 from privato.chi_sono c where c.t = x) order by md5(x) limit least(quanti, 40)) z $$;
create or replace function public.chi_sono_scrivi(p jsonb) returns int language sql security definer set search_path to '' as
$$ with r as (insert into privato.chi_sono (t, n, it, en, soldi_it, soldi_en) select left(x->>'t', 20), left(x->>'n', 120), left(coalesce(x->>'it', ''), 300), left(coalesce(x->>'en', ''), 300), left(coalesce(x->>'sit', ''), 240), left(coalesce(x->>'sen', ''), 240) from jsonb_array_elements(p) x
     on conflict (t) do update set n = excluded.n, it = excluded.it, en = excluded.en, soldi_it = excluded.soldi_it, soldi_en = excluded.soldi_en, agg = now() returning 1) select count(*)::int from r $$;
create or replace function public.chi_sono_tutte() returns jsonb language sql stable security definer set search_path to '' as
$$ select jsonb_build_object('it', coalesce(jsonb_object_agg(t, it) filter (where it <> ''), '{}'::jsonb), 'en', coalesce(jsonb_object_agg(t, en) filter (where en <> ''), '{}'::jsonb),
     'soldi_it', coalesce(jsonb_object_agg(t, soldi_it) filter (where soldi_it <> ''), '{}'::jsonb), 'soldi_en', coalesce(jsonb_object_agg(t, soldi_en) filter (where soldi_en <> ''), '{}'::jsonb)) from privato.chi_sono $$;
revoke all on function public.chi_sono_mancanti(text[], int), public.chi_sono_scrivi(jsonb), public.chi_sono_tutte() from public, anon, authenticated;
grant execute on function public.chi_sono_mancanti(text[], int), public.chi_sono_scrivi(jsonb), public.chi_sono_tutte() to service_role;
