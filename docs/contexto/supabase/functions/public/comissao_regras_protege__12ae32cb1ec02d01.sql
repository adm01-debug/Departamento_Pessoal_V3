CREATE OR REPLACE FUNCTION public.comissao_regras_protege()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
  IF TG_OP <> 'UPDATE' THEN
    RAISE EXCEPTION 'regras de comissao nao se apagam: encerre ou arquive';
  END IF;
  IF (NEW.id, NEW.empresa_id, NEW.escopo, NEW.cargo_id, NEW.colaborador_id, NEW.percentual,
      NEW.vigencia_inicio, NEW.motivo, NEW.criado_por, NEW.criado_por_email, NEW.criado_em)
     IS DISTINCT FROM
     (OLD.id, OLD.empresa_id, OLD.escopo, OLD.cargo_id, OLD.colaborador_id, OLD.percentual,
      OLD.vigencia_inicio, OLD.motivo, OLD.criado_por, OLD.criado_por_email, OLD.criado_em) THEN
    RAISE EXCEPTION 'regra de comissao e imutavel: crie uma nova';
  END IF;
  IF OLD.arquivado_em IS NOT NULL THEN
    RAISE EXCEPTION 'regra arquivada nao muda';
  END IF;
  -- O fim so e reaberto quando a regra que o causou foi arquivada.
  IF OLD.vigencia_fim IS NOT NULL AND NEW.vigencia_fim IS DISTINCT FROM OLD.vigencia_fim
     AND NOT (NEW.vigencia_fim IS NULL AND EXISTS (
       SELECT 1 FROM public.comissao_regras s
        WHERE s.id = OLD.encerrada_por_regra_id AND s.arquivado_em IS NOT NULL)) THEN
    RAISE EXCEPTION 'vigencia encerrada nao muda';
  END IF;
  RETURN NEW;
END;
$function$
