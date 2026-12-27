-- Folha com líquido negativo só fecha depois de o RH decidir, com registro.
--
-- Acontece quando os descontos passam do que a pessoa tem a receber no mês, por
-- exemplo consignado ou pensão no mês de férias. O sistema não escolhe o que fazer:
-- mostra quem, quanto e quais descontos causaram, e o RH registra a decisão. A regra
-- de parcelar ou adiar aguarda o contador (27/12/2026).
--
-- A decisão vale para aquele líquido: se a folha for recalculada e o valor mudar, o RH
-- decide de novo. As decisões se acumulam; ninguém altera nem apaga.
-- O holerite recusava líquido negativo: uma pessoa nessa situação derrubava o cálculo
-- da folha inteira, sem dizer quem. Agora o cálculo termina, e quem barra é o fechamento.
-- O total da folha tinha a mesma recusa: numa empresa pequena a soma pode ficar negativa.
-- Proventos, descontos e tributos continuam sem aceitar negativo.
--
-- Não altera folha existente (0 itens negativos em 27/12/2026). Idempotente. Volta:
-- supabase/rollback/20261228160000_folha_liquido_negativo_com_decisao_rollback.sql

ALTER TABLE public.holerites DROP CONSTRAINT IF EXISTS chk_holerites_valores_nao_negativos;
ALTER TABLE public.holerites ADD CONSTRAINT chk_holerites_valores_nao_negativos CHECK (
    COALESCE(total_proventos, 0) >= 0 AND COALESCE(total_descontos, 0) >= 0
    AND COALESCE(valor_inss, 0) >= 0 AND COALESCE(valor_irrf, 0) >= 0 AND COALESCE(valor_fgts, 0) >= 0
  ) NOT VALID;

ALTER TABLE public.folhas_pagamento DROP CONSTRAINT IF EXISTS chk_folhas_totais_nao_negativos;
ALTER TABLE public.folhas_pagamento ADD CONSTRAINT chk_folhas_totais_nao_negativos CHECK (
    COALESCE(total_proventos, 0) >= 0 AND COALESCE(total_descontos, 0) >= 0
  ) NOT VALID;

CREATE TABLE IF NOT EXISTS public.folha_liquido_negativo (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  folha_id uuid NOT NULL REFERENCES public.folhas_pagamento(id),
  colaborador_id uuid NOT NULL REFERENCES public.colaboradores(id),
  empresa_id uuid NOT NULL REFERENCES public.empresas(id),
  valor_liquido numeric(14,2) NOT NULL CHECK (valor_liquido < 0),
  causas jsonb NOT NULL,
  decisao text NOT NULL CHECK (length(btrim(decisao)) >= 10),
  decidido_por uuid NOT NULL,
  decidido_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS folha_liquido_negativo_folha_ix
  ON public.folha_liquido_negativo (folha_id, colaborador_id);
COMMENT ON TABLE public.folha_liquido_negativo IS
  'Decisão do RH sobre cada líquido negativo da folha. Só cresce: gravada por registrar_liquido_negativo.';

ALTER TABLE public.folha_liquido_negativo ENABLE ROW LEVEL SECURITY;
-- service_role ganha tudo em tabela nova por padrão: sem tirar, gravaria decisão direto.
REVOKE ALL ON public.folha_liquido_negativo FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.folha_liquido_negativo TO authenticated, service_role;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public'
                  AND tablename = 'folha_liquido_negativo' AND policyname = 'folha_liquido_negativo_rh_le') THEN
    CREATE POLICY folha_liquido_negativo_rh_le ON public.folha_liquido_negativo
      FOR SELECT TO authenticated USING (public.pode_gerir_rh(empresa_id));
  END IF;
END $$;

-- Quem está negativo nesta folha, quanto, por quais descontos e o que já foi decidido.
-- INSS, IRRF e o que o recibo de férias já pagou não são causa: saem da lista.
CREATE OR REPLACE FUNCTION public.folha_liquidos_negativos(p_folha_id uuid)
RETURNS TABLE (colaborador_id uuid, nome text, valor_liquido numeric, causas jsonb, decisao text, decidido_em timestamptz)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_empresa uuid;
BEGIN
  SELECT f.empresa_id INTO v_empresa FROM public.folhas_pagamento AS f WHERE f.id = p_folha_id;
  IF v_empresa IS NULL OR NOT public.pode_gerir_rh(v_empresa) THEN
    RAISE EXCEPTION 'Sem permissão para esta folha.' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT i.colaborador_id, c.nome_completo::text, i.total_liquido,
         coalesce((SELECT jsonb_agg(jsonb_build_object('descricao', e ->> 'descricao', 'valor', (e ->> 'valor')::numeric)
                                    ORDER BY (e ->> 'valor')::numeric DESC)
                     FROM jsonb_array_elements(
                       CASE jsonb_typeof(i.detalhes -> 'detalheEventos')
                         WHEN 'array' THEN i.detalhes -> 'detalheEventos' ELSE '[]'::jsonb END) AS e
                    WHERE e ->> 'tipo' = 'desconto'
                      AND e ->> 'codigo' NOT IN ('5000', '5001', '1054', '1055', '5018', '5019')
                      AND (e ->> 'valor')::numeric > 0), '[]'::jsonb),
         d.decisao, d.decidido_em
    FROM public.folha_itens AS i
    JOIN public.colaboradores AS c ON c.id = i.colaborador_id
    LEFT JOIN LATERAL (
      SELECT n.decisao, n.decidido_em FROM public.folha_liquido_negativo AS n
       WHERE n.folha_id = i.folha_id AND n.colaborador_id = i.colaborador_id
         AND n.valor_liquido = round(i.total_liquido, 2)
       ORDER BY n.decidido_em DESC LIMIT 1) AS d ON true
   WHERE i.folha_id = p_folha_id AND round(i.total_liquido, 2) < 0
   ORDER BY i.total_liquido;
END;
$function$;

CREATE OR REPLACE FUNCTION public.registrar_liquido_negativo(p_folha_id uuid, p_colaborador_id uuid, p_decisao text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_folha record;
  v_negativo record;
  v_id uuid;
BEGIN
  SELECT f.id, f.empresa_id, f.status INTO v_folha FROM public.folhas_pagamento AS f WHERE f.id = p_folha_id;
  IF v_folha.id IS NULL OR NOT public.pode_gerir_rh(v_folha.empresa_id) THEN
    RAISE EXCEPTION 'Sem permissão para esta folha.' USING ERRCODE = '42501';
  END IF;
  IF v_folha.status IN ('fechada', 'paga') THEN
    RAISE EXCEPTION 'Esta folha já foi encerrada.' USING ERRCODE = 'P0001';
  END IF;
  IF length(btrim(coalesce(p_decisao, ''))) < 10 THEN
    RAISE EXCEPTION 'Escreva o que foi decidido (pelo menos 10 letras).' USING ERRCODE = '22023';
  END IF;
  SELECT n.* INTO v_negativo FROM public.folha_liquidos_negativos(p_folha_id) AS n
   WHERE n.colaborador_id = p_colaborador_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Esta pessoa não está com líquido negativo nesta folha.' USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO public.folha_liquido_negativo
    (folha_id, colaborador_id, empresa_id, valor_liquido, causas, decisao, decidido_por)
  VALUES (p_folha_id, p_colaborador_id, v_folha.empresa_id, round(v_negativo.valor_liquido, 2),
          v_negativo.causas, btrim(p_decisao), auth.uid())
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.folha_liquidos_negativos(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.registrar_liquido_negativo(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.folha_liquidos_negativos(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.registrar_liquido_negativo(uuid, uuid, text) TO authenticated;

-- A porta de baixo: vale para a função de fechar, para a API e para a chave de serviço.
CREATE OR REPLACE FUNCTION public.folha_negativa_nao_fecha()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_quantos integer;
BEGIN
  IF NEW.status IN ('fechada', 'paga') AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM NEW.status) THEN
    SELECT count(*) INTO v_quantos FROM public.folha_itens AS i
     WHERE i.folha_id = NEW.id AND round(i.total_liquido, 2) < 0
       AND NOT EXISTS (SELECT 1 FROM public.folha_liquido_negativo AS n
                        WHERE n.folha_id = i.folha_id AND n.colaborador_id = i.colaborador_id
                          AND n.valor_liquido = round(i.total_liquido, 2));
    IF v_quantos > 0 THEN
      RAISE EXCEPTION 'Folha não encerrada: % pessoa(s) com líquido negativo sem decisão do RH.', v_quantos
        USING ERRCODE = 'check_violation', HINT = 'FOLHA_LIQUIDO_NEGATIVO';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.folha_negativa_nao_fecha() FROM PUBLIC, anon, authenticated;

-- audit-migration-style: allow-silent-drop gatilho criado nesta migration; o drop so permite reaplicar
DROP TRIGGER IF EXISTS trg_folha_negativa_nao_fecha ON public.folhas_pagamento;
CREATE TRIGGER trg_folha_negativa_nao_fecha
  BEFORE INSERT OR UPDATE OF status ON public.folhas_pagamento
  FOR EACH ROW EXECUTE FUNCTION public.folha_negativa_nao_fecha();
