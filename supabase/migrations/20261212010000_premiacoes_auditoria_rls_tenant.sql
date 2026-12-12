-- Achado de segurança (auditoria desta sessão, medida ao vivo em produção):
-- public.premiacoes_auditoria é a trilha de auditoria de premiações (quem
-- mudou campanha/pagamento, quando e de quanto). A única policy da tabela era
--
--   "Usuários autenticados podem ver auditoria de premiações"
--   FOR SELECT TO public USING (auth.uid() IS NOT NULL)
--
-- ou seja: QUALQUER usuário logado — de qualquer empresa — lia a trilha
-- inteira, de TODAS as empresas. A tabela não tem coluna de tenant (é
-- polimórfica por entidade_tipo/entidade_id) e `anon` estava com ALL
-- (INSERT/UPDATE/DELETE inclusive): qualquer chamada sem login conseguia
-- forjar ou apagar eventos de auditoria (integridade da trilha = zero).
-- Medido em produção: 11 eventos reais, 2 empresas.
--
-- Correção, mesmo padrão do resto do sistema (pertence_a_empresa):
--   1. REVOKE de anon; authenticated fica só com SELECT (a trilha é gravada
--      pelo trigger SECURITY DEFINER processar_auditoria_premiacao()).
--   2. Policy SELECT escopada por tenant via EXISTS na tabela polimórfica:
--      premiacoes_pagamentos -> campanha -> empresa_id,
--      premiacoes_campanhas -> empresa_id, e
--      premiacoes_regras -> campanha -> empresa_id.
--   3. Remove também o FOR ALL que authenticated ainda tem por herança do
--      grant genérico do schema, se existir.
--
-- Fail-closed: se a tabela não existir mais (renomeada/removida), a migration
-- aborta em vez de passar silenciosamente.
-- Rollback:
--   DROP POLICY IF EXISTS premiacoes_auditoria_tenant_select ON public.premiacoes_auditoria;
--   GRANT ALL ON public.premiacoes_auditoria TO anon;

BEGIN;

DO $$
BEGIN
  IF to_regclass('public.premiacoes_auditoria') IS NULL THEN
    RAISE EXCEPTION 'premiacoes_auditoria ausente: migration 20261212010000 não pode ser aplicada';
  END IF;
END $$;

REVOKE ALL ON TABLE "public"."premiacoes_auditoria" FROM "anon";
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON TABLE "public"."premiacoes_auditoria" FROM "authenticated";
GRANT SELECT ON TABLE "public"."premiacoes_auditoria" TO "authenticated";

DROP POLICY IF EXISTS "Usuários autenticados podem ver auditoria de premiações"
  ON "public"."premiacoes_auditoria";
DROP POLICY IF EXISTS "premiacoes_auditoria_tenant_select"
  ON "public"."premiacoes_auditoria";
DROP POLICY IF EXISTS "premiacoes_auditoria_sem_escrita"
  ON "public"."premiacoes_auditoria";

CREATE POLICY "premiacoes_auditoria_tenant_select"
  ON "public"."premiacoes_auditoria"
  FOR SELECT TO "authenticated"
  USING (
    (entidade_tipo IN ('pagamento', 'pagamentos', 'premiacoes_pagamentos')
      AND EXISTS (
        SELECT 1 FROM "public"."premiacoes_pagamentos" p
          JOIN "public"."premiacoes_campanhas" c ON c.id = p.campanha_id
         WHERE p.id = premiacoes_auditoria.entidade_id
           AND "public"."pertence_a_empresa"(c.empresa_id)))
    OR (entidade_tipo IN ('campanha', 'campanhas', 'premiacoes_campanhas')
      AND EXISTS (
        SELECT 1 FROM "public"."premiacoes_campanhas" c
         WHERE c.id = premiacoes_auditoria.entidade_id
           AND "public"."pertence_a_empresa"(c.empresa_id)))
    OR (entidade_tipo IN ('regra', 'regras', 'premiacoes_regras')
      AND EXISTS (
        SELECT 1 FROM "public"."premiacoes_regras" r
          JOIN "public"."premiacoes_campanhas" c ON c.id = r.campanha_id
         WHERE r.id = premiacoes_auditoria.entidade_id
           AND "public"."pertence_a_empresa"(c.empresa_id)))
  );

COMMIT;
