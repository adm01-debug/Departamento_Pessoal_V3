-- Remove o residuo estrutural do Bitrix24 (RB-206, etapa final da substituicao).
--
-- O QUE JA FOI FEITO ANTES: a edge `sincronizar-bitrix` responde 410
-- `INTEGRACAO_DESCONTINUADA` desde o corte do RB-206; colaboradores sao
-- cadastrados em `/colaboradores`, `/cargos`, `/departamentos` e importados por
-- `/importacao`. O sinônimo `integracao` segue respondendo a chamadores antigos.
-- MEDIDO (canonico `frjbfeamybqsejlvmqbl`, `canonical-sql-diag.yml`, read-only,
-- 22/12/2026 -- ver docs/bitrix24/INVENTARIO-SUBSTITUICAO.md):
--   bitrix24_config                  -> 0 linhas
--   bitrix24_sync_logs               -> 0 linhas
--   colaboradores.bitrix_id          -> 0 de 16 preenchidos
--   colaboradores.bitrix_sync_status -> 0 de 16 preenchidos
--   colaboradores.bitrix_ultima_sync -> 0 de 16 preenchidos
--   funcoes, cron e chamadores com `bitrix` -> 0
-- Nao ha dado a migrar: as tabelas e as colunas estao vazias e nunca foram
-- escritas por caminho ativo (o log e append-only por dois gatilhos e nenhum
-- codigo faz INSERT nele).
--
-- O QUE ESTA MIGRATION FAZ, NESTA ORDEM:
--   1. apaga a linha de retencao `bitrix24_sync_logs` em `config_retencao`
--      (criada pela 20261207105000). O sidecar daquela migration exige que toda
--      tabela acionada em `config_retencao` EXISTA (assercao 5); deixar a linha
--      e dropar a tabela reprovaria o gate canonico.
--   2. `DROP TABLE public.bitrix24_sync_logs` (arrasta os 2 gatilhos
--      `trg_bitrix24_sync_logs_no_*`, a pkey, as 3 policies e os grants).
--   3. `DROP TABLE public.bitrix24_config` (arrasta a pkey, a policy e os grants).
--   4. recria `public.v_colaboradores_pii_projetada` SEM as 3 colunas
--      `bitrix_*`: a view projeta coluna a coluna a partir de `colaboradores`, e
--      DROP COLUMN em tabela com view dependente falha. Nenhum chamador no
--      `src/` le `bitrix_*` pela view (`grep -rn 'bitrix_' src/` = so
--      `tableColumns.ts`), entao o contrato do front nao muda.
--   5. `ALTER TABLE public.colaboradores DROP COLUMN bitrix_id,
--      bitrix_sync_status, bitrix_ultima_sync` (RESTRICT, nao CASCADE: se
--      sobrou dependencia, o gate reprova em vez de derrubar objeto em silencio).
--
-- NAO REMOVE `timeman_ultima_sync`/`timeman_ultimo_status`: apesar do nome,
-- sao residuo do modulo de ponto do Bitrix24 e NAO estao no inventario RB-206;
-- sai numa etapa propria depois de decisao sobre o ponto.
--
-- IDEMPOTENTE: cada passo e condicional, entao rodar duas vezes nao muda nada e
-- o `canonical-migrations.yml` pode reaplicar o lote inteiro depois de um merge.
--
-- REVERSIVEL PELO DDDL ANTIGO: as definicoes originais estao em
-- `supabase/baseline/20260831_canonical/canonical_schema.sql` (linhas 11168-11219,
-- 18550-18556, 24547-24551, 28140-29764, 34599-34615) e a implementacao
-- historica em `supabase/functions/sincronizar-bitrix/_legado/`.


-- ---------------------------------------------------------------------------
-- 1. Retencao: apagar a linha que aponta para a tabela
-- ---------------------------------------------------------------------------
DO $rm$
BEGIN
  -- 1. Linha de retencao orfa. `config_retencao` existe desde a 20260724130000;
  --    a guarda por to_regclass cobre ambiente que nunca aplicou aquela etapa.
  IF to_regclass('public.config_retencao') IS NOT NULL THEN
    DELETE FROM public.config_retencao WHERE tabela = 'bitrix24_sync_logs';
  END IF;
END
$rm$;


-- ---------------------------------------------------------------------------
-- 2. Tabela de log de sincronismo (0 linhas)
-- ---------------------------------------------------------------------------
DO $rm$
BEGIN
  -- 2. Log de sincronismo. append-only: os 2 gatilhos saem junto com a tabela.
  IF to_regclass('public.bitrix24_sync_logs') IS NOT NULL THEN
    DROP TABLE public.bitrix24_sync_logs;
  END IF;
END
$rm$;


-- ---------------------------------------------------------------------------
-- 3. Tabela de configuracao (0 linhas)
-- ---------------------------------------------------------------------------
DO $rm$
BEGIN
  -- 3. Configuracao do sincronismo (webhook_url, agenda, flags de sync).
  IF to_regclass('public.bitrix24_config') IS NOT NULL THEN
    DROP TABLE public.bitrix24_config;
    IF to_regclass('public.bitrix24_config_id_seq') IS NOT NULL THEN
      EXECUTE 'DROP SEQUENCE public.bitrix24_config_id_seq';
    END IF;
  END IF;
END
$rm$;


-- ---------------------------------------------------------------------------
-- 4. View de PII: recriar sem as colunas do Bitrix24
-- ---------------------------------------------------------------------------
DO $rm$
BEGIN
  -- 4. A view precisa ser recriada sem as 3 colunas antes do DROP COLUMN.
  IF EXISTS (SELECT 1 FROM information_schema.columns
              WHERE table_schema = 'public' AND table_name = 'colaboradores'
                AND column_name = 'bitrix_id')
     AND to_regclass('public.v_colaboradores_pii_projetada') IS NOT NULL THEN
    EXECUTE $view$
      CREATE OR REPLACE VIEW public.v_colaboradores_pii_projetada
      WITH (security_invoker = true, security_barrier = true)
      AS
      SELECT c."id" AS id, c."empresa_id" AS empresa_id, c."user_id" AS user_id, c."nome_completo" AS nome_completo, c."cargo" AS cargo, c."cargo_id" AS cargo_id, c."departamento" AS departamento, c."status" AS status, c."data_admissao" AS data_admissao, c."data_desligamento" AS data_desligamento, c."matricula" AS matricula, c."cpf" AS cpf, c."cpf_hash" AS cpf_hash, c."cpf_last4" AS cpf_last4, c."pis_pasep" AS pis_pasep, c."rg" AS rg, c."rg_orgao_emissor" AS rg_orgao_emissor, c."rg_uf" AS rg_uf, c."rg_data_emissao" AS rg_data_emissao, c."rg_data_validade" AS rg_data_validade, c."ctps_numero" AS ctps_numero, c."ctps_serie" AS ctps_serie, c."ctps_uf" AS ctps_uf, c."ctps_data_emissao" AS ctps_data_emissao, c."titulo_eleitor" AS titulo_eleitor, c."titulo_eleitor_uf" AS titulo_eleitor_uf, c."titulo_eleitor_zona" AS titulo_eleitor_zona
      FROM public.colaboradores c;
    $view$;
  END IF;
END
$rm$;


-- ---------------------------------------------------------------------------
-- 5. Tabela colaboradores: remover as 3 colunas de vinculo
-- ---------------------------------------------------------------------------
DO $rm$
BEGIN
  -- 5. Colunas de vinculo: 0 de 16 preenchidas. RESTRICT de proposito.
  IF EXISTS (SELECT 1 FROM information_schema.columns
              WHERE table_schema = 'public' AND table_name = 'colaboradores'
                AND column_name = 'bitrix_id') THEN
    ALTER TABLE public.colaboradores
      DROP COLUMN bitrix_id,
      DROP COLUMN bitrix_sync_status,
      DROP COLUMN bitrix_ultima_sync;
  END IF;
END
$rm$;


-- Comentario da tabela: registra no catalogo por que o objeto sumiu, para
-- quem abrir o banco em 2027 nao recriar por engano.
COMMENT ON TABLE public.colaboradores IS
  'Origem dos colaboradores: cadastro direto no DP (RB-206). As colunas bitrix_* e as tabelas bitrix24_* foram removidas em 20261223120000.';
