DROP POLICY IF EXISTS "products_admin_manage" ON public.products;
DROP POLICY IF EXISTS products_admin_manage ON public.products;
CREATE POLICY "products_admin_manage"
ON public.products
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS "settings_admin_manage" ON public.settings;
DROP POLICY IF EXISTS settings_admin_manage ON public.settings;
CREATE POLICY "settings_admin_manage"
ON public.settings
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS "gacha_boxes_admin_manage" ON public.gacha_boxes;
DROP POLICY IF EXISTS gacha_boxes_admin_manage ON public.gacha_boxes;
CREATE POLICY "gacha_boxes_admin_manage"
ON public.gacha_boxes
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS "gacha_items_admin_manage" ON public.gacha_items;
DROP POLICY IF EXISTS gacha_items_admin_manage ON public.gacha_items;
CREATE POLICY "gacha_items_admin_manage"
ON public.gacha_items
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS "gacha_pulls_admin_manage" ON public.gacha_pulls;
DROP POLICY IF EXISTS gacha_pulls_admin_manage ON public.gacha_pulls;
CREATE POLICY "gacha_pulls_admin_manage"
ON public.gacha_pulls
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS "Product images are publicly accessible" ON storage.objects;
DROP POLICY IF EXISTS "Admins can upload product images" ON storage.objects;
DROP POLICY IF EXISTS "Admins can update product images" ON storage.objects;
DROP POLICY IF EXISTS "Admins can delete product images" ON storage.objects;
DROP POLICY IF EXISTS product_images_public_read ON storage.objects;
DROP POLICY IF EXISTS product_images_admin_insert ON storage.objects;
DROP POLICY IF EXISTS product_images_admin_update ON storage.objects;
DROP POLICY IF EXISTS product_images_admin_delete ON storage.objects;

CREATE POLICY "product_images_admin_insert"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'product-images' AND public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "product_images_admin_update"
ON storage.objects
FOR UPDATE
TO authenticated
USING (bucket_id = 'product-images' AND public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (bucket_id = 'product-images' AND public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "product_images_admin_delete"
ON storage.objects
FOR DELETE
TO authenticated
USING (bucket_id = 'product-images' AND public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS "Payment QR public read" ON storage.objects;
DROP POLICY IF EXISTS "Admins can upload payment QR" ON storage.objects;
DROP POLICY IF EXISTS "Admins can update payment QR" ON storage.objects;
DROP POLICY IF EXISTS "Admins can delete payment QR" ON storage.objects;
DROP POLICY IF EXISTS payment_qr_public_read ON storage.objects;
DROP POLICY IF EXISTS payment_qr_admin_insert ON storage.objects;
DROP POLICY IF EXISTS payment_qr_admin_update ON storage.objects;
DROP POLICY IF EXISTS payment_qr_admin_delete ON storage.objects;

CREATE POLICY "payment_qr_admin_insert"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'payment-qr' AND public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "payment_qr_admin_update"
ON storage.objects
FOR UPDATE
TO authenticated
USING (bucket_id = 'payment-qr' AND public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (bucket_id = 'payment-qr' AND public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "payment_qr_admin_delete"
ON storage.objects
FOR DELETE
TO authenticated
USING (bucket_id = 'payment-qr' AND public.has_role(auth.uid(), 'admin'::public.app_role));

INSERT INTO storage.buckets (id, name, public)
VALUES ('product-images', 'product-images', true), ('payment-qr', 'payment-qr', true)
ON CONFLICT (id) DO UPDATE SET public = excluded.public;

NOTIFY pgrst, 'reload schema';