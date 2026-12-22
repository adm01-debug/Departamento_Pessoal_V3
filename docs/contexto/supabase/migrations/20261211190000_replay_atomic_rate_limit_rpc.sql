-- Replay da 20260724120000_atomic_rate_limit_rpc.sql, que NUNCA foi aplicada
-- em producao: colidia de timestamp (ledger usa so o prefixo antes do
-- primeiro "_") com 20260724120000_p3_064_query_telemetry_trace_id.sql, que
-- rodou primeiro e registrou a versao "20260724120000" em
-- supabase_migrations.schema_migrations -- fazendo o workflow pular esta
-- migration silenciosamente em todas as execucoes seguintes, para sempre.
--
-- Confirmado ao vivo nesta sessao (2026-12-11): to_regprocedure para as duas
-- assinaturas de public.edge_rate_limit_check retorna NULL. O helper
-- supabase/functions/_shared/rateLimit.ts ja chama essa RPC e tem fallback
-- em memoria (checkRateLimit -> memoryFallback) quando a chamada falha, entao
-- NAO houve outage: o rate limit das edge functions esta "degradado" (nao
-- atomico entre instancias) desde que essa migration foi escrita, sem
-- ninguem perceber porque o fallback mascara o erro.
--
--
-- SITUACAO EM 14/12/2026 (por que este arquivo volta ao lote): o mesmo
-- pipeline mostrou, no dry-run de 12/12 (#1446), que a funcao EXISTE no
-- canonico (o erro "cannot remove parameter defaults from existing function"
-- so acontece sobre funcao existente) e que o ledger tem 20260724120001. As
-- duas medicoes divergem e nao ha acesso SQL direto para desempatar, por isso
-- o replay e enumerado: se a funcao faltar, ele a cria com o corpo endurecido;
-- se existir, o corpo abaixo e byte a byte o da 20260911194000 (md5 do prosrc
-- 530408da5de3ebbad25db1befec20601) e o CREATE OR REPLACE e no-op.
--
-- CORRECAO 13/12/2026: o lote canonico reprovava no dry-run com
--   ERROR: cannot remove parameter defaults from existing function
-- porque esta replay declarava p_now SEM default, enquanto o canonico tem
-- edge_rate_limit_check(p_key text, p_limit integer, p_window_sec integer,
-- p_now bigint DEFAULT NULL) desde a 20260911194000_p0_restore_atomic_rate_limit
-- (que rodou em setembro). Alem de abortar o lote inteiro, a versao antiga
-- deste arquivo REGREDIRIA o corpo endurecido: sem DEFAULT, sem os limites
-- 512/10000/86400 e sem a semantica de reset que evita thundering herd.
-- O CREATE abaixo passou a ser o corpo endurecido, byte a byte igual ao do
-- canonico (md5(prosrc) 530408da5de3ebbad25db1befec20601).
--
-- Conteudo identico ao original (T006 -- advisory lock para eliminar a
-- corrida TOCTOU do SELECT+INSERT nao-atomico).

CREATE OR REPLACE FUNCTION public.edge_rate_limit_check(
  p_key text,
  p_limit integer,
  p_window_sec integer,
  p_now bigint DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO pg_catalog, public, pg_temp
AS $function$
DECLARE
  v_now bigint := coalesce(p_now, extract(epoch FROM now())::bigint);
  v_window_start bigint;
  v_current integer;
  v_oldest bigint;
  v_allowed boolean;
BEGIN
  IF p_key IS NULL OR length(p_key) = 0 OR length(p_key) > 512 THEN
    RAISE EXCEPTION 'p_key must contain between 1 and 512 characters';
  END IF;
  IF p_limit IS NULL OR p_limit < 1 OR p_limit > 10000 THEN
    RAISE EXCEPTION 'p_limit must be between 1 and 10000';
  END IF;
  IF p_window_sec IS NULL OR p_window_sec < 1 OR p_window_sec > 86400 THEN
    RAISE EXCEPTION 'p_window_sec must be between 1 and 86400 seconds';
  END IF;

  v_window_start := v_now - p_window_sec;

  -- One transaction-scoped advisory lock per logical key removes the
  -- SELECT-count/INSERT race without globally serializing unrelated keys.
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('edge_rate_limit:' || p_key)::bigint);

  DELETE FROM public.rate_limits
   WHERE key = p_key
     AND "timestamp" < v_window_start;

  SELECT count(*)::integer, min("timestamp")
    INTO v_current, v_oldest
    FROM public.rate_limits
   WHERE key = p_key
     AND "timestamp" >= v_window_start;

  v_allowed := v_current < p_limit;
  IF v_allowed THEN
    INSERT INTO public.rate_limits (key, "timestamp") VALUES (p_key, v_now);
    v_current := v_current + 1;
    v_oldest := coalesce(v_oldest, v_now);
  END IF;

  RETURN jsonb_build_object(
    'allowed', v_allowed,
    'current', v_current,
    'limit', p_limit,
    'remaining', greatest(0, p_limit - v_current),
    -- Earliest active event expires at oldest+window. Returning v_now here
    -- makes clients retry immediately and creates a thundering herd.
    'reset', coalesce(v_oldest, v_now) + p_window_sec
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.edge_rate_limit_check(TEXT, INT, INT, BIGINT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.edge_rate_limit_check(TEXT, INT, INT, BIGINT) TO service_role;

COMMENT ON FUNCTION public.edge_rate_limit_check IS
  'Atomic sliding-window rate limit check. Uses pg_advisory_xact_lock to serialize '
  'concurrent requests for the same key, eliminating the SELECT+INSERT TOCTOU race. '
  'Replay em 20261211190000: o original (20260724120000) nunca rodou por colisao '
  'de versao do ledger com p3_064_query_telemetry_trace_id.';
