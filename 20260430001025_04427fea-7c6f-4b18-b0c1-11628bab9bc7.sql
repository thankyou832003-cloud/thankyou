ALTER TABLE public.boards
  ADD COLUMN IF NOT EXISTS draw_date DATE,
  ADD COLUMN IF NOT EXISTS auto_reopen_hours INTEGER NOT NULL DEFAULT 3,
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'open',
  ADD COLUMN IF NOT EXISTS result_keyed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS period TEXT;

CREATE TABLE IF NOT EXISTS public.board_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  board_id UUID NOT NULL REFERENCES public.boards(id) ON DELETE CASCADE,
  period TEXT,
  draw_date DATE,
  winning_number INTEGER,
  total_bookings INTEGER NOT NULL DEFAULT 0,
  total_revenue NUMERIC(12,2) NOT NULL DEFAULT 0,
  total_payout NUMERIC(12,2) NOT NULL DEFAULT 0,
  settled_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.board_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "history_public_read" ON public.board_history FOR SELECT USING (true);
CREATE POLICY "history_admin_manage" ON public.board_history FOR ALL USING (public.has_role(auth.uid(),'admin'));

-- Enable pg_cron and pg_net for scheduled auto-reopen
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;