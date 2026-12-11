-- =============================================================================
-- GOVERNANÇA DE DADOS: policies que dão ao DPO a escrita do catálogo LGPD e a
-- leitura/escrita da política de auditoria — o que falta para a tela
-- /governanca-dados (src/pages/GovernancaDadosPage.tsx) operar de verdade
-- =============================================================================
--
-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║ O DEFEITO — medido no canônico frjbfeamybqsejlvmqbl em 09/12/2026        ║
-- ║                                                                          ║
-- ║ public.dp_data_catalog (10 linhas) e public.dp_audit_config (3 linhas)   ║
-- ║ têm RLS ligada e, somadas, 3 policies:                                   ║
-- ║   dp_data_catalog: 'rh_readonly'  (SELECT, authenticated)                ║
-- ║                    'service_full' -> 'service_role_full' (ALL, service)  ║
-- ║   dp_audit_config: 'service_role_full_audit_config' (ALL, service_role)  ║
-- ║ (pg_policies, schemaname='public' — contagem exata acima.)               ║
-- ║                                                                          ║
-- ║ Consequência medida, por tabela:                                         ║
-- ║   • dp_audit_config: ZERO policy para authenticated. O grant de DML      ║
-- ║     existe (information_schema.role_table_grants: authenticated tem      ║
-- ║     SELECT/INSERT/UPDATE/DELETE), mas sem policy a RLS nega tudo —       ║
-- ║     nem a leitura da política de auditoria passa.                        ║
-- ║   • dp_data_catalog: a única policy de authenticated é de SELECT, e      ║
-- ║     não inclui o papel 'dpo'. Não existe policy de INSERT, UPDATE ou     ║
-- ║     DELETE para authenticated: o Encarregado não consegue manter o       ║
-- ║     Data Map que a LGPD Art. 37 manda ele manter.                        ║
-- ║                                                                          ║
-- ║ Por isso nenhum GRANT é emitido aqui: privilégio não é o que falta, e    ║
-- ║ ampliar grant sem necessidade seria afrouxar controle.                   ║
-- ╚══════════════════════════════════════════════════════════════════════════╝
--
-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║ MECANISMO: o mesmo de 20261209210000_dp_autorizacao_por_papel.sql        ║
-- ║                                                                          ║
-- ║ Autorização por public.dp_has_role(public.dp_user_role) — SQL STABLE     ║
-- ║ SECURITY DEFINER que lê public.dp_user_roles por auth.uid() com          ║
-- ║ active = true e expires_at no futuro. Nenhum predicado novo de           ║
-- ║ auth.jwt() entra aqui: aquele claim não é populado neste projeto, e é    ║
-- ║ exatamente o que a 20261209210000 tirou das policies dp_*.               ║
-- ║                                                                          ║
-- ║ O EXECUTE de dp_has_role para authenticated é concedido por aquela       ║
-- ║ migration (medido hoje: has_function_privilege = false, ou seja, ela     ║
-- ║ ainda não foi aplicada). Esta migration vem depois dela no lote e        ║
-- ║ reafirma o GRANT, para ser correta também em banco novo e quando as      ║
-- ║ duas rodam na mesma leva.                                                ║
-- ╚══════════════════════════════════════════════════════════════════════════╝
--
-- CONJUNTO DE PAPÉIS, e por quê:
--   • leitura do catálogo: 'dpo' — complementa 'rh_readonly' (rh|admin|
--     auditoria), que fica INTOCADA. O DPO lia só a view
--     dp_data_catalog_public, que não projeta `id` e por isso não sustenta
--     edição nem exclusão de linha.
--   • escrita do catálogo: 'dpo' e 'admin'. É a regra de negócio da tela
--     (useDataCatalog.ts), aplicada também no banco — o front falha fechado,
--     mas quem decide é a RLS.
--   • leitura da política de auditoria: 'rh', 'auditoria', 'admin', 'dpo' —
--     o mesmo conjunto da view dp_data_catalog_public.
--   • escrita da política de auditoria: 'dpo' e 'admin'.
--
-- DELETE em dp_audit_config NÃO é concedido de propósito: política de
-- auditoria se desativa (`enabled = false`), não se apaga — apagar a linha
-- apagaria o registro de que a tabela já foi auditada.
--
-- ADITIVA E IDEMPOTENTE. Nenhum DROP de tabela, coluna, policy ou dado;
-- nenhum INSERT de dado de negócio. Só CREATE POLICY guardado por
-- IF NOT EXISTS, mais pós-condições fail-closed.

GRANT EXECUTE ON FUNCTION public.dp_has_role(public.dp_user_role) TO authenticated;

-- ============================================================
-- 1. public.dp_data_catalog — leitura do DPO e escrita de dpo|admin
-- ============================================================

DO $pol_dc$
BEGIN
  IF to_regclass('public.dp_data_catalog') IS NULL THEN
    RAISE NOTICE 'public.dp_data_catalog nao existe neste banco; policies de governanca nao criadas';
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
     WHERE schemaname = 'public' AND tablename = 'dp_data_catalog' AND policyname = 'dpo_readonly'
  ) THEN
    CREATE POLICY "dpo_readonly" ON public.dp_data_catalog
      FOR SELECT TO authenticated
      USING (public.dp_has_role('dpo'::public.dp_user_role));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
     WHERE schemaname = 'public' AND tablename = 'dp_data_catalog' AND policyname = 'dpo_admin_insert'
  ) THEN
    CREATE POLICY "dpo_admin_insert" ON public.dp_data_catalog
      FOR INSERT TO authenticated
      WITH CHECK (public.dp_has_role('dpo'::public.dp_user_role)
                  OR public.dp_has_role('admin'::public.dp_user_role));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
     WHERE schemaname = 'public' AND tablename = 'dp_data_catalog' AND policyname = 'dpo_admin_update'
  ) THEN
    CREATE POLICY "dpo_admin_update" ON public.dp_data_catalog
      FOR UPDATE TO authenticated
      USING (public.dp_has_role('dpo'::public.dp_user_role)
             OR public.dp_has_role('admin'::public.dp_user_role))
      WITH CHECK (public.dp_has_role('dpo'::public.dp_user_role)
                  OR public.dp_has_role('admin'::public.dp_user_role));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
     WHERE schemaname = 'public' AND tablename = 'dp_data_catalog' AND policyname = 'dpo_admin_delete'
  ) THEN
    CREATE POLICY "dpo_admin_delete" ON public.dp_data_catalog
      FOR DELETE TO authenticated
      USING (public.dp_has_role('dpo'::public.dp_user_role)
             OR public.dp_has_role('admin'::public.dp_user_role));
  END IF;
END
$pol_dc$;

-- ============================================================
-- 2. public.dp_audit_config — leitura de rh|auditoria|admin|dpo,
--    escrita de dpo|admin
-- ============================================================

DO $pol_ac$
BEGIN
  IF to_regclass('public.dp_audit_config') IS NULL THEN
    RAISE NOTICE 'public.dp_audit_config nao existe neste banco; policies de governanca nao criadas';
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
     WHERE schemaname = 'public' AND tablename = 'dp_audit_config' AND policyname = 'governanca_readonly'
  ) THEN
    CREATE POLICY "governanca_readonly" ON public.dp_audit_config
      FOR SELECT TO authenticated
      USING (public.dp_has_role('rh'::public.dp_user_role)
             OR public.dp_has_role('auditoria'::public.dp_user_role)
             OR public.dp_has_role('admin'::public.dp_user_role)
             OR public.dp_has_role('dpo'::public.dp_user_role));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
     WHERE schemaname = 'public' AND tablename = 'dp_audit_config' AND policyname = 'dpo_admin_insert_audit_config'
  ) THEN
    CREATE POLICY "dpo_admin_insert_audit_config" ON public.dp_audit_config
      FOR INSERT TO authenticated
      WITH CHECK (public.dp_has_role('dpo'::public.dp_user_role)
                  OR public.dp_has_role('admin'::public.dp_user_role));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
     WHERE schemaname = 'public' AND tablename = 'dp_audit_config' AND policyname = 'dpo_admin_update_audit_config'
  ) THEN
    CREATE POLICY "dpo_admin_update_audit_config" ON public.dp_audit_config
      FOR UPDATE TO authenticated
      USING (public.dp_has_role('dpo'::public.dp_user_role)
             OR public.dp_has_role('admin'::public.dp_user_role))
      WITH CHECK (public.dp_has_role('dpo'::public.dp_user_role)
                  OR public.dp_has_role('admin'::public.dp_user_role));
  END IF;
END
$pol_ac$;

-- ============================================================
-- 3. PÓS-CONDIÇÕES fail-closed
-- ============================================================

DO $pos$
DECLARE
  v_n      integer;
  v_jwt    integer;
BEGIN
  -- 3.1 As 4 policies novas de dp_data_catalog existem e decidem por dp_has_role.
  IF to_regclass('public.dp_data_catalog') IS NOT NULL THEN
    SELECT count(*) INTO v_n
      FROM pg_policies
     WHERE schemaname = 'public'
       AND tablename = 'dp_data_catalog'
       AND policyname IN ('dpo_readonly', 'dpo_admin_insert', 'dpo_admin_update', 'dpo_admin_delete')
       AND (coalesce(qual, '') || coalesce(with_check, '')) LIKE '%dp_has_role%';

    IF v_n <> 4 THEN
      RAISE EXCEPTION 'pos-condicao: esperava 4 policies de governanca em dp_data_catalog usando dp_has_role, achei %', v_n;
    END IF;
  END IF;

  -- 3.2 As 3 policies novas de dp_audit_config idem. Sem elas authenticated não
  --     lê nem escreve a política de auditoria, e a aba fica inútil.
  IF to_regclass('public.dp_audit_config') IS NOT NULL THEN
    SELECT count(*) INTO v_n
      FROM pg_policies
     WHERE schemaname = 'public'
       AND tablename = 'dp_audit_config'
       AND policyname IN (
             'governanca_readonly',
             'dpo_admin_insert_audit_config',
             'dpo_admin_update_audit_config'
           )
       AND (coalesce(qual, '') || coalesce(with_check, '')) LIKE '%dp_has_role%';

    IF v_n <> 3 THEN
      RAISE EXCEPTION 'pos-condicao: esperava 3 policies de governanca em dp_audit_config usando dp_has_role, achei %', v_n;
    END IF;
  END IF;

  -- 3.3 Nenhuma policy criada aqui reintroduziu authz por claim de JWT.
  SELECT count(*) INTO v_jwt
    FROM pg_policies
   WHERE schemaname = 'public'
     AND tablename IN ('dp_data_catalog', 'dp_audit_config')
     AND policyname IN (
           'dpo_readonly', 'dpo_admin_insert', 'dpo_admin_update', 'dpo_admin_delete',
           'governanca_readonly', 'dpo_admin_insert_audit_config', 'dpo_admin_update_audit_config'
         )
     AND (coalesce(qual, '') || coalesce(with_check, '')) LIKE '%auth.jwt%';

  IF v_jwt > 0 THEN
    RAISE EXCEPTION 'pos-condicao: % policy(s) criada(s) aqui decidem por auth.jwt() — authz morta', v_jwt;
  END IF;

  -- 3.4 authenticated consegue avaliar o predicado; sem EXECUTE as policies
  --     erram com "permission denied for function" em vez de autorizar.
  IF NOT has_function_privilege('authenticated', 'public.dp_has_role(public.dp_user_role)', 'EXECUTE') THEN
    RAISE EXCEPTION 'pos-condicao: authenticated sem EXECUTE em dp_has_role — as policies de governanca falhariam';
  END IF;

  -- 3.5 DELETE em dp_audit_config continua fechado para authenticated.
  SELECT count(*) INTO v_n
    FROM pg_policies
   WHERE schemaname = 'public'
     AND tablename = 'dp_audit_config'
     AND cmd IN ('DELETE', 'ALL')
     AND roles::text LIKE '%authenticated%';

  IF v_n > 0 THEN
    RAISE EXCEPTION 'pos-condicao: % policy(s) permitem DELETE de authenticated em dp_audit_config — politica se desativa, nao se apaga', v_n;
  END IF;
END
$pos$;
