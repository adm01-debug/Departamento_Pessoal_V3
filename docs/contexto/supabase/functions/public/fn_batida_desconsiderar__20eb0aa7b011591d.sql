CREATE OR REPLACE FUNCTION public.fn_batida_desconsiderar(_batida_id uuid, _substituta uuid, _motivo text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE v public.batidas_ponto;
BEGIN
  UPDATE public.batidas_ponto SET desconsiderada_em = now(), desconsiderada_por = auth.uid(), substituida_por = _substituta, updated_at = now()
   WHERE id = _batida_id AND desconsiderada_em IS NULL RETURNING * INTO v;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Esta batida já foi corrigida.' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.ponto_auditoria (tabela_nome, registro_id, acao, dados_anteriores, dados_novos, usuario_id, justificativa)
  VALUES ('batidas_ponto', v.id, 'UPDATE', jsonb_build_object('data', v.data, 'hora', v.hora, 'tipo', v.tipo, 'vale', true),
          jsonb_build_object('vale', false, 'substituida_por', _substituta), auth.uid(), _motivo);
END
$function$
