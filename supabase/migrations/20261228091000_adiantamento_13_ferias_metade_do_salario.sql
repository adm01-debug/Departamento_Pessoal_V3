-- 1ª parcela do 13º paga junto com as férias.
--
-- 1) Valor. A função multiplicava metade do salário pelos meses decorridos do ano
--    até as férias: férias em fevereiro, salário de R$ 3.000,00, dava R$ 250,00.
--    A norma manda pagar metade do salário (R$ 1.500,00); só quem foi admitido no
--    próprio ano recebe proporcional (Lei 4.749/1965, art. 2º; Decreto
--    10.854/2021, arts. 78 e 79).
-- 2) Trilha. A função gravava em `audit_log_unified.actor_id`, coluna que não
--    existe (o nome é `user_id`): todo pedido falhava e nada era salvo.
-- 3) FGTS. A 1ª parcela não tem INSS nem IRRF, mas tem FGTS no mês do pagamento
--    (Lei 8.036/1990, art. 15). A rubrica 1056 estava fora da base.
--
-- 4) Quem pede: a própria pessoa, ou quem gere pessoas na empresa (administrador, RH,
--    gestor). O valor só volta na resposta para a própria pessoa. E só vale para
--    férias que ainda não começaram, não foram pagas nem enviadas para a
--    contabilidade: depois disso a folha descontaria uma parcela que ninguém recebeu.
-- 5) Rubricas 5018 e 5019: o que o recibo de férias já pagou, descontado na folha do mês.
--
-- Não recalcula férias já pedidas nem folha já calculada (0 férias com
-- adiantamento em 27/12/2026). O resto da função é o texto vivo no banco,
-- lido em 27/12/2026. Idempotente. Volta:
-- supabase/rollback/20261228091000_adiantamento_13_ferias_metade_do_salario_rollback.sql

CREATE OR REPLACE FUNCTION public.solicitar_adiantamento_13_ferias(p_ferias_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_ferias RECORD;
  v_ano INT;
  v_salario NUMERIC;
  v_meses NUMERIC;
  v_valor NUMERIC;
  v_ja_existe BOOLEAN;
  v_uid UUID := auth.uid();
  v_propria BOOLEAN;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Não autenticado' USING ERRCODE = '42501';
  END IF;

  SELECT f.*, c.salario_base AS c_salario, c.data_admissao AS c_admissao, c.user_id AS c_user_id
    INTO v_ferias
  FROM public.ferias f
  JOIN public.colaboradores c ON c.id = f.colaborador_id
  WHERE f.id = p_ferias_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Férias não encontrada' USING ERRCODE = 'P0002';
  END IF;

  -- Autorização: a própria pessoa ou quem gere pessoas na empresa
  v_propria := v_ferias.c_user_id IS NOT NULL AND v_ferias.c_user_id = v_uid;
  IF NOT (v_propria OR public.pode_gerir_pessoas(v_ferias.empresa_id)) THEN
    RAISE EXCEPTION 'Sem permissão' USING ERRCODE = '42501';
  END IF;

  IF v_ferias.cancelado IS TRUE OR COALESCE(v_ferias.status::text, 'solicitada')
       NOT IN ('solicitada', 'em_analise', 'pendente_aprovacao', 'aprovada', 'agendada') THEN
    RAISE EXCEPTION 'A 1ª parcela do 13º só pode ser pedida para férias que ainda vão acontecer (situação: %)',
      CASE WHEN v_ferias.cancelado THEN 'cancelada' ELSE v_ferias.status::text END USING ERRCODE = 'P0001';
  END IF;
  IF v_ferias.pagamento_confirmado_em IS NOT NULL THEN
    RAISE EXCEPTION 'O recibo destas férias já foi pago: a 1ª parcela do 13º tem de ser pedida antes do pagamento'
      USING ERRCODE = 'P0001';
  END IF;
  IF v_ferias.data_inicio <= (now() AT TIME ZONE 'America/Sao_Paulo')::date THEN
    RAISE EXCEPTION 'Estas férias já começaram: a 1ª parcela do 13º tem de ser pedida antes do início'
      USING ERRCODE = 'P0001';
  END IF;
  IF v_ferias.enviado_contabilidade IS TRUE THEN
    RAISE EXCEPTION 'Férias já enviadas para a contabilidade: a 1ª parcela do 13º tem de ser pedida antes do envio'
      USING ERRCODE = 'P0001';
  END IF;

  v_ano := EXTRACT(YEAR FROM v_ferias.data_inicio)::INT;

  -- Prazo legal: solicitação até 31/janeiro do ano do gozo
  IF CURRENT_DATE > make_date(v_ano, 1, 31) AND v_ferias.data_inicio > CURRENT_DATE THEN
    -- permite se férias já em curso não faz sentido, então bloqueia após jan
    RAISE EXCEPTION 'Prazo legal expirado (Lei 4.749/65 Art. 2º §2º: solicitar até 31/jan de %)', v_ano
      USING ERRCODE = 'P0001';
  END IF;

  -- Impedir duplicidade no ano
  SELECT EXISTS (
    SELECT 1 FROM public.ferias
    WHERE colaborador_id = v_ferias.colaborador_id
      AND adiantamento_13o = true
      AND adiantamento_13_ano_exercicio = v_ano
      AND id <> p_ferias_id
  ) INTO v_ja_existe;

  IF v_ja_existe THEN
    RAISE EXCEPTION 'Colaborador já recebeu adiantamento do 13º em %', v_ano
      USING ERRCODE = 'P0001';
  END IF;

  -- Lei 4.749/1965, art. 2º; Decreto 10.854/2021, arts. 78 e 79: o adiantamento é
  -- METADE do salário do mês anterior. Só quem foi admitido no próprio ano recebe
  -- proporcional: metade de 1/12 por mês de serviço, e 15 dias valem o mês.
  v_salario := COALESCE(v_ferias.c_salario, 0);
  IF v_ferias.c_admissao IS NOT NULL AND v_ferias.c_admissao >= make_date(v_ano, 1, 1) THEN
    SELECT count(*) INTO v_meses
      FROM generate_series(
             date_trunc('month', v_ferias.c_admissao)::timestamp,
             date_trunc('month', v_ferias.data_inicio)::timestamp,
             interval '1 month') AS m
     WHERE LEAST((m + interval '1 month')::date, v_ferias.data_inicio)
           - GREATEST(m::date, v_ferias.c_admissao) >= 15;
  ELSE
    v_meses := 12;
  END IF;
  v_valor := ROUND((v_salario * v_meses / 12.0) * 0.5, 2);

  UPDATE public.ferias
     SET adiantamento_13o = true,
         adiantamento_13 = true,
         valor_adiantamento_13 = v_valor,
         adiantamento_13_solicitado_em = now(),
         adiantamento_13_solicitado_por = v_uid,
         adiantamento_13_ano_exercicio = v_ano
   WHERE id = p_ferias_id;

  INSERT INTO public.audit_log_unified (
    empresa_id, user_id, action, source_table, entity, entity_id, payload
  ) VALUES (
    v_ferias.empresa_id, v_uid, 'ferias.adiantamento_13.solicitado', 'ferias',
    'ferias', p_ferias_id,
    jsonb_build_object('ano', v_ano, 'valor', v_valor, 'meses_avos', v_meses)
  );

  RETURN jsonb_build_object('ok', true, 'ano', v_ano, 'meses_avos', v_meses,
    'valor', CASE WHEN v_propria THEN v_valor END);
END;
$function$;

INSERT INTO public.rubricas_folha
  (codigo, descricao, tipo, incide_inss, incide_irrf, incide_fgts, automatico, ativo, empresa_id)
VALUES
  ('5018', 'Férias já pagas no recibo', 'desconto', false, false, false, true, true, NULL),
  ('5019', '1ª parcela do 13º já paga com as férias', 'desconto', false, false, false, true, true, NULL)
ON CONFLICT (codigo) WHERE empresa_id IS NULL DO UPDATE SET ativo = true;

UPDATE public.rubricas_folha
   SET incide_fgts = true, updated_at = now()
 WHERE codigo = '1056' AND incide_fgts IS DISTINCT FROM true;
