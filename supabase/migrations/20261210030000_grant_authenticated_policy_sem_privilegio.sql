-- Etapa 235 do QA (SEC-19 / FN-07): devolve privilegio a `authenticated` em
-- public.backup_logs e public.colaborador_lotacoes, e estreita a policy de
-- auditoria de backup para somente leitura.
--
-- O DEFEITO, medido no canonico em 09/12/2026. No Postgres o privilegio de
-- tabela e verificado ANTES do RLS: sem GRANT, a policy nunca chega a ser
-- avaliada e o PostgREST devolve `42501 permission denied`. Das 403 tabelas de
-- public, 28 nao dao SELECT a `authenticated`
-- (has_table_privilege('authenticated', oid, 'SELECT') = false). A maioria e
-- service-role por projeto -- particoes de dp_audit_log, tabelas de PIN, de
-- token, de rate limit, de estado de auth. Mas DUAS delas tem policy escrita
-- PARA `authenticated` e sao lidas pelo navegador com o cliente do usuario
-- (`@/integrations/supabase/client`, que fala como `authenticated`). Nelas a
-- policy e codigo morto e a tela esta morta com ela:
--
--  (1) backup_logs      policy backup_logs_tenant_all [ALL, pertence_a_empresa]
--      src/components/admin/BackupHealthSection.tsx:45  .select(id,status,...)
--      src/hooks/useEnvironments.ts:95                   .select(started_at,status)
--      Nenhuma coluna liberada: has_column_privilege = false nas 13.
--
--  (2) colaborador_lotacoes  policy colaborador_lotacoes_tenant [ALL, rls_tenant_or_admin]
--      src/services/colaboradorLotacaoService.ts:38,49  .select(...)
--      src/services/colaboradorLotacaoService.ts:72     .update({principal:false})
--      src/services/colaboradorLotacaoService.ts:81     .upsert(...)
--      Nenhuma coluna liberada: has_column_privilege = false nas 7.
--
-- POR QUE FALTOU. Nao houve REVOKE: nenhuma migration revoga estas duas de
-- `authenticated` (grep em supabase/migrations: backup_logs so tem
-- `REVOKE ALL ... FROM anon`, da 20261124150000; colaborador_lotacoes nao tem
-- GRANT nem REVOKE em lugar nenhum). As duas nasceram de CREATE TABLE sem GRANT
-- explicito, em momento em que o ALTER DEFAULT PRIVILEGES do projeto nao
-- alcancou o papel criador -- e por isso ficaram fora das 375 que receberam.
--
-- O QUE NAO E DEFEITO, e por que nao entra aqui. Outras 4 das 28 tambem sao
-- lidas pelo front, e a medicao as absolveu: whatsapp_config,
-- ponto_rep_dispositivos e ponto_rep_funcionarios tem GRANT POR COLUNA
-- (has_table_privilege falso, has_column_privilege verdadeiro) exatamente nas
-- colunas que o front pede, com api_key, api_key_encrypted, token_hash,
-- criado_por, cpf e pis revogados -- funcionam como projetado, e conceder a
-- tabela inteira seria vazar segredo para o navegador. query_telemetry e
-- service-role por decisao expressa da 20260912209000 e vai na etapa 236, por
-- RPC, nao por GRANT.
--
-- ESCOPO DO PRIVILEGIO: so o verbo que a tela usa.
--  - backup_logs: SELECT. E tabela de auditoria de backup; quem escreve e
--    record_backup_run() (SECURITY DEFINER, EXECUTE so para service_role, pela
--    20261125140000) e a edge backup-automatico. `authenticated` nao precisa de
--    INSERT, UPDATE nem DELETE, e nao recebe.
--  - colaborador_lotacoes: SELECT, INSERT, UPDATE. O upsert do servico precisa
--    de INSERT e UPDATE; DELETE nao aparece em nenhuma chamada, e nao e dado.
--
-- E A POLICY DE AUDITORIA. backup_logs_tenant_all e FOR ALL. Isso nao tinha
-- efeito enquanto nao havia GRANT, mas tem a partir deste: um FOR ALL permitiria
-- que, no dia em que alguem concedesse UPDATE/DELETE "para destravar a tela",
-- qualquer usuario autenticado do tenant reescrevesse ou apagasse linha de
-- auditoria. A policy passa a ser FOR SELECT, de modo que a imutabilidade nao
-- dependa de ninguem lembrar de nao conceder. Isso NAO afeta a escrita: o papel
-- service_role tem rolbypassrls = true (medido), logo nao e avaliado por policy.
--
-- Esta e tambem a intencao da migration t007_backup_logs_rls (deletada na main),
-- desta vez implementada de forma que funcione: a t007 gatilhava papel por
-- `auth.jwt() ->> 'role'`, que no Supabase vale 'authenticated' e nunca 'admin'
-- ou 'rh' -- aplicada como estava, teria fechado a tabela em zero linhas.
--
-- REVERSAO. `REVOKE SELECT ON public.backup_logs FROM authenticated;`,
-- `REVOKE SELECT, INSERT, UPDATE ON public.colaborador_lotacoes FROM authenticated;`
-- e recriar backup_logs_tenant_all com FOR ALL.

BEGIN;

DO $etapa235$
DECLARE
  v_sem_policy text;
BEGIN
  -- fail-closed: nao concede privilegio em tabela que nao esteja com RLS ligado
  -- e com policy para `authenticated`. Sem isso, um GRANT aqui abriria a tabela
  -- inteira para todo usuario logado.
  SELECT string_agg(t.nome, ', ')
    INTO v_sem_policy
    FROM (VALUES ('backup_logs'), ('colaborador_lotacoes')) AS t(nome)
   WHERE to_regclass('public.' || t.nome) IS NULL
      OR NOT (SELECT c.relrowsecurity FROM pg_class c WHERE c.oid = ('public.' || t.nome)::regclass)
      OR NOT EXISTS (
           SELECT 1
             FROM pg_policy p
            WHERE p.polrelid = ('public.' || t.nome)::regclass
              AND 'authenticated' = ANY (SELECT rolname FROM pg_roles WHERE oid = ANY (p.polroles))
         );

  IF v_sem_policy IS NOT NULL THEN
    RAISE EXCEPTION 'etapa 235 abortada: sem RLS ou sem policy para authenticated em %', v_sem_policy;
  END IF;

  EXECUTE 'GRANT SELECT ON public.backup_logs TO authenticated';
  EXECUTE 'GRANT SELECT, INSERT, UPDATE ON public.colaborador_lotacoes TO authenticated';

  -- anon continua sem nada nas duas, explicitamente.
  EXECUTE 'REVOKE ALL ON public.backup_logs FROM anon';
  EXECUTE 'REVOKE ALL ON public.colaborador_lotacoes FROM anon';

  -- auditoria de backup: leitura por tenant, e so leitura.
  EXECUTE 'DROP POLICY IF EXISTS "backup_logs_tenant_all" ON public.backup_logs';
  -- idempotencia: o lote pode reaplicar a etapa, e CREATE POLICY nao tem IF NOT EXISTS.
  EXECUTE 'DROP POLICY IF EXISTS "backup_logs_tenant_select" ON public.backup_logs';
  EXECUTE 'CREATE POLICY "backup_logs_tenant_select" ON public.backup_logs
             FOR SELECT TO authenticated
             USING (pertence_a_empresa(empresa_id))';

  RAISE NOTICE 'etapa 235: GRANT em backup_logs (SELECT) e colaborador_lotacoes (SELECT,INSERT,UPDATE); backup_logs_tenant_all -> backup_logs_tenant_select';
END
$etapa235$;

COMMIT;
