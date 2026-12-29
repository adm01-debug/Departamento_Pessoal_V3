-- Desfaz 20261228090000_folha_provisoria_nao_fecha.sql: tira o gatilho e a função.
-- Não toca em dado. Depois desta volta, a única trava é a da Edge `fechar-folha`.
DROP TRIGGER IF EXISTS trg_folha_provisoria_nao_fecha ON public.folhas_pagamento;
DROP FUNCTION IF EXISTS public.folha_provisoria_nao_fecha();
