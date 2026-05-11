DROP POLICY IF EXISTS payment_qr_public_read ON storage.objects;
DROP POLICY IF EXISTS payment_qr_admin_insert ON storage.objects;
DROP POLICY IF EXISTS payment_qr_admin_update ON storage.objects;
DROP POLICY IF EXISTS payment_qr_admin_delete ON storage.objects;

CREATE POLICY "Payment QR public read"
ON storage.objects FOR SELECT
USING (bucket_id = 'payment-qr');

CREATE POLICY "Admins can upload payment QR"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'payment-qr' AND public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update payment QR"
ON storage.objects FOR UPDATE
USING (bucket_id = 'payment-qr' AND public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete payment QR"
ON storage.objects FOR DELETE
USING (bucket_id = 'payment-qr' AND public.has_role(auth.uid(), 'admin'));