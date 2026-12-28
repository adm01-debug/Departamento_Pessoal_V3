CREATE OR REPLACE FUNCTION public.colaborador_campo_preenchivel(_campo text)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  SELECT _campo <> ALL (ARRAY[
           'id', 'empresa_id', 'user_id', 'created_at', 'updated_at', 'created_by', 'version', 'metadata',
           'status', 'cadastro_incompleto', 'cpf_hash', 'cpf_last4', 'face_id', 'supervisor_id', 'gestor_ferias_id',
           'agencia', 'conta', 'banco_codigo', 'banco_nome', 'tipo_conta', 'pix_chave', 'pix_tipo'])
     AND EXISTS (
       SELECT 1 FROM pg_attribute a
        WHERE a.attrelid = 'public.colaboradores'::regclass AND a.attname = _campo
          AND a.attnum > 0 AND NOT a.attisdropped);
$function$
