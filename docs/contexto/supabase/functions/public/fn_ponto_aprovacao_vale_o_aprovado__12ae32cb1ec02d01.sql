CREATE OR REPLACE FUNCTION public.fn_ponto_aprovacao_vale_o_aprovado()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  c_horas constant text[] := ARRAY['colaborador_id', 'data', 'entrada_1', 'saida_1', 'entrada_2', 'saida_2', 'entrada_3', 'saida_3', 'entrada_4', 'saida_4',
    'entrada_5', 'saida_5', 'entrada_6', 'saida_6', 'horas_trabalhadas', 'horas_extras', 'horas_extras_50', 'horas_extras_100', 'horas_noturnas', 'horas_falta',
    'registro_ponto_id', 'campo_alterado', 'valor_anterior', 'valor_novo'];
  v_mudou boolean;
BEGIN
  SELECT bool_or(to_jsonb(NEW) -> c IS DISTINCT FROM to_jsonb(OLD) -> c) INTO v_mudou FROM unnest(c_horas) c;
  IF NOT v_mudou THEN RETURN NEW; END IF;
  IF TG_TABLE_NAME = 'registros_ponto' THEN
    IF COALESCE(OLD.aprovado, false) THEN
      NEW := jsonb_populate_record(NEW, '{"aprovado": false, "aprovado_por": null, "aprovado_em": null}'::jsonb);
    END IF;
  ELSIF OLD.status IS DISTINCT FROM 'pendente' THEN
    NEW := jsonb_populate_record(NEW, '{"status": "pendente", "aprovado_por": null, "aprovado_em": null}'::jsonb);
  END IF;
  RETURN NEW;
END
$function$
