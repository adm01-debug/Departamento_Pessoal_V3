-- Sidecar de verificacao da 20261129140000 (somente leitura).
--
-- Contrato de saida (canonical-migrations.yml, steps "Dry-run" e "Verificar
-- objetos e ledger"): psql roda este arquivo em modo -At e TODA linha nao-vazia
-- tem de ser exatamente `ok`; saida vazia tambem reprova. Logo: UM unico
-- SELECT, UMA coluna, UMA linha. Sem bloco DO (o rotulo `DO` iria para o
-- stdout) e sem meta-comando psql.
--
-- Prova, no catalogo pos-apply, que:
--   (1) as 3 policies baseadas em profiles.role_display sumiram de
--       public.solicitacoes_ajuste_ponto
--       (solicitacoes_select_policy / solicitacoes_update_policy /
--        solicitacoes_delete_policy) -- contagem esperada: 0;
--   (2) o CONJUNTO de policies de public.solicitacoes_ajuste_ponto e
--       EXATAMENTE o medido, tupla por tupla
--       (policyname, cmd, roles, permissive, USING, WITH CHECK) -- nao uma
--       allowlist de nomes. Sao DOIS conjuntos aceitos porque existem DOIS
--       estados reais, e a diferenca vem de ONDE o banco veio, nao de estar
--       correto ou nao:
--         * 'canonico'  = projeto frjbfeamybqsejlvmqbl, medido por MCP em
--                         09/12/2026 (7 tuplas pos-apply). La a policy de
--                         aprovacao e "Gestores e RH aprovam solicitações"
--                         (20260509183921_1ce453e2:12) e colaboradores.email e
--                         text;
--         * 'replay'    = banco reconstruido pelo replay das migrations deste
--                         repo, medido em shadow_full em 09/12/2026 (8 tuplas
--                         pos-apply). La a 20260728201936_a60ec8d7:157-164 ja
--                         trocou aquele nome por "Solicitacoes ajuste aprovacao
--                         por empresa" + "Solicitacoes ajuste leitura por
--                         empresa" (has_role admin/rh/gestor + get_user_empresas)
--                         e colaboradores.email e varchar, o que faz pg_get_expr
--                         render `(colaboradores.email)::text`.
--       Por que isto NAO e afrouxamento, ao contrario da versao anterior deste
--       sidecar: a versao anterior aceitava `n_aprovacao >= 1` sobre uma
--       allowlist de DOIS nomes, ou seja, uma policy com qualquer um dos dois
--       nomes e USING (true) passava. Aqui o predicado de cada tupla e exigido
--       igual ao medido e o TAMANHO do conjunto vivo tem de ser igual ao do
--       conjunto esperado, logo nenhuma policy a mais e nenhuma policy
--       reescrita passa. A comparacao e sobre o texto de pg_get_expr com
--       espacos em branco colapsados (regexp_replace '\s+' -> ' ') dos DOIS
--       lados: pg_get_expr indenta o SQL embutido, e a indentacao e a unica
--       coisa que nao e afirmacao de estado;
--   (3) public.profiles tem o trigger de congelamento
--       trg_profiles_congela_colunas_privilegiadas presente e NAO desabilitado
--       (tgenabled <> 'D') -- contagem esperada: 1;
--   (4) authenticated perdeu EXECUTE nas 3 RPCs de lockout
--       (record_failed_login(), record_failed_login(text,text),
--        check_login_lock(text,text)) -- has_function_privilege esperado:
--       false nas tres;
--   (5) anon TAMBEM nao executa nenhuma das 3. A migration afirma as DUAS roles
--       de cliente na pos-condicao (o PostgREST autentica como 'anon' quando
--       nao ha JWT); sem este item o sidecar seria mais fraco que a propria
--       migration e um GRANT a anon feito fora de migration passaria batido.
--       has_function_privilege('anon', ...) conta tambem GRANT a PUBLIC, o que e
--       desejado aqui: por PUBLIC a RPC fica igualmente alcancavel sem JWT.
--
-- Pre-condicoes de catalogo (0a..0c): a versao anterior resolvia
-- 'public.profiles'::regclass e '...'::regprocedure com cast direto. Objeto
-- ausente faz o cast levantar erro e, com ON_ERROR_STOP=1, psql aborta sem
-- imprimir nada -- o lote reprovava por SAIDA VAZIA, sem dizer o motivo. Aqui
-- a ausencia e testada com to_regclass/to_regprocedure e virou ramo `FALHOU: `
-- explicito: a migration faz REVOKE nas 3 funcoes e cria o trigger em
-- profiles, portanto qualquer um desses objetos ausente pos-apply e falha
-- real, nao migration inerte.
--
-- Mensagens de FALHOU ficam em UMA linha so (nomes/cmd/roles, nunca predicado
-- cru): predicado de pg_get_expr tem newline e quebraria o contrato de saida
-- de um jeito que esconde o motivo.

WITH alvos AS (
  SELECT
    to_regclass('public.solicitacoes_ajuste_ponto') AS t_solicitacoes,
    to_regclass('public.profiles')                  AS t_profiles,
    to_regprocedure('public.record_failed_login()')           AS f_rfl0,
    to_regprocedure('public.record_failed_login(text, text)')  AS f_rfl2,
    to_regprocedure('public.check_login_lock(text, text)')     AS f_cll
),
policies_removidas AS (
  SELECT count(*) AS n FROM pg_policies
   WHERE schemaname = 'public'
     AND tablename = 'solicitacoes_ajuste_ponto'
     AND policyname IN ('solicitacoes_select_policy', 'solicitacoes_update_policy', 'solicitacoes_delete_policy')
),
-- (2) Conjunto VIVO de policies da tabela, normalizado so no espaco em branco.
conjunto_vivo AS (
  SELECT policyname AS nome,
         cmd,
         roles::text AS roles,
         permissive  AS perm,
         coalesce(regexp_replace(qual,       '\s+', ' ', 'g'), '<nulo>') AS usando,
         coalesce(regexp_replace(with_check, '\s+', ' ', 'g'), '<nulo>') AS checando
    FROM pg_policies
   WHERE schemaname = 'public'
     AND tablename  = 'solicitacoes_ajuste_ponto'
),
-- (2) Conjunto ESPERADO, medido tupla por tupla nos dois estados reais.
conjunto_esperado(estado, nome, cmd, roles, perm, usando, checando) AS (
  VALUES
      ('canonico', 'Colaboradores criam rascunho ou enviada', 'INSERT', '{public}', 'PERMISSIVE', NULL, '((colaborador_id IN ( SELECT colaboradores.id FROM colaboradores WHERE (colaboradores.email = (auth.jwt() ->> ''email''::text)))) AND (status = ANY (ARRAY[''rascunho''::text, ''enviado''::text])))'),
      ('canonico', 'Colaboradores deletam seus rascunhos', 'DELETE', '{public}', 'PERMISSIVE', '((colaborador_id IN ( SELECT colaboradores.id FROM colaboradores WHERE (colaboradores.email = (auth.jwt() ->> ''email''::text)))) AND (status = ''rascunho''::text))', NULL),
      ('canonico', 'Colaboradores editam seus rascunhos', 'UPDATE', '{public}', 'PERMISSIVE', '((colaborador_id IN ( SELECT colaboradores.id FROM colaboradores WHERE (colaboradores.email = (auth.jwt() ->> ''email''::text)))) AND (status = ''rascunho''::text))', NULL),
      ('canonico', 'Colaboradores veem suas próprias solicitações', 'SELECT', '{public}', 'PERMISSIVE', '(colaborador_id IN ( SELECT colaboradores.id FROM colaboradores WHERE (colaboradores.email = (auth.jwt() ->> ''email''::text))))', NULL),
      ('canonico', 'Gestores e RH aprovam solicitações', 'UPDATE', '{public}', 'PERMISSIVE', '((EXISTS ( SELECT 1 FROM user_roles WHERE ((user_roles.user_id = auth.uid()) AND ((user_roles.role)::text = ANY (ARRAY[''gestor''::text, ''admin''::text, ''rh''::text]))))) AND (empresa_id IN ( SELECT empresas.id FROM empresas)))', '(status = ANY (ARRAY[''aprovado''::text, ''recusado''::text, ''revisao''::text, ''encaminhado''::text]))'),
      ('canonico', 'Gestores veem solicitações da empresa', 'SELECT', '{public}', 'PERMISSIVE', 'pertence_a_empresa(empresa_id)', NULL),
      ('canonico', 'solicitacoes_ajuste_ponto_tenant_select', 'SELECT', '{authenticated}', 'PERMISSIVE', '((empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas)) OR is_admin(auth.uid()))', NULL),
      ('replay', 'Colaboradores criam rascunho ou enviada', 'INSERT', '{public}', 'PERMISSIVE', NULL, '((colaborador_id IN ( SELECT colaboradores.id FROM colaboradores WHERE ((colaboradores.email)::text = (auth.jwt() ->> ''email''::text)))) AND (status = ANY (ARRAY[''rascunho''::text, ''enviado''::text])))'),
      ('replay', 'Colaboradores deletam seus rascunhos', 'DELETE', '{public}', 'PERMISSIVE', '((colaborador_id IN ( SELECT colaboradores.id FROM colaboradores WHERE ((colaboradores.email)::text = (auth.jwt() ->> ''email''::text)))) AND (status = ''rascunho''::text))', NULL),
      ('replay', 'Colaboradores editam seus rascunhos', 'UPDATE', '{public}', 'PERMISSIVE', '((colaborador_id IN ( SELECT colaboradores.id FROM colaboradores WHERE ((colaboradores.email)::text = (auth.jwt() ->> ''email''::text)))) AND (status = ''rascunho''::text))', NULL),
      ('replay', 'Colaboradores veem suas próprias solicitações', 'SELECT', '{public}', 'PERMISSIVE', '(colaborador_id IN ( SELECT colaboradores.id FROM colaboradores WHERE ((colaboradores.email)::text = (auth.jwt() ->> ''email''::text))))', NULL),
      ('replay', 'Gestores veem solicitações da empresa', 'SELECT', '{public}', 'PERMISSIVE', 'pertence_a_empresa(empresa_id)', NULL),
      ('replay', 'Solicitacoes ajuste aprovacao por empresa', 'UPDATE', '{authenticated}', 'PERMISSIVE', '((empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas)) AND (has_role(auth.uid(), ''admin''::app_role) OR has_role(auth.uid(), ''rh''::app_role) OR has_role(auth.uid(), ''gestor''::app_role)))', '(empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas))'),
      ('replay', 'Solicitacoes ajuste leitura por empresa', 'SELECT', '{authenticated}', 'PERMISSIVE', '(empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas))', NULL),
      ('replay', 'solicitacoes_ajuste_ponto_tenant_select', 'SELECT', '{authenticated}', 'PERMISSIVE', '((empresa_id IN ( SELECT get_user_empresas(auth.uid()) AS get_user_empresas)) OR is_admin(auth.uid()))', NULL)
),
esperado_norm AS (
  SELECT estado, nome, cmd, roles, perm,
         coalesce(usando,   '<nulo>') AS usando,
         coalesce(checando, '<nulo>') AS checando
    FROM conjunto_esperado
),
n_vivo AS (SELECT count(*) AS n FROM conjunto_vivo),
-- Um estado "casa" quando TODA tupla esperada dele esta viva identica E o vivo
-- nao tem nenhuma tupla a mais (policyname e unico por tabela, logo igualdade de
-- cardinalidade + cobertura total == igualdade de conjuntos).
casamento AS (
  SELECT e.estado,
         count(*)      AS n_esperado,
         count(v.nome) AS n_casado
    FROM esperado_norm e
    LEFT JOIN conjunto_vivo v
           ON v.nome     = e.nome
          AND v.cmd      = e.cmd
          AND v.roles    = e.roles
          AND v.perm     = e.perm
          AND v.usando   = e.usando
          AND v.checando = e.checando
   GROUP BY e.estado
),
estados_que_casam AS (
  SELECT count(*) AS n
    FROM casamento c, n_vivo
   WHERE c.n_casado = c.n_esperado
     AND n_vivo.n   = c.n_esperado
),
-- Para a mensagem de falha: tuplas vivas que nao casam com NENHUM dos estados.
nao_previstas AS (
  SELECT coalesce(string_agg(v.nome || ' [' || v.cmd || ' roles=' || v.roles || ']', '; ' ORDER BY v.nome, v.cmd), '<nenhuma>') AS lst
    FROM conjunto_vivo v
   WHERE NOT EXISTS (
     SELECT 1 FROM esperado_norm e
      WHERE e.nome     = v.nome
        AND e.cmd      = v.cmd
        AND e.roles    = v.roles
        AND e.perm     = v.perm
        AND e.usando   = v.usando
        AND e.checando = v.checando
   )
),
trigger_profiles AS (
  SELECT count(*) AS n
    FROM pg_trigger tg, alvos a
   WHERE a.t_profiles IS NOT NULL
     AND tg.tgrelid = a.t_profiles
     AND tg.tgname = 'trg_profiles_congela_colunas_privilegiadas'
     AND tg.tgenabled <> 'D'
),
lockout_fns AS (
  SELECT
    coalesce(has_function_privilege('authenticated', a.f_rfl0, 'EXECUTE'), false) AS rfl0,
    coalesce(has_function_privilege('authenticated', a.f_rfl2, 'EXECUTE'), false) AS rfl2,
    coalesce(has_function_privilege('authenticated', a.f_cll,  'EXECUTE'), false) AS cll,
    coalesce(has_function_privilege('anon', a.f_rfl0, 'EXECUTE'), false) AS anon_rfl0,
    coalesce(has_function_privilege('anon', a.f_rfl2, 'EXECUTE'), false) AS anon_rfl2,
    coalesce(has_function_privilege('anon', a.f_cll,  'EXECUTE'), false) AS anon_cll
    FROM alvos a
   WHERE a.f_rfl0 IS NOT NULL AND a.f_rfl2 IS NOT NULL AND a.f_cll IS NOT NULL
)
SELECT CASE
  -- (0a) pre-condicao: a tabela alvo das policies tem de existir
  WHEN (SELECT t_solicitacoes FROM alvos) IS NULL
    THEN 'FALHOU: public.solicitacoes_ajuste_ponto nao existe neste banco'
  -- (0b) pre-condicao: a tabela do trigger de congelamento tem de existir
  WHEN (SELECT t_profiles FROM alvos) IS NULL
    THEN 'FALHOU: public.profiles nao existe neste banco'
  -- (0c) pre-condicao: as 3 RPCs de lockout tem de existir (a migration faz REVOKE nelas)
  WHEN (SELECT f_rfl0 FROM alvos) IS NULL
    OR (SELECT f_rfl2 FROM alvos) IS NULL
    OR (SELECT f_cll FROM alvos) IS NULL
    THEN 'FALHOU: alguma das 3 RPCs de lockout (record_failed_login()/record_failed_login(text,text)/check_login_lock(text,text)) nao existe -- a migration faz REVOKE nelas'
  -- (1)
  WHEN (SELECT n FROM policies_removidas) <> 0
    THEN 'FALHOU: alguma policy baseada em role_display ainda existe em solicitacoes_ajuste_ponto'
  -- (2) conjunto exato de policies, tupla por tupla, num dos dois estados medidos
  WHEN (SELECT n FROM estados_que_casam) = 0
    THEN 'FALHOU: o conjunto de policies de solicitacoes_ajuste_ponto nao e nenhum dos dois medidos (canonico, 7 tuplas / replay, 8 tuplas): vivas=' || (SELECT n FROM n_vivo)::text || '; nao previstas (nome [cmd roles]): ' || (SELECT lst FROM nao_previstas)
  -- (3)
  WHEN (SELECT n FROM trigger_profiles) <> 1
    THEN 'FALHOU: trigger trg_profiles_congela_colunas_privilegiadas ausente ou desabilitada em public.profiles'
  -- (4)
  WHEN (SELECT rfl0 OR rfl2 OR cll FROM lockout_fns)
    THEN 'FALHOU: authenticated ainda executa ao menos uma das 3 RPCs de lockout'
  -- (5)
  WHEN (SELECT anon_rfl0 OR anon_rfl2 OR anon_cll FROM lockout_fns)
    THEN 'FALHOU: anon (direto ou por GRANT a PUBLIC) ainda executa ao menos uma das 3 RPCs de lockout'
  ELSE 'ok'
END;
