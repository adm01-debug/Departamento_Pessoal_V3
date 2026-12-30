-- Sidecar de 20261223120000_remove_residuo_bitrix24.sql. SO LEITURA.
--
-- CONTRATO DO GATE (.github/workflows/canonical-migrations.yml, passo
-- "Verificar sidecars das migracoes"): a saida roda com `psql -At`, entao toda
-- linha nao vazia precisa ser exatamente `ok` -- por isso cada assercao e um
-- SELECT que emite UMA linha de uma coluna.
--
-- REGRA DO DONO (30/12/2026): esta migration NAO apaga tabela nem coluna. O
-- sidecar prova o estado FINAL: o objeto continua no banco, marcado como
-- morto no catalogo, e nenhum caminho de leitura ou de retencao o usa mais.

-- 1. As tabelas do Bitrix24 continuam existindo (preservadas).
SELECT CASE WHEN count(*) = 2 THEN 'ok'
            ELSE 'falha: tabelas bitrix24_* ausentes: esperadas 2, achadas ' || count(*)::text
       END
FROM information_schema.tables
WHERE table_schema = 'public' AND table_name IN ('bitrix24_config', 'bitrix24_sync_logs');

-- 2. A sequence da configuracao continua no banco.
SELECT CASE WHEN count(*) = 1 THEN 'ok'
            ELSE 'falha: bitrix24_config_id_seq nao existe mais'
       END
FROM information_schema.sequences
WHERE sequence_schema = 'public' AND sequence_name = 'bitrix24_config_id_seq';

-- 3. As 3 colunas de vinculo continuam em colaboradores, todas vivas.
SELECT CASE WHEN count(*) = 3 THEN 'ok'
            ELSE 'falha: colunas bitrix_* de colaboradores ausentes: esperadas 3, achadas ' || count(*)::text
       END
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'colaboradores' AND column_name LIKE 'bitrix%';

-- 4. O residuo esta marcado como morto no catalogo (ninguem recria por engano).
SELECT CASE WHEN count(*) = 2 THEN 'ok'
            ELSE 'falha: comentario de residuo morto ausente em ' || (2 - count(*))::text || ' tabela(s) bitrix24_*'
       END
FROM pg_description d
JOIN pg_class c ON c.oid = d.objoid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND d.objsubid = 0
  AND c.relname IN ('bitrix24_config', 'bitrix24_sync_logs')
  AND d.description LIKE 'RESIDUO MORTO%';

-- 5. As policies do residuo continuam no lugar (nada foi derrubado) e todas
--    continuam presas as tabelas bitrix24_*.
SELECT CASE WHEN count(*) = 3 THEN 'ok'
            ELSE 'falha: policies do residuo com contagem inesperada: '
                 || count(*)::text || ' (' || coalesce(string_agg(policyname, ', ' ORDER BY policyname), '-') || ')'
       END
FROM pg_policies
WHERE schemaname = 'public' AND tablename IN ('bitrix24_config', 'bitrix24_sync_logs');

-- 6. `config_retencao` nao varre mais a tabela do log: linha inativa, em
--    legal_hold e nunca apagada.
SELECT CASE WHEN count(*) = 0 THEN 'ok'
            ELSE 'falha: config_retencao ainda varre bitrix24_sync_logs: '
                 || string_agg(tabela || ' ativo=' || ativo::text || ' hold=' || legal_hold::text, ', ')
       END
FROM public.config_retencao
WHERE tabela = 'bitrix24_sync_logs' AND (ativo OR NOT legal_hold);

-- 7. A view de PII deixou de projetar bitrix_*, mas continua com as colunas
--    que o front consome (Lista de colaboradores, ferias, desligamentos).
SELECT CASE WHEN count(*) = 0 THEN 'ok'
            ELSE 'falha: v_colaboradores_pii_projetada ainda expoe bitrix_*: '
                 || string_agg(column_name, ', ' ORDER BY column_name)
       END
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'v_colaboradores_pii_projetada'
  AND column_name LIKE 'bitrix%';

SELECT CASE WHEN count(*) = 0 THEN 'ok'
            ELSE 'falha: v_colaboradores_pii_projetada perdeu colunas do contrato: '
                 || string_agg(esperado.col, ', ' ORDER BY esperado.col)
       END
FROM (VALUES ('id'), ('empresa_id'), ('nome_completo'), ('cargo'), ('status'),
             ('cpf_proj'), ('pis_proj'), ('salario_proj')) AS esperado(col)
WHERE NOT EXISTS (
  SELECT 1 FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'v_colaboradores_pii_projetada'
    AND column_name = esperado.col
);

SELECT 'ok';
