-- Emergency RLS repair: standardize admin access, public/authenticated reads, and storage upload permissions.
-- Important: do not alter Lovable Cloud managed storage schema structure.

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.voucher_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.topup_slips ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_bank_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.boards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.board_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.board_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.draw_schedule ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gacha_boxes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gacha_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gacha_pulls ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS profiles_admin_all ON public.profiles;
DROP POLICY IF EXISTS profiles_admin_manage ON public.profiles;
DROP POLICY IF EXISTS roles_admin_manage ON public.user_roles;
DROP POLICY IF EXISTS user_roles_admin_manage ON public.user_roles;
DROP POLICY IF EXISTS wallets_admin_manage ON public.wallets;
DROP POLICY IF EXISTS tx_admin_manage ON public.wallet_transactions;
DROP POLICY IF EXISTS wallet_transactions_admin_manage ON public.wallet_transactions;
DROP POLICY IF EXISTS products_admin_manage ON public.products;
DROP POLICY IF EXISTS voucher_codes_admin_manage ON public.voucher_codes;
DROP POLICY IF EXISTS orders_admin_manage ON public.orders;
DROP POLICY IF EXISTS order_items_admin_manage ON public.order_items;
DROP POLICY IF EXISTS settings_admin_manage ON public.settings;
DROP POLICY IF EXISTS slips_admin_manage ON public.topup_slips;
DROP POLICY IF EXISTS topup_slips_admin_manage ON public.topup_slips;
DROP POLICY IF EXISTS user_bank_accounts_admin_manage ON public.user_bank_accounts;
DROP POLICY IF EXISTS boards_admin_manage ON public.boards;
DROP POLICY IF EXISTS bookings_admin_manage ON public.board_bookings;
DROP POLICY IF EXISTS board_bookings_admin_manage ON public.board_bookings;
DROP POLICY IF EXISTS history_admin_manage ON public.board_history;
DROP POLICY IF EXISTS board_history_admin_manage ON public.board_history;
DROP POLICY IF EXISTS schedule_admin_manage ON public.draw_schedule;
DROP POLICY IF EXISTS draw_schedule_admin_manage ON public.draw_schedule;
DROP POLICY IF EXISTS gacha_boxes_admin_manage ON public.gacha_boxes;
DROP POLICY IF EXISTS gacha_items_admin_manage ON public.gacha_items;
DROP POLICY IF EXISTS gacha_pulls_admin_manage ON public.gacha_pulls;

CREATE POLICY profiles_admin_manage ON public.profiles
FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY user_roles_admin_manage ON public.user_roles
FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY wallets_admin_manage ON public.wallets
FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY wallet_transactions_admin_manage ON public.wallet_transactions
FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY products_admin_manage ON public.products
FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY voucher_codes_admin_manage ON public.voucher_codes
FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY orders_admin_manage ON public.orders
FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY order_items_admin_manage ON public.order_items
FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY settings_admin_manage ON public.settings
FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY topup_slips_admin_manage ON public.topup_slips
FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY user_bank_accounts_admin_manage ON public.user_bank_accounts
FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY boards_admin_manage ON public.boards
FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY board_bookings_admin_manage ON public.board_bookings
FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY board_history_admin_manage ON public.board_history
FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY draw_schedule_admin_manage ON public.draw_schedule
FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY gacha_boxes_admin_manage ON public.gacha_boxes
FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY gacha_items_admin_manage ON public.gacha_items
FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY gacha_pulls_admin_manage ON public.gacha_pulls
FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS boards_authenticated_read ON public.boards;
DROP POLICY IF EXISTS board_bookings_authenticated_read ON public.board_bookings;
DROP POLICY IF EXISTS board_history_authenticated_read ON public.board_history;
DROP POLICY IF EXISTS draw_schedule_authenticated_read ON public.draw_schedule;
DROP POLICY IF EXISTS gacha_boxes_authenticated_read ON public.gacha_boxes;
DROP POLICY IF EXISTS gacha_items_authenticated_read ON public.gacha_items;
DROP POLICY IF EXISTS products_authenticated_read ON public.products;
DROP POLICY IF EXISTS settings_authenticated_read ON public.settings;

CREATE POLICY boards_authenticated_read ON public.boards
FOR SELECT TO authenticated
USING (true);

CREATE POLICY board_bookings_authenticated_read ON public.board_bookings
FOR SELECT TO authenticated
USING (true);

CREATE POLICY board_history_authenticated_read ON public.board_history
FOR SELECT TO authenticated
USING (true);

CREATE POLICY draw_schedule_authenticated_read ON public.draw_schedule
FOR SELECT TO authenticated
USING (active = true OR public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY gacha_boxes_authenticated_read ON public.gacha_boxes
FOR SELECT TO authenticated
USING (active = true OR public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY gacha_items_authenticated_read ON public.gacha_items
FOR SELECT TO authenticated
USING (active = true OR public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY products_authenticated_read ON public.products
FOR SELECT TO authenticated
USING (active = true OR public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY settings_authenticated_read ON public.settings
FOR SELECT TO authenticated
USING (true);

DROP POLICY IF EXISTS payment_qr_admin_select ON storage.objects;
DROP POLICY IF EXISTS payment_qr_admin_insert ON storage.objects;
DROP POLICY IF EXISTS payment_qr_admin_update ON storage.objects;
DROP POLICY IF EXISTS payment_qr_admin_delete ON storage.objects;
DROP POLICY IF EXISTS payment_qr_public_read ON storage.objects;
DROP POLICY IF EXISTS product_images_admin_select ON storage.objects;
DROP POLICY IF EXISTS product_images_admin_insert ON storage.objects;
DROP POLICY IF EXISTS product_images_admin_update ON storage.objects;
DROP POLICY IF EXISTS product_images_admin_delete ON storage.objects;
DROP POLICY IF EXISTS product_images_public_read ON storage.objects;

CREATE POLICY payment_qr_public_read ON storage.objects
FOR SELECT TO public
USING (bucket_id = 'payment-qr');

CREATE POLICY payment_qr_admin_insert ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'payment-qr' AND public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY payment_qr_admin_update ON storage.objects
FOR UPDATE TO authenticated
USING (bucket_id = 'payment-qr' AND public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (bucket_id = 'payment-qr' AND public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY payment_qr_admin_delete ON storage.objects
FOR DELETE TO authenticated
USING (bucket_id = 'payment-qr' AND public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY product_images_public_read ON storage.objects
FOR SELECT TO public
USING (bucket_id = 'product-images');

CREATE POLICY product_images_admin_insert ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'product-images' AND public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY product_images_admin_update ON storage.objects
FOR UPDATE TO authenticated
USING (bucket_id = 'product-images' AND public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (bucket_id = 'product-images' AND public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY product_images_admin_delete ON storage.objects
FOR DELETE TO authenticated
USING (bucket_id = 'product-images' AND public.has_role(auth.uid(), 'admin'::public.app_role));

UPDATE storage.buckets
SET public = true
WHERE id IN ('product-images', 'payment-qr');

NOTIFY pgrst, 'reload schema';