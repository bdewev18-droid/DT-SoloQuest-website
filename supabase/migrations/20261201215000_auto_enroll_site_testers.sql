-- Auto-inscription immédiate dans site_testers dès la validation du formulaire /inscription :
-- 1) Active tout de suite l'accès à l'Espace Testeur (/espace-testeur) pour signaler les bugs sur le site
-- 2) Conserve le statut 'pending' dans tester_profiles tant que l'admin n'a pas envoyé l'invitation Google Play Store
create or replace function public.register_beta_tester(
  p_display_name text default null,
  p_experience text default null,
  p_motivation text default null
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text := lower(trim(coalesce(auth.jwt() ->> 'email', '')));
  v_is_anon boolean := coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false);
  v_jwt_name text := coalesce(
    auth.jwt() -> 'user_metadata' ->> 'full_name',
    auth.jwt() -> 'user_metadata' ->> 'name'
  );
  v_clean_name text := nullif(trim(coalesce(p_display_name, '')), '');
begin
  if v_uid is null or v_email = '' or v_is_anon then
    return false;
  end if;

  update public.site_testers
  set user_id = null
  where user_id = v_uid and email <> v_email;

  insert into public.site_testers (email, user_id, display_name, status, added_by, last_login_at)
  values (
    v_email,
    v_uid,
    coalesce(v_clean_name, v_jwt_name),
    'active',
    'inscription-site',
    now()
  )
  on conflict (email) do update
  set user_id = v_uid,
      display_name = coalesce(v_clean_name, public.site_testers.display_name, v_jwt_name),
      status = case
        when public.site_testers.status = 'disabled' then 'disabled'
        else 'active'
      end,
      last_login_at = now();

  insert into public.tester_profiles (id, email, display_name, status, updated_at)
  values (
    v_uid,
    v_email,
    coalesce(v_clean_name, v_jwt_name),
    'pending',
    now()
  )
  on conflict (id) do update
  set email = v_email,
      display_name = coalesce(v_clean_name, public.tester_profiles.display_name),
      status = case
        when public.tester_profiles.status = 'approved' then 'approved'
        else 'pending'
      end,
      updated_at = now();

  insert into public.tester_applications (user_id, experience, motivation, updated_at)
  values (
    v_uid,
    nullif(trim(coalesce(p_experience, '')), ''),
    nullif(trim(coalesce(p_motivation, '')), ''),
    now()
  )
  on conflict (user_id) do update
  set experience = coalesce(excluded.experience, public.tester_applications.experience),
      motivation = coalesce(excluded.motivation, public.tester_applications.motivation),
      updated_at = now();

  return true;
end;
$$;

revoke all on function public.register_beta_tester(text, text, text) from public;
revoke all on function public.register_beta_tester(text, text, text) from anon;
grant execute on function public.register_beta_tester(text, text, text) to authenticated;

-- Synchronise aussi dans site_testers les éventuelles candidatures déjà présentes dans tester_profiles
insert into public.site_testers (email, user_id, display_name, status, added_by, last_login_at)
select
  lower(trim(tp.email)),
  tp.id,
  tp.display_name,
  'active',
  case when tp.status = 'approved' then 'bdewev18@gmail.com' else 'inscription-site' end,
  now()
from public.tester_profiles tp
where trim(coalesce(tp.email, '')) <> ''
on conflict (email) do update
set user_id = coalesce(public.site_testers.user_id, excluded.user_id),
    display_name = coalesce(public.site_testers.display_name, excluded.display_name);

notify pgrst, 'reload schema';
