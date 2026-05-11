-- ============ ENUMS ============
CREATE TYPE public.app_role AS ENUM ('admin', 'user');
CREATE TYPE public.tx_type AS ENUM ('topup', 'withdraw', 'purchase', 'gacha', 'board', 'refund', 'admin_adjust', 'prize');
CREATE TYPE public.tx_status AS ENUM ('pending', 'completed', 'failed', 'cancelled');
CREATE TYPE public.product_type AS ENUM ('voucher', 'topup');
CREATE TYPE public.order_status AS ENUM ('pending', 'paid', 'completed', 'cancelled');
CREATE TYPE public.slip_status AS ENUM ('pending', 'approved', 'rejected');
CREATE TYPE public.gacha_rarity AS ENUM ('common', 'rare', 'epic', 'legendary');

-- ============ PROFILES ============
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT,
  avatar_url TEXT,
  phone TEXT,
  email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- ============ USER ROLES ============
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role app_role NOT NULL DEFAULT 'user',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

-- ============ WALLETS ============
CREATE TABLE public.wallets (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  balance NUMERIC(12,2) NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.wallets ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.wallet_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type tx_type NOT NULL,
  amount NUMERIC(12,2) NOT NULL,
  balance_after NUMERIC(12,2),
  status tx_status NOT NULL DEFAULT 'completed',
  ref TEXT,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_wallet_tx_user ON public.wallet_transactions(user_id, created_at DESC);

-- ============ TOPUP SLIPS ============
CREATE TABLE public.topup_slips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  amount NUMERIC(12,2),
  slipok_ref TEXT UNIQUE,
  raw_response JSONB,
  status slip_status NOT NULL DEFAULT 'pending',
  reviewed_by UUID REFERENCES auth.users(id),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.topup_slips ENABLE ROW LEVEL SECURITY;

-- ============ PRODUCTS ============
CREATE TABLE public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  type product_type NOT NULL,
  price NUMERIC(12,2) NOT NULL,
  stock INTEGER NOT NULL DEFAULT 0,
  image_url TEXT,
  description TEXT,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.voucher_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  pin TEXT NOT NULL,
  serial TEXT,
  used BOOLEAN NOT NULL DEFAULT false,
  used_by UUID REFERENCES auth.users(id),
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.voucher_codes ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_voucher_product_unused ON public.voucher_codes(product_id) WHERE used = false;

-- ============ ORDERS ============
CREATE TABLE public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  total NUMERIC(12,2) NOT NULL,
  payment_method TEXT NOT NULL,
  status order_status NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id),
  qty INTEGER NOT NULL,
  price NUMERIC(12,2) NOT NULL,
  delivered_pin TEXT,
  delivered_serial TEXT
);
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

-- ============ GACHA ============
CREATE TABLE public.gacha_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  rarity gacha_rarity NOT NULL,
  value NUMERIC(12,2) NOT NULL DEFAULT 0,
  weight NUMERIC(8,4) NOT NULL DEFAULT 1,
  image_url TEXT,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.gacha_items ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.gacha_pulls (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  item_id UUID NOT NULL REFERENCES public.gacha_items(id),
  cost NUMERIC(12,2) NOT NULL,
  prize_value NUMERIC(12,2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.gacha_pulls ENABLE ROW LEVEL SECURITY;

-- ============ BOARDS ============
CREATE TABLE public.boards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  price_per_number NUMERIC(12,2) NOT NULL,
  prize NUMERIC(12,2) NOT NULL,
  total_numbers INTEGER NOT NULL DEFAULT 99,
  close_at TIMESTAMPTZ,
  active BOOLEAN NOT NULL DEFAULT true,
  winning_number INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.boards ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.board_bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  board_id UUID NOT NULL REFERENCES public.boards(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  number INTEGER NOT NULL,
  price NUMERIC(12,2) NOT NULL,
  is_winner BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (board_id, number)
);
ALTER TABLE public.board_bookings ENABLE ROW LEVEL SECURITY;

-- ============ SETTINGS ============
CREATE TABLE public.settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;

INSERT INTO public.settings (key, value) VALUES
  ('gacha_price', '{"price": 50}'::jsonb),
  ('promptpay_id', '{"id": "0812345678", "name": "GoldPay"}'::jsonb);

-- ============ TRIGGERS ============
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, email, display_name, avatar_url)
  VALUES (NEW.id, NEW.email, COALESCE(NEW.raw_user_meta_data->>'name', NEW.raw_user_meta_data->>'full_name', split_part(NEW.email,'@',1)), NEW.raw_user_meta_data->>'avatar_url');
  INSERT INTO public.wallets (user_id, balance) VALUES (NEW.id, 0);
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user');
  RETURN NEW;
END; $$;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE TRIGGER profiles_touch BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER products_touch BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER wallets_touch BEFORE UPDATE ON public.wallets FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ============ RLS POLICIES ============
-- profiles
CREATE POLICY "profiles_self_select" ON public.profiles FOR SELECT USING (auth.uid() = id OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "profiles_self_update" ON public.profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "profiles_admin_all" ON public.profiles FOR ALL USING (public.has_role(auth.uid(),'admin'));

-- user_roles
CREATE POLICY "roles_self_view" ON public.user_roles FOR SELECT USING (auth.uid() = user_id OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "roles_admin_manage" ON public.user_roles FOR ALL USING (public.has_role(auth.uid(),'admin'));

-- wallets
CREATE POLICY "wallets_self_view" ON public.wallets FOR SELECT USING (auth.uid() = user_id OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "wallets_admin_manage" ON public.wallets FOR ALL USING (public.has_role(auth.uid(),'admin'));

-- wallet_transactions
CREATE POLICY "tx_self_view" ON public.wallet_transactions FOR SELECT USING (auth.uid() = user_id OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "tx_admin_manage" ON public.wallet_transactions FOR ALL USING (public.has_role(auth.uid(),'admin'));

-- topup_slips
CREATE POLICY "slips_self_view" ON public.topup_slips FOR SELECT USING (auth.uid() = user_id OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "slips_self_insert" ON public.topup_slips FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "slips_admin_manage" ON public.topup_slips FOR ALL USING (public.has_role(auth.uid(),'admin'));

-- products (public read, admin write)
CREATE POLICY "products_public_read" ON public.products FOR SELECT USING (active = true OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "products_admin_manage" ON public.products FOR ALL USING (public.has_role(auth.uid(),'admin'));

-- voucher_codes (admin only — released via edge function)
CREATE POLICY "vouchers_admin_only" ON public.voucher_codes FOR ALL USING (public.has_role(auth.uid(),'admin'));

-- orders
CREATE POLICY "orders_self_view" ON public.orders FOR SELECT USING (auth.uid() = user_id OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "orders_admin_manage" ON public.orders FOR ALL USING (public.has_role(auth.uid(),'admin'));

CREATE POLICY "order_items_self_view" ON public.order_items FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND (o.user_id = auth.uid() OR public.has_role(auth.uid(),'admin')))
);
CREATE POLICY "order_items_admin_manage" ON public.order_items FOR ALL USING (public.has_role(auth.uid(),'admin'));

-- gacha
CREATE POLICY "gacha_items_public_read" ON public.gacha_items FOR SELECT USING (active = true OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "gacha_items_admin_manage" ON public.gacha_items FOR ALL USING (public.has_role(auth.uid(),'admin'));
CREATE POLICY "gacha_pulls_self_view" ON public.gacha_pulls FOR SELECT USING (auth.uid() = user_id OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "gacha_pulls_admin_manage" ON public.gacha_pulls FOR ALL USING (public.has_role(auth.uid(),'admin'));

-- boards
CREATE POLICY "boards_public_read" ON public.boards FOR SELECT USING (true);
CREATE POLICY "boards_admin_manage" ON public.boards FOR ALL USING (public.has_role(auth.uid(),'admin'));
CREATE POLICY "bookings_public_read" ON public.board_bookings FOR SELECT USING (true);
CREATE POLICY "bookings_admin_manage" ON public.board_bookings FOR ALL USING (public.has_role(auth.uid(),'admin'));

-- settings
CREATE POLICY "settings_public_read" ON public.settings FOR SELECT USING (true);
CREATE POLICY "settings_admin_manage" ON public.settings FOR ALL USING (public.has_role(auth.uid(),'admin'));

-- ============ STORAGE BUCKET FOR SLIPS ============
INSERT INTO storage.buckets (id, name, public) VALUES ('slips', 'slips', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "slips_user_upload" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'slips' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "slips_user_read" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'slips' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.has_role(auth.uid(),'admin')));