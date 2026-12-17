CREATE OR REPLACE FUNCTION public.ponto_distancia_metros(p_lat1 numeric, p_lon1 numeric, p_lat2 numeric, p_lon2 numeric)
 RETURNS numeric
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  -- Haversine, mesma formula do cliente, em metros.
  SELECT 6371000 * 2 * asin(sqrt(
    power(sin(radians(p_lat2 - p_lat1) / 2), 2)
    + cos(radians(p_lat1)) * cos(radians(p_lat2))
      * power(sin(radians(p_lon2 - p_lon1) / 2), 2)
  ));
$function$
