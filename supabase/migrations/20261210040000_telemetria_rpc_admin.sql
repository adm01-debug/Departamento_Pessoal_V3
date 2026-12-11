-- Etapa 236 do QA (FN-08): da a /admin/telemetria a porta de servidor que ela
-- nunca teve -- dp_telemetria_listar e dp_telemetria_purgar -- em vez de
-- conceder a `authenticated` a tabela que a 20260912209000 revogou de proposito.
--
-- O DEFEITO. src/pages/AdminTelemetriaPage.tsx le a tabela direto com o cliente
-- do navegador:
--   linha  71: supabase.from('query_telemetry').select('*').gte(...).lte(...)
--   linha 101: supabase.from('query_telemetry').delete().lt('created_at', ...)
-- e `authenticated` nao tem privilegio nenhum em public.query_telemetry
-- (has_column_privilege = false nas 15 colunas, medido no canonico em
-- 09/12/2026). Resultado: a pagina inteira -- cards, graficos, top offenders,
-- tabela, export CSV e o botao de limpeza -- devolve `42501 permission denied`.
--
-- POR QUE A CORRECAO NAO E UM GRANT. Aqui, diferente da etapa 235, o REVOKE e
-- DELIBERADO e esta escrito na 20260912209000_p1_tenant_telemetry_contract.sql:
--   REVOKE ALL ON public.query_telemetry FROM PUBLIC, anon, authenticated;
--   GRANT ALL ON public.query_telemetry TO service_role;
-- sob o titulo "attach bridge telemetry to its tenant and prevent cross-company
-- KPIs". E a policy que sobrou para `authenticated`
-- ("Service role and admins can view telemetry", FOR SELECT, USING
-- is_admin(auth.uid())) NAO filtra empresa: um GRANT SELECT faria todo admin ler
-- a telemetria de todas as empresas -- exatamente o que aquela migration
-- impediu. Conceder seria desfazer um conserto, nao destravar uma tela.
--
-- E JA EXISTE get_query_telemetry? Existe, mas nao serve: ela devolve
-- (query_sample, calls, mean_ms, max_ms, total_ms, cache_hit_pct), que e
-- agregado de pg_stat_statements, nao linha de public.query_telemetry. A tela
-- precisa de operation, table_name, rpc_name, duration_ms, severity,
-- error_message, trace_id por linha. Nunca houve caminho de servidor para isso.
--
-- O QUE AS DUAS FUNCOES GARANTEM, e o gate audit:secdef enxerga isso pelos
-- marcadores is_admin e pertence_a_empresa dentro do corpo:
--  1. papel: sem is_admin(auth.uid()) as duas levantam 42501. O admin do tenant
--     e quem opera a pagina; nenhum outro papel chega as linhas.
--  2. tenant: so linhas com pertence_a_empresa(empresa_id). As 66 linhas
--     historicas com empresa_id NULL (de antes de a coluna existir; 84 linhas no
--     total hoje) entram tambem, porque nao sao atribuiveis a tenant nenhum e
--     sem elas a pagina nasce quase vazia -- mas nelas user_id volta NULL, para
--     que uma linha sem empresa nunca identifique usuario de outra empresa.
--  3. volume: LIMIT com teto rigido de 2000, para que a funcao nao possa ser
--     usada como despejo da tabela inteira. A tela pede 500.
--  4. purga: o corte tem de ser anterior a 24h. A tela manda 7 dias; o teto
--     impede que uma chamada forjada apague a telemetria viva, que e justamente
--     a que serve para investigar incidente em andamento.
--
-- ESCRITA CONTINUA SO DO SERVIDOR: nenhum GRANT de tabela e concedido aqui, e a
-- policy de INSERT segue exclusiva de service_role.
--
-- REVERSAO. DROP FUNCTION public.dp_telemetria_listar(timestamptz, timestamptz, text, integer);
--           DROP FUNCTION public.dp_telemetria_purgar(timestamptz);

BEGIN;

DO $preflight$
BEGIN
  IF to_regclass('public.query_telemetry') IS NULL THEN
    RAISE EXCEPTION 'etapa 236 exige public.query_telemetry';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                  WHERE n.nspname = 'public' AND p.proname = 'is_admin') THEN
    RAISE EXCEPTION 'etapa 236 exige public.is_admin';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                  WHERE n.nspname = 'public' AND p.proname = 'pertence_a_empresa') THEN
    RAISE EXCEPTION 'etapa 236 exige public.pertence_a_empresa';
  END IF;
END
$preflight$;

CREATE OR REPLACE FUNCTION public.dp_telemetria_listar(
  _de timestamptz,
  _ate timestamptz,
  _severidade text DEFAULT NULL,
  _limite integer DEFAULT 500
)
RETURNS TABLE (
  id uuid,
  operation text,
  table_name text,
  rpc_name text,
  duration_ms integer,
  record_count integer,
  query_limit integer,
  query_offset integer,
  count_mode text,
  severity text,
  error_message text,
  user_id uuid,
  created_at timestamptz,
  trace_id text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'telemetria: somente admin' USING ERRCODE = '42501';
  END IF;

  IF _de IS NULL OR _ate IS NULL OR _ate < _de THEN
    RAISE EXCEPTION 'telemetria: intervalo invalido' USING ERRCODE = '22023';
  END IF;

  RETURN QUERY
  SELECT t.id,
         t.operation,
         t.table_name,
         t.rpc_name,
         t.duration_ms,
         t.record_count,
         t.query_limit,
         t.query_offset,
         t.count_mode,
         t.severity,
         t.error_message,
         CASE WHEN t.empresa_id IS NULL THEN NULL::uuid ELSE t.user_id END,
         t.created_at,
         t.trace_id
    FROM public.query_telemetry t
   WHERE (t.empresa_id IS NULL OR public.pertence_a_empresa(t.empresa_id))
     AND t.created_at >= _de
     AND t.created_at <= _ate
     AND (_severidade IS NULL OR t.severity = _severidade)
   ORDER BY t.created_at DESC
   LIMIT LEAST(GREATEST(COALESCE(_limite, 500), 1), 2000);
END
$fn$;

CREATE OR REPLACE FUNCTION public.dp_telemetria_purgar(_antes timestamptz)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_removidas integer;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'telemetria: somente admin' USING ERRCODE = '42501';
  END IF;

  IF _antes IS NULL OR _antes > now() - interval '24 hours' THEN
    RAISE EXCEPTION 'telemetria: o corte da purga precisa ser anterior a 24h' USING ERRCODE = '22023';
  END IF;

  DELETE FROM public.query_telemetry t
   WHERE t.created_at < _antes
     AND (t.empresa_id IS NULL OR public.pertence_a_empresa(t.empresa_id));

  GET DIAGNOSTICS v_removidas = ROW_COUNT;
  RETURN v_removidas;
END
$fn$;

REVOKE ALL ON FUNCTION public.dp_telemetria_listar(timestamptz, timestamptz, text, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.dp_telemetria_listar(timestamptz, timestamptz, text, integer) FROM anon;
GRANT EXECUTE ON FUNCTION public.dp_telemetria_listar(timestamptz, timestamptz, text, integer) TO authenticated;

REVOKE ALL ON FUNCTION public.dp_telemetria_purgar(timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.dp_telemetria_purgar(timestamptz) FROM anon;
GRANT EXECUTE ON FUNCTION public.dp_telemetria_purgar(timestamptz) TO authenticated;

COMMENT ON FUNCTION public.dp_telemetria_listar(timestamptz, timestamptz, text, integer) IS
  'Etapa 236: porta de leitura de public.query_telemetry para /admin/telemetria. Exige is_admin(auth.uid()); filtra por pertence_a_empresa(empresa_id) e aceita linhas historicas sem empresa com user_id mascarado; teto de 2000 linhas.';
COMMENT ON FUNCTION public.dp_telemetria_purgar(timestamptz) IS
  'Etapa 236: purga por tenant de public.query_telemetry. Exige is_admin(auth.uid()) e corte anterior a 24h; devolve o numero de linhas removidas.';

COMMIT;
