-- Desfaz a 20261229122000: retira as regras e a porta, e volta a lista de pessoas, a leitura de ausencias e as funcoes ao que eram.
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT tablename, policyname FROM pg_policies WHERE schemaname = 'public' AND policyname LIKE 'porta\_da\_equipe\_%' LOOP
    EXECUTE format('DROP POLICY %I ON public.%I', r.policyname, r.tablename);
  END LOOP;
END $$;
DROP FUNCTION IF EXISTS public.decidir_pedido_da_equipe(text, uuid, boolean, text);
DROP FUNCTION IF EXISTS public.pedidos_da_equipe();
CREATE OR REPLACE VIEW public.colaboradores_publicos
WITH (security_invoker = false, security_barrier = true) AS
SELECT c.id, c.empresa_id, c.nome_completo, c.cargo, c.departamento,
       CASE WHEN c.status::text IN ('ferias', 'afastado') AND current_user = 'authenticated'
                 AND c.user_id IS DISTINCT FROM auth.uid() AND NOT COALESCE(public.pode_gerir_rh(c.empresa_id), false)
            THEN ('ausente'::text)::public.status_colaborador ELSE c.status END AS status,
       c.foto_url, c.matricula
  FROM public.colaboradores c
 WHERE current_user IN ('postgres', 'service_role', 'supabase_admin')
    OR (current_user = 'authenticated' AND (c.user_id = auth.uid() OR public.pode_gerir_pessoas(c.empresa_id)));
COMMENT ON VIEW public.colaboradores_publicos IS
  'Diretorio de trabalho: id, nome, cargo, setor, situacao, foto e matricula. RH e gestor veem a empresa; os demais, a si mesmos. Para quem nao e do RH, ferias e afastado aparecem como ausente. Nao acrescentar dado pessoal.';

CREATE OR REPLACE VIEW public.ausencias_da_equipe
WITH (security_invoker = false, security_barrier = true) AS
SELECT p.id AS colaborador_id, p.empresa_id, p.nome_completo, a.data_inicio, a.data_fim
  FROM (SELECT f.colaborador_id, f.data_inicio, f.data_fim
          FROM public.ferias f
         WHERE NOT COALESCE(f.cancelado, false) AND f.status IN ('aprovada', 'agendada', 'em_gozo', 'concluida')
        UNION
        SELECT s.colaborador_id, s.data_inicio, COALESCE(s.data_fim_real, s.data_fim_prevista)
          FROM public.afastamentos s
         WHERE s.status IN ('ativo', 'prorrogado', 'encerrado')) a
  JOIN public.colaboradores_publicos p ON p.id = a.colaborador_id;
COMMENT ON VIEW public.ausencias_da_equipe IS
  'Ausencias por pessoa: so nome e datas. Nao acrescentar tipo, motivo, situacao nem valor: diria quem esta afastado por saude.';
CREATE OR REPLACE FUNCTION public.pode_decidir_ajuste_ponto(_empresa_id uuid, _colaborador_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  SELECT COALESCE(public.is_admin(auth.uid()), false)
      OR ((COALESCE(public.pode_gerir_rh(_empresa_id), false) OR COALESCE(public.pode_gerir_pessoas(_empresa_id), false))
          AND EXISTS (SELECT 1 FROM public.colaboradores eu WHERE eu.user_id = auth.uid() AND eu.status::text <> 'desligado')
          -- a mesma pessoa pode ter cadastro em mais de uma empresa: compara tambem o CPF
          AND NOT EXISTS (
            SELECT 1 FROM public.colaboradores eu JOIN public.colaboradores p ON p.id = _colaborador_id
             WHERE eu.user_id = auth.uid()
               AND (p.id = eu.id OR p.user_id = eu.user_id
                    OR NULLIF(regexp_replace(p.cpf, '\D', '', 'g'), '') = NULLIF(regexp_replace(eu.cpf, '\D', '', 'g'), ''))));
$function$
;
CREATE OR REPLACE FUNCTION public.programacao_ferias_aprovar_gestor(_id uuid)
 RETURNS ferias_programacao
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE r public.ferias_programacao;
BEGIN
  SELECT * INTO r FROM public.ferias_programacao WHERE id = _id FOR UPDATE;
  IF r.id IS NULL THEN RAISE EXCEPTION 'Programação não encontrada' USING ERRCODE='P0002'; END IF;
  IF NOT public.user_belongs_to_empresa(auth.uid(), r.empresa_id) THEN
    RAISE EXCEPTION 'Sem permissão de escopo' USING ERRCODE='42501';
  END IF;
  IF NOT (public.has_role(auth.uid(),'gestor') OR public.has_role(auth.uid(),'rh') OR public.has_role(auth.uid(),'admin')) THEN
    RAISE EXCEPTION 'Apenas gestor/RH pode aprovar' USING ERRCODE='42501';
  END IF;
  IF r.status NOT IN ('sugerido_gestor','rascunho') THEN
    RAISE EXCEPTION 'Status atual não permite aprovação do gestor: %', r.status USING ERRCODE='22023';
  END IF;

  UPDATE public.ferias_programacao
     SET status = 'aprovado_gestor', aprovado_gestor_por = auth.uid(), aprovado_gestor_em = now()
   WHERE id = _id
  RETURNING * INTO r;

  INSERT INTO public.audit_log_unified(source_table, entity, entity_id, action, user_id, empresa_id, payload)
  VALUES ('ferias_programacao', 'ferias_programacao', _id, 'APROVAR_GESTOR', auth.uid(), r.empresa_id, to_jsonb(r));
  RETURN r;
END $function$
;
CREATE OR REPLACE FUNCTION public.programacao_ferias_mover(_id uuid, _novo_mes integer, _nova_data_inicio date DEFAULT NULL::date)
 RETURNS TABLE(programacao ferias_programacao, aviso text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  r public.ferias_programacao;
  v_aviso TEXT := NULL;
  v_limite DATE;
BEGIN
  IF _novo_mes < 1 OR _novo_mes > 12 THEN
    RAISE EXCEPTION 'mês inválido' USING ERRCODE='22023';
  END IF;

  SELECT * INTO r FROM public.ferias_programacao WHERE id = _id FOR UPDATE;
  IF r.id IS NULL THEN RAISE EXCEPTION 'Programação não encontrada' USING ERRCODE='P0002'; END IF;
  IF NOT public.user_belongs_to_empresa(auth.uid(), r.empresa_id) THEN
    RAISE EXCEPTION 'Sem permissão de escopo' USING ERRCODE='42501';
  END IF;
  IF NOT (public.has_role(auth.uid(),'gestor') OR public.has_role(auth.uid(),'rh') OR public.has_role(auth.uid(),'admin')) THEN
    RAISE EXCEPTION 'Apenas gestor/RH pode mover' USING ERRCODE='42501';
  END IF;
  IF r.status IN ('convertido','cancelado','rejeitado') THEN
    RAISE EXCEPTION 'Não é possível mover programação no status %', r.status USING ERRCODE='22023';
  END IF;

  -- Aviso: Art. 137 CLT (dobra) — se período aquisitivo tem data_limite_concessao anterior ao fim do novo mês
  IF r.periodo_aquisitivo_id IS NOT NULL THEN
    SELECT data_limite_concessao INTO v_limite
      FROM public.periodos_aquisitivos WHERE id = r.periodo_aquisitivo_id;
    IF v_limite IS NOT NULL AND make_date(r.ano, _novo_mes, 1) > v_limite THEN
      v_aviso := 'Atenção: mês selecionado ultrapassa a data limite de concessão (Art. 137 CLT — férias em dobra).';
    END IF;
  END IF;

  UPDATE public.ferias_programacao
     SET mes_previsto = _novo_mes,
         data_inicio_prevista = COALESCE(_nova_data_inicio, NULL),
         data_fim_prevista = CASE
           WHEN _nova_data_inicio IS NOT NULL THEN (_nova_data_inicio + (r.dias_previstos - 1) * INTERVAL '1 day')::date
           ELSE NULL END
   WHERE id = _id
  RETURNING * INTO r;

  INSERT INTO public.audit_log_unified(source_table, entity, entity_id, action, user_id, empresa_id, payload)
  VALUES ('ferias_programacao', 'ferias_programacao', _id, 'MOVER', auth.uid(), r.empresa_id,
          jsonb_build_object('novo_mes', _novo_mes, 'nova_data_inicio', _nova_data_inicio, 'aviso', v_aviso));

  programacao := r; aviso := v_aviso; RETURN NEXT;
END $function$
;
CREATE OR REPLACE FUNCTION public.programacao_ferias_rejeitar(_id uuid, _motivo text)
 RETURNS ferias_programacao
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE r public.ferias_programacao;
BEGIN
  SELECT * INTO r FROM public.ferias_programacao WHERE id = _id FOR UPDATE;
  IF r.id IS NULL THEN RAISE EXCEPTION 'Programação não encontrada' USING ERRCODE='P0002'; END IF;
  IF NOT public.user_belongs_to_empresa(auth.uid(), r.empresa_id) THEN
    RAISE EXCEPTION 'Sem permissão de escopo' USING ERRCODE='42501';
  END IF;
  IF NOT (public.has_role(auth.uid(),'gestor') OR public.has_role(auth.uid(),'rh') OR public.has_role(auth.uid(),'admin')) THEN
    RAISE EXCEPTION 'Sem permissão' USING ERRCODE='42501';
  END IF;
  IF r.status IN ('convertido','cancelado') THEN
    RAISE EXCEPTION 'Programação já finalizada: %', r.status USING ERRCODE='22023';
  END IF;

  UPDATE public.ferias_programacao
     SET status = 'rejeitado', rejeitado_por = auth.uid(), rejeitado_em = now(), rejeitado_motivo = _motivo
   WHERE id = _id
  RETURNING * INTO r;

  INSERT INTO public.audit_log_unified(source_table, entity, entity_id, action, user_id, empresa_id, payload)
  VALUES ('ferias_programacao', 'ferias_programacao', _id, 'REJEITAR', auth.uid(), r.empresa_id, jsonb_build_object('motivo', _motivo));
  RETURN r;
END $function$
;
CREATE OR REPLACE FUNCTION public.get_colaborador_banco_horas(p_colaborador_id uuid)
 RETURNS integer
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_saldo_total INTEGER := 0;
    v_empresa_id uuid;
BEGIN
    SELECT empresa_id INTO v_empresa_id FROM public.colaboradores WHERE id = p_colaborador_id;
    IF NOT (public.sou_o_colaborador(p_colaborador_id)
            OR public.pode_gerir_rh(v_empresa_id)
            OR public.pode_gerir_pessoas(v_empresa_id)) THEN
        RAISE EXCEPTION 'Sem permissão para este saldo de banco de horas';
    END IF;

    SELECT
        COALESCE(SUM(
            EXTRACT(EPOCH FROM (COALESCE(horas_extras, '00:00:00'::interval) - COALESCE(horas_falta, '00:00:00'::interval))) / 60
        )::INTEGER, 0)
    INTO v_saldo_total
    FROM public.registros_ponto
    WHERE colaborador_id = p_colaborador_id
    AND aprovado = true;

    RETURN v_saldo_total;
END;
$function$
;
COMMENT ON FUNCTION public.pode_decidir_ajuste_ponto(uuid, uuid) IS 'Decisao sobre ponto, banco de horas, hora extra e despesa de uma pessoa: administrador; RH e gestor da empresa com login ligado a um cadastro, nunca pela propria pessoa.';
CREATE OR REPLACE FUNCTION public.colaboradores_visiveis()
 RETURNS SETOF colaboradores
 LANGUAGE sql
 STABLE SECURITY DEFINER ROWS 200
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  -- Integracao (service_role), rotina do banco, RH da empresa ou a propria pessoa: inteiro.
  SELECT c.* FROM public.colaboradores c
   WHERE auth.role() = 'service_role'
      OR (auth.role() IS NULL AND session_user IN ('postgres', 'supabase_admin'))
      OR c.user_id = auth.uid()
      OR public.pode_gerir_rh(c.empresa_id)
  UNION ALL
  SELECT (jsonb_populate_record(NULL::public.colaboradores, jsonb_build_object(
            'id', c.id, 'empresa_id', c.empresa_id, 'user_id', c.user_id,
            'nome_completo', c.nome_completo, 'nome_social', c.nome_social, 'foto_url', c.foto_url,
            'matricula', c.matricula, 'email_corporativo', c.email_corporativo, 'status', CASE WHEN c.status::text IN ('ferias', 'afastado') THEN 'ausente' ELSE c.status::text END,
            'cargo', c.cargo, 'cargo_id', c.cargo_id, 'departamento', c.departamento,
            'supervisor_id', c.supervisor_id, 'gestor_ferias_id', c.gestor_ferias_id, 'time_id', c.time_id,
            'unidade', c.unidade, 'local_trabalho', c.local_trabalho, 'local_trabalho_id', c.local_trabalho_id,
            'data_admissao', c.data_admissao, 'data_desligamento', c.data_desligamento,
            'jornada_id', c.jornada_id, 'jornada_semanal', c.jornada_semanal,
            'jornada_horas_mensais', c.jornada_horas_mensais, 'horario_entrada', c.horario_entrada,
            'horario_saida', c.horario_saida, 'intervalo_minutos', c.intervalo_minutos,
            'created_at', c.created_at, 'updated_at', c.updated_at, 'version', c.version))).*
    FROM public.colaboradores c
   WHERE auth.role() = 'authenticated'
     AND c.user_id IS DISTINCT FROM auth.uid()
     AND public.pode_gerir_pessoas(c.empresa_id)
     AND NOT public.pode_gerir_rh(c.empresa_id);
$function$
;
