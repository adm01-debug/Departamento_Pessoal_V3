CREATE OR REPLACE FUNCTION public.trg_folhas_pagamento_status_transition()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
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
$function$
