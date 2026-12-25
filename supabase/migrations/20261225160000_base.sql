-- Agenda visiva, fase 1: tabelle, permessi, inviti.
--
-- Regola di fondo: una persona vede un bambino solo se è in child_members.
-- Ogni tabella ha Row Level Security attiva e permessi (grant) espliciti:
-- ciò che non è concesso qui è vietato, anche chiamando direttamente l'API.
-- Le operazioni delicate (creare bambini, invitare, togliere persone,
-- eliminare) passano solo dalle funzioni in fondo al file.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- ---------------------------------------------------------------------------
-- Tabelle
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nome text not null default '' check (char_length(nome) <= 60),
  ruolo_base text not null default 'genitore' check (ruolo_base in ('terapista', 'genitore')),
  amministratore boolean not null default false,
  creato_il timestamptz not null default now()
);

create table public.children (
  id uuid primary key default gen_random_uuid(),
  sigla text not null check (char_length(btrim(sigla)) between 1 and 30),
  impostazioni jsonb not null default '{}'::jsonb,
  creato_da uuid references public.profiles (id) on delete set null,
  creato_il timestamptz not null default now()
);

create table public.child_members (
  child_id uuid not null references public.children (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  ruolo text not null check (ruolo in ('terapista', 'genitore')),
  creato_il timestamptz not null default now(),
  primary key (child_id, user_id)
);
create index child_members_user_idx on public.child_members (user_id);

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  child_id uuid references public.children (id) on delete cascade,
  ruolo text not null check (ruolo in ('terapista', 'genitore', 'amministratore')),
  token_hash text not null unique,
  scade_il timestamptz not null default now() + interval '7 days',
  usato_il timestamptz,
  creato_da uuid references public.profiles (id) on delete cascade,
  creato_il timestamptz not null default now(),
  -- L'invito del primo amministratore è l'unico senza bambino e senza autore.
  check ((ruolo = 'amministratore') = (child_id is null)),
  check ((ruolo = 'amministratore') = (creato_da is null))
);
create index invites_child_idx on public.invites (child_id);
create index invites_creato_da_idx on public.invites (creato_da);

create table public.password_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  token_hash text not null unique,
  scade_il timestamptz not null default now() + interval '24 hours',
  usato_il timestamptz,
  creato_da uuid references public.profiles (id) on delete set null,
  creato_il timestamptz not null default now()
);
create index password_links_user_idx on public.password_links (user_id);

-- Account Google collegati. "google_id" è l'identificativo stabile dato da Google:
-- l'email può cambiare o passare di mano, quello no.
create table public.google_accounts (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  google_id text not null unique,
  creato_il timestamptz not null default now()
);

-- Le chiavi (child_id, id) impediscono di mescolare dati di bambini diversi:
-- una voce del bambino A non può usare una foto del bambino B.
create table public.images (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children (id) on delete cascade,
  tipo text not null check (tipo in ('arasaac', 'foto')),
  arasaac_id integer,
  percorso_foto text,
  creato_il timestamptz not null default now(),
  unique (child_id, id),
  check (
    (tipo = 'arasaac' and arasaac_id is not null and percorso_foto is null)
    or (tipo = 'foto' and arasaac_id is null and percorso_foto is not null
        and starts_with(percorso_foto, child_id::text || '/'))
  )
);

create table public.vocabulary (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children (id) on delete cascade,
  parola text not null check (char_length(btrim(parola)) between 1 and 60),
  categoria text not null check (categoria in ('cosa', 'dove', 'chi')),
  image_id uuid,
  scelta_manuale boolean not null default false,
  creato_il timestamptz not null default now(),
  unique (child_id, id),
  foreign key (child_id, image_id) references public.images (child_id, id)
    on delete set null (image_id)
);
create unique index vocabulary_parola_idx
  on public.vocabulary (child_id, categoria, lower(btrim(parola)));
create index vocabulary_image_idx on public.vocabulary (child_id, image_id);

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children (id) on delete cascade,
  data date not null,
  inizio time,
  fine time,
  momento text check (momento in ('mattina', 'pomeriggio', 'sera')),
  ripeti_settimanale boolean not null default false,
  fino_al date,
  creato_da uuid default auth.uid() references public.profiles (id) on delete set null,
  creato_il timestamptz not null default now(),
  unique (child_id, id),
  check (fine is null or (inizio is not null and fine > inizio)),
  check (fino_al is null or (ripeti_settimanale and fino_al >= data))
);
create index activities_child_data_idx on public.activities (child_id, data);

create table public.activity_items (
  child_id uuid not null,
  activity_id uuid not null,
  vocabulary_id uuid not null,
  ordine smallint not null default 0,
  primary key (activity_id, vocabulary_id),
  foreign key (child_id, activity_id) references public.activities (child_id, id) on delete cascade,
  foreign key (child_id, vocabulary_id) references public.vocabulary (child_id, id) on delete cascade
);
create index activity_items_activity_idx on public.activity_items (child_id, activity_id);
create index activity_items_vocabulary_idx on public.activity_items (child_id, vocabulary_id);

create table public.activity_exceptions (
  child_id uuid not null,
  activity_id uuid not null,
  data date not null,
  tipo text not null check (tipo in ('saltata', 'modificata')),
  attivita_sostitutiva_id uuid,
  primary key (activity_id, data),
  check ((tipo = 'modificata') = (attivita_sostitutiva_id is not null)),
  foreign key (child_id, activity_id) references public.activities (child_id, id) on delete cascade,
  foreign key (child_id, attivita_sostitutiva_id) references public.activities (child_id, id) on delete cascade
);
create index activity_exceptions_activity_idx on public.activity_exceptions (child_id, activity_id);
create index activity_exceptions_sostitutiva_idx
  on public.activity_exceptions (child_id, attivita_sostitutiva_id);

-- ---------------------------------------------------------------------------
-- Domande sui permessi, usate dalle regole qui sotto
-- ---------------------------------------------------------------------------

create function private.e_membro(p_child uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.child_members m
    where m.child_id = p_child and m.user_id = (select auth.uid())
  );
$$;

create function private.e_terapista(p_child uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.child_members m
    where m.child_id = p_child and m.user_id = (select auth.uid()) and m.ruolo = 'terapista'
  );
$$;

create function private.e_amministratore() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p where p.id = (select auth.uid()) and p.amministratore
  );
$$;

create function private.condivide_bambino(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.child_members io
    join public.child_members altro on altro.child_id = io.child_id
    where io.user_id = (select auth.uid()) and altro.user_id = p_user
  );
$$;

-- Le foto stanno in "<id bambino>/<nome file>", senza altre cartelle.
create function private.membro_da_percorso(p_percorso text) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_percorso ~ '^[^/]+/[^/]+$' and exists (
    select 1 from public.child_members m
    where m.user_id = (select auth.uid()) and m.child_id::text = split_part(p_percorso, '/', 1)
  );
$$;

create function private.hash_token(p_token text) returns text
language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
$$;

revoke all on all functions in schema private from public;
grant execute on function
  private.e_membro(uuid), private.e_terapista(uuid), private.e_amministratore(),
  private.condivide_bambino(uuid), private.membro_da_percorso(text)
to authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security e permessi
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.children enable row level security;
alter table public.child_members enable row level security;
alter table public.invites enable row level security;
alter table public.password_links enable row level security;
alter table public.google_accounts enable row level security;
alter table public.images enable row level security;
alter table public.vocabulary enable row level security;
alter table public.activities enable row level security;
alter table public.activity_items enable row level security;
alter table public.activity_exceptions enable row level security;

-- Si parte da zero, qualunque sia l'impostazione predefinita del progetto.
revoke all on
  public.profiles, public.children, public.child_members, public.invites,
  public.password_links, public.google_accounts, public.images, public.vocabulary, public.activities,
  public.activity_items, public.activity_exceptions
from public, anon, authenticated;

-- Profili: ognuno cambia solo il proprio nome, mai ruolo o amministratore.
grant select, update (nome) on public.profiles to authenticated;
create policy "vedo me, chi condivide un bambino con me, tutti se amministro"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.condivide_bambino(id) or (select private.e_amministratore()));
create policy "cambio il mio nome"
  on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

grant select, update (sigla, impostazioni) on public.children to authenticated;
create policy "vedo i bambini a cui sono collegato"
  on public.children for select to authenticated using (private.e_membro(id));
create policy "il terapista modifica il bambino"
  on public.children for update to authenticated
  using (private.e_terapista(id)) with check (private.e_terapista(id));

grant select on public.child_members to authenticated;
create policy "vedo le persone dei miei bambini"
  on public.child_members for select to authenticated using (private.e_membro(child_id));

-- Il token_hash non è leggibile da nessuno.
grant select (id, child_id, ruolo, scade_il, usato_il, creato_da, creato_il)
  on public.invites to authenticated;
create policy "il terapista vede gli inviti"
  on public.invites for select to authenticated using (private.e_terapista(child_id));

-- password_links e google_accounts: nessun permesso, si usano solo dalle funzioni.

grant select, delete on public.images, public.vocabulary, public.activities,
  public.activity_items, public.activity_exceptions to authenticated;
grant insert (id, child_id, tipo, arasaac_id, percorso_foto),
  update (tipo, arasaac_id, percorso_foto) on public.images to authenticated;
grant insert (id, child_id, parola, categoria, image_id, scelta_manuale),
  update (parola, categoria, image_id, scelta_manuale) on public.vocabulary to authenticated;
grant insert (id, child_id, data, inizio, fine, momento, ripeti_settimanale, fino_al),
  update (data, inizio, fine, momento, ripeti_settimanale, fino_al) on public.activities to authenticated;
grant insert (child_id, activity_id, vocabulary_id, ordine),
  update (ordine) on public.activity_items to authenticated;
grant insert (child_id, activity_id, data, tipo, attivita_sostitutiva_id),
  update (tipo, attivita_sostitutiva_id) on public.activity_exceptions to authenticated;

create policy "solo i collegati" on public.images for all to authenticated
  using (private.e_membro(child_id)) with check (private.e_membro(child_id));
create policy "solo i collegati" on public.vocabulary for all to authenticated
  using (private.e_membro(child_id)) with check (private.e_membro(child_id));
create policy "solo i collegati" on public.activities for all to authenticated
  using (private.e_membro(child_id)) with check (private.e_membro(child_id));
create policy "solo i collegati" on public.activity_items for all to authenticated
  using (private.e_membro(child_id)) with check (private.e_membro(child_id));
create policy "solo i collegati" on public.activity_exceptions for all to authenticated
  using (private.e_membro(child_id)) with check (private.e_membro(child_id));

-- ---------------------------------------------------------------------------
-- Archivio foto: privato, solo JPEG fino a 2 MB
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('foto', 'foto', false, 2097152, array['image/jpeg'])
on conflict (id) do update set public = false,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "foto: vedo quelle dei miei bambini" on storage.objects for select to authenticated
  using (bucket_id = 'foto' and private.membro_da_percorso(name));
create policy "foto: aggiungo ai miei bambini" on storage.objects for insert to authenticated
  with check (bucket_id = 'foto' and private.membro_da_percorso(name));
create policy "foto: sostituisco quelle dei miei bambini" on storage.objects for update to authenticated
  using (bucket_id = 'foto' and private.membro_da_percorso(name))
  with check (bucket_id = 'foto' and private.membro_da_percorso(name));
create policy "foto: elimino quelle dei miei bambini" on storage.objects for delete to authenticated
  using (bucket_id = 'foto' and private.membro_da_percorso(name));

-- ---------------------------------------------------------------------------
-- Account
-- ---------------------------------------------------------------------------

-- Ogni nuovo account parte senza alcun potere: genitore, non amministratore.
create function private.crea_profilo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, nome)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'nome', ''), 60));
  return new;
end $$;
revoke all on function private.crea_profilo() from public;

create trigger crea_profilo after insert on auth.users
  for each row execute function private.crea_profilo();

-- Le registrazioni pubbliche sono chiuse qui, qualunque sia l'impostazione del
-- pannello: app_metadata lo può scrivere solo il server con la chiave segreta.
-- Il controllo è a fine transazione perché Supabase lo scrive subito dopo l'inserimento.
create function private.rifiuta_registrazioni() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from auth.users
    where id = new.id and raw_app_meta_data ->> 'creato_da_invito' is distinct from 'true'
  ) then
    raise exception 'registrazioni_chiuse';
  end if;
  return null;
end $$;
revoke all on function private.rifiuta_registrazioni() from public;

create constraint trigger rifiuta_registrazioni after insert on auth.users
  deferrable initially deferred
  for each row execute function private.rifiuta_registrazioni();

-- Crea l'invito per il primo account, terapista e amministratore. Si chiama solo
-- come proprietario del database: non è raggiungibile dall'app.
create function private.crea_invito_amministratore() returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_token text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  if exists (select 1 from public.profiles where amministratore) then
    raise exception 'Esiste già un amministratore.';
  end if;
  delete from public.invites where ruolo = 'amministratore';
  insert into public.invites (ruolo, token_hash) values ('amministratore', private.hash_token(v_token));
  return v_token;
end $$;
revoke all on function private.crea_invito_amministratore() from public;

-- ---------------------------------------------------------------------------
-- Operazioni usate dall'app
-- Gli errori previsti sono parole chiave, tradotte in frasi chiare dall'app.
-- ---------------------------------------------------------------------------

create function public.crea_bambino(p_sigla text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  if not exists (
    select 1 from public.profiles where id = auth.uid() and ruolo_base = 'terapista'
  ) then
    raise exception 'non_permesso';
  end if;
  insert into public.children (sigla, creato_da) values (btrim(p_sigla), auth.uid())
    returning id into v_id;
  insert into public.child_members (child_id, user_id, ruolo) values (v_id, auth.uid(), 'terapista');
  return v_id;
end $$;

-- Restituisce il token in chiaro una volta sola: nel database resta l'hash.
create function public.crea_invito(p_child uuid, p_ruolo text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_token text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  -- Blocca il bambino, così un terapista tolto in questo istante non lascia inviti.
  perform 1 from public.children where id = p_child for no key update;
  if not private.e_terapista(p_child) then
    raise exception 'non_permesso';
  end if;
  insert into public.invites (child_id, ruolo, token_hash, creato_da)
  values (p_child, p_ruolo, private.hash_token(v_token), auth.uid());
  return v_token;
end $$;

create function public.annulla_invito(p_invito uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.invites
  where id = p_invito and usato_il is null and private.e_terapista(child_id);
  if not found then
    raise exception 'invito_non_valido';
  end if;
end $$;

-- Collega chi ha fatto l'accesso al bambino dell'invito. Restituisce il bambino,
-- oppure null per l'invito del primo amministratore.
create function public.accetta_invito(p_token text) returns uuid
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

create function public.togli_persona(p_child uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.children where id = p_child for no key update;
  if not private.e_terapista(p_child) then
    raise exception 'non_permesso';
  end if;
  if not exists (
    select 1 from public.child_members
    where child_id = p_child and ruolo = 'terapista' and user_id <> p_user
  ) then
    raise exception 'ultimo_terapista';
  end if;
  delete from public.child_members where child_id = p_child and user_id = p_user;
  -- Altrimenti chi viene tolto potrebbe rientrare con un invito creato prima.
  delete from public.invites
    where child_id = p_child and creato_da = p_user and usato_il is null;
end $$;

-- Le foto si tolgono prima, dall'archivio: qui si rifiuta se ne resta qualcuna.
create function public.elimina_bambino(p_child uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.e_terapista(p_child) then
    raise exception 'non_permesso';
  end if;
  if exists (
    select 1 from storage.objects
    where bucket_id = 'foto' and split_part(name, '/', 1) = p_child::text
  ) then
    raise exception 'foto_presenti';
  end if;
  delete from public.children where id = p_child;
end $$;

create function public.elenco_utenti()
returns table (id uuid, nome text, email text, ruolo_base text, amministratore boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.e_amministratore() then
    raise exception 'non_permesso';
  end if;
  return query
    select p.id, p.nome, u.email::text, p.ruolo_base, p.amministratore
    from public.profiles p join auth.users u on u.id = p.id
    order by lower(p.nome), u.email;
end $$;

create function public.crea_link_password(p_user uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_token text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  if not private.e_amministratore() then
    raise exception 'non_permesso';
  end if;
  -- Vale solo l'ultimo link creato.
  delete from public.password_links where user_id = p_user and usato_il is null;
  insert into public.password_links (user_id, token_hash, creato_da)
  values (p_user, private.hash_token(v_token), auth.uid());
  return v_token;
end $$;

-- Con che cosa può entrare chi ha fatto l'accesso. Supabase dà una password casuale
-- a chi nasce da Google, quindi lo dice solo_google, scritto dal server.
create function public.modi_di_accesso() returns table (ha_password boolean, ha_google boolean)
language sql stable security definer set search_path = '' as $$
  select u.raw_app_meta_data ->> 'solo_google' is distinct from 'true',
         exists (select 1 from public.google_accounts g where g.user_id = u.id)
  from auth.users u where u.id = auth.uid();
$$;

-- Le funzioni seguenti sono solo per il server dell'app (chiave segreta).

create function public.leggi_invito(p_token text) returns text
language sql stable security definer set search_path = '' as $$
  select ruolo from public.invites
  where token_hash = private.hash_token(p_token) and usato_il is null and scade_il > now();
$$;

-- Consuma il link e chiude gli accessi già aperti. Null se il link non vale.
create function public.usa_link_password(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid;
begin
  update public.password_links set usato_il = now()
    where token_hash = private.hash_token(p_token) and usato_il is null and scade_il > now()
    returning user_id into v_user;
  if v_user is not null then
    delete from auth.sessions where user_id = v_user;
  end if;
  return v_user;
end $$;

-- Se il cambio di password non riesce, il link torna utilizzabile.
create function public.ripristina_link_password(p_token text) returns void
language sql security definer set search_path = '' as $$
  update public.password_links set usato_il = null
  where token_hash = private.hash_token(p_token);
$$;

-- L'account collegato a un'identità Google. Nessuna riga se non esiste.
create function public.utente_di_google(p_google_id text) returns table (user_id uuid, email text)
language sql stable security definer set search_path = '' as $$
  select u.id, u.email::text from public.google_accounts g join auth.users u on u.id = g.user_id
  where g.google_id = p_google_id;
$$;

-- Il server la chiama dopo che Google ha confermato l'identità.
create function public.collega_google(p_user uuid, p_google_id text) returns void
language sql security definer set search_path = '' as $$
  insert into public.google_accounts (user_id, google_id) values (p_user, p_google_id);
$$;

revoke all on function
  public.crea_bambino(text), public.crea_invito(uuid, text), public.annulla_invito(uuid),
  public.accetta_invito(text), public.togli_persona(uuid, uuid), public.elimina_bambino(uuid),
  public.elenco_utenti(), public.crea_link_password(uuid), public.modi_di_accesso(),
  public.utente_di_google(text), public.collega_google(uuid, text),
  public.leggi_invito(text), public.usa_link_password(text), public.ripristina_link_password(text)
from public, anon, authenticated, service_role;

grant execute on function
  public.crea_bambino(text), public.crea_invito(uuid, text), public.annulla_invito(uuid),
  public.accetta_invito(text), public.togli_persona(uuid, uuid), public.elimina_bambino(uuid),
  public.elenco_utenti(), public.crea_link_password(uuid), public.modi_di_accesso()
to authenticated;

grant execute on function
  public.utente_di_google(text), public.collega_google(uuid, text),
  public.leggi_invito(text), public.usa_link_password(text), public.ripristina_link_password(text)
to service_role;
