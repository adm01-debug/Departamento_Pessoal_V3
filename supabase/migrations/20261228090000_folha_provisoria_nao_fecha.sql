-- Folha calculada antes de sair a tabela oficial (INSS, salário-família) não fecha.
--
-- O cálculo marca cada item em `folha_itens.detalhes.tabelas_provisorias` com o
-- nome das tabelas que faltavam (`src/utils/folha/folhaProvisoria.ts` e a Edge
-- `calcular-folha`). A marca some quando o item é recalculado. A Edge
-- `fechar-folha` já recusa; este gatilho fecha a outra porta, a gravação direta
-- do status pela API. Enquanto ninguém calcular em modo provisório não existe
-- marca e nada muda.
--
-- Não altera dado. Idempotente. Volta:
-- supabase/rollback/20261228090000_folha_provisoria_nao_fecha_rollback.sql

CREATE OR REPLACE FUNCTION public.folha_provisoria_nao_fecha()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.status IN ('fechada', 'paga')
     AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM NEW.status)
     AND EXISTS (
       SELECT 1 FROM public.folha_itens i
        WHERE i.folha_id = NEW.id
          AND i.detalhes ? 'tabelas_provisorias'
          AND i.detalhes -> 'tabelas_provisorias' NOT IN ('[]'::jsonb, 'null'::jsonb)
     ) THEN
    RAISE EXCEPTION 'Folha provisória: recalcule com a tabela oficial antes de fechar.'
      USING ERRCODE = 'check_violation', HINT = 'FOLHA_PROVISORIA';
  END IF;
  RETURN NEW;
END;
$function$;

-- Função de gatilho: ninguém precisa chamar por RPC.
REVOKE EXECUTE ON FUNCTION public.folha_provisoria_nao_fecha() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_folha_provisoria_nao_fecha ON public.folhas_pagamento;
CREATE TRIGGER trg_folha_provisoria_nao_fecha
  BEFORE INSERT OR UPDATE OF status ON public.folhas_pagamento
  FOR EACH ROW EXECUTE FUNCTION public.folha_provisoria_nao_fecha();
