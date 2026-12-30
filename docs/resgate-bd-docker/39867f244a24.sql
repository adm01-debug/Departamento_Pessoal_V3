-- Resgatado de volume Docker orfao (esquema 39867f244a24); NAO e migration.
-- Itens: FUNCTION:fn_double
-- Bancos de origem (exemplos): f036a6ad987a/audit (+0)

CREATE FUNCTION public.fn_double() RETURNS trigger
    LANGUAGE plpgsql
    AS $$ BEGIN RETURN NEW; END $$;
CREATE TRIGGER trg_log BEFORE INSERT ON public.usuarios FOR EACH ROW EXECUTE FUNCTION public.fn_double();
