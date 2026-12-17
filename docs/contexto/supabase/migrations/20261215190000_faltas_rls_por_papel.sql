-- P0: fecha a escrita de `public.faltas` a quem gere pessoas (RH/gestor),
-- e deixa o colaborador comum ler apenas as proprias faltas.
--
-- MEDIDO NO CANONICO (leitura do repo, estado apos as 3 migrations que tocam
-- a tabela -- o CI aplica do zero, entao a ultima vence):
--   20260317001900:32-38 cria faltas_insert/update/delete com
--     USING/WITH CHECK = empresa_id IN get_user_empresas(auth.uid())
--     -- qualquer pessoa da empresa, sem papel;
--   20260813000000:54-58 cria "faltas_tenant_all" FOR ALL com a MESMA regra
--     e NAO dropa as tres anteriores;
--   20260912190000:264-265 recria faltas_tenant_select (FOR SELECT, mesma
--     regra sem papel).
-- Resultado em producao: TODO usuario autenticado da empresa l, cria, edita e
-- apaga falta de qualquer colega -- inclusive as proprias, o que esconde a
-- falta do controle de RH (registro de ausencia e ato do RH).
--
-- O QUE ESTA MIGRATION FAZ
--   1. derruba as quatro policies sem papel (com prova fail-closed de que
--      sairam, uma a uma -- DROP POLICY IF EXISTS e silencioso);
--   2. SELECT: RH/gestor/admin da empresa (pode_gerir_pessoas) enxerga tudo;
--      o vinculo do proprio usuario enxerga as suas (sou_o_colaborador,
--      20260729151433:51-64);
--   3. INSERT/UPDATE/DELETE: so pode_gerir_pessoas(empresa_id).
-- pode_gerir_pessoas = pode_gerir_rh OR (vinculo na empresa AND papel gestor)
-- -- 20260729152613:32-34 e 20260729151433:28-44.
--
-- IMPACTO ESPERADO: a tela de Faltas (src/pages/FaltasPage.tsx) e o hook
-- useNovasTabelas passam a receber erro de RLS para quem nao e RH/gestor, em
-- vez de gravar em nome de colega. Nenhuma edge function usa faltas (grep em
-- supabase/functions); service_role continua passando por cima da RLS.

DROP POLICY IF EXISTS "faltas_tenant_all" ON public.faltas;
DROP POLICY IF EXISTS "faltas_insert" ON public.faltas;
DROP POLICY IF EXISTS "faltas_update" ON public.faltas;
DROP POLICY IF EXISTS "faltas_delete" ON public.faltas;
DROP POLICY IF EXISTS "faltas_select" ON public.faltas;
DROP POLICY IF EXISTS "faltas_tenant_select" ON public.faltas;

DO $drops$
DECLARE
  v_sobras text;
BEGIN
  SELECT string_agg(policyname, ', ' ORDER BY policyname) INTO v_sobras
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename = 'faltas'
    AND policyname IN (
      'faltas_tenant_all', 'faltas_insert', 'faltas_update',
      'faltas_delete', 'faltas_select', 'faltas_tenant_select'
    );
  IF v_sobras IS NOT NULL THEN
    RAISE EXCEPTION 'pos-drop: policy sem papel de public.faltas sobreviveu a migration (%)', v_sobras;
  END IF;
END
$drops$;

CREATE POLICY "faltas_leitura_gestor" ON public.faltas
  FOR SELECT TO authenticated
  USING (public.pode_gerir_pessoas(empresa_id));

CREATE POLICY "faltas_leitura_propria" ON public.faltas
  FOR SELECT TO authenticated
  USING (public.sou_o_colaborador(colaborador_id));

CREATE POLICY "faltas_gestao_insert" ON public.faltas
  FOR INSERT TO authenticated
  WITH CHECK (public.pode_gerir_pessoas(empresa_id));

CREATE POLICY "faltas_gestao_update" ON public.faltas
  FOR UPDATE TO authenticated
  USING (public.pode_gerir_pessoas(empresa_id))
  WITH CHECK (public.pode_gerir_pessoas(empresa_id));

CREATE POLICY "faltas_gestao_delete" ON public.faltas
  FOR DELETE TO authenticated
  USING (public.pode_gerir_pessoas(empresa_id));

-- Pos-condicao: as cinco policies novas existem no formato certo e nenhuma
-- policy de public.faltas ficou aberta (qual/with_check `true`).
DO $pos$
DECLARE
  v_falta text;
  v_aberta text;
BEGIN
  SELECT string_agg(esperada.policyname, ', ' ORDER BY esperada.policyname) INTO v_falta
  FROM (VALUES
    ('faltas_leitura_gestor', 'SELECT', 'pode_gerir_pessoas', NULL),
    ('faltas_leitura_propria', 'SELECT', 'sou_o_colaborador', NULL),
    ('faltas_gestao_insert', 'INSERT', NULL, 'pode_gerir_pessoas'),
    ('faltas_gestao_update', 'UPDATE', 'pode_gerir_pessoas', 'pode_gerir_pessoas'),
    ('faltas_gestao_delete', 'DELETE', 'pode_gerir_pessoas', NULL)
  ) AS esperada(policyname, cmd, qual_trecho, check_trecho)
  WHERE NOT EXISTS (
    SELECT 1 FROM pg_policies p
    WHERE p.schemaname = 'public' AND p.tablename = 'faltas'
      AND p.policyname = esperada.policyname
      AND p.cmd = esperada.cmd
      AND 'authenticated' = ANY (p.roles)
      AND (esperada.qual_trecho IS NULL OR COALESCE(p.qual, '') LIKE '%' || esperada.qual_trecho || '%')
      AND (esperada.check_trecho IS NULL OR COALESCE(p.with_check, '') LIKE '%' || esperada.check_trecho || '%')
  );
  IF v_falta IS NOT NULL THEN
    RAISE EXCEPTION 'pos-condicao: policy de public.faltas ausente ou fora do formato: %', v_falta;
  END IF;

  SELECT string_agg(policyname, ', ' ORDER BY policyname) INTO v_aberta
  FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'faltas'
    AND (btrim(COALESCE(qual, '')) = 'true' OR btrim(COALESCE(with_check, '')) = 'true');
  IF v_aberta IS NOT NULL THEN
    RAISE EXCEPTION 'pos-condicao: public.faltas ficou com policy aberta (%)', v_aberta;
  END IF;
END
$pos$;
