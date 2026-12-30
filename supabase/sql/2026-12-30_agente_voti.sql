-- v9.700 (30/12/2026) AGENTE EDGEVALOR: i voti alle risposte (utile / da migliorare) e le segnalazioni che arrivano al fondatore.
-- PERCHE' (Ya, 30/12/2026): "l'utente puo' segnalare un feedback positivo o negativo... quello negativo e le segnalazioni mi
--   arrivano", per migliorare il servizio insieme in base ai feedback ricevuti.
-- COSA ARRIVA: solo quello che l'utente decide di inviare premendo il pollice: domanda, risposta, motivo, nota facoltativa.
--   MAI email, nome, numero utente: "chi" e' un'impronta che cambia ogni giorno (sale buttato via il giorno dopo) e serve solo a
--   limitare i voti a raffica. Email, IBAN e numeri lunghi scritti per sbaglio nella domanda si cancellano anche qui.
-- LEZIONI (Ya, 30/12/2026: "auto addestramento se l'utente lo segnala"): dopo un voto "non ha capito" l'utente puo' toccare quello che
--   intendeva (campo "giusto"). La lezione arriva a tutti SOLO dopo il click del fondatore nel Registro: nessuno puo' insegnare cose
--   sbagliate. Ai browser degli altri arriva solo l'elenco delle parole della domanda in ordine alfabetico, senza numeri, mai la frase.
-- FLUSSO: terminale (web/js/51_agente.js) -> rpc agente_voto -> privato.agente_voti -> se negativo, email al fondatore con la coda
--   gia' esistente (privato.email_admin_coda, al massimo 12 al giorno: le altre si leggono nel Registro, riquadro "Agente").
-- CONSERVAZIONE: i voti si cancellano dopo 12 mesi (restano solo le lezioni confermate: parole e argomento).
-- STATO: APPLICATO il 30/12/2026 alle 18:50 (migrazione "agente_voti"), voto positivo provato dal vivo. Prima, provato sul database vero il 30/12/2026
--   in una transazione annullata: voto positivo senza email, voto negativo con una email, email/carta/IBAN tolti dal testo, voto non
--   valido, domanda vuota, utente non collegato e utente normale nel riepilogo respinti, 41esimo voto del giorno respinto, 12 email al
--   massimo.
-- DEBUG: select * from privato.agente_voti order by id desc limit 20;
create table if not exists privato.agente_sale (
  giorno date primary key,
  sale text not null default gen_random_uuid()::text
);
create table if not exists privato.agente_voti (
  id bigint generated always as identity primary key,
  creato timestamptz not null default now(),
  voto smallint not null check (voto in (-1, 1)),
  motivo text check (motivo is null or motivo in ('capito', 'dato', 'incompleta', 'difficile', 'altro')),
  nota text check (char_length(nota) <= 400),
  domanda text not null check (char_length(domanda) between 1 and 400),
  risposta text check (char_length(risposta) <= 1500),
  argomento text check (char_length(argomento) <= 40),
  atto text check (char_length(atto) <= 40),
  oggetti text check (char_length(oggetti) <= 60),
  scheda text check (char_length(scheda) <= 30),
  lingua text not null default 'it' check (lingua in ('it', 'en')),
  versione text check (char_length(versione) <= 20),
  premium boolean,
  giusto text check (giusto ~ '^[a-z0-9_]{2,40}$'),
  giusto_nome text check (char_length(giusto_nome) <= 80),
  chiave text[] check (cardinality(chiave) <= 24),
  lezione boolean,                                       -- null = da decidere, true = insegnata a tutti, false = scartata
  chi text not null
);
create index if not exists agente_voti_chi on privato.agente_voti (chi);
alter table privato.agente_sale enable row level security;
alter table privato.agente_voti enable row level security;
revoke all on privato.agente_sale, privato.agente_voti from public, anon, authenticated;

-- toglie email, IBAN, numeri di carta e numeri lunghi da un testo
create or replace function privato.senza_riservati(t text, n int) returns text
language sql immutable set search_path = '' as $$
  select nullif(left(btrim(regexp_replace(regexp_replace(regexp_replace(coalesce(t, ''),
    '[[:alnum:]._%+-]+@[[:alnum:].-]+\.[[:alpha:]]{2,}', '***', 'g'),
    '\m[A-Za-z]{2}[0-9]{2}([ ]?[A-Za-z0-9]{4}){3,7}[A-Za-z0-9]{0,3}\M', '***', 'g'),
    '([0-9]{4}[ -]){3}[0-9]{2,4}|[0-9]{9,}', '***', 'g')), n), '')
$$;
revoke all on function privato.senza_riservati(text, int) from public, anon, authenticated;

create or replace function public.agente_voto(p_dati jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  u uuid := auth.uid();
  oggi date := (now() at time zone 'Europe/Rome')::date;
  v_sale text; v_chi text; v smallint; m text; d text; r text; n text; g text; k text[]; quanti int; vecchio bigint;
begin
  if u is null then raise exception 'accesso richiesto'; end if;
  if (p_dati->>'voto') not in ('1', '-1') then raise exception 'voto non valido'; end if;
  v := (p_dati->>'voto')::smallint;
  insert into privato.agente_sale (giorno) values (oggi) on conflict do nothing;
  delete from privato.agente_sale where giorno < oggi;
  delete from privato.agente_voti where creato < now() - interval '12 months' and lezione is not true;   -- i voti non si tengono piu' di un anno
  update privato.agente_voti set domanda = '-', risposta = null, nota = null, giusto_nome = null, oggetti = null, chi = '-'
    where creato < now() - interval '12 months' and lezione and chi <> '-';                              -- delle lezioni restano parole e argomento
  select sale into v_sale from privato.agente_sale where giorno = oggi;
  v_chi := md5(u::text || v_sale);
  perform pg_advisory_xact_lock(hashtextextended('agente_voto' || v_chi, 0));
  select count(*) into quanti from privato.agente_voti where chi = v_chi;
  if quanti >= 40 then return jsonb_build_object('ok', false, 'motivo', 'limite'); end if;
  d := privato.senza_riservati(p_dati->>'domanda', 400);
  if d is null then raise exception 'domanda mancante'; end if;
  r := privato.senza_riservati(p_dati->>'risposta', 1500);
  n := privato.senza_riservati(p_dati->>'nota', 400);
  g := case when (p_dati->>'giusto') ~ '^[a-z][a-z0-9_]{1,39}$' and p_dati->>'giusto' <> 'constructor' then p_dati->>'giusto' end;
  if g is not null then                                  -- l'utente ha detto cosa intendeva: si completa il voto appena dato
    begin
      select array_agg(distinct left(w, 30) order by left(w, 30)) into k
        from (select w from jsonb_array_elements_text(coalesce(nullif(p_dati->>'chiave', ''), '[]')::jsonb) w where w !~ '[0-9@]' limit 24) x;
    exception when others then k := null;
    end;
    select max(id) into vecchio from privato.agente_voti where chi = v_chi and voto = -1 and domanda = d and lezione is null;
    if vecchio is not null then
      update privato.agente_voti set giusto = g, giusto_nome = privato.senza_riservati(p_dati->>'giusto_nome', 80), chiave = k where id = vecchio;
      return jsonb_build_object('ok', true, 'completato', true);
    end if;
  end if;
  m := case when v = -1 and (p_dati->>'motivo') in ('capito', 'dato', 'incompleta', 'difficile', 'altro') then p_dati->>'motivo' end;
  insert into privato.agente_voti (voto, motivo, nota, domanda, risposta, argomento, atto, oggetti, scheda, lingua, versione, premium, giusto, giusto_nome, chiave, chi)
  values (v, m, n, d, r, left(p_dati->>'argomento', 40), left(p_dati->>'atto', 40), left(p_dati->>'oggetti', 60), left(p_dati->>'scheda', 30),
          case when p_dati->>'lingua' = 'en' then 'en' else 'it' end, left(p_dati->>'versione', 20), (p_dati->>'premium') = 'true', g, privato.senza_riservati(p_dati->>'giusto_nome', 80), k, v_chi);
  if v = -1 then
    begin
      perform pg_advisory_xact_lock(hashtextextended('agente_voto_email', 0));
      if (select count(*) from privato.agente_voti where chi = v_chi and voto = -1) <= 3 and (select count(*) from privato.email_admin_coda c where c.oggetto = 'Agente EdgeValor: risposta da migliorare'
            and c.creata > now() - interval '24 hours') < 12 then
        insert into privato.email_admin_coda (oggetto, testo) values ('Agente EdgeValor: risposta da migliorare',
          'Motivo: ' || case m when 'capito' then 'non ha capito la domanda' when 'dato' then 'un dato è sbagliato' when 'incompleta' then 'risposta incompleta'
            when 'difficile' then 'difficile da capire' else 'altro' end || E'\n' ||
          coalesce('Nota: ' || n || E'\n', '') ||
          E'\nDomanda: ' || d || E'\n\nRisposta:\n' || coalesce(r, '-') || E'\n\n' ||
          'Argomento capito: ' || coalesce(left(p_dati->>'argomento', 40), '-') || ' · scheda: ' || coalesce(left(p_dati->>'scheda', 30), '-') ||
          ' · lingua: ' || coalesce(left(p_dati->>'lingua', 2), 'it') || ' · piano: ' || case when p_dati->>'premium' = 'true' then 'Premium' else 'Basic' end ||
          E'\nQuando: ' || to_char(now() at time zone 'Europe/Rome', 'DD/MM/YYYY HH24:MI'));
      end if;
    exception when others then
      raise warning 'agente_voto, avviso al fondatore: %', sqlerrm;          -- il voto resta salvato anche se l'avviso non parte
    end;
  end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.agente_voto(jsonb) from public, anon;
grant execute on function public.agente_voto(jsonb) to authenticated;

-- riepilogo per il fondatore (Registro, riquadro "Agente"): conteggi di 30 giorni, argomenti peggiori, ultime segnalazioni
create or replace function public.admin_agente_voti() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not privato.e_admin() then raise exception 'non autorizzato'; end if;
  return jsonb_build_object(
    'su', (select count(*) from privato.agente_voti where voto = 1 and creato > now() - interval '30 days'),
    'giu', (select count(*) from privato.agente_voti where voto = -1 and creato > now() - interval '30 days'),
    'argomenti', coalesce((select jsonb_agg(jsonb_build_object('a', x.a, 'giu', x.g, 'su', x.s) order by x.g desc, x.s) from (
        select coalesce(argomento, '-') a, count(*) filter (where voto = -1) g, count(*) filter (where voto = 1) s
        from privato.agente_voti where creato > now() - interval '30 days' group by 1 having count(*) filter (where voto = -1) > 0
        order by 2 desc limit 8) x), '[]'::jsonb),
    'ultime', coalesce((select jsonb_agg(jsonb_build_object('id', y.id, 'quando', y.creato, 'motivo', y.motivo, 'nota', y.nota, 'domanda', y.domanda,
        'risposta', y.risposta, 'argomento', y.argomento, 'scheda', y.scheda, 'lingua', y.lingua, 'premium', y.premium, 'giusto', y.giusto,
        'giusto_nome', y.giusto_nome, 'chiave', y.chiave, 'lezione', y.lezione) order by y.id desc) from (
        select * from privato.agente_voti where voto = -1 order by id desc limit 40) y), '[]'::jsonb));
end $$;
revoke all on function public.admin_agente_voti() from public, anon;
grant execute on function public.admin_agente_voti() to authenticated;

-- un click del fondatore: la correzione diventa una lezione per tutti (true) oppure si scarta (false)
create or replace function public.admin_agente_lezione(p_voto bigint, p_ok boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not privato.e_admin() then raise exception 'non autorizzato'; end if;
  update privato.agente_voti set lezione = p_ok where id = p_voto and giusto is not null
    and (not p_ok or (select count(*) from unnest(chiave) w where w !~ '^x[a-z]x$') >= 2);
  if not found then raise exception 'lezione non trovata'; end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.admin_agente_lezione(bigint, boolean) from public, anon;
grant execute on function public.admin_agente_lezione(bigint, boolean) to authenticated;

-- le lezioni attive, lette dall'agente una volta al giorno: parole in ordine alfabetico -> argomento giusto. Nessuna frase, nessun utente.
create or replace function public.agente_lezioni() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('k', x.chiave, 'a', x.giusto) order by x.id desc), '[]'::jsonb)
  from (select id, chiave, giusto from privato.agente_voti where lezione and chiave is not null order by id desc limit 500) x
$$;
revoke all on function public.agente_lezioni() from public, anon;
grant execute on function public.agente_lezioni() to authenticated;
