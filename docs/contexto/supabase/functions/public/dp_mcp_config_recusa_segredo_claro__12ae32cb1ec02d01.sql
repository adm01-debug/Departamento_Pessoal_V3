CREATE OR REPLACE FUNCTION public.dp_mcp_config_recusa_segredo_claro()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_sem_placeholder text;
BEGIN
  IF NEW.config_val IS NULL OR NEW.config_val LIKE 'vault:%' THEN
    RETURN NEW;
  END IF;

  -- (a) o nome da chave sugere segredo E o valor tem forma de segredo
  IF NEW.config_key ~* '(token|key|secret|password|bearer|credential|senha)'
     AND NEW.config_val !~ '\s'
     AND length(NEW.config_val) >= 24
     AND NEW.config_val ~ '[a-z]'
     AND NEW.config_val ~ '[A-Z0-9]' THEN
    RAISE EXCEPTION
      'dp_mcp_config.% recusada: valor de % chars parece segredo em texto claro. '
      'Guarde no Vault e grave aqui o ponteiro vault:<nome>.',
      NEW.config_key, length(NEW.config_val)
      USING ERRCODE = 'check_violation';
  END IF;

  -- (b) o valor embute uma corrida alfanumerica longa fora de placeholder
  --     {vault:...}. É o que pega o segredo escondido dentro de uma URL.
  v_sem_placeholder := regexp_replace(NEW.config_val, '\{vault:[a-z0-9_]+\}', '', 'g');
  IF v_sem_placeholder ~ '[A-Za-z0-9]{32,}' THEN
    RAISE EXCEPTION
      'dp_mcp_config.% recusada: o valor embute uma sequencia alfanumerica de 32+ '
      'chars, que e a forma de um token. Use o molde {vault:<nome>} no lugar dele.',
      NEW.config_key
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END
$function$
