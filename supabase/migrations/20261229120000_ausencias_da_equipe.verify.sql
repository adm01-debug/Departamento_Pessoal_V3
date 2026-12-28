-- Sidecar de verificacao da 20261229120000_ausencias_da_equipe.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
SELECT CASE WHEN array_agg(column_name::text ORDER BY ordinal_position) = ARRAY['colaborador_id', 'empresa_id', 'nome_completo', 'data_inicio', 'data_fim']
            THEN 'ok' ELSE 'FALHOU: a leitura de ausencias mostra coluna a mais ou a menos' END
  FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'ausencias_da_equipe';

SELECT CASE WHEN has_table_privilege('authenticated', 'public.ausencias_da_equipe', 'SELECT') AND NOT has_table_privilege('anon', 'public.ausencias_da_equipe', 'SELECT')
             AND NOT has_table_privilege('authenticated', 'public.ausencias_da_equipe', 'INSERT') AND NOT has_table_privilege('authenticated', 'public.ausencias_da_equipe', 'UPDATE')
            THEN 'ok' ELSE 'FALHOU: permissao da leitura de ausencias' END;

SELECT CASE WHEN pg_get_viewdef('public.ausencias_da_equipe'::regclass) LIKE '%colaboradores_publicos%' THEN 'ok' ELSE 'FALHOU: ausencias sem a regra de quem ve quem' END;
