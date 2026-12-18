-- Para de gravar duas vezes a mesma alteracao de colaborador na trilha de
-- auditoria.
--
-- PROBLEMA MEDIDO NO CANONICO frjbfeamybqsejlvmqbl (17/12/2026)
--
-- `public.colaboradores` tem DOIS gatilhos identicos apontando para a mesma
-- funcao `public.process_audit_log()`:
--
--   CREATE TRIGGER tr_audit_colaboradores  AFTER INSERT OR DELETE OR UPDATE
--     ON public.colaboradores FOR EACH ROW EXECUTE FUNCTION process_audit_log()
--   CREATE TRIGGER trg_audit_colaboradores AFTER INSERT OR DELETE OR UPDATE
--     ON public.colaboradores FOR EACH ROW EXECUTE FUNCTION process_audit_log()
--
-- Os dois sao byte a byte o mesmo gatilho, so o nome muda. Cada alteracao de
-- cadastro grava portanto DUAS linhas iguais em `auditoria_logs`. Medido:
--
--   select entidade, count(*) grupos, sum(n-1) excedentes from (
--     select entidade, entidade_id, acao, created_at, count(*) n
--       from public.auditoria_logs group by 1,2,3,4 having count(*) > 1) d
--   group by 1;
--   -> colaboradores | 22 grupos | 22 excedentes   (nenhuma outra entidade)
--
-- `colaboradores` e a unica tabela com o par duplicado: `folhas_pagamento` tem
-- so `trg_audit_folha` na mesma funcao, e por isso nao aparece na contagem.
--
-- COMO NASCEU: a 20260509181501 criou `tr_audit_colaboradores` com
-- `DROP TRIGGER IF EXISTS` + `CREATE`. Quatro dias depois a 20260513182833
-- criou `trg_audit_colaboradores` protegida por
-- `IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_audit_colaboradores')`
-- -- guarda que pergunta pelo nome NOVO e por isso nao enxergou o gatilho que
-- ja existia. Nenhuma migration jamais removeu o duplicado; o inventario do
-- repo registra o achado em `docs/qa/01-INVENTARIO.md:701` e em
-- `docs/auditoria/RECONFERENCIA_2026-12-05/reconferencia.csv` (AUD-6-6).
--
-- EFEITO NA TELA: a aba Historico do colaborador
-- (`src/components/colaboradores/ColaboradorHistory.tsx`) lista a trilha de
-- alteracoes do cadastro. Com o gatilho dobrado, cada alteracao aparece duas
-- vezes para o RH, e qualquer contagem de eventos de auditoria sai pelo dobro.
--
-- O QUE ESTA MIGRATION FAZ
--
-- Remove `trg_audit_colaboradores` -- o duplicado mais novo, o que o
-- inventario aponta como sem `DROP` em migration alguma -- e mantem
-- `tr_audit_colaboradores`, criado primeiro. Nao toca na funcao
-- `process_audit_log()`, nao toca em `audit_colaboradores`
-- (`log_audit_change()`, outra trilha, em `audit_log`), nao toca em
-- `trg_audit_delete_colaboradores` nem em `trg_audit_folha`.
--
-- NAO APAGA DADO: as 22 linhas excedentes ja gravadas continuam em
-- `auditoria_logs`, que tem guardas append-only (`trg_auditoria_logs_no_delete`).
-- Apagar linha de auditoria e decisao do dono e seria outra migration.
--
-- ROLLBACK
--   CREATE TRIGGER trg_audit_colaboradores AFTER INSERT OR UPDATE OR DELETE
--     ON public.colaboradores FOR EACH ROW
--     EXECUTE FUNCTION public.process_audit_log();

DO $dedup$
DECLARE
  v_fica  text;
  v_sai   text;
BEGIN
  SELECT pg_get_triggerdef(t.oid) INTO v_fica
    FROM pg_trigger t
    JOIN pg_class c ON c.oid = t.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public'
     AND c.relname = 'colaboradores'
     AND t.tgname = 'tr_audit_colaboradores'
     AND NOT t.tgisinternal;

  SELECT pg_get_triggerdef(t.oid) INTO v_sai
    FROM pg_trigger t
    JOIN pg_class c ON c.oid = t.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public'
     AND c.relname = 'colaboradores'
     AND t.tgname = 'trg_audit_colaboradores'
     AND NOT t.tgisinternal;

  IF v_sai IS NULL THEN
    RAISE NOTICE 'trg_audit_colaboradores ja nao existe; nada a remover';
    RETURN;
  END IF;

  IF v_fica IS NULL THEN
    RAISE EXCEPTION
      'tr_audit_colaboradores nao existe em public.colaboradores: remover o duplicado deixaria a tabela sem auditoria em auditoria_logs';
  END IF;

  IF replace(v_sai, 'trg_audit_colaboradores', '<nome>')
     IS DISTINCT FROM replace(v_fica, 'tr_audit_colaboradores', '<nome>') THEN
    RAISE EXCEPTION
      'os dois gatilhos nao sao identicos -- fica: % / sai: %', v_fica, v_sai;
  END IF;

  RAISE NOTICE 'removendo o duplicado: %', v_sai;
  DROP TRIGGER trg_audit_colaboradores ON public.colaboradores;
END
$dedup$;
