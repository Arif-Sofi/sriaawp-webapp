-- Run in Supabase SQL Editor AFTER creating at least two accounts.
-- Tests real database grants and RLS under authenticated/anon roles.
-- All profile edits are rolled back. No permanent data is changed.
begin;

do $$
declare
  accounts uuid[];
begin
  select array_agg(id order by created_at, id) into accounts from public.users;
  if coalesce(array_length(accounts, 1), 0) < 2 then
    raise exception 'Create two accounts through /login before running this check.';
  end if;
  perform set_config('checkpoint.user_a', accounts[1]::text, true);
  perform set_config('checkpoint.user_b', accounts[2]::text, true);
end;
$$;

set local role authenticated;
select set_config('request.jwt.claim.sub', current_setting('checkpoint.user_a'), true);
select set_config('request.jwt.claims', json_build_object('sub', current_setting('checkpoint.user_a'), 'role', 'authenticated')::text, true);

do $$
declare affected integer;
begin
  if (select count(*) from public.users) <> 1 then
    raise exception 'FAIL: Account A must see exactly its own profile.';
  end if;
  if not exists (select 1 from public.users where id = auth.uid()) then
    raise exception 'FAIL: Account A cannot see its own profile.';
  end if;
  update public.users set name = 'Temporary access test' where id = auth.uid();
  get diagnostics affected = row_count;
  if affected <> 1 then raise exception 'FAIL: Own profile update was blocked.'; end if;

  update public.users set name = 'Must not change' where id = current_setting('checkpoint.user_b')::uuid;
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'FAIL: Account A edited Account B.'; end if;

  begin
    update public.users set role = 'admin' where id = auth.uid();
    raise exception 'FAIL: Account A was allowed to change its role.';
  exception when insufficient_privilege then null;
  end;

  begin
    delete from public.users where id = auth.uid();
    raise exception 'FAIL: Account A was allowed to delete its profile.';
  exception when insufficient_privilege then null;
  end;
end;
$$;

select set_config('request.jwt.claim.sub', current_setting('checkpoint.user_b'), true);
select set_config('request.jwt.claims', json_build_object('sub', current_setting('checkpoint.user_b'), 'role', 'authenticated')::text, true);

do $$
declare affected integer;
begin
  if (select count(*) from public.users) <> 1
    or not exists (select 1 from public.users where id = auth.uid()) then
    raise exception 'FAIL: Account B must see exactly its own profile.';
  end if;
  update public.users set phone = 'Test only' where id = current_setting('checkpoint.user_a')::uuid;
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'FAIL: Account B edited Account A.'; end if;
end;
$$;

reset role;
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '{}', true);
do $$
begin
  begin
    perform id from public.users;
    raise exception 'FAIL: A signed-out visitor can read profiles.';
  exception when insufficient_privilege then null;
  end;
end;
$$;

reset role;
select 'PASS: Both accounts are isolated, own edits work, role changes and anonymous reads are blocked. Test edits are rolled back.' as result;
rollback;
