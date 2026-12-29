-- Desfaz a 20261229124000. Ficam as colunas novas (quem pediu a vaga, resumo para o gestor, dependente arquivado) e a tabela sst_regimento_papel,
-- com as regras dela: guardam trabalho ja feito.
-- Dependente arquivado volta a aparecer nas telas depois desta volta: confira a coluna arquivado_em antes de rodar.
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT tablename, policyname FROM pg_policies WHERE schemaname = 'public'
            AND policyname IN ('candidatos_do_setor', 'vaga_do_setor_altera', 'vaga_do_setor_exclui', 'dependente_arquivado_nao_aparece') LOOP
    EXECUTE format('DROP POLICY %I ON public.%I', r.policyname, r.tablename);
  END LOOP;
END $$;
DROP TRIGGER IF EXISTS trg_vaga_quem_pediu ON public.vagas;
DROP FUNCTION IF EXISTS public.fn_vaga_quem_pediu();
DROP TRIGGER IF EXISTS trg_candidatura_quem_inscreve ON public.candidaturas;
DROP FUNCTION IF EXISTS public.fn_candidatura_quem_inscreve();
DROP FUNCTION IF EXISTS public.candidatos_das_minhas_vagas(uuid);
DROP FUNCTION IF EXISTS public.vejo_candidatos_da_vaga(uuid);
DROP POLICY IF EXISTS assina_em_nome_proprio ON public.sst_regimento_assinaturas;
CREATE POLICY assina_em_nome_proprio ON public.sst_regimento_assinaturas AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.pode_gerir_rh(empresa_id) OR public.sou_o_colaborador(colaborador_id));
DROP TRIGGER IF EXISTS aa_dependente_arquiva ON public.dependentes;
DROP TRIGGER IF EXISTS audit_dependentes ON public.dependentes;
DROP FUNCTION IF EXISTS public.fn_dependente_arquiva();
DO $$ BEGIN
  EXECUTE replace(pg_get_functiondef('public.audit_delete_operation()'::regprocedure), 'NULLIF(to_jsonb(OLD) ->> ''empresa_id'', '''')::uuid', '(OLD.empresa_id)');
END $$;
DO $$ BEGIN
  EXECUTE replace(pg_get_functiondef('public.quem_substitui(uuid,date)'::regprocedure),
    'NOT (COALESCE(public.pode_gerir_rh(v_pessoa.empresa_id), false) OR COALESCE(public.sou_gestor_direto(v_pessoa.id), false))', 'NOT COALESCE(public.pode_gerir_pessoas(v_pessoa.empresa_id), false)');
END $$;
