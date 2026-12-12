-- Etapa 028 do QA (RLS-07): `login_attempts` e `rate_limit_logs` sao a telemetria
-- antifraude do login (falha por e-mail/IP, bloqueio por excesso de tentativas).
-- As policies `System can insert login attempts` (20260317222251) davam INSERT a
-- `authenticated` com `WITH CHECK (auth.uid() IS NOT NULL)` -- verdadeiro para
-- qualquer sessao, sem amarrar um unico campo ao autor. Qualquer usuario logado
-- podia poluir o registro de tentativas e de limite de requisicoes, atrapalhando a
-- investigacao de um ataque.
--
-- Quem grava de fato e o servidor: `record_login_attempt` (SECURITY DEFINER),
-- `record_failed_login` (SECURITY DEFINER), `check_rate_limit`, alem das edge
-- functions com service_role. O navegador so LE, e por policy de admin. O cliente
-- nunca inseriu nessas tabelas (grep em src/ e supabase/functions/: nenhum insert).
--
-- Correcao: derrubar as policies de INSERT das duas tabelas e revogar o privilegio
-- de INSERT de anon/authenticated, para que uma policy futura nao herde o direito.
-- `rate_limit_logs` tem FORCE ROW LEVEL SECURITY ligado, mas as funcoes que gravam
-- sao SECURITY DEFINER de `postgres` -- dono da tabela, nao sujeito a RLS.
--
-- Idempotente: o DROP passa por bloco com guarda em pg_policies.

-- Fail-closed (E50-12 / A-036): o nome e lido ao vivo em pg_policies antes do DROP e
-- o estado final e conferido depois.
DO $migration$
DECLARE
  policies text[] := ARRAY[
    'System can insert login attempts',
    'System can insert rate limit logs',
    'System can insert rate_limit_logs',
    'Users can insert login attempts',
    'Users can insert rate limit logs'
  ];
  tabelas text[] := ARRAY['login_attempts', 'rate_limit_logs'];
  alvo text;
  existe boolean;
  restantes integer;
BEGIN
  FOREACH alvo IN ARRAY policies LOOP
    SELECT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public'
        AND tablename = ANY (tabelas)
        AND policyname = alvo
        AND cmd IN ('INSERT', 'ALL')
    ) INTO existe;

    IF existe THEN
      EXECUTE format(
        'DROP POLICY %I ON public.%I',
        alvo,
        (SELECT tablename FROM pg_policies
         WHERE schemaname = 'public'
           AND tablename = ANY (tabelas)
           AND policyname = alvo
           AND cmd IN ('INSERT', 'ALL')
         LIMIT 1)
      );
    END IF;
  END LOOP;

  SELECT count(*) INTO restantes
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename = ANY (tabelas)
    AND cmd IN ('INSERT', 'ALL');

  IF restantes > 0 THEN
    RAISE EXCEPTION
      'ainda restam % policy(ies) de INSERT/ALL em login_attempts/rate_limit_logs -- conferir o estado vivo (pg_policies) antes de reaplicar.',
      restantes;
  END IF;
END
$migration$;

-- REVOKE mesmo com a RLS negando: sem a policy a RLS nega, mas o GRANT continuaria
-- la e qualquer policy futura herdaria o privilegio (mesmo cinto de
-- 20261011160000_cnab_sequencial_atomic.sql).
REVOKE INSERT ON public.login_attempts FROM anon, authenticated;
REVOKE INSERT ON public.rate_limit_logs FROM anon, authenticated;

DO $migration$
BEGIN
  IF has_table_privilege('authenticated', 'public.login_attempts', 'INSERT')
     OR has_table_privilege('authenticated', 'public.rate_limit_logs', 'INSERT')
     OR has_table_privilege('anon', 'public.login_attempts', 'INSERT')
     OR has_table_privilege('anon', 'public.rate_limit_logs', 'INSERT') THEN
    RAISE EXCEPTION
      'REVOKE INSERT de login_attempts/rate_limit_logs nao surtiu efeito para anon/authenticated.';
  END IF;
END
$migration$;
