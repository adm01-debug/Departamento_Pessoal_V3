-- =============================================================================
-- Fecha o gate "Regressão de RLS sobre PII", que reprova a main desde 06/12.
--
-- CAUSA: 12 políticas sobre tabelas com PII estão atribuídas à role `public`.
-- No Postgres, `public` significa TODAS as roles, incluindo `anon` — o
-- visitante sem login. As mais sensíveis:
--   * profiles                     — nome, e-mail e telefone do usuário;
--   * empresas                     — razão social e CNPJ de toda empresa;
--   * auth_gov_br_sessions         — sessões Gov.br do cidadão;
--   * portal_notificacoes_settings — preferências de contato.
-- Onze delas já correlacionam com auth.uid(), então para `anon` o predicado
-- resulta NULL (negado na prática). A exposição real é a role `public`: ela
-- alcança qualquer role criada no futuro sem que ninguém decida isso.
--
-- CORREÇÃO: reatribui cada política para `authenticated` preservando
-- EXATAMENTE o predicado vivo (lido ao vivo, não copiado de outra migration).
-- Nenhum predicado muda — só a role.
--
-- `admissao_tokens` já está com role explícita (`anon, authenticated`) porque
-- o formulário de admissão é preenchido por candidato sem conta: o segredo é
-- o header `x-admissao-token`. Não é tocada aqui.
-- =============================================================================

DO $migration$
DECLARE
  alvo record;
  antes int;
  depois int;
BEGIN
  SELECT count(*) INTO antes
  FROM pg_policies
  WHERE schemaname = 'public'
    AND 'public' = ANY (roles)
    AND tablename IN (
      'audit_logs', 'auditoria_logs', 'auth_gov_br_sessions', 'empresas',
      'portal_notificacoes_settings', 'profiles'
    );

  -- Fail-closed: o levantamento ao vivo achou 12 políticas. Se o estado
  -- divergirem, a suposição está errada e a migration para em vez de
  -- "passar" sem corrigir nada.
  IF antes <> 12 THEN
    RAISE EXCEPTION
      'Esperadas 12 políticas com role public nas tabelas de PII; encontradas %. Reconfirmar o estado vivo antes de aplicar.', antes;
  END IF;

  FOR alvo IN
    SELECT p.tablename, p.policyname, p.cmd, p.qual, p.with_check
    FROM pg_policies p
    WHERE p.schemaname = 'public'
      AND 'public' = ANY (p.roles)
      AND p.tablename IN (
        'audit_logs', 'auditoria_logs', 'auth_gov_br_sessions', 'empresas',
        'portal_notificacoes_settings', 'profiles'
      )
  LOOP
    -- Sem janela de RLS desligado: a política nova entra antes de a antiga sair.
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR %s TO authenticated %s %s',
      alvo.policyname || ' (authenticated)',
      alvo.tablename,
      alvo.cmd,
      CASE WHEN alvo.qual IS NOT NULL THEN 'USING (' || alvo.qual || ')' ELSE '' END,
      CASE WHEN alvo.with_check IS NOT NULL THEN 'WITH CHECK (' || alvo.with_check || ')' ELSE '' END
    );
    EXECUTE format('DROP POLICY %I ON public.%I', alvo.policyname, alvo.tablename);
  END LOOP;

  SELECT count(*) INTO depois
  FROM pg_policies
  WHERE schemaname = 'public'
    AND 'public' = ANY (roles)
    AND tablename IN (
      'audit_logs', 'auditoria_logs', 'auth_gov_br_sessions', 'empresas',
      'portal_notificacoes_settings', 'profiles'
    );

  IF depois <> 0 THEN
    RAISE EXCEPTION
      'Ainda existem % política(s) com role public nas tabelas de PII -- investigar antes de considerar aplicada.', depois;
  END IF;
END
$migration$;
