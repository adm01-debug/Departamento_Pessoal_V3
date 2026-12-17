-- Sidecar de 20261215190000_faltas_rls_por_papel.sql
-- So leitura. Devolve exatamente uma linha 'ok' quando o estado esta certo e
-- ZERO linhas quando esta errado -- contrato do passo "Executar sidecars de
-- verificacao" do canonical-migrations.yml.
--
-- Prova quatro coisas:
--   1. as quatro policies sem papel (20260317001900 / 20260813000000 /
--      20260912190000) nao existem mais em public.faltas;
--   2. as cinco policies novas existem, para authenticated, no comando certo;
--   3. SELECT depende de pode_gerir_pessoas ou sou_o_colaborador -- nunca so
--      de empresa;
--   4. escrita (INSERT/UPDATE/DELETE) depende de pode_gerir_pessoas.
SELECT 'ok'
WHERE NOT EXISTS (
  SELECT 1
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename = 'faltas'
    AND policyname IN (
      'faltas_tenant_all', 'faltas_insert', 'faltas_update',
      'faltas_delete', 'faltas_select', 'faltas_tenant_select'
    )
)
AND NOT EXISTS (
  SELECT 1
  FROM (VALUES
    ('faltas_leitura_gestor', 'SELECT', 'pode_gerir_pessoas'),
    ('faltas_leitura_propria', 'SELECT', 'sou_o_colaborador'),
    ('faltas_gestao_insert', 'INSERT', 'pode_gerir_pessoas'),
    ('faltas_gestao_update', 'UPDATE', 'pode_gerir_pessoas'),
    ('faltas_gestao_delete', 'DELETE', 'pode_gerir_pessoas')
  ) AS esperada(policyname, cmd, trecho)
  WHERE NOT EXISTS (
    SELECT 1 FROM pg_policies p
    WHERE p.schemaname = 'public' AND p.tablename = 'faltas'
      AND p.policyname = esperada.policyname
      AND p.cmd = esperada.cmd
      AND 'authenticated' = ANY (p.roles)
      AND (
        COALESCE(p.qual, '') LIKE '%' || esperada.trecho || '%'
        OR COALESCE(p.with_check, '') LIKE '%' || esperada.trecho || '%'
      )
  )
)
AND EXISTS (
  SELECT 1 FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'faltas'
    AND policyname = 'faltas_gestao_update'
    AND COALESCE(qual, '') LIKE '%pode_gerir_pessoas%'
    AND COALESCE(with_check, '') LIKE '%pode_gerir_pessoas%'
)
AND NOT EXISTS (
  SELECT 1 FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'faltas'
    AND (btrim(COALESCE(qual, '')) = 'true' OR btrim(COALESCE(with_check, '')) = 'true')
);