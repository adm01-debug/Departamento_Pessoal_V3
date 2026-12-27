-- =============================================================================
-- Sidecar de verificacao da 20261228100000_estrutura_por_cargo.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
-- =============================================================================
SELECT CASE WHEN count(*) = 1 THEN 'ok' ELSE 'FALHOU: vinculo representante ausente' END
  FROM pg_enum WHERE enumtypid = 'public.tipo_contrato'::regtype AND enumlabel = 'representante';

SELECT CASE WHEN count(*) = 7 THEN 'ok' ELSE 'FALHOU: representante ainda entra no ponto, no banco de horas, nas ferias ou na folha' END
  FROM pg_trigger WHERE tgname = 'trg_representante_fora_da_clt' AND tgenabled = 'O';

SELECT CASE WHEN count(*) = 3 AND bool_and(relrowsecurity AND relforcerowsecurity) THEN 'ok' ELSE 'FALHOU: tabela da estrutura sem RLS' END
  FROM pg_class WHERE oid IN ('public.cargos_substitutos'::regclass, 'public.departamentos_de_para'::regclass, 'public.comissao_destinos'::regclass);

SELECT CASE WHEN count(*) = 0 THEN 'ok' ELSE 'FALHOU: anon alcanca a estrutura' END
  FROM unnest(ARRAY['public.cargos_substitutos', 'public.departamentos_de_para', 'public.comissao_destinos']) t WHERE has_table_privilege('anon', t, 'SELECT');

SELECT CASE WHEN count(*) = 2 THEN 'ok' ELSE 'FALHOU: chefia nao acompanha o cargo' END
  FROM pg_trigger WHERE tgname = 'trg_chefia_acompanha_cargo' AND tgenabled = 'O';

SELECT CASE WHEN has_function_privilege('anon', 'public.estrutura_carregar(uuid,jsonb,boolean)', 'EXECUTE')
              OR has_function_privilege('anon', 'public.quem_substitui(uuid,date)', 'EXECUTE')
              OR has_function_privilege('authenticated', 'public.avisar_rh_cadastro_pendente()', 'EXECUTE')
              OR has_function_privilege('authenticated', 'public.fn_responsavel_pelo_cargo(uuid[])', 'EXECUTE')
            THEN 'FALHOU: funcao da estrutura com permissao errada' ELSE 'ok' END;

SELECT CASE WHEN pg_get_viewdef('public.vw_colaboradores_situacao_cadastro'::regclass) LIKE '%tipo_contrato_do_cargo%'
              AND 'security_invoker=true' = ANY (reloptions) THEN 'ok' ELSE 'FALHOU: pendencia de vinculo ausente' END
  FROM pg_class WHERE oid = 'public.vw_colaboradores_situacao_cadastro'::regclass;

SELECT CASE WHEN has_function_privilege('anon', 'public.definir_substitutos_do_cargo(uuid,uuid[],boolean)', 'EXECUTE') THEN 'FALHOU: anon define substituto'
            WHEN (SELECT prosecdef FROM pg_proc WHERE oid = 'public.definir_substitutos_do_cargo(uuid,uuid[],boolean)'::regprocedure) THEN 'FALHOU: definir substituto fora das politicas' ELSE 'ok' END;
