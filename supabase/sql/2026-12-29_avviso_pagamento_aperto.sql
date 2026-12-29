-- v9.687 (29/12/2026) AVVISO AL FONDATORE: un utente ha aperto il pagamento su PayPal.
-- GIA' APPLICATO al database il 29/12/2026 (migrazione "avviso_pagamento_aperto"). Questo file ne e' la copia.
-- PERCHE': dal 18/11 al 20/12 due utenti hanno aperto il pagamento piu' volte (4 e 2 tentativi) senza concluderlo e
--   nessuno se n'e' accorto. Ora, alla prima riga APPROVAL_PENDING di un utente nelle ultime 24 ore, parte un'email
--   al fondatore (stessa coda degli altri avvisi: privato.email_admin_coda) con numero utente, email, piano e ora.
-- REGOLE: mai per gli account fondatore; un solo avviso per utente ogni 24 ore; un errore qui NON blocca mai il pagamento.
-- PROVA (in una transazione annullata): primo tentativo +1 avviso; secondo tentativo dello stesso utente, fondatore e
--   abbonamento gia' attivo: nessun avviso in piu'.
create or replace function privato.avvisa_pagamento_aperto() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_num bigint; v_mail text; v_sempre boolean; v_altri int;
begin
  begin
    if new.stato is distinct from 'APPROVAL_PENDING' then return new; end if;
    select p.numero, coalesce(p.sempre_premium, false) into v_num, v_sempre from public.profili p where p.id = new.utente;
    if coalesce(v_sempre, false) then return new; end if;
    select count(*) into v_altri from privato.abbonamenti a
      where a.utente = new.utente and a.stato = 'APPROVAL_PENDING' and a.creato > now() - interval '24 hours' and a.id is distinct from new.id;
    if v_altri > 0 then return new; end if;
    select u.email into v_mail from auth.users u where u.id = new.utente;
    insert into privato.email_admin_coda (oggetto, testo) values (
      'EdgeValor: pagamento aperto, utente n. ' || coalesce(v_num::text, '?'),
      'Piano: ' || coalesce(new.piano, '?') || E'\n' ||
      'Email: ' || coalesce(v_mail, '?') || E'\n' ||
      'Quando: ' || to_char(now() at time zone 'Europe/Rome', 'DD/MM/YYYY HH24:MI') || E'\n\n' ||
      'Ha aperto il pagamento su PayPal. Se entro pochi minuti non arriva "Premium attivo", non lo ha concluso: conviene scrivergli di persona.');
  exception when others then
    raise warning 'avvisa_pagamento_aperto: %', sqlerrm;
  end;
  return new;
end $$;
revoke all on function privato.avvisa_pagamento_aperto() from public, anon, authenticated;
drop trigger if exists abbonamenti_avviso_aperto on privato.abbonamenti;
create trigger abbonamenti_avviso_aperto after insert on privato.abbonamenti
  for each row execute function privato.avvisa_pagamento_aperto();
