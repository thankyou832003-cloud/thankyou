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
    CASE WHEN _amount > 0 THEN 'topup'::tx_type ELSE 'admin_adjust'::tx_type END,
    'completed',
    _new,
    COALESCE(_note, CASE WHEN _amount > 0 THEN 'Admin เพิ่มเครดิต' ELSE 'Admin หักเครดิต' END),
    _ref
  );

  RETURN QUERY SELECT _new;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.adjust_user_credit(uuid, numeric, text, text) FROM PUBLIC, anon, authenticated;