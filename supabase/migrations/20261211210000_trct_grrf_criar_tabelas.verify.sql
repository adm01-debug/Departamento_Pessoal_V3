-- ok só se trct e grrf existem com RLS ligada, têm exatamente as 4 policies
-- de RH por empresa cada (nenhuma policy aberta "trct_all"/"grrf_all"
-- sobrou), anon não acessa nenhuma das duas, as colunas do contrato de
-- pagar_desligamento existem e os gatilhos de coerência/updated_at estão
-- instalados nas duas tabelas.
SELECT CASE
  WHEN NOT EXISTS (SELECT 1 FROM pg_class c
                    WHERE c.oid = to_regclass('public.trct')
                      AND c.relkind = 'r' AND c.relrowsecurity)
    THEN 'FALHOU: trct ausente ou sem RLS'
  WHEN NOT EXISTS (SELECT 1 FROM pg_class c
                    WHERE c.oid = to_regclass('public.grrf')
                      AND c.relkind = 'r' AND c.relrowsecurity)
    THEN 'FALHOU: grrf ausente ou sem RLS'
  WHEN (SELECT count(*) FROM pg_policies p
         WHERE p.schemaname = 'public' AND p.tablename = 'trct') <> 4
    THEN 'FALHOU: trct deveria ter exatamente 4 policies (RH por empresa)'
  WHEN (SELECT count(*) FROM pg_policies p
         WHERE p.schemaname = 'public' AND p.tablename = 'grrf') <> 4
    THEN 'FALHOU: grrf deveria ter exatamente 4 policies (RH por empresa)'
  WHEN (SELECT count(*) FROM pg_policies p
         WHERE p.schemaname = 'public' AND p.tablename = 'trct'
           AND p.roles = '{authenticated}'
           AND coalesce(p.qual, p.with_check) LIKE '%pode_gerir_rh%') <> 4
    THEN 'FALHOU: policies de trct nao usam pode_gerir_rh(empresa_id)'
  WHEN (SELECT count(*) FROM pg_policies p
         WHERE p.schemaname = 'public' AND p.tablename = 'grrf'
           AND p.roles = '{authenticated}'
           AND coalesce(p.qual, p.with_check) LIKE '%pode_gerir_rh%') <> 4
    THEN 'FALHOU: policies de grrf nao usam pode_gerir_rh(empresa_id)'
  WHEN EXISTS (SELECT 1 FROM pg_policies p
                WHERE p.schemaname = 'public' AND p.tablename IN ('trct', 'grrf')
                  AND p.policyname IN ('trct_all', 'grrf_all'))
    THEN 'FALHOU: policy aberta legada (trct_all/grrf_all) ainda existe'
  WHEN has_table_privilege('anon', 'public.trct', 'SELECT')
    THEN 'FALHOU: anon le trct'
  WHEN has_table_privilege('anon', 'public.grrf', 'SELECT')
    THEN 'FALHOU: anon le grrf'
  WHEN has_table_privilege('anon', 'public.trct', 'INSERT')
    THEN 'FALHOU: anon escreve em trct'
  WHEN has_table_privilege('anon', 'public.grrf', 'INSERT')
    THEN 'FALHOU: anon escreve em grrf'
  WHEN (SELECT count(*) FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = 'trct'
           AND column_name IN ('id','empresa_id','colaborador_id','desligamento_id','numero',
                               'valor','status','data_emissao','observacoes',
                               'created_at','updated_at')) <> 11
    THEN 'FALHOU: faltam colunas do contrato de trct'
  WHEN (SELECT count(*) FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = 'grrf'
           AND column_name IN ('id','empresa_id','colaborador_id','desligamento_id',
                               'valor','status','data_emissao','observacoes',
                               'created_at','updated_at')) <> 10
    THEN 'FALHOU: faltam colunas do contrato de grrf'
  WHEN NOT EXISTS (SELECT 1 FROM pg_constraint
                    WHERE conrelid = 'public.trct'::regclass
                      AND contype = 'u' AND conname = 'ux_trct_desligamento')
    THEN 'FALHOU: unique de desligamento_id ausente em trct'
  WHEN NOT EXISTS (SELECT 1 FROM pg_constraint
                    WHERE conrelid = 'public.grrf'::regclass
                      AND contype = 'u' AND conname = 'ux_grrf_desligamento')
    THEN 'FALHOU: unique de desligamento_id ausente em grrf'
  WHEN NOT EXISTS (SELECT 1 FROM pg_trigger
                    WHERE tgrelid = 'public.trct'::regclass
                      AND tgname = 'trg_trct_validar' AND NOT tgisinternal)
    THEN 'FALHOU: gatilho de coerencia ausente em trct'
  WHEN NOT EXISTS (SELECT 1 FROM pg_trigger
                    WHERE tgrelid = 'public.grrf'::regclass
                      AND tgname = 'trg_grrf_validar' AND NOT tgisinternal)
    THEN 'FALHOU: gatilho de coerencia ausente em grrf'
  WHEN NOT EXISTS (SELECT 1 FROM pg_trigger
                    WHERE tgrelid = 'public.trct'::regclass
                      AND tgname = 'trg_trct_updated_at' AND NOT tgisinternal)
    THEN 'FALHOU: gatilho de updated_at ausente em trct'
  WHEN NOT EXISTS (SELECT 1 FROM pg_trigger
                    WHERE tgrelid = 'public.grrf'::regclass
                      AND tgname = 'trg_grrf_updated_at' AND NOT tgisinternal)
    THEN 'FALHOU: gatilho de updated_at ausente em grrf'
  WHEN NOT EXISTS (SELECT 1 FROM pg_proc pr
                    WHERE pr.oid = to_regprocedure('public.pode_gerir_rh(uuid)'))
    THEN 'FALHOU: pode_gerir_rh(uuid) ausente — as policies nao resolveriam'
  ELSE 'ok'
END;
