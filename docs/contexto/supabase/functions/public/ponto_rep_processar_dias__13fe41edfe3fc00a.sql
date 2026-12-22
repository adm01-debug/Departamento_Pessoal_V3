CREATE OR REPLACE FUNCTION public.ponto_rep_processar_dias(_limite integer DEFAULT 200)
 RETURNS TABLE(processados integer, batidas integer, com_erro integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_empresa uuid;
  v_pendentes integer;
BEGIN
  SELECT count(DISTINCT d.empresa_id) INTO v_pendentes
    FROM public.ponto_rep_dias d
   WHERE d.processado_em IS NULL;

  -- Uma empresa por vez, em ordem determinística: sem escopo declarado, a
  -- função só atende a fila quando ela pertence a um único tenant. Com mais de
  -- um, é erro — o chamador tem de dizer de quem é o lote.
  IF v_pendentes > 1 THEN
    RAISE EXCEPTION 'empresa obrigatoria: ha pendencia de mais de uma empresa'
      USING ERRCODE = '22023',
            HINT = 'Use ponto_rep_processar_dias(_empresa_id, _limite).';
  END IF;

  SELECT d.empresa_id INTO v_empresa
    FROM public.ponto_rep_dias d
   WHERE d.processado_em IS NULL
   LIMIT 1;

  IF v_empresa IS NULL THEN
    RETURN QUERY SELECT 0, 0, 0;
    RETURN;
  END IF;

  RETURN QUERY SELECT * FROM public.ponto_rep_processar_dias(v_empresa, _limite);
END;
$function$
