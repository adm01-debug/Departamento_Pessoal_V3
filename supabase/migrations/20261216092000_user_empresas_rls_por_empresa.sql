-- P0: o vinculo usuario/empresa (user_empresas) deixa de ser administravel
-- por qualquer admin global e passa a exigir que o admin pertenca a empresa
-- da propria linha.
--
-- MEDIDO NO CANONICO (leitura do repo):
--   20251220140409:112-116 cria "Usuarios podem ver suas associacoes"
--     FOR SELECT USING (user_id = auth.uid()) -- leitura do proprio vinculo;
--   20251220140409:119-123 cria "Admins podem gerenciar associacoes"
--     FOR ALL USING/WITH CHECK (public.is_admin(auth.uid())) -- SEM empresa.
--   is_admin() e auto-escopado no usuario (20261013150000:31-43), mas nao
--     conhece empresa: quem e admin de qualquer tenant le, cria, altera e
--     apaga o vinculo de QUALQUER outro tenant.
--   A tabela tem empresa_id NOT NULL (20251220140409:28) e nenhuma policy
--     usa essa coluna -- alerta empresa_id_fora_das_policies
--     (inventario/estado/banco.json).
--
-- O QUE ESTA MIGRATION FAZ
--   Substitui as duas policies por:
--     * user_empresas_propria_leitura -- o proprio vinculo (como antes);
--     * user_empresas_admin_da_empresa -- admin le/gerencia apenas linhas
--       cuja empresa esta entre os vinculos PERSISTIDOS dele.
--   USING e WITH CHECK sao os mesmos: sem isso um UPDATE poderia mover a
--   linha para uma empresa em que o admin nao tem vinculo.
--   Nenhum GRANT muda: a tabela continua acessivel so a authenticated (RLS)
--   e service_role (bypass).
--
-- POR QUE get_user_empresas e NAO o claim da sessao: o claim `empresa_id` vem
-- do cliente; o vinculo so muda no servidor (esta tabela).
--
-- POR QUE NAO HA ESCAPE DE AUTO-VINCULO: permitir INSERT com
-- user_id = auth.uid() deixaria qualquer usuario logado se vincular a
-- qualquer empresa (escalada de privilegio). O provisionamento nao depende
-- desta policy -- o trigger trg_auto_vincular_admins (20260619205621:37-51)
-- e SECURITY DEFINER e o backfill da mesma migration rodam fora de RLS.
--
-- IMPACTO ESPERADO: nenhuma tela le ou escreve user_empresas diretamente
-- (src nao referencia a tabela; o front usa as RPCs get_my_user_empresas e
-- admin_list_profiles, e as edge functions usam service_role). Admin que
-- gerencia vinculo de OUTRA empresa e o unico acesso que se perde -- e esse
-- e o comportamento pretendido.

DO $drops$
DECLARE
  r record;
  v_removidas int := 0;
BEGIN
  IF to_regclass('public.user_empresas') IS NULL THEN
    RAISE EXCEPTION 'fail-closed: public.user_empresas ausente; migration abortada';
  END IF;

  -- Drop por catalogo (pg_policies), nao por nome literal: os nomes das
  -- policies antigas tem acento e um DROP POLICY IF EXISTS com acento
  -- divergente seria silencioso, deixando a policy global viva ao lado da
  -- nova (policies PERMISSIVE se combinam por OU).
  FOR r IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'user_empresas'
  LOOP
    EXECUTE format('DROP POLICY %I ON public.user_empresas', r.policyname);
    v_removidas := v_removidas + 1;
  END LOOP;

  IF v_removidas = 0 THEN
    RAISE EXCEPTION 'fail-closed: nenhuma policy encontrada em public.user_empresas';
  END IF;

  RAISE NOTICE 'user_empresas: % policy(ies) antiga(s) removida(s)', v_removidas;
END
$drops$;

CREATE POLICY "user_empresas_propria_leitura" ON public.user_empresas
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "user_empresas_admin_da_empresa" ON public.user_empresas
  FOR ALL TO authenticated
  USING (
    public.is_admin(auth.uid())
    AND empresa_id IN (SELECT public.get_user_empresas(auth.uid()))
  )
  WITH CHECK (
    public.is_admin(auth.uid())
    AND empresa_id IN (SELECT public.get_user_empresas(auth.uid()))
  );

-- Pos-condicao: as duas policies existem; a de admin tem empresa no USING e
-- no WITH CHECK; e nao sobrou nenhuma policy de admin sem filtro de empresa.
DO $pos$
DECLARE
  v_falta text;
BEGIN
  SELECT string_agg(esperada.policyname, ', ') INTO v_falta
  FROM (VALUES ('user_empresas_propria_leitura'), ('user_empresas_admin_da_empresa'))
    AS esperada(policyname)
  WHERE NOT EXISTS (
    SELECT 1 FROM pg_policies p
    WHERE p.schemaname = 'public'
      AND p.tablename = 'user_empresas'
      AND p.policyname = esperada.policyname
      AND 'authenticated' = ANY (p.roles)
  );
  IF v_falta IS NOT NULL THEN
    RAISE EXCEPTION 'pos-condicao: policy de user_empresas ausente: %', v_falta;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies p
    WHERE p.schemaname = 'public'
      AND p.tablename = 'user_empresas'
      AND p.policyname = 'user_empresas_admin_da_empresa'
      AND p.cmd = 'ALL'
      AND COALESCE(p.qual, '') LIKE '%empresa_id%'
      AND COALESCE(p.qual, '') LIKE '%is_admin%'
      AND COALESCE(p.with_check, '') LIKE '%empresa_id%'
      AND COALESCE(p.with_check, '') LIKE '%is_admin%'
  ) THEN
    RAISE EXCEPTION 'pos-condicao: admin de user_empresas sem escopo de empresa em USING/WITH CHECK';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies p
    WHERE p.schemaname = 'public'
      AND p.tablename = 'user_empresas'
      AND p.policyname NOT IN ('user_empresas_propria_leitura', 'user_empresas_admin_da_empresa')
  ) THEN
    RAISE EXCEPTION 'pos-condicao: sobrou policy antiga em user_empresas';
  END IF;
END
$pos$;
