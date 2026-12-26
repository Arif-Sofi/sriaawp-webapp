-- Run once on your new Supabase project, before signing up through the app.
-- This deliberately fails if public.users already exists: do not overwrite a different schema.
begin;

create table public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '' check (char_length(name) <= 120),
  phone text not null default '' check (char_length(phone) <= 30),
  role text not null default 'student'
    check (role in ('student', 'parent', 'teacher', 'admin')),
  created_at timestamptz not null default now()
);

alter table public.users enable row level security;

-- RLS controls rows; column grants separately prevent users promoting themselves.
revoke all on table public.users from anon, authenticated;
grant select on table public.users to authenticated;
grant update (name, phone) on table public.users to authenticated;

create policy "Read own profile" on public.users
  for select to authenticated using ((select auth.uid()) = id);

create policy "Edit own profile" on public.users
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create function public.create_school_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.users (id, name, phone, role)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'name', ''), 120),
    left(coalesce(new.raw_user_meta_data ->> 'phone', ''), 30),
    'student'
  );
  return new;
end;
$$;

revoke all on function public.create_school_profile() from public, anon, authenticated;

create trigger on_auth_user_created_school_profile
  after insert on auth.users
  for each row execute function public.create_school_profile();

-- Also support accounts created in the Auth dashboard before this migration.
insert into public.users (id, name, phone)
select id,
  left(coalesce(raw_user_meta_data ->> 'name', ''), 120),
  left(coalesce(raw_user_meta_data ->> 'phone', ''), 30)
from auth.users;

commit;
