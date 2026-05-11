
-- 1) Storage bucket for product images
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

create policy "Product images are publicly accessible"
on storage.objects for select
using (bucket_id = 'product-images');

create policy "Admins can upload product images"
on storage.objects for insert
with check (bucket_id = 'product-images' and public.has_role(auth.uid(), 'admin'));

create policy "Admins can update product images"
on storage.objects for update
using (bucket_id = 'product-images' and public.has_role(auth.uid(), 'admin'));

create policy "Admins can delete product images"
on storage.objects for delete
using (bucket_id = 'product-images' and public.has_role(auth.uid(), 'admin'));

-- 2) Allow buyers to see voucher codes they own
create policy "Users see vouchers they purchased"
on public.voucher_codes for select
using (auth.uid() = used_by);

-- 3) RPC: purchase a product with wallet credits (atomic)
create or replace function public.purchase_product(_product_id uuid, _qty integer)
returns table(order_id uuid, codes jsonb)
language plpgsql
security definer
set search_path = public
as $$
declare
  _user uuid := auth.uid();
  _product products%rowtype;
  _balance numeric;
  _total numeric;
  _order_id uuid;
  _code voucher_codes%rowtype;
  _items jsonb := '[]'::jsonb;
  i integer;
begin
  if _user is null then
    raise exception 'Not authenticated';
  end if;
  if _qty is null or _qty < 1 then
    raise exception 'Invalid quantity';
  end if;

  select * into _product from public.products where id = _product_id and active = true for update;
  if not found then
    raise exception 'Product not available';
  end if;

  _total := _product.price * _qty;

  select balance into _balance from public.wallets where user_id = _user for update;
  if _balance is null or _balance < _total then
    raise exception 'Insufficient credits';
  end if;

  -- Check available stock for voucher products
  if _product.type = 'voucher' then
    if (select count(*) from public.voucher_codes where product_id = _product_id and used = false) < _qty then
      raise exception 'Not enough stock';
    end if;
  end if;

  -- Deduct credits
  update public.wallets
    set balance = balance - _total, updated_at = now()
    where user_id = _user;

  -- Create order
  insert into public.orders (user_id, status, payment_method, total)
  values (_user, 'paid', 'wallet', _total)
  returning id into _order_id;

  -- Wallet transaction
  insert into public.wallet_transactions (user_id, amount, type, status, balance_after, note, ref)
  values (_user, -_total, 'purchase', 'completed', _balance - _total, _product.name || ' x ' || _qty, _order_id::text);

  -- Pull oldest code(s)
  for i in 1.._qty loop
    if _product.type = 'voucher' then
      select * into _code
      from public.voucher_codes
      where product_id = _product_id and used = false
      order by created_at asc
      limit 1
      for update skip locked;

      if not found then
        raise exception 'Stock ran out during purchase';
      end if;

      update public.voucher_codes
        set used = true, used_by = _user, used_at = now()
        where id = _code.id;

      insert into public.order_items (order_id, product_id, qty, price, delivered_pin, delivered_serial)
      values (_order_id, _product_id, 1, _product.price, _code.pin, _code.serial);

      _items := _items || jsonb_build_object('pin', _code.pin, 'serial', _code.serial, 'name', _product.name);
    else
      insert into public.order_items (order_id, product_id, qty, price)
      values (_order_id, _product_id, 1, _product.price);
      _items := _items || jsonb_build_object('name', _product.name);
    end if;
  end loop;

  -- Decrement display stock
  update public.products
    set stock = greatest(0, stock - _qty), updated_at = now()
    where id = _product_id;

  return query select _order_id, _items;
end;
$$;

revoke all on function public.purchase_product(uuid, integer) from public;
grant execute on function public.purchase_product(uuid, integer) to authenticated;
