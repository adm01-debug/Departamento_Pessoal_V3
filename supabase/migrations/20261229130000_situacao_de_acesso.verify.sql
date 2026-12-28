-- Sidecar de verificacao da 20261229130000_situacao_de_acesso.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
SELECT CASE WHEN array_agg(column_name::text ORDER BY ordinal_position) = ARRAY['id', 'nome_completo', 'cpf', 'email_corporativo', 'data_admissao', 'status',
              'empresa_nome', 'departamento_nome', 'cargo_nome', 'empresa_id', 'data_desligamento']
            THEN 'ok' ELSE 'FALHOU: colunas da leitura entre sistemas' END
  FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'vw_colaboradores_completo';

SELECT CASE WHEN has_table_privilege('service_role', v, 'SELECT') AND NOT has_table_privilege('authenticated', v, 'SELECT') AND NOT has_table_privilege('anon', v, 'SELECT')
             AND NOT has_table_privilege('service_role', v, 'UPDATE') THEN 'ok' ELSE 'FALHOU: quem le a situacao de acesso' END
  FROM (SELECT 'public.vw_colaboradores_completo'::regclass::oid) x(v);

SELECT CASE WHEN count(*) = 0 THEN 'ok' ELSE 'FALHOU: a leitura diz mais que ativo ou desligado' END
  FROM public.vw_colaboradores_completo WHERE status::text NOT IN ('ativo', 'desligado') OR (status::text = 'ativo' AND data_desligamento IS NOT NULL);
