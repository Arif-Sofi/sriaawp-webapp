-- Run AFTER assigning your admin and creating the departments table.
-- Requires one admin and one non-admin account. All test edits are rolled back.
begin;

do $$
declare admin_id uuid; reader_id uuid;
begin
  select id into admin_id from public.users where role = 'admin' order by created_at limit 1;
  select id into reader_id from public.users where role <> 'admin' order by created_at limit 1;
  if admin_id is null or reader_id is null then
    raise exception 'This test needs one admin and one non-admin account.';
  end if;
  perform set_config('checkpoint.admin_id', admin_id::text, true);
  perform set_config('checkpoint.reader_id', reader_id::text, true);
  perform set_config('checkpoint.department_name', 'Test department ' || gen_random_uuid()::text, true);
end;
$$;

set local role authenticated;
select set_config('request.jwt.claim.sub', current_setting('checkpoint.admin_id'), true);
select set_config('request.jwt.claims', json_build_object('sub', current_setting('checkpoint.admin_id'), 'role', 'authenticated')::text, true);

do $$
declare department_id uuid; affected integer;
begin
  insert into public.departments (name, description)
  values (current_setting('checkpoint.department_name'), 'Temporary test record') returning id into department_id;
  perform set_config('checkpoint.department_id', department_id::text, true);

  update public.departments set description = 'Admin edit succeeded' where id = department_id;
  get diagnostics affected = row_count;
  if affected <> 1 then raise exception 'FAIL: Admin cannot edit departments.'; end if;

  begin
    insert into public.departments (name) values (upper(current_setting('checkpoint.department_name')));
    raise exception 'FAIL: Case-insensitive duplicate name accepted.';
  exception when unique_violation then null;
  end;

  begin
    insert into public.departments (name) values ('   ');
    raise exception 'FAIL: Blank department name accepted.';
  exception when check_violation then null;
  end;
end;
$$;

select set_config('request.jwt.claim.sub', current_setting('checkpoint.reader_id'), true);
select set_config('request.jwt.claims', json_build_object('sub', current_setting('checkpoint.reader_id'), 'role', 'authenticated')::text, true);

do $$
declare affected integer;
begin
  if not exists (select 1 from public.departments where id = current_setting('checkpoint.department_id')::uuid) then
    raise exception 'FAIL: Non-admin cannot view departments.';
  end if;

  begin
    insert into public.departments (name) values ('Unauthorized ' || gen_random_uuid()::text);
    raise exception 'FAIL: Non-admin created a department.';
  exception when insufficient_privilege then null;
  end;

  update public.departments set description = 'Unauthorized edit' where id = current_setting('checkpoint.department_id')::uuid;
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'FAIL: Non-admin edited a department.'; end if;

  delete from public.departments where id = current_setting('checkpoint.department_id')::uuid;
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'FAIL: Non-admin deleted a department.'; end if;

  begin
    update public.users set role = 'admin' where id = auth.uid();
    raise exception 'FAIL: Non-admin promoted their own account.';
  exception when insufficient_privilege then null;
  end;
end;
$$;

select set_config('request.jwt.claim.sub', current_setting('checkpoint.admin_id'), true);
select set_config('request.jwt.claims', json_build_object('sub', current_setting('checkpoint.admin_id'), 'role', 'authenticated')::text, true);

do $$
declare affected integer;
begin
  if not exists (select 1 from public.departments
    where id = current_setting('checkpoint.department_id')::uuid and description = 'Admin edit succeeded') then
    raise exception 'FAIL: Department was changed by a non-admin.';
  end if;
  delete from public.departments where id = current_setting('checkpoint.department_id')::uuid;
  get diagnostics affected = row_count;
  if affected <> 1 then raise exception 'FAIL: Admin cannot delete departments.'; end if;
end;
$$;

reset role;
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '{}', true);
do $$
begin
  begin
    perform id from public.departments;
    raise exception 'FAIL: Signed-out visitor can read departments.';
  exception when insufficient_privilege then null;
  end;
end;
$$;
reset role;

select 'PASS: Admin CRUD works; non-admins can read but cannot write or promote themselves; anonymous reads, duplicates, and blank names are blocked. Test edits are rolled back.' as result;
rollback;
