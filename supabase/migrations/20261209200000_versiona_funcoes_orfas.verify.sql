-- Sidecar de 20261209200000_versiona_funcoes_orfas.sql. SÓ LEITURA.
--
-- CONTRATO DO GATE (.github/workflows/canonical-migrations.yml): a saída roda
-- com `psql -At` e reprova se QUALQUER linha não vazia for diferente de `ok`
-- (`grep -vx ok`) E reprova se a saída for VAZIA. Por isso cada asserção é um
-- `CASE ... ELSE 'FALHOU: …' END` que SEMPRE emite exatamente uma linha de uma
-- coluna, e o arquivo termina com `SELECT 'ok';`.
--
-- Todo lookup de objeto usa `to_regclass`/`to_regprocedure` (que devolvem NULL)
-- e não o cast direto `::regclass`: objeto ausente tem de virar linha `FALHOU:`
-- legível, não erro de psql.
--
-- Esta migration é DDL de reconciliação: no canônico as 9 funções e os 2
-- triggers já existem, então as asserções provam o ESTADO — o que vale tanto no
-- canônico quanto em banco novo.

-- 1. As 9 funções existem com a assinatura E o tipo de retorno esperados. A
--    assinatura vem de pg_catalog.oidvectortypes(proargtypes), que dá SÓ os
--    tipos dos argumentos de entrada. NAO usar
--    pg_get_function_identity_arguments: ao contrário do que se supunha, ela
--    INCLUI o nome do parâmetro -- medido em 09/12/2026, devolve
--    'p_medida_id uuid', nao 'uuid', e a comparação reprovava função correta. É
--    exatamente o shape declarado em src/integrations/supabase/types.ts §Functions
--    e o que o front e o gateway usam para resolver a RPC.
WITH esperado(nome, args, retorno) AS (
  VALUES
    ('aplicar_medida_folha_ponto',              'uuid',                 'jsonb'),
    ('enfileirar_esocial_medida_disciplinar',   'uuid',                 'jsonb'),
    ('medidas_analytics_reincidencia',          'uuid, date, date',     'jsonb'),
    ('check_ciencia_rate_limit',                'text, text, integer, integer', 'boolean'),
    ('cleanup_ciencia_rate_limits',             '',                     'void'),
    ('purgar_ferias_reconciliacao_logs_antigos','',                     'integer'),
    ('trg_medida_aplicada_integrar',            '',                     'trigger'),
    ('trg_medida_esocial_on_aplicada',          '',                     'trigger'),
    ('rls_auto_enable',                         '',                     'event_trigger')
), achado AS (
  SELECT
    e.nome, e.args, e.retorno,
    (SELECT count(*)
       FROM pg_proc p
      WHERE p.pronamespace = 'public'::regnamespace
        AND p.proname = e.nome
        AND pg_catalog.oidvectortypes(p.proargtypes) = e.args
        AND pg_catalog.format_type(p.prorettype, NULL) = e.retorno) AS n
  FROM esperado e
)
SELECT CASE
         WHEN count(*) FILTER (WHERE n <> 1) = 0 THEN 'ok'
         ELSE 'FALHOU: ausente ou com assinatura/retorno divergente: '
              || string_agg(nome || '(' || args || ') -> ' || retorno, ', ') FILTER (WHERE n <> 1)
       END
FROM achado;

-- 2. Os 2 triggers existem NA TABELA CERTA e ligados à FUNÇÃO certa. Nome de
--    trigger existindo não basta, e o nome do segundo difere do da função
--    (trg_medida_esocial_aplicada executa trg_medida_esocial_on_aplicada).
WITH trg AS (
  SELECT count(*) AS n
  FROM pg_trigger tg
  JOIN pg_proc p ON p.oid = tg.tgfoid
  WHERE NOT tg.tgisinternal
    AND tg.tgrelid = to_regclass('public.medidas_disciplinares')
    AND (
      (tg.tgname = 'trg_medida_aplicada_integrar' AND p.proname = 'trg_medida_aplicada_integrar')
      OR (tg.tgname = 'trg_medida_esocial_aplicada' AND p.proname = 'trg_medida_esocial_on_aplicada')
    )
)
SELECT CASE WHEN n = 2 THEN 'ok' ELSE 'FALHOU: ' || n || ' de 2 triggers em medidas_disciplinares ligados a funcao certa' END FROM trg;

-- 2b. O EVENTO dos 2 triggers: AFTER UPDATE OF status_workflow FOR EACH ROW.
--     tgtype = 17 = ROW(1) + UPDATE(16), sem o bit BEFORE(2) — e a coluna
--     status_workflow na lista de colunas vigiadas (tgattr). Sem a restrição de
--     coluna o trigger dispararia em todo UPDATE da medida; sem AFTER, a
--     integração rodaria antes de o status 'aplicada' estar gravado.
WITH ev AS (
  SELECT count(*) AS n
  FROM pg_trigger tg
  WHERE NOT tg.tgisinternal
    AND tg.tgrelid = to_regclass('public.medidas_disciplinares')
    AND tg.tgname IN ('trg_medida_aplicada_integrar', 'trg_medida_esocial_aplicada')
    AND tg.tgtype = 17
    AND (SELECT a.attnum::text
           FROM pg_attribute a
          WHERE a.attrelid = tg.tgrelid AND a.attname = 'status_workflow'
            AND a.attnum > 0 AND NOT a.attisdropped)
        = ANY (string_to_array(tg.tgattr::text, ' '))
)
SELECT CASE WHEN n = 2 THEN 'ok' ELSE 'FALHOU: ' || n || ' de 2 triggers com AFTER UPDATE OF status_workflow FOR EACH ROW' END FROM ev;

-- 3. O event trigger de rls_auto_enable existe, ligado a ESTA função, em
--    ddl_command_end e habilitado. Procurado por evtfoid e não por nome: o nome
--    do que já existe no canônico é desconhecido do repositório.
WITH et AS (
  SELECT count(*) AS n
  FROM pg_event_trigger
  WHERE evtfoid = to_regprocedure('public.rls_auto_enable()')
    AND evtevent = 'ddl_command_end'
    AND evtenabled <> 'D'
)
SELECT CASE WHEN n >= 1 THEN 'ok' ELSE 'FALHOU: nenhum event trigger habilitado em ddl_command_end ligado a public.rls_auto_enable()' END FROM et;

-- 3b. O event trigger cobre as 3 tags que o corpo da função filtra. Se a tag
--     'CREATE TABLE' ficar de fora, tabela nova nasce sem RLS — é o furo que
--     20261209220000_revoke_truncate_anon_authenticated.verify.sql:46-48
--     aponta como dependente desta migration. evttags NULL = todas as tags.
WITH tags AS (
  SELECT count(*) AS n
  FROM pg_event_trigger
  WHERE evtfoid = to_regprocedure('public.rls_auto_enable()')
    AND evtevent = 'ddl_command_end'
    AND evtenabled <> 'D'
    AND (evttags IS NULL OR evttags @> ARRAY['CREATE TABLE'])
)
SELECT CASE WHEN n >= 1 THEN 'ok' ELSE 'FALHOU: event trigger de rls_auto_enable nao cobre a tag CREATE TABLE' END FROM tags;

-- 4. `anon` NÃO tem EXECUTE em NENHUMA das 9. Todas tocam folha, eSocial ou
--    dado de pessoa. As RPCs públicas de ciência chamam check_ciencia_rate_limit
--    de dentro de SECURITY DEFINER (como o dono), então anon nunca precisa de
--    EXECUTE direto — e o canônico de 20260831 dava (canonical_schema.sql:32482
--    e :32515). Esta asserção é o que impede alguém "alinhar com o canônico" e
--    reabrir o furo que 20261013150000 e 20260924220000/230000 fecharam.
WITH a AS (
  SELECT string_agg(p.proname || '(' || pg_catalog.oidvectortypes(p.proargtypes) || ')', ', ' ORDER BY p.proname) AS furos
  FROM pg_proc p
  WHERE p.pronamespace = 'public'::regnamespace
    AND p.proname IN (
      'aplicar_medida_folha_ponto', 'enfileirar_esocial_medida_disciplinar',
      'medidas_analytics_reincidencia', 'check_ciencia_rate_limit',
      'cleanup_ciencia_rate_limits', 'purgar_ferias_reconciliacao_logs_antigos',
      'trg_medida_aplicada_integrar', 'trg_medida_esocial_on_aplicada', 'rls_auto_enable'
    )
    AND has_function_privilege('anon', p.oid, 'EXECUTE')
)
SELECT CASE WHEN furos IS NULL THEN 'ok' ELSE 'FALHOU: anon tem EXECUTE em ' || furos END FROM a;

-- 4b. `anon` também não tem EXECUTE nas 2 funções de trigger nem no
--     event trigger por via de PUBLIC — coberto por 4 (anon herda PUBLIC) —
--     e `authenticated` CONTINUA com EXECUTE em aplicar_medida_folha_ponto,
--     que é a única das 9 chamada direto pelo front
--     (src/services/medidasDisciplinaresService.ts:241). Sem este GRANT a tela
--     de medidas disciplinares quebra com "permission denied for function".
WITH auth AS (
  SELECT count(*) AS n
  FROM pg_proc p
  WHERE p.pronamespace = 'public'::regnamespace
    AND p.proname = 'aplicar_medida_folha_ponto'
    AND pg_catalog.oidvectortypes(p.proargtypes) = 'uuid'
    AND has_function_privilege('authenticated', p.oid, 'EXECUTE')
)
SELECT CASE WHEN n = 1 THEN 'ok' ELSE 'FALHOU: authenticated sem EXECUTE em aplicar_medida_folha_ponto(uuid) — front quebra' END FROM auth;

-- 5. As 9 são SECURITY DEFINER com search_path fixado, como no canônico
--    (8 com 'public' e rls_auto_enable com 'pg_catalog'). SECURITY DEFINER sem
--    search_path é o achado secdef que o repositório persegue desde
--    20260912150000; versionar sem o SET reabriria todas de uma vez.
WITH sp AS (
  SELECT
    count(*) AS total,
    count(*) FILTER (WHERE p.prosecdef AND p.proconfig IS NOT NULL
                       AND EXISTS (SELECT 1 FROM unnest(p.proconfig) AS c(v) WHERE c.v LIKE 'search\_path=%')) AS ok_n
  FROM pg_proc p
  WHERE p.pronamespace = 'public'::regnamespace
    AND p.proname IN (
      'aplicar_medida_folha_ponto', 'enfileirar_esocial_medida_disciplinar',
      'medidas_analytics_reincidencia', 'check_ciencia_rate_limit',
      'cleanup_ciencia_rate_limits', 'purgar_ferias_reconciliacao_logs_antigos',
      'trg_medida_aplicada_integrar', 'trg_medida_esocial_on_aplicada', 'rls_auto_enable'
    )
)
SELECT CASE
         WHEN total = 9 AND ok_n = 9 THEN 'ok'
         ELSE 'FALHOU: ' || ok_n || ' de ' || total || ' funcoes com SECURITY DEFINER + search_path fixado (esperado 9 de 9)'
       END
FROM sp;

SELECT 'ok';
