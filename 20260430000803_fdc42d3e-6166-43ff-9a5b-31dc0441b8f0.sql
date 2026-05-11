-- Lock down search_path on existing functions and revoke public execute
ALTER FUNCTION public.handle_new_user() SET search_path = public;
ALTER FUNCTION public.touch_updated_at() SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.touch_updated_at() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.has_role(UUID, app_role) FROM PUBLIC, anon;
-- has_role must remain executable by authenticated since it's used inside RLS via SECURITY DEFINER context, but RLS calls it as the function owner; safe to revoke from authenticated too
REVOKE EXECUTE ON FUNCTION public.has_role(UUID, app_role) FROM authenticated;