-- Tables pour les candidatures bêta-testeurs (/inscription -> /admin)
create table if not exists public.tester_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tester_applications (
  user_id uuid primary key references auth.users(id) on delete cascade,
  experience text,
  motivation text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.tester_profiles enable row level security;
alter table public.tester_applications enable row level security;

-- Politiques RLS sur tester_profiles
drop policy if exists "users read own tester profile" on public.tester_profiles;
create policy "users read own tester profile"
on public.tester_profiles for select to authenticated
using (
  id = (select auth.uid())
  or lower(coalesce((select auth.jwt()) ->> 'email', '')) = 'bdewev18@gmail.com'
);

drop policy if exists "users insert own tester profile" on public.tester_profiles;
create policy "users insert own tester profile"
on public.tester_profiles for insert to authenticated
with check (
  id = (select auth.uid())
  or lower(coalesce((select auth.jwt()) ->> 'email', '')) = 'bdewev18@gmail.com'
);

drop policy if exists "users update own tester profile" on public.tester_profiles;
create policy "users update own tester profile"
on public.tester_profiles for update to authenticated
using (
  id = (select auth.uid())
  or lower(coalesce((select auth.jwt()) ->> 'email', '')) = 'bdewev18@gmail.com'
)
with check (
  id = (select auth.uid())
  or lower(coalesce((select auth.jwt()) ->> 'email', '')) = 'bdewev18@gmail.com'
);

drop policy if exists "admin deletes tester profiles" on public.tester_profiles;
create policy "admin deletes tester profiles"
on public.tester_profiles for delete to authenticated
using (lower(coalesce((select auth.jwt()) ->> 'email', '')) = 'bdewev18@gmail.com');

-- Politiques RLS sur tester_applications
drop policy if exists "users read own tester application" on public.tester_applications;
create policy "users read own tester application"
on public.tester_applications for select to authenticated
using (
  user_id = (select auth.uid())
  or lower(coalesce((select auth.jwt()) ->> 'email', '')) = 'bdewev18@gmail.com'
);

drop policy if exists "users insert own tester application" on public.tester_applications;
create policy "users insert own tester application"
on public.tester_applications for insert to authenticated
with check (
  user_id = (select auth.uid())
  or lower(coalesce((select auth.jwt()) ->> 'email', '')) = 'bdewev18@gmail.com'
);

drop policy if exists "users update own tester application" on public.tester_applications;
create policy "users update own tester application"
on public.tester_applications for update to authenticated
using (
  user_id = (select auth.uid())
  or lower(coalesce((select auth.jwt()) ->> 'email', '')) = 'bdewev18@gmail.com'
)
with check (
  user_id = (select auth.uid())
  or lower(coalesce((select auth.jwt()) ->> 'email', '')) = 'bdewev18@gmail.com'
);

drop policy if exists "admin deletes tester applications" on public.tester_applications;
create policy "admin deletes tester applications"
on public.tester_applications for delete to authenticated
using (lower(coalesce((select auth.jwt()) ->> 'email', '')) = 'bdewev18@gmail.com');

grant select, insert, update, delete on public.tester_profiles to authenticated;
grant select, insert, update, delete on public.tester_applications to authenticated;

notify pgrst, 'reload schema';
