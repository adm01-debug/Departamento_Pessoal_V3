CREATE OR REPLACE FUNCTION public.fn_user_empresas_arquivo_protege()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
  -- So a marca de devolucao pode ser preenchida, uma vez.
  IF TG_OP <> 'UPDATE'
     OR OLD.devolvido_em IS NOT NULL OR NEW.devolvido_em IS NULL
     OR to_jsonb(NEW) - '{devolvido_em,devolvido_por}'::text[]
        IS DISTINCT FROM to_jsonb(OLD) - '{devolvido_em,devolvido_por}'::text[] THEN
    RAISE EXCEPTION 'o arquivo de vinculos nao se altera nem se apaga' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$function$
