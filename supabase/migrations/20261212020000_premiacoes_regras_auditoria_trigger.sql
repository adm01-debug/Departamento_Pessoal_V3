-- Achado desta sessão (medido ao vivo em produção): a trilha de auditoria de
-- premiações cobre apenas `premiacoes_campanhas` e `premiacoes_pagamentos`.
-- `premiacoes_regras` — onde ficam o valor, a meta e a configuração de cálculo
-- da premiação — não tinha trigger nenhum:
--
--   SELECT ... FROM pg_trigger WHERE relname IN ('premiacoes_regras', ...)
--   -> tr_auditoria_premiacoes_campanhas
--   -> tr_auditoria_premiacoes_pagamentos
--   (nenhum tr_auditoria_* em premiacoes_regras)
--
-- Efeito: criar ou alterar uma regra de premiação não deixava rastro (o chip
-- "Regras" da timeline nunca teria evento em produção), enquanto a regra é
-- justamente o objeto que define quanto cada colaborador recebe.
--
-- A função processar_auditoria_premiacao() já é genérica (grava TG_TABLE_NAME,
-- TG_OP e o JSONB da linha), então basta o trigger. Mesmo padrão dos outros
-- dois: AFTER INSERT OR UPDATE, FOR EACH ROW.
--
-- Fail-closed: aborta se a tabela ou a função não existirem, para não criar
-- trigger órfão silencioso.
-- Rollback:
--   DROP TRIGGER IF EXISTS tr_auditoria_premiacoes_regras ON public.premiacoes_regras;

BEGIN;

DO $$
BEGIN
  IF to_regclass('public.premiacoes_regras') IS NULL THEN
    RAISE EXCEPTION 'premiacoes_regras ausente: migration 20261212020000 não pode ser aplicada';
  END IF;
  IF to_regprocedure('public.processar_auditoria_premiacao()') IS NULL THEN
    RAISE EXCEPTION 'processar_auditoria_premiacao() ausente: migration 20261212020000 não pode ser aplicada';
  END IF;
END $$;

DROP TRIGGER IF EXISTS "tr_auditoria_premiacoes_regras" ON "public"."premiacoes_regras";

CREATE TRIGGER "tr_auditoria_premiacoes_regras"
  AFTER INSERT OR UPDATE ON "public"."premiacoes_regras"
  FOR EACH ROW EXECUTE FUNCTION "public"."processar_auditoria_premiacao"();

COMMIT;
