-- Etapa 136 do QA (achado RN-24): insalubridade e periculosidade nao existiam
-- no banco de producao. A funcao de calculo (`src/calculators/beneficios.ts`) e
-- as rubricas 1005/1006 existem desde o inicio, mas sem campo para registrar o
-- grau o adicional nunca entrava na folha, nem em ferias/13o/FGTS.
--
-- Conferido no catalogo canonico em 12/12/2026: `public.colaboradores` tinha
-- 150 colunas e nenhuma delas casava com insalubr/periculos/risco/adicional,
-- entao isto e aditivo e nao sobrescreve nada.
--
-- O grau e guardado como percentual do salario minimo (NR-15, anexos 1 a 14):
-- 10, 20 ou 40. Fica em TEXT e nao em enum para nao exigir DDL nova caso o
-- anexo mude; o CHECK fecha o dominio, que e o que importa.

ALTER TABLE public.colaboradores
  ADD COLUMN IF NOT EXISTS insalubridade_grau text,
  ADD COLUMN IF NOT EXISTS periculosidade boolean NOT NULL DEFAULT false;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.colaboradores'::regclass
      AND conname = 'colaboradores_insalubridade_grau_check'
  ) THEN
    ALTER TABLE public.colaboradores
      ADD CONSTRAINT colaboradores_insalubridade_grau_check
      CHECK (insalubridade_grau IS NULL OR insalubridade_grau IN ('10', '20', '40'));
  END IF;
END $$;

COMMENT ON COLUMN public.colaboradores.insalubridade_grau IS
  'Grau de insalubridade em percentual do salario minimo (NR-15): 10, 20 ou 40. NULL = sem adicional.';
COMMENT ON COLUMN public.colaboradores.periculosidade IS
  'Adicional de periculosidade de 30% do salario base (CLT art. 193).';
