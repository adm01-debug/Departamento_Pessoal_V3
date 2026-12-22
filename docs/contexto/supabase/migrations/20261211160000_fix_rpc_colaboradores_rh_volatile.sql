-- Etapa 056(b) - corrige volatilidade de rpc_colaboradores_rh.
--
-- Bug introduzido na migration 20261206051000_colaboradores_pii_access_no_servidor:
-- a funcao passou a ESCREVER (record_pii_access faz INSERT em pii_access_logs)
-- mas continuou marcada STABLE. O PostgREST executa funcao STABLE/IMMUTABLE em
-- transacao READ ONLY, entao o INSERT falha ("cannot execute INSERT in a
-- read-only transaction") e, sendo fail-closed, a RPC de RH para de responder
-- -- quebrando a listagem de colaboradores para quem gerencia o RH.
--
-- Fix: CREATE OR REPLACE com VOLATILE, mesma assinatura e corpo ja aplicado
-- pela migration anterior (so muda a volatilidade). Idempotente.

CREATE OR REPLACE FUNCTION public.rpc_colaboradores_rh(_empresa_id uuid)
RETURNS SETOF public.colaboradores
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_total integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'SEM_SESSAO' USING ERRCODE = '42501';
  END IF;
  IF NOT public.pode_gerir_rh(_empresa_id) THEN
    RAISE EXCEPTION 'SEM_ACESSO_AO_RH' USING ERRCODE = '42501';
  END IF;

  SELECT count(*)::integer INTO v_total
  FROM public.colaboradores c
  WHERE c.empresa_id = _empresa_id;

  IF v_total > 0 THEN
    PERFORM public.record_pii_access(
      _empresa_id,
      'colaboradores',
      'select',
      'rpc_colaboradores_rh',
      LEAST(v_total, 100000)
    );
  END IF;

  RETURN QUERY
    SELECT c.* FROM public.colaboradores c
    WHERE c.empresa_id = _empresa_id
    ORDER BY c.nome_completo;
END;
$$;

COMMENT ON FUNCTION public.rpc_colaboradores_rh(uuid) IS
  'QA-052/QA-056: colaboradores da empresa com CPF/PIS/salario REAIS, so para '
  'quem pode gerir o RH da empresa. Registra o acesso em pii_access_logs na '
  'mesma transacao (fail-closed) antes de devolver as linhas. Para qualquer '
  'outro papel use v_colaboradores_pii_projetada, que entrega mascarado.';

REVOKE ALL ON FUNCTION public.rpc_colaboradores_rh(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rpc_colaboradores_rh(uuid) TO authenticated, service_role;
