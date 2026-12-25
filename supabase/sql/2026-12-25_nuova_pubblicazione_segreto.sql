-- v9.620 (analisi di sicurezza del 25/12/2026): la chiave di pubblicazione dei dati Premium si poteva chiedere senza
-- accesso, con un tetto di 40 richieste ogni 10 minuti: chiunque poteva esaurire il tetto e far uscire un giro del
-- sito senza dati Premium.
--
-- PASSO 1 (questo blocco): funzione nuova che chiede un segreto conosciuto solo dal giro del sito
--   (cot_radar/premium.py, segreto_pubblicazione: impronta del Secret ARCHIVIO_KEY). La prima richiesta registra
--   l'impronta del segreto; da li' in poi vale solo quello. La funzione vecchia resta attiva.
create table if not exists privato.pubblicazione_segreto (
  uno boolean primary key default true check (uno),      -- una riga sola
  impronta text not null,                                -- sha256 del segreto: il segreto vero non sta nel database
  creato timestamptz not null default now()
);
revoke all on privato.pubblicazione_segreto from anon, authenticated;
alter table privato.pubblicazioni add column if not exists via text;   -- 'segreto' = funzione nuova; vuoto = funzione vecchia

create or replace function public.nuova_pubblicazione(p_segreto text)
 returns json language plpgsql security definer set search_path to ''
as $function$
declare r privato.pubblicazioni; imp text; attesa text;
begin
  if p_segreto is null or length(p_segreto) < 32 then raise exception 'non autorizzato'; end if;
  imp := encode(extensions.digest(p_segreto, 'sha256'), 'hex');
  select impronta into attesa from privato.pubblicazione_segreto;
  if attesa is null then
    insert into privato.pubblicazione_segreto(impronta) values (imp) on conflict do nothing;
    select impronta into attesa from privato.pubblicazione_segreto;
  end if;
  if imp is distinct from attesa then raise exception 'non autorizzato'; end if;
  delete from privato.pubblicazioni where creata < now() - interval '21 days';
  insert into privato.pubblicazioni(via) values ('segreto') returning * into r;
  return json_build_object('id', r.id, 'k', encode(r.chiave, 'base64'));
end $function$;

-- PASSO 2 (da eseguire SOLO dopo aver visto in privato.pubblicazioni una riga recente con via = 'segreto', cioe' dopo
--   che un giro vero del sito ha usato la funzione nuova): la funzione vecchia non risponde piu' a chi non ha accesso.
-- revoke execute on function public.nuova_pubblicazione() from anon, authenticated, public;
