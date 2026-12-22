-- ═══════════════════════════════════════════════════════════════════════════
-- Carga oficial das faixas de INSS e IRRF (DP-0061/DP-0062).
--
-- As tabelas nasceram vazias em 20261018130000_onda4e_objetos_ausentes:17-60 e a
-- edge `tabelas-dominio` passou a servi-las (TABLE_MAP irrf→faixas_irrf,
-- inss→faixas_inss), então o endpoint respondia [] desde então.
--
-- Os valores abaixo espelham `src/calculators/tabelas.ts` (INSS_POR_ANO e
-- IRRF_POR_ANO), que é a fonte homologada do cálculo — a carga não pode divergir
-- dele, senão a tabela exibida contradiz o imposto calculado.
--
-- A coluna `ano` entra porque a tabela não tinha discriminador de exercício: sem
-- ela, carregar 2025 e 2026 misturaria os dois anos na mesma resposta.
--
-- Tudo idempotente: ADD COLUMN IF NOT EXISTS + ON CONFLICT (ano, faixa).
-- ═══════════════════════════════════════════════════════════════════════════

ALTER TABLE public.faixas_inss ADD COLUMN IF NOT EXISTS ano    smallint;
ALTER TABLE public.faixas_inss ADD COLUMN IF NOT EXISTS limite numeric;
ALTER TABLE public.faixas_irrf ADD COLUMN IF NOT EXISTS ano    smallint;
ALTER TABLE public.faixas_irrf ADD COLUMN IF NOT EXISTS limite numeric;

COMMENT ON COLUMN public.faixas_inss.ano    IS 'Ano-calendário da tabela (INSS_POR_ANO em src/calculators/tabelas.ts).';
COMMENT ON COLUMN public.faixas_inss.limite IS 'Limite superior da faixa em reais.';
COMMENT ON COLUMN public.faixas_irrf.ano    IS 'Ano-calendário da tabela (IRRF_POR_ANO em src/calculators/tabelas.ts).';
COMMENT ON COLUMN public.faixas_irrf.limite IS 'Limite superior da faixa em reais; nulo na última faixa (sem teto).';

CREATE UNIQUE INDEX IF NOT EXISTS faixas_inss_ano_faixa_uk ON public.faixas_inss (ano, faixa);
CREATE UNIQUE INDEX IF NOT EXISTS faixas_irrf_ano_faixa_uk ON public.faixas_irrf (ano, faixa);

-- INSS — Portaria Interministerial MPS/MF (teto na última faixa).
INSERT INTO public.faixas_inss (ano, faixa, limite, aliquota, teto) VALUES
  (2025, '1ª faixa', 1518.00, 0.075, NULL),
  (2025, '2ª faixa', 2793.88, 0.090, NULL),
  (2025, '3ª faixa', 4190.83, 0.120, NULL),
  (2025, '4ª faixa', 8157.41, 0.140, 8157.41),
  (2026, '1ª faixa', 1621.00, 0.075, NULL),
  (2026, '2ª faixa', 2902.84, 0.090, NULL),
  (2026, '3ª faixa', 4354.27, 0.120, NULL),
  (2026, '4ª faixa', 8475.55, 0.140, 8475.55)
ON CONFLICT (ano, faixa) DO UPDATE
  SET limite = EXCLUDED.limite,
      aliquota = EXCLUDED.aliquota,
      teto = EXCLUDED.teto;

-- IRRF — Lei 14.663/2023 (2025) e Lei 15.270/2025 (2026); última faixa sem teto.
INSERT INTO public.faixas_irrf (ano, faixa, limite, aliquota, deducao) VALUES
  (2025, '1ª faixa', 2259.20, 0.000, 0.00),
  (2025, '2ª faixa', 2826.65, 0.075, 169.44),
  (2025, '3ª faixa', 3751.05, 0.150, 381.44),
  (2025, '4ª faixa', 4664.68, 0.225, 662.77),
  (2025, '5ª faixa', NULL,    0.275, 896.00),
  (2026, '1ª faixa', 2428.80, 0.000, 0.00),
  (2026, '2ª faixa', 2826.65, 0.075, 182.16),
  (2026, '3ª faixa', 3751.05, 0.150, 394.16),
  (2026, '4ª faixa', 4664.68, 0.225, 675.49),
  (2026, '5ª faixa', NULL,    0.275, 908.73)
ON CONFLICT (ano, faixa) DO UPDATE
  SET limite = EXCLUDED.limite,
      aliquota = EXCLUDED.aliquota,
      deducao = EXCLUDED.deducao;
