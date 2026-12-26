-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'. So leitura.
SELECT CASE WHEN count(*) = 0 THEN 'ok' ELSE 'FALHOU: gestor ainda le a tabela: ' || string_agg(policyname, ', ') END
  FROM pg_policies WHERE schemaname = 'public' AND tablename = 'colaboradores'
   AND 'authenticated' = ANY (roles) AND coalesce(qual, '') LIKE '%pode_gerir_pessoas%';
SELECT CASE WHEN count(*) = 1 THEN 'ok' ELSE 'FALHOU: visao mascarada nao usa colaboradores_visiveis' END
  FROM pg_class WHERE oid = 'public.v_colaboradores_pii_projetada'::regclass
   AND 'security_invoker=true' = ANY (reloptions) AND pg_get_viewdef(oid) LIKE '%colaboradores_visiveis()%';
SELECT CASE WHEN prosrc !~* '''(cpf|cpf_last4|cpf_hash|rg|pis_pasep|salario_base|conta|agencia|pix_chave|data_nascimento|nome_mae|celular|telefone|email|email_pessoal|observacoes|metadata)'',\s*c\.'
  THEN 'ok' ELSE 'FALHOU: coluna pessoal na lista do gestor' END
  FROM pg_proc WHERE oid = 'public.colaboradores_visiveis()'::regprocedure;
SELECT CASE WHEN array_agg(column_name::text ORDER BY column_name) =
    ARRAY['cargo', 'departamento', 'empresa_id', 'foto_url', 'id', 'matricula', 'nome_completo', 'status']
  THEN 'ok' ELSE 'FALHOU: colunas do diretorio' END
  FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'colaboradores_publicos';
SELECT CASE WHEN bool_or(has_table_privilege('anon', v, 'SELECT')) THEN 'FALHOU: visitante le visao' ELSE 'ok' END
  FROM unnest(ARRAY['public.colaboradores_publicos', 'public.cargos_publicos', 'public.v_colaboradores_pii_projetada']) v;
SELECT CASE WHEN count(*) = 11 THEN 'ok' ELSE 'FALHOU: visoes do ponto no diretorio: ' || count(*) END
  FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind = 'v'
   AND relname IN ('excecoes_ponto', 'pontos_abertos', 'vw_batidas_dia', 'vw_batidas_resumo', 'vw_espelho_ponto_mensal',
     'vw_folha_ponto_mensal', 'vw_kpi_ponto_resumo', 'vw_saldo_compensacao_mensal', 'vw_alertas_compensacao',
     'vw_banco_horas_saldo', 'vw_dashboard_time')
   AND 'security_invoker=true' = ANY (reloptions) AND pg_get_viewdef(oid) LIKE '%colaboradores_publicos%';
SELECT CASE WHEN count(*) = 8 THEN 'ok' ELSE 'FALHOU: tabelas de trabalho do gestor: ' || count(*) END
  FROM pg_policies WHERE schemaname = 'public' AND policyname = 'equipe_do_gestor';
SELECT CASE WHEN count(*) = 1 THEN 'ok' ELSE 'FALHOU: arquivos de pessoa sem trava' END
  FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects'
   AND policyname = 'arquivos_de_pessoa_rh_ou_dono' AND permissive = 'RESTRICTIVE' AND cmd = 'ALL';
SELECT CASE WHEN count(*) = 2 THEN 'ok' ELSE 'FALHOU: cargos ou anexos de contestacao' END
  FROM pg_policies WHERE schemaname = 'public' AND permissive = 'RESTRICTIVE'
   AND policyname IN ('cargos_salario_so_rh', 'contestacao_anexos_rh_ou_autor');
SELECT CASE WHEN count(*) = 0 THEN 'ok' ELSE 'FALHOU: programacao de ferias depende de auth.users' END
  FROM pg_policies WHERE schemaname = 'public' AND tablename = 'ferias_programacao' AND qual LIKE '%users%';
SELECT CASE WHEN count(*) = 0 THEN 'ok' ELSE 'FALHOU: gestor com folha, admissao ou desligamento na matriz' END
  FROM public.permissions WHERE role = 'gestor' AND allowed
   AND (resource, action) IN (('folha', 'read'), ('colaboradores', 'update'), ('admissoes', 'read'),
                              ('admissoes', 'update'), ('desligamentos', 'read'));
