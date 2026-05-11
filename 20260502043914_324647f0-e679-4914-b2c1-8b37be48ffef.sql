-- Create topup-slips bucket if not exists
INSERT INTO storage.buckets (id, name, public)
VALUES ('topup-slips', 'topup-slips', true)
ON CONFLICT (id) DO NOTHING;

-- Public read (so admin can review without auth headers)
DROP POLICY IF EXISTS "topup_slips_public_read" ON storage.objects;
CREATE POLICY "topup_slips_public_read"
ON storage.objects FOR SELECT
USING (bucket_id = 'topup-slips');

-- Authenticated users can upload to their own folder
DROP POLICY IF EXISTS "topup_slips_user_insert" ON storage.objects;
CREATE POLICY "topup_slips_user_insert"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'topup-slips'
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Admins manage everything
DROP POLICY IF EXISTS "topup_slips_admin_manage" ON storage.objects;
CREATE POLICY "topup_slips_admin_manage"
ON storage.objects FOR ALL
TO authenticated
USING (bucket_id = 'topup-slips' AND has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (bucket_id = 'topup-slips' AND has_role(auth.uid(), 'admin'::app_role));