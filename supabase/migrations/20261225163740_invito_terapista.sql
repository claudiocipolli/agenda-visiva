-- Invito per un terapista senza alcun bambino: lo crea solo l'amministratore.
-- Chi lo accetta ha un account indipendente, aggiunge i propri bambini e invita
-- lui i genitori. L'amministratore non vede quei bambini.

alter table public.invites drop constraint invites_check;
alter table public.invites add constraint invites_bambino_check check (
  case ruolo
    when 'amministratore' then child_id is null
    when 'genitore' then child_id is not null
    else true
  end
);

create policy "l'amministratore vede gli inviti senza bambino"
  on public.invites for select to authenticated
  using (child_id is null and (select private.e_amministratore()));

create function public.crea_invito_terapista() returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_token text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  if not private.e_amministratore() then
    raise exception 'non_permesso';
  end if;
  insert into public.invites (ruolo, token_hash, creato_da)
  values ('terapista', private.hash_token(v_token), auth.uid());
  return v_token;
end $$;
revoke all on function public.crea_invito_terapista() from public, anon, authenticated, service_role;
grant execute on function public.crea_invito_terapista() to authenticated;

create or replace function public.annulla_invito(p_invito uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.invites
  where id = p_invito and usato_il is null and (
    private.e_terapista(child_id)
    or (child_id is null and ruolo = 'terapista' and private.e_amministratore())
  );
  if not found then
    raise exception 'invito_non_valido';
  end if;
end $$;

-- Restituisce il bambino, oppure null per gli inviti senza bambino.
create or replace function public.accetta_invito(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_invito public.invites;
  v_ruolo text;
begin
  if auth.uid() is null then
    raise exception 'non_permesso';
  end if;
  select * into v_invito from public.invites
    where token_hash = private.hash_token(p_token) for update;
  if not found or v_invito.usato_il is not null or v_invito.scade_il <= now() then
    raise exception 'invito_non_valido';
  end if;

  if v_invito.ruolo = 'amministratore' then
    if exists (select 1 from public.profiles where amministratore) then
      raise exception 'invito_non_valido';
    end if;
    update public.profiles set ruolo_base = 'terapista', amministratore = true where id = auth.uid();
    update public.invites set usato_il = now() where id = v_invito.id;
    return null;
  end if;

  if v_invito.child_id is null then
    -- Chi è già terapista non consuma l'invito, per esempio l'amministratore che apre il proprio link.
    update public.profiles set ruolo_base = 'terapista'
      where id = auth.uid() and ruolo_base <> 'terapista';
    if not found then
      raise exception 'gia_terapista';
    end if;
    update public.invites set usato_il = now() where id = v_invito.id;
    return null;
  end if;

  select ruolo into v_ruolo from public.child_members
    where child_id = v_invito.child_id and user_id = auth.uid();
  -- Chi è già collegato non consuma l'invito, a meno che passi da genitore a terapista.
  if v_ruolo = 'terapista' or v_ruolo = v_invito.ruolo then
    raise exception 'gia_collegato';
  end if;

  insert into public.child_members (child_id, user_id, ruolo)
  values (v_invito.child_id, auth.uid(), v_invito.ruolo)
  on conflict (child_id, user_id) do update set ruolo = excluded.ruolo;
  if v_invito.ruolo = 'terapista' then
    update public.profiles set ruolo_base = 'terapista' where id = auth.uid();
  end if;
  update public.invites set usato_il = now() where id = v_invito.id;
  return v_invito.child_id;
end $$;

create or replace function public.leggi_invito(p_token text) returns text
language sql stable security definer set search_path = '' as $$
  select case when ruolo = 'terapista' and child_id is null then 'terapista_indipendente' else ruolo end
  from public.invites
  where token_hash = private.hash_token(p_token) and usato_il is null and scade_il > now();
$$;
