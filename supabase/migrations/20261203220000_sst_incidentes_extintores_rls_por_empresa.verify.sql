-- ok so se as tres tabelas de SST tem RLS ligada e exatamente 4 policies por verbo
-- cada, restritas a authenticated, citando empresa_id, com get_user_empresas na
-- leitura e pode_gerir_pessoas na escrita, sem nenhuma policy FOR ALL sobrevivente.
--
-- CONTRATO DE SAIDA (.github/workflows/canonical-migrations.yml, steps de dry-run,
-- apply e verify): o gate de apply aplica `grep -vx 'ok'` sobre a saida do sidecar --
-- QUALQUER linha nao-vazia diferente do literal `ok` reprova o lote inteiro. A versao
-- anterior tinha dois SELECTs de diagnostico (tabela/policies/falhas por tabela, e as
-- policies antigas remanescentes) que emitiam linhas mesmo no caso de sucesso --
-- passava no dry-run (que so olha `FALHOU`) e reprovava no apply (que exige so `ok`).
-- Mesmo defeito corrigido nas PRs #1387 e #1389: diagnostico vira RAISE NOTICE (sai no
-- log do job, nao na saida capturada por `-At`; o command tag `DO` ja e filtrado pelo
-- gate desde a PR #1380) e so sobra um SELECT final com o literal `ok`/`FALHOU: ...`.
DO $diag$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT t.tabela,
      (SELECT count(*) FROM pg_policies p
        WHERE p.schemaname = 'public' AND p.tablename = t.tabela) AS policies,
      concat_ws(' | ',
        CASE WHEN NOT EXISTS (SELECT 1 FROM pg_class c
                               WHERE c.oid = to_regclass('public.' || t.tabela)
                                 AND c.relkind = 'r' AND c.relrowsecurity)
             THEN 'FALHOU: ' || t.tabela || ' ausente ou sem RLS' END,
        CASE WHEN (SELECT count(*) FROM pg_policies p
                    WHERE p.schemaname = 'public' AND p.tablename = t.tabela) <> 4
             THEN 'FALHOU: ' || t.tabela || ' deveria ter exatamente 4 policies' END,
        CASE WHEN (SELECT count(*) FROM pg_policies p
                    WHERE p.schemaname = 'public' AND p.tablename = t.tabela
                      AND p.roles = '{authenticated}') <> 4
             THEN 'FALHOU: ' || t.tabela || ' tem policy fora de authenticated' END,
        CASE WHEN (SELECT count(*) FROM pg_policies p
                    WHERE p.schemaname = 'public' AND p.tablename = t.tabela
                      AND coalesce(p.qual, p.with_check) LIKE '%empresa_id%') <> 4
             THEN 'FALHOU: ' || t.tabela || ' tem policy sem predicado por empresa_id' END,
        CASE WHEN EXISTS (SELECT 1 FROM pg_policies p
                           WHERE p.schemaname = 'public' AND p.tablename = t.tabela
                             AND p.cmd = 'ALL')
             THEN 'FALHOU: ' || t.tabela || ' ainda tem policy FOR ALL' END,
        CASE WHEN (SELECT count(*) FROM pg_policies p
                    WHERE p.schemaname = 'public' AND p.tablename = t.tabela
                      AND p.cmd = 'SELECT'
                      AND coalesce(p.qual, '') LIKE '%get_user_empresas%') <> 1
             THEN 'FALHOU: ' || t.tabela || ' leitura nao usa get_user_empresas' END,
        CASE WHEN (SELECT count(*) FROM pg_policies p
                    WHERE p.schemaname = 'public' AND p.tablename = t.tabela
                      AND p.cmd IN ('INSERT','UPDATE','DELETE')
                      AND coalesce(p.qual, '') || coalesce(p.with_check, '') LIKE '%pode_gerir_pessoas%') <> 3
             THEN 'FALHOU: ' || t.tabela || ' escrita nao usa pode_gerir_pessoas' END,
        CASE WHEN EXISTS (SELECT 1 FROM pg_policies p
                           WHERE p.schemaname = 'public' AND p.tablename = t.tabela
                             AND p.cmd = 'INSERT' AND p.with_check IS NULL)
             THEN 'FALHOU: ' || t.tabela || ' policy de INSERT sem WITH CHECK' END
      ) AS falhas
    FROM (VALUES ('sst_incidentes'), ('sst_extintores'), ('sst_extintores_inspecoes')) AS t(tabela)
  LOOP
    RAISE NOTICE 'QA SST: tabela=% policies=% falhas=%', r.tabela, r.policies, coalesce(r.falhas, '(nenhuma)');
  END LOOP;

  FOR r IN
    SELECT 'sst_incidentes' AS tabela, policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'sst_incidentes' AND policyname IN ('Gestores e RH gerenciam incidentes')
    UNION ALL
    SELECT 'sst_extintores' AS tabela, policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'sst_extintores' AND policyname IN ('Users manage extintores from their empresa')
    UNION ALL
    SELECT 'sst_extintores_inspecoes' AS tabela, policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'sst_extintores_inspecoes' AND policyname IN ('Users manage inspecoes from their empresa')
  LOOP
    RAISE NOTICE 'QA SST: policy antiga ainda viva: %.%', r.tabela, r.policyname;
  END LOOP;
END
$diag$;

-- e o resultado esperado: nenhuma falha nas tres linhas acima
SELECT CASE WHEN count(*) = 0 THEN 'ok'
            ELSE 'FALHOU: ' || count(*) || ' problema(s) de policy de SST'
       END AS resultado
FROM (
  SELECT 1 FROM pg_policies
   WHERE schemaname = 'public'
     AND tablename IN ('sst_incidentes','sst_extintores','sst_extintores_inspecoes')
     AND (cmd = 'ALL'
          OR roles <> '{authenticated}'
          OR coalesce(qual, with_check) NOT LIKE '%empresa_id%'
          OR cmd = 'SELECT' AND coalesce(qual,'') NOT LIKE '%get_user_empresas%'
          OR cmd IN ('INSERT','UPDATE','DELETE') AND coalesce(qual,'') || coalesce(with_check,'') NOT LIKE '%pode_gerir_pessoas%'
          OR cmd = 'INSERT' AND with_check IS NULL)
) f;
