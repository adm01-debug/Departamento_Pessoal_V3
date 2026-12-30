-- audit-migration-style: ephemeral-test
-- Sidecar de verificacao da 20261228172000_usa_sistema_e_email_corporativo.

SELECT CASE WHEN count(*) <> 1 THEN 'FALHOU: colaboradores sem usa_sistema' ELSE 'ok' END
  FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'colaboradores' AND column_name = 'usa_sistema' AND data_type = 'boolean';

SELECT CASE WHEN pg_get_viewdef('public.vw_colaboradores_situacao_cadastro'::regclass) !~ 'email_corporativo_repetido' THEN 'FALHOU: lista do RH sem o e-mail corporativo'
            WHEN pg_get_viewdef('public.vw_colaboradores_situacao_cadastro'::regclass) !~ 'cidade_do_departamento' THEN 'FALHOU: lista do RH perdeu itens' ELSE 'ok' END;

SELECT CASE WHEN has_function_privilege('anon', 'public.colaborador_email_corporativo(public.colaboradores)', 'EXECUTE') THEN 'FALHOU: anon le e-mail' ELSE 'ok' END;
