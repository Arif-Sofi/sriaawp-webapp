begin;

-- A marked document cannot be renamed, unmarked, or assigned a different path.
create or replace function public.guard_department_document_changes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if old.deleting_at is not null and new.deleting_at is distinct from old.deleting_at then
      raise exception 'A document marked for deletion cannot be unmarked or remarked.';
    end if;
    if old.deleting_at is not null and new.storage_path is distinct from old.storage_path then
      raise exception 'A document marked for deletion cannot change its storage path.';
    end if;
    if old.deleting_at is null and new.deleting_at is not null
      and (new.storage_path is distinct from old.storage_path or new.department_id is distinct from old.department_id) then
      raise exception 'Mark a document for deletion without changing its file or department.';
    end if;
    return new;
  end if;

  if exists (
    select 1 from storage.objects o
    where o.bucket_id = 'department-documents'
      and o.name = old.storage_path
  ) then
    raise exception 'Remove the stored PDF before deleting its document record.';
  end if;
  return old;
end;
$$;

revoke all on function public.guard_department_document_changes() from public, anon, authenticated;
drop trigger if exists guard_department_document_changes on public.department_documents;
create trigger guard_department_document_changes
before update or delete on public.department_documents
for each row execute function public.guard_department_document_changes();

drop policy if exists "Staff read department PDFs" on storage.objects;
create policy "Staff read active department PDFs" on storage.objects
  for select to authenticated using (
    bucket_id = 'department-documents'
    and exists (
      select 1 from public.users u
      where u.id = (select auth.uid()) and u.role in ('admin', 'teacher')
    )
    and (
      storage.allow_only_operation('storage.object.delete_many')
      or exists (
        select 1 from public.department_documents d
        where d.storage_path = storage.objects.name and d.deleting_at is null
      )
      or (
        owner_id = (select auth.uid())::text
        and not exists (
          select 1 from public.department_documents d where d.storage_path = storage.objects.name
        )
      )
    )
  );

commit;
