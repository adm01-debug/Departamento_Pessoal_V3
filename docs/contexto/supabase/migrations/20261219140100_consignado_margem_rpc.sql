-- Etapa 145 do QA: margem do consignado verificada e aplicada numa unica RPC.
--
-- A edge `emprestimo-consignado` somava as parcelas ativas por SELECT e so
-- depois inseria. Dois pedidos simultaneos passavam cada um pela margem
-- isoladamente; o desconto somado na folha estourava o limite legal de 35%.
-- Indice unico nao resolve: a regra e um SOMATORIO, nao uma chave.
--
-- Esta funcao faz leitura e escrita na mesma transacao, com o colaborador
-- travado por advisory lock (serializa a margem do colaborador sem travar a
-- tabela inteira nem depender de ordem de aquisicao de linhas).
--
-- Regras preservadas exatamente como estavam na edge:
--   margem = salario_base do colaborador * percentual informado (base 100)
--   entra na soma: emprestimo com status 'ativo'
--
-- O percentual vem do parametro — quem manda nele continua a MARGEM_CONSIGNAVEL_PCT
-- da edge, para nao existir dois numeros divergentes no sistema.
--
-- Retorno: { ok, codigo, id }. codigo:
--   'CRIADO'          — inseriu
--   'MARGIN_EXCEEDED' — estouraria a margem (nada gravado)
--   'COLABORADOR_NAO_ENCONTRADO' — colaborador_id inexistente ou de outra empresa
--
-- Reverter: DROP FUNCTION IF EXISTS public.qa145_criar_consignado_com_margem(...);

CREATE OR REPLACE FUNCTION public.qa145_criar_consignado_com_margem(
  p_empresa_id uuid,
  p_colaborador_id uuid,
  p_instituicao_financeira text,
  p_valor_parcela numeric,
  p_numero_parcelas int,
  p_taxa_juros numeric,
  p_valor_total numeric,
  p_percentual_margem numeric,
  p_observacoes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  _salario numeric;
  _parcelas_centavos bigint;
  _nova_centavos bigint;
  _margem_centavos bigint;
  _id uuid;
BEGIN
  IF p_percentual_margem IS NULL OR p_percentual_margem <= 0 OR p_percentual_margem > 100 THEN
    RAISE EXCEPTION 'QA-145: percentual de margem invalido (%)', p_percentual_margem;
  END IF;
  IF p_valor_parcela IS NULL OR p_valor_parcela <= 0 THEN
    RAISE EXCEPTION 'QA-145: valor de parcela invalido (%)', p_valor_parcela;
  END IF;

  -- Serializa a margem deste colaborador ate o fim da transacao.
  PERFORM pg_advisory_xact_lock(hashtext('qa145_consignado:' || p_colaborador_id::text));

  SELECT salario_base INTO _salario
    FROM public.colaboradores
   WHERE id = p_colaborador_id
     AND empresa_id = p_empresa_id;

  IF _salario IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'codigo', 'COLABORADOR_NAO_ENCONTRADO', 'id', NULL);
  END IF;

  SELECT coalesce(sum(round(valor_parcela * 100)), 0)::bigint INTO _parcelas_centavos
    FROM public.emprestimos_consignados
   WHERE colaborador_id = p_colaborador_id
     AND status = 'ativo';

  _nova_centavos := round(p_valor_parcela * 100)::bigint;
  _margem_centavos := floor(round(_salario * 100)::numeric * p_percentual_margem / 100)::bigint;

  IF _parcelas_centavos + _nova_centavos > _margem_centavos THEN
    RETURN jsonb_build_object(
      'ok', false,
      'codigo', 'MARGIN_EXCEEDED',
      'id', NULL,
      'margem_centavos', _margem_centavos,
      'comprometido_centavos', _parcelas_centavos + _nova_centavos
    );
  END IF;

  INSERT INTO public.emprestimos_consignados (
    empresa_id, colaborador_id, instituicao_financeira,
    valor_total, valor_parcela, numero_parcelas, parcelas_pagas,
    taxa_juros, data_inicio, status, observacoes
  ) VALUES (
    p_empresa_id, p_colaborador_id, p_instituicao_financeira,
    p_valor_total, p_valor_parcela, p_numero_parcelas, 0,
    p_taxa_juros, CURRENT_DATE, 'ativo', p_observacoes
  )
  RETURNING id INTO _id;

  RETURN jsonb_build_object(
    'ok', true, 'codigo', 'CRIADO', 'id', _id,
    'margem_centavos', _margem_centavos,
    'comprometido_centavos', _parcelas_centavos + _nova_centavos
  );
END
$fn$;

REVOKE ALL ON FUNCTION public.qa145_criar_consignado_com_margem(uuid, uuid, text, numeric, int, numeric, numeric, numeric, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.qa145_criar_consignado_com_margem(uuid, uuid, text, numeric, int, numeric, numeric, numeric, text) TO service_role;
