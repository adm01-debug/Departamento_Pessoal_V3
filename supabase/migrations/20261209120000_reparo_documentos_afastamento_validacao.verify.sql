-- Cobra o estado que src/services/afastamentoService.ts ja assume: as quatro
-- colunas do upload/validacao de documento de afastamento, a funcao do trigger
-- e o trigger em si. Qualquer ausencia = FALHOU (as duas telas voltam a 42703).
SELECT 'reparo_documentos_afastamento_validacao' AS checagem,
       CASE
         WHEN (
           SELECT count(*)
             FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name = 'documentos_afastamento'
              AND column_name IN ('validado', 'validado_em', 'validado_por', 'metadados')
         ) <> 4 THEN 'FALHOU: coluna de validacao/metadados ausente'
         WHEN NOT EXISTS (
           SELECT 1 FROM pg_proc
            WHERE proname = 'fn_documentos_afastamento_validacao'
              AND pronamespace = 'public'::regnamespace
         ) THEN 'FALHOU: funcao do trigger ausente'
         WHEN NOT EXISTS (
           SELECT 1
             FROM pg_trigger t
             JOIN pg_class c ON c.oid = t.tgrelid
             JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE c.relname = 'documentos_afastamento'
              AND n.nspname = 'public'
              AND t.tgname = 'trg_documentos_afastamento_validacao'
              AND NOT t.tgisinternal
         ) THEN 'FALHOU: trigger de carimbo ausente'
         WHEN EXISTS (
           SELECT 1 FROM pg_proc p
             JOIN pg_namespace n ON n.oid = p.pronamespace
            WHERE p.proname = 'fn_documentos_afastamento_validacao'
              AND n.nspname = 'public'
              AND has_function_privilege('anon', p.oid, 'EXECUTE')
         ) THEN 'FALHOU: anon executa a funcao do trigger'
         ELSE 'ok'
       END;