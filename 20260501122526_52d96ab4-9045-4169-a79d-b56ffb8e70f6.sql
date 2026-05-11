CREATE TABLE IF NOT EXISTS public.withdraw_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  amount numeric NOT NULL CHECK (amount >= 100),
  bank_name text NOT NULL,
  account_name text NOT NULL,
  account_number text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  admin_note text,
  processed_by uuid,
  processed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.withdraw_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "users view own withdrawals" ON public.withdraw_requests;
CREATE POLICY "users view own withdrawals" ON public.withdraw_requests
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "admin full access withdrawals" ON public.withdraw_requests;
CREATE POLICY "admin full access withdrawals" ON public.withdraw_requests
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE INDEX IF NOT EXISTS idx_withdraw_status ON public.withdraw_requests(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_withdraw_user ON public.withdraw_requests(user_id, created_at DESC);

NOTIFY pgrst, 'reload schema';