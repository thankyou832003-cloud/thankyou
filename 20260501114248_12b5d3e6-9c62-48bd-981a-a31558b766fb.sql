REVOKE EXECUTE ON FUNCTION public.purchase_product(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.purchase_product(uuid, integer) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.spin_gacha_box(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.spin_gacha_box(uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';