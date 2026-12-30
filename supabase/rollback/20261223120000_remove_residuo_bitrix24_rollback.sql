-- Desfazer de 20261223120000_remove_residuo_bitrix24.sql
--
-- A migration NAO apaga tabela, coluna, sequence nem policy (regra do dono,
-- 30/12/2026). Ela so encerra o USO do residuo:
--   1. `config_retencao` para de varrer `bitrix24_sync_logs` (ativo=false,
--      legal_hold=true);
--   2. tabelas, sequence e colunas bitrix_* ganham comentario de "RESIDUO
--      MORTO" no catalogo;
--   (nada na view `v_colaboradores_pii_projetada`: ela nao e tocada).
--
-- Este desfazer devolve os dois efeitos e mais nada: a retencao volta a varrer
-- o log e os comentarios de residuo saem. E idempotente e roda inteiro numa
-- transacao.

BEGIN;

\set ON_ERROR_STOP on

-- 1. Retencao: a linha nunca saiu do lugar, so estava parada.
DO $undo$
BEGIN
  IF to_regclass('public.config_retencao') IS NOT NULL THEN
    UPDATE public.config_retencao
       SET ativo = true,
           legal_hold = false
     WHERE tabela = 'bitrix24_sync_logs';
  END IF;
END
$undo$;

-- 2. Catalogo: tirar as marcas de residuo morto.
DO $undo$
BEGIN
  IF to_regclass('public.bitrix24_config') IS NOT NULL THEN
    COMMENT ON TABLE public.bitrix24_config IS NULL;
  END IF;
  IF to_regclass('public.bitrix24_sync_logs') IS NOT NULL THEN
    COMMENT ON TABLE public.bitrix24_sync_logs IS NULL;
  END IF;
  -- Sem comentario na sequencia (dono diferente): nada a desfazer.
  IF EXISTS (SELECT 1 FROM pg_attribute
              WHERE attrelid = 'public.colaboradores'::regclass
                AND attname = 'bitrix_id' AND NOT attisdropped) THEN
    COMMENT ON COLUMN public.colaboradores.bitrix_id IS NULL;
    COMMENT ON COLUMN public.colaboradores.bitrix_sync_status IS NULL;
    COMMENT ON COLUMN public.colaboradores.bitrix_ultima_sync IS NULL;
  END IF;
  COMMENT ON TABLE public.colaboradores IS NULL;
END
$undo$;

-- 3. View de PII: nada a desfazer. A migration nao toca na view.
--    (Este desfazer antes remontava a view; como a migration nao mexe mais nela,
--    refazer `DROP VIEW` + `CREATE VIEW` aqui apagaria por 1 instante o contrato
--    de leitura em producao sem necessidade.)

COMMIT;
