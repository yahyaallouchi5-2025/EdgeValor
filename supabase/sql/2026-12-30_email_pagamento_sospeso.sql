-- v9.691 (29/12/2026) EMAIL A CHI LASCIA IL PAGAMENTO A META'. Applicata il 31/12/2026 dopo il si' di Ya.
-- Va aggiunto dentro public.email_da_inviare4(), nella serie di "union all" della parte "c", subito prima di 'premio_invito'.
-- REGOLE: utente con un tentativo APPROVAL_PENDING negli ultimi 3 giorni, almeno 2 ore dopo l'ultimo tentativo; mai se ha
--   Premium o un abbonamento attivo; al massimo una ogni 30 giorni. Chiave anti-doppione: utente + tipo + ora dell'ultimo tentativo.
    union all
    select u.id, u.email, u.numero, 'pagamento_sospeso', ab.ult, u.rin, ab.piano, u.nom, null from u
     join lateral (select max(a.creato) as ult, (array_agg(a.piano order by a.creato desc))[1] as piano
                     from privato.abbonamenti a
                    where a.utente = u.id and a.stato = 'APPROVAL_PENDING' and a.creato > now() - interval '3 days') ab on ab.ult is not null
     where ab.ult < now() - interval '2 hours' and not u.rin and coalesce(u.premium_fino, '-infinity') < now()
       and not exists (select 1 from privato.email_inviate e where e.utente = u.id and e.tipo = 'pagamento_sospeso' and e.quando > now() - interval '30 days')
