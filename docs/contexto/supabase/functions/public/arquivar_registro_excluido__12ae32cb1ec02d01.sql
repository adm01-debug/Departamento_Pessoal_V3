CREATE OR REPLACE FUNCTION public.arquivar_registro_excluido()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_dados   jsonb := to_jsonb(OLD);
  v_omitir  boolean := TG_NARGS > 0 AND TG_ARGV[0] = 'sem_conteudo';
  v_empresa uuid;
BEGIN
  IF v_omitir THEN
    SELECT COALESCE(jsonb_object_agg(k.key, k.value), '{}'::jsonb) INTO v_dados
      FROM jsonb_each(v_dados) k
     WHERE k.key !~* '(secret|segredo|token|hash|key|chave|pass|senha|pin|cod|endpoint|auth|p256dh|cred|public|challenge|backup|valu|valor|config)';
  END IF;
  v_empresa := CASE WHEN TG_TABLE_NAME = 'empresas' THEN (v_dados->>'id')::uuid
                    ELSE NULLIF(v_dados->>'empresa_id', '')::uuid END;
  IF v_empresa IS NULL AND v_dados->>'colaborador_id' IS NOT NULL THEN
    SELECT c.empresa_id INTO v_empresa FROM public.colaboradores c
     WHERE c.id::text = v_dados->>'colaborador_id';
  END IF;

  INSERT INTO public.registros_excluidos
    (lote, tabela, registro_id, empresa_id, dados, sem_conteudo, excluido_por, origem)
  VALUES (
    pg_catalog.txid_current(), TG_TABLE_NAME, v_dados->>'id', v_empresa,
    v_dados, v_omitir, auth.uid(),
    jsonb_strip_nulls(jsonb_build_object(
      'papel',   COALESCE(auth.role(), session_user::text),
      'metodo',  NULLIF(current_setting('request.method', true), ''),
      'caminho', NULLIF(current_setting('request.path', true), ''),
      'cascata', CASE WHEN pg_trigger_depth() > 1 THEN true END)));
  RETURN OLD;
END $function$
