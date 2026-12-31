-- Encerra o USO do residuo do Bitrix24, mas NAO apaga nada (RB-206, etapa final).
--
-- REGRA DO DONO (30/12/2026, aplicada depois da revisao desta PR): nunca apagar
-- tabela nem coluna, mesmo vazia. A versao anterior deste arquivo derrubava
-- `bitrix24_config`, `bitrix24_sync_logs` (e a sequence) e as 3 colunas
-- `bitrix_*` de `colaboradores`. Agora o objeto fica no banco e o que muda e o
-- USO: a edge `sincronizar-bitrix` continua respondendo 410
-- `INTEGRACAO_DESCONTINUADA`, a linha de retencao do log vira no-op e a view de
-- PII para de projetar as 3 colunas mortas.
--
-- O QUE JA FOI FEITO ANTES: colaboradores sao cadastrados em `/colaboradores`,
-- `/cargos`, `/departamentos` e importados por `/importacao`. O sinonimo
-- `integracao` segue respondendo a chamadores antigos.
-- MEDIDO (canonico `frjbfeamybqsejlvmqbl`, `canonical-sql-diag.yml`, read-only,
-- 22/12/2026 -- ver docs/bitrix24/INVENTARIO-SUBSTITUICAO.md):
--   bitrix24_config                  -> 0 linhas
--   bitrix24_sync_logs               -> 0 linhas
--   colaboradores.bitrix_id          -> 0 de 16 preenchidos
--   colaboradores.bitrix_sync_status -> 0 de 16 preenchidos
--   colaboradores.bitrix_ultima_sync -> 0 de 16 preenchidos
--   funcoes, cron e chamadores com `bitrix` -> 0
--
-- O QUE ESTA MIGRATION FAZ, NESTA ORDEM:
--   1. `config_retencao` deixa de varrer `bitrix24_sync_logs`: `ativo = false`
--      e `legal_hold = true` (nenhuma purga volta a tocar a tabela, nem se
--      alguem reativar sem ler). A linha NAO e apagada: `dias` continua com o
--      valor original e o CHECK `dias >= 1` segue valido. O sidecar da
--      20261207105000 (assercao 5) exige que toda tabela citada exista -- e
--      ela continua existindo.
--   2. Comenta as tabelas, a sequence e as 3 colunas do Bitrix24 marcando o
--      objeto como morto (quem abrir o banco em 2027 nao recria por engano nem
--      "conserta" os dados).
--   3. NAO mexe na view `v_colaboradores_pii_projetada`: ela continua
--      projetando as 3 colunas `bitrix_*`. Regra do dono: nada se retira do
--      contrato de leitura, mesmo sem uso; o que muda e so o uso.
--
-- NAO MEXE em `timeman_ultima_sync`/`timeman_ultimo_status`: apesar do nome,
-- sao residuo do modulo de ponto do Bitrix24 e NAO estao no inventario RB-206;
-- sai numa etapa propria depois de decisao sobre o ponto.
--
-- IDEMPOTENTE: cada passo e condicional ou reescreve o mesmo estado, entao
-- rodar duas vezes nao muda nada e o `canonical-migrations.yml` pode reaplicar
-- o lote inteiro depois de um merge.


-- ---------------------------------------------------------------------------
-- 1. Retencao: a tabela do log fica no banco, mas sai da varredura
-- ---------------------------------------------------------------------------
DO $rm$
BEGIN
  -- `config_retencao` existe desde a 20260724130000; a guarda por to_regclass
  -- cobre ambiente que nunca aplicou aquela etapa.
  IF to_regclass('public.config_retencao') IS NOT NULL THEN
    UPDATE public.config_retencao
       SET ativo = false,
           legal_hold = true
     WHERE tabela = 'bitrix24_sync_logs';
  END IF;
END
$rm$;


-- ---------------------------------------------------------------------------
-- 2. Catalogo: marcar o residuo como morto, sem remover
-- ---------------------------------------------------------------------------
DO $rm$
BEGIN
  IF to_regclass('public.bitrix24_config') IS NOT NULL THEN
    COMMENT ON TABLE public.bitrix24_config IS
      'RESIDUO MORTO desde 20261223120000 (RB-206): integracao Bitrix24 descontinuada. '
      'Preservada por regra do dono (nao apagar tabela nem coluna). Nenhum codigo '
      'le ou escreve; a edge sincronizar-bitrix responde 410.';
  END IF;
  IF to_regclass('public.bitrix24_sync_logs') IS NOT NULL THEN
    COMMENT ON TABLE public.bitrix24_sync_logs IS
      'RESIDUO MORTO desde 20261223120000 (RB-206): trilha da integracao Bitrix24 '
      'descontinuada. Append-only preservado, sem novas gravacoes e fora da varredura '
      'de retencao (config_retencao.ativo = false).';
  END IF;
  -- A sequencia pertence a dono diferente do executor da migration: comentar
  -- exigiria ser dono dela. A marca fica registrada aqui no repositorio.
  IF EXISTS (SELECT 1 FROM pg_attribute
              WHERE attrelid = 'public.colaboradores'::regclass
                AND attname = 'bitrix_id' AND NOT attisdropped) THEN
    COMMENT ON COLUMN public.colaboradores.bitrix_id IS
      'RESIDUO MORTO desde 20261223120000 (RB-206): vinculo com o Bitrix24 descontinuado. '
      'Preservada por regra do dono; sem uso desde 20261223120000 (RB-206).';
    COMMENT ON COLUMN public.colaboradores.bitrix_sync_status IS
      'RESIDUO MORTO desde 20261223120000 (RB-206): status do sync do Bitrix24 descontinuado. '
      'Preservada por regra do dono; sem uso desde 20261223120000 (RB-206).';
    COMMENT ON COLUMN public.colaboradores.bitrix_ultima_sync IS
      'RESIDUO MORTO desde 20261223120000 (RB-206): data do ultimo sync do Bitrix24 '
      'descontinuado. Preservada por regra do dono; sem uso desde 20261223120000 (RB-206).';
  END IF;
END
$rm$;


-- ---------------------------------------------------------------------------
-- 3. View de PII: NAO muda.
-- Regra do dono: nada se retira, nem coluna sem uso. `v_colaboradores_pii_projetada`
-- continua projetando bitrix_id, bitrix_sync_status e bitrix_ultima_sync. O que
-- muda e so o uso: nenhuma tela, RPC ou rotina le mais essas colunas.

-- Comentario da tabela: registra no catalogo que o residuo ficou parado, para
-- quem abrir o banco em 2027 nao reativar nem apagar por engano.
COMMENT ON TABLE public.colaboradores IS
  'Origem dos colaboradores: cadastro direto no DP (RB-206). As colunas bitrix_* e as tabelas bitrix24_* ficaram como residuo morto (preservadas por regra do dono, sem uso) desde 20261223120000.';
