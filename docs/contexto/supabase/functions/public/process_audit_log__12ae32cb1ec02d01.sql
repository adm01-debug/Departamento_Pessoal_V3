CREATE OR REPLACE FUNCTION public.process_audit_log()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_src        JSONB;
  v_empresa_id UUID;
BEGIN
    IF TG_OP = 'DELETE' THEN
        v_src := to_jsonb(OLD);
    ELSE
        v_src := to_jsonb(NEW);
    END IF;

    BEGIN
        v_empresa_id := NULLIF(v_src ->> 'empresa_id', '')::uuid;
    EXCEPTION WHEN OTHERS THEN
        v_empresa_id := NULL;
    END;

    -- DELETE/UPDATE: a linha antiga ainda diz a qual empresa pertence quando a
    -- nova nao traz a coluna.
    IF v_empresa_id IS NULL AND TG_OP <> 'INSERT' THEN
        BEGIN
            v_empresa_id := NULLIF(to_jsonb(OLD) ->> 'empresa_id', '')::uuid;
        EXCEPTION WHEN OTHERS THEN
            v_empresa_id := NULL;
        END;
    END IF;

    IF TG_OP = 'DELETE' THEN
        INSERT INTO public.auditoria_logs(entidade, entidade_id, acao, dados_anteriores, user_id, empresa_id)
        VALUES (TG_TABLE_NAME, OLD.id::text, TG_OP, to_jsonb(OLD), auth.uid(), v_empresa_id);
        RETURN OLD;
    ELSIF TG_OP = 'UPDATE' THEN
        INSERT INTO public.auditoria_logs(entidade, entidade_id, acao, dados_anteriores, dados_novos, user_id, empresa_id)
        VALUES (TG_TABLE_NAME, NEW.id::text, TG_OP, to_jsonb(OLD), to_jsonb(NEW), auth.uid(), v_empresa_id);
        RETURN NEW;
    ELSIF TG_OP = 'INSERT' THEN
        INSERT INTO public.auditoria_logs(entidade, entidade_id, acao, dados_novos, user_id, empresa_id)
        VALUES (TG_TABLE_NAME, NEW.id::text, TG_OP, to_jsonb(NEW), auth.uid(), v_empresa_id);
        RETURN NEW;
    END IF;
    RETURN NULL;
END; $function$
