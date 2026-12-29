CREATE OR REPLACE FUNCTION public.audit_delete_operation()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.audit_log (
    user_id,
    acao,
    tabela,
    registro_id,
    empresa_id,
    dados_anteriores
  ) VALUES (
    -- vazio quando quem exclui e uma rotina: o autor precisa ser uma conta que existe
    auth.uid(),
    'DELETE',
    TG_TABLE_NAME,
    OLD.id,
    CASE WHEN TG_TABLE_NAME IN ('empresas') THEN OLD.id
         WHEN to_jsonb(OLD) ? 'empresa_id' THEN (to_jsonb(OLD)->>'empresa_id')::uuid
         -- dependente nao guarda a empresa: vale a do colaborador
         ELSE (SELECT c.empresa_id FROM public.colaboradores c WHERE c.id = (to_jsonb(OLD)->>'colaborador_id')::uuid)
    END,
    to_jsonb(OLD)
  );
  RETURN OLD;
END;
$function$
