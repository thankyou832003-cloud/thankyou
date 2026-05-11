
-- enums
CREATE TYPE public.lottery_type AS ENUM ('thai','lao');
CREATE TYPE public.lottery_round_status AS ENUM ('open','closed','settled');
CREATE TYPE public.lottery_ticket_status AS ENUM ('pending','won','lost','partial');
CREATE TYPE public.lottery_bet_type AS ENUM ('3top','3tote','2top','2bottom','run_top','run_bottom');

-- rounds
CREATE TABLE public.lottery_rounds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lottery_type lottery_type NOT NULL,
  draw_date date NOT NULL,
  close_at timestamptz,
  status lottery_round_status NOT NULL DEFAULT 'open',
  result_3top text,
  result_2bottom text,
  payout_rates jsonb NOT NULL DEFAULT '{"3top":500,"3tote":100,"2top":90,"2bottom":90,"run_top":3,"run_bottom":4}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  settled_at timestamptz
);
ALTER TABLE public.lottery_rounds ENABLE ROW LEVEL SECURITY;
CREATE POLICY "rounds_read_all" ON public.lottery_rounds FOR SELECT USING (true);
CREATE POLICY "rounds_admin_manage" ON public.lottery_rounds FOR ALL TO authenticated
  USING (has_role(auth.uid(),'admin')) WITH CHECK (has_role(auth.uid(),'admin'));

-- tickets
CREATE TABLE public.lottery_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  round_id uuid NOT NULL REFERENCES public.lottery_rounds(id) ON DELETE CASCADE,
  lottery_type lottery_type NOT NULL,
  total_amount numeric NOT NULL,
  total_payout numeric NOT NULL DEFAULT 0,
  status lottery_ticket_status NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_tickets_user ON public.lottery_tickets(user_id);
CREATE INDEX idx_tickets_round ON public.lottery_tickets(round_id);
ALTER TABLE public.lottery_tickets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tickets_self_view" ON public.lottery_tickets FOR SELECT
  USING (auth.uid() = user_id OR has_role(auth.uid(),'admin'));
CREATE POLICY "tickets_admin_manage" ON public.lottery_tickets FOR ALL TO authenticated
  USING (has_role(auth.uid(),'admin')) WITH CHECK (has_role(auth.uid(),'admin'));

-- items
CREATE TABLE public.lottery_ticket_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.lottery_tickets(id) ON DELETE CASCADE,
  number text NOT NULL,
  bet_type lottery_bet_type NOT NULL,
  amount numeric NOT NULL,
  payout_rate numeric NOT NULL,
  is_winner boolean NOT NULL DEFAULT false,
  payout_amount numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_items_ticket ON public.lottery_ticket_items(ticket_id);
CREATE INDEX idx_items_number ON public.lottery_ticket_items(number, bet_type);
ALTER TABLE public.lottery_ticket_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "items_self_view" ON public.lottery_ticket_items FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.lottery_tickets t
    WHERE t.id = ticket_id AND (t.user_id = auth.uid() OR has_role(auth.uid(),'admin'))));
CREATE POLICY "items_admin_manage" ON public.lottery_ticket_items FOR ALL TO authenticated
  USING (has_role(auth.uid(),'admin')) WITH CHECK (has_role(auth.uid(),'admin'));

-- blocked numbers
CREATE TABLE public.lottery_blocked_numbers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  round_id uuid NOT NULL REFERENCES public.lottery_rounds(id) ON DELETE CASCADE,
  number text NOT NULL,
  bet_type lottery_bet_type NOT NULL,
  custom_payout_rate numeric,
  is_closed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(round_id, number, bet_type)
);
ALTER TABLE public.lottery_blocked_numbers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "blocked_read_all" ON public.lottery_blocked_numbers FOR SELECT USING (true);
CREATE POLICY "blocked_admin_manage" ON public.lottery_blocked_numbers FOR ALL TO authenticated
  USING (has_role(auth.uid(),'admin')) WITH CHECK (has_role(auth.uid(),'admin'));

-- limits
CREATE TABLE public.lottery_number_limits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  round_id uuid NOT NULL REFERENCES public.lottery_rounds(id) ON DELETE CASCADE,
  number text NOT NULL,
  bet_type lottery_bet_type NOT NULL,
  max_buyers integer,
  max_count integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(round_id, number, bet_type)
);
ALTER TABLE public.lottery_number_limits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "limits_read_all" ON public.lottery_number_limits FOR SELECT USING (true);
CREATE POLICY "limits_admin_manage" ON public.lottery_number_limits FOR ALL TO authenticated
  USING (has_role(auth.uid(),'admin')) WITH CHECK (has_role(auth.uid(),'admin'));

-- place bet RPC
CREATE OR REPLACE FUNCTION public.place_lottery_bet(_round_id uuid, _items jsonb)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _user uuid := auth.uid();
  _round lottery_rounds%ROWTYPE;
  _balance numeric;
  _total numeric := 0;
  _it jsonb;
  _num text;
  _bt lottery_bet_type;
  _amt numeric;
  _rate numeric;
  _block lottery_blocked_numbers%ROWTYPE;
  _lim lottery_number_limits%ROWTYPE;
  _cur_buyers int;
  _cur_count int;
  _ticket_id uuid;
BEGIN
  IF _user IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
  SELECT * INTO _round FROM lottery_rounds WHERE id = _round_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'round not found'; END IF;
  IF _round.status <> 'open' THEN RAISE EXCEPTION 'round is closed'; END IF;
  IF _round.close_at IS NOT NULL AND now() > _round.close_at THEN RAISE EXCEPTION 'past closing time'; END IF;
  IF jsonb_array_length(_items) = 0 THEN RAISE EXCEPTION 'no items'; END IF;

  -- compute total
  FOR _it IN SELECT * FROM jsonb_array_elements(_items) LOOP
    _amt := (_it->>'amount')::numeric;
    IF _amt IS NULL OR _amt <= 0 THEN RAISE EXCEPTION 'invalid amount'; END IF;
    _total := _total + _amt;
  END LOOP;

  SELECT balance INTO _balance FROM wallets WHERE user_id = _user FOR UPDATE;
  IF _balance IS NULL OR _balance < _total THEN RAISE EXCEPTION 'insufficient credits'; END IF;

  INSERT INTO lottery_tickets (user_id, round_id, lottery_type, total_amount)
  VALUES (_user, _round_id, _round.lottery_type, _total)
  RETURNING id INTO _ticket_id;

  FOR _it IN SELECT * FROM jsonb_array_elements(_items) LOOP
    _num := _it->>'number';
    _bt := (_it->>'bet_type')::lottery_bet_type;
    _amt := (_it->>'amount')::numeric;
    _rate := COALESCE((_round.payout_rates->>(_bt::text))::numeric, 0);

    SELECT * INTO _block FROM lottery_blocked_numbers
      WHERE round_id = _round_id AND number = _num AND bet_type = _bt;
    IF FOUND THEN
      IF _block.is_closed THEN RAISE EXCEPTION 'เลข % (%) ปิดรับ', _num, _bt; END IF;
      IF _block.custom_payout_rate IS NOT NULL THEN _rate := _block.custom_payout_rate; END IF;
    END IF;

    SELECT * INTO _lim FROM lottery_number_limits
      WHERE round_id = _round_id AND number = _num AND bet_type = _bt;
    IF FOUND THEN
      IF _lim.max_buyers IS NOT NULL THEN
        SELECT COUNT(DISTINCT t.user_id) INTO _cur_buyers FROM lottery_ticket_items i
          JOIN lottery_tickets t ON t.id = i.ticket_id
          WHERE t.round_id = _round_id AND i.number = _num AND i.bet_type = _bt;
        IF _cur_buyers >= _lim.max_buyers AND NOT EXISTS (
          SELECT 1 FROM lottery_ticket_items i JOIN lottery_tickets t ON t.id = i.ticket_id
          WHERE t.round_id = _round_id AND t.user_id = _user AND i.number = _num AND i.bet_type = _bt
        ) THEN RAISE EXCEPTION 'เลข % ครบจำนวนผู้ซื้อแล้ว', _num; END IF;
      END IF;
      IF _lim.max_count IS NOT NULL THEN
        SELECT COUNT(*) INTO _cur_count FROM lottery_ticket_items i
          JOIN lottery_tickets t ON t.id = i.ticket_id
          WHERE t.round_id = _round_id AND i.number = _num AND i.bet_type = _bt;
        IF _cur_count >= _lim.max_count THEN RAISE EXCEPTION 'เลข % ครบจำนวนครั้งที่ขาย', _num; END IF;
      END IF;
    END IF;

    INSERT INTO lottery_ticket_items (ticket_id, number, bet_type, amount, payout_rate)
    VALUES (_ticket_id, _num, _bt, _amt, _rate);
  END LOOP;

  UPDATE wallets SET balance = balance - _total, updated_at = now() WHERE user_id = _user;
  INSERT INTO wallet_transactions (user_id, amount, type, status, balance_after, note, ref)
  VALUES (_user, -_total, 'purchase', 'completed', _balance - _total,
    'แทงหวย ' || _round.lottery_type, _ticket_id::text);

  RETURN _ticket_id;
END;
$$;

-- settle round RPC
CREATE OR REPLACE FUNCTION public.settle_lottery_round(_round_id uuid, _3top text, _2bottom text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _round lottery_rounds%ROWTYPE;
  _item RECORD;
  _ticket RECORD;
  _won boolean;
  _payout numeric;
  _2top text;
  _winners int := 0;
  _total_payout numeric := 0;
BEGIN
  IF NOT has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'admin only'; END IF;
  SELECT * INTO _round FROM lottery_rounds WHERE id = _round_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'round not found'; END IF;
  IF _round.status = 'settled' THEN RAISE EXCEPTION 'already settled'; END IF;
  IF length(_3top) <> 3 OR _3top !~ '^[0-9]+$' THEN RAISE EXCEPTION 'bad 3top'; END IF;
  IF length(_2bottom) <> 2 OR _2bottom !~ '^[0-9]+$' THEN RAISE EXCEPTION 'bad 2bottom'; END IF;

  _2top := substring(_3top from 2 for 2);

  FOR _item IN
    SELECT i.*, t.user_id, t.id AS ticket_id_full
    FROM lottery_ticket_items i
    JOIN lottery_tickets t ON t.id = i.ticket_id
    WHERE t.round_id = _round_id
  LOOP
    _won := false; _payout := 0;
    CASE _item.bet_type
      WHEN '3top' THEN _won := (_item.number = _3top);
      WHEN '3tote' THEN
        _won := (
          SELECT array(SELECT unnest(string_to_array(_item.number,NULL)) ORDER BY 1)
               = array(SELECT unnest(string_to_array(_3top,NULL)) ORDER BY 1)
        );
      WHEN '2top' THEN _won := (_item.number = _2top);
      WHEN '2bottom' THEN _won := (_item.number = _2bottom);
      WHEN 'run_top' THEN _won := (position(_item.number in _3top) > 0);
      WHEN 'run_bottom' THEN _won := (position(_item.number in _2bottom) > 0);
    END CASE;

    IF _won THEN
      _payout := _item.amount * _item.payout_rate;
      _winners := _winners + 1;
      _total_payout := _total_payout + _payout;
      UPDATE lottery_ticket_items SET is_winner = true, payout_amount = _payout WHERE id = _item.id;
    END IF;
  END LOOP;

  -- aggregate per ticket and pay out
  FOR _ticket IN
    SELECT t.id, t.user_id, COALESCE(SUM(i.payout_amount),0) AS payout
    FROM lottery_tickets t
    LEFT JOIN lottery_ticket_items i ON i.ticket_id = t.id
    WHERE t.round_id = _round_id
    GROUP BY t.id, t.user_id
  LOOP
    UPDATE lottery_tickets SET
      total_payout = _ticket.payout,
      status = CASE WHEN _ticket.payout > 0 THEN 'won'::lottery_ticket_status ELSE 'lost'::lottery_ticket_status END
    WHERE id = _ticket.id;

    IF _ticket.payout > 0 THEN
      UPDATE wallets SET balance = balance + _ticket.payout, updated_at = now() WHERE user_id = _ticket.user_id;
      INSERT INTO wallet_transactions (user_id, amount, type, status, balance_after, note, ref)
      SELECT _ticket.user_id, _ticket.payout, 'reward', 'completed', balance, 'ถูกรางวัลหวย', _ticket.id::text
      FROM wallets WHERE user_id = _ticket.user_id;
    END IF;
  END LOOP;

  UPDATE lottery_rounds SET
    status = 'settled', result_3top = _3top, result_2bottom = _2bottom, settled_at = now()
  WHERE id = _round_id;

  RETURN jsonb_build_object('winners', _winners, 'total_payout', _total_payout);
END;
$$;
