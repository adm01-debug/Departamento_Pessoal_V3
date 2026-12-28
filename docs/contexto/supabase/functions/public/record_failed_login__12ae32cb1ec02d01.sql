CREATE OR REPLACE FUNCTION public.record_failed_login()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
    INSERT INTO public.login_rate_limits AS l (identifier, identifier_type, failed_attempts)
    VALUES (NEW.ip_address, 'ip', 1)
    ON CONFLICT (identifier, identifier_type) DO UPDATE
      SET failed_attempts = l.failed_attempts + 1, last_attempt_at = now(), updated_at = now();
    RETURN NEW;
END;
$function$
