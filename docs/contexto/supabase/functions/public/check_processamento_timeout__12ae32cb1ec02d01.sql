CREATE OR REPLACE FUNCTION public.check_processamento_timeout()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
    -- Se o status for alterado para 'failed' e o erro contiver 'timeout'
    IF NEW.status = 'failed' AND NEW.erro_log ILIKE '%timeout%' THEN
        INSERT INTO public.security_alerts (
            type,
            severity,
            details
        ) VALUES (
            'timeout_fila',
            'medium',
            jsonb_build_object('message', 'A tarefa do tipo ' || NEW.tipo_tarefa || ' falhou por timeout.',
                               'task_id', NEW.id, 'task_type', NEW.tipo_tarefa)
        );
    END IF;
    RETURN NEW;
END;
$function$
