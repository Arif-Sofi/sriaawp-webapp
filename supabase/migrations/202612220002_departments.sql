-- Run once AFTER 202612220001_user_foundation.sql.
begin;

create table public.departments (
  id uuid primary key default gen_random_uuid(),
  name text not null
    check (name = btrim(name) and char_length(name) between 1 and 100),
  description text not null default '' check (char_length(description) <= 1000),
  created_at timestamptz not null default now()
);

create unique index departments_name_unique on public.departments (lower(name));
alter table public.departments enable row level security;

revoke all on table public.departments from anon, authenticated;
grant select, delete on table public.departments to authenticated;
grant insert (name, description), update (name, description)
  on table public.departments to authenticated;

create policy "Signed-in users read departments" on public.departments
  for select to authenticated using (true);

-- This lookup uses the caller's existing read-own-profile policy.
-- No security-definer function or user-controlled metadata is needed.
create policy "Admins create departments" on public.departments
  for insert to authenticated with check (
    exists (select 1 from public.users where id = (select auth.uid()) and role = 'admin')
  );

create policy "Admins edit departments" on public.departments
  for update to authenticated
  using (exists (select 1 from public.users where id = (select auth.uid()) and role = 'admin'))
  with check (exists (select 1 from public.users where id = (select auth.uid()) and role = 'admin'));

create policy "Admins delete departments" on public.departments
  for delete to authenticated
  using (exists (select 1 from public.users where id = (select auth.uid()) and role = 'admin'));

commit;
