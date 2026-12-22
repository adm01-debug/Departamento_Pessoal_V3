-- ============================================================
-- Etapa 234 (TR-16 / QA-048): fecha a retencao LGPD que nunca foi criada.
--
-- 20260724130000_p3_065_lgpd_retencao_purge.sql esta REGISTRADA em
-- supabase_migrations.schema_migrations (executed_at 2026-10-18) mas saiu do
-- lote canonico — suas tabelas e funcao NAO existem em producao:
--   config_retencao   -> ausente
--   lgpd_purge_log    -> ausente
--   purge_old_records -> ausente
--   run_lgpd_purge    -> existe, mas le public.lgpd_retencao_logs (outra politica)
-- Efeito: limpeza/index.ts:142 chama run_lgpd_purge e engole o erro; o
-- painel le lgpd_retencao_logs. Nenhum dado passou por expurgo da P3-065.
--
-- Este arquivo e o conteudo de 20260724130000 corrigido, para rodar por cima
-- do estado real (que nao tem nenhum dos objetos). Idempotente:
-- IF NOT EXISTS, ON CONFLICT DO NOTHING e CREATE OR REPLACE.
--
-- Correcao de TR-16: o DELETE usava EXECUTE ... INTO v_deleted. O Postgres
-- rejeita isso com "INTO used with a command that cannot return data" — o
-- expurgo nunca apagava nada. A contagem agora vem de
-- GET DIAGNOSTICS v_deleted = ROW_COUNT.
--
-- Correcao de QA-048: p_dias explicito pulava a lista branca de
-- config_retencao e liberava DELETE em QUALQUER tabela. A configuracao ativa
-- agora e exigida SEMPRE; p_dias/p_batch_size so sobrescrevem os valores.
--
-- Reversao: nao ha estado anterior a restaurar (os objetos nao existiam).
-- Para desfazer, DROP FUNCTION public.purge_old_records(...) e
-- DROP TABLE public.lgpd_purge_log, public.config_retencao.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.config_retencao (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tabela      TEXT NOT NULL UNIQUE,
  dias        INTEGER NOT NULL DEFAULT 365,
  ativo       BOOLEAN NOT NULL DEFAULT true,
  legal_hold  BOOLEAN NOT NULL DEFAULT false,
  batch_size  INTEGER NOT NULL DEFAULT 10000,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT config_retencao_dias_positivo CHECK (dias >= 1),
  CONSTRAINT config_retencao_batch_positivo CHECK (batch_size BETWEEN 100 AND 100000)
);

-- `tabela TEXT NOT NULL UNIQUE` (linha 34) ja cria config_retencao_tabela_key no
-- mesmo btree (tabela), sem predicado. Um indice comum com chave identica seria
-- duplicata pura -- o sidecar da 20261210020000_drop_indices_duplicados_de_unique
-- reprova o lote inteiro por causa dela (medido na replica PG16 em 12/12/2026).

INSERT INTO public.config_retencao (tabela, dias, ativo, batch_size)
VALUES
  ('audit_log',          730, true, 10000),
  ('auditoria',          730, true, 10000),
  ('auditoria_logs',     730, true, 10000),
  ('login_attempts',      30, true,  5000),
  ('query_telemetry',     90, true, 10000),
  ('ponto_auditoria',    365, true,  5000),
  ('provisao_auditoria', 365, true,  5000),
  ('lgpd_fila_limpeza',   60, true,  2000)
ON CONFLICT (tabela) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.lgpd_purge_log (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tabela           TEXT NOT NULL,
  executed_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  records_deleted  BIGINT NOT NULL DEFAULT 0,
  batch_count      INTEGER NOT NULL DEFAULT 0,
  cursor_date      TIMESTAMPTZ,
  error_message    TEXT,
  status           TEXT NOT NULL DEFAULT 'success'
    CONSTRAINT lgpd_purge_log_status_check CHECK (status IN ('success', 'partial', 'error'))
);

CREATE INDEX IF NOT EXISTS idx_purge_log_tabela
  ON public.lgpd_purge_log (tabela, executed_at DESC);

ALTER TABLE public.config_retencao ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lgpd_purge_log  ENABLE ROW LEVEL SECURITY;

-- audit-migration-style: allow-silent-drop substituicao idempotente - a policy e recriada logo abaixo no estado final
DROP POLICY IF EXISTS config_retencao_empresa_leitura ON public.config_retencao;
CREATE POLICY config_retencao_empresa_leitura ON public.config_retencao
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role)
      OR public.has_role(auth.uid(), 'rh'::public.app_role));

-- audit-migration-style: allow-silent-drop substituicao idempotente - a policy e recriada logo abaixo no estado final
DROP POLICY IF EXISTS lgpd_purge_log_empresa_leitura ON public.lgpd_purge_log;
CREATE POLICY lgpd_purge_log_empresa_leitura ON public.lgpd_purge_log
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role)
      OR public.has_role(auth.uid(), 'rh'::public.app_role));

REVOKE ALL ON public.config_retencao FROM anon;
REVOKE ALL ON public.lgpd_purge_log  FROM anon;
GRANT SELECT ON public.config_retencao TO authenticated;
GRANT SELECT ON public.lgpd_purge_log  TO authenticated;
GRANT ALL ON public.config_retencao TO service_role;
GRANT ALL ON public.lgpd_purge_log  TO service_role;

CREATE OR REPLACE FUNCTION public.purge_old_records(
  p_tabela      TEXT,
  p_dias        INTEGER DEFAULT NULL,
  p_batch_size  INTEGER DEFAULT NULL,
  p_dry_run     BOOLEAN DEFAULT false
)
RETURNS TABLE(deleted_count BIGINT, batch_count INTEGER, cutoff_date TIMESTAMPTZ, dry_run BOOLEAN)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $body$
DECLARE
  v_dias      INTEGER;
  v_batch     INTEGER;
  v_cutoff    TIMESTAMPTZ;
  v_total     BIGINT := 0;
  v_batches   INTEGER := 0;
  v_deleted   INTEGER;
  v_cfg_dias  INTEGER;
  v_cfg_batch INTEGER;
BEGIN

    SELECT dias, batch_size INTO v_cfg_dias, v_cfg_batch
    FROM public.config_retencao
    WHERE tabela = p_tabela AND ativo = true AND legal_hold = false;

    IF NOT FOUND THEN
      RAISE NOTICE 'Tabela % sem retencao ativa ou em hold legal.', p_tabela;
      RETURN QUERY SELECT BIGINT '0', 0, NULL::TIMESTAMPTZ, p_dry_run;
      RETURN;
    END IF;

    v_dias   := COALESCE(p_dias, v_cfg_dias);
    v_batch  := COALESCE(p_batch_size, v_cfg_batch, 10000);
    v_cutoff := NOW() - (v_dias || ' days')::INTERVAL;

    RAISE NOTICE 'Purge: % | dias=% | batch=% | cutoff=% | dry_run=%',
      p_tabela, v_dias, v_batch, v_cutoff, p_dry_run;

    <<batch_loop>>
    LOOP
      IF p_dry_run THEN
        EXECUTE format('SELECT COUNT(*) FROM %I WHERE created_at < %L',
          p_tabela, v_cutoff)
          INTO v_deleted;
        v_total := v_total + v_deleted;
        EXIT batch_loop;
      END IF;

      EXECUTE format(
        'DELETE FROM %I WHERE ctid IN ('
        '  SELECT ctid FROM %I WHERE created_at < %L LIMIT %s'
        ')',
        p_tabela, p_tabela, v_cutoff, v_batch
      );
      GET DIAGNOSTICS v_deleted = ROW_COUNT;

      EXIT batch_loop WHEN v_deleted = 0;
      v_total   := v_total + v_deleted;
      v_batches := v_batches + 1;

      IF v_batches % 10 = 0 THEN
        RAISE NOTICE '  batch %: deletadas % (total: %)', v_batches, v_deleted, v_total;
      END IF;
    END LOOP batch_loop;

    RETURN QUERY SELECT v_total, v_batches, v_cutoff, p_dry_run;
END;
$body$;

REVOKE ALL ON FUNCTION public.purge_old_records(text, integer, integer, boolean)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_old_records(text, integer, integer, boolean)
  TO service_role;

COMMENT ON FUNCTION public.purge_old_records IS
  'P3-065/TR-16: purge em batches. Exige config_retencao ativa SEMPRE (QA-048). SECURITY DEFINER, so service_role.';
COMMENT ON TABLE public.config_retencao IS
  'P3-065: politica de retencao por tabela. legal_hold=true bloqueia purge.';
COMMENT ON TABLE public.lgpd_purge_log IS
  'P3-065: log de execucao do purge LGPD. Retido por 60 dias.';
