-- Passo 1 de 3 da trilha de Auditoria de Admissões: PASSAR A GRAVAR.
--
-- MEDIDO NO CANÔNICO (frjbfeamybqsejlvmqbl), não deduzido:
--   • `audit_log` por tabela: folhas_pagamento 273, registros_ponto 120,
--     desligamentos 69, ferias 28, colaboradores 21, admissoes 8 — e ZERO de
--     `onboarding_colaborador` e `onboarding_tarefas`;
--   • as duas tabelas de onboarding têm APENAS trigger de `updated_at`
--     (`tr_updated_at_*`, `update_*_updated_at`); nenhuma auditoria. As etapas
--     do onboarding — justamente a trilha que a tela de Auditoria de Admissões
--     mostraria — não são gravadas em lugar nenhum.
--
-- Contexto: a camada de apresentação dessa aba existe pronta na PR #546
-- ("Muri", fechada sem merge) e NÃO foi portada de propósito, porque lá ela era
-- alimentada por mock e em produção renderizaria lista vazia — o mesmo defeito
-- que a #210 e a #471 removeram deste sistema. Ver
-- docs/auditoria/RESGATE_MURI_PENDENTE_2026-11-19.md §7. Esta migration é o
-- passo 1: o dado começa a acumular. O passo 2 (abrir leitura por empresa em
-- `audit_log` para RH/gestor) é decisão do dono, porque mexe na regra de
-- leitura de tabela com PII; o passo 3 é portar a tela.
--
-- POR QUE NÃO REUSAR `public.log_audit_change` DIRETO: ele nunca preenche
-- `empresa_id` — a coluna não entra em nenhum dos três ramos do INSERT dele.
-- A trilha nasceria com tenant nulo e seria ilegível por qualquer policy por
-- empresa criada depois, ou seja gravaria sem resolver nada. As duas tabelas
-- de onboarding TÊM `empresa_id`, então aqui a função preenche. Não altero o
-- `log_audit_change` existente: ele é usado por 7+ tabelas e mexer no que ele
-- grava é mudança de comportamento num caminho de auditoria/PII, que fica para
-- o passo 2, junto com a decisão de leitura.
--
-- NADA DE ACESSO MUDA AQUI: nenhuma policy é criada, alterada ou removida.
-- Só passa a existir registro do que acontece nas duas tabelas.

CREATE OR REPLACE FUNCTION public.onboarding_log_audit_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_old jsonb;
  v_new jsonb;
  v_campos text[];
  v_user uuid;
  v_email text;
  v_empresa uuid;
BEGIN
  v_user := auth.uid();
  SELECT u.email INTO v_email FROM auth.users u WHERE u.id = v_user;

  IF TG_OP = 'DELETE' THEN
    v_old := to_jsonb(OLD);
    v_empresa := OLD.empresa_id;
    INSERT INTO public.audit_log (tabela, registro_id, acao, dados_anteriores, user_id, user_email, empresa_id)
    VALUES (TG_TABLE_NAME, OLD.id, 'DELETE', v_old, v_user, v_email, v_empresa);
    RETURN OLD;

  ELSIF TG_OP = 'UPDATE' THEN
    v_old := to_jsonb(OLD);
    v_new := to_jsonb(NEW);
    v_empresa := NEW.empresa_id;

    SELECT array_agg(c.key ORDER BY c.key) INTO v_campos
    FROM (
      SELECT o.key
      FROM jsonb_each(v_old) AS o
      JOIN jsonb_each(v_new) AS n ON n.key = o.key
      WHERE o.value IS DISTINCT FROM n.value
    ) AS c;

    -- `updated_at` sozinho não é mudança de negócio: sem este filtro a trilha
    -- enche de linhas que não dizem nada (o trigger de updated_at dispara em
    -- todo UPDATE).
    IF v_campos IS NOT NULL
       AND array_length(v_campos, 1) > 0
       AND v_campos <> ARRAY['updated_at']::text[] THEN
      INSERT INTO public.audit_log (tabela, registro_id, acao, dados_anteriores, dados_novos, campos_alterados, user_id, user_email, empresa_id)
      VALUES (TG_TABLE_NAME, NEW.id, 'UPDATE', v_old, v_new, v_campos, v_user, v_email, v_empresa);
    END IF;
    RETURN NEW;

  ELSIF TG_OP = 'INSERT' THEN
    v_new := to_jsonb(NEW);
    v_empresa := NEW.empresa_id;
    INSERT INTO public.audit_log (tabela, registro_id, acao, dados_novos, user_id, user_email, empresa_id)
    VALUES (TG_TABLE_NAME, NEW.id, 'INSERT', v_new, v_user, v_email, v_empresa);
    RETURN NEW;
  END IF;

  RETURN NULL;
END;
$function$;

COMMENT ON FUNCTION public.onboarding_log_audit_change() IS
  'Auditoria das tabelas de onboarding em public.audit_log, COM empresa_id (o log_audit_change generico nao preenche tenant). Passo 1 da trilha de Auditoria de Admissoes; ver 20261119150000.';

REVOKE ALL ON FUNCTION public.onboarding_log_audit_change() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS audit_onboarding_colaborador ON public.onboarding_colaborador;
CREATE TRIGGER audit_onboarding_colaborador
  AFTER INSERT OR UPDATE OR DELETE ON public.onboarding_colaborador
  FOR EACH ROW
  EXECUTE FUNCTION public.onboarding_log_audit_change();

DROP TRIGGER IF EXISTS audit_onboarding_tarefas ON public.onboarding_tarefas;
CREATE TRIGGER audit_onboarding_tarefas
  AFTER INSERT OR UPDATE OR DELETE ON public.onboarding_tarefas
  FOR EACH ROW
  EXECUTE FUNCTION public.onboarding_log_audit_change();

-- Pós-condição: os dois triggers no formato certo, e nenhuma policy tocada.
DO $pos$
DECLARE
  v_rec record;
  -- O conjunto esperado é de TUPLAS (policyname, cmd, roles, qual, with_check),
  -- não de nomes — ver o comentário longo antes da asserção, abaixo. Os valores
  -- são saída de pg_policies (pg_get_expr já normalizado), medidos 09/12/2026:
  --   • as 3 MEDIDAS, no canônico frjbfeamybqsejlvmqbl, por MCP só-leitura;
  --   • as 4 LEGADAS, num clone cru de shadow_full (replay das migrations deste
  --     repo). O canônico já NÃO as tem (removidas fora de migration, antes da
  --     medição), mas o replay as recria porque as migrations que as
  --     introduziram continuam no histórico e nenhuma posterior as dropa:
  --       audit_log_all               -- 20260820000000_p0_fix_auditoria_rpc.sql:32
  --       audit_log_tenant_select     -- 20260719120000_rls_fix_public_access_batch2.sql:67
  --       audit_log_self_select       -- 20260728214736_6f87ab99-...:8
  --       audit_log_privileged_insert -- 20260728214736_6f87ab99-...:12
  v_n_med    int;   -- quantas das 3 medidas casam a TUPLA inteira
  v_n_leg    int;   -- idem para as 4 legadas
  v_n_total  int;   -- quantas policies audit_log tem de fato
  v_n_pos    int;   -- quantas das posteriores (criadas por migration que roda depois) casam por TUPLA
  v_lista    text;
  v_falta_m  text;
  v_falta_l  text;
  v_sobra    text;
  v_difer    text;
BEGIN
  FOR v_rec IN
    SELECT unnest(ARRAY['onboarding_colaborador', 'onboarding_tarefas']) AS tabela,
           unnest(ARRAY['audit_onboarding_colaborador', 'audit_onboarding_tarefas']) AS trg
  LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_trigger t
      JOIN pg_class c ON c.oid = t.tgrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
      JOIN pg_proc p ON p.oid = t.tgfoid
      WHERE n.nspname = 'public'
        AND c.relname = v_rec.tabela
        AND t.tgname = v_rec.trg
        AND NOT t.tgisinternal
        AND p.proname = 'onboarding_log_audit_change'
        -- 1 = FOR EACH ROW, 4 = INSERT, 8 = DELETE, 16 = UPDATE, 2 = BEFORE
        AND (t.tgtype & 1) = 1
        AND (t.tgtype & 4) = 4
        AND (t.tgtype & 8) = 8
        AND (t.tgtype & 16) = 16
        AND (t.tgtype & 2) = 0
    ) THEN
      RAISE EXCEPTION 'pos-condicao: trigger % em % nao ficou AFTER INSERT OR UPDATE OR DELETE FOR EACH ROW', v_rec.trg, v_rec.tabela;
    END IF;
  END LOOP;

  -- Esta migration não cria, não altera e não remove policy nenhuma. Então o
  -- estado de policies de `audit_log` ao fim tem de ser IDÊNTICO a um dos dois
  -- estados de partida que existem de verdade — e a asserção é de IGUALDADE DE
  -- CONJUNTO DE TUPLAS (policyname, cmd, roles, qual, with_check), não de
  -- contagem, não de allowlist, e NÃO de conjunto de NOMES:
  --
  --   forma (a) = exatamente as 3 tuplas medidas         -> o canônico no momento da medição;
  --   forma (b) = exatamente as 3 medidas + as 4 legadas -> o estado do replay
  --               sequencial deste repo, quando este arquivo roda na ordem;
  --   forma (c) = exatamente as 3 medidas + `audit_log_rh_read_empresa` -> o
  --               canônico HOJE, medido em 09/12/2026 por pg_policies no
  --               projeto frjbfeamybqsejlvmqbl: 4 policies, as 3 medidas mais
  --               a que a 20261119160000 acrescenta legitimamente
  --               (SELECT / authenticated / USING ((empresa_id IS NOT NULL)
  --               AND pode_gerir_rh(empresa_id))).
  --
  -- A forma (c) FALTAVA, e a consequência era medível: no canônico de hoje
  -- `v_n_total = 4`, que não é 3 nem 7, então esta migration ABORTAVA num
  -- banco correto -- enquanto o seu próprio sidecar (.verify.sql) dizia `ok`,
  -- porque ele afirma as 3 POR NOME e tolera a 4ª. O cabeçalho do sidecar já
  -- documenta exatamente esse risco: "um `count(*) = 3` passaria a reprovar um
  -- estado correto (foi o que deixou o mode=verify vermelho na main, run
  -- 44727601776)". O clamp aqui era a mesma armadilha, um arquivo ao lado:
  -- `ok` do sidecar e `EXCEPTION` da migration no MESMO banco. A forma (c) é
  -- tupla medida, não tolerância por contagem: se `audit_log_rh_read_empresa`
  -- aparecer com outro predicado, ou se sobrar qualquer outro nome, aborta
  -- como antes.
  --
  -- POR QUE TUPLA E NÃO NOME: igualdade de conjunto de NOMES é cega ao
  -- predicado. Medido, `audit_log_all` é FOR ALL / role public / USING true /
  -- WITH CHECK true: leitura e escrita irrestritas na tabela da trilha de
  -- auditoria. Com asserção por nome, bastava dropá-la e recriar esse mesmo
  -- predicado sob um dos 3 nomes medidos —
  --   CREATE POLICY audit_log_self_read ON public.audit_log
  --     FOR ALL TO public USING (true) WITH CHECK (true);
  -- — para o conjunto de NOMES voltar a ser exatamente {as 3 medidas}: a guarda
  -- passava com exit 0, sem ERROR e sem NOTICE, abençoando acesso escancarado
  -- sob um nome que ela considerava medido. Por TUPLA esse estado aborta: o nome
  -- existe, mas cmd/roles/qual/with_check divergem do medido. Seguem abortando,
  -- como antes e com mensagem própria cada um: "3 medidas + subconjunto das
  -- legadas", nome fora das 7 previstas, e o conjunto vazio (pré-condição
  -- ausente por completo).
  --
  -- `roles` é normalizado (ordenado e concatenado) para a comparação não
  -- depender da ordem em que o Postgres devolve o array.
  WITH esperado(policyname, cmd, roles, qual, with_check, classe) AS (
    VALUES
      ('Admins podem ver todo audit_log', 'SELECT', 'authenticated', 'is_admin(auth.uid())', NULL::text, 'medida'),
      ('audit_log_self_read',             'SELECT', 'authenticated', '(user_id = auth.uid())', NULL, 'medida'),
      ('audit_log_self_insert',           'INSERT', 'authenticated', NULL, '(user_id = auth.uid())', 'medida'),
      ('audit_log_all',                   'ALL',    'public',        'true', 'true', 'legada'),
      ('audit_log_tenant_select',         'SELECT', 'authenticated', 'rls_tenant_or_admin(empresa_id)', NULL, 'legada'),
      ('audit_log_self_select',           'SELECT', 'authenticated', '(user_id = auth.uid())', NULL, 'legada'),
      ('audit_log_privileged_insert',     'INSERT', 'authenticated', NULL, '((user_id = auth.uid()) AND (has_role(auth.uid(), ''admin''::app_role) OR has_role(auth.uid(), ''rh''::app_role)))', 'legada'),
      -- Criada pela 20261119160000, que roda DEPOIS desta: ausente no replay
      -- sequencial nesta posição, presente no canônico de hoje.
      ('audit_log_rh_read_empresa',       'SELECT', 'authenticated', '((empresa_id IS NOT NULL) AND pode_gerir_rh(empresa_id))', NULL, 'posterior')
  ),
  vivo AS (
    SELECT p.policyname, p.cmd,
           (SELECT coalesce(string_agg(r, ',' ORDER BY r), '')
              FROM unnest(p.roles::text[]) AS r) AS roles,
           p.qual, p.with_check
      FROM pg_policies p
     WHERE p.schemaname = 'public' AND p.tablename = 'audit_log'
  ),
  confronto AS (
    SELECT e.policyname, e.classe,
           (v.policyname IS NOT NULL) AS existe,
           (v.policyname IS NOT NULL
            AND v.cmd        IS NOT DISTINCT FROM e.cmd
            AND v.roles      IS NOT DISTINCT FROM e.roles
            AND v.qual       IS NOT DISTINCT FROM e.qual
            AND v.with_check IS NOT DISTINCT FROM e.with_check) AS casa,
           format('%s: vivo [cmd=%s roles=%s using=%s check=%s] != esperado [cmd=%s roles=%s using=%s check=%s]',
                  e.policyname,
                  v.cmd, v.roles, coalesce(v.qual, '<nulo>'), coalesce(v.with_check, '<nulo>'),
                  e.cmd, e.roles, coalesce(e.qual, '<nulo>'), coalesce(e.with_check, '<nulo>')) AS detalhe
      FROM esperado e
      LEFT JOIN vivo v ON v.policyname = e.policyname
  )
  SELECT (SELECT count(*) FROM confronto WHERE casa AND classe = 'medida'),
         (SELECT count(*) FROM confronto WHERE casa AND classe = 'legada'),
         (SELECT count(*) FROM vivo),
         (SELECT coalesce(string_agg(policyname, ', ' ORDER BY policyname), '(nenhuma)')
            FROM confronto WHERE NOT existe AND classe = 'medida'),
         (SELECT coalesce(string_agg(policyname, ', ' ORDER BY policyname), '(nenhuma)')
            FROM confronto WHERE NOT existe AND classe = 'legada'),
         (SELECT coalesce(string_agg(detalhe, '; ' ORDER BY policyname), '(nenhuma)')
            FROM confronto WHERE existe AND NOT casa),
         (SELECT coalesce(string_agg(v.policyname, ', ' ORDER BY v.policyname), '(nenhum)')
            FROM vivo v
           WHERE NOT EXISTS (SELECT 1 FROM esperado e WHERE e.policyname = v.policyname)),
         (SELECT coalesce(string_agg(v.policyname, ', ' ORDER BY v.policyname), '(vazio)')
            FROM vivo v),
         (SELECT count(*) FROM confronto WHERE casa AND classe = 'posterior')
    INTO v_n_med, v_n_leg, v_n_total, v_falta_m, v_falta_l, v_difer, v_sobra, v_lista, v_n_pos;

  IF NOT (
       (v_n_med = 3 AND v_n_total = 3)
    OR (v_n_med = 3 AND v_n_leg = 4 AND v_n_total = 7)
    OR (v_n_med = 3 AND v_n_pos = 1 AND v_n_total = 4)
  ) THEN
    RAISE EXCEPTION 'pos-condicao: o CONJUNTO DE TUPLAS (policyname, cmd, roles, using, with_check) de audit_log (% policies: [%]) nao e nenhum dos 3 estados de partida reais — nem {as 3 medidas no canonico da medicao}, nem {as 3 medidas + as 4 legadas do replay}, nem {as 3 medidas + audit_log_rh_read_empresa, o canonico de hoje}. Das 3 medidas FALTA (nome ausente): [%]. Das 4 legadas FALTA (nome ausente): [%]. Nome previsto presente COM PREDICADO DIFERENTE do medido: [%]. Nome FORA das 7 previstas: [%]. Esta migration nao cria nem remove policy, entao qualquer outro estado e drift do estado vivo e nao pode ser aceito por contagem, por allowlist, nem por igualdade de conjunto de NOMES: um dos nomes medidos vestindo outro predicado (ex.: FOR ALL TO public USING true WITH CHECK true) e exatamente o que esta pos-condicao existe para pegar.',
      v_n_total, v_lista, v_falta_m, v_falta_l, v_difer, v_sobra;
  END IF;

  -- Chegou aqui: o conjunto de TUPLAS é uma das duas formas exatas. Só a (b) merece aviso.
  IF v_n_total = 4 THEN
    RAISE NOTICE 'pos-condicao satisfeita pela forma (c): audit_log tem o conjunto exato de TUPLAS {3 medidas + audit_log_rh_read_empresa} (%), que e o canonico de hoje -- a 4a foi criada pela 20261119160000, que roda depois desta. Aceito por IGUALDADE DE TUPLA com o predicado medido, nao por contagem. Esta migration nao cria nem remove policy, nada a corrigir.',
      v_lista;
  END IF;

  IF v_n_total = 7 THEN
    RAISE NOTICE 'pos-condicao satisfeita pela forma (b): audit_log tem o conjunto exato de TUPLAS {3 medidas + as 4 legadas} (%), que e o estado do replay sequencial deste repo, nao o canonico. Aceito por IGUALDADE DE CONJUNTO DE TUPLAS (policyname, cmd, roles, using, with_check) com o estado medido, nao por nome estar numa lista: faltar qualquer uma das 4, sobrar qualquer nome, ou um dos 7 nomes aparecer com predicado diferente do medido, aborta. Esta migration nao cria nem remove policy, nada a corrigir.',
      v_lista;
  END IF;
END
$pos$;
