CREATE OR REPLACE FUNCTION public.folha_provisoria_nao_fecha()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.status IN ('fechada', 'paga')
     AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM NEW.status)
     AND EXISTS (
       SELECT 1 FROM public.folha_itens i
        WHERE i.folha_id = NEW.id
          AND i.detalhes ? 'tabelas_provisorias'
          AND i.detalhes -> 'tabelas_provisorias' NOT IN ('[]'::jsonb, 'null'::jsonb)
     ) THEN
    RAISE EXCEPTION 'Folha provisória: recalcule com a tabela oficial antes de fechar.'
      USING ERRCODE = 'check_violation', HINT = 'FOLHA_PROVISORIA';
  END IF;
  RETURN NEW;
END;
$function$
