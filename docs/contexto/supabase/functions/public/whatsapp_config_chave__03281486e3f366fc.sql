CREATE OR REPLACE FUNCTION public.whatsapp_config_chave(_empresa_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_enc text;
  v_plain text;
BEGIN
  SELECT c.api_key_encrypted, c.api_key INTO v_enc, v_plain
    FROM public.whatsapp_config c
   WHERE c.empresa_id = _empresa_id;

  IF v_enc IS NOT NULL THEN
    RETURN public.decrypt_dados_bancarios(v_enc);
  END IF;
  -- Janela da migração: empresas que ainda não foram cifradas.
  RETURN v_plain;
END;
$function$
