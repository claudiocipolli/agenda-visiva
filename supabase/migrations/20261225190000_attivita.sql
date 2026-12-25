-- Fase 3: creare, modificare e togliere attività in un'operazione sola.
--
-- Le funzioni girano con i permessi di chi le chiama (security invoker): valgono le
-- stesse regole delle tabelle, quindi chi non è collegato al bambino non può nulla.

-- Cresce a ogni modifica: chi salva partendo da una versione vecchia viene avvisato.
alter table public.activities add column versione integer not null default 1;

create function private.nuova_versione() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.versione := old.versione + 1;
  return new;
end $$;
revoke all on function private.nuova_versione() from public;

create trigger nuova_versione before update on public.activities
  for each row execute function private.nuova_versione();

-- Quando una serie cambia giorno della settimana, le date saltate si spostano con lei.
grant update (data) on public.activity_exceptions to authenticated;

-- Collega le parole all'attività, aggiungendo al vocabolario quelle nuove, senza immagine.
create function private.scrivi_voci(p_child uuid, p_attivita uuid, p_voci jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v record;
  v_voce uuid;
begin
  if coalesce(jsonb_array_length(p_voci), 0) = 0 then
    raise exception 'attivita_vuota';
  end if;
  for v in
    select btrim(regexp_replace(e.voce ->> 'parola', '\s+', ' ', 'g')) as parola,
           e.voce ->> 'categoria' as categoria, e.ordine
    from jsonb_array_elements(p_voci) with ordinality as e (voce, ordine)
  loop
    insert into public.vocabulary (child_id, parola, categoria)
      values (p_child, v.parola, v.categoria)
      on conflict (child_id, categoria, lower(btrim(parola))) do nothing;
    select id into strict v_voce from public.vocabulary
      where child_id = p_child and categoria = v.categoria and lower(btrim(parola)) = lower(v.parola);
    insert into public.activity_items (child_id, activity_id, vocabulary_id, ordine)
      values (p_child, p_attivita, v_voce, v.ordine)
      on conflict (activity_id, vocabulary_id) do nothing;
  end loop;
end $$;

create function private.scrivi_attivita(p_child uuid, p_dati jsonb) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid := gen_random_uuid();
begin
  insert into public.activities (id, child_id, data, inizio, fine, momento, ripeti_settimanale, fino_al)
  values (v_id, p_child, (p_dati ->> 'data')::date, (p_dati ->> 'inizio')::time, (p_dati ->> 'fine')::time,
          p_dati ->> 'momento', (p_dati ->> 'ripeti')::boolean, (p_dati ->> 'fino_al')::date);
  perform private.scrivi_voci(p_child, v_id, p_dati -> 'voci');
  return v_id;
end $$;

-- Una o più attività insieme: o si salvano tutte o nessuna.
create function public.crea_attivita(p_child uuid, p_attivita jsonb) returns uuid[]
language plpgsql security invoker set search_path = '' as $$
declare
  v_dati jsonb;
  v_ids uuid[] := '{}';
begin
  for v_dati in select * from jsonb_array_elements(p_attivita) loop
    v_ids := v_ids || private.scrivi_attivita(p_child, v_dati);
  end loop;
  return v_ids;
end $$;

-- Con p_solo_data cambia quella sola data di una serie: nasce un'attività sostitutiva.
create function public.modifica_attivita(
  p_child uuid, p_attivita uuid, p_versione integer, p_dati jsonb, p_solo_data date default null
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v public.activities;
  v_id uuid;
  v_data date := (p_dati ->> 'data')::date;
  v_ripeti boolean := (p_dati ->> 'ripeti')::boolean;
  v_fino_al date := (p_dati ->> 'fino_al')::date;
  v_spostamento integer;
begin
  select * into v from public.activities where child_id = p_child and id = p_attivita for update;
  if not found then
    raise exception 'attivita_non_trovata';
  end if;
  if v.versione <> p_versione then
    raise exception 'modificata_da_altri';
  end if;

  if p_solo_data is not null then
    if exists (select 1 from public.activity_exceptions where activity_id = p_attivita and data = p_solo_data) then
      raise exception 'modificata_da_altri';
    end if;
    if not v.ripeti_settimanale or p_solo_data < v.data or p_solo_data > coalesce(v.fino_al, p_solo_data)
       or (p_solo_data - v.data) % 7 <> 0 then
      raise exception 'attivita_non_trovata';
    end if;
    v_id := private.scrivi_attivita(p_child, p_dati || '{"ripeti": false, "fino_al": null}');
    insert into public.activity_exceptions (child_id, activity_id, data, tipo, attivita_sostitutiva_id)
      values (p_child, p_attivita, p_solo_data, 'modificata', v_id);
    return v_id;
  end if;

  update public.activities set
    data = v_data, inizio = (p_dati ->> 'inizio')::time, fine = (p_dati ->> 'fine')::time,
    momento = p_dati ->> 'momento', ripeti_settimanale = v_ripeti, fino_al = v_fino_al
  where id = p_attivita;
  delete from public.activity_items where activity_id = p_attivita;
  perform private.scrivi_voci(p_child, p_attivita, p_dati -> 'voci');

  v_spostamento := extract(isodow from v_data) - extract(isodow from v.data);
  if v_spostamento <> 0 then
    update public.activity_exceptions set data = data + v_spostamento where activity_id = p_attivita;
  end if;
  -- Le date cambiate a mano che la serie non comprende più spariscono con lei.
  delete from public.activities where id in (
    select attivita_sostitutiva_id from public.activity_exceptions
    where activity_id = p_attivita and (not v_ripeti or data < v_data or data > v_fino_al)
  );
  delete from public.activity_exceptions
    where activity_id = p_attivita and (not v_ripeti or data < v_data or data > v_fino_al);
  return p_attivita;
end $$;

-- Con p_solo_data salta quella sola data; altrimenti elimina l'attività e le sue date modificate.
create function public.elimina_attivita(
  p_child uuid, p_attivita uuid, p_versione integer, p_solo_data date default null
) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v_versione integer;
begin
  select versione into v_versione from public.activities
    where child_id = p_child and id = p_attivita for update;
  if not found then
    raise exception 'attivita_non_trovata';
  end if;
  if v_versione <> p_versione then
    raise exception 'modificata_da_altri';
  end if;

  if p_solo_data is not null then
    if exists (select 1 from public.activity_exceptions where activity_id = p_attivita and data = p_solo_data) then
      raise exception 'modificata_da_altri';
    end if;
    insert into public.activity_exceptions (child_id, activity_id, data, tipo)
      values (p_child, p_attivita, p_solo_data, 'saltata');
    return;
  end if;

  -- Se era la versione modificata di una data, quella data resta saltata: non torna l'originale.
  update public.activity_exceptions set tipo = 'saltata', attivita_sostitutiva_id = null
    where attivita_sostitutiva_id = p_attivita;
  delete from public.activities where id in (
    select attivita_sostitutiva_id from public.activity_exceptions where activity_id = p_attivita
  );
  delete from public.activities where id = p_attivita;
end $$;

revoke all on function
  private.scrivi_voci(uuid, uuid, jsonb), private.scrivi_attivita(uuid, jsonb),
  public.crea_attivita(uuid, jsonb), public.modifica_attivita(uuid, uuid, integer, jsonb, date),
  public.elimina_attivita(uuid, uuid, integer, date)
from public, anon, authenticated, service_role;
grant execute on function
  private.scrivi_voci(uuid, uuid, jsonb), private.scrivi_attivita(uuid, jsonb),
  public.crea_attivita(uuid, jsonb), public.modifica_attivita(uuid, uuid, integer, jsonb, date),
  public.elimina_attivita(uuid, uuid, integer, date)
to authenticated;
