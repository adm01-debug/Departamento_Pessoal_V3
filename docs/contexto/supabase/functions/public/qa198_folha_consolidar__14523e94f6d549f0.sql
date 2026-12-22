CREATE OR REPLACE FUNCTION public.qa198_folha_consolidar(p_folha_id uuid, p_totais jsonb, p_total_colaboradores integer, p_itens_removidos integer, p_user_id uuid, p_auditoria jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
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
$function$
