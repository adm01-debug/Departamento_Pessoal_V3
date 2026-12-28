CREATE OR REPLACE FUNCTION public.fn_promocao_corrige_historico()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_ultima public.colaborador_cargos_historico%ROWTYPE;
  v_anterior public.colaborador_cargos_historico%ROWTYPE;
  v_pessoa public.colaboradores%ROWTYPE;
  v_nova date;
BEGIN
  SELECT * INTO v_ultima FROM public.colaborador_cargos_historico h
   WHERE h.colaborador_id = OLD.colaborador_id ORDER BY h.registrado_em DESC LIMIT 1;
  IF v_ultima.promocao_id IS DISTINCT FROM OLD.id
     OR NOT public.carga_valor_aceito('public.colaboradores', 'data_admissao', NEW.data_vigencia) THEN
    RETURN NULL;
  END IF;
  SELECT * INTO v_pessoa FROM public.colaboradores c WHERE c.id = OLD.colaborador_id;
  v_nova := GREATEST(NEW.data_vigencia::date, v_pessoa.data_admissao);
  IF (NEW.colaborador_id, NEW.cargo_novo_id, v_nova) IS NOT DISTINCT FROM (OLD.colaborador_id, v_ultima.cargo_id, v_ultima.desde) THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_anterior FROM public.colaborador_cargos_historico h
   WHERE h.colaborador_id = OLD.colaborador_id AND h.registrado_em < v_ultima.registrado_em
     AND h.promocao_id IS DISTINCT FROM OLD.id AND h.desde <= v_ultima.desde
   ORDER BY h.registrado_em DESC LIMIT 1;
  IF FOUND THEN
    INSERT INTO public.colaborador_cargos_historico (empresa_id, colaborador_id, cargo_id, cargo, desde, promocao_id)
    VALUES (v_anterior.empresa_id, v_anterior.colaborador_id, v_anterior.cargo_id, v_anterior.cargo, v_ultima.desde, OLD.id);
  END IF;
  -- O cadastro ja tem o cargo da promocao: so a data mudou (ou a tela desfez a edicao). Cargo diferente
  -- entra quando o cadastro for atualizado.
  IF NEW.colaborador_id = OLD.colaborador_id AND NEW.cargo_novo_id = v_pessoa.cargo_id THEN
    INSERT INTO public.colaborador_cargos_historico (empresa_id, colaborador_id, cargo_id, cargo, desde, promocao_id)
    VALUES (v_ultima.empresa_id, v_pessoa.id, v_pessoa.cargo_id, v_pessoa.cargo, v_nova, OLD.id);
  END IF;
  RETURN NULL;
END
$function$
