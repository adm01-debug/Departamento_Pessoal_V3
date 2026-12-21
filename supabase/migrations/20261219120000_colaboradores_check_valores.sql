-- Etapa 220 da QA: garantir no banco as regras de valor que so existiam no
-- navegador (`src/schemas/colaborador.ts`). Pelo PostgREST, ou por qualquer
-- Edge Function que escreva direto, a validacao do Zod era ignorada.
--
-- Regras trazidas para o banco:
--   * salario_base >= 0        (schema: .min(0, 'Salario deve ser positivo'))
--   * uf vazia ou com 2 letras (schema: .max(2))
--   * nome_completo >= 3       (schema: .min(3))
--
-- Saneamento ANTES de criar a constraint: se houver linha legada fora da
-- regra, o ADD CONSTRAINT falharia e abortaria o lote inteiro. O saneamento
-- e conservador (nao apaga registro): salario negativo vira 0, UF maior que
-- 2 vira NULL. Nome curto NAO e saneado -- e obrigatorio e mexer nele
-- seria inventar dado; a constraint so e criada com NOT VALID nesse caso,
-- cobrando as gravacoes novas sem derrubar o lote.

DO $$
BEGIN
  UPDATE public.colaboradores SET salario_base = 0
   WHERE salario_base IS NOT NULL AND salario_base < 0;

  UPDATE public.colaboradores SET uf = NULL
   WHERE uf IS NOT NULL AND length(btrim(uf)) > 2;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.colaboradores'::regclass
      AND conname = 'colaboradores_salario_base_nao_negativo'
  ) THEN
    ALTER TABLE public.colaboradores
      ADD CONSTRAINT colaboradores_salario_base_nao_negativo
      CHECK (salario_base IS NULL OR salario_base >= 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.colaboradores'::regclass
      AND conname = 'colaboradores_uf_duas_letras'
  ) THEN
    ALTER TABLE public.colaboradores
      ADD CONSTRAINT colaboradores_uf_duas_letras
      CHECK (uf IS NULL OR length(btrim(uf)) <= 2);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.colaboradores'::regclass
      AND conname = 'colaboradores_nome_completo_minimo'
  ) THEN
    ALTER TABLE public.colaboradores
      ADD CONSTRAINT colaboradores_nome_completo_minimo
      CHECK (nome_completo IS NULL OR length(btrim(nome_completo)) >= 3) NOT VALID;
  END IF;
END $$;
