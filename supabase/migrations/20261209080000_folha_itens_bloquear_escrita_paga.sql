-- Etapa 120 (QA O3) — RN-15/RN-16.
-- Nenhum objeto do banco protegia public.folha_itens: o cabecalho
-- (folhas_pagamento) ja era congelado por impedir_alteracao_folha_fechada,
-- mas o item continuava reescrevivel por PostgREST, gateway ou SQL direto,
-- sobrescrevendo o valor de um holerite ja pago.
--
-- Duas proibicoes:
--   1) UPDATE/DELETE de item cujo status_pagamento ja e 'pago', quando a
--      alteracao toca coluna de valor ou identidade;
--   2) qualquer INSERT/UPDATE/DELETE de item cuja folha pai esta em
--      'fechada' ou 'paga'.
--
-- Excecao explicitamente permitida (senao o pagamento para de funcionar):
-- o UPDATE do CNAB que so grava status_pagamento = 'pago'
-- (src/services/cnabService.ts:1321-1324).

CREATE OR REPLACE FUNCTION public.fn_folha_itens_bloquear_pos_pagamento()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_folha_id uuid;
  v_status   text;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_folha_id := OLD.folha_id;
  ELSE
    v_folha_id := NEW.folha_id;
  END IF;

  -- Caminho permitido: CNAB confirmando o pagamento do item.
  IF TG_OP = 'UPDATE'
     AND NEW.status_pagamento = 'pago'
     AND NEW.folha_id IS NOT DISTINCT FROM OLD.folha_id
     AND NEW.colaborador_id IS NOT DISTINCT FROM OLD.colaborador_id
     AND NEW.salario_base IS NOT DISTINCT FROM OLD.salario_base
     AND NEW.total_proventos IS NOT DISTINCT FROM OLD.total_proventos
     AND NEW.total_descontos IS NOT DISTINCT FROM OLD.total_descontos
     AND NEW.total_liquido IS NOT DISTINCT FROM OLD.total_liquido
     AND NEW.fgts_mes IS NOT DISTINCT FROM OLD.fgts_mes
     AND NEW.inss_mes IS NOT DISTINCT FROM OLD.inss_mes
     AND NEW.irrf_mes IS NOT DISTINCT FROM OLD.irrf_mes
     AND NEW.detalhes IS NOT DISTINCT FROM OLD.detalhes THEN
    RETURN NEW;
  END IF;

  -- Item ja pago nao muda valor nem vinculo.
  IF TG_OP = 'DELETE' THEN
    IF OLD.status_pagamento = 'pago' THEN
      RAISE EXCEPTION 'Item de folha ja pago nao pode ser excluido (folha_id=%, item_id=%)',
        OLD.folha_id, OLD.id
        USING ERRCODE = 'check_violation';
    END IF;
  ELSIF OLD.status_pagamento = 'pago' THEN
    IF NEW.folha_id        IS DISTINCT FROM OLD.folha_id
       OR NEW.colaborador_id IS DISTINCT FROM OLD.colaborador_id
       OR NEW.salario_base   IS DISTINCT FROM OLD.salario_base
       OR NEW.total_proventos IS DISTINCT FROM OLD.total_proventos
       OR NEW.total_descontos IS DISTINCT FROM OLD.total_descontos
       OR NEW.total_liquido   IS DISTINCT FROM OLD.total_liquido
       OR NEW.fgts_mes        IS DISTINCT FROM OLD.fgts_mes
       OR NEW.inss_mes        IS DISTINCT FROM OLD.inss_mes
       OR NEW.irrf_mes        IS DISTINCT FROM OLD.irrf_mes
       OR NEW.detalhes        IS DISTINCT FROM OLD.detalhes THEN
      RAISE EXCEPTION 'Item de folha ja pago e imutavel; reabra o pagamento antes de alterar valores (item_id=%)', OLD.id
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  -- Folha pai fechada/paga congela os itens.
  SELECT f.status::text INTO v_status
    FROM public.folhas_pagamento f
   WHERE f.id = v_folha_id;

  IF v_status IN ('fechada', 'paga') THEN
    RAISE EXCEPTION 'Folha % e imutavel: nao se altera item de folha fechada ou paga. Reabra a folha antes (folha_id=%).',
      v_status, v_folha_id
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$function$;

DROP TRIGGER IF EXISTS trg_folha_itens_bloquear_pos_pagamento ON public.folha_itens;
CREATE TRIGGER trg_folha_itens_bloquear_pos_pagamento
  BEFORE INSERT OR UPDATE OR DELETE ON public.folha_itens
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_folha_itens_bloquear_pos_pagamento();

COMMENT ON FUNCTION public.fn_folha_itens_bloquear_pos_pagamento() IS
  'Etapa 120 (QA): congela folha_itens quando o item ja foi pago ou a folha pai esta fechada/paga. Excecao: UPDATE do CNAB que so grava status_pagamento = pago.';
