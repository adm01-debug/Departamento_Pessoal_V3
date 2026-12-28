-- =============================================================================
-- Sidecar de verificacao da 20261227140000_comissao_cargo_na_data.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
-- =============================================================================
SELECT CASE WHEN prosrc LIKE '%pode_gerir_rh%' THEN 'FALHOU: RH ainda ajusta a comissao' ELSE 'ok' END
  FROM pg_proc WHERE oid = 'public.comissao_pode_ajustar(uuid)'::regprocedure;

SELECT CASE WHEN count(*) = 0 THEN 'ok'
            ELSE 'FALHOU: leitura da comissao sem conferir quem ve: ' || string_agg(proname, ', ') END
  FROM pg_proc
 WHERE pronamespace = 'public'::regnamespace
   AND proname IN ('comissao_percentual_efetivo', 'comissao_por_colaborador', 'comissao_regras_listar', 'comissao_percentual_vigente')
   AND prosrc NOT LIKE '%comissao_pode_ver(%';

SELECT CASE WHEN count(*) = 3 THEN 'ok' ELSE 'FALHOU: gravacao da comissao sem conferir quem ajusta' END
  FROM pg_proc
 WHERE pronamespace = 'public'::regnamespace
   AND proname IN ('salvar_comissao_regra', 'encerrar_comissao_regra', 'arquivar_comissao_regra')
   AND prosrc LIKE '%comissao_pode_ajustar(%' AND prosrc LIKE '%auth.uid()%';

SELECT CASE WHEN count(*) = 0 THEN 'ok' ELSE 'FALHOU: ' || count(*) || ' pessoa(s) sem historico de cargo' END
  FROM public.colaboradores c
 WHERE c.empresa_id IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM public.colaborador_cargos_historico h WHERE h.colaborador_id = c.id);

SELECT CASE
  WHEN NOT (SELECT relrowsecurity AND relforcerowsecurity FROM pg_class WHERE oid = 'public.colaborador_cargos_historico'::regclass)
    THEN 'FALHOU: historico de cargo sem RLS'
  WHEN has_table_privilege('anon', 'public.colaborador_cargos_historico', 'SELECT')
    OR has_table_privilege('authenticated', 'public.colaborador_cargos_historico', 'INSERT,UPDATE,DELETE')
    OR has_table_privilege('service_role', 'public.colaborador_cargos_historico', 'INSERT,UPDATE,DELETE')
    THEN 'FALHOU: historico de cargo com permissao a mais'
  WHEN (SELECT count(*) FROM pg_trigger WHERE tgenabled = 'O' AND tgname IN (
         'trg_colaborador_cargo_historico', 'trg_colaborador_cargos_historico_protege', 'trg_colaborador_cargos_historico_protege_truncate',
         'trg_promocao_corrige_historico', 'trg_comissao_historico_publicar')) <> 5
    THEN 'FALHOU: gatilho do historico de cargo ausente'
  ELSE 'ok' END;

SELECT CASE WHEN prosrc LIKE '%colaborador_cargos_historico%' THEN 'ok' ELSE 'FALHOU: percentual ainda usa o cargo de hoje' END
  FROM pg_proc WHERE oid = 'public.comissao_resolver(uuid,uuid,date)'::regprocedure;

SELECT CASE WHEN count(*) = 1 THEN 'ok' ELSE 'FALHOU: padrao de comissao aberto a empresa' END
  FROM pg_policies WHERE schemaname = 'public' AND tablename = 'parametros_sistema' AND permissive = 'RESTRICTIVE'
   AND policyname = 'comissao_padrao_so_quem_ve' AND cmd = 'SELECT';
