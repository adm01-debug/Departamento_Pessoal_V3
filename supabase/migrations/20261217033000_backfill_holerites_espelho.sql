-- Backfill do espelho de holerites para os itens de folha anteriores ao gatilho.
--
-- `20261012120000_holerites_espelho_folha_itens.sql` fez o holerite virar
-- espelho de `folha_itens`, mantido por `trg_sync_holerite_folha_item`. O
-- gatilho só dispara em INSERT/DELETE/UPDATE das colunas de valor, então os
-- itens que já existiam quando ele foi criado nunca geraram holerite.
--
-- Medido no canônico frjbfeamybqsejlvmqbl (read-only, 17/12/2026):
--
--   folha_itens = 12  |  holerites = 0
--   trg_sync_holerite_folha_item -> tgenabled = 'O' (ativo)
--
--   competencia | tipo       | status     | itens | holerites
--   2025-12     | 13_segunda | paga       |     0 |         0
--   2026-05     | mensal     | paga       |     0 |         0
--   2026-06     | mensal     | paga       |     0 |         0
--   2026-07     | mensal     | calculada  |    12 |         0
--
-- Efeito do buraco: `holerites` é a tabela que o Portal do Colaborador lê e a
-- que `lancamentos_folha.holerite_id` referencia (FK). Sem a linha, o
-- colaborador não enxerga o demonstrativo e nenhum lançamento posterior pode
-- ser preso ao holerite — inclusive o desconto disciplinar que
-- `consumir_pendencias_medida_no_holerite` aplica.
--
-- Os 12 itens pertencem à folha 2026-07, que está `calculada`: o espelho é
-- permitido. As três folhas `paga` não têm item nenhum, então não há histórico
-- a reescrever.
--
-- Mesmo recorte do gatilho, de propósito:
--   • pula folha `fechada`/`paga` (histórico imutável);
--   • `ON CONFLICT DO NOTHING` — nunca sobrescreve holerite existente, muito
--     menos um já assinado;
--   • mesmo mapeamento de colunas e os mesmos COALESCE de
--     `fn_sync_holerite_from_folha_item()`, para o backfill não divergir do que
--     o gatilho gravaria.
--
-- Não destrutivo e idempotente: rodar de novo não insere nada.

DO $pre$
BEGIN
  IF to_regclass('public.holerites') IS NULL
     OR to_regclass('public.folha_itens') IS NULL
     OR to_regclass('public.folhas_pagamento') IS NULL
     OR to_regclass('public.colaboradores') IS NULL THEN
    RAISE EXCEPTION 'backfill_holerites requer holerites, folha_itens, folhas_pagamento e colaboradores';
  END IF;
END $pre$;

INSERT INTO public.holerites (
  folha_id, colaborador_id,
  colaborador_nome, colaborador_cpf, colaborador_cargo,
  colaborador_departamento, colaborador_matricula,
  salario_base, total_proventos, total_descontos, liquido,
  valor_inss, valor_irrf, valor_fgts
)
SELECT
  fi.folha_id, fi.colaborador_id,
  c.nome_completo, COALESCE(c.cpf, 'N/A'), COALESCE(c.cargo, 'N/A'),
  COALESCE(c.departamento, 'N/A'), c.matricula,
  COALESCE(fi.salario_base, c.salario_base, 0),
  COALESCE(fi.total_proventos, 0), COALESCE(fi.total_descontos, 0), COALESCE(fi.total_liquido, 0),
  COALESCE(fi.inss_mes, 0), COALESCE(fi.irrf_mes, 0), COALESCE(fi.fgts_mes, 0)
FROM public.folha_itens fi
JOIN public.folhas_pagamento f ON f.id = fi.folha_id
JOIN public.colaboradores c ON c.id = fi.colaborador_id
WHERE f.status::text NOT IN ('fechada', 'paga')
ON CONFLICT (folha_id, colaborador_id) DO NOTHING;
