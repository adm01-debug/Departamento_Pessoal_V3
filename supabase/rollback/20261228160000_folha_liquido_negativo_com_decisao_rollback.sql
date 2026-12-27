-- Desfaz 20261228160000_folha_liquido_negativo_com_decisao.sql: a folha volta a fechar com
-- líquido negativo. A tabela das decisões fica, com o que o RH já registrou.
DROP TRIGGER IF EXISTS trg_folha_negativa_nao_fecha ON public.folhas_pagamento;
DROP FUNCTION IF EXISTS public.folha_negativa_nao_fecha();
DROP FUNCTION IF EXISTS public.registrar_liquido_negativo(uuid, uuid, text);
DROP FUNCTION IF EXISTS public.folha_liquidos_negativos(uuid);
-- NOT VALID, como era: não confere linha antiga, só as novas.
ALTER TABLE public.holerites DROP CONSTRAINT IF EXISTS chk_holerites_valores_nao_negativos;
ALTER TABLE public.holerites ADD CONSTRAINT chk_holerites_valores_nao_negativos CHECK (
    COALESCE(total_proventos, 0) >= 0 AND COALESCE(total_descontos, 0) >= 0 AND COALESCE(liquido, 0) >= 0
    AND COALESCE(valor_inss, 0) >= 0 AND COALESCE(valor_irrf, 0) >= 0 AND COALESCE(valor_fgts, 0) >= 0
  ) NOT VALID;
ALTER TABLE public.folhas_pagamento DROP CONSTRAINT IF EXISTS chk_folhas_totais_nao_negativos;
ALTER TABLE public.folhas_pagamento ADD CONSTRAINT chk_folhas_totais_nao_negativos CHECK (
    COALESCE(total_proventos, 0) >= 0 AND COALESCE(total_descontos, 0) >= 0 AND COALESCE(total_liquido, 0) >= 0
  ) NOT VALID;
