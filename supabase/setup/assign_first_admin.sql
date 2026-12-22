-- Run in Supabase SQL Editor as the project owner, after the user foundation.
-- This changes only the confirmed account explicitly selected by the project owner.
begin;

do $$
declare affected integer;
begin
  update public.users as profile
  set role = 'admin'
  from auth.users as account
  where profile.id = account.id
    and lower(account.email) = lower('muhammadarifhakimi@graduate.utm.my')
    and account.email_confirmed_at is not null;

  get diagnostics affected = row_count;
  if affected <> 1 then
    raise exception 'Expected exactly one confirmed account for muhammadarifhakimi@graduate.utm.my. Check Authentication > Users before continuing.';
  end if;
end;
$$;

select account.email, profile.role
from public.users as profile
join auth.users as account on account.id = profile.id
where lower(account.email) = lower('muhammadarifhakimi@graduate.utm.my');

commit;
