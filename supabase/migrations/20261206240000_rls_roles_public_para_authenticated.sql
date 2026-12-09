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
--
-- `anon` EXPLÍCITO conta como a mesma exposição: se a ameaça é `public`
-- alcançar `anon`, uma política escrita `TO anon` já é o visitante sem login
-- lendo PII, sem intermediário. Medido em 09/12 nos dois bancos: ZERO
-- políticas com `anon` em `roles` nas 6 tabelas de PII -- no canônico
-- (pg_policies via MCP) e no banco reconstruído pelo replay (clone cru de
-- shadow_full). Nenhuma `anon` legítima a preservar nessas 6 tabelas, então a
-- pós-condição passa a exigir zero com `public` OU `anon` -- o conjunto
-- medido. O laço continua reatribuindo só as `public`: uma `anon` que apareça
-- faz a pós-condição abortar o lote inteiro (nada é abençoado), em vez de
-- ser convertida em silêncio.
-- =============================================================================

DO $migration$
DECLARE
  alvo record;
  atual text[];
  depois int;
  sobra_can text;
  falta_can text;
  sobra_leg text;
  falta_leg text;
  div_can text;
  div_leg text;
  depois_quais text;
  -- ESTADO 1 (canônico, medido ao vivo em 09/12 por pg_policies): o conjunto
  -- COMPLETO das políticas com role `public` nas 6 tabelas de PII é
  -- exatamente estas 12 TUPLAS -- nem uma a mais, nem uma a menos.
  --
  -- TUPLA, não nome. Igualdade de conjunto de NOMES é cega ao predicado:
  -- basta dropar `profiles."Users can view their own profile"` e recriá-la
  -- com o MESMO nome e `FOR ALL TO public USING (true) WITH CHECK (true)` que
  -- o conjunto de nomes continua idêntico ao canônico, a pré-condição passa e
  -- o laço abaixo RECRIA a política escancarada como `authenticated`,
  -- preservando `USING (true) WITH CHECK (true)` -- leitura E escrita
  -- irrestritas de nome, e-mail e telefone, com `depois = 0` satisfeito. Por
  -- isso cada elemento carrega (tablename, policyname, cmd, permissive,
  -- roles, USING, WITH CHECK): é a mesma forma da assertiva (a) da
  -- 20261114000600_rls_escrita_por_papel.sql, que confronta ESTADO e não
  -- vocabulário de nomes.
  --
  -- Os predicados abaixo são a saída de pg_get_expr lida ao vivo (não
  -- transcrita do SQL de origem), com o espaço em branco colapsado -- a
  -- mesma normalização aplicada ao lado vivo logo abaixo, e a única: texto de
  -- predicado nenhum é editado.
  --
  -- `permissive` entra na tupla porque é o único atributo de pg_policies que
  -- muda o SINAL do predicado: PERMISSIVE compõe com OR (concede),
  -- RESTRICTIVE com AND (nega). Sem ele, uma RESTRICTIVE de drift com o mesmo
  -- nome/cmd/roles/predicado passaria a pré-condição e o laço abaixo a
  -- recriaria PERMISSIVE por omissão -- um deny-all (ex.: `USING (false)`,
  -- forma que este banco já usa em rate_limits.rate_limits_deny_all_non_service)
  -- viraria concessão. Medido em 09/12: todas as 12 do canônico e todas as 6
  -- do reconstruído são PERMISSIVE, logo a exigência não fecha nada vivo.
  esperado_canonico CONSTANT text[] := ARRAY[
    'audit_logs.Users can insert their own logs | cmd=INSERT | permissive=PERMISSIVE | roles=public | using=<nulo> | check=((auth.uid() = user_id) AND (empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas)))',
    'audit_logs.Users can view logs of their companies | cmd=SELECT | permissive=PERMISSIVE | roles=public | using=((empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas)) OR is_admin(auth.uid())) | check=<nulo>',
    'auditoria_logs.Admins can view audit logs | cmd=SELECT | permissive=PERMISSIVE | roles=public | using=(EXISTS ( SELECT 1 FROM user_roles WHERE ((user_roles.user_id = auth.uid()) AND (user_roles.role = ''admin''::app_role)))) | check=<nulo>',
    'auditoria_logs.Multi-tenant access for auditoria_logs | cmd=ALL | permissive=PERMISSIVE | roles=public | using=((empresa_id = auth.uid()) OR (( SELECT c.empresa_id FROM colaboradores c WHERE (c.id = auth.uid())) = empresa_id)) | check=<nulo>',
    'auth_gov_br_sessions.Usuários veem suas próprias sessões Gov.br | cmd=SELECT | permissive=PERMISSIVE | roles=public | using=(auth.uid() = user_id) | check=<nulo>',
    'empresas.Admins podem gerenciar empresas | cmd=ALL | permissive=PERMISSIVE | roles=public | using=is_admin(auth.uid()) | check=is_admin(auth.uid())',
    'empresas.Usuários podem ver suas empresas | cmd=SELECT | permissive=PERMISSIVE | roles=public | using=(id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas)) | check=<nulo>',
    'portal_notificacoes_settings.Users can manage their own portal settings | cmd=ALL | permissive=PERMISSIVE | roles=public | using=(auth.uid() = user_id) | check=<nulo>',
    'profiles.Profiles are viewable by own user | cmd=SELECT | permissive=PERMISSIVE | roles=public | using=(auth.uid() = id) | check=<nulo>',
    'profiles.Users can insert their own profile | cmd=INSERT | permissive=PERMISSIVE | roles=public | using=<nulo> | check=(auth.uid() = user_id)',
    'profiles.Users can update their own profile | cmd=UPDATE | permissive=PERMISSIVE | roles=public | using=(auth.uid() = user_id) | check=<nulo>',
    'profiles.Users can view their own profile | cmd=SELECT | permissive=PERMISSIVE | roles=public | using=(auth.uid() = user_id) | check=<nulo>'
  ];
  -- ESTADO 2 (banco reconstruído pelo replay deste repo, medido ao vivo em
  -- 09/12): o conjunto COMPLETO é exatamente estes 6 nomes. Nenhuma das 12 do
  -- canônico aparece aqui com role `public` -- as migrations que as criam já
  -- trazem `TO authenticated`, ou elas nem existem. Estas 6 são legadas,
  -- criadas por migrations anteriores deste próprio repo, e o canônico já NÃO
  -- as tem (removidas fora de migration):
  --   auditoria_logs.auditoria_logs_select -- 20251228192554864_auditoria_logs.sql:16
  --   auditoria_logs.auditoria_logs_update -- 20251228192554864_auditoria_logs.sql:24
  --   empresas.empresa_select              -- 006_rls_policies.sql:46
  --   empresas.empresa_insert              -- 006_rls_policies.sql:48
  --   empresas.empresa_update              -- 006_rls_policies.sql:50
  --   empresas.empresa_delete              -- 006_rls_policies.sql:52
  -- Idem: TUPLA medida ao vivo num clone cru de shadow_full (replay das 1252
  -- migrations do repo), não nome.
  esperado_legado CONSTANT text[] := ARRAY[
    'auditoria_logs.auditoria_logs_select | cmd=SELECT | permissive=PERMISSIVE | roles=public | using=(auth.role() = ''authenticated''::text) | check=<nulo>',
    'auditoria_logs.auditoria_logs_update | cmd=UPDATE | permissive=PERMISSIVE | roles=public | using=(auth.role() = ''authenticated''::text) | check=<nulo>',
    'empresas.empresa_select | cmd=SELECT | permissive=PERMISSIVE | roles=public | using=((id = user_empresa_id()) OR ((auth.jwt() ->> ''role''::text) = ''super_admin''::text)) | check=<nulo>',
    'empresas.empresa_insert | cmd=INSERT | permissive=PERMISSIVE | roles=public | using=<nulo> | check=((auth.jwt() ->> ''role''::text) = ''super_admin''::text)',
    'empresas.empresa_update | cmd=UPDATE | permissive=PERMISSIVE | roles=public | using=((id = user_empresa_id()) AND ((auth.jwt() ->> ''role''::text) = ANY (ARRAY[''admin''::text, ''super_admin''::text]))) | check=<nulo>',
    'empresas.empresa_delete | cmd=DELETE | permissive=PERMISSIVE | roles=public | using=((auth.jwt() ->> ''role''::text) = ''super_admin''::text) | check=<nulo>'
  ];
BEGIN
  -- Lado vivo montado na MESMA forma das duas constantes: uma linha por
  -- política, com cmd, roles (ordenadas, para não depender da ordem do array)
  -- e os dois predicados. `regexp_replace` colapsa espaço em branco dos dois
  -- lados -- é a única normalização.
  SELECT coalesce(
           array_agg(
             p.tablename || '.' || p.policyname
             || ' | cmd=' || p.cmd
             || ' | permissive=' || p.permissive
             || ' | roles=' || array_to_string(
                                 ARRAY(SELECT r FROM unnest(p.roles) AS r ORDER BY r), ',')
             || ' | using=' || regexp_replace(coalesce(p.qual, '<nulo>'), '\s+', ' ', 'g')
             || ' | check=' || regexp_replace(coalesce(p.with_check, '<nulo>'), '\s+', ' ', 'g')
                     ORDER BY p.tablename, p.policyname),
           ARRAY[]::text[])
    INTO atual
    FROM pg_policies p
   WHERE p.schemaname = 'public'
     AND 'public' = ANY (p.roles)
     AND p.tablename IN (
       'audit_logs', 'auditoria_logs', 'auth_gov_br_sessions', 'empresas',
       'portal_notificacoes_settings', 'profiles'
     );

  -- Fail-closed por IGUALDADE DE CONJUNTO DE TUPLAS MEDIDAS, não por
  -- contagem, não por pertinência individual e não por vocabulário de nomes. Só dois estados foram de fato medidos: o canônico
  -- (12) e o banco reconstruído (6). A migration só prossegue se o conjunto
  -- vivo for EXATAMENTE um deles. Qualquer mistura dos dois, qualquer
  -- subconjunto parcial (inclusive o conjunto vazio) e qualquer nome de fora
  -- abortam -- é o caso "pré-condição presente e diferente do medido", em que
  -- a suposição do autor está errada. Uma allowlist (pertinência) aceitaria
  -- todo subconjunto dela, inclusive "canônico + uma policy aberta de drift",
  -- e o laço abaixo recriaria essa policy de drift como `authenticated`,
  -- abençoando-a. Igualdade de conjunto recusa isso.
  IF NOT ( (atual <@ esperado_canonico AND atual @> esperado_canonico)
        OR (atual <@ esperado_legado   AND atual @> esperado_legado) ) THEN

    SELECT coalesce(string_agg(x, ', ' ORDER BY x), '(nenhuma)') INTO sobra_can
      FROM unnest(atual) AS x WHERE x <> ALL (esperado_canonico);
    SELECT coalesce(string_agg(x, ', ' ORDER BY x), '(nenhuma)') INTO falta_can
      FROM unnest(esperado_canonico) AS x WHERE x <> ALL (atual);
    SELECT coalesce(string_agg(x, ', ' ORDER BY x), '(nenhuma)') INTO sobra_leg
      FROM unnest(atual) AS x WHERE x <> ALL (esperado_legado);
    SELECT coalesce(string_agg(x, ', ' ORDER BY x), '(nenhuma)') INTO falta_leg
      FROM unnest(esperado_legado) AS x WHERE x <> ALL (atual);

    -- Mesmo nome dos dois lados, tupla diferente: é divergência de PREDICADO
    -- (ou de cmd/roles), o caso que a igualdade de nomes não via. Imprime
    -- vivo vs esperado emparelhado, como a 20261114000600 faz.
    SELECT coalesce(string_agg(
             format('%s: vivo [%s] vs esperado [%s]', v.nome, v.linha, e.linha),
             '; ' ORDER BY v.nome), '(nenhuma)')
      INTO div_can
      FROM (SELECT split_part(x, ' | ', 1) AS nome, x AS linha FROM unnest(atual) AS x) v
      JOIN (SELECT split_part(y, ' | ', 1) AS nome, y AS linha
              FROM unnest(esperado_canonico) AS y) e ON e.nome = v.nome
     WHERE v.linha <> e.linha;
    SELECT coalesce(string_agg(
             format('%s: vivo [%s] vs esperado [%s]', v.nome, v.linha, e.linha),
             '; ' ORDER BY v.nome), '(nenhuma)')
      INTO div_leg
      FROM (SELECT split_part(x, ' | ', 1) AS nome, x AS linha FROM unnest(atual) AS x) v
      JOIN (SELECT split_part(y, ' | ', 1) AS nome, y AS linha
              FROM unnest(esperado_legado) AS y) e ON e.nome = v.nome
     WHERE v.linha <> e.linha;

    RAISE EXCEPTION
      'Pré-condição de RLS divergente: o conjunto de % política(s) com role public nas tabelas de PII não é EXATAMENTE o canônico medido (12 tuplas tablename.policyname/cmd/roles/USING/WITH CHECK) nem EXATAMENTE o legado do banco reconstruído (6 tuplas). Contra o canônico -- sobrou: %; faltou: %; mesmo nome com predicado diferente: %. Contra o legado -- sobrou: %; faltou: %; mesmo nome com predicado diferente: %. Reconfirmar o estado vivo antes de aplicar.',
      cardinality(atual), sobra_can, falta_can, div_can, sobra_leg, falta_leg, div_leg;
  END IF;

  -- Estado 2 e não estado 1: não é drift, é o outro estado medido por inteiro.
  -- O conserto se aplica igual (reatribuir role preservando o predicado vivo)
  -- e a pós-condição `depois = 0` continua valendo.
  IF atual <@ esperado_legado AND atual @> esperado_legado THEN
    RAISE NOTICE
      'Estado vivo é EXATAMENTE o conjunto legado de 6 políticas do banco reconstruído (e nenhuma das 12 do canônico). Reatribuindo essas 6; a pós-condição continua exigindo zero.';
  END IF;

  FOR alvo IN
    SELECT p.tablename, p.policyname, p.cmd, p.permissive, p.qual, p.with_check
    FROM pg_policies p
    WHERE p.schemaname = 'public'
      AND 'public' = ANY (p.roles)
      AND p.tablename IN (
        'audit_logs', 'auditoria_logs', 'auth_gov_br_sessions', 'empresas',
        'portal_notificacoes_settings', 'profiles'
      )
  LOOP
    -- Sem janela de RLS desligado: a política nova entra antes de a antiga sair.
    -- `AS %s` preservado do estado vivo: `CREATE POLICY` sem a cláusula é
    -- PERMISSIVE por omissão, e converter uma RESTRICTIVE (que entra no
    -- predicado final com AND, negando acesso) em PERMISSIVE (que entra com
    -- OR, concedendo) transformaria um deny-all em concessão. As 18 tuplas
    -- medidas nos dois estados são todas PERMISSIVE, e a pré-condição acima
    -- já aborta se alguma RESTRICTIVE aparecer; este `AS` é a segunda
    -- barreira, para o caso de a lista de tuplas ser reconfirmada no futuro
    -- incluindo uma RESTRICTIVE legítima.
    EXECUTE format(
      'CREATE POLICY %I ON public.%I AS %s FOR %s TO authenticated %s %s',
      alvo.policyname || ' (authenticated)',
      alvo.tablename,
      alvo.permissive,
      alvo.cmd,
      CASE WHEN alvo.qual IS NOT NULL THEN 'USING (' || alvo.qual || ')' ELSE '' END,
      CASE WHEN alvo.with_check IS NOT NULL THEN 'WITH CHECK (' || alvo.with_check || ')' ELSE '' END
    );
    EXECUTE format('DROP POLICY %I ON public.%I', alvo.policyname, alvo.tablename);
  END LOOP;

  -- Pós-condição sobre o alcance do visitante sem login, não sobre a palavra
  -- `public`: `public` alcança `anon`, e `TO anon` É `anon`. As duas são a
  -- mesma exposição, logo o conjunto exigido é ZERO -- que é exatamente o
  -- conjunto de `anon` medido nos dois bancos em 09/12 (nenhuma nessas 6
  -- tabelas, canônico e reconstruído), portanto não fecha nada vivo.
  SELECT count(*),
         coalesce(string_agg(tablename || '.' || policyname || ' [roles=' || roles::text || ']',
                             ', ' ORDER BY tablename, policyname), '(nenhuma)')
    INTO depois, depois_quais
  FROM pg_policies
  WHERE schemaname = 'public'
    AND ('public' = ANY (roles) OR 'anon' = ANY (roles))
    AND tablename IN (
      'audit_logs', 'auditoria_logs', 'auth_gov_br_sessions', 'empresas',
      'portal_notificacoes_settings', 'profiles'
    );

  IF depois <> 0 THEN
    RAISE EXCEPTION
      'Ainda existem % política(s) alcançável(is) por visitante sem login (role public ou anon) nas tabelas de PII: % -- investigar antes de considerar aplicada.', depois, depois_quais;
  END IF;
END
$migration$;
