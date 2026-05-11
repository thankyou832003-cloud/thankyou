
-- Table for bank-transfer purchase orders awaiting admin review
CREATE TABLE public.purchase_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  total numeric NOT NULL,
  payment_method text NOT NULL DEFAULT 'transfer',
  slip_url text,
  status text NOT NULL DEFAULT 'pending',
  admin_note text,
  fulfilled_order_id uuid,
  processed_by uuid,
  processed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.purchase_orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "po_admin_manage" ON public.purchase_orders
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "po_user_view_own" ON public.purchase_orders
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "po_user_insert_own" ON public.purchase_orders
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE TRIGGER trg_po_updated BEFORE UPDATE ON public.purchase_orders
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE INDEX idx_po_status ON public.purchase_orders(status, created_at DESC);
CREATE INDEX idx_po_user ON public.purchase_orders(user_id, created_at DESC);

-- Storage bucket for purchase slips
INSERT INTO storage.buckets (id, name, public) VALUES ('purchase-slips', 'purchase-slips', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "ps_authenticated_upload" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'purchase-slips');

CREATE POLICY "ps_public_read" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'purchase-slips');

CREATE POLICY "ps_admin_all" ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'purchase-slips' AND has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (bucket_id = 'purchase-slips' AND has_role(auth.uid(), 'admin'::app_role));

-- Helper function: fulfills a purchase_order using existing purchase_product logic
CREATE OR REPLACE FUNCTION public.admin_fulfill_purchase_order(_po_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _po purchase_orders%ROWTYPE;
  _item jsonb;
  _user uuid;
  _product products%ROWTYPE;
  _code voucher_codes%ROWTYPE;
  _order_id uuid;
  _qty int;
  _items_out jsonb := '[]'::jsonb;
  i int;
BEGIN
  SELECT * INTO _po FROM public.purchase_orders WHERE id = _po_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'order not found'; END IF;
  IF _po.status = 'approved' THEN RAISE EXCEPTION 'already approved'; END IF;

  _user := _po.user_id;

  INSERT INTO public.orders (user_id, status, payment_method, total)
  VALUES (_user, 'paid', 'transfer', _po.total)
  RETURNING id INTO _order_id;

  FOR _item IN SELECT * FROM jsonb_array_elements(_po.items) LOOP
    SELECT * INTO _product FROM public.products WHERE id = (_item->>'product_id')::uuid FOR UPDATE;
    IF NOT FOUND THEN CONTINUE; END IF;
    _qty := COALESCE((_item->>'qty')::int, 1);

    FOR i IN 1.._qty LOOP
      IF _product.type = 'voucher' THEN
        SELECT * INTO _code FROM public.voucher_codes
          WHERE product_id = _product.id AND used = false
          ORDER BY created_at ASC LIMIT 1 FOR UPDATE SKIP LOCKED;
        IF FOUND THEN
          UPDATE public.voucher_codes SET used = true, used_by = _user, used_at = now() WHERE id = _code.id;
          INSERT INTO public.order_items (order_id, product_id, qty, price, delivered_pin, delivered_serial)
          VALUES (_order_id, _product.id, 1, _product.price, _code.pin, _code.serial);
          _items_out := _items_out || jsonb_build_object('pin', _code.pin, 'serial', _code.serial, 'name', _product.name);
        ELSE
          INSERT INTO public.order_items (order_id, product_id, qty, price)
          VALUES (_order_id, _product.id, 1, _product.price);
          _items_out := _items_out || jsonb_build_object('name', _product.name, 'note', 'out_of_stock');
        END IF;
      ELSE
        INSERT INTO public.order_items (order_id, product_id, qty, price)
        VALUES (_order_id, _product.id, 1, _product.price);
        _items_out := _items_out || jsonb_build_object('name', _product.name);
      END IF;
    END LOOP;

    UPDATE public.products SET stock = greatest(0, stock - _qty), updated_at = now() WHERE id = _product.id;
  END LOOP;

  UPDATE public.purchase_orders SET
    status = 'approved',
    fulfilled_order_id = _order_id,
    processed_at = now(),
    updated_at = now()
  WHERE id = _po_id;

  RETURN jsonb_build_object('order_id', _order_id, 'items', _items_out);
END;
$$;
