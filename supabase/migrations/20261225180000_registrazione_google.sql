-- Registrazione aperta ai terapisti dalla pagina /registrati, uguale per tutti.
-- Solo con Google: l'email è già verificata e l'app non deve inviare messaggi.
-- Chi si registra è un terapista senza bambini, mai amministratore.
-- Le registrazioni dirette a Supabase restano chiuse.

create or replace function private.rifiuta_registrazioni() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from auth.users
    where id = new.id
      and raw_app_meta_data ->> 'creato_da_invito' is distinct from 'true'
      and raw_app_meta_data ->> 'registrato_con_google' is distinct from 'true'
  ) then
    raise exception 'registrazioni_chiuse';
  end if;
  return null;
end $$;

-- Il server la chiama per un account appena creato, dopo che Google ha confermato l'identità.
create function public.registra_terapista(p_user uuid, p_google_id text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.google_accounts (user_id, google_id) values (p_user, p_google_id);
  update public.profiles set ruolo_base = 'terapista' where id = p_user;
end $$;
revoke all on function public.registra_terapista(uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.registra_terapista(uuid, text) to service_role;
