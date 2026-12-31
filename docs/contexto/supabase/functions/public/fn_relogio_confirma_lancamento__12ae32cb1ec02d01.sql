CREATE OR REPLACE FUNCTION public.fn_relogio_confirma_lancamento()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE v_id uuid;
BEGIN
  UPDATE public.batidas_ponto b
     SET desconsiderada_em = now(), updated_at = now(),
         device_metadata = COALESCE(b.device_metadata, '{}'::jsonb) || jsonb_build_object('confirmada_pelo_relogio', NEW.id)
   WHERE b.colaborador_id = NEW.colaborador_id AND b.data = NEW.data AND b.hora = NEW.hora AND b.tipo = NEW.tipo AND b.id <> NEW.id
     AND b.desconsiderada_em IS NULL AND b.origem IS DISTINCT FROM 'relogio'
  RETURNING b.id INTO v_id;
  IF FOUND THEN
    INSERT INTO public.ponto_auditoria (tabela_nome, registro_id, acao, dados_anteriores, dados_novos, justificativa)
    VALUES ('batidas_ponto', v_id, 'UPDATE', jsonb_build_object('data', NEW.data, 'hora', NEW.hora, 'tipo', NEW.tipo, 'vale', true),
            jsonb_build_object('vale', false, 'confirmada_pelo_relogio', NEW.id), 'O relógio registrou o mesmo horário');
  END IF;
  RETURN NEW;
END
$function$
