DROP FUNCTION IF EXISTS public.spin_gacha_box(UUID);

CREATE OR REPLACE FUNCTION public.spin_gacha_box(_box_id UUID)
RETURNS TABLE(
  pull_id UUID,
  item_id UUID,
  item_name TEXT,
  item_rarity TEXT,
  prize_value NUMERIC,
  image_url TEXT,
  delivered_pin TEXT,
  delivered_serial TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _user UUID := auth.uid();
  _box gacha_boxes%ROWTYPE;
  _balance NUMERIC;
  _total_chance NUMERIC;
  _r NUMERIC;
  _acc NUMERIC := 0;
  _picked gacha_items%ROWTYPE;
  _code voucher_codes%ROWTYPE;
  _pin TEXT;
  _serial TEXT;
  _pull_id UUID;
BEGIN
  IF _user IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  SELECT * INTO _box FROM public.gacha_boxes WHERE id = _box_id AND active = true FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Box not available'; END IF;

  SELECT balance INTO _balance FROM public.wallets WHERE user_id = _user FOR UPDATE;
  IF _balance IS NULL OR _balance < _box.cost THEN
    RAISE EXCEPTION 'Insufficient credits';
  END IF;

  SELECT COALESCE(SUM(chance), 0) INTO _total_chance FROM public.gacha_items WHERE box_id = _box_id AND active = true;
  IF _total_chance <= 0 THEN RAISE EXCEPTION 'Box has no items'; END IF;

  UPDATE public.wallets SET balance = balance - _box.cost, updated_at = now() WHERE user_id = _user;
  INSERT INTO public.wallet_transactions (user_id, amount, type, status, balance_after, note)
  VALUES (_user, -_box.cost, 'purchase', 'completed', _balance - _box.cost, 'สุ่มกล่อง: ' || _box.name);

  _r := random() * _total_chance;
  FOR _picked IN
    SELECT * FROM public.gacha_items WHERE box_id = _box_id AND active = true ORDER BY created_at
  LOOP
    _acc := _acc + _picked.chance;
    IF _r <= _acc THEN EXIT; END IF;
  END LOOP;

  IF _picked.product_id IS NOT NULL THEN
    SELECT * INTO _code FROM public.voucher_codes
      WHERE product_id = _picked.product_id AND used = false
      ORDER BY created_at ASC LIMIT 1 FOR UPDATE SKIP LOCKED;
    IF FOUND THEN
      UPDATE public.voucher_codes SET used = true, used_by = _user, used_at = now() WHERE id = _code.id;
      _pin := _code.pin;
      _serial := _code.serial;
    END IF;
  END IF;

  INSERT INTO public.gacha_pulls (user_id, item_id, box_id, cost, prize_value, prize_name, delivered_pin, delivered_serial)
  VALUES (_user, _picked.id, _box_id, _box.cost, _picked.value, _picked.name, _pin, _serial)
  RETURNING id INTO _pull_id;

  RETURN QUERY SELECT _pull_id, _picked.id, _picked.name, _picked.rarity::TEXT, _picked.value, _picked.image_url, _pin, _serial;
END;
$$;