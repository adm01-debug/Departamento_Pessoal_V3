-- Etapa 198 do QA (achado ER-01): gravar cabecalho, itens e auditoria da folha
-- numa unica transacao.
--
-- Antes: a edge `calcular-folha` gravava o cabecalho com os totais, depois os
-- itens, depois apagava os orfaos e por fim a auditoria — quatro caminhos
-- PostgREST, quatro commits. Se o upsert dos itens falhasse no meio, ficava
-- folha com totais e itens parciais, e a auditoria do que foi gravado nem
-- existia. O recálculo convergia (upsert por chave), e o fechamento e barrado
-- por verifyFolhaIntegrity, entao ninguem pagava errado — mas o estado
-- intermediario era visivel na tela.
--
-- Este bloco grava TUDO ou nada. O modelo e `replace_monthly_provisions`
-- (20260912193000_p1_atomic_provisions_contract.sql), ja usado por
-- `calcular-provisoes` pelo mesmo motivo.
--
-- Por que tres blocos e nao uma unica chamada:
--  1) `qa198_folha_cabecalho`     — upsert do cabecalho com lock otimista
--  2) `qa198_folha_itens`         — upsert + remocao dos orfaos, por lote
--  3) `qa198_folha_consolidar`    — totais finais + auditoria, e o ponto que
--     marca a gravacao como completa
-- O calculo de ate 50.000 colaboradores e feito em lotes de 500 na edge; uma
-- unica transacao com todos os itens nao cabe no limite de payload nem na
-- memoria do isolate (etapa 241). O que a transacao garante, e o que faltava,
-- e que nunca existe cabecalho com totais finais sem os itens correspondentes:
-- `qa198_folha_consolidar` so roda depois de todos os lotes, e `metadata`
-- ganha `qa198_gravacao_completa = true` so ali. Enquanto essa marca nao
-- existir, a folha esta em calculo — `qa198_folha_esta_completa(folha_id)`
-- responde a verdade para quem quiser checar (a edge devolve no corpo).
--
-- O lock otimista por `version` fica no banco: versao divergente levanta
-- `qa198_version_conflict`, que a edge traduz para 409 PAYROLL_RACE. Duas
-- execucoes concorrentes na mesma competencia nao conseguem mais misturar
-- itens de uma com totais de outra.
--
-- Reverter: DROP FUNCTION IF EXISTS das tres funcoes + a funcao de leitura.

-- 0) Coluna de metadata da folha ---------------------------------------------
-- As funcoes abaixo marcam a gravacao completa em `folhas_pagamento.metadata`
-- (`qa198_gravacao_completa`), mas o canonico nao tem essa coluna: o dry-run do
-- lote (run 50268156910) falhou com `column "metadata" does not exist` ao criar
-- `qa198_folha_esta_completa`. Ela nasce aqui, idempotente e com default para
-- as linhas existentes.
ALTER TABLE public.folhas_pagamento
  ADD COLUMN IF NOT EXISTS metadata jsonb NOT NULL DEFAULT '{}'::jsonb;

COMMENT ON COLUMN public.folhas_pagamento.metadata IS
  'QA-198: metadados da folha. qa198_gravacao_completa=true marca a gravacao transacional concluida.';

-- 1) Cabecalho ---------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.qa198_folha_cabecalho(
  p_empresa_id uuid,
  p_competencia text,
  p_tipo text,
  p_payload jsonb,
  p_expected_version int,
  p_folha_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $fn$
DECLARE
  _id uuid;
  _version int;
BEGIN
  IF p_empresa_id IS NULL
     OR p_competencia !~ '^\d{4}-(0[1-9]|1[0-2])$'
     OR jsonb_typeof(p_payload) <> 'object' THEN
    RAISE EXCEPTION 'qa198: argumentos invalidos para o cabecalho da folha';
  END IF;

  -- Serializa recálculos da mesma (empresa, competencia, tipo).
  PERFORM pg_advisory_xact_lock(
    hashtextextended(p_empresa_id::text || ':' || p_competencia || ':' || p_tipo, 0)
  );

  IF p_folha_id IS NULL THEN
    INSERT INTO public.folhas_pagamento (
      empresa_id, competencia, tipo, status,
      total_proventos, total_descontos, total_liquido, total_fgts,
      total_colaboradores, data_calculo, version, metadata
    )
    VALUES (
      p_empresa_id, p_competencia, p_tipo, 'calculada',
      COALESCE((p_payload->>'total_proventos')::numeric, 0),
      COALESCE((p_payload->>'total_descontos')::numeric, 0),
      COALESCE((p_payload->>'total_liquido')::numeric, 0),
      COALESCE((p_payload->>'total_fgts')::numeric, 0),
      COALESCE((p_payload->>'total_colaboradores')::int, 0),
      COALESCE((p_payload->>'data_calculo')::timestamptz, now()),
      1,
      jsonb_build_object('qa198_gravacao_completa', false)
    )
    ON CONFLICT (empresa_id, competencia, tipo) DO NOTHING
    RETURNING id, version INTO _id, _version;

    IF _id IS NULL THEN
      -- Outra execucao criou a folha entre a leitura da edge e este insert.
      RAISE EXCEPTION 'qa198_version_conflict';
    END IF;
    RETURN jsonb_build_object('id', _id, 'version', _version, 'criada', true);
  END IF;

  UPDATE public.folhas_pagamento SET
    status = 'calculada',
    total_proventos = COALESCE((p_payload->>'total_proventos')::numeric, total_proventos),
    total_descontos = COALESCE((p_payload->>'total_descontos')::numeric, total_descontos),
    total_liquido = COALESCE((p_payload->>'total_liquido')::numeric, total_liquido),
    total_fgts = COALESCE((p_payload->>'total_fgts')::numeric, total_fgts),
    total_colaboradores = COALESCE((p_payload->>'total_colaboradores')::int, total_colaboradores),
    data_calculo = COALESCE((p_payload->>'data_calculo')::timestamptz, now()),
    updated_at = now(),
    version = version + 1,
    metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object('qa198_gravacao_completa', false)
  WHERE id = p_folha_id
    AND empresa_id = p_empresa_id
    AND version = p_expected_version
  RETURNING id, version INTO _id, _version;

  IF _id IS NULL THEN
    RAISE EXCEPTION 'qa198_version_conflict';
  END IF;

  RETURN jsonb_build_object('id', _id, 'version', _version, 'criada', false);
END
$fn$;

-- 2) Itens (upsert + remocao dos orfaos que sobraram) ------------------------
CREATE OR REPLACE FUNCTION public.qa198_folha_itens(
  p_folha_id uuid,
  p_itens jsonb,
  p_remover uuid[] DEFAULT '{}'::uuid[]
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $fn$
DECLARE
  _n int;
  _removidos int := 0;
BEGIN
  IF p_folha_id IS NULL
     OR jsonb_typeof(p_itens) <> 'array'
     OR jsonb_array_length(p_itens) > 1000 THEN
    RAISE EXCEPTION 'qa198: lote de itens invalido';
  END IF;

  IF jsonb_array_length(p_itens) > 0 THEN
    INSERT INTO public.folha_itens (
      folha_id, colaborador_id, salario_base,
      total_proventos, total_descontos, total_liquido,
      fgts_mes, inss_mes, irrf_mes, detalhes
    )
    SELECT
      p_folha_id,
      (item->>'colaborador_id')::uuid,
      COALESCE((item->>'salario_base')::numeric, 0),
      COALESCE((item->>'total_proventos')::numeric, 0),
      COALESCE((item->>'total_descontos')::numeric, 0),
      COALESCE((item->>'total_liquido')::numeric, 0),
      COALESCE((item->>'fgts_mes')::numeric, 0),
      COALESCE((item->>'inss_mes')::numeric, 0),
      COALESCE((item->>'irrf_mes')::numeric, 0),
      COALESCE(item->'detalhes', '{}'::jsonb)
    FROM jsonb_array_elements(p_itens) AS item
    ON CONFLICT (folha_id, colaborador_id) DO UPDATE SET
      salario_base = EXCLUDED.salario_base,
      total_proventos = EXCLUDED.total_proventos,
      total_descontos = EXCLUDED.total_descontos,
      total_liquido = EXCLUDED.total_liquido,
      fgts_mes = EXCLUDED.fgts_mes,
      inss_mes = EXCLUDED.inss_mes,
      irrf_mes = EXCLUDED.irrf_mes,
      detalhes = EXCLUDED.detalhes;
    GET DIAGNOSTICS _n = ROW_COUNT;
  END IF;

  IF array_length(p_remover, 1) IS NOT NULL THEN
    DELETE FROM public.folha_itens
     WHERE folha_id = p_folha_id
       AND colaborador_id = ANY(p_remover);
    GET DIAGNOSTICS _removidos = ROW_COUNT;
  END IF;

  RETURN jsonb_build_object('gravados', COALESCE(_n, 0), 'removidos', _removidos);
END
$fn$;

-- 3) Consolidacao: totais finais + auditoria + marca de gravacao completa -----
CREATE OR REPLACE FUNCTION public.qa198_folha_consolidar(
  p_folha_id uuid,
  p_totais jsonb,
  p_total_colaboradores int,
  p_itens_removidos int,
  p_user_id uuid,
  p_auditoria jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $fn$
DECLARE
  _itens int;
BEGIN
  IF p_folha_id IS NULL
     OR jsonb_typeof(p_totais) <> 'object'
     OR jsonb_typeof(p_auditoria) <> 'object' THEN
    RAISE EXCEPTION 'qa198: argumentos invalidos na consolidacao';
  END IF;

  UPDATE public.folhas_pagamento SET
    total_proventos = COALESCE((p_totais->>'bruto')::numeric, total_proventos),
    total_descontos = COALESCE((p_totais->>'descontos')::numeric, total_descontos),
    total_liquido = COALESCE((p_totais->>'liquido')::numeric, total_liquido),
    total_fgts = COALESCE((p_totais->>'fgts')::numeric, total_fgts),
    total_colaboradores = COALESCE(p_total_colaboradores, total_colaboradores),
    updated_at = now(),
    metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object('qa198_gravacao_completa', true)
  WHERE id = p_folha_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'qa198: folha % nao encontrada na consolidacao', p_folha_id;
  END IF;

  SELECT count(*) INTO _itens FROM public.folha_itens WHERE folha_id = p_folha_id;

  -- Auditoria obrigatoria: se falhar, a transacao inteira desfaz, inclusive
  -- a marca de gravacao completa. Era o buraco do caminho antigo.
  INSERT INTO public.audit_log (tabela, registro_id, acao, user_id, dados_novos)
  VALUES (
    'folhas_pagamento',
    p_folha_id,
    'PAYROLL_CALC',
    p_user_id,
    p_auditoria || jsonb_build_object(
      'itens_no_banco', _itens,
      'itens_removidos', COALESCE(p_itens_removidos, 0),
      'qa198', 'gravacao_transacional'
    )
  );

  RETURN jsonb_build_object('itens_no_banco', _itens);
END
$fn$;

-- 4) Leitura: a gravacao desta folha chegou ao fim? ---------------------------
CREATE OR REPLACE FUNCTION public.qa198_folha_esta_completa(p_folha_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $fn$
  SELECT COALESCE(
    (SELECT (metadata->>'qa198_gravacao_completa')::boolean
       FROM public.folhas_pagamento WHERE id = p_folha_id),
    false
  );
$fn$;

REVOKE ALL ON FUNCTION public.qa198_folha_cabecalho(uuid, text, text, jsonb, int, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.qa198_folha_itens(uuid, jsonb, uuid[]) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.qa198_folha_consolidar(uuid, jsonb, int, int, uuid, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.qa198_folha_esta_completa(uuid) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.qa198_folha_cabecalho(uuid, text, text, jsonb, int, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.qa198_folha_itens(uuid, jsonb, uuid[]) TO service_role;
GRANT EXECUTE ON FUNCTION public.qa198_folha_consolidar(uuid, jsonb, int, int, uuid, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.qa198_folha_esta_completa(uuid) TO service_role;
