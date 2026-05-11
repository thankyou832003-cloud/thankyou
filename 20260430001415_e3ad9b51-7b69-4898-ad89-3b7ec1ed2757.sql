ALTER TABLE public.board_bookings REPLICA IDENTITY FULL;
ALTER TABLE public.boards REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.board_bookings;
ALTER PUBLICATION supabase_realtime ADD TABLE public.boards;