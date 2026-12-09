-- Fecha 2 achados da auditoria de 2026-11-28 (docs/auditoria/AUDITORIA_TECNICA_2026-11-28.md):
--
-- 1) Escalonamento de privilégio via profiles.role_display.
--    "Users can update their own profile" (UPDATE, USING auth.uid()=user_id)
--    não tem WITH CHECK, e a tabela não restringe coluna: qualquer usuário
--    logado grava o próprio role_display. As policies
--    solicitacoes_{select,update,delete}_policy em solicitacoes_ajuste_ponto
--    confiavam nesse campo (ANY ['admin','gestor']), sem filtrar por
--    empresa_id -- um PATCH em /rest/v1/profiles bastava para ler, alterar
--    ou apagar ajustes de ponto de qualquer empresa.
--    Nenhuma função ou trigger grava role_display hoje (conferido ao vivo:
--    0 ocorrências em pg_proc, nenhum trigger em user_roles) e
--    role_display_sem_user_roles = 0 -- a coluna não tem uso legítimo de
--    escrita por 'authenticated'. As outras duas policies de SELECT/UPDATE
--    de solicitacoes_ajuste_ponto (solicitacoes_ajuste_ponto_tenant_select e
--    "Gestores e RH aprovam solicitações", ambas via public.user_roles) já
--    cobrem o acesso legítimo de gestor/rh/admin e continuam ativas.
--
-- 2) DoS de lockout: record_failed_login() e record_failed_login(text,text)
--    e check_login_lock(text,text) têm EXECUTE para 'authenticated', e
--    gravam/leem public.login_lockouts por e-mail -- qualquer usuário logado
--    bloqueava o login de qualquer conta, admins incluídos. auth-login/
--    index.ts chama check_account_lockout (não listada aqui, mantém
--    EXECUTE) via service_role; nada no app chama as 3 acima como
--    'authenticated' (useBruteForceProtection.ts:62 documenta que esse hook
--    parou de chamá-las).
--
-- Mesmas duas provas do template (_template.md): confirma o estado antes,
-- falha alto e claro se a suposição estiver errada, confirma depois.

DO $migration$
DECLARE
  policy_count int;
  policies_divergentes text;
  trigger_exists boolean;
  auth_tem_execute boolean;
  anon_rpcs text;
BEGIN
  -- ── 1a. Dropar as 3 policies baseadas em role_display ──────────────────
  SELECT count(*) INTO policy_count
    FROM pg_policies
   WHERE schemaname = 'public'
     AND tablename = 'solicitacoes_ajuste_ponto'
     AND policyname IN ('solicitacoes_select_policy', 'solicitacoes_update_policy', 'solicitacoes_delete_policy');

  IF policy_count <> 3 THEN
    RAISE EXCEPTION
      'Migration esperava as 3 policies solicitacoes_{select,update,delete}_policy vivas em public.solicitacoes_ajuste_ponto e achou %, não 3 -- nome pode ter mudado, confirmar ao vivo antes de reaplicar.',
      policy_count;
  END IF;

  -- Nome presente nao basta: DROP POLICY e cego quanto ao predicado. Se uma das
  -- 3 reaparecer JA CONSERTADA (por public.user_roles, sem vestigio de
  -- role_display), dropar pelo nome apagaria acesso legitimo em silencio -- o
  -- justificativo do DROP ("confiavam em role_display") tem de valer em tempo de
  -- execucao, nao so no comentario do cabecalho. Mesma forma da assertiva (a) da
  -- 20261114000600: confronto por (cmd, roles, permissive, USING, WITH CHECK)
  -- contra o predicado medido em pg_policies -- saida de pg_get_expr ja
  -- normalizada, BYTE A BYTE a mesma no canonico (medido 09/12/2026) e no banco
  -- reconstruido pelo replay deste repo: md5 do conjunto das 3 =
  -- 18cc22092d5ae0d7a939b660e1f322db nos dois.
  WITH esperado(policyname, cmd, roles, permissive, qual, with_check) AS (
    VALUES
      ('solicitacoes_select_policy', 'SELECT', '{authenticated}', 'PERMISSIVE', '(( SELECT profiles.role_display
   FROM profiles
  WHERE (profiles.user_id = auth.uid())
 LIMIT 1) = ANY (ARRAY[''admin''::text, ''gestor''::text]))', NULL),
      ('solicitacoes_update_policy', 'UPDATE', '{authenticated}', 'PERMISSIVE', '(( SELECT profiles.role_display
   FROM profiles
  WHERE (profiles.user_id = auth.uid())
 LIMIT 1) = ANY (ARRAY[''admin''::text, ''gestor''::text]))', '(( SELECT profiles.role_display
   FROM profiles
  WHERE (profiles.user_id = auth.uid())
 LIMIT 1) = ANY (ARRAY[''admin''::text, ''gestor''::text]))'),
      ('solicitacoes_delete_policy', 'DELETE', '{authenticated}', 'PERMISSIVE', '(( SELECT profiles.role_display
   FROM profiles
  WHERE (profiles.user_id = auth.uid())
 LIMIT 1) = ANY (ARRAY[''admin''::text, ''gestor''::text]))', NULL)
  )
  SELECT string_agg(
           format('%s: vivo [cmd=%s roles=%s permissive=%s using=%s check=%s] != medido [cmd=%s roles=%s permissive=%s using=%s check=%s]',
                  e.policyname,
                  p.cmd, p.roles::text, p.permissive,
                  regexp_replace(coalesce(p.qual, '<nulo>'), '\s+', ' ', 'g'),
                  regexp_replace(coalesce(p.with_check, '<nulo>'), '\s+', ' ', 'g'),
                  e.cmd, e.roles, e.permissive,
                  regexp_replace(coalesce(e.qual, '<nulo>'), '\s+', ' ', 'g'),
                  regexp_replace(coalesce(e.with_check, '<nulo>'), '\s+', ' ', 'g')),
           '; ' ORDER BY e.policyname)
           FILTER (WHERE p.policyname IS NOT NULL
                   AND (p.cmd        IS DISTINCT FROM e.cmd
                     OR p.roles::text IS DISTINCT FROM e.roles
                     OR p.permissive IS DISTINCT FROM e.permissive
                     OR p.qual       IS DISTINCT FROM e.qual
                     OR p.with_check IS DISTINCT FROM e.with_check))
    INTO policies_divergentes
    FROM esperado e
    LEFT JOIN pg_policies p
           ON p.schemaname = 'public'
          AND p.tablename  = 'solicitacoes_ajuste_ponto'
          AND p.policyname = e.policyname;

  IF policies_divergentes IS NOT NULL THEN
    RAISE EXCEPTION
      'Policy de solicitacoes_ajuste_ponto presente com predicado DIFERENTE do medido -- nao vou dropar as cegas: %',
      policies_divergentes
      USING HINT = 'Predicado sem profiles.role_display significa que a policy ja foi consertada: o DROP desta migration apagaria acesso vivo em silencio. Conferir a mao e tirar o nome da lista de DROPs antes de reaplicar.';
  END IF;

  DROP POLICY "solicitacoes_select_policy" ON public.solicitacoes_ajuste_ponto;
  DROP POLICY "solicitacoes_update_policy" ON public.solicitacoes_ajuste_ponto;
  DROP POLICY "solicitacoes_delete_policy" ON public.solicitacoes_ajuste_ponto;

  SELECT count(*) INTO policy_count
    FROM pg_policies
   WHERE schemaname = 'public'
     AND tablename = 'solicitacoes_ajuste_ponto'
     AND policyname IN ('solicitacoes_select_policy', 'solicitacoes_update_policy', 'solicitacoes_delete_policy');

  IF policy_count <> 0 THEN
    RAISE EXCEPTION 'As policies baseadas em role_display ainda existem após o DROP (%) -- não prosseguir.', policy_count;
  END IF;

  -- ── 1b. Congelar role_display e as colunas gov.br em profiles ──────────
  -- current_user = 'service_role' é a identidade com que a edge auth-gov-br
  -- grava (createClient com SUPABASE_SERVICE_ROLE_KEY); authenticated nunca
  -- passa por aqui gravando essas colunas.
  CREATE OR REPLACE FUNCTION public.profiles_congela_colunas_privilegiadas()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $fn$
  BEGIN
    IF current_user <> 'service_role' THEN
      NEW.role_display := OLD.role_display;
      NEW.govbr_uid := OLD.govbr_uid;
      NEW.govbr_nivel_autenticacao := OLD.govbr_nivel_autenticacao;
      NEW.cpf_validado_govbr := OLD.cpf_validado_govbr;
      NEW.gov_br_vinculado := OLD.gov_br_vinculado;
      NEW.gov_br_nivel := OLD.gov_br_nivel;
    END IF;
    RETURN NEW;
  END;
  $fn$;

  DROP TRIGGER IF EXISTS trg_profiles_congela_colunas_privilegiadas ON public.profiles;
  CREATE TRIGGER trg_profiles_congela_colunas_privilegiadas
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.profiles_congela_colunas_privilegiadas();

  SELECT EXISTS (
    SELECT 1 FROM pg_trigger
     WHERE tgrelid = 'public.profiles'::regclass
       AND tgname = 'trg_profiles_congela_colunas_privilegiadas'
       AND tgenabled <> 'D'
  ) INTO trigger_exists;

  IF NOT trigger_exists THEN
    RAISE EXCEPTION 'Trigger trg_profiles_congela_colunas_privilegiadas não ficou ativa em public.profiles.';
  END IF;

  -- ── 2. Revogar EXECUTE das RPCs de lockout das roles de cliente ────────
  -- EXECUTE e privilegio POR ROLE, nao um booleano global: "a escalada de
  -- lockout esta ausente" e uma afirmacao sobre TODAS as roles que a API
  -- expoe ao cliente, nao sobre uma. O PostgREST autentica como
  -- 'authenticated' quando ha JWT e como 'anon' quando nao ha; a 20260728215654
  -- revogou as 3 de `anon, authenticated, PUBLIC` justamente porque as duas
  -- alcancam a RPC pela mesma rota HTTP. PUBLIC nao e um terceiro caso --
  -- has_function_privilege('authenticated', ...) ja conta GRANT a PUBLIC --,
  -- mas 'anon' e: e outra role e nao herda nada de 'authenticated'.
  SELECT has_function_privilege('authenticated', 'public.record_failed_login()'::regprocedure, 'EXECUTE')
      OR has_function_privilege('authenticated', 'public.record_failed_login(text, text)'::regprocedure, 'EXECUTE')
      OR has_function_privilege('authenticated', 'public.check_login_lock(text, text)'::regprocedure, 'EXECUTE')
    INTO auth_tem_execute;

  -- Quais das 3 a role anon executa hoje (string vazia = nenhuma). coalesce em
  -- vez de string_agg pelado para nunca virar NULL. has_function_privilege('anon',
  -- ...) conta tambem GRANT a PUBLIC, por isso a mensagem do ramo abaixo nao
  -- afirma que o GRANT e a anon: diz "direto ou por GRANT a PUBLIC".
  SELECT coalesce(string_agg(v.assinatura, ', ' ORDER BY v.assinatura), '')
    INTO anon_rpcs
    FROM (VALUES
      ('record_failed_login()',          'public.record_failed_login()'::regprocedure),
      ('record_failed_login(text,text)', 'public.record_failed_login(text, text)'::regprocedure),
      ('check_login_lock(text,text)',    'public.check_login_lock(text, text)'::regprocedure)
    ) AS v(assinatura, proc)
   WHERE has_function_privilege('anon', v.proc, 'EXECUTE');

  IF anon_rpcs <> '' THEN
    -- PRE-CONDICAO PRESENTE E DIFERENTE (o terceiro caso que existe): a
    -- escalada que esta migration fecha esta VIVA, so que pela role 'anon' em
    -- vez de 'authenticated'. Revogar apenas de authenticated e passar adiante
    -- deixaria qualquer requisicao sem JWT bloqueando o login de qualquer
    -- conta -- exatamente o DoS descrito no cabecalho, agora sem nem precisar
    -- de login. Nao revogamos de anon aqui: um GRANT a anon nestas 3 nao vem
    -- de nenhuma migration deste repo (a 20260728215654 as revoga e nenhuma
    -- posterior reconcede), portanto quem o concedeu e porque e desconhecido, e
    -- nao da para provar que revogar nao derruba nada vivo. Abortar e chamar um
    -- humano e o comportamento certo.
    RAISE EXCEPTION
      'A escalada de lockout esta VIVA pela role anon (direto ou por GRANT a PUBLIC): anon tem EXECUTE em % -- nem GRANT a anon nem GRANT a PUBLIC nestas 3 vem de migration deste repo; conferir ao vivo com \dp nas 3 (um GRANT a PUBLIC aparece como linha =X/ sem grantee) e decidir a mao antes de reaplicar o lote.',
      anon_rpcs;
  END IF;

  IF NOT auth_tem_execute THEN
    -- PRE-CONDICAO AUSENTE POR COMPLETO, nao drift: NENHUMA das duas roles de
    -- cliente tem EXECUTE em NENHUMA das 3 (anon ja foi checada acima e nao
    -- tem). Num banco reconstruido pelo replay deste repo e assim por
    -- construcao -- a 20260728215654_6bec8125:22-30 ja faz
    -- `REVOKE EXECUTE ... FROM anon, authenticated, PUBLIC` nas tres, e nenhuma
    -- migration posterior a esta reconcede. Ou seja: nao existe privilegio a
    -- revogar e o estado desejado JA vale. No canonico o GRANT a authenticated
    -- continua vivo (reconcedido fora de migration) e anon nao tem nenhuma das
    -- 3 (medido ao vivo), logo la este ramo nao e alcancado: roda o REVOKE
    -- abaixo, como antes.
    -- CONVERSAO DECLARADA (EXCEPTION do HEAD -> NOTICE), justificada POR ESTADO.
    -- O HEAD abortava aqui com:
    --   'authenticated ja nao tem EXECUTE em nenhuma das 3 RPCs de lockout --
    --    suposicao sobre o estado vivo esta errada, confirmar antes de reaplicar.'
    -- Por que virar NOTICE e nao afrouxamento: este ramo so e alcancado quando
    -- NENHUMA das duas roles de cliente tem EXECUTE em NENHUMA das 3 (anon ja
    -- foi checada no ramo acima, que ABORTA se tiver qualquer uma). Ou seja, o
    -- estado final que esta migration quer JA vale: nao existe privilegio a
    -- revogar, e o REVOKE abaixo roda como no-op. Nao se troca afirmacao de
    -- estado por silencio: a pos-condicao no fim do bloco continua um
    -- RAISE EXCEPTION e continua exigindo as 3 sem EXECUTE para authenticated E
    -- para anon, alcancada por este caminho tambem. O EXCEPTION do HEAD matava o
    -- lote num banco reconstruido pelo replay deste repo, onde a ausencia e por
    -- construcao (20260728215654_6bec8125:22-30), nao drift.
    RAISE NOTICE 'Nem authenticated nem anon tem EXECUTE em qualquer uma das 3 RPCs de lockout (a 20260728215654 ja revogou das duas): nada a revogar, pulando para a pos-condicao, que segue exigindo as 3 sem EXECUTE para as duas roles.';
  END IF;

  REVOKE EXECUTE ON FUNCTION public.record_failed_login() FROM authenticated;
  REVOKE EXECUTE ON FUNCTION public.record_failed_login(text, text) FROM authenticated;
  REVOKE EXECUTE ON FUNCTION public.check_login_lock(text, text) FROM authenticated;

  -- Pos-condicao sobre as DUAS roles de cliente. A de anon e redundante com o
  -- RAISE EXCEPTION acima enquanto esta ordem valer, e e de proposito: afirma o
  -- estado final desejado inteiro num lugar so, sem depender de o ramo anterior
  -- ter rodado primeiro.
  IF has_function_privilege('authenticated', 'public.record_failed_login()'::regprocedure, 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.record_failed_login(text, text)'::regprocedure, 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.check_login_lock(text, text)'::regprocedure, 'EXECUTE')
     OR has_function_privilege('anon', 'public.record_failed_login()'::regprocedure, 'EXECUTE')
     OR has_function_privilege('anon', 'public.record_failed_login(text, text)'::regprocedure, 'EXECUTE')
     OR has_function_privilege('anon', 'public.check_login_lock(text, text)'::regprocedure, 'EXECUTE')
  THEN
    RAISE EXCEPTION 'REVOKE não surtiu efeito -- authenticated ou anon ainda executa ao menos uma das 3 RPCs de lockout.';
  END IF;
END;
$migration$;
