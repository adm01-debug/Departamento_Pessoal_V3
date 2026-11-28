-- ============================================================================
-- Ferias: um unico CHECK de status, com as grafias que o codigo e os triggers
-- realmente usam.
--
-- Situacao encontrada (catalogo do canonico + scripts/canonical-invariants.sql):
--   * public.ferias tinha DOIS CHECKs de status convivendo:
--       - ferias_status_check: programada|aprovada|em_gozo|concluida|cancelada
--       - chk_ferias_status:   10 grafias (solicitada, em_analise, aprovada,
--         rejeitada, cancelada, agendada, em_gozo, concluida,
--         pendente_aprovacao, vencida)
--     Com os dois, a interseao vale -- e ela NAO tem 'cancelada'.
--   * os triggers trg_ferias_status_transition e ferias_bloquear_gozo_sem_
--     pagamento conduzem o status por aprovada -> agendada -> em_gozo ->
--     concluida e por qualquer -> cancelada. Quando o trigger tenta gravar
--     'cancelada', o CHECK estreito recusa e a transacao inteira falha: o
--     cancelamento de ferias aprovada nao funciona no banco.
--   * o app filtrava ferias.status = 'aprovado' e <> 'cancelado', grafias que
--     NENHUM dos dois CHECKs aceita. Resultado: os KPIs de ferias do dashboard
--     e o passivo trabalhista liam sempre zero.
--
-- Correcao: fica SO o CHECK largo, com as 11 grafias do ciclo de vida (a uniao
-- das duas listas mais 'cancelada'). Nada de DROP COLUMN, DROP TABLE ou DELETE:
-- a tabela continua igual, so a regra de validacao e a mesma dos dois lados.
--
-- Idempotente: DROP CONSTRAINT IF EXISTS antes de cada ADD. Num banco onde a
-- restricao nao existe, o NOT VALID + VALIDATE a cria e valida.
-- ============================================================================

DO $mig$
DECLARE
  v_invalidos int;
BEGIN
  IF to_regclass('public.ferias') IS NULL THEN
    RAISE NOTICE 'public.ferias inexistente neste banco: migration inerte';
    RETURN;
  END IF;

  -- 1) O CHECK estreito sai: ele e a causa do 'cancelada' ser recusado.
  ALTER TABLE public.ferias DROP CONSTRAINT IF EXISTS ferias_status_check;

  -- 2) O CHECK largo passa a cobrir o ciclo de vida completo.
  ALTER TABLE public.ferias DROP CONSTRAINT IF EXISTS chk_ferias_status;
  ALTER TABLE public.ferias
    ADD CONSTRAINT chk_ferias_status CHECK (
      status::text = ANY (ARRAY[
        'solicitada','em_analise','pendente_aprovacao','aprovada','rejeitada',
        'cancelada','agendada','em_gozo','concluida','vencida'
      ]::text[])
    ) NOT VALID;

  -- 3) Linhas legadas: o ADD NOT VALID aceita o historico, mas deixaria a
  -- restricao como NOT VALID para sempre. Mede antes de validar (nada e
  -- alterado em linha existente, so a restricao passa a valer para escrita).
  SELECT count(*) INTO v_invalidos
  FROM public.ferias
  WHERE status::text IS NOT NULL
    AND status::text <> ALL (ARRAY[
      'solicitada','em_analise','pendente_aprovacao','aprovada','rejeitada',
      'cancelada','agendada','em_gozo','concluida','vencida'
    ]::text[]);

  IF v_invalidos = 0 THEN
    ALTER TABLE public.ferias VALIDATE CONSTRAINT chk_ferias_status;
    RAISE NOTICE 'chk_ferias_status validada (0 linhas fora do ciclo de vida)';
  ELSE
    RAISE WARNING
      'chk_ferias_status ficou NOT VALID: % linhas de public.ferias usam status fora do ciclo de vida; regularizar antes de VALIDATE',
      v_invalidos;
  END IF;
END
$mig$;