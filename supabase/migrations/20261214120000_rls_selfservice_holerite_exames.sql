-- =============================================================================
-- P0 — Self-service de holerite, exame e desligamento para o próprio colaborador
--
-- Medido em produção em 2026-12-14:
--   folhas_pagamento -> só folhas_rh_manage (ALL) e folhas_gestor_read (SELECT)
--   folha_itens      -> só folha_itens_rh_manage (ALL)
--   exames           -> só exames_rh_manage (ALL)
--   desligamentos    -> só desligamentos_rh_manage (ALL)
-- Resultado: o colaborador sem pode_gerir_rh()/pode_gerir_pessoas() não vê o
-- próprio holerite (src/pages/HoleritesPage.tsx), os próprios exames
-- (src/pages/ExamesPage.tsx) nem o próprio desligamento.
--
-- Esta migration é ADITIVA: cria apenas políticas de SELECT do próprio registro
-- via colaboradores.user_id = auth.uid(). Nenhuma política existente é removida,
-- então RH e gestor continuam exatamente como estão.
-- =============================================================================

-- audit-migration-style: allow-silent-drop policy criada por esta propria migration (aditiva, ver cabecalho); o DROP so garante reaplicacao idempotente e nao remove policy preexistente
DROP POLICY IF EXISTS "folhas_pagamento_self_read" ON public.folhas_pagamento;
CREATE POLICY "folhas_pagamento_self_read" ON public.folhas_pagamento
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
        FROM public.folha_itens fi
        JOIN public.colaboradores c ON c.id = fi.colaborador_id
       WHERE fi.folha_id = folhas_pagamento.id
         AND c.user_id = auth.uid()
    )
  );

-- audit-migration-style: allow-silent-drop policy criada por esta propria migration (aditiva, ver cabecalho); o DROP so garante reaplicacao idempotente e nao remove policy preexistente
DROP POLICY IF EXISTS "folha_itens_self_read" ON public.folha_itens;
CREATE POLICY "folha_itens_self_read" ON public.folha_itens
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
        FROM public.colaboradores c
       WHERE c.id = folha_itens.colaborador_id
         AND c.user_id = auth.uid()
    )
  );

-- audit-migration-style: allow-silent-drop policy criada por esta propria migration (aditiva, ver cabecalho); o DROP so garante reaplicacao idempotente e nao remove policy preexistente
DROP POLICY IF EXISTS "exames_self_read" ON public.exames;
CREATE POLICY "exames_self_read" ON public.exames
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
        FROM public.colaboradores c
       WHERE c.id = exames.colaborador_id
         AND c.user_id = auth.uid()
    )
  );

-- audit-migration-style: allow-silent-drop policy criada por esta propria migration (aditiva, ver cabecalho); o DROP so garante reaplicacao idempotente e nao remove policy preexistente
DROP POLICY IF EXISTS "desligamentos_self_read" ON public.desligamentos;
CREATE POLICY "desligamentos_self_read" ON public.desligamentos
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
        FROM public.colaboradores c
       WHERE c.id = desligamentos.colaborador_id
         AND c.user_id = auth.uid()
    )
  );

COMMENT ON POLICY "folhas_pagamento_self_read" ON public.folhas_pagamento
  IS '[self-service] colaborador le as folhas das quais possui item';
COMMENT ON POLICY "folha_itens_self_read" ON public.folha_itens
  IS '[self-service] colaborador le as proprias linhas de holerite';
COMMENT ON POLICY "exames_self_read" ON public.exames
  IS '[self-service] colaborador le os proprios exames (ASO)';
COMMENT ON POLICY "desligamentos_self_read" ON public.desligamentos
  IS '[self-service] colaborador le o proprio desligamento';