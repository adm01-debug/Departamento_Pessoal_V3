-- `authenticated_insert_logs` em public.logs_sistema (criada em 20260803000000)
-- aceita `empresa_id IS NULL` para qualquer usuario autenticado: "OR empresa_id
-- IS NULL -- logs de sistema (sem tenant)". A migration seguinte
-- (20261203230000) so confere se a policy EXISTE, nunca o texto do seu
-- WITH CHECK -- a brecha nunca foi fechada.
--
-- Achado em levantamento exaustivo de PRs fechadas sem merge (#1207/#1226/#1232,
-- mesmo achado nas tres). Levantamento no codigo atual: nenhum caminho da
-- aplicacao grava em logs_sistema como `authenticated` -- loggerService.ts usa
-- a RPC SECURITY DEFINER `log_frontend_error`, que ignora RLS. A brecha e pura
-- superficie de ataque sem uso legitimo: qualquer usuario logado pode inserir
-- linha com empresa_id NULL via supabase-js/PostgREST direto, sem passar pela
-- RPC, poluindo ou forjando entradas na trilha "sem tenant".
--
-- Correcao: derruba e recria so com o braco de tenant. Log de sistema de
-- verdade (sem empresa) so sai via service_role, que ignora RLS e nao precisa
-- desta policy.
--
-- Fail-closed: aborta se a policy tiver sido renomeada/alterada de um jeito
-- que este DROP por nome nao alcance.
DO $migration$
DECLARE
  existe boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'logs_sistema'
      AND policyname = 'authenticated_insert_logs'
  ) INTO existe;

  IF NOT existe THEN
    RAISE EXCEPTION
      'policy "authenticated_insert_logs" ausente em public.logs_sistema -- nome pode ter mudado, conferir pg_policies antes de aplicar.';
  END IF;
END
$migration$;

DROP POLICY "authenticated_insert_logs" ON public.logs_sistema;
CREATE POLICY "authenticated_insert_logs" ON public.logs_sistema
  FOR INSERT TO authenticated
  WITH CHECK (
    empresa_id = (
      current_setting('request.jwt.claims', true)::jsonb
        -> 'app_metadata' ->> 'empresa_id'
    )::uuid
  );
