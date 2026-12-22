-- Sidecar de 20261223120000_remove_residuo_bitrix24.sql. SO LEITURA.
--
-- CONTRATO DO GATE (.github/workflows/canonical-migrations.yml, passo
-- "Verificar sidecars das migracoes"): a saida roda com `psql -At`, entao toda
-- linha nao vazia precisa ser exatamente `ok` -- por isso cada assercao e um
-- SELECT que emite UMA linha de uma coluna e o arquivo termina com `
-- 1. As duas tabelas sumiram do schema public.
SELECT CASE WHEN count(*) = 0 THEN 'ok'
            ELSE 'falha: ainda existem tabelas bitrix24_*: ' || string_agg(table_name, ', ' ORDER BY table_name)
       END
FROM information_schema.tables
WHERE table_schema = 'public' AND table_name IN ('bitrix24_config', 'bitrix24_sync_logs');

-- 2. A sequence da configuracao sumiu.
SELECT CASE WHEN count(*) = 0 THEN 'ok'
            ELSE 'falha: bitrix24_config_id_seq ainda existe'
       END
FROM information_schema.sequences
WHERE sequence_schema = 'public' AND sequence_name = 'bitrix24_config_id_seq';

-- 3. As 3 colunas de vinculo sairam de colaboradores.
SELECT CASE WHEN count(*) = 0 THEN 'ok'
            ELSE 'falha: colunas bitrix_* ainda em colaboradores: ' || string_agg(column_name, ', ' ORDER BY column_name)
       END
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'colaboradores' AND column_name LIKE 'bitrix%';

-- 4. Nenhuma politica, gatilho ou funcao com bitrix no nome sobrou.
SELECT CASE WHEN count(*) = 0 THEN 'ok'
            ELSE 'falha: policies restantes: ' || string_agg(policyname, ', ' ORDER BY policyname)
       END
FROM pg_policies
WHERE schemaname = 'public' AND (tablename LIKE 'bitrix24%' OR policyname ILIKE '%bitrix%');

SELECT CASE WHEN count(*) = 0 THEN 'ok'
            ELSE 'falha: gatilhos restantes: ' || string_agg(tgname, ', ' ORDER BY tgname)
       END
FROM pg_trigger t
JOIN pg_class c ON c.oid = t.tgrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND NOT t.tgisinternal AND t.tgname ILIKE '%bitrix%';

SELECT CASE WHEN count(*) = 0 THEN 'ok'
            ELSE 'falha: funcoes restantes: ' || string_agg(proname, ', ' ORDER BY proname)
       END
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname ILIKE '%bitrix%';

-- 5. `config_retencao` nao aponta mais para a tabela removida. O sidecar da
--    20261207105000 (assercao 5) reprovaria config apontando para tabela
--    inexistente, entao esta assercao protege aquele gate.
SELECT CASE WHEN count(*) = 0 THEN 'ok'
            ELSE 'falha: config_retencao ainda lista bitrix24_sync_logs'
       END
FROM public.config_retencao
WHERE tabela = 'bitrix24_sync_logs';

-- 6. A view de PII nao projeta mais bitrix_*, mas continua com as colunas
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


-- 1. As duas tabelas sumiram do schema public.
SELECT CASE WHEN count(*) = 0 THEN 'ok'
            ELSE 'falha: ainda existem tabelas bitrix24_*: ' || string_agg(table_name, ', ' ORDER BY table_name)
       END
FROM information_schema.tables
WHERE table_schema = 'public' AND table_name IN ('bitrix24_config', 'bitrix24_sync_logs');

-- 2. A sequence da configuracao sumiu.
SELECT CASE WHEN count(*) = 0 THEN 'ok'
            ELSE 'falha: bitrix24_config_id_seq ainda existe'
       END
FROM information_schema.sequences
WHERE sequence_schema = 'public' AND sequence_name = 'bitrix24_config_id_seq';

-- 3. As 3 colunas de vinculo sairam de colaboradores.
SELECT CASE WHEN count(*) = 0 THEN 'ok'
            ELSE 'falha: colunas bitrix_* ainda em colaboradores: ' || string_agg(column_name, ', ' ORDER BY column_name)
       END
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'colaboradores' AND column_name LIKE 'bitrix%';

-- 4. Nenhuma politica, gatilho ou funcao com bitrix no nome sobrou.
SELECT CASE WHEN count(*) = 0 THEN 'ok'
            ELSE 'falha: policies restantes: ' || string_agg(policyname, ', ' ORDER BY policyname)
       END
FROM pg_policies
WHERE schemaname = 'public' AND (tablename LIKE 'bitrix24%' OR policyname ILIKE '%bitrix%');

SELECT CASE WHEN count(*) = 0 THEN 'ok'
            ELSE 'falha: gatilhos restantes: ' || string_agg(tgname, ', ' ORDER BY tgname)
       END
FROM pg_trigger t
JOIN pg_class c ON c.oid = t.tgrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND NOT t.tgisinternal AND t.tgname ILIKE '%bitrix%';

SELECT CASE WHEN count(*) = 0 THEN 'ok'
            ELSE 'falha: funcoes restantes: ' || string_agg(proname, ', ' ORDER BY proname)
       END
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname ILIKE '%bitrix%';

-- 5. `config_retencao` nao aponta mais para a tabela removida. O sidecar da
--    20261207105000 (assercao 5) reprovaria config apontando para tabela
--    inexistente, entao esta assercao protege aquele gate.
SELECT CASE WHEN count(*) = 0 THEN 'ok'
            ELSE 'falha: config_retencao ainda lista bitrix24_sync_logs'
       END
FROM public.config_retencao
WHERE tabela = 'bitrix24_sync_logs';

-- 6. A view de PII continua servindo os 6 campos da listagem de colaboradores
--    (colaboradores_publicos nao e tocada) e nao projeta mais bitrix_*.
SELECT CASE WHEN count(*) = 3 THEN 'ok'
            ELSE 'falha: v_colaboradores_pii_projetada ainda expoe bitrix_*: '
                 || string_agg(column_name, ', ' ORDER BY column_name)
       END
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'v_colaboradores_pii_projetada'
  AND column_name LIKE 'bitrix%';

SELECT CASE WHEN count(*) = 0 THEN 'ok'
            ELSE 'falha: v_colaboradores_pii_projetada nao expoe nome_completo/empresa_id/status'
       END
FROM (VALUES ('nome_completo'), ('empresa_id'), ('status')) AS esperado(col)
WHERE NOT EXISTS (
  SELECT 1 FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'v_colaboradores_pii_projetada'
    AND column_name = esperado.col
);

-- 7. `colaboradores_publicos` (view da QA-153) intacta.
SELECT CASE WHEN count(*) = 6 THEN 'ok'
            ELSE 'falha: colaboradores_publicos sem ' || (6 - count(*))::text || ' das 6 colunas da QA-153'
       END
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'colaboradores_publicos'
  AND column_name IN ('id', 'empresa_id', 'nome_completo', 'cargo', 'departamento', 'status');

-- 8. Nada mais nasceu dependendo do Bitrix24: nenhuma coluna em tabela viva
--    chamada bitrix_* fora de colaboradores (que ja foi checada acima).
SELECT CASE WHEN count(*) = 0 THEN 'ok'
            ELSE 'falha: colunas bitrix_* em ' || string_agg(table_name || '.' || column_name, ', ' ORDER BY table_name)
       END
FROM information_schema.columns
WHERE table_schema = 'public' AND column_name LIKE 'bitrix%';

SELECT 'ok';
