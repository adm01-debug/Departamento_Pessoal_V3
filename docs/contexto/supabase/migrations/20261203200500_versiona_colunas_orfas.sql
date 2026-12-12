-- Migration: versiona as 37 colunas órfãs de 13 tabelas do DP
--
-- PROBLEMA: estas colunas existem no banco canônico mas NENHUMA migration do
-- repositório as cria. Consequência medida: três migrations do repo abortam em
-- banco virgem justamente por falta delas —
--   - 20261203210700_treinamento_certificados_rls_por_empresa.sql:95 usa
--     `empresa_id` nas 4 policies de treinamento_certificados;
--   - 20261203330000_colaboradores_projecao_pii_por_papel.sql:40-61 projeta
--     certificado_reservista, cnh_numero, naturalidade_cidade, rg_data_emissao,
--     rg_orgao_emissor, titulo_secao e titulo_zona de colaboradores;
--   - 20261207130100_colaborador_eventos_e_leitura.sql depende da mesma cadeia.
-- Por isso a versão 20261203200500: depois de 20261203200000 e antes das três.
--
-- EVIDÊNCIA DO TIPO: levantado read-only no canônico frjbfeamybqsejlvmqbl em
-- 09/12/2026 (information_schema.columns) e conferido contra
-- src/integrations/supabase/types.ts e src/schemas/tableColumns.ts. Cada tipo,
-- cada DEFAULT e cada NOT NULL abaixo é o valor medido, não o presumido.
--
-- ADITIVA E IDEMPOTENTE: só ADD COLUMN IF NOT EXISTS. No canônico de hoje é
-- NO-OP integral (as 37 já existem com estes tipos); o ganho é banco novo,
-- preview e DR passarem a nascer com o mesmo formato. Nenhum DROP, nenhum seed
-- de negócio, nenhum UPDATE que altere dado real.
--
-- FORA DO ESCOPO, com motivo:
--
-- (a) medidas_ciencia_tokens.token — DELIBERADAMENTE NÃO VERSIONADA. A coluna
--     é criada E derrubada pela própria 20260728205814 (linha 9 no CREATE
--     TABLE, linha 35 `DROP COLUMN token`), que trocou o token em texto claro
--     pelo `token_hash` SHA-256 e revogou o acesso de `anon`. Como
--     20261203200500 roda DEPOIS dela, um `ADD COLUMN token` aqui reporia em
--     todo banco novo exatamente a coluna que aquele hardening removeu.
--     Medido no canônico em 09/12/2026: `token` existe (text NOT NULL) e
--     `token_hash` NÃO existe, embora a versão 20260728205814 esteja no ledger
--     (count = 1) — o ledger registra a migration, o banco não tem o efeito
--     dela (AGENTS.md §5: "Ledger não prova DDL"). O conserto desse drift é
--     reaplicar 20260728205814 no canônico, não versionar o token em claro.
--     Nenhuma das três migrations que abortam usa esta coluna.
--
-- (b) As FKs de treinamento_certificados.empresa_id, afastamentos.created_by e
--     banco_horas.created_by — NÃO criadas. Medido em pg_constraint: o canônico
--     não tem FK nenhuma nessas três colunas. Criá-las deixaria o banco novo
--     MAIS restrito que o canônico, o oposto de versionar o que existe, e seria
--     DDL de restrição em produção fora do que esta migration se propõe
--     (NO-OP). As duas FKs que o canônico TEM são reproduzidas na seção 3.

-- ============================================================
-- 0. Preflight fail-closed: alvo errado ou estado divergente aborta aqui,
--    antes de qualquer ALTER.
-- ============================================================
DO $preflight$
DECLARE
  v_tabela text;
BEGIN
  FOREACH v_tabela IN ARRAY ARRAY[
    'public.afastamentos',
    'public.auditoria',
    'public.banco_horas',
    'public.beneficios',
    'public.cargos',
    'public.colaboradores',
    'public.esocial_lotes',
    'public.integracao_logs',
    'public.medidas_disciplinares',
    'public.recibos_ferias',
    'public.sindicatos',
    'public.treinamento_certificados',
    'public.workflows_execucoes'
  ] LOOP
    IF to_regclass(v_tabela) IS NULL THEN
      RAISE EXCEPTION 'preflight: tabela % não existe — alvo errado', v_tabela;
    END IF;
  END LOOP;
END
$preflight$;

-- ============================================================
-- 1. As 35 colunas nullable ou com DEFAULT.
--    DEFAULT constante / now() não reescreve a tabela (fast default, PG11+).
-- ============================================================

-- afastamentos: descrição do CID digitada pelo RH ao lado do código `cid`
-- (varchar(10)), que já existe desde 004_beneficios_afastamentos.sql.
ALTER TABLE public.afastamentos
  ADD COLUMN IF NOT EXISTS cid_descricao varchar(255),
  ADD COLUMN IF NOT EXISTS created_by    uuid;

-- auditoria: as 3 colunas que v_audit_events_unified projeta. A asserção 13 do
-- sidecar de 20260912141000 já cobra `entidade`/`entidade_id`; aqui elas
-- finalmente nascem em banco novo.
ALTER TABLE public.auditoria
  ADD COLUMN IF NOT EXISTS descricao   text,
  ADD COLUMN IF NOT EXISTS entidade    text,
  ADD COLUMN IF NOT EXISTS entidade_id text;

ALTER TABLE public.banco_horas
  ADD COLUMN IF NOT EXISTS created_by        uuid,
  ADD COLUMN IF NOT EXISTS registro_ponto_id uuid;

-- beneficios: data_inicio/data_fim são `text` no canônico, NÃO `date`. Mantido
-- text para não quebrar o que já está gravado; converter é mudança de contrato,
-- não versionamento.
ALTER TABLE public.beneficios
  ADD COLUMN IF NOT EXISTS data_inicio text,
  ADD COLUMN IF NOT EXISTS data_fim    text,
  ADD COLUMN IF NOT EXISTS descricao   text,
  ADD COLUMN IF NOT EXISTS observacoes text,
  ADD COLUMN IF NOT EXISTS status      text        DEFAULT 'ativo',
  ADD COLUMN IF NOT EXISTS updated_at  timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.cargos
  ADD COLUMN IF NOT EXISTS departamento_id uuid;

-- colaboradores: as 7 colunas que 20261203330000 projeta na view por papel.
ALTER TABLE public.colaboradores
  ADD COLUMN IF NOT EXISTS certificado_reservista text,
  ADD COLUMN IF NOT EXISTS cnh_numero             text,
  ADD COLUMN IF NOT EXISTS naturalidade_cidade    text,
  ADD COLUMN IF NOT EXISTS rg_data_emissao        date,
  ADD COLUMN IF NOT EXISTS rg_orgao_emissor       text,
  ADD COLUMN IF NOT EXISTS titulo_secao           text,
  ADD COLUMN IF NOT EXISTS titulo_zona            text;

ALTER TABLE public.esocial_lotes
  ADD COLUMN IF NOT EXISTS ambiente   text        DEFAULT 'producao_restrita',
  ADD COLUMN IF NOT EXISTS eventos    jsonb       DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS progresso  integer     DEFAULT 0,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

-- integracao_logs: no repo a tabela é um toco de 3 colunas
-- (20251228192555866_integracao_logs.sql: id, created_at, updated_at); as 7
-- colunas de conteúdo nunca foram versionadas. `servico` e `operacao` são NOT
-- NULL no canônico e entram na seção 2.
ALTER TABLE public.integracao_logs
  ADD COLUMN IF NOT EXISTS status_code     integer,
  ADD COLUMN IF NOT EXISTS duracao_ms      integer,
  ADD COLUMN IF NOT EXISTS erro            text,
  ADD COLUMN IF NOT EXISTS payload_envio   jsonb,
  ADD COLUMN IF NOT EXISTS payload_retorno jsonb;

ALTER TABLE public.medidas_disciplinares
  ADD COLUMN IF NOT EXISTS data_inicio_efeito date;

ALTER TABLE public.recibos_ferias
  ADD COLUMN IF NOT EXISTS ativo boolean DEFAULT true;

ALTER TABLE public.sindicatos
  ADD COLUMN IF NOT EXISTS contribuicao_mensal numeric DEFAULT 0;

-- treinamento_certificados.empresa_id: sem ela as 4 policies de
-- 20261203210700 não compilam e a tabela fica sem recorte por empresa.
ALTER TABLE public.treinamento_certificados
  ADD COLUMN IF NOT EXISTS empresa_id uuid;

-- workflows_execucoes.etapa_atual (integer) é distinta de etapa_atual_id
-- (uuid, criada em 20260315212539:71), que é a que workflowService.ts usa.
ALTER TABLE public.workflows_execucoes
  ADD COLUMN IF NOT EXISTS etapa_atual integer DEFAULT 1;

-- ============================================================
-- 2. As 2 colunas NOT NULL sem DEFAULT.
--    ADD COLUMN ... NOT NULL direto, sem default, ABORTA em tabela que já tem
--    linhas (não há valor para as existentes). Por isso em três passos:
--    (2a) nasce nullable, (2b) backfill com um valor neutro e explícito,
--    (2c) SET NOT NULL só se não restar NULL — assim a migration nunca deixa a
--    coluna num estado que o sidecar aprove por engano.
--    O backfill usa 'desconhecido': marcador explícito de log sem procedência,
--    não um serviço/operação inventado. No canônico integracao_logs tem 0
--    linhas (medido em 09/12/2026), então ali o UPDATE não toca dado nenhum.
-- ============================================================

-- 2a.
ALTER TABLE public.integracao_logs
  ADD COLUMN IF NOT EXISTS servico  text,
  ADD COLUMN IF NOT EXISTS operacao text;

-- 2b.
UPDATE public.integracao_logs SET servico  = 'desconhecido' WHERE servico  IS NULL;
UPDATE public.integracao_logs SET operacao = 'desconhecido' WHERE operacao IS NULL;

-- 2c.
DO $notnull$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.integracao_logs WHERE servico IS NULL) THEN
    ALTER TABLE public.integracao_logs ALTER COLUMN servico SET NOT NULL;
  ELSE
    RAISE EXCEPTION 'integracao_logs.servico ainda tem NULL após o backfill — NOT NULL não aplicado';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.integracao_logs WHERE operacao IS NULL) THEN
    ALTER TABLE public.integracao_logs ALTER COLUMN operacao SET NOT NULL;
  ELSE
    RAISE EXCEPTION 'integracao_logs.operacao ainda tem NULL após o backfill — NOT NULL não aplicado';
  END IF;
END
$notnull$;

-- ============================================================
-- 3. As 2 FKs que o canônico tem nestas colunas, reproduzidas com o MESMO nome
--    e o MESMO ON DELETE (medido em pg_constraint, confdeltype = 'a' =
--    NO ACTION nas duas). Cada uma dentro de um bloco DO que só cria se: a
--    tabela referenciada existir, a constraint ainda não existir e não houver
--    linha órfã — ALTER TABLE cru abortaria a migration inteira em qualquer
--    desses casos.
-- ============================================================
DO $fks$
DECLARE
  v_orfas bigint;
BEGIN
  -- cargos.departamento_id -> departamentos(id)
  IF to_regclass('public.departamentos') IS NOT NULL
     AND NOT EXISTS (
       SELECT 1 FROM pg_constraint
       WHERE conrelid = 'public.cargos'::regclass
         AND conname = 'cargos_departamento_id_fkey'
     ) THEN
    SELECT count(*) INTO v_orfas
    FROM public.cargos c
    WHERE c.departamento_id IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM public.departamentos d WHERE d.id = c.departamento_id);

    IF v_orfas = 0 THEN
      ALTER TABLE public.cargos
        ADD CONSTRAINT cargos_departamento_id_fkey
        FOREIGN KEY (departamento_id) REFERENCES public.departamentos(id) ON DELETE NO ACTION;
    ELSE
      RAISE NOTICE 'cargos_departamento_id_fkey não criada: % linha(s) órfã(s) em cargos.departamento_id', v_orfas;
    END IF;
  END IF;

  -- banco_horas.registro_ponto_id -> registros_ponto(id)
  IF to_regclass('public.registros_ponto') IS NOT NULL
     AND NOT EXISTS (
       SELECT 1 FROM pg_constraint
       WHERE conrelid = 'public.banco_horas'::regclass
         AND conname = 'banco_horas_registro_ponto_id_fkey'
     ) THEN
    SELECT count(*) INTO v_orfas
    FROM public.banco_horas b
    WHERE b.registro_ponto_id IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM public.registros_ponto r WHERE r.id = b.registro_ponto_id);

    IF v_orfas = 0 THEN
      ALTER TABLE public.banco_horas
        ADD CONSTRAINT banco_horas_registro_ponto_id_fkey
        FOREIGN KEY (registro_ponto_id) REFERENCES public.registros_ponto(id) ON DELETE NO ACTION;
    ELSE
      RAISE NOTICE 'banco_horas_registro_ponto_id_fkey não criada: % linha(s) órfã(s) em banco_horas.registro_ponto_id', v_orfas;
    END IF;
  END IF;
END
$fks$;
