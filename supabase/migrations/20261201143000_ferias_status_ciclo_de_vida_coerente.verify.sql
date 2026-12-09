-- Sidecar de verificacao da 20261201143000 (somente leitura).
--
-- Contrato de saida (canonical-migrations.yml, steps "Dry-run" e "Verificar
-- objetos e ledger"): psql roda este arquivo em modo -At e TODA linha nao-vazia
-- tem de ser exatamente `ok`; saida vazia tambem reprova. Logo: UM unico
-- SELECT, UMA coluna, UMA linha.
--
-- Prova, no catalogo pos-apply, que:
--   (1) sobrou UM unico CHECK de status em public.ferias (o `ferias_status_check`
--       estreito saiu; so o `chk_ferias_status` largo fica) -- contagem
--       esperada: 1;
--   (2) esse CHECK esta VALIDADO (pg_constraint.convalidated = true), ou seja
--       nenhuma linha legada usa status fora do ciclo de vida;
--   (3) ele cobre as 10 grafias do mapa de transicoes: solicitada, em_analise,
--       pendente_aprovacao, aprovada, rejeitada, cancelada, agendada, em_gozo,
--       concluida, vencida;
--   (4) ele NAO cobre nenhuma grafia fantasma: pendente, programada, aprovado,
--       cancelado, gozando, paga;
--   (5) o default de public.ferias.status e 'solicitada';
--   (6) public.programacao_ferias_converter existe;
--   (7) o corpo dela grava 'solicitada';
--   (8) o corpo dela NAO grava mais `0, 'pendente'` no INSERT em public.ferias.
--
-- Migration inerte (ramo 0): a migration abre com
-- `IF to_regclass('public.ferias') IS NULL THEN RAISE NOTICE ...; RETURN; END IF;`
-- -- em banco sem public.ferias ela nao faz nada de proposito. A versao
-- anterior deste sidecar resolvia 'public.ferias'::regclass com cast direto nas
-- CTEs: sem a tabela o cast levanta erro, psql aborta com ON_ERROR_STOP=1 e o
-- lote reprovava por SAIDA VAZIA mesmo com a migration se comportando como
-- projetado. Agora a ausencia da tabela devolve `ok` explicitamente.
--
-- Robustez das asercoes (3) e (4): a versao anterior lia a definicao do CHECK
-- com o subselect escalar `(SELECT def FROM checks_status)`, que levanta
-- "more than one row returned by a subquery" exatamente no estado que a
-- migration conserta (dois CHECKs de status). So a avaliacao preguicosa do CASE
-- escondia isso. Aqui a definicao vem de um agregado (`agg`), que devolve
-- sempre uma linha.
--
-- Evidencia que a versao anterior embutia na mensagem e que fica documentada
-- aqui: checks_status esperado = 1 CHECK (chk_ferias_status), convalidated =
-- true, col_default esperado = 'solicitada'::character varying.

WITH alvo AS (
  SELECT to_regclass('public.ferias') AS rel
),
checks_status AS (
  SELECT c.conname, c.convalidated, pg_get_constraintdef(c.oid) AS def
    FROM pg_constraint c, alvo a
   WHERE a.rel IS NOT NULL
     AND c.conrelid = a.rel
     AND c.contype = 'c'
     AND pg_get_constraintdef(c.oid) ILIKE '%status%'
),
agg AS (
  SELECT count(*) AS n,
         coalesce(bool_and(convalidated), false) AS validado,
         coalesce(string_agg(def, ' '), '')      AS defs
    FROM checks_status
),
cobertura AS (
  SELECT bool_and((SELECT defs FROM agg) LIKE '%''' || g || '''%') AS tem_todas
    FROM unnest(ARRAY[
      'solicitada','em_analise','pendente_aprovacao','aprovada','rejeitada',
      'cancelada','agendada','em_gozo','concluida','vencida'
    ]) AS g
),
fantasmas AS (
  SELECT bool_or((SELECT defs FROM agg) LIKE '%''' || g || '''%') AS tem_alguma
    FROM unnest(ARRAY['pendente','programada','aprovado','cancelado','gozando','paga']) AS g
),
col_default AS (
  SELECT pg_get_expr(d.adbin, d.adrelid) AS expr
    FROM pg_attribute at
    JOIN alvo a ON a.rel IS NOT NULL AND at.attrelid = a.rel
    LEFT JOIN pg_attrdef d ON d.adrelid = at.attrelid AND d.adnum = at.attnum
   WHERE at.attname = 'status'
     AND at.attnum > 0
     AND NOT at.attisdropped
),
conversor AS (
  -- agregado (e nao subselect escalar) para nao estourar "more than one row"
  -- se algum dia existir mais de uma sobrecarga da funcao
  SELECT count(*) AS n,
         coalesce(string_agg(pg_get_functiondef(p.oid), ' '), '') AS def
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public'
     AND p.proname = 'programacao_ferias_converter'
)
SELECT CASE
  -- (0) migration inerte de proposito: sem public.ferias nada foi prometido
  WHEN (SELECT rel FROM alvo) IS NULL
    THEN 'ok'
  -- (1)
  WHEN (SELECT n FROM agg) <> 1
    THEN 'FALHOU: public.ferias tem ' || (SELECT n FROM agg)::text || ' CHECK(s) de status; o esperado e exatamente 1'
  -- (2)
  WHEN NOT (SELECT validado FROM agg)
    THEN 'FALHOU: o CHECK de status existe mas esta NOT VALID (ha linha legada fora do ciclo de vida)'
  -- (3)
  WHEN NOT (SELECT tem_todas FROM cobertura)
    THEN 'FALHOU: o CHECK de status nao cobre as 10 grafias do mapa de transicoes'
  -- (4)
  WHEN (SELECT tem_alguma FROM fantasmas)
    THEN 'FALHOU: o CHECK de status ainda aceita grafia fora do mapa de transicoes (pendente/programada/aprovado/cancelado/gozando/paga)'
  -- (5)
  WHEN coalesce((SELECT expr FROM col_default), '') NOT LIKE '%''solicitada''%'
    THEN 'FALHOU: o default de public.ferias.status nao e ''solicitada'' (valor atual: ' || coalesce((SELECT expr FROM col_default), '<sem default>') || ')'
  -- (6)
  WHEN (SELECT n FROM conversor) = 0
    THEN 'FALHOU: public.programacao_ferias_converter nao existe'
  -- (7)
  WHEN (SELECT def FROM conversor) NOT LIKE '%''solicitada''%'
    THEN 'FALHOU: programacao_ferias_converter nao grava ''solicitada'''
  -- (8)
  WHEN (SELECT def FROM conversor) LIKE '%0, ''pendente''%'
    THEN 'FALHOU: programacao_ferias_converter ainda grava ''pendente'' no INSERT de public.ferias'
  ELSE 'ok'
END;
