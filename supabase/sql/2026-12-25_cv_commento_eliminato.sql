-- v9.614 (Ya, 25/12/2026: "cancello il mio commento e dopo esce segnalato / nascosto")
-- Community di Potere d'acquisto. Finora "eliminato dall'autore" e "nascosto dalla moderazione" erano la stessa spunta
-- (nascosto): un commento cancellato dal suo autore finiva nella Moderazione, con il tasto "Rimetti".
-- Ora l'eliminazione dell'autore ha la sua spunta (eliminato) ed e' definitiva.
alter table public.cv_commenti add column if not exists eliminato boolean not null default false;

-- i commenti gia' eliminati dal loro autore (lo dice il registro) prendono la spunta
update public.cv_commenti k set eliminato = true
 where k.nascosto and exists(select 1 from privato.community_registro r
                             where r.commento = k.id and r.azione = 'elimina costo' and r.utente = k.utente);

create or replace function public.cv_commento_togli(p_commento bigint)
 returns json language plpgsql security definer set search_path to ''
as $function$
declare u uuid := auth.uid(); ad boolean := privato.e_admin(); c public.cv_commenti;
begin
  if u is null then return json_build_object('ok', false, 'errore', 'accesso'); end if;
  select * into c from public.cv_commenti where id = p_commento and not nascosto and (utente = u or ad);
  if not found then return json_build_object('ok', false, 'errore', 'assente'); end if;
  -- eliminato = lo ha tolto il suo autore (definitivo); tolto da un admin resta solo "nascosto" (si puo' rimettere)
  update public.cv_commenti set nascosto = true, eliminato = (c.utente = u) where id = c.id;
  insert into privato.community_registro(chi, azione, commento, utente, prima)
  values (u, case when c.utente = u then 'elimina costo' else 'elimina costo (admin)' end, c.id, c.utente, c.testo);
  return json_build_object('ok', true);
end $function$;

create or replace function public.cv_admin_lista()
 returns json language plpgsql stable security definer set search_path to ''
as $function$
begin
  if not privato.e_admin() then raise exception 'non autorizzato'; end if;
  -- in Moderazione: i commenti segnalati e quelli nascosti da un admin. Un commento eliminato dal suo autore
  -- compare solo se era stato segnalato (per poter ancora bloccare chi l'ha scritto), e porta eliminato=true.
  return coalesce((select json_agg(x order by x.creato desc) from (
    select k.id, k.paese, k.settimana, k.testo, k.creato, k.nascosto, k.eliminato, p.nick, p.bloccato,
      (select count(*) from public.cv_segnalazioni g where g.commento=k.id) segnalazioni
    from public.cv_commenti k join public.cv_profili p on p.utente=k.utente
    where (k.nascosto and not k.eliminato) or exists(select 1 from public.cv_segnalazioni g where g.commento=k.id)
    order by k.creato desc limit 100) x),'[]'::json);
end $function$;

create or replace function public.cv_admin_azione(p_commento bigint, p_azione text)
 returns json language plpgsql security definer set search_path to ''
as $function$
declare au uuid; el boolean;
begin
  if not privato.e_admin() then raise exception 'non autorizzato'; end if;
  select utente, eliminato into au, el from public.cv_commenti where id=p_commento;
  if au is null then return json_build_object('ok',false); end if;
  if p_azione='mostra' then
    -- un commento eliminato dal suo autore non si rimette: all'autore e' stato detto che non si recupera
    if el then return json_build_object('ok',false,'errore','eliminato'); end if;
    update public.cv_commenti set nascosto=false where id=p_commento; delete from public.cv_segnalazioni where commento=p_commento;
  elsif p_azione='nascondi' then update public.cv_commenti set nascosto=true where id=p_commento;
  elsif p_azione='blocca' then update public.cv_profili set bloccato=true where utente=au; update public.cv_commenti set nascosto=true where id=p_commento;
  elsif p_azione='sblocca' then update public.cv_profili set bloccato=false where utente=au;
  else return json_build_object('ok',false); end if;
  return json_build_object('ok',true);
end $function$;
