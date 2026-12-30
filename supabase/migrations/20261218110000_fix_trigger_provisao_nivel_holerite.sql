-- ============================================================================
-- Corrige o trigger de provisão: ele nunca gravou uma linha
-- ----------------------------------------------------------------------------
-- SÍNTOMA (medido em produção, 18/12/2026):
--   folhas_pagamento  → 4 linhas, uma delas status='calculada' tipo='mensal'
--   provisoes_folha   → 0 linhas
--   fechar-folha      → emite o warning PROVISOES_AUSENTES em toda competência
--
-- CAUSA RAIZ:
--   O trigger `trigger_gerar_provisao` dispara em `folhas_pagamento`, mas lê
--   `NEW.colaborador_id`. A tabela `folhas_pagamento` é a folha da EMPRESA
--   (tem total_proventos, total_colaboradores, empresa_id — não tem
--   colaborador_id). A coluna não existe, então a função lança
--   `record "new" has no field "colaborador_id"` em 100% das execuções.
--
--   E o erro nunca apareceu: a P1-026 (20260814000000) envolveu o INSERT num
--   bloco `EXCEPTION WHEN OTHERS THEN RAISE WARNING`. O warning vai para o log
--   do Postgres e não é lido por ninguém. Resultado: folha calculada, fechada e
--   paga sem nenhuma provisão de 13º/férias registrada.
--
--   Efeito contábil: o passivo de 13º + férias + encargos não é provisionado,
--   o balanço subestima o passivo trabalhista e o provisionamento exigido pelo
--   CPC 25 / Deliberação CVM 693 fica sem lastro documental.
--
-- CORREÇÃO:
--   1. O provisionamento passa a ser feito no nível certo: `holerites`, que tem
--      `colaborador_id` e `total_proventos` por pessoa e por folha.
--   2. O trigger de `folhas_pagamento` é removido — ele não tem como calcular
--      provisão por colaborador; o que ele fazia era impossível por construção.
--   3. A função de recálculo passa a rodar também quando um holerite nasce,
--      garantindo que recalcular a folha reprovisione a competência.
-- ============================================================================

-- 1) Função de provisão no nível do colaborador ---------------------------------
CREATE OR REPLACE FUNCTION public.provisionar_holerite(p_holerite_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_empresa_id       uuid;
  v_colaborador_id   uuid;
  v_competencia      text;
  v_base             numeric;
  v_13               numeric;
  v_ferias           numeric;
  v_encargos         numeric;
BEGIN
  SELECT f.empresa_id, h.colaborador_id, f.competencia, h.total_proventos
    INTO v_empresa_id, v_colaborador_id, v_competencia, v_base
    FROM public.holerites h
    JOIN public.folhas_pagamento f ON f.id = h.folha_id
   WHERE h.id = p_holerite_id;

  IF v_empresa_id IS NULL THEN
    RETURN;
  END IF;

  v_base := GREATEST(COALESCE(v_base, 0), 0);

  -- 13º: 1/12 do total de proventos por mês trabalhado (Lei 4.090/62).
  v_13     := ROUND(v_base / 12, 2);
  -- Férias: 1/12 + 1/3 constitucional (CF art. 7º, XVII).
  v_ferias := ROUND((v_base / 12) * (1 + 1.0 / 3.0), 2);
  -- Encargos: INSS patronal 20% + Terceiros 5,8% + RAT 1% + FGTS 8% = 34,8%.
  v_encargos := ROUND((v_13 + v_ferias) * 0.348, 2);

  IF v_13 = 0 AND v_ferias = 0 THEN
    RETURN;
  END IF;

  INSERT INTO public.provisoes_folha (
    empresa_id, colaborador_id, competencia,
    valor_13_salario, valor_ferias, encargos_provisao
  ) VALUES (
    v_empresa_id, v_colaborador_id, v_competencia,
    v_13, v_ferias, v_encargos
  )
  ON CONFLICT (empresa_id, colaborador_id, competencia) DO UPDATE
    SET valor_13_salario = EXCLUDED.valor_13_salario,
        valor_ferias     = EXCLUDED.valor_ferias,
        encargos_provisao = EXCLUDED.encargos_provisao;
END;
$$;

COMMENT ON FUNCTION public.provisionar_holerite(uuid) IS
  'Provisão mensal de 13º/férias/encargos de UM holerite (CPC 25). Substitui o trigger quebrado de folhas_pagamento, que lia NEW.colaborador_id — coluna inexistente — e falhava em 100% das execuções.';

-- 2) Trigger no holerite (nível certo) ------------------------------------------
CREATE OR REPLACE FUNCTION public.calcular_provisao_do_holerite()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  BEGIN
    PERFORM public.provisionar_holerite(NEW.id);
  EXCEPTION WHEN OTHERS THEN
    -- Mantém a política da P1-026: não bloquear a folha principal.
    RAISE WARNING '[folha] provisão falhou para holerite_id=%: %', NEW.id, SQLERRM;
  END;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_provisao_holerite ON public.holerites;
CREATE TRIGGER trigger_provisao_holerite
AFTER INSERT OR UPDATE OF total_proventos ON public.holerites
FOR EACH ROW
EXECUTE FUNCTION public.calcular_provisao_do_holerite();

-- 3) Remove o trigger impossível de folhas_pagamento -----------------------------
DROP TRIGGER IF EXISTS trigger_gerar_provisao ON public.folhas_pagamento;

-- A função antiga lê NEW.colaborador_id e só serve a esse trigger. Mantida como
-- invólucro inofensivo para não quebrar `ALTER FUNCTION`/grants existentes.
CREATE OR REPLACE FUNCTION public.calcular_provisao_mensal()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Não é mais disparada: `trigger_gerar_provisao` foi removido porque
  -- folhas_pagamento é a folha da EMPRESA e não tem colaborador_id.
  -- O provisionamento por pessoa vive em `tabela public.provisionar_holerite`.
  RETURN COALESCE(NEW, OLD);
END;
$$;

-- 4) Backfill das competências já calculadas ------------------------------------
-- Reprovisiona a partir dos holerites existentes. Sem holerite não há como
-- derivar o valor por pessoa, então essas competências continuam sinalizadas
-- pelo warning PROVISOES_AUSENTES do fechar-folha.
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN SELECT id FROM public.holerites LOOP
    BEGIN
      PERFORM public.provisionar_holerite(r.id);
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING '[backfill] provisão falhou para holerite_id=%: %', r.id, SQLERRM;
    END;
  END LOOP;
END $$;
