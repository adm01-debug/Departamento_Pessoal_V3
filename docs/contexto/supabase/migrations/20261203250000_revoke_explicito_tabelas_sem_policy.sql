-- Etapa 031 do QA (RLS-08): tres tabelas com RLS ligado e ZERO policy nao tinham
-- REVOKE explicito. RLS sem policy ja nega tudo, mas o privilegio de tabela continua
-- concedido -- no PostgreSQL o privilegio e herdado do PUBLIC, entao uma tabela sem
-- policy fica protegida por UM mecanismo so. Medido em Postgres 16 local (qa031):
-- `GRANT SELECT ON ... TO PUBLIC` faz `has_table_privilege('authenticated', ...,
-- 'SELECT')` virar true sem nenhuma concessao direta ao papel.
--
-- `colaboradores_pin` guarda o PIN do ponto; as particoes de `dp_audit_log` e
-- `ninebox_permissoes_homologacao` sao trilha de auditoria. As tres so sao lidas e
-- escritas por funcoes SECURITY DEFINER ou service_role, que nao dependem do
-- privilegio de `authenticated`.
--
-- `cnab_sequencias`, `medidas_ciencia_tokens`, `pii_access_alerts`,
-- `report_dispatch_attempts`, `training_image_requests` e `training_image_settings`
-- entram junto no REVOKE: e o mesmo estado (fechado de proposito) e a medicao do QA
-- (RLS-08) pede a garantia nas oito. Reaplicar REVOKE em tabela que ja esta fechada
-- nao muda nada.
--
-- NAO se liga FORCE ROW LEVEL SECURITY: as funcoes SECURITY DEFINER sao a unica via
-- de escrita dessas tabelas e passariam a ser bloqueadas tambem. O gate que confere a
-- checagem dentro dessas funcoes e o `scripts/audit-secdef-authz.mjs`.
--
-- Idempotente: REVOKE e idempotente por natureza; o bloco DO so reprova o que nao
-- conseguiu fechar.

DO $migration$
DECLARE
  tabelas text[] := ARRAY[
    'cnab_sequencias',
    'colaboradores_pin',
    'medidas_ciencia_tokens',
    'ninebox_permissoes_homologacao',
    'pii_access_alerts',
    'report_dispatch_attempts',
    'training_image_requests',
    'training_image_settings'
  ];
  pendentes text;
BEGIN
  SELECT string_agg(c.relname, ', ')
    INTO pendentes
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public'
     AND c.relkind = 'r'
     AND c.relname = ANY (tabelas);

  IF pendentes IS NULL THEN
    RAISE EXCEPTION
      'Nenhuma das tabelas do REVOKE existe em public -- conferir o estado vivo antes de reaplicar.';
  END IF;

  FOREACH pendentes IN ARRAY tabelas LOOP
    IF to_regclass(format('public.%I', pendentes)) IS NOT NULL THEN
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon, authenticated', pendentes);
    END IF;
  END LOOP;
END
$migration$;

-- Particoes de dp_audit_log: a lista de particoes cresce com o tempo, entao o REVOKE
-- por nome nao as cobre. Fecha TODAS as particoes existentes por introspeccao do
-- `pg_inherits`.
DO $migration$
DECLARE
  particao text;
  fechadas integer := 0;
BEGIN
  IF to_regclass('public.dp_audit_log') IS NULL THEN
    RAISE NOTICE 'dp_audit_log nao existe em public -- particoes nao fechadas nesta execucao.';
    RETURN;
  END IF;

  FOR particao IN
    SELECT quote_ident(n.nspname) || '.' || quote_ident(c.relname)
      FROM pg_inherits i
      JOIN pg_class pai ON pai.oid = i.inhparent
      JOIN pg_class c ON c.oid = i.inhrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE pai.oid = 'public.dp_audit_log'::regclass
  LOOP
    EXECUTE format('REVOKE ALL ON TABLE %s FROM PUBLIC, anon, authenticated', particao);
    fechadas := fechadas + 1;
  END LOOP;

  RAISE NOTICE 'dp_audit_log: % particao(oes) fechada(s) para PUBLIC/anon/authenticated.', fechadas;
END
$migration$;
