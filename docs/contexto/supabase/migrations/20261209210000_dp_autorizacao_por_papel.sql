-- =============================================================================
-- AUTORIZAÇÃO DO SUBSISTEMA dp_*: troca authz por claim de JWT (morta) por
-- dp_has_role(), e popula dp_user_roles a partir de public.user_roles
-- =============================================================================
--
-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║ O DEFEITO — medido no canônico frjbfeamybqsejlvmqbl em 09/12/2026        ║
-- ║                                                                          ║
-- ║ 1. Policies e views do subsistema dp_* decidem acesso por               ║
-- ║    `auth.jwt() ->> 'role'`:                                             ║
-- ║      - policy 'admin_full'  (dp_user_roles)  ARRAY['admin','rh']        ║
-- ║      - policy 'rh_readonly' (dp_data_catalog) ARRAY['rh','admin',       ║
-- ║                                                     'auditoria']        ║
-- ║      - view dp_audit_log_rh        ARRAY['rh','auditoria','admin']      ║
-- ║      - view dp_data_catalog_public ARRAY['rh','auditoria','admin',      ║
-- ║                                          'dpo']                         ║
-- ║                                                                          ║
-- ║ 2. Esse claim NUNCA é populado neste projeto:                            ║
-- ║      funções em pg_proc com prosrc ILIKE '%access_token%'                ║
-- ║        ou '%custom_claim%' ..................................... 0      ║
-- ║      usuários em auth.users ................................... 14      ║
-- ║      desses, com chave 'role'/'roles'/'user_role' em                     ║
-- ║        raw_app_meta_data ....................................... 0      ║
-- ║      (raw_app_meta_data só tem {provider, providers})                    ║
-- ║                                                                          ║
-- ║ 3. Sem custom access token hook, o GoTrue emite `role` = 'authenticated' ║
-- ║    para todo usuário logado. Logo o predicado nunca casa: as 2 policies  ║
-- ║    e as 2 views são letra morta — concedem ZERO linha a QUALQUER         ║
-- ║    usuário. Medido: 2 policies de tabela dp_* e 2 views dp_* contendo    ║
-- ║    a string 'auth.jwt'; nenhuma delas retorna nada hoje.                 ║
-- ╚══════════════════════════════════════════════════════════════════════════╝
--
-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║ POR QUE ESTA É A CORREÇÃO                                                ║
-- ║                                                                          ║
-- ║ O mecanismo correto JÁ EXISTE e é server-side, não payload de token:     ║
-- ║   public.dp_has_role(p_role public.dp_user_role) RETURNS boolean         ║
-- ║   (criada em 20260912140000_replay_backfill_canonical_routines.sql:224;  ║
-- ║    SQL STABLE SECURITY DEFINER, search_path fixo, lê public.dp_user_roles ║
-- ║    por auth.uid() com active = true e expires_at no futuro).             ║
-- ║ Assinatura confirmada ao vivo: UM argumento, do enum public.dp_user_role ║
-- ║ ('colaborador','gestor','rh','auditoria','admin','dpo').                 ║
-- ║                                                                          ║
-- ║ Um array de N papéis vira N chamadas unidas por OR, preservando          ║
-- ║ exatamente o conjunto que o array citava — nada é alargado nem           ║
-- ║ estreitado. Recursão não ocorre: dp_has_role é SECURITY DEFINER e roda   ║
-- ║ como postgres, dono de dp_user_roles, e nenhuma das tabelas dp_* tem     ║
-- ║ FORCE ROW LEVEL SECURITY (relforcerowsecurity = false, medido).          ║
-- ║                                                                          ║
-- ║ GRANT EXECUTE indispensável: medido `has_function_privilege              ║
-- ║ ('authenticated', dp_has_role, 'EXECUTE') = false`. A função nunca foi   ║
-- ║ concedida a authenticated (só service_role e dp_mcp_role), porque        ║
-- ║ nenhuma policy a usava. Sem o GRANT desta migration, toda query de       ║
-- ║ authenticated nessas tabelas/views passaria a ERRAR com "permission      ║
-- ║ denied for function dp_has_role" em vez de autorizar. O GRANT não vaza   ║
-- ║ nada: a função só responde sobre o próprio auth.uid() do chamador.       ║
-- ╚══════════════════════════════════════════════════════════════════════════╝
--
-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║ SEM O INSERT DA SEÇÃO 3, AS POLICIES NOVAS TAMBÉM NÃO CONCEDEM NADA     ║
-- ║                                                                          ║
-- ║ dp_has_role() lê public.dp_user_roles, e essa tabela está VAZIA:         ║
-- ║   linhas em public.dp_user_roles ............................... 0      ║
-- ║ A tabela viva de papéis é public.user_roles (coluna `role` do enum       ║
-- ║ public.app_role = 'admin','gestor','rh','user','supervisor',             ║
-- ║ 'coordenador' — confirmado ao vivo):                                     ║
-- ║   linhas em public.user_roles .................................. 12     ║
-- ║     admin ....................................................... 8     ║
-- ║     rh .......................................................... 1     ║
-- ║     gestor ...................................................... 1     ║
-- ║     user ........................................................ 2     ║
-- ║     supervisor / coordenador .................................... 0     ║
-- ║                                                                          ║
-- ║ 3 das 8 linhas de admin apontam user_id sem linha correspondente em      ║
-- ║ auth.users (resíduo de usuários deletados). dp_user_roles tem FK         ║
-- ║ dp_user_roles_user_id_fkey -> auth.users(id), então o INSERT faz JOIN    ║
-- ║ com auth.users e migra as 9 linhas válidas: 5 admin, 1 rh, 1 gestor,     ║
-- ║ 2 colaborador. Sem JOIN a migration abortaria por violação de FK.        ║
-- ║                                                                          ║
-- ║ Mapeamento (app_role -> dp_user_role): admin->admin, rh->rh,             ║
-- ║ gestor|supervisor|coordenador->gestor, user->colaborador.                ║
-- ╚══════════════════════════════════════════════════════════════════════════╝
--
-- LIMITE CONHECIDO, FORA DO ESCOPO DESTA MIGRATION: a view dp_audit_log_rh é
-- security_invoker sobre public.dp_audit_log, cujas policies de authenticated
-- são 'auth_own_events' (actor_user_id = auth.uid()). Com o filtro consertado,
-- quem tem papel rh|auditoria|admin passa a atravessar a view, mas o RLS da
-- tabela base continua limitando às linhas do próprio usuário. Abrir o log para
-- RH exige policy nova em dp_audit_log — decisão de negócio do dono, não
-- incluída aqui.
--
-- NÃO FAZ, deliberadamente: nenhum hook de custom access token, nenhum objeto
-- em auth.*. Custom claims são configuração do projeto Supabase (Auth Hooks),
-- não DDL de migration, e exigem decisão do dono.
--
-- ADITIVA E IDEMPOTENTE. Nenhum DROP de tabela, coluna ou dado. Os 2 DROP
-- POLICY são do par substituído, recriado na mesma transação, com pós-condição
-- fail-closed na seção 4. O INSERT da seção 3 é o ÚNICO desta migration, roda
-- só com dp_user_roles vazia e usa ON CONFLICT DO NOTHING — atribuição feita à
-- mão depois nunca é sobrescrita.

-- ============================================================
-- 1. Policies: 'admin_full' (dp_user_roles) e 'rh_readonly' (dp_data_catalog)
--    Intocadas: 'own_roles' (auth.uid(), já funciona), 'service_full',
--    'service_role_full' (true, já funcionam).
-- ============================================================

-- authenticated precisa de EXECUTE para que as policies e views abaixo possam
-- sequer avaliar o predicado. Ver cabeçalho.
GRANT EXECUTE ON FUNCTION public.dp_has_role(public.dp_user_role) TO authenticated;

DO $pol_ur$
BEGIN
  IF to_regclass('public.dp_user_roles') IS NULL THEN
    RAISE NOTICE 'public.dp_user_roles nao existe neste banco; policy admin_full nao reescrita';
  ELSE
    DROP POLICY IF EXISTS "admin_full" ON public.dp_user_roles;

    CREATE POLICY "admin_full" ON public.dp_user_roles
      FOR ALL TO authenticated
      USING (public.dp_has_role('admin'::public.dp_user_role)
             OR public.dp_has_role('rh'::public.dp_user_role));
  END IF;
END
$pol_ur$;

DO $pol_dc$
BEGIN
  IF to_regclass('public.dp_data_catalog') IS NULL THEN
    RAISE NOTICE 'public.dp_data_catalog nao existe neste banco; policy rh_readonly nao reescrita';
  ELSE
    DROP POLICY IF EXISTS "rh_readonly" ON public.dp_data_catalog;

    CREATE POLICY "rh_readonly" ON public.dp_data_catalog
      FOR SELECT TO authenticated
      USING (public.dp_has_role('rh'::public.dp_user_role)
             OR public.dp_has_role('admin'::public.dp_user_role)
             OR public.dp_has_role('auditoria'::public.dp_user_role));
  END IF;
END
$pol_dc$;

-- ============================================================
-- 2. Views: mesmo filtro, mesma LISTA DE COLUNAS
--    CREATE OR REPLACE VIEW não aceita mudança de colunas, e trocar por
--    DROP + CREATE derrubaria os GRANT que a 20260912143019 depende. Por isso
--    só o WHERE muda: as 9 colunas de dp_audit_log_rh e as 8 de
--    dp_data_catalog_public são byte-a-byte as do pg_get_viewdef vivo.
-- ============================================================

CREATE OR REPLACE VIEW public.dp_audit_log_rh
WITH (security_invoker = true) AS
SELECT id,
       event,
       event_type,
       actor_user_id,
       actor_role,
       CASE
         WHEN ip_address IS NULL THEN NULL::text
         ELSE ((split_part(ip_address::text, '.'::text, 1) || '.'::text) || split_part(ip_address::text, '.'::text, 2)) || '.X.X'::text
       END AS ip_address_masked,
       request_id,
       payload,
       created_at
  FROM public.dp_audit_log
 WHERE public.dp_has_role('rh'::public.dp_user_role)
    OR public.dp_has_role('auditoria'::public.dp_user_role)
    OR public.dp_has_role('admin'::public.dp_user_role);

COMMENT ON VIEW public.dp_audit_log_rh IS 'View para RH/Auditoria: todos os eventos, IP /16 mascarado.
Requer papel rh|auditoria|admin ativo em dp_user_roles (dp_has_role), nao claim de JWT.
LGPD: acesso fundamentado em interesse legitimo e obrigacao legal.';

CREATE OR REPLACE VIEW public.dp_data_catalog_public
WITH (security_invoker = true) AS
SELECT table_name,
       column_name,
       sensitivity::text AS sensitivity,
       lgpd_category,
       legal_basis,
       retention_days,
       encrypted,
       masking_rule
  FROM public.dp_data_catalog
 WHERE public.dp_has_role('rh'::public.dp_user_role)
    OR public.dp_has_role('auditoria'::public.dp_user_role)
    OR public.dp_has_role('admin'::public.dp_user_role)
    OR public.dp_has_role('dpo'::public.dp_user_role);

COMMENT ON VIEW public.dp_data_catalog_public IS 'Inventario PII para DPO e auditoria.
Requer papel rh|auditoria|admin|dpo ativo em dp_user_roles (dp_has_role), nao claim de JWT.
Base: LGPD Art. 37 - obrigacao de manter registros de atividades de tratamento.';

-- Os GRANT do canônico, reafirmados. CREATE OR REPLACE VIEW preserva ACL, mas
-- reafirmar torna a migration correta também em banco novo.
GRANT SELECT ON public.dp_audit_log_rh TO authenticated;
GRANT SELECT ON public.dp_data_catalog_public TO authenticated;
GRANT ALL ON public.dp_audit_log_rh TO service_role;
GRANT ALL ON public.dp_data_catalog_public TO service_role;

-- ============================================================
-- 3. Popular dp_user_roles a partir de public.user_roles
--    É O QUE DESTRAVA O ACESSO: sem linha aqui, dp_has_role() devolve false
--    para todos e as policies/views da seção 1 e 2 continuam não concedendo
--    nada, exatamente como o predicado de JWT que elas substituem.
-- ============================================================

DO $seed$
DECLARE
  v_inseridas integer;
BEGIN
  IF to_regclass('public.dp_user_roles') IS NULL OR to_regclass('public.user_roles') IS NULL THEN
    RAISE NOTICE 'dp_user_roles ou user_roles nao existe neste banco; carga de papeis ignorada';
    RETURN;
  END IF;

  -- Só com a tabela vazia: atribuição feita à mão depois tem precedência.
  IF EXISTS (SELECT 1 FROM public.dp_user_roles) THEN
    RAISE NOTICE 'public.dp_user_roles ja tem linhas; carga a partir de user_roles ignorada';
    RETURN;
  END IF;

  INSERT INTO public.dp_user_roles (user_id, role, notes)
  SELECT DISTINCT
         ur.user_id,
         (CASE ur.role::text
            WHEN 'admin'       THEN 'admin'
            WHEN 'rh'          THEN 'rh'
            WHEN 'gestor'      THEN 'gestor'
            WHEN 'supervisor'  THEN 'gestor'
            WHEN 'coordenador' THEN 'gestor'
            WHEN 'user'        THEN 'colaborador'
          END)::public.dp_user_role,
         'Migrado de public.user_roles por 20261209210000_dp_autorizacao_por_papel'
    FROM public.user_roles ur
    JOIN auth.users u ON u.id = ur.user_id
   WHERE ur.role::text IN ('admin', 'rh', 'gestor', 'supervisor', 'coordenador', 'user')
  ON CONFLICT (user_id, role) DO NOTHING;

  GET DIAGNOSTICS v_inseridas = ROW_COUNT;
  RAISE NOTICE 'dp_user_roles: % papeis migrados de public.user_roles', v_inseridas;
END
$seed$;

-- ============================================================
-- 4. PÓS-CONDIÇÕES fail-closed
-- ============================================================

DO $pos$
DECLARE
  v_jwt_policies integer;
  v_jwt_views    integer;
  v_novas        integer;
  v_admins       integer;
  v_origem       integer;
BEGIN
  -- 4.1 Nenhuma policy de tabela dp_* decide por claim de JWT.
  SELECT count(*) INTO v_jwt_policies
    FROM pg_policies
   WHERE schemaname = 'public'
     AND tablename LIKE 'dp\_%'
     AND (coalesce(qual, '') || coalesce(with_check, '')) LIKE '%auth.jwt%';

  IF v_jwt_policies > 0 THEN
    RAISE EXCEPTION 'pos-condicao: % policy(s) de tabela dp_* ainda decidem por auth.jwt() — authz morta continua no lugar', v_jwt_policies;
  END IF;

  -- 4.2 As 2 policies substituídas existem e chamam dp_has_role. Citadas pelo
  --     nome exato: 'admin_full' em public.dp_user_roles e 'rh_readonly' em
  --     public.dp_data_catalog.
  IF to_regclass('public.dp_user_roles') IS NOT NULL THEN
    SELECT count(*) INTO v_novas
      FROM pg_policies
     WHERE schemaname = 'public'
       AND tablename = 'dp_user_roles'
       AND policyname = 'admin_full'
       AND qual LIKE '%dp_has_role%';

    IF v_novas <> 1 THEN
      RAISE EXCEPTION 'pos-condicao: policy "admin_full" em public.dp_user_roles nao esta usando dp_has_role (achei %)', v_novas;
    END IF;
  END IF;

  IF to_regclass('public.dp_data_catalog') IS NOT NULL THEN
    SELECT count(*) INTO v_novas
      FROM pg_policies
     WHERE schemaname = 'public'
       AND tablename = 'dp_data_catalog'
       AND policyname = 'rh_readonly'
       AND qual LIKE '%dp_has_role%';

    IF v_novas <> 1 THEN
      RAISE EXCEPTION 'pos-condicao: policy "rh_readonly" em public.dp_data_catalog nao esta usando dp_has_role (achei %)', v_novas;
    END IF;
  END IF;

  -- 4.3 Nenhuma view dp_* decide por claim de JWT.
  SELECT count(*) INTO v_jwt_views
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public'
     AND c.relkind = 'v'
     AND c.relname LIKE 'dp\_%'
     AND pg_get_viewdef(c.oid, true) ILIKE '%auth.jwt%';

  IF v_jwt_views > 0 THEN
    RAISE EXCEPTION 'pos-condicao: % view(s) dp_* ainda filtram por auth.jwt()', v_jwt_views;
  END IF;

  -- 4.4 authenticated consegue avaliar o predicado. Sem isto as policies erram
  --     em vez de autorizar.
  IF NOT has_function_privilege('authenticated', 'public.dp_has_role(public.dp_user_role)', 'EXECUTE') THEN
    RAISE EXCEPTION 'pos-condicao: authenticated sem EXECUTE em dp_has_role — policies e views dp_* falhariam com permission denied';
  END IF;

  -- 4.5 A carga de papéis funcionou: se havia origem mapeável em user_roles com
  --     usuário vivo, dp_user_roles tem de ter admin ativo. Em banco novo (sem
  --     origem) a asserção não se aplica.
  IF to_regclass('public.dp_user_roles') IS NOT NULL AND to_regclass('public.user_roles') IS NOT NULL THEN
    SELECT count(*) INTO v_origem
      FROM public.user_roles ur
      JOIN auth.users u ON u.id = ur.user_id
     WHERE ur.role::text = 'admin';

    SELECT count(*) INTO v_admins
      FROM public.dp_user_roles
     WHERE role = 'admin'::public.dp_user_role
       AND active = true
       AND (expires_at IS NULL OR expires_at > now());

    IF v_origem > 0 AND v_admins = 0 THEN
      RAISE EXCEPTION 'pos-condicao: public.user_roles tem % admin(s) com usuario vivo, mas dp_user_roles nao tem nenhum admin ativo — a autorizacao dp_* continua nao concedendo nada', v_origem;
    END IF;
  END IF;
END
$pos$;
