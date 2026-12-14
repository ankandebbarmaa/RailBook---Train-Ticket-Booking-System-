-- Grant anon & authenticated read helpers needed for public train search & RLS evaluation
GRANT USAGE ON SCHEMA private TO anon, authenticated;
GRANT EXECUTE ON FUNCTION private.is_admin() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION private.calculate_segment_fare(NUMERIC, INTEGER, INTEGER, INTEGER) TO anon, authenticated;

REVOKE ALL ON FUNCTION private.generate_unique_pnr() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.guard_profile_sensitive_columns() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.guard_profile_sensitive_columns() TO authenticated;
