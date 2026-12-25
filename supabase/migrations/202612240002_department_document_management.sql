begin;

alter table public.department_documents
  add column if not exists deleting_at timestamptz;

-- Only staff may change a display name or mark a document for cleanup.
revoke insert on public.department_documents from authenticated;
grant insert (department_id, storage_path, file_name, uploaded_by, file_size)
  on public.department_documents to authenticated;
grant update (file_name, deleting_at) on public.department_documents to authenticated;
grant delete on public.department_documents to authenticated;

create policy "Staff rename or mark department documents" on public.department_documents
  for update to authenticated using (
    exists (select 1 from public.users where id = (select auth.uid()) and role in ('admin', 'teacher'))
  ) with check (
    exists (select 1 from public.users where id = (select auth.uid()) and role in ('admin', 'teacher'))
    and file_name ~* '^.+\.pdf$'
    and char_length(file_name) <= 255
  );

create policy "Staff remove marked department documents" on public.department_documents
  for delete to authenticated using (
    deleting_at is not null
    and exists (select 1 from public.users where id = (select auth.uid()) and role in ('admin', 'teacher'))
  );

 drop policy if exists "Staff clean up own failed uploads" on storage.objects;
create policy "Staff clean up department PDFs" on storage.objects
  for delete to authenticated using (
    bucket_id = 'department-documents'
    and exists (select 1 from public.users where id = (select auth.uid()) and role in ('admin', 'teacher'))
    and (
      (owner_id = (select auth.uid())::text and not exists (
        select 1 from public.department_documents d where d.storage_path = storage.objects.name
      ))
      or exists (
        select 1 from public.department_documents d
        where d.storage_path = storage.objects.name and d.deleting_at is not null
      )
    )
  );

commit;
