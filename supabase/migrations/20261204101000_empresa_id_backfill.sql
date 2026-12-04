-- Etapa 148 do QA (DB-02): preencher o empresa_id que hoje deixa linha invisivel na RLS.
--
-- Levantamento da etapa 147 (catalogo, 04/12/2026): das 112 tabelas base com
-- empresa_id nullable, apenas 10 tem linha orfa de verdade, e so 4 sao dado de
-- negocio filtrado por empresa na RLS. Total: 18 linhas.
--
-- Esta migration trata APENAS o que tem derivacao inequivoca: a linha tem
-- colaborador_id e o colaborador existe com empresa_id preenchido. Nada e
-- adivinhado por heuristica.
--
-- NAO tratado aqui, por depender de decisao do dono (QA-148):
--   rubricas_folha (13) — sem colaborador_id; nao sao duplicatas, sao as unicas
--     rubricas com esses codigos (1000..1003, 5000, 5001, 5005). Apagar apagaria
--     o produto; atribui-las a uma empresa mudaria o catalogo de todas.
--   times (2) e departamentos (1) — registros de teste, nomes literais
--     ('Time Alpha Teste', 'Time Beta Teste', 'Teste Devin QA'). Remocao e
--     delecao de dado (regra 8).
--   audit_log, audit_log_unified, auditoria_logs, query_telemetry, logs_sistema,
--   backup_logs — NULL ali e esperado (evento de sistema, sem tenant).
--
-- Reverter: os ids afetados ficam registrados em public.qa148_backfill_log antes
-- do UPDATE, e a reversao e o UPDATE de volta por esse log.

CREATE TABLE IF NOT EXISTS public.qa148_backfill_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tabela text NOT NULL,
  registro_id uuid NOT NULL,
  empresa_id_novo uuid NOT NULL,
  aplicado_em timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.qa148_backfill_log IS
  'QA 148: trilha de reversao do backfill de empresa_id. Nao usar para outro fim.';

REVOKE ALL ON public.qa148_backfill_log FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.qa148_backfill_log TO service_role;
ALTER TABLE public.qa148_backfill_log ENABLE ROW LEVEL SECURITY;

DO $backfill$
DECLARE
  _n int;
BEGIN
  INSERT INTO public.qa148_backfill_log (tabela, registro_id, empresa_id_novo)
  SELECT 'afastamentos', a.id, c.empresa_id
    FROM public.afastamentos a
    JOIN public.colaboradores c ON c.id = a.colaborador_id
   WHERE a.empresa_id IS NULL
     AND c.empresa_id IS NOT NULL;

  UPDATE public.afastamentos a
     SET empresa_id = c.empresa_id
    FROM public.colaboradores c
   WHERE c.id = a.colaborador_id
     AND a.empresa_id IS NULL
     AND c.empresa_id IS NOT NULL;
  GET DIAGNOSTICS _n = ROW_COUNT;
  RAISE NOTICE 'QA-148: afastamentos com empresa_id preenchido: %', _n;
END
$backfill$;
