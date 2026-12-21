-- ok so se a policy chama extensions.digest (qualificado) e nao digest() cru.
--
-- Nao da para checar por texto em pg_policies.qual: pg_get_expr omite o schema
-- da funcao quando ela esta visivel no search_path da SESSAO de quem consulta.
-- O role do canonical tem `extensions` no search_path, entao a policy
-- qualificada aparece como `digest(...)` e o regex por `extensions\.digest`
-- reprovava no dry-run do run 50273309392 mesmo com a policy correta.
-- A dependencia registrada em pg_depend aponta para o OID da funcao e e imune
-- ao search_path.
SELECT 'admissao_tokens' AS checagem,
       CASE
         WHEN NOT EXISTS (
           SELECT 1 FROM pg_catalog.pg_policy
            WHERE polrelid = 'public.admissao_tokens'::regclass
              AND polname = 'anon_select_own_token_via_header'
         ) THEN 'FALHOU: anon_select_own_token_via_header ausente'
         WHEN NOT EXISTS (
           SELECT 1 FROM pg_catalog.pg_policy p
             JOIN pg_catalog.pg_depend d
               ON d.classid = 'pg_catalog.pg_policy'::regclass
              AND d.objid = p.oid
              AND d.refclassid = 'pg_catalog.pg_proc'::regclass
            WHERE p.polrelid = 'public.admissao_tokens'::regclass
              AND p.polname = 'anon_select_own_token_via_header'
              AND d.refobjid = to_regprocedure('extensions.digest(text,text)')
         ) THEN 'FALHOU: policy nao depende de extensions.digest'
         WHEN EXISTS (
           SELECT 1 FROM pg_catalog.pg_policy p
             JOIN pg_catalog.pg_depend d
               ON d.classid = 'pg_catalog.pg_policy'::regclass
              AND d.objid = p.oid
              AND d.refclassid = 'pg_catalog.pg_proc'::regclass
             JOIN pg_catalog.pg_proc f ON f.oid = d.refobjid
             JOIN pg_catalog.pg_namespace n ON n.oid = f.pronamespace
            WHERE p.polrelid = 'public.admissao_tokens'::regclass
              AND p.polname = 'anon_select_own_token_via_header'
              AND f.proname = 'digest'
              AND n.nspname <> 'extensions'
         ) THEN 'FALHOU: digest() resolve para schema diferente de extensions'
         ELSE 'ok'
       END AS resultado;
