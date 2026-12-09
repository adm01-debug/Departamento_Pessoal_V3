-- QA-056(a): a RPC que entrega PII tem de registrar o acesso no servidor.
-- Sem o `record_pii_access` dentro dela, a trilha volta a depender do navegador.
DO $verify$
DECLARE
  v_def text;
BEGIN
  IF to_regprocedure('public.rpc_colaboradores_rh(uuid)') IS NULL THEN
    RAISE EXCEPTION 'QA-056: falta a funcao public.rpc_colaboradores_rh(uuid)';
  END IF;

  SELECT pg_get_functiondef('public.rpc_colaboradores_rh(uuid)'::regprocedure) INTO v_def;

  IF position('record_pii_access' IN v_def) = 0 THEN
    RAISE EXCEPTION 'QA-056: a RPC nao registra o acesso a PII no servidor';
  END IF;
  -- A tabela aparece na definicao de `record_pii_access`, nao na da RPC (que
  -- so a chama). A assercao antiga comparava a string errada e reprovava o
  -- proprio conserto; aqui conferimos o destino real do registro.
  IF to_regprocedure('public.record_pii_access(uuid, text, text, text, integer)') IS NULL THEN
    RAISE EXCEPTION 'QA-056: falta a funcao public.record_pii_access(uuid, text, text, text, integer)';
  END IF;
  SELECT pg_get_functiondef('public.record_pii_access(uuid, text, text, text, integer)'::regprocedure)
    INTO v_def;
  IF position('pii_access_logs' IN v_def) = 0 THEN
    RAISE EXCEPTION 'QA-056: record_pii_access nao grava em pii_access_logs';
  END IF;
  SELECT pg_get_functiondef('public.rpc_colaboradores_rh(uuid)'::regprocedure) INTO v_def;
  IF position('pode_gerir_rh' IN v_def) = 0 THEN
    RAISE EXCEPTION 'QA-056: a guarda de papel da etapa 052 se perdeu';
  END IF;

  -- A trilha so vale se o registro acontecer ANTES do RETURN QUERY.
  IF position('record_pii_access' IN v_def) > position('RETURN QUERY' IN v_def) THEN
    RAISE EXCEPTION 'QA-056: o registro acontece depois da entrega -- nao protege nada';
  END IF;

  -- A RPC escreve (INSERT via record_pii_access): STABLE a poria em transacao
  -- READ ONLY no PostgREST e, sendo fail-closed, a derrubaria.
  IF (SELECT provolatile FROM pg_proc WHERE oid = 'public.rpc_colaboradores_rh(uuid)'::regprocedure) <> 'v' THEN
    RAISE EXCEPTION 'QA-056: rpc_colaboradores_rh precisa ser VOLATILE (ela grava em pii_access_logs)';
  END IF;

  IF NOT has_function_privilege('authenticated', 'public.rpc_colaboradores_rh(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'QA-056: authenticated perdeu o EXECUTE da RPC de RH';
  END IF;
  IF has_function_privilege('anon', 'public.rpc_colaboradores_rh(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'QA-056: anon consegue executar a RPC de RH';
  END IF;
END
$verify$;
