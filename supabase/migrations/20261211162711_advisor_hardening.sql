-- Security & Advisor Hardening: Restrict SECURITY DEFINER RPCs from anon role
REVOKE EXECUTE ON FUNCTION public.create_pending_booking(UUID, UUID, UUID, TEXT, JSONB, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_pending_booking(UUID, UUID, UUID, TEXT, JSONB, TEXT) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.process_simulated_payment(UUID, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.process_simulated_payment(UUID, TEXT, TEXT) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.cancel_booking(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_booking(UUID) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.get_admin_dashboard_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_dashboard_stats() TO authenticated;

GRANT EXECUTE ON FUNCTION public.search_trains(UUID, UUID, DATE, INTEGER, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_train_schedule_details(UUID, UUID, UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_popular_routes() TO anon, authenticated;
