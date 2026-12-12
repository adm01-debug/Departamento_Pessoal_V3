-- Etapa 056(a) - o registro de acesso a PII passa a existir no servidor.
--
-- Estado anterior: a unica trilha de "quem consultou dado pessoal" (LGPD art.
-- 37) era `src/services/piiAccessLogService.ts`, chamada DELA tela. Duas
-- consequencias, as duas medidas no codigo:
--   1. quem le os mesmos campos por POST direto no gateway nao passa pela tela
--      e nao aparece na trilha;
--   2. bloquear a chamada da RPC `record_pii_access` no DevTools apagava o
--      registro sem impedir a leitura -- a tela seguia funcionando, porque o
--      `catch {}` do servico engole qualquer falha de proposito.
-- Ou seja: o controle de LGPD vivia do lado errado da fronteira.
--
-- Depois: a RPC que entrega CPF/PIS/salario REAIS
-- (`public.rpc_colaboradores_rh`, criada na etapa 052) registra o acesso na
-- MESMA transacao, antes de devolver as linhas. A chamada do navegador
-- continua existindo, mas apenas como complemento (da o contexto da tela);
-- ela deixou de ser a unica fonte.
--
-- FAIL-CLOSED, de proposito: se o registro falhar, a leitura falha. A trilha
-- que pode ser desligada pelo proprio interessado nao e trilha. As duas
-- validacoes de `record_pii_access` que poderiam recusar aqui sao
-- `AUTH_REQUIRED` (a RPC ja exige `auth.uid()`) e `TENANT_FORBIDDEN`
-- (`user_belongs_to_empresa`) -- e quem NAO pertence a empresa mas consegue
-- gerir o RH dela e exatamente o caso que a trilha precisa capturar, nao o
-- caso que ela deve tolerar.
--
-- Idempotente: `CREATE OR REPLACE` da mesma assinatura; nao mexe em grants.

-- VOLATILE, de proposito: a versao gravada na primeira aplicacao (etapa 052)
-- era STABLE, mas esta RPC ESCREVE -- chama record_pii_access, que faz INSERT em
-- pii_access_logs. STABLE e errado aqui por dois motivos:
--   (1) o PostgREST executa funcao STABLE/IMMUTABLE em transacao READ ONLY, o
--       INSERT falha com "cannot execute INSERT in a read-only transaction" e,
--       sendo fail-closed, a RPC de RH para de responder;
--   (2) o planner pode deduplicar/reordenar chamadas STABLE, o que suprimiria
--       o registro da trilha -- justamente o que a etapa 056 quer garantir.
-- O banco canonico ja esta VOLATILE (medido em 2026-12-12: provolatile = 'v';
-- o ledger diz 20261206051000 aplicada). O arquivo do repo ficou para tras e
-- faria o replay regredir a funcao. O .verify.sql abaixo reprova se nao for 'v'.
CREATE OR REPLACE FUNCTION public.rpc_colaboradores_rh(_empresa_id uuid)
RETURNS SETOF public.colaboradores
LANGUAGE plpgsql
VOLATILE  -- grava em pii_access_logs via record_pii_access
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

  -- QA-056(a): registro antes da entrega. `registro_count` respeita o CHECK da
  -- tabela (1..100000); empresa sem colaborador nao gera linha de trilha.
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
