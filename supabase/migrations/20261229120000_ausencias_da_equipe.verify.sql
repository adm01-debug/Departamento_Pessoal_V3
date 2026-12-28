-- Sidecar de verificacao da 20261229120000_ausencias_da_equipe.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
SELECT CASE WHEN array_agg(column_name::text ORDER BY ordinal_position) = ARRAY['colaborador_id', 'empresa_id', 'nome_completo', 'data_inicio', 'data_fim']
            THEN 'ok' ELSE 'FALHOU: a leitura de ausencias mostra coluna a mais ou a menos' END
  FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'ausencias_da_equipe';

SELECT CASE WHEN has_table_privilege('authenticated', 'public.ausencias_da_equipe', 'SELECT') AND NOT has_table_privilege('anon', 'public.ausencias_da_equipe', 'SELECT')
             AND NOT has_table_privilege('authenticated', 'public.ausencias_da_equipe', 'INSERT') AND NOT has_table_privilege('authenticated', 'public.ausencias_da_equipe', 'UPDATE')
            THEN 'ok' ELSE 'FALHOU: permissao da leitura de ausencias' END;

SELECT CASE WHEN pg_get_viewdef('public.ausencias_da_equipe'::regclass) LIKE '%colaboradores_publicos%' THEN 'ok' ELSE 'FALHOU: ausencias sem a regra de quem ve quem' END;

SELECT CASE WHEN pg_get_viewdef('public.colaboradores_publicos'::regclass) LIKE '%''ausente''::text)::%status_colaborador%' AND pg_get_functiondef('public.colaboradores_visiveis()'::regprocedure) LIKE '%THEN ''ausente'' ELSE%'
            THEN 'ok' ELSE 'FALHOU: situacao da pessoa sem a regra de ausente' END;

SELECT CASE WHEN count(*) = 1 AND bool_and(convalidated) THEN 'ok' ELSE 'FALHOU: ausente pode ser gravado no cadastro' END
  FROM pg_constraint WHERE conrelid = 'public.colaboradores'::regclass AND conname = 'colaboradores_ausente_nao_se_grava';

SELECT CASE WHEN pg_get_functiondef('public.get_indicadores_pessoal(uuid,integer,integer)'::regprocedure) LIKE '%FROM public.ausencias_da_equipe a%'
             AND NOT has_function_privilege('anon', 'public.get_indicadores_pessoal(uuid,integer,integer)', 'EXECUTE') THEN 'ok' ELSE 'FALHOU: indicadores do gestor' END;

SELECT CASE WHEN EXISTS (SELECT 1 FROM pg_enum WHERE enumtypid = 'public.status_colaborador'::regtype AND enumlabel = 'ausente') THEN 'ok' ELSE 'FALHOU: situacao ausente nao existe' END;

SELECT CASE WHEN count(*) = 1 AND bool_and(permissive = 'RESTRICTIVE' AND cmd = 'SELECT' AND qual LIKE '%motivo_perda IS NULL%' AND qual LIKE '%sou_gestor_direto%') THEN 'ok' ELSE 'FALHOU: leitura do periodo de ferias' END
  FROM pg_policies WHERE schemaname = 'public' AND tablename = 'periodos_aquisitivos' AND policyname = 'quem_le_o_periodo';

SELECT CASE WHEN count(*) = 1 AND bool_and(convalidated AND pg_get_constraintdef(oid) !~ '(atestado|licenca|ferias|falta)') THEN 'ok' ELSE 'FALHOU: o dia do ponto guarda o motivo' END
  FROM pg_constraint WHERE conrelid = 'public.registros_ponto'::regclass AND conname = 'registros_ponto_tipo_dia_check';

SELECT CASE WHEN (length(d) - length(replace(d, 'sou_gestor_direto(c.id)', ''))) / length('sou_gestor_direto(c.id)') = 2 THEN 'ok' ELSE 'FALHOU: saldo de ferias de quem nao responde ao gestor' END
  FROM pg_get_functiondef('public.get_indicadores_pessoal(uuid,integer,integer)'::regprocedure) d;
