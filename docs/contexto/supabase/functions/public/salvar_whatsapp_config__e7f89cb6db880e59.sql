CREATE OR REPLACE FUNCTION public.salvar_whatsapp_config(_empresa_id uuid, _instancia_url text, _instancia_nome text, _api_key text DEFAULT NULL::text, _habilitado boolean DEFAULT true, _notificar_ponto boolean DEFAULT false, _notificar_ferias boolean DEFAULT false, _notificar_holerite boolean DEFAULT false, _canal_mensagem text DEFAULT NULL::text, _permitir_whatsapp_pessoal boolean DEFAULT NULL::boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_chave_enc text;
BEGIN
  IF _empresa_id IS NULL THEN
    RAISE EXCEPTION 'empresa obrigatoria' USING ERRCODE = '22023';
  END IF;
  IF NOT public.pode_gerir_rh(_empresa_id) THEN
    RAISE EXCEPTION 'sem permissao para gerir a configuracao de WhatsApp desta empresa'
      USING ERRCODE = '42501';
  END IF;
  IF _canal_mensagem IS NOT NULL AND _canal_mensagem NOT IN ('zapp', 'evolution', 'auto') THEN
    RAISE EXCEPTION 'canal de mensagem invalido: %', _canal_mensagem USING ERRCODE = '22023';
  END IF;

  IF _api_key IS NOT NULL AND length(btrim(_api_key)) > 0 THEN
    v_chave_enc := public.encrypt_dados_bancarios(btrim(_api_key));
  END IF;

  INSERT INTO public.whatsapp_config AS c (
    empresa_id, instancia_url, instancia_nome, api_key, api_key_encrypted, status,
    notificar_ponto, notificar_ferias, notificar_holerite,
    canal_mensagem, permitir_whatsapp_pessoal
  )
  VALUES (
    _empresa_id, _instancia_url, _instancia_nome, NULL, v_chave_enc,
    CASE WHEN _habilitado THEN 'desconectado' ELSE 'desabilitado' END,
    _notificar_ponto, _notificar_ferias, _notificar_holerite,
    COALESCE(_canal_mensagem, 'auto'),
    COALESCE(_permitir_whatsapp_pessoal, true)
  )
  ON CONFLICT (empresa_id) DO UPDATE
     SET instancia_url        = COALESCE(EXCLUDED.instancia_url, c.instancia_url),
         instancia_nome       = COALESCE(EXCLUDED.instancia_nome, c.instancia_nome),
         -- Sem chave nova, o valor cifrado anterior fica intacto.
         api_key_encrypted    = COALESCE(EXCLUDED.api_key_encrypted, c.api_key_encrypted),
         status               = CASE WHEN COALESCE(EXCLUDED.instancia_url, c.instancia_url) IS NULL
                                     THEN c.status ELSE EXCLUDED.status END,
         notificar_ponto      = EXCLUDED.notificar_ponto,
         notificar_ferias     = EXCLUDED.notificar_ferias,
         notificar_holerite   = EXCLUDED.notificar_holerite,
         canal_mensagem       = EXCLUDED.canal_mensagem,
         permitir_whatsapp_pessoal = EXCLUDED.permitir_whatsapp_pessoal,
         updated_at           = now();

  RETURN true;
END;
$function$
