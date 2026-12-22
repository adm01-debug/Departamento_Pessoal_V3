-- Etapa 122 do plano de QA (achado RN-17): folhas_pagamento era a unica
-- tabela de fluxo financeiro sem gatilho de transicao de status. A maquina de
-- estados vivia so nas edges fechar-folha/reabrir-folha; qualquer usuario com
-- papel de RH escrevendo fora da tela (PostgREST, gateway, SQL) voltava uma
-- folha de 'fechada' para 'aberta' sem motivo e sem trilha de reabertura.
--
-- Catalogo de producao conferido antes desta DDL:
--   * pg_trigger em public.folhas_pagamento: 9 gatilhos, NENHUM de transicao
--     de status (trg_impedir_alteracao_folha_fechada so congela valores);
--   * enum public.status_folha: aberta, calculada, fechada, paga (4 valores);
--   * folha_itens.status_pagamento: 'pendente' | 'pago'.
--
-- Forma copiada de trg_ferias_status_transition (baseline :9760) de proposito:
-- usa o validador public.validate_status_transition, que ja e o padrao do dump.
-- O par 'fechada'->'aberta' continua permitido, senao reabrir-folha quebra.
-- 'paga' nunca e escrito hoje; o par entra para nao bloquear quando o fluxo
-- existir, com a unica guarda que o codigo da edge ja aplica: folha paga com
-- item ja pago nao volta para aberta.
--
-- Aditivo e idempotente: nao altera dados, colunas nem policies.
CREATE OR REPLACE FUNCTION public.trg_folhas_pagamento_status_transition()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF public._is_admin_bypass() THEN RETURN NEW; END IF;

  IF OLD.status = 'paga' AND NEW.status = 'aberta' THEN
    IF EXISTS (
      SELECT 1 FROM public.folha_itens
       WHERE folha_id = OLD.id AND status_pagamento = 'pago'
    ) THEN
      RAISE EXCEPTION 'Folha paga com item ja pago nao pode voltar para aberta (estorne o pagamento antes)'
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  PERFORM public.validate_status_transition(
    'folhas_pagamento',
    OLD.status::text,
    NEW.status::text,
    '{
      "aberta":    ["calculada"],
      "calculada": ["aberta","fechada"],
      "fechada":   ["aberta","paga"],
      "paga":      ["aberta"]
    }'::jsonb
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_folhas_pagamento_status_transition ON public.folhas_pagamento;
CREATE TRIGGER trg_folhas_pagamento_status_transition
BEFORE UPDATE OF status ON public.folhas_pagamento
FOR EACH ROW
WHEN (OLD.status IS DISTINCT FROM NEW.status)
EXECUTE FUNCTION public.trg_folhas_pagamento_status_transition();
