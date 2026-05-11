CREATE TABLE IF NOT EXISTS public.user_bank_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  account_name text NOT NULL,
  account_number text NOT NULL,
  bank_name text NOT NULL,
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_bank_accounts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "users_view_own_bank_accounts" ON public.user_bank_accounts;
CREATE POLICY "users_view_own_bank_accounts"
ON public.user_bank_accounts FOR SELECT TO authenticated
USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "users_insert_own_bank_accounts" ON public.user_bank_accounts;
CREATE POLICY "users_insert_own_bank_accounts"
ON public.user_bank_accounts FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "users_update_own_bank_accounts" ON public.user_bank_accounts;
CREATE POLICY "users_update_own_bank_accounts"
ON public.user_bank_accounts FOR UPDATE TO authenticated
USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "users_delete_own_bank_accounts" ON public.user_bank_accounts;
CREATE POLICY "users_delete_own_bank_accounts"
ON public.user_bank_accounts FOR DELETE TO authenticated
USING (auth.uid() = user_id);

DROP TRIGGER IF EXISTS trg_user_bank_accounts_updated ON public.user_bank_accounts;
CREATE TRIGGER trg_user_bank_accounts_updated
BEFORE UPDATE ON public.user_bank_accounts
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE INDEX IF NOT EXISTS idx_user_bank_accounts_user ON public.user_bank_accounts(user_id);

INSERT INTO storage.buckets (id, name, public)
VALUES ('payment-qr', 'payment-qr', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "payment_qr_public_read" ON storage.objects;
CREATE POLICY "payment_qr_public_read"
ON storage.objects FOR SELECT
USING (bucket_id = 'payment-qr');

DROP POLICY IF EXISTS "payment_qr_admin_insert" ON storage.objects;
CREATE POLICY "payment_qr_admin_insert"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'payment-qr' AND public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "payment_qr_admin_update" ON storage.objects;
CREATE POLICY "payment_qr_admin_update"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'payment-qr' AND public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "payment_qr_admin_delete" ON storage.objects;
CREATE POLICY "payment_qr_admin_delete"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'payment-qr' AND public.has_role(auth.uid(), 'admin'));