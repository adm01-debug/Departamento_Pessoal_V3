CREATE OR REPLACE FUNCTION public.fn_colaborador_cargo_historico()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_hoje date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
  v_desde date;
  v_promocao uuid;
BEGIN
  IF NEW.empresa_id IS NULL THEN
    RETURN NULL;
  ELSIF TG_OP = 'INSERT' THEN
    v_desde := COALESCE(NEW.data_admissao, v_hoje);
  ELSIF (NEW.cargo_id, NEW.cargo, NEW.empresa_id) IS DISTINCT FROM (OLD.cargo_id, OLD.cargo, OLD.empresa_id) THEN
    -- promocoes.data_vigencia e texto: so conta data de verdade, em AAAA-MM-DD. So conta a promocao que
    -- ainda nao virou historico: registrada depois da ultima linha da pessoa, ou corrigida desde entao.
    SELECT p.id, v.vigencia INTO v_promocao, v_desde
      FROM public.promocoes p
      CROSS JOIN LATERAL (
        SELECT GREATEST(CASE WHEN public.carga_valor_aceito('public.colaboradores', 'data_admissao', p.data_vigencia)
                             THEN p.data_vigencia::date END, NEW.data_admissao) AS vigencia,
               public.carga_valor_aceito('public.colaboradores', 'data_admissao', p.data_vigencia) AS valida
      ) v
      LEFT JOIN LATERAL (
        SELECT h.cargo_id, h.desde FROM public.colaborador_cargos_historico h
         WHERE h.promocao_id = p.id ORDER BY h.registrado_em DESC LIMIT 1
      ) usada ON true
     WHERE p.colaborador_id = NEW.id AND p.cargo_novo_id = NEW.cargo_id
       AND NEW.cargo_id IS DISTINCT FROM OLD.cargo_id
       AND v.valida AND p.data_vigencia <= to_char(v_hoje, 'YYYY-MM-DD')
       AND CASE WHEN usada.desde IS NULL
             THEN p.created_at > COALESCE((SELECT max(h.registrado_em) FROM public.colaborador_cargos_historico h
                                            WHERE h.colaborador_id = NEW.id), '-infinity')
             ELSE (usada.cargo_id, usada.desde) IS DISTINCT FROM (p.cargo_novo_id, v.vigencia) END
     ORDER BY p.data_vigencia DESC, p.created_at DESC
     LIMIT 1;
    -- Readmitido ja com outro cargo: vale da nova admissao, e nao do dia em que o RH lancou.
    IF v_desde IS NULL AND OLD.status = 'desligado' AND NEW.status <> 'desligado'
       AND NEW.data_admissao > COALESCE(OLD.data_desligamento, OLD.data_admissao) THEN
      v_desde := LEAST(NEW.data_admissao, v_hoje);
    END IF;
    -- Ninguem tem cargo antes de entrar.
    v_desde := GREATEST(COALESCE(v_desde, v_hoje), NEW.data_admissao);
  ELSE
    RETURN NULL;
  END IF;
  INSERT INTO public.colaborador_cargos_historico (empresa_id, colaborador_id, cargo_id, cargo, desde, promocao_id)
  VALUES (NEW.empresa_id, NEW.id, NEW.cargo_id, NEW.cargo, v_desde, v_promocao);
  RETURN NULL;
END
$function$
