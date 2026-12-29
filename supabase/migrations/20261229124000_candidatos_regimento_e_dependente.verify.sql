-- Sidecar de verificacao da 20261229124000_candidatos_regimento_e_dependente.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
SELECT CASE WHEN count(*) = 7 AND bool_and(permissive = 'RESTRICTIVE' AND cmd = 'ALL') THEN 'ok' ELSE 'FALHOU: candidatos por setor: ' || count(*) END
  FROM pg_policies WHERE schemaname = 'public' AND policyname = 'candidatos_do_setor'
   AND tablename IN ('candidaturas', 'recrutamento_agendamentos', 'recrutamento_anotacoes', 'recrutamento_entrevistas', 'recrutamento_testes', 'triagem_notas', 'vaga_entrevistas');

SELECT CASE WHEN count(*) = 2 AND bool_and(permissive = 'RESTRICTIVE' AND qual LIKE '%vejo_candidatos_da_vaga(id)%') THEN 'ok' ELSE 'FALHOU: mudar vaga de outro setor' END
  FROM pg_policies WHERE schemaname = 'public' AND tablename = 'vagas' AND policyname IN ('vaga_do_setor_altera', 'vaga_do_setor_exclui');

SELECT CASE WHEN prosecdef AND has_function_privilege('authenticated', oid, 'EXECUTE') AND NOT has_function_privilege('anon', oid, 'EXECUTE') THEN 'ok' ELSE 'FALHOU: quem ve os candidatos' END
  FROM pg_proc WHERE oid = 'public.vejo_candidatos_da_vaga(uuid)'::regprocedure;

SELECT CASE WHEN count(*) = 1 AND bool_and(permissive = 'RESTRICTIVE' AND with_check LIKE '%sou_o_colaborador(colaborador_id)%' AND with_check NOT LIKE '%pode_gerir_rh%') THEN 'ok' ELSE 'FALHOU: assinar o regimento por outra pessoa' END
  FROM pg_policies WHERE schemaname = 'public' AND tablename = 'sst_regimento_assinaturas' AND policyname = 'assina_em_nome_proprio' AND cmd = 'INSERT';

SELECT CASE WHEN count(*) = 6 AND bool_and(tgenabled = 'O') THEN 'ok' ELSE 'FALHOU: gatilhos do dependente, da vaga, da candidatura e do regimento' END
  FROM pg_trigger WHERE (tgrelid, tgname) IN (('public.dependentes'::regclass, 'aa_dependente_arquiva'), ('public.dependentes'::regclass, 'audit_dependentes'),
    ('public.dependentes'::regclass, 'trg_audit_delete_dependentes'), ('public.vagas'::regclass, 'trg_vaga_quem_pediu'),
    ('public.candidaturas'::regclass, 'trg_candidatura_quem_inscreve'), ('public.sst_regimento_papel'::regclass, 'trg_regimento_papel_registra'));

SELECT CASE WHEN prosecdef AND has_function_privilege('authenticated', oid, 'EXECUTE') AND NOT has_function_privilege('anon', oid, 'EXECUTE')
             AND pg_get_function_result(oid) = 'TABLE(candidato_id uuid, nome text, resumo text)'
             AND EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.candidatos'::regclass AND conname = 'candidatos_resumo_sem_contato') THEN 'ok' ELSE 'FALHOU: o que o gestor ve do candidato' END
  FROM pg_proc WHERE oid = 'public.candidatos_das_minhas_vagas(uuid)'::regprocedure;

SELECT CASE WHEN c.relrowsecurity AND has_table_privilege('authenticated', c.oid, 'SELECT') AND has_table_privilege('authenticated', c.oid, 'INSERT')
             AND NOT has_table_privilege('authenticated', c.oid, 'UPDATE') AND NOT has_table_privilege('authenticated', c.oid, 'DELETE')
             AND NOT has_table_privilege('anon', c.oid, 'SELECT')
             AND (SELECT count(*) = 2 FROM pg_policies p WHERE p.schemaname = 'public' AND p.tablename = 'sst_regimento_papel' AND coalesce(p.qual, p.with_check) LIKE '%pode_gerir_rh(empresa_id)%')
            THEN 'ok' ELSE 'FALHOU: regimento assinado em papel' END
  FROM pg_class c WHERE c.oid = 'public.sst_regimento_papel'::regclass;

SELECT CASE WHEN count(*) = 1 AND bool_and(permissive = 'RESTRICTIVE' AND qual LIKE '%arquivado_em IS NULL%') THEN 'ok' ELSE 'FALHOU: dependente arquivado aparece' END
  FROM pg_policies WHERE schemaname = 'public' AND tablename = 'dependentes' AND policyname = 'dependente_arquivado_nao_aparece' AND cmd = 'SELECT';

SELECT CASE WHEN prosrc NOT LIKE '%OLD.empresa_id%' AND prosrc LIKE '%to_jsonb(OLD)%' THEN 'ok' ELSE 'FALHOU: trilha de exclusao sem empresa' END
  FROM pg_proc WHERE oid = 'public.audit_delete_operation()'::regprocedure;

SELECT CASE WHEN prosrc LIKE '%sou_gestor_direto(v_pessoa.id)%' AND prosrc NOT LIKE '%pode_gerir_pessoas(%' THEN 'ok' ELSE 'FALHOU: quem ve o substituto do cargo' END
  FROM pg_proc WHERE oid = 'public.quem_substitui(uuid,date)'::regprocedure;
