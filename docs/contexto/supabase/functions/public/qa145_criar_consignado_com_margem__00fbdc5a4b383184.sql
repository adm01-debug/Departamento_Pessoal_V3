CREATE OR REPLACE FUNCTION public.qa145_criar_consignado_com_margem(p_empresa_id uuid, p_colaborador_id uuid, p_instituicao_financeira text, p_valor_parcela numeric, p_numero_parcelas integer, p_taxa_juros numeric, p_valor_total numeric, p_percentual_margem numeric, p_observacoes text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
$function$
