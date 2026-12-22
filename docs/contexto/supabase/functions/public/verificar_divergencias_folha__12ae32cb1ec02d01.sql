CREATE OR REPLACE FUNCTION public.verificar_divergencias_folha()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
  proventos_atual numeric;
  media_anterior numeric;
  meses_base integer;
  variacao numeric;
BEGIN
  -- Sem colaboradores ou sem proventos nao ha base de comparacao.
  IF NEW.total_proventos IS NULL OR COALESCE(NEW.total_colaboradores, 0) <= 0 THEN
    RETURN NEW;
  END IF;

  proventos_atual := NEW.total_proventos / NEW.total_colaboradores;

  SELECT AVG(base.por_colaborador), COUNT(*)
    INTO media_anterior, meses_base
  FROM (
    SELECT fp.total_proventos / fp.total_colaboradores AS por_colaborador
    FROM public.folhas_pagamento fp
    WHERE fp.empresa_id = NEW.empresa_id
      AND fp.tipo = NEW.tipo
      AND fp.status IN ('fechada'::status_folha, 'paga'::status_folha)
      AND fp.competencia < NEW.competencia
      AND fp.total_proventos IS NOT NULL
      AND COALESCE(fp.total_colaboradores, 0) > 0
    ORDER BY fp.competencia DESC
    LIMIT 3
  ) AS base;

  IF media_anterior IS NULL OR media_anterior <= 0 THEN
    RETURN NEW;
  END IF;

  variacao := ROUND(((proventos_atual - media_anterior) / media_anterior) * 100, 2);

  IF ABS(variacao) > 30 THEN
    NEW.alerta_calculo = jsonb_build_object(
      'tipo', 'VARIACAO_SALARIAL_ALTA',
      'base_meses', meses_base,
      'media_anterior', ROUND(media_anterior, 2),
      'valor_atual', ROUND(proventos_atual, 2),
      'variacao_percentual', variacao,
      'mensagem', 'Variacao de proventos por colaborador superior a 30% em relacao a media das ultimas folhas fechadas.'
    );
  ELSIF NEW.alerta_calculo ->> 'tipo' = 'VARIACAO_SALARIAL_ALTA' THEN
    -- Recalculo dentro da faixa: alerta anterior deste mesmo tipo vira falso
    -- positivo se ficar gravado. Alertas de outra origem sao preservados.
    NEW.alerta_calculo = NULL;
  END IF;

  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'verificar_divergencias_folha: alerta nao calculado para folha % (%): %',
      NEW.id, SQLSTATE, SQLERRM;
    RETURN NEW;
END;
$function$
