begin;

create table public.department_documents (
  id uuid primary key default gen_random_uuid(),
  department_id uuid not null references public.departments(id) on delete restrict,
  storage_path text not null unique,
  file_name text not null check (char_length(file_name) between 1 and 255),
  uploaded_by uuid not null references public.users(id) on delete restrict,
  file_size bigint not null check (file_size between 1 and 10485760),
  uploaded_at timestamptz not null default now()
);

create index department_documents_department_idx
  on public.department_documents (department_id, uploaded_at desc);
alter table public.department_documents enable row level security;
revoke all on public.department_documents from anon, authenticated;
grant select on public.department_documents to authenticated;
grant insert (department_id, storage_path, file_name, uploaded_by, file_size)
  on public.department_documents to authenticated;

create policy "Staff read department documents" on public.department_documents
  for select to authenticated using (
    exists (select 1 from public.users where id = (select auth.uid()) and role in ('admin', 'teacher'))
  );
create policy "Staff add department documents" on public.department_documents
  for insert to authenticated with check (
    uploaded_by = (select auth.uid())
    and exists (select 1 from public.users where id = (select auth.uid()) and role in ('admin', 'teacher'))
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('department-documents', 'department-documents', false, 10485760, array['application/pdf'])
on conflict (id) do update set public = false, file_size_limit = 10485760, allowed_mime_types = array['application/pdf'];

create policy "Staff upload department PDFs" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'department-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (select 1 from public.users where id = (select auth.uid()) and role in ('admin', 'teacher'))
  );
create policy "Staff read department PDFs" on storage.objects
  for select to authenticated using (
    bucket_id = 'department-documents'
    and exists (select 1 from public.users where id = (select auth.uid()) and role in ('admin', 'teacher'))
  );
create policy "Staff clean up own failed uploads" on storage.objects
  for delete to authenticated using (
    bucket_id = 'department-documents'
    and owner_id = (select auth.uid())::text
    and exists (select 1 from public.users where id = (select auth.uid()) and role in ('admin', 'teacher'))
  );

commit;
