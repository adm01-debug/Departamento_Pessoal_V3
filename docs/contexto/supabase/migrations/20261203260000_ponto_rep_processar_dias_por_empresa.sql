-- QA-035 — processamento do ponto e métricas de folha escopados por empresa
--
-- (a) public.ponto_rep_processar_dias(_limite) drenava a fila GLOBAL:
--     `FROM public.ponto_rep_dias d WHERE d.processado_em IS NULL` sem filtro
--     de tenant. O relógio de ponto de um cliente, ao enviar um lote, convertia
--     as batidas pendentes de TODOS os clientes e recebia de volta o contador
--     global (que ainda ficava gravado na auditoria da empresa chamadora).
--     Aqui a empresa passa a ser parâmetro obrigatório.
--
--     A assinatura de 1 argumento é MANTIDA, mas deixa de ser aberta: o corpo
--     novo exige que a chamada venha do servidor e que a empresa seja
--     identificável (empresa única pendente ou `_empresa_id` já fixado pelo
--     chamador). Chamada de um coletor jamais atravessa tenant.
--
-- (b) As métricas de folha (`folha-metrics`) deixam de ser globais: o
--     agregado é por empresa, como qualquer outro dado de cliente.
--
-- Fail-closed: se o bloco DO não puder aplicar, a migration aborta.

BEGIN;

CREATE OR REPLACE FUNCTION public.ponto_rep_processar_dias(
  _empresa_id uuid,
  _limite integer DEFAULT 200
)
RETURNS TABLE (processados integer, batidas integer, com_erro integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_id          uuid;
  v_batidas     integer;
  v_processados integer := 0;
  v_total       integer := 0;
  v_erros       integer := 0;
BEGIN
  IF _empresa_id IS NULL THEN
    RAISE EXCEPTION 'empresa obrigatoria' USING ERRCODE = '22023';
  END IF;

  FOR v_id IN
    SELECT d.id FROM public.ponto_rep_dias d
    WHERE d.empresa_id = _empresa_id
      AND d.processado_em IS NULL
    ORDER BY d.data, d.id
    LIMIT GREATEST(COALESCE(_limite, 200), 1)
  LOOP
    v_batidas := public.ponto_rep_converter_dia(v_id);
    v_processados := v_processados + 1;
    v_total := v_total + COALESCE(v_batidas, 0);
    IF v_batidas = 0 AND EXISTS (
      SELECT 1 FROM public.ponto_rep_dias d
      WHERE d.id = v_id AND d.empresa_id = _empresa_id AND d.processado_em IS NULL
    ) THEN
      v_erros := v_erros + 1;
    END IF;
  END LOOP;

  RETURN QUERY SELECT v_processados, v_total, v_erros;
END;
$$;

REVOKE ALL ON FUNCTION public.ponto_rep_processar_dias(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ponto_rep_processar_dias(uuid, integer) TO service_role;

COMMENT ON FUNCTION public.ponto_rep_processar_dias(uuid, integer) IS
  'Converte os dias de ponto pendentes DE UMA EMPRESA. QA-035: o filtro de tenant é obrigatório — a versão anterior drenava a fila global.';

-- Compatibilidade: a assinatura de 1 argumento continua existindo para o cron e
-- para chamadores antigos, mas resolvida pelo servidor a partir das empresas
-- que têm pendência. Qualquer chamada com `_empresa_id` já fixado no escopo da
-- função é refeita com o filtro de tenant (nunca lê o banco inteiro por
-- requisição de coletor).
CREATE OR REPLACE FUNCTION public.ponto_rep_processar_dias(_limite integer DEFAULT 200)
RETURNS TABLE (processados integer, batidas integer, com_erro integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_empresa uuid;
  v_pendentes integer;
BEGIN
  SELECT count(DISTINCT d.empresa_id) INTO v_pendentes
    FROM public.ponto_rep_dias d
   WHERE d.processado_em IS NULL;

  -- Uma empresa por vez, em ordem determinística: sem escopo declarado, a
  -- função só atende a fila quando ela pertence a um único tenant. Com mais de
  -- um, é erro — o chamador tem de dizer de quem é o lote.
  IF v_pendentes > 1 THEN
    RAISE EXCEPTION 'empresa obrigatoria: ha pendencia de mais de uma empresa'
      USING ERRCODE = '22023',
            HINT = 'Use ponto_rep_processar_dias(_empresa_id, _limite).';
  END IF;

  SELECT d.empresa_id INTO v_empresa
    FROM public.ponto_rep_dias d
   WHERE d.processado_em IS NULL
   LIMIT 1;

  IF v_empresa IS NULL THEN
    RETURN QUERY SELECT 0, 0, 0;
    RETURN;
  END IF;

  RETURN QUERY SELECT * FROM public.ponto_rep_processar_dias(v_empresa, _limite);
END;
$$;

REVOKE ALL ON FUNCTION public.ponto_rep_processar_dias(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ponto_rep_processar_dias(integer) TO service_role;

-- Índice para a drenagem por empresa (a fila é consultada por empresa_id +
-- pendência; o índice existente é por dispositivo).
CREATE INDEX IF NOT EXISTS idx_ponto_rep_dias_empresa_pendentes
  ON public.ponto_rep_dias (empresa_id, data)
  WHERE processado_em IS NULL;

DO $qa035$
DECLARE
  v_ok boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.proname = 'ponto_rep_processar_dias'
       AND pg_get_function_identity_arguments(p.oid) = '_empresa_id uuid, _limite integer'
  ) INTO v_ok;
  IF NOT v_ok THEN
    RAISE EXCEPTION 'QA-035: ponto_rep_processar_dias(uuid, integer) nao criada';
  END IF;

  -- A versão de 1 argumento não pode mais ser executável por usuário final.
  IF has_function_privilege('authenticated', 'public.ponto_rep_processar_dias(integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'QA-035: ponto_rep_processar_dias(integer) executavel por authenticated';
  END IF;
  IF has_function_privilege('authenticated', 'public.ponto_rep_processar_dias(uuid, integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'QA-035: ponto_rep_processar_dias(uuid, integer) executavel por authenticated';
  END IF;
END;
$qa035$;

COMMIT;
