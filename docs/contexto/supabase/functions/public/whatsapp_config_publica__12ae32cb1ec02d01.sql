CREATE OR REPLACE FUNCTION public.whatsapp_config_publica()
 RETURNS TABLE(id uuid, empresa_id uuid, instancia_url text, instancia_nome text, status text, notificar_ponto boolean, notificar_ferias boolean, notificar_holerite boolean, chave_configurada boolean, canal_mensagem text, permitir_whatsapp_pessoal boolean, updated_at timestamp with time zone)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  -- SECURITY INVOKER de proposito: a RLS de whatsapp_config continua decidindo
  -- quais linhas o chamador enxerga. Esta funcao so evita a coluna secreta.
  SELECT c.id, c.empresa_id, c.instancia_url, c.instancia_nome, c.status,
         c.notificar_ponto, c.notificar_ferias, c.notificar_holerite,
         (COALESCE(c.api_key_encrypted, c.api_key) IS NOT NULL) AS chave_configurada,
         c.canal_mensagem,
         c.permitir_whatsapp_pessoal,
         c.updated_at
    FROM public.whatsapp_config c;
$function$
