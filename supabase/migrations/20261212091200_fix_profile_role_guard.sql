-- Fix: Trigger guard must be SECURITY INVOKER so current_user reflects the calling role ('authenticated' vs 'postgres'/'service_role')
CREATE OR REPLACE FUNCTION private.guard_profile_sensitive_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO ''
AS $$
BEGIN
  IF (NEW.role IS DISTINCT FROM OLD.role OR NEW.active IS DISTINCT FROM OLD.active) THEN
    IF current_user NOT IN ('postgres', 'supabase_admin', 'service_role')
       AND NOT private.is_admin() THEN
      RAISE EXCEPTION 'Only administrators can modify account role or active status.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
