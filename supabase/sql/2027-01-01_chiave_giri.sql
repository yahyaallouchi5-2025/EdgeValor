-- v9.799 (quinta ispezione, 01/01/2027) CHI PUO' FAR PARTIRE I GIRI AUTOMATICI
-- PRIMA   allerte, allerte-mercato, opportunita, email-abbonamento, email-campagne rispondevano a chiunque: {"prova": true} mandava email e
--         notifiche vere al fondatore (allerte: a tutti gli utenti sempre Premium), il giro completo si poteva chiamare da fuori.
-- ORA     l'orologio (pg_cron) chiama privato.giro(), che aggiunge una chiave casuale nell'intestazione x-eb-giro. Le funzioni la controllano
--         con giro_chiave_ok (supabase/functions/_comune/giro.ts). La chiave nasce qui dentro e non si legge da nessuna altra parte.
-- PROVE   select privato.giro('allerte', '{"prova": true}'::jsonb);
-- RITORNO le funzioni di prima non guardano l'intestazione: basta rimettere la versione precedente delle funzioni
create table if not exists privato.chiave_giri (id int primary key check (id = 1), codice text not null, creata timestamptz not null default now());
alter table privato.chiave_giri enable row level security;
revoke all on privato.chiave_giri from public, anon, authenticated;
insert into privato.chiave_giri (id, codice) values (1, encode(extensions.gen_random_bytes(32), 'hex')) on conflict (id) do nothing;

create or replace function public.giro_chiave_ok(p text) returns boolean language sql stable security definer set search_path to '' as
$$ select exists (select 1 from privato.chiave_giri where id = 1 and codice = p) $$;
revoke all on function public.giro_chiave_ok(text) from public, anon, authenticated;
grant execute on function public.giro_chiave_ok(text) to service_role;

create or replace function privato.giro(p_nome text, p_corpo jsonb default '{}'::jsonb) returns bigint language sql security definer set search_path to '' as
$$ select net.http_post(url := 'https://cwwmqujccwzmqougtedh.supabase.co/functions/v1/' || p_nome,
     headers := jsonb_build_object('Content-Type', 'application/json', 'x-eb-giro', (select codice from privato.chiave_giri where id = 1)), body := p_corpo) $$;
revoke all on function privato.giro(text, jsonb) from public, anon, authenticated;

-- gli otto giri dell'orologio: stessi orari di prima, con la chiave
select cron.alter_job(jobid, command := format('select privato.giro(%L, %L::jsonb)', case jobname when 'sentinella-sorveglianza' then 'sentinella' when 'allerte-veloce' then 'allerte' else jobname end,
         case jobname when 'allerte-veloce' then '{"veloce": true}' else '{}' end))
  from cron.job where jobname in ('email-abbonamento', 'sentinella-sorveglianza', 'allerte', 'registra-ore', 'allerte-veloce', 'allerte-mercato', 'coda-admin', 'opportunita');
