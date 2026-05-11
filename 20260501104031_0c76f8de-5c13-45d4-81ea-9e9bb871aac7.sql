DROP POLICY IF EXISTS products_admin_manage ON public.products;

CREATE POLICY products_admin_manage
ON public.products
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));