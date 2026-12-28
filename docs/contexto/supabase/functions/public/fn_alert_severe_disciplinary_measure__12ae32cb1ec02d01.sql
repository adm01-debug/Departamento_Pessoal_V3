CREATE OR REPLACE FUNCTION public.fn_alert_severe_disciplinary_measure()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
    IF (NEW.tipo = 'justa_causa' OR NEW.tipo = 'suspensao') THEN
        -- so quem e do RH ou administrador da empresa da medida
        INSERT INTO public.notificacoes (user_id, empresa_id, titulo, mensagem, tipo, lida, entidade_tipo, entidade_id)
        SELECT DISTINCT ur.user_id, NEW.empresa_id,
            'ALERTA CRÍTICO: Medida Disciplinar Grave',
            'O colaborador ' || (SELECT nome_completo FROM public.colaboradores WHERE id = NEW.colaborador_id) || ' recebeu uma ' || NEW.tipo || '.',
            'alerta', false, 'medida_disciplinar', NEW.id
        FROM public.user_roles ur
        JOIN public.user_empresas ue ON ue.user_id = ur.user_id AND ue.empresa_id = NEW.empresa_id
        WHERE ur.role IN ('admin', 'rh');
    END IF;
    RETURN NEW;
END;
$function$
