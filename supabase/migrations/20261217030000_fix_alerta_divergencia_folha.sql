-- Conserta e religa o alerta de divergencia da folha.
--
-- Estado medido no canonico frjbfeamybqsejlvmqbl (read-only, 17/12/2026):
--
--   pg_trigger.tgenabled = 'D'  -- trigger_alerta_divergencia DESLIGADO
--   CREATE TRIGGER trigger_alerta_divergencia BEFORE INSERT OR UPDATE
--     ON public.folhas_pagamento FOR EACH ROW
--     WHEN ((new.status = 'calculada'::status_folha))
--     EXECUTE FUNCTION verificar_divergencias_folha()
--
-- Causa raiz (mesma familia do fix de trigger_gerar_provisao): o corpo de
-- `verificar_divergencias_folha()` le `NEW.colaborador_id`, coluna que
-- `public.folhas_pagamento` nao tem. Medido:
--
--   select avg(total_proventos) from public.folhas_pagamento
--    where colaborador_id = '00000000-0000-0000-0000-000000000000'::uuid;
--   ERRO 42703: column "colaborador_id" does not exist
--
-- Como e um gatilho BEFORE sem bloco EXCEPTION, religar o gatilho sem corrigir
-- a funcao derrubaria TODO calculo de folha (status -> 'calculada'). Por isso
-- ele esta desligado e o alerta nunca funcionou: 0 das 4 folhas tem
-- alerta_calculo preenchido.
--
-- Outros tres defeitos no mesmo corpo, corrigidos aqui:
--   1. `LIMIT 3` aplicado ao agregado (que devolve 1 linha) nao limita a 3
--      competencias: a media saia de TODAS as folhas fechadas anteriores.
--   2. `media_anterior = 0` provocaria divisao por zero (22012).
--   3. Sem filtro de `tipo`, uma folha de 13o seria comparada com mensais e
--      alertaria sempre. `select distinct tipo` devolve: 13_segunda, mensal.
--   4. Base so com `status = 'fechada'` nunca encontraria historico: as 4 folhas
--      do canonico estao em 'paga' (3) e 'calculada' (1), nenhuma em 'fechada'.
--      Folha paga tambem esta fechada, entao a base aceita os dois estados.
--
-- Como a folha e por empresa/competencia/tipo (nao por colaborador), a
-- comparacao correta neste nivel e de proventos POR COLABORADOR contra a media
-- das 3 ultimas folhas fechadas da mesma empresa e do mesmo tipo. Sem essa
-- normalizacao, contratar 30% a mais de gente dispararia alerta salarial.
--
-- O bloco EXCEPTION e deliberado: alerta e informativo, nao pode impedir o
-- fechamento da folha. Falha vira WARNING no log do Postgres (visivel), nunca
-- erro silencioso.
--
-- Idempotente: CREATE OR REPLACE + ENABLE TRIGGER guardado por existencia.

CREATE OR REPLACE FUNCTION public.verificar_divergencias_folha()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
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
$function$;

COMMENT ON FUNCTION public.verificar_divergencias_folha() IS
  'Trigger BEFORE de folhas_pagamento: grava alerta_calculo quando os proventos por colaborador variam mais de 30% contra a media das 3 ultimas folhas fechadas da mesma empresa e tipo. Corrigido em 20261217030000 (lia NEW.colaborador_id, coluna inexistente).';

DO $guard$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.folhas_pagamento'::regclass
      AND tgname = 'trigger_alerta_divergencia'
      AND NOT tgisinternal
  ) THEN
    EXECUTE 'ALTER TABLE public.folhas_pagamento ENABLE TRIGGER trigger_alerta_divergencia';
  END IF;
END $guard$;
