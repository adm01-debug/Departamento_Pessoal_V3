-- Desfaz a 20261229123000: retira as regras que ela criou. As que ja existiam nao mudaram.
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT tablename, policyname FROM pg_policies WHERE schemaname = 'public' AND policyname LIKE 'porta\_da\_equipe\_%'
            AND tablename IN ('metas_okrs', 'pdis', 'pdi_plano_desenvolvimento', 'inscricoes_cursos', 'treinamento_certificados', 'lotacoes', 'colaborador_lotacoes',
              'lgpd_consentimentos', 'sst_ordens_servico', 'pesquisas_respostas', 'treinamento_feedback', 'folha_auditoria') LOOP
    EXECUTE format('DROP POLICY %I ON public.%I', r.policyname, r.tablename);
  END LOOP;
END $$;
