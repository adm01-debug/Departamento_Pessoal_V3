-- QA-046: falha (RAISE) se o mascaramento nao estiver ativo em auditoria_logs
-- ou se a lista de chaves tiver perdido as colunas de remuneracao e banco.
DO $$
DECLARE
  tem_trigger BOOLEAN;
  corpo TEXT;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM pg_trigger t
    JOIN pg_class c ON c.oid = t.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'auditoria_logs'
      AND t.tgname = 'trg_auditoria_logs_mask_sensitive'
      AND NOT t.tgisinternal
  ) INTO tem_trigger;

  IF NOT tem_trigger THEN
    RAISE EXCEPTION 'QA-046: falta o gatilho trg_auditoria_logs_mask_sensitive em public.auditoria_logs';
  END IF;

  SELECT pg_get_functiondef(p.oid) INTO corpo
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname = 'mask_sensitive_audit_data';

  IF corpo IS NULL OR corpo NOT LIKE '%salario_base%' OR corpo NOT LIKE '%agencia%' THEN
    RAISE EXCEPTION 'QA-046: mask_sensitive_audit_data nao cobre salario_base/agencia';
  END IF;

  -- O gatilho da outra trilha continua no lugar.
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = 'audit_log'
      AND t.tgname = 'trg_audit_log_mask_sensitive'
  ) THEN
    RAISE EXCEPTION 'QA-046: o gatilho preexistente de audit_log sumiu';
  END IF;
END $$;

-- Contrato do canonical-migrations.yml: o gate exige que toda linha nao-vazia da
-- saida seja literalmente `ok` (grep -vx 'ok', linhas 616 e 691) E que a saida NAO
-- seja vazia (linha 684). O bloco DO acima nao imprime linha nenhuma, entao sozinho
-- ele reprovava por saida vazia -- apesar de a verificacao estar correta.
-- O bloco foi preservado INTEGRALMENTE, sem uma letra alterada: sob ON_ERROR_STOP=1
-- qualquer RAISE EXCEPTION dele aborta o lote antes desta linha, e o `ok` so e
-- impresso quando todas as asercoes do bloco passaram. Nenhuma asercao foi
-- reescrita, enfraquecida nem removida.
SELECT 'ok';
