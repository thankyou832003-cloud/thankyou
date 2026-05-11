-- 1) Atomic adjust function (admin only via service role / has_role check)
CREATE OR REPLACE FUNCTION public.adjust_user_credit(
  _user_id uuid,
  _amount numeric,
  _note text DEFAULT NULL,
  _ref text DEFAULT NULL
)
RETURNS TABLE(new_balance numeric)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _current numeric;
  _new numeric;
BEGIN
  IF _amount IS NULL OR _amount = 0 THEN
    RAISE EXCEPTION 'amount must be non-zero';
  END IF;

  -- Lock the wallet row
  SELECT balance INTO _current FROM public.wallets WHERE user_id = _user_id FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.wallets (user_id, balance) VALUES (_user_id, 0);
    _current := 0;
  END IF;

  _new := _current + _amount;
  IF _new < 0 THEN
    RAISE EXCEPTION 'insufficient balance';
  END IF;

  UPDATE public.wallets
    SET balance = _new, updated_at = now()
    WHERE user_id = _user_id;

  INSERT INTO public.wallet_transactions (user_id, amount, type, status, balance_after, note, ref)
  VALUES (
    _user_id,
    _amount,
    CASE WHEN _amount > 0 THEN 'topup'::tx_type ELSE 'adjust'::tx_type END,
    'completed',
    _new,
    COALESCE(_note, CASE WHEN _amount > 0 THEN 'Admin เพิ่มเครดิต' ELSE 'Admin หักเครดิต' END),
    _ref
  );

  RETURN QUERY SELECT _new;
END;
$$;

-- 2) Reconcile current wallet balances to match transactions sum
DO $$
DECLARE
  _u RECORD;
  _sum numeric;
BEGIN
  FOR _u IN SELECT user_id FROM public.wallets LOOP
    SELECT COALESCE(SUM(amount), 0) INTO _sum
      FROM public.wallet_transactions
      WHERE user_id = _u.user_id AND status = 'completed';
    UPDATE public.wallets
      SET balance = GREATEST(0, _sum), updated_at = now()
      WHERE user_id = _u.user_id;
  END LOOP;
END $$;