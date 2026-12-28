-- Sidecar de verificacao da 20261230100000_gestor_so_da_equipe.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
SELECT CASE WHEN count(*) = 35 AND bool_and(permissive = 'RESTRICTIVE') THEN 'ok' ELSE 'FALHOU: regra da equipe em ' || count(*) || ' tabelas' END
  FROM pg_policies WHERE schemaname = 'public' AND policyname = 'gestor_da_equipe';

SELECT CASE WHEN pg_get_viewdef('public.colaboradores_publicos'::regclass) LIKE '%pode_editar_colaborador(%'
             AND pg_get_viewdef('public.colaboradores_publicos'::regclass) NOT LIKE '%pode_gerir_pessoas(%'
             AND pg_get_viewdef('public.colaboradores_publicos'::regclass) LIKE '%''ausente''::text)::%status_colaborador%' THEN 'ok' ELSE 'FALHOU: diretorio sem a regra da equipe ou da situacao' END;

SELECT CASE WHEN count(*) = 14 AND bool_and(prosrc LIKE '%pode_editar_colaborador(%') AND bool_and(prosrc NOT LIKE '%pode_gerir_pessoas(%') THEN 'ok' ELSE 'FALHOU: funcao sem a regra da equipe' END
  FROM pg_proc WHERE pronamespace = 'public'::regnamespace AND proname IN (
    'colaboradores_visiveis', 'pode_decidir_ajuste_ponto', 'aprovar_despesa', 'rejeitar_despesa', 'programacao_ferias_aprovar_gestor', 'programacao_ferias_mover',
    'programacao_ferias_rejeitar', 'medida_aprovar', 'medida_rejeitar', 'solicitar_adiantamento_13_ferias', 'quem_substitui', 'get_colaborador_banco_horas',
    'colaborador_usa_relogio_por_id', 'pode_ver_arquivo_de_pessoa');
