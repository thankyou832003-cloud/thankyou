-- Tighten public bucket listing while keeping admin storage management and public URL rendering.

DROP POLICY IF EXISTS payment_qr_public_read ON storage.objects;
DROP POLICY IF EXISTS product_images_public_read ON storage.objects;
DROP POLICY IF EXISTS payment_qr_admin_select ON storage.objects;
DROP POLICY IF EXISTS product_images_admin_select ON storage.objects;

CREATE POLICY payment_qr_admin_select ON storage.objects
FOR SELECT TO authenticated
USING (bucket_id = 'payment-qr' AND public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY product_images_admin_select ON storage.objects
FOR SELECT TO authenticated
USING (bucket_id = 'product-images' AND public.has_role(auth.uid(), 'admin'::public.app_role));

NOTIFY pgrst, 'reload schema';