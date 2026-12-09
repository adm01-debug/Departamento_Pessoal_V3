-- Etapa 027 do QA (RLS-03): `logs_sistema` guarda a trilha de auditoria (empresa_id,
-- acao, tabela, detalhes) de TODAS as empresas. A policy `Admins can see all logs`
-- decidia por `EXISTS (SELECT 1 FROM auth.users WHERE id = auth.uid()
-- AND (raw_user_meta_data ->> 'role')::text = 'admin')` -- e `raw_user_meta_data` e o
-- `user_metadata`, gravavel pelo proprio usuario com
-- `supabase.auth.updateUser({ data: { role: 'admin' } })`.
--
-- Qualquer sessao fazia POST /auth/v1/user com `role: admin` no metadata e passava a
-- ler o log de auditoria de todos os tenants. As policies sao PERMISSIVE e se somam
-- por OU: a policy correta `admin_select_logs` (via is_admin(), 20260803000000) foi
-- criada AO LADO da antiga, e a antiga continuava valendo.
--
-- Correcao: derrubar so a antiga. `admin_select_logs` e `authenticated_insert_logs`
-- sao conferidas aqui dentro, porque sem elas o admin legitimo perde a tela de logs e
-- o servidor para de gravar. `authenticated_insert_logs` tambem deixa de aceitar
-- `empresa_id IS NULL` (ver o bloco que a recria, mais abaixo).
--
-- Idempotente: o DROP passa por bloco com guarda em pg_policies.

-- Fail-closed (E50-12 / A-036): o nome e lido ao vivo em pg_policies antes do DROP e
-- o estado final e conferido depois. Um DROP silencioso que nao casa o nome deixaria
-- a policy aberta viva ao lado da correta -- e e exatamente esse o defeito.
DO $migration$
DECLARE
  policies text[] := ARRAY[
    'Admins can see all logs'
  ];
  alvo text;
  existe boolean;
  restantes integer;
BEGIN
  FOREACH alvo IN ARRAY policies LOOP
    SELECT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public'
        AND tablename = 'logs_sistema'
        AND policyname = alvo
    ) INTO existe;

    IF existe THEN
      EXECUTE format('DROP POLICY %I ON public.logs_sistema', alvo);
    END IF;
  END LOOP;

  SELECT count(*) INTO restantes
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename = 'logs_sistema'
    AND policyname = ANY (policies);

  IF restantes > 0 THEN
    RAISE EXCEPTION
      'DROP das policies de public.logs_sistema nao removeu % policy(ies) esperadas -- nome pode ter mudado, conferir o estado vivo (pg_policies) antes de reaplicar.',
      restantes;
  END IF;
END
$migration$;

-- Nenhuma policy de `logs_sistema` pode decidir por metadado editavel pelo usuario.
DO $migration$
DECLARE
  viva text;
BEGIN
  SELECT policyname INTO viva
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename = 'logs_sistema'
    AND (
      coalesce(qual, '') ILIKE '%raw_user_meta_data%'
      OR coalesce(with_check, '') ILIKE '%raw_user_meta_data%'
    )
  LIMIT 1;

  IF viva IS NOT NULL THEN
    RAISE EXCEPTION
      'public.logs_sistema ainda tem policy decidindo por metadado editavel pelo usuario: %',
      viva;
  END IF;
END
$migration$;

-- As duas policies que precisam sobreviver.
--
-- Sao RECRIADAS se estiverem ausentes, em vez de reprovar o lote: as duas vem
-- da `20260803000000_p0_004_anon_tokens_logs`, que esta no repositorio mas sem
-- registro no ledger e sem os objetos no banco vivo (A-036). Sem recriar, esta
-- migration reprovava o lote de 37 arquivos por causa de um pre-requisito que
-- nao esta no proprio lote.
--
-- `admin_select_logs` e copia literal daquela migration. `authenticated_insert_logs`
-- NAO: a original liberava `empresa_id IS NULL` ("logs de sistema, sem tenant"), o que
-- deixava qualquer usuario autenticado gravar linha sem tenant na trilha de auditoria
-- de todas as empresas. Aqui o usuario so insere log da PROPRIA empresa
-- (`user_empresa_id()`, mesma funcao de tenant das demais policies); log sem empresa
-- so passa pelo service_role, que ignora RLS. Linha com empresa_id nulo ou de outra
-- empresa e recusada.

-- Se `authenticated_insert_logs` ja existe com a versao antiga (aceita `IS NULL`), cai
-- aqui para ser recriada pelo bloco seguinte; sem isso a correcao nao valeria onde a
-- policy antiga ja esta viva.
DO $migration$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'logs_sistema'
      AND policyname = 'authenticated_insert_logs'
      AND coalesce(with_check, '') ILIKE '%is null%'
  ) THEN
    DROP POLICY "authenticated_insert_logs" ON public.logs_sistema;
    RAISE NOTICE 'logs_sistema: authenticated_insert_logs antiga (aceitava tenant nulo) derrubada para recriacao';
  END IF;
END
$migration$;

DO $migration$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'logs_sistema'
      AND policyname = 'authenticated_insert_logs'
  ) THEN
    CREATE POLICY "authenticated_insert_logs" ON public.logs_sistema
      FOR INSERT TO authenticated
      WITH CHECK (
        empresa_id = public.user_empresa_id()
      );
    RAISE NOTICE 'logs_sistema: authenticated_insert_logs recriada (ausente no banco vivo)';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'logs_sistema'
      AND policyname = 'admin_select_logs'
  ) THEN
    CREATE POLICY "admin_select_logs" ON public.logs_sistema
      FOR SELECT TO authenticated
      USING (public.is_admin(auth.uid()));
    RAISE NOTICE 'logs_sistema: admin_select_logs recriada (ausente no banco vivo)';
  END IF;
END
$migration$;

DO $migration$
DECLARE
  faltando text[] := ARRAY[]::text[];
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'logs_sistema'
      AND policyname = 'admin_select_logs'
  ) THEN
    faltando := faltando || 'admin_select_logs'::text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'logs_sistema'
      AND policyname = 'authenticated_insert_logs'
  ) THEN
    faltando := faltando || 'authenticated_insert_logs'::text;
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'logs_sistema'
      AND policyname = 'authenticated_insert_logs'
      AND coalesce(with_check, '') ILIKE '%is null%'
  ) THEN
    RAISE EXCEPTION
      'public.logs_sistema.authenticated_insert_logs ainda aceita empresa_id IS NULL (tenant nulo).';
  END IF;

  IF array_length(faltando, 1) IS NOT NULL THEN
    RAISE EXCEPTION
      'public.logs_sistema sem as policies que precisam sobreviver: %. Derrubar a policy antiga neste estado cega a tela de logs e o insert.',
      array_to_string(faltando, ', ');
  END IF;
END
$migration$;