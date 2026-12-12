-- ============================================================================
-- VERSIONA AS ÓRFÃS DE ESTRUTURA DA FAMÍLIA dp_* — tabelas, partições e views
--
-- ADITIVA E IDEMPOTENTE. Nenhum DROP de tabela, coluna, dado ou policy; nenhum
-- seed. No canônico de hoje é NO-OP (tudo aqui já existe lá). O ganho é para
-- banco novo, preview e DR, onde hoje nada disso nasce.
--
-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║ POR QUE A VERSÃO 20260912141000 — medido, não suposto                    ║
-- ║                                                                          ║
-- ║ DEPOIS de 20260912140000_replay_backfill_canonical_routines.sql, que     ║
-- ║ cria as rotinas que esta migration usa: dp_audit_log_immutable (:63),    ║
-- ║ dp_audit_log_prevent_future (:81), dp_set_updated_at, dp_has_role        ║
-- ║ (:224) e dp_create_next_partition (:186), além dos 2 enums (:38, :44).   ║
-- ║                                                                          ║
-- ║ ANTES de 20260912143019_p0_views_revoke_public.sql, que hoje ABORTA o    ║
-- ║ replay com:                                                              ║
-- ║   "P0 view ACL remediation requires all 42 expected views; missing:      ║
-- ║    dp_audit_log_colaborador, dp_audit_log_rh, dp_data_catalog_public,    ║
-- ║    dp_security_advisors, dp_slow_queries, v_audit_events_unified"        ║
-- ║ As 6 views estão no array `expected_views` daquele arquivo (:14-24) e a  ║
-- ║ asserção é fail-closed: `to_regclass IS NULL` → RAISE EXCEPTION (:28).  ║
-- ║ A 20260911192000, que tem o MESMO array, tolera drift parcial (:36-40),  ║
-- ║ então não precisa das views e não muda de comportamento com esta aqui.  ║
-- ║                                                                          ║
-- ║ Também destrava 20261209130000_indices_fks_sem_indice.sql:50, que falha  ║
-- ║ com `relation "public.dp_user_roles" does not exist`.                   ║
-- ╚══════════════════════════════════════════════════════════════════════════╝
--
-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║ CONVIVÊNCIA COM 20261019235900_versiona_ddl_orfao_dp.sql                 ║
-- ║                                                                          ║
-- ║ Aquela migration roda DEPOIS desta e também cria dp_audit_log, a PK, as  ║
-- ║ partições, os índices, as 3 policies e os 3 triggers. As duas são        ║
-- ║ idempotentes e nenhuma reclama se a outra já criou:                      ║
-- ║   • tabela: CREATE TABLE IF NOT EXISTS nas duas;                        ║
-- ║   • PK e partições: bloco DO com teste no catálogo nas duas;            ║
-- ║   • índices: CREATE INDEX IF NOT EXISTS nas duas;                       ║
-- ║   • policies: aqui são criadas só se ausentes (sem DROP); lá o           ║
-- ║     DROP+CREATE as recria idênticas;                                     ║
-- ║   • triggers: aqui só se ausentes; lá DROP+CREATE idênticos.            ║
-- ║ A definição da tabela é a MESMA dos dois arquivos, de propósito: um      ║
-- ║ `CREATE TABLE IF NOT EXISTS` divergente seria no-op silencioso           ║
-- ║ (docs/agentes/banco.md, "Armadilha").                                   ║
-- ║                                                                          ║
-- ║ UMA DIFERENÇA DELIBERADA: a janela de partições. O laço de              ║
-- ║ 20261019235900:160 é `WHILE v_mes < date '2027-02-01'`, então para em    ║
-- ║ 2027-01 e `dp_audit_log_2027_02` — que EXISTE no canônico, criada em     ║
-- ║ execução por dp_create_next_partition() — nunca nasce no replay. Aqui a  ║
-- ║ janela vai até 2027-03-01 e cobre 2027_02. Como as duas testam o         ║
-- ║ catálogo antes de criar, a sobreposição é no-op.                        ║
-- ╚══════════════════════════════════════════════════════════════════════════╝
--
-- ESCOPO E DECISÕES REGISTRADAS
--   • SEM SEED. As 6 tabelas nascem VAZIAS. O canônico tem 10 linhas em
--     dp_data_catalog, 3 em dp_audit_config, 4 em dp_environments, 24 em
--     dp_backup_runbook e 39 em dp_mcp_config — conteúdo de documentação e de
--     configuração, não estrutura. Em particular dp_mcp_config guarda DUAS
--     CREDENCIAIS BEARER EM TEXTO CLARO no canônico (auth_api_key,
--     auth_path_token): a ESTRUTURA é versionada aqui porque o replay precisa
--     dela, e NENHUM valor é copiado para arquivo versionado. Rotação e secret
--     store são decisão do dono (AGENTS.md §2.8).
--   • GRANT MÍNIMO, não o ACL do canônico. No canônico `anon` e
--     `authenticated` têm arwdDxtm (ALL) nas 6 tabelas — um furo de
--     multiempresa que seria errado nascer em banco novo. Aqui cada papel
--     recebe só o que a POLICY dele permite usar: service_role ALL onde há
--     policy ALL de service_role; authenticated SELECT em dp_data_catalog
--     (policy rh_readonly) e SELECT/INSERT/UPDATE/DELETE em dp_user_roles
--     (policies own_roles + admin_full). `anon` não recebe nada.
--   • `dp_mcp_role` não recebe GRANT aqui: o papel só é criado em
--     20261019235900, que roda depois. Nada entre as duas versões depende
--     disso.
--   • 2 COLUNAS DE `auditoria` ENTRAM AQUI, não na 20261203210000: a view
--     `v_audit_events_unified` lê `auditoria.entidade` e `auditoria.entidade_id`
--     (pg_get_viewdef do canônico), e as duas colunas são órfãs. Sem elas a
--     view não compila nesta posição e a 20260912143019 continuaria falhando.
--     As duas são ADD COLUMN IF NOT EXISTS aqui e lá — as duas convivem.
-- ============================================================================

-- ============================================================
-- 1. ENUMS — no-op se 20260912140000 já criou (ela roda antes)
-- ============================================================
DO $enums$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type WHERE typname = 'dp_pii_sensitivity' AND typnamespace = 'public'::regnamespace
  ) THEN
    CREATE TYPE public.dp_pii_sensitivity AS ENUM ('publico', 'interno', 'confidencial', 'sensivel', 'critico');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_type WHERE typname = 'dp_user_role' AND typnamespace = 'public'::regnamespace
  ) THEN
    CREATE TYPE public.dp_user_role AS ENUM ('colaborador', 'gestor', 'rh', 'auditoria', 'admin', 'dpo');
  END IF;
END
$enums$;

-- ============================================================
-- 2. dp_audit_log — tabela particionada, PK, partições, índices
-- ============================================================
-- Definição idêntica à de 20261019235900:112-135, de propósito.
CREATE TABLE IF NOT EXISTS public.dp_audit_log (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  event text NOT NULL,
  event_type text DEFAULT 'system'::text NOT NULL,
  actor_user_id uuid,
  actor_role text,
  ip_address inet,
  request_id uuid,
  session_id uuid,
  payload jsonb,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT dp_audit_log_actor_role_valid CHECK (
    actor_role IS NULL
    OR actor_role = ANY (ARRAY['colaborador'::text, 'gestor'::text, 'rh'::text, 'admin'::text, 'sistema'::text, 'auditoria'::text])
  ),
  CONSTRAINT dp_audit_log_event_length CHECK (length(event) <= 200),
  CONSTRAINT dp_audit_log_event_nonempty CHECK (length(btrim(event)) > 0),
  CONSTRAINT dp_audit_log_event_type_valid CHECK (
    event_type = ANY (ARRAY['system'::text, 'user'::text, 'admin'::text, 'compliance'::text, 'security'::text, 'error'::text])
  ),
  CONSTRAINT dp_audit_log_payload_must_be_object CHECK (
    payload IS NULL OR jsonb_typeof(payload) = 'object'::text
  )
) PARTITION BY RANGE (created_at);

COMMENT ON TABLE public.dp_audit_log IS 'Audit log Departamento Pessoal — IMUTÁVEL (sem UPDATE/DELETE de roles de aplicação). Particionado por mês. LGPD Art.37. Conteúdo: metadata de eventos — NÃO armazena PII raw no payload.';

DO $pk$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'dp_audit_log_pkey' AND conrelid = 'public.dp_audit_log'::regclass
  ) THEN
    ALTER TABLE public.dp_audit_log ADD CONSTRAINT dp_audit_log_pkey PRIMARY KEY (id, created_at);
  END IF;
END
$pk$;

-- Partições mensais de 2026-07 a 2027-02 (8) + a DEFAULT. A janela vai até
-- 2027-03-01 justamente para cobrir dp_audit_log_2027_02, que 20261019235900
-- não cria. As mensais nascem ANTES da DEFAULT: anexar faixa com DEFAULT
-- existente obriga o Postgres a varrer a default, e aqui ela está vazia.
DO $parts$
DECLARE
  v_mes date := date '2026-07-01';
  v_nome text;
BEGIN
  WHILE v_mes < date '2027-03-01' LOOP
    v_nome := 'dp_audit_log_' || to_char(v_mes, 'YYYY_MM');
    IF NOT EXISTS (SELECT 1 FROM pg_class WHERE relname = v_nome AND relnamespace = 'public'::regnamespace) THEN
      EXECUTE format(
        'CREATE TABLE public.%I PARTITION OF public.dp_audit_log FOR VALUES FROM (%L) TO (%L)',
        v_nome, v_mes, (v_mes + interval '1 month')::date
      );
    END IF;
    -- RLS em CADA partição: consulta direta a uma filha usa a RLS da filha.
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', v_nome);
    v_mes := (v_mes + interval '1 month')::date;
  END LOOP;

  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE relname = 'dp_audit_log_default' AND relnamespace = 'public'::regnamespace) THEN
    CREATE TABLE public.dp_audit_log_default PARTITION OF public.dp_audit_log DEFAULT;
  END IF;
  ALTER TABLE public.dp_audit_log_default ENABLE ROW LEVEL SECURITY;
END
$parts$;

CREATE INDEX IF NOT EXISTS dp_audit_log_created_at_idx ON public.dp_audit_log USING btree (created_at DESC);
CREATE INDEX IF NOT EXISTS dp_audit_log_event_idx ON public.dp_audit_log USING btree (event);
CREATE INDEX IF NOT EXISTS dp_audit_log_event_type_idx ON public.dp_audit_log USING btree (event_type);
CREATE INDEX IF NOT EXISTS dp_audit_log_actor_idx ON public.dp_audit_log USING btree (actor_user_id) WHERE (actor_user_id IS NOT NULL);
CREATE INDEX IF NOT EXISTS dp_audit_log_ip_idx ON public.dp_audit_log USING btree (ip_address) WHERE (ip_address IS NOT NULL);
CREATE INDEX IF NOT EXISTS dp_audit_log_request_idx ON public.dp_audit_log USING btree (request_id) WHERE (request_id IS NOT NULL);
CREATE INDEX IF NOT EXISTS dp_audit_log_payload_gin ON public.dp_audit_log USING gin (payload) WHERE (payload IS NOT NULL);

ALTER TABLE public.dp_audit_log ENABLE ROW LEVEL SECURITY;

-- As 3 policies do canônico, criadas só se ausentes (sem DROP: DROP de policy
-- é proibido nesta tarefa e seria silencioso se o nome divergisse).
DO $pol_log$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'dp_audit_log' AND policyname = 'auth_own_events'
  ) THEN
    CREATE POLICY "auth_own_events" ON public.dp_audit_log
      FOR SELECT TO authenticated
      USING (actor_user_id = auth.uid());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'dp_audit_log' AND policyname = 'service_role_insert_only'
  ) THEN
    CREATE POLICY "service_role_insert_only" ON public.dp_audit_log
      FOR INSERT TO service_role
      WITH CHECK (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'dp_audit_log' AND policyname = 'service_role_select'
  ) THEN
    CREATE POLICY "service_role_select" ON public.dp_audit_log
      FOR SELECT TO service_role
      USING (true);
  END IF;
END
$pol_log$;

-- GRANT MÍNIMO: só SELECT, só authenticated (a RLS filtra para o próprio
-- evento). Não concede DML nem toca em anon — seria desfazer a 20261115000000.
GRANT SELECT ON public.dp_audit_log TO authenticated;

-- Os 3 triggers de imutabilidade. As funções vêm de 20260912140000:63 e :81.
-- Sem eles a tabela aceita UPDATE e DELETE enquanto o COMMENT diz "IMUTÁVEL".
DO $trg_log$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgrelid = 'public.dp_audit_log'::regclass
      AND NOT tgisinternal AND tgname = 'dp_audit_log_no_update'
  ) THEN
    CREATE TRIGGER dp_audit_log_no_update
      BEFORE UPDATE ON public.dp_audit_log
      FOR EACH ROW EXECUTE FUNCTION public.dp_audit_log_immutable();
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgrelid = 'public.dp_audit_log'::regclass
      AND NOT tgisinternal AND tgname = 'dp_audit_log_no_delete'
  ) THEN
    CREATE TRIGGER dp_audit_log_no_delete
      BEFORE DELETE ON public.dp_audit_log
      FOR EACH ROW EXECUTE FUNCTION public.dp_audit_log_immutable();
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgrelid = 'public.dp_audit_log'::regclass
      AND NOT tgisinternal AND tgname = 'dp_audit_log_integrity_check'
  ) THEN
    CREATE TRIGGER dp_audit_log_integrity_check
      BEFORE INSERT ON public.dp_audit_log
      FOR EACH ROW EXECUTE FUNCTION public.dp_audit_log_prevent_future();
  END IF;
END
$trg_log$;

-- ============================================================
-- 3. dp_user_roles — papéis de aplicação
-- ============================================================
CREATE TABLE IF NOT EXISTS public.dp_user_roles (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid NOT NULL,
  role public.dp_user_role NOT NULL,
  granted_by uuid,
  granted_at timestamp with time zone DEFAULT now() NOT NULL,
  expires_at timestamp with time zone,
  active boolean DEFAULT true NOT NULL,
  notes text
);

COMMENT ON TABLE public.dp_user_roles IS 'Atribuicao de roles a usuarios. Gerenciado pelo role rh ou admin.
Integracao: JWT claims devem incluir role via custom claim (Supabase Auth hook).
Exemplo de hook SQL: SELECT role FROM dp_user_roles WHERE user_id = uid AND active = true LIMIT 1.';

DO $ur$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'dp_user_roles_pkey' AND conrelid = 'public.dp_user_roles'::regclass) THEN
    ALTER TABLE public.dp_user_roles ADD CONSTRAINT dp_user_roles_pkey PRIMARY KEY (id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'dp_user_roles_user_id_role_key' AND conrelid = 'public.dp_user_roles'::regclass) THEN
    ALTER TABLE public.dp_user_roles ADD CONSTRAINT dp_user_roles_user_id_role_key UNIQUE (user_id, role);
  END IF;

  -- As 2 FKs para auth.users do canônico. dp_has_role() (20260912140000:224)
  -- lê esta tabela, então o vínculo com o usuário é o contrato dela.
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'dp_user_roles_user_id_fkey' AND conrelid = 'public.dp_user_roles'::regclass) THEN
    ALTER TABLE public.dp_user_roles
      ADD CONSTRAINT dp_user_roles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'dp_user_roles_granted_by_fkey' AND conrelid = 'public.dp_user_roles'::regclass) THEN
    ALTER TABLE public.dp_user_roles
      ADD CONSTRAINT dp_user_roles_granted_by_fkey FOREIGN KEY (granted_by) REFERENCES auth.users(id);
  END IF;
END
$ur$;

CREATE INDEX IF NOT EXISTS dp_user_roles_user_idx ON public.dp_user_roles USING btree (user_id) WHERE (active = true);
CREATE INDEX IF NOT EXISTS dp_user_roles_active_idx ON public.dp_user_roles USING btree (user_id, role) WHERE (active = true);

ALTER TABLE public.dp_user_roles ENABLE ROW LEVEL SECURITY;

-- audit-migration-style: allow-jwt-authz reproduz fielmente a policy do canonico, que decide por claim de JWT; trocar por is_admin(auth.uid()) mudaria o controle vivo e e decisao do dono "admin_full"
DO $pol_ur$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'dp_user_roles' AND policyname = 'own_roles') THEN
    CREATE POLICY own_roles ON public.dp_user_roles
      FOR SELECT TO authenticated
      USING (user_id = auth.uid());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'dp_user_roles' AND policyname = 'admin_full') THEN
    CREATE POLICY admin_full ON public.dp_user_roles
      FOR ALL TO authenticated
      USING ((auth.jwt() ->> 'role'::text) = ANY (ARRAY['admin'::text, 'rh'::text]));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'dp_user_roles' AND policyname = 'service_full') THEN
    CREATE POLICY service_full ON public.dp_user_roles
      FOR ALL TO service_role
      USING (true) WITH CHECK (true);
  END IF;
END
$pol_ur$;

GRANT ALL ON TABLE public.dp_user_roles TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.dp_user_roles TO authenticated;

-- ============================================================
-- 4. dp_data_catalog — Data Map LGPD Art. 37
-- ============================================================
CREATE TABLE IF NOT EXISTS public.dp_data_catalog (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  table_name text NOT NULL,
  column_name text NOT NULL,
  sensitivity public.dp_pii_sensitivity NOT NULL,
  lgpd_category text NOT NULL,
  legal_basis text NOT NULL,
  data_subject text DEFAULT 'colaborador'::text NOT NULL,
  retention_days integer,
  encrypted boolean DEFAULT false NOT NULL,
  masking_rule text,
  notes text,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);

COMMENT ON TABLE public.dp_data_catalog IS 'Inventário de dados pessoais (Data Map) — LGPD Art. 37.
Obrigatório manter atualizado. Auditado pelo Encarregado (DPO).';

DO $dc$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'dp_data_catalog_pkey' AND conrelid = 'public.dp_data_catalog'::regclass) THEN
    ALTER TABLE public.dp_data_catalog ADD CONSTRAINT dp_data_catalog_pkey PRIMARY KEY (id);
  END IF;

  -- A unique é o que impede entrada duplicada no Data Map, e é a chave que
  -- dp_catalog_pii() (20260912140000:97) usa para fazer upsert.
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'dp_data_catalog_table_name_column_name_key' AND conrelid = 'public.dp_data_catalog'::regclass) THEN
    ALTER TABLE public.dp_data_catalog
      ADD CONSTRAINT dp_data_catalog_table_name_column_name_key UNIQUE (table_name, column_name);
  END IF;
END
$dc$;

CREATE INDEX IF NOT EXISTS dp_data_catalog_table_idx ON public.dp_data_catalog USING btree (table_name);
CREATE INDEX IF NOT EXISTS dp_data_catalog_sensitivity_idx ON public.dp_data_catalog USING btree (sensitivity);

ALTER TABLE public.dp_data_catalog ENABLE ROW LEVEL SECURITY;

-- audit-migration-style: allow-jwt-authz reproduz fielmente a policy do canonico, que decide por claim de JWT; trocar por is_admin(auth.uid()) mudaria o controle vivo e e decisao do dono "rh_readonly"
DO $pol_dc$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'dp_data_catalog' AND policyname = 'rh_readonly') THEN
    CREATE POLICY rh_readonly ON public.dp_data_catalog
      FOR SELECT TO authenticated
      USING ((auth.jwt() ->> 'role'::text) = ANY (ARRAY['rh'::text, 'admin'::text, 'auditoria'::text]));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'dp_data_catalog' AND policyname = 'service_role_full') THEN
    CREATE POLICY service_role_full ON public.dp_data_catalog
      FOR ALL TO service_role
      USING (true) WITH CHECK (true);
  END IF;
END
$pol_dc$;

GRANT ALL ON TABLE public.dp_data_catalog TO service_role;
GRANT SELECT ON TABLE public.dp_data_catalog TO authenticated;

-- Os 2 triggers órfãos de dp_data_catalog, pelo pg_get_triggerdef do canônico.
-- As duas funções já são versionadas em 20260912140000 (dp_set_updated_at e
-- dp_track_pii_access), e sem o vínculo o updated_at congela e a alteração do
-- Data Map não deixa trilha.
DO $trg_dc$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgrelid = 'public.dp_data_catalog'::regclass
      AND NOT tgisinternal AND tgname = 'dp_data_catalog_updated_at'
  ) THEN
    CREATE TRIGGER dp_data_catalog_updated_at
      BEFORE UPDATE ON public.dp_data_catalog
      FOR EACH ROW EXECUTE FUNCTION public.dp_set_updated_at();
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgrelid = 'public.dp_data_catalog'::regclass
      AND NOT tgisinternal AND tgname = 'dp_data_catalog_audit'
  ) THEN
    CREATE TRIGGER dp_data_catalog_audit
      AFTER INSERT OR DELETE OR UPDATE ON public.dp_data_catalog
      FOR EACH ROW EXECUTE FUNCTION public.dp_track_pii_access();
  END IF;
END
$trg_dc$;

-- ============================================================
-- 5. dp_audit_config — o que auditar por tabela
-- ============================================================
CREATE TABLE IF NOT EXISTS public.dp_audit_config (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  table_name text NOT NULL,
  audit_reads boolean DEFAULT false NOT NULL,
  audit_writes boolean DEFAULT true NOT NULL,
  audit_ddl boolean DEFAULT true NOT NULL,
  enabled boolean DEFAULT true NOT NULL,
  configured_at timestamp with time zone DEFAULT now() NOT NULL,
  configured_by text DEFAULT CURRENT_USER NOT NULL,
  notes text
);

COMMENT ON TABLE public.dp_audit_config IS 'Registro de politicas de auditoria por tabela para LGPD Art. 37 e 39.
PROCEDIMENTO DE ATIVACAO pgaudit:
  1. Acessar Supabase Dashboard > Database > Extensions
  2. Habilitar pgaudit
  3. Executar: ALTER DATABASE postgres SET pgaudit.log = ''write'';
  4. Executar: ALTER DATABASE postgres SET pgaudit.log_relation = ''on'';
  5. Para cada tabela em dp_audit_config WHERE enabled=true E audit_writes=true:
     SECURITY LABEL FOR pgaudit ON TABLE public.<tabela> IS ''OBJECT'';
  ATENCAO: pgaudit.log = ''all'' enche o disco em horas. Usar SOMENTE ''write''.';

DO $ac$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'dp_audit_config_pkey' AND conrelid = 'public.dp_audit_config'::regclass) THEN
    ALTER TABLE public.dp_audit_config ADD CONSTRAINT dp_audit_config_pkey PRIMARY KEY (id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'dp_audit_config_table_name_key' AND conrelid = 'public.dp_audit_config'::regclass) THEN
    ALTER TABLE public.dp_audit_config ADD CONSTRAINT dp_audit_config_table_name_key UNIQUE (table_name);
  END IF;
END
$ac$;

CREATE INDEX IF NOT EXISTS dp_audit_config_enabled_idx ON public.dp_audit_config USING btree (table_name) WHERE (enabled = true);

ALTER TABLE public.dp_audit_config ENABLE ROW LEVEL SECURITY;

DO $pol_ac$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'dp_audit_config' AND policyname = 'service_role_full_audit_config') THEN
    CREATE POLICY service_role_full_audit_config ON public.dp_audit_config
      FOR ALL TO service_role
      USING (true) WITH CHECK (true);
  END IF;
END
$pol_ac$;

GRANT ALL ON TABLE public.dp_audit_config TO service_role;

-- ============================================================
-- 6. dp_environments — ambientes, RTO/RPO e se o CI pode tocar
-- ============================================================
CREATE TABLE IF NOT EXISTS public.dp_environments (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  env_name text NOT NULL,
  supabase_ref text,
  description text,
  is_production boolean DEFAULT false NOT NULL,
  ci_allowed boolean DEFAULT false NOT NULL,
  rto_minutes integer,
  rpo_minutes integer,
  notes text,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);

COMMENT ON TABLE public.dp_environments IS 'Definicao de ambientes e suas politicas de RTO/RPO.
REGRA: apenas production tem is_production=true. CI so pode apontar para ci_allowed=true.';

DO $env$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'dp_environments_pkey' AND conrelid = 'public.dp_environments'::regclass) THEN
    ALTER TABLE public.dp_environments ADD CONSTRAINT dp_environments_pkey PRIMARY KEY (id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'dp_environments_env_name_key' AND conrelid = 'public.dp_environments'::regclass) THEN
    ALTER TABLE public.dp_environments ADD CONSTRAINT dp_environments_env_name_key UNIQUE (env_name);
  END IF;
END
$env$;

ALTER TABLE public.dp_environments ENABLE ROW LEVEL SECURITY;

DO $pol_env$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'dp_environments' AND policyname = 'service_role_env') THEN
    CREATE POLICY service_role_env ON public.dp_environments
      FOR ALL TO service_role
      USING (true) WITH CHECK (true);
  END IF;
END
$pol_env$;

GRANT ALL ON TABLE public.dp_environments TO service_role;

-- ============================================================
-- 7. dp_backup_runbook — runbook de backup/DR passo a passo
-- ============================================================
CREATE TABLE IF NOT EXISTS public.dp_backup_runbook (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  step_number integer NOT NULL,
  step_title text NOT NULL,
  step_command text,
  step_notes text,
  is_destructive boolean DEFAULT false NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);

COMMENT ON TABLE public.dp_backup_runbook IS 'Runbook de backup/restore E migracao de secrets. Ver steps 10-14 para Item 7.
STATUS Item 7: Chave PII migrada para Vault (vault.secrets.dp_pii_master_key).
PENDENTE: DATABASE_URL e SERVICE_ROLE_KEY ainda em plaintext no compose da stack 182.
Migracao para Docker Secrets requer modificacao do MCP para ler _FILE suffix.';

DO $rb$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'dp_backup_runbook_pkey' AND conrelid = 'public.dp_backup_runbook'::regclass) THEN
    ALTER TABLE public.dp_backup_runbook ADD CONSTRAINT dp_backup_runbook_pkey PRIMARY KEY (id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'dp_backup_runbook_step_number_key' AND conrelid = 'public.dp_backup_runbook'::regclass) THEN
    ALTER TABLE public.dp_backup_runbook ADD CONSTRAINT dp_backup_runbook_step_number_key UNIQUE (step_number);
  END IF;
END
$rb$;

ALTER TABLE public.dp_backup_runbook ENABLE ROW LEVEL SECURITY;

DO $pol_rb$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'dp_backup_runbook' AND policyname = 'service_role_full_runbook') THEN
    CREATE POLICY service_role_full_runbook ON public.dp_backup_runbook
      FOR ALL TO service_role
      USING (true) WITH CHECK (true);
  END IF;
END
$pol_rb$;

GRANT ALL ON TABLE public.dp_backup_runbook TO service_role;

-- ============================================================
-- 8. dp_mcp_config — ESTRUTURA apenas, SEM NENHUM VALOR
-- ============================================================
-- No canônico esta tabela guarda 39 linhas, DUAS DELAS credenciais bearer em
-- texto claro (auth_api_key, auth_path_token). Aqui nasce VAZIA: nenhum valor
-- de configuração e nenhum segredo entra em arquivo versionado (AGENTS.md
-- §2.8). Rotação + secret store seguem sendo decisão do dono.
CREATE TABLE IF NOT EXISTS public.dp_mcp_config (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  config_key text NOT NULL,
  config_val text NOT NULL,
  description text,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);

COMMENT ON TABLE public.dp_mcp_config IS 'Configuracao e versoes do MCP e schema. Usar como fonte de verdade para CI/CD.
Item 13: antes de cada deploy, verificar: SELECT config_val FROM dp_mcp_config WHERE config_key=''schema_version''';

DO $mc$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'dp_mcp_config_pkey' AND conrelid = 'public.dp_mcp_config'::regclass) THEN
    ALTER TABLE public.dp_mcp_config ADD CONSTRAINT dp_mcp_config_pkey PRIMARY KEY (id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'dp_mcp_config_config_key_key' AND conrelid = 'public.dp_mcp_config'::regclass) THEN
    ALTER TABLE public.dp_mcp_config ADD CONSTRAINT dp_mcp_config_config_key_key UNIQUE (config_key);
  END IF;
END
$mc$;

ALTER TABLE public.dp_mcp_config ENABLE ROW LEVEL SECURITY;

DO $pol_mc$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'dp_mcp_config' AND policyname = 'service_role_mcp_config') THEN
    CREATE POLICY service_role_mcp_config ON public.dp_mcp_config
      FOR ALL TO service_role
      USING (true) WITH CHECK (true);
  END IF;
END
$pol_mc$;

GRANT ALL ON TABLE public.dp_mcp_config TO service_role;

-- ============================================================
-- 9. COLUNAS DE `auditoria` QUE A VIEW UNIFICADA LÊ
-- ============================================================
-- `v_audit_events_unified` projeta auditoria.entidade e auditoria.entidade_id.
-- As duas são órfãs e também entram em 20261203210000 (ADD COLUMN IF NOT
-- EXISTS nos dois arquivos — as duas convivem). Sem elas aqui a view não
-- compila nesta posição e a 20260912143019 continua abortando.
ALTER TABLE public.auditoria ADD COLUMN IF NOT EXISTS entidade text;
ALTER TABLE public.auditoria ADD COLUMN IF NOT EXISTS entidade_id text;

-- ============================================================
-- 10. AS 6 VIEWS ÓRFÃS — corpo do pg_get_viewdef do canônico
-- ============================================================
-- security_invoker=true é o que o canônico tem (pg_class.reloptions) e o que
-- 20260912143019 reaplica logo depois. Com SECURITY INVOKER a RLS da tabela
-- base é respeitada: a view não vira porta de saída por cima do RLS.
CREATE OR REPLACE VIEW public.dp_audit_log_colaborador
WITH (security_invoker = true) AS
SELECT id,
       event,
       event_type,
       actor_user_id,
       CASE
         WHEN ip_address IS NULL THEN NULL::inet
         ELSE (((((split_part(ip_address::text, '.'::text, 1) || '.'::text) || split_part(ip_address::text, '.'::text, 2)) || '.'::text) || split_part(ip_address::text, '.'::text, 3)) || '.X'::text)::inet
       END AS ip_address_masked,
       payload,
       created_at
  FROM public.dp_audit_log
 WHERE actor_user_id = auth.uid();

COMMENT ON VIEW public.dp_audit_log_colaborador IS 'SEGURANCA: esta view usa SECURITY INVOKER (padrao) — o RLS da tabela base eh respeitado.
O WHERE actor_user_id = auth.uid() e o filtro de RLS garantem dupla protecao.';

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
 WHERE (auth.jwt() ->> 'role'::text) = ANY (ARRAY['rh'::text, 'auditoria'::text, 'admin'::text]);

COMMENT ON VIEW public.dp_audit_log_rh IS 'View para RH/Auditoria: todos os eventos, IP /16 mascarado.
Requer JWT claim role=rh|auditoria|admin.
LGPD: acesso fundamentado em interesse legítimo e obrigação legal.';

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
 WHERE (auth.jwt() ->> 'role'::text) = ANY (ARRAY['rh'::text, 'auditoria'::text, 'admin'::text, 'dpo'::text]);

COMMENT ON VIEW public.dp_data_catalog_public IS 'Inventario PII para DPO e auditoria. Requer role dpo|admin|auditoria.
Base: LGPD Art. 37 - obrigacao de manter registros de atividades de tratamento.';

CREATE OR REPLACE VIEW public.dp_security_advisors
WITH (security_invoker = true) AS
SELECT 'RLS_DISABLED'::text AS category,
       pg_tables.tablename AS object_name,
       'HIGH'::text AS severity,
       ('ALTER TABLE public.'::text || pg_tables.tablename::text) || ' ENABLE ROW LEVEL SECURITY'::text AS fix_sql
  FROM pg_tables
 WHERE pg_tables.schemaname = 'public'::name
   AND pg_tables.tablename LIKE 'dp_%'::text
   AND pg_tables.tablename NOT LIKE 'dp_audit_log_20%'::text
   AND NOT (pg_tables.tablename IN (SELECT pg_class.relname FROM pg_class WHERE pg_class.relrowsecurity = true))
UNION ALL
SELECT 'FUNCTION_NO_COMMENT'::text AS category,
       p.proname AS object_name,
       'LOW'::text AS severity,
       ('COMMENT ON FUNCTION public.'::text || p.proname::text) || ' IS ''...'';'::text AS fix_sql
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
 WHERE n.nspname = 'public'::name
   AND p.proname LIKE 'dp_%'::text
   AND NOT (EXISTS (SELECT 1 FROM pg_description d WHERE d.objoid = p.oid AND d.description IS NOT NULL));

COMMENT ON VIEW public.dp_security_advisors IS 'Vista de advisors para CI: lista problemas de seguranca detectaveis automaticamente.
No CI: SELECT COUNT(*) FROM dp_security_advisors WHERE severity=''HIGH''; deve ser 0.';

CREATE OR REPLACE VIEW public.dp_slow_queries
WITH (security_invoker = true) AS
SELECT "left"(query, 200) AS query_snippet,
       calls,
       round(mean_exec_time::numeric, 2) AS avg_ms,
       round(total_exec_time::numeric, 2) AS total_ms,
       round(stddev_exec_time::numeric, 2) AS stddev_ms,
       rows,
       round(100.0 * shared_blks_hit::numeric / NULLIF(shared_blks_hit + shared_blks_read, 0)::numeric, 2) AS cache_hit_pct
  FROM extensions.pg_stat_statements
 WHERE mean_exec_time > 100::double precision
   AND query NOT LIKE '%pg_stat_statements%'::text
 ORDER BY mean_exec_time DESC;

COMMENT ON VIEW public.dp_slow_queries IS 'Queries com media > 100ms. Usar para tuning de performance.
Requer: pg_stat_statements instalado (ja esta).';

CREATE OR REPLACE VIEW public.v_audit_events_unified
WITH (security_invoker = true) AS
SELECT 'audit_log'::text AS source_table, tabela AS entidade, registro_id::text AS entidade_id, acao, user_id, dados_anteriores, dados_novos, created_at
  FROM public.audit_log
UNION ALL
SELECT 'audit_logs'::text AS source_table, entity AS entidade, entity_id AS entidade_id, action AS acao, user_id, old_values AS dados_anteriores, new_values AS dados_novos, created_at
  FROM public.audit_logs
UNION ALL
SELECT 'auditoria'::text AS source_table, entidade, entidade_id, acao, usuario_id AS user_id, dados_anteriores, dados_novos, created_at
  FROM public.auditoria
UNION ALL
SELECT 'auditoria_logs'::text AS source_table, entidade::text AS entidade, entidade_id::text AS entidade_id, acao::text AS acao, user_id, dados_anteriores, dados_novos, created_at
  FROM public.auditoria_logs
UNION ALL
SELECT 'ferias_audit_log'::text AS source_table, entidade_tipo AS entidade, entidade_id::text AS entidade_id, acao, usuario_id AS user_id, dados_anteriores, dados_novos, created_at
  FROM public.ferias_audit_log
UNION ALL
SELECT 'premiacoes_auditoria'::text AS source_table, entidade_tipo AS entidade, entidade_id::text AS entidade_id, acao, usuario_id AS user_id, dados_anteriores, dados_novos, created_at
  FROM public.premiacoes_auditoria
UNION ALL
SELECT 'ponto_auditoria'::text AS source_table, tabela_nome AS entidade, registro_id::text AS entidade_id, acao, usuario_id AS user_id, dados_anteriores, dados_novos, created_at
  FROM public.ponto_auditoria
UNION ALL
SELECT 'folha_auditoria'::text AS source_table, 'folha_pagamento'::text AS entidade, folha_id::text AS entidade_id, tipo_evento AS acao, criado_por AS user_id, NULL::jsonb AS dados_anteriores, detalhes AS dados_novos, created_at
  FROM public.folha_auditoria;

-- GRANT das views: só authenticated e service_role, como no canônico. Nada
-- para anon nem para PUBLIC — a 20260912143019 revoga desses dois logo depois,
-- e conceder aqui seria dar e tirar.
GRANT SELECT ON public.dp_audit_log_colaborador TO authenticated;
GRANT SELECT ON public.dp_audit_log_rh TO authenticated;
GRANT SELECT ON public.dp_data_catalog_public TO authenticated;
GRANT SELECT ON public.dp_security_advisors TO authenticated;
GRANT SELECT ON public.dp_slow_queries TO authenticated;
GRANT SELECT ON public.v_audit_events_unified TO authenticated;
GRANT ALL ON public.dp_audit_log_colaborador TO service_role;
GRANT ALL ON public.dp_audit_log_rh TO service_role;
GRANT ALL ON public.dp_data_catalog_public TO service_role;
GRANT ALL ON public.dp_security_advisors TO service_role;
GRANT ALL ON public.dp_slow_queries TO service_role;
GRANT ALL ON public.v_audit_events_unified TO service_role;

-- 10b. REVOGA o que so a producao tem: `anon` com ALL nas 6 orfas.
--
-- Medido ao vivo em 11/12/2026 (aclexplode em pg_class.relacl): as 6 tabelas
-- dp_* orfas carregam anon = DELETE, INSERT, MAINTAIN, REFERENCES, SELECT,
-- TRIGGER, TRUNCATE, UPDATE. Nenhuma policy e `TO anon`, entao a RLS segura a
-- leitura -- o furo real e TRUNCATE, que NAO passa por RLS: com a publishable
-- key, um anonimo poderia esvaziar dp_mcp_config (2 credenciais bearer em texto
-- claro), dp_audit_log e dp_data_catalog. Tambem e o que faz a pos-condicao
-- abaixo (que exige anon sem privilegio) abortar o lote do canonico.
--
-- Aditiva e idempotente: REVOKE de privilegio que ja nao existe e no-op.
-- Nao mexe em authenticated nem em service_role: o front continua lendo
-- dp_data_catalog/dp_audit_log/dp_user_roles e o gateway continua escrevendo.
REVOKE ALL ON TABLE public.dp_audit_log FROM anon;
REVOKE ALL ON TABLE public.dp_user_roles FROM anon;
REVOKE ALL ON TABLE public.dp_data_catalog FROM anon;
REVOKE ALL ON TABLE public.dp_audit_config FROM anon;
REVOKE ALL ON TABLE public.dp_environments FROM anon;
REVOKE ALL ON TABLE public.dp_backup_runbook FROM anon;
REVOKE ALL ON TABLE public.dp_mcp_config FROM anon;
-- As 6 views e a particao default seguem a mesma regra: herdam o ACL da base.
REVOKE ALL ON TABLE public.dp_audit_log_colaborador FROM anon;
REVOKE ALL ON TABLE public.dp_audit_log_rh FROM anon;
REVOKE ALL ON TABLE public.dp_data_catalog_public FROM anon;
REVOKE ALL ON TABLE public.dp_security_advisors FROM anon;
REVOKE ALL ON TABLE public.dp_slow_queries FROM anon;
REVOKE ALL ON TABLE public.v_audit_events_unified FROM anon;
REVOKE ALL ON TABLE public.dp_audit_log_default FROM anon;

-- ============================================================
-- 11. PÓS-CONDIÇÕES fail-closed
-- ============================================================
DO $pos$
DECLARE
  v_tab int;
  v_view int;
  v_part int;
  v_pol int;
  v_trg int;
  v_sem_rls text;
BEGIN
  SELECT count(*) INTO v_tab
  FROM pg_class
  WHERE relnamespace = 'public'::regnamespace
    AND relname IN ('dp_user_roles', 'dp_data_catalog', 'dp_audit_config', 'dp_environments', 'dp_backup_runbook', 'dp_mcp_config');
  IF v_tab <> 6 THEN
    RAISE EXCEPTION 'pos-condicao: esperava as 6 tabelas dp_* orfas, achei %', v_tab;
  END IF;

  -- As 6 views que 20260912143019 exige, como view de verdade (relkind='v'):
  -- aquela migration tambem reprova se a relacao existir com outro relkind.
  SELECT count(*) INTO v_view
  FROM pg_class
  WHERE relnamespace = 'public'::regnamespace
    AND relkind = 'v'
    AND relname IN ('dp_audit_log_colaborador', 'dp_audit_log_rh', 'dp_data_catalog_public', 'dp_security_advisors', 'dp_slow_queries', 'v_audit_events_unified');
  IF v_view <> 6 THEN
    RAISE EXCEPTION 'pos-condicao: esperava as 6 views dp_* como relkind=v, achei % — 20260912143019 abortaria', v_view;
  END IF;

  -- 8 mensais (2026_07..2027_02) + a DEFAULT. A de 2027_02 e a que
  -- 20261019235900 nao cria.
  SELECT count(*) INTO v_part
  FROM pg_inherits WHERE inhparent = 'public.dp_audit_log'::regclass;
  IF v_part < 9 THEN
    RAISE EXCEPTION 'pos-condicao: esperava ao menos 9 particoes em dp_audit_log (8 mensais + default), achei %', v_part;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_class
    WHERE relname = 'dp_audit_log_2027_02' AND relnamespace = 'public'::regnamespace
  ) THEN
    RAISE EXCEPTION 'pos-condicao: particao dp_audit_log_2027_02 ausente — era o buraco da janela de 20261019235900';
  END IF;

  -- RLS ligada em todas as 7 tabelas dp_* desta migration (AGENTS.md §5).
  SELECT string_agg(relname, ', ') INTO v_sem_rls
  FROM pg_class
  WHERE relnamespace = 'public'::regnamespace
    AND relname IN ('dp_audit_log', 'dp_user_roles', 'dp_data_catalog', 'dp_audit_config', 'dp_environments', 'dp_backup_runbook', 'dp_mcp_config')
    AND NOT relrowsecurity;
  IF v_sem_rls IS NOT NULL THEN
    RAISE EXCEPTION 'pos-condicao: tabela(s) sem RLS: %', v_sem_rls;
  END IF;

  -- RLS ligada SEM policy significa que ninguem le. Esta assercao e
  -- fail-closed e cita pg_policies e cada tabela: sem ela, uma policy que
  -- falhasse de ser criada deixaria a tabela muda e a migration passaria em
  -- silencio. Policies esperadas: 'auth_own_events',
  -- 'service_role_insert_only', 'service_role_select' em 'dp_audit_log';
  -- 'own_roles', 'admin_full', 'service_full' em 'dp_user_roles';
  -- 'rh_readonly', 'service_role_full' em 'dp_data_catalog';
  -- 'service_role_full_audit_config' em 'dp_audit_config';
  -- 'service_role_env' em 'dp_environments';
  -- 'service_role_full_runbook' em 'dp_backup_runbook';
  -- 'service_role_mcp_config' em 'dp_mcp_config'.
  SELECT count(*) INTO v_pol
  FROM pg_policies
  WHERE schemaname = 'public'
    AND (
      (tablename = 'dp_audit_log' AND policyname IN ('auth_own_events', 'service_role_insert_only', 'service_role_select'))
      OR (tablename = 'dp_user_roles' AND policyname IN ('own_roles', 'admin_full', 'service_full'))
      OR (tablename = 'dp_data_catalog' AND policyname IN ('rh_readonly', 'service_role_full'))
      OR (tablename = 'dp_audit_config' AND policyname = 'service_role_full_audit_config')
      OR (tablename = 'dp_environments' AND policyname = 'service_role_env')
      OR (tablename = 'dp_backup_runbook' AND policyname = 'service_role_full_runbook')
      OR (tablename = 'dp_mcp_config' AND policyname = 'service_role_mcp_config')
    );
  IF v_pol <> 12 THEN
    RAISE EXCEPTION 'pos-condicao: esperava 12 policies nas tabelas dp_*, achei %', v_pol;
  END IF;

  -- 3 triggers de imutabilidade do log + os 2 de dp_data_catalog.
  SELECT count(*) INTO v_trg
  FROM pg_trigger
  WHERE NOT tgisinternal
    AND (
      (tgrelid = 'public.dp_audit_log'::regclass AND tgname IN ('dp_audit_log_no_update', 'dp_audit_log_no_delete', 'dp_audit_log_integrity_check'))
      OR (tgrelid = 'public.dp_data_catalog'::regclass AND tgname IN ('dp_data_catalog_updated_at', 'dp_data_catalog_audit'))
    );
  IF v_trg <> 5 THEN
    RAISE EXCEPTION 'pos-condicao: esperava 5 triggers (3 de dp_audit_log + 2 de dp_data_catalog), achei %', v_trg;
  END IF;

  -- Nenhum GRANT para anon nas 7 tabelas: o ACL do canonico tem anon com ALL,
  -- e reproduzir isso em banco novo seria versionar um furo multiempresa.
  IF EXISTS (
    SELECT 1 FROM pg_class
    WHERE relnamespace = 'public'::regnamespace
      AND relname IN ('dp_audit_log', 'dp_user_roles', 'dp_data_catalog', 'dp_audit_config', 'dp_environments', 'dp_backup_runbook', 'dp_mcp_config')
      AND (
        has_table_privilege('anon', oid, 'SELECT') OR has_table_privilege('anon', oid, 'INSERT')
        OR has_table_privilege('anon', oid, 'UPDATE') OR has_table_privilege('anon', oid, 'DELETE')
      )
  ) THEN
    RAISE EXCEPTION 'pos-condicao: anon tem privilegio em tabela dp_* — esta migration nao concede nada a anon';
  END IF;

  RAISE NOTICE '[versiona orfas dp] tabelas=% views=% particoes=% policies=% triggers=% — ok', v_tab, v_view, v_part, v_pol, v_trg;
END
$pos$;
