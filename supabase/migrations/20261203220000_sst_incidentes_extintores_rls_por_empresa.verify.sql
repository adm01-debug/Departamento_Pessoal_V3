-- Sidecar de verificacao da 20261203220000 (somente leitura).
--
-- Contrato de saida (canonical-migrations.yml, steps "Dry-run" e "Verificar
-- objetos e ledger"): psql roda este arquivo em modo -At e TODA linha nao-vazia
-- tem de ser exatamente `ok`; saida vazia tambem reprova. Logo: UM unico
-- SELECT, UMA coluna, UMA linha.
--
-- A versao anterior deste sidecar reprovava o lote por forma, mesmo com o banco
-- correto, por tres motivos somados:
--   * emitia TRES statements (o diagnostico por tabela, a lista de policies
--     antigas e o veredito), ou seja varias linhas;
--   * o primeiro selecionava TRES colunas (tabela | policies | falhas), que em
--     -At sai como `sst_incidentes|4|` -- nunca igual a `ok`;
--   * o segundo emitia uma linha por policy antiga sobrevivente (`tabela |
--     policyname`), tambem fora do literal.
-- As colunas de evidencia (nome da tabela, contagem de policies, string
-- concatenada de falhas) nao sao mais emitidas; ficam documentadas abaixo.
--
-- Estado esperado pos-apply, para cada uma das tres tabelas de SST
-- (public.sst_incidentes, public.sst_extintores, public.sst_extintores_inspecoes):
--   (1) a tabela existe, e tabela comum (relkind = 'r') e tem RLS ligada
--       (relrowsecurity = true);
--   (2) tem EXATAMENTE 4 policies -- evidencia: policies = 4 nas tres linhas;
--   (3) todas as 4 restritas a authenticated (pg_policies.roles = '{authenticated}'),
--       nenhuma em public/anon;
--   (4) todas as 4 citam empresa_id em coalesce(qual, with_check);
--   (5) nenhuma policy FOR ALL (cmd = 'ALL') sobreviveu -- era o defeito
--       original: FOR ALL TO public sem WITH CHECK;
--   (6) exatamente 1 policy de SELECT, e o qual dela usa get_user_empresas;
--   (7) exatamente 3 policies de escrita (INSERT/UPDATE/DELETE), e todas as
--       tres usam pode_gerir_pessoas em qual/with_check;
--   (8) nenhuma policy de INSERT com with_check IS NULL -- e o WITH CHECK
--       explicito que impede gravar linha com empresa_id de outra empresa.
--
-- Asercoes dos outros dois statements da versao anterior, preservadas como
-- ramos do CASE:
--   (9) nenhuma das policies abertas nomeadas pela migration sobreviveu:
--       `Gestores e RH gerenciam incidentes` (sst_incidentes),
--       `Users manage extintores from their empresa` (sst_extintores),
--       `Users manage inspecoes from their empresa` (sst_extintores_inspecoes)
--       -- contagem esperada: 0;
--  (10) varredura final: 0 policies nas tres tabelas que violem qualquer um dos
--       predicados de (3) a (8) de uma vez -- rede de seguranca contra policy
--       nova que entre fora do padrao sem alterar as contagens de (2).

WITH alvos(tabela) AS (
  VALUES ('sst_incidentes'), ('sst_extintores'), ('sst_extintores_inspecoes')
),
diag AS (
  SELECT t.tabela,
    EXISTS (SELECT 1 FROM pg_class c
             WHERE c.oid = to_regclass('public.' || t.tabela)
               AND c.relkind = 'r' AND c.relrowsecurity) AS rls_ok,
    (SELECT count(*) FROM pg_policies p
      WHERE p.schemaname = 'public' AND p.tablename = t.tabela) AS n_pol,
    (SELECT count(*) FROM pg_policies p
      WHERE p.schemaname = 'public' AND p.tablename = t.tabela
        AND p.roles = '{authenticated}') AS n_auth,
    (SELECT count(*) FROM pg_policies p
      WHERE p.schemaname = 'public' AND p.tablename = t.tabela
        AND coalesce(p.qual, p.with_check) LIKE '%empresa_id%') AS n_empresa,
    (SELECT count(*) FROM pg_policies p
      WHERE p.schemaname = 'public' AND p.tablename = t.tabela
        AND p.cmd = 'ALL') AS n_for_all,
    (SELECT count(*) FROM pg_policies p
      WHERE p.schemaname = 'public' AND p.tablename = t.tabela
        AND p.cmd = 'SELECT'
        AND coalesce(p.qual, '') LIKE '%get_user_empresas%') AS n_select_gue,
    (SELECT count(*) FROM pg_policies p
      WHERE p.schemaname = 'public' AND p.tablename = t.tabela
        AND p.cmd IN ('INSERT','UPDATE','DELETE')
        AND coalesce(p.qual, '') || coalesce(p.with_check, '') LIKE '%pode_gerir_pessoas%') AS n_escrita_pgp,
    (SELECT count(*) FROM pg_policies p
      WHERE p.schemaname = 'public' AND p.tablename = t.tabela
        AND p.cmd = 'INSERT' AND p.with_check IS NULL) AS n_insert_sem_check
  FROM alvos t
),
antigas AS (
  SELECT count(*) AS n FROM pg_policies
   WHERE schemaname = 'public'
     AND ( (tablename = 'sst_incidentes'           AND policyname = 'Gestores e RH gerenciam incidentes')
        OR (tablename = 'sst_extintores'           AND policyname = 'Users manage extintores from their empresa')
        OR (tablename = 'sst_extintores_inspecoes' AND policyname = 'Users manage inspecoes from their empresa') )
),
varredura AS (
  SELECT count(*) AS n FROM pg_policies
   WHERE schemaname = 'public'
     AND tablename IN ('sst_incidentes','sst_extintores','sst_extintores_inspecoes')
     AND (cmd = 'ALL'
          OR roles <> '{authenticated}'
          OR coalesce(qual, with_check) NOT LIKE '%empresa_id%'
          OR cmd = 'SELECT' AND coalesce(qual, '') NOT LIKE '%get_user_empresas%'
          OR cmd IN ('INSERT','UPDATE','DELETE') AND coalesce(qual, '') || coalesce(with_check, '') NOT LIKE '%pode_gerir_pessoas%'
          OR cmd = 'INSERT' AND with_check IS NULL)
)
SELECT CASE
  -- (1)
  WHEN EXISTS (SELECT 1 FROM diag WHERE NOT rls_ok)
    THEN 'FALHOU: tabela de SST ausente ou sem RLS: '
         || (SELECT string_agg(tabela, ', ' ORDER BY tabela) FROM diag WHERE NOT rls_ok)
  -- (2)
  WHEN EXISTS (SELECT 1 FROM diag WHERE n_pol <> 4)
    THEN 'FALHOU: tabela de SST que deveria ter exatamente 4 policies: '
         || (SELECT string_agg(tabela, ', ' ORDER BY tabela) FROM diag WHERE n_pol <> 4)
  -- (3)
  WHEN EXISTS (SELECT 1 FROM diag WHERE n_auth <> 4)
    THEN 'FALHOU: tabela de SST com policy fora de authenticated: '
         || (SELECT string_agg(tabela, ', ' ORDER BY tabela) FROM diag WHERE n_auth <> 4)
  -- (4)
  WHEN EXISTS (SELECT 1 FROM diag WHERE n_empresa <> 4)
    THEN 'FALHOU: tabela de SST com policy sem predicado por empresa_id: '
         || (SELECT string_agg(tabela, ', ' ORDER BY tabela) FROM diag WHERE n_empresa <> 4)
  -- (5)
  WHEN EXISTS (SELECT 1 FROM diag WHERE n_for_all > 0)
    THEN 'FALHOU: tabela de SST que ainda tem policy FOR ALL: '
         || (SELECT string_agg(tabela, ', ' ORDER BY tabela) FROM diag WHERE n_for_all > 0)
  -- (6)
  WHEN EXISTS (SELECT 1 FROM diag WHERE n_select_gue <> 1)
    THEN 'FALHOU: tabela de SST cuja leitura nao usa get_user_empresas: '
         || (SELECT string_agg(tabela, ', ' ORDER BY tabela) FROM diag WHERE n_select_gue <> 1)
  -- (7)
  WHEN EXISTS (SELECT 1 FROM diag WHERE n_escrita_pgp <> 3)
    THEN 'FALHOU: tabela de SST cuja escrita nao usa pode_gerir_pessoas: '
         || (SELECT string_agg(tabela, ', ' ORDER BY tabela) FROM diag WHERE n_escrita_pgp <> 3)
  -- (8)
  WHEN EXISTS (SELECT 1 FROM diag WHERE n_insert_sem_check > 0)
    THEN 'FALHOU: tabela de SST com policy de INSERT sem WITH CHECK: '
         || (SELECT string_agg(tabela, ', ' ORDER BY tabela) FROM diag WHERE n_insert_sem_check > 0)
  -- (9)
  WHEN (SELECT n FROM antigas) <> 0
    THEN 'FALHOU: policy aberta antiga sobreviveu em alguma tabela de SST (Gestores e RH gerenciam incidentes / Users manage extintores from their empresa / Users manage inspecoes from their empresa)'
  -- (10)
  WHEN (SELECT n FROM varredura) <> 0
    THEN 'FALHOU: ' || (SELECT n FROM varredura)::text || ' problema(s) de policy de SST na varredura final'
  ELSE 'ok'
END;
