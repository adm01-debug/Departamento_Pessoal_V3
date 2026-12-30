-- QA-152 (DB-09), lote 1: CHECK de status nas colunas de texto livre que o
-- front realmente filtra. Duas tabelas, ambas com conjunto FECHADO medido no
-- proprio codigo que escreve nelas -- nao chutado:
--
--   public.cnab_remessas.status
--     pendente | processando | enviado | finalizado | erro
--     (src/services/cnabService.ts: 155, 162, 174, 182, 339, 703, 833, 944,
--      1013, 1174, 1272, 1426, 1437, 1560, 1760, 1802, 1810 --
--      todo INSERT/UPDATE de status da tabela passa por esses literais)
--
--   public.premiacoes_pagamentos.status
--     calculado | revisando | aprovado_gestor | aprovado_rh |
--     aprovado_financeiro | pago | divergente_em_revisao | rejeitado | cancelado
--     (mapa fechado `ROTULO_STATUS_PAGAMENTO` em
--      src/components/premiacoes/premiacoesComum.ts:203-213, consumido por
--      `proximoStatusPagamento` em pagamentosComum.ts:576-584)
--
-- Por que NOT VALID: o CHECK tem de aceitar TODO valor legado ou o apply do lote
-- aborta (armadilha declarada no plano). Com NOT VALID a constraint passa a
-- valer para escrita nova -- que vem sempre do codigo acima -- e linha antiga
-- fora do conjunto nao derruba a migration; ela vira RAISE NOTICE no log do job
-- para regularizar e so entao VALIDATE em migration propria.
--
-- Fica de fora deste lote (exige medicao ao vivo antes, plano item 1):
--   public.lancamentos_contabeis.status -- o codigo so escreve 'pendente'
--   (contabilidadeService.ts:68); o universo real de valores so aparece com
--   `SELECT status, count(*) FROM public.lancamentos_contabeis GROUP BY 1`.
--
-- Fail-closed: se qualquer das duas constraints nao existir ao final, aborta.

ALTER TABLE public.cnab_remessas
  DROP CONSTRAINT IF EXISTS chk_cnab_remessas_status;

ALTER TABLE public.cnab_remessas
  ADD CONSTRAINT chk_cnab_remessas_status
  CHECK (status IN ('pendente', 'processando', 'enviado', 'finalizado', 'erro'))
  NOT VALID;

COMMENT ON CONSTRAINT chk_cnab_remessas_status ON public.cnab_remessas IS
  'QA-152/DB-09: status de remessa CNAB so aceita o ciclo que cnabService.ts escreve.';

ALTER TABLE public.premiacoes_pagamentos
  DROP CONSTRAINT IF EXISTS chk_premiacoes_pagamentos_status;

ALTER TABLE public.premiacoes_pagamentos
  ADD CONSTRAINT chk_premiacoes_pagamentos_status
  CHECK (status IN (
    'calculado', 'revisando', 'aprovado_gestor', 'aprovado_rh',
    'aprovado_financeiro', 'pago', 'divergente_em_revisao', 'rejeitado',
    'cancelado'
  ))
  NOT VALID;

COMMENT ON CONSTRAINT chk_premiacoes_pagamentos_status ON public.premiacoes_pagamentos IS
  'QA-152/DB-09: status de pagamento de premiacao so aceita o fluxo de aprovacao de premiacoesComum.ts.';

-- Diagnostico (nao bloqueia): lista o legado fora do conjunto, no log do job.
DO $qa152$
DECLARE
  r record;
  total bigint := 0;
BEGIN
  FOR r IN
    SELECT status, count(*) AS linhas
      FROM public.cnab_remessas
     WHERE status NOT IN ('pendente', 'processando', 'enviado', 'finalizado', 'erro')
     GROUP BY status
     ORDER BY linhas DESC
     LIMIT 20
  LOOP
    total := total + r.linhas;
    RAISE NOTICE 'QA-152: cnab_remessas.status legado fora do conjunto: % (% linha(s))', r.status, r.linhas;
  END LOOP;
  IF total = 0 THEN
    RAISE NOTICE 'QA-152: nenhuma linha de cnab_remessas com status fora do conjunto';
  END IF;

  total := 0;
  FOR r IN
    SELECT status, count(*) AS linhas
      FROM public.premiacoes_pagamentos
     WHERE status NOT IN (
       'calculado', 'revisando', 'aprovado_gestor', 'aprovado_rh',
       'aprovado_financeiro', 'pago', 'divergente_em_revisao', 'rejeitado',
       'cancelado'
     )
     GROUP BY status
     ORDER BY linhas DESC
     LIMIT 20
  LOOP
    total := total + r.linhas;
    RAISE NOTICE 'QA-152: premiacoes_pagamentos.status legado fora do conjunto: % (% linha(s))', r.status, r.linhas;
  END LOOP;
  IF total = 0 THEN
    RAISE NOTICE 'QA-152: nenhuma linha de premiacoes_pagamentos com status fora do conjunto';
  END IF;
END
$qa152$;

DO $qa152_gate$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.cnab_remessas'::regclass
       AND conname = 'chk_cnab_remessas_status'
  ) THEN
    RAISE EXCEPTION 'QA-152: constraint chk_cnab_remessas_status nao criada';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.premiacoes_pagamentos'::regclass
       AND conname = 'chk_premiacoes_pagamentos_status'
  ) THEN
    RAISE EXCEPTION 'QA-152: constraint chk_premiacoes_pagamentos_status nao criada';
  END IF;
END;
$qa152_gate$;
