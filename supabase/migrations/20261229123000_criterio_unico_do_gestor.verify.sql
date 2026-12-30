-- Sidecar de verificacao da 20261229123000_criterio_unico_do_gestor.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
SELECT CASE WHEN count(*) = 46 AND count(DISTINCT tablename) = 12 AND bool_and(permissive = 'RESTRICTIVE' AND COALESCE(qual, '') || COALESCE(with_check, '') !~ '(''gestor''|pode_gerir_pessoas)')
            THEN 'ok' ELSE 'FALHOU: regras do criterio unico: ' || count(*) END
  FROM pg_policies WHERE schemaname = 'public' AND policyname LIKE 'porta\_da\_equipe\_%'
   AND tablename IN ('metas_okrs', 'pdis', 'pdi_plano_desenvolvimento', 'inscricoes_cursos', 'treinamento_certificados', 'lotacoes', 'colaborador_lotacoes',
     'lgpd_consentimentos', 'sst_ordens_servico', 'pesquisas_respostas', 'treinamento_feedback', 'folha_auditoria');

SELECT CASE WHEN count(*) = 4 AND bool_and(COALESCE(qual, '') || COALESCE(with_check, '') NOT LIKE '%sou_gestor_direto%') THEN 'ok' ELSE 'FALHOU: resposta de uma pessoa aberta ao gestor' END
  FROM pg_policies WHERE schemaname = 'public' AND policyname = 'porta_da_equipe_le' AND tablename IN ('pesquisas_respostas', 'treinamento_feedback', 'lgpd_consentimentos', 'sst_ordens_servico');
