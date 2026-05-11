CREATE OR REPLACE FUNCTION public.purchase_product(_product_id uuid, _qty integer)
 RETURNS TABLE(order_id uuid, codes jsonb)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  _user uuid := auth.uid();
  _product products%rowtype;
  _balance numeric;
  _fee numeric;
  _total numeric;
  _order_id uuid;
  _code voucher_codes%rowtype;
  _items jsonb := '[]'::jsonb;
  i integer;
begin
  if _user is null then raise exception 'Not authenticated'; end if;
  if _qty is null or _qty < 1 then raise exception 'Invalid quantity'; end if;

  select * into _product from public.products where id = _product_id and active = true for update;
  if not found then raise exception 'Product not available'; end if;

  _fee := COALESCE(_product.service_fee, 0);
  _total := (_product.price + _fee) * _qty;

  select balance into _balance from public.wallets where user_id = _user for update;
  if _balance is null or _balance < _total then
    raise exception 'Insufficient credits';
  end if;

  if _product.type = 'voucher' then
    if (select count(*) from public.voucher_codes where product_id = _product_id and used = false) < _qty then
      raise exception 'Not enough stock';
    end if;
  end if;

  update public.wallets set balance = balance - _total, updated_at = now() where user_id = _user;

  insert into public.orders (user_id, status, payment_method, total)
  values (_user, 'paid', 'wallet', _total)
  returning id into _order_id;

  insert into public.wallet_transactions (user_id, amount, type, status, balance_after, note, ref)
  values (_user, -_total, 'purchase', 'completed', _balance - _total,
          _product.name || ' x ' || _qty || CASE WHEN _fee > 0 THEN ' (รวมค่าธรรมเนียม)' ELSE '' END,
          _order_id::text);

  for i in 1.._qty loop
    if _product.type = 'voucher' then
      select * into _code
      from public.voucher_codes
      where product_id = _product_id and used = false
      order by created_at asc limit 1 for update skip locked;
      if not found then raise exception 'Stock ran out during purchase'; end if;

      update public.voucher_codes
        set used = true, used_by = _user, used_at = now()
        where id = _code.id;

      insert into public.order_items (order_id, product_id, qty, price, delivered_pin, delivered_serial)
      values (_order_id, _product_id, 1, _product.price + _fee, _code.pin, _code.serial);

      _items := _items || jsonb_build_object('pin', _code.pin, 'serial', _code.serial, 'name', _product.name);
    else
      insert into public.order_items (order_id, product_id, qty, price)
      values (_order_id, _product_id, 1, _product.price + _fee);
      _items := _items || jsonb_build_object('name', _product.name);
    end if;
  end loop;

  update public.products
    set stock = greatest(0, stock - _qty), updated_at = now()
    where id = _product_id;

  return query select _order_id, _items;
end;
$function$;