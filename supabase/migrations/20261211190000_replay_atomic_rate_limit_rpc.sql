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
-- Conteudo identico ao original (T006 -- advisory lock para eliminar a
-- corrida TOCTOU do SELECT+INSERT nao-atomico).

CREATE OR REPLACE FUNCTION public.edge_rate_limit_check(
  p_key        TEXT,
  p_limit      INT,
  p_window_sec INT,
  p_now        BIGINT
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_window_start BIGINT;
  v_count        BIGINT;
BEGIN
  IF p_key IS NULL OR length(p_key) = 0 THEN
    RAISE EXCEPTION 'p_key must be non-empty';
  END IF;
  IF p_limit < 1 THEN
    RAISE EXCEPTION 'p_limit must be >= 1';
  END IF;
  IF p_window_sec < 1 THEN
    RAISE EXCEPTION 'p_window_sec must be >= 1';
  END IF;

  v_window_start := p_now - p_window_sec;

  PERFORM pg_advisory_xact_lock(hashtext('rl:' || p_key)::bigint);

  DELETE FROM public.rate_limits
  WHERE key = p_key AND timestamp < v_window_start;

  SELECT COUNT(*) INTO v_count
  FROM public.rate_limits
  WHERE key = p_key AND timestamp >= v_window_start;

  IF v_count < p_limit THEN
    INSERT INTO public.rate_limits (key, timestamp) VALUES (p_key, p_now);
    RETURN jsonb_build_object(
      'allowed',    true,
      'current',    v_count + 1,
      'limit',      p_limit,
      'remaining',  p_limit - v_count - 1,
      'reset',      v_window_start + p_window_sec
    );
  END IF;

  RETURN jsonb_build_object(
    'allowed',    false,
    'current',    v_count,
    'limit',      p_limit,
    'remaining',  0,
    'reset',      v_window_start + p_window_sec
  );
END;
$$;

REVOKE ALL ON FUNCTION public.edge_rate_limit_check(TEXT, INT, INT, BIGINT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.edge_rate_limit_check(TEXT, INT, INT, BIGINT) TO service_role;

COMMENT ON FUNCTION public.edge_rate_limit_check IS
  'Atomic sliding-window rate limit check. Uses pg_advisory_xact_lock to serialize '
  'concurrent requests for the same key, eliminating the SELECT+INSERT TOCTOU race. '
  'Replay em 20261211190000: o original (20260724120000) nunca rodou por colisao '
  'de versao do ledger com p3_064_query_telemetry_trace_id.';