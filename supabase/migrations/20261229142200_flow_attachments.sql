insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'flow-attachments',
  'flow-attachments',
  false,
  5242880,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/gif']::text[]
)
on conflict (id) do update
set
  name = excluded.name,
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "flow_attachments_insert_own"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'flow-attachments'
    and auth.uid()::text = (storage.foldername(name))[1]
    and array_length(storage.foldername(name), 1) = 2
    and (storage.foldername(name))[2] ~*
      '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and public.has_permission(auth.uid(), 'flow.leave.submit')
  );

create policy "flow_attachments_select_own_or_approver"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'flow-attachments'
    and array_length(storage.foldername(name), 1) = 2
    and (
      auth.uid()::text = (storage.foldername(name))[1]
      or public.has_permission(auth.uid(), 'flow.leave.approve')
      or public.has_permission(auth.uid(), 'flow.admin')
    )
  );

create policy "flow_attachments_delete_own"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'flow-attachments'
    and auth.uid()::text = (storage.foldername(name))[1]
    and array_length(storage.foldername(name), 1) = 2
  );
