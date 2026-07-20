-- Storage buckets for HashTAG

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'client-files',
    'client-files',
    false,
    10485760,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
  ),
  (
    'os-photos',
    'os-photos',
    false,
    10485760,
    ARRAY['image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'signatures',
    'signatures',
    false,
    2097152,
    ARRAY['image/png', 'image/jpeg', 'image/webp']
  ),
  (
    'avatars',
    'avatars',
    true,
    2097152,
    ARRAY['image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'org-logos',
    'org-logos',
    true,
    2097152,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']
  )
ON CONFLICT (id) DO NOTHING;

-- Storage policies: path format {organization_id}/...
CREATE POLICY "storage_client_files_select" ON storage.objects FOR SELECT
  USING (
    bucket_id = 'client-files'
    AND (storage.foldername(name))[1] = public.current_organization_id()::text
  );

CREATE POLICY "storage_client_files_insert" ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'client-files'
    AND (storage.foldername(name))[1] = public.current_organization_id()::text
  );

CREATE POLICY "storage_client_files_delete" ON storage.objects FOR DELETE
  USING (
    bucket_id = 'client-files'
    AND (storage.foldername(name))[1] = public.current_organization_id()::text
  );

CREATE POLICY "storage_os_photos_select" ON storage.objects FOR SELECT
  USING (
    bucket_id = 'os-photos'
    AND (storage.foldername(name))[1] = public.current_organization_id()::text
  );

CREATE POLICY "storage_os_photos_insert" ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'os-photos'
    AND (storage.foldername(name))[1] = public.current_organization_id()::text
  );

CREATE POLICY "storage_signatures_all" ON storage.objects FOR ALL
  USING (
    bucket_id = 'signatures'
    AND (storage.foldername(name))[1] = public.current_organization_id()::text
  )
  WITH CHECK (
    bucket_id = 'signatures'
    AND (storage.foldername(name))[1] = public.current_organization_id()::text
  );

CREATE POLICY "storage_avatars_public_read" ON storage.objects FOR SELECT
  USING (bucket_id = 'avatars');

CREATE POLICY "storage_avatars_own_write" ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "storage_org_logos_public_read" ON storage.objects FOR SELECT
  USING (bucket_id = 'org-logos');

CREATE POLICY "storage_org_logos_admin_write" ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'org-logos'
    AND (storage.foldername(name))[1] = public.current_organization_id()::text
    AND public.current_user_role() = 'administrador'
  );
