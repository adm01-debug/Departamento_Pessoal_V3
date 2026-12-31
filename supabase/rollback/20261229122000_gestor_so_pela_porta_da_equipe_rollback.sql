-- Desfaz a 20261229122000: retira as regras e a porta, e volta a lista de pessoas, a leitura de ausencias e as funcoes ao que eram.
-- Transacao obrigatoria: a recusa (RAISE EXCEPTION) cancela tudo; sem isto o psql seguia
-- e executava os comandos seguintes. Rodar com: psql -v ON_ERROR_STOP=1 --single-transaction
\set ON_ERROR_STOP on
BEGIN;

DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT tablename, policyname FROM pg_policies WHERE schemaname = 'public' AND policyname LIKE 'porta\_da\_equipe\_%' LOOP
    EXECUTE format('DROP POLICY %I ON public.%I', r.policyname, r.tablename);
  END LOOP;
END $$;
DROP POLICY IF EXISTS despesa_paga_fica ON public.despesas;
DROP POLICY IF EXISTS medida_por_outra_pessoa_altera ON public.medidas_disciplinares;
DROP POLICY IF EXISTS medida_por_outra_pessoa_exclui ON public.medidas_disciplinares;
DROP TRIGGER IF EXISTS trg_ajuste_do_dia_decisao ON public.ajustes_ponto;
DROP FUNCTION IF EXISTS public.fn_ajuste_do_dia_decisao();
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
          AND NOT public.sou_esta_pessoa(_colaborador_id));
$function$;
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
END $function$;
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
END $function$;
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
END $function$;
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
$function$;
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
$function$;
CREATE OR REPLACE FUNCTION public.colaborador_usa_relogio_por_id(_colaborador_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_empresa_id uuid;
  v_user_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE = '42501';
  END IF;

  SELECT c.empresa_id, c.user_id INTO v_empresa_id, v_user_id
  FROM public.colaboradores c
  WHERE c.id = _colaborador_id;

  IF v_empresa_id IS NULL THEN
    RAISE EXCEPTION 'Colaborador não encontrado' USING ERRCODE = '42501';
  END IF;

  -- COALESCE: qualquer termo NULL (ex.: user_id vazio) conta como "não".
  IF NOT COALESCE(public.sou_o_colaborador(_colaborador_id)
                  OR (v_user_id IS NOT NULL AND v_user_id = auth.uid())
                  OR public.pode_gerir_rh(v_empresa_id)
                  OR public.pode_gerir_pessoas(v_empresa_id), false) THEN
    RAISE EXCEPTION 'Sem permissão para consultar este colaborador' USING ERRCODE = '42501';
  END IF;

  RETURN public.ponto_rep_colaborador_usa_relogio(_colaborador_id);
END;
$function$;
CREATE OR REPLACE FUNCTION public.fn_despesa_propria_so_comprovante()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_livres text[] := ARRAY['comprovante_url', 'updated_at'];
BEGIN
  -- o cancelamento passa por cancelar_despesa_propria, que roda com o dono
  IF current_user <> 'authenticated' AND OLD.status IN ('rascunho', 'pendente') AND NEW.status = 'cancelado' THEN
    v_livres := v_livres || ARRAY['status'];
  END IF;
  IF auth.role() = 'authenticated' AND NOT COALESCE(public.pode_gerir_pessoas(OLD.empresa_id), false)
     AND to_jsonb(NEW) - v_livres IS DISTINCT FROM to_jsonb(OLD) - v_livres THEN
    RAISE EXCEPTION 'na propria despesa so o comprovante muda' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$function$;
CREATE OR REPLACE FUNCTION public.pode_ver_arquivo_de_pessoa(_bucket text, _nome text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  SELECT COALESCE(public.pode_gerir_rh(public.storage_path_empresa_id(_nome)), false)
      OR EXISTS (SELECT 1 FROM public.admissoes a
                  WHERE a.id = public.storage_path_admissao_id(_nome) AND public.pode_gerir_rh(a.empresa_id))
      -- {empresa}/{colaborador}/...
      OR EXISTS (SELECT 1 FROM public.colaboradores c
                  WHERE c.id::text = split_part(_nome, '/', 2) AND c.user_id = auth.uid())
      -- {empresa}/{ferias}.pdf: a pessoa assina o proprio aviso
      OR (_bucket = 'ferias-avisos' AND EXISTS (
            SELECT 1 FROM public.ferias f
             WHERE f.id::text = split_part(split_part(_nome, '/', 2), '.', 1) AND public.sou_o_colaborador(f.colaborador_id)))
      -- {empresa}/{medida}/... e {empresa}/{medida}.pdf
      OR (_bucket IN ('medidas-contestacoes', 'medidas-disciplinares') AND EXISTS (
            SELECT 1 FROM public.medidas_disciplinares m
             WHERE m.id::text = split_part(split_part(_nome, '/', 2), '.', 1) AND public.sou_o_colaborador(m.colaborador_id)))
      -- {empresa}/{despesa}/...: quem aprova (gestor) e quem pediu
      OR (_bucket = 'comprovantes-despesas' AND (
            COALESCE(public.pode_gerir_pessoas(public.storage_path_empresa_id(_nome)), false)
            OR EXISTS (SELECT 1 FROM public.despesas d
                        WHERE d.id::text = split_part(_nome, '/', 2) AND public.sou_o_colaborador(d.colaborador_id))));
$function$;
CREATE OR REPLACE FUNCTION public.medida_aprovar(_medida_id uuid, _observacao text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_medida record; v_uid uuid := auth.uid(); v_prox text; v_requer_juridico boolean;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'não autenticado'; END IF;
  SELECT * INTO v_medida FROM public.medidas_disciplinares WHERE id = _medida_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'medida não encontrada'; END IF;
  IF NOT (COALESCE(public.pode_gerir_rh(v_medida.empresa_id), false) OR (v_medida.status_workflow = 'aguardando_gestor' AND COALESCE(public.pode_gerir_pessoas(v_medida.empresa_id), false))) THEN
    RAISE EXCEPTION 'acesso negado';
  END IF;
  v_requer_juridico := v_medida.tipo IN ('suspensao','justa_causa')
                    OR v_medida.gravidade IN ('grave','gravissima');
  IF v_medida.status_workflow = 'aguardando_gestor' THEN
    v_prox := 'aguardando_rh';
    UPDATE public.medidas_disciplinares
       SET status_workflow = v_prox, aprovado_gestor_por = v_uid,
           aprovado_gestor_em = now(), updated_at = now()
     WHERE id = _medida_id;
  ELSIF v_medida.status_workflow = 'aguardando_rh' THEN
    v_prox := CASE WHEN v_requer_juridico THEN 'aguardando_juridico' ELSE 'aplicada' END;
    UPDATE public.medidas_disciplinares
       SET status_workflow = v_prox, aprovado_rh_por = v_uid, aprovado_rh_em = now(),
           data_aprovacao = COALESCE(data_aprovacao, now()),
           aprovador_id = COALESCE(aprovador_id, v_uid), updated_at = now()
     WHERE id = _medida_id;
  ELSIF v_medida.status_workflow = 'aguardando_juridico' THEN
    v_prox := 'aplicada';
    UPDATE public.medidas_disciplinares
       SET status_workflow = v_prox, aprovado_juridico_por = v_uid,
           aprovado_juridico_em = now(), updated_at = now()
     WHERE id = _medida_id;
  ELSE
    RAISE EXCEPTION 'status atual não permite aprovação (%)', v_medida.status_workflow;
  END IF;
  INSERT INTO public.medidas_disciplinares_workflow_log
    (medida_id, empresa_id, de_status, para_status, acao, ator_id, observacao)
    VALUES (_medida_id, v_medida.empresa_id, v_medida.status_workflow, v_prox, 'aprovar', v_uid, _observacao);
  RETURN jsonb_build_object('ok', true, 'status', v_prox);
END; $function$;
CREATE OR REPLACE FUNCTION public.medida_rejeitar(_medida_id uuid, _motivo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_medida record; v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'não autenticado'; END IF;
  IF _motivo IS NULL OR length(trim(_motivo)) < 5 THEN
    RAISE EXCEPTION 'motivo da rejeição obrigatório (mín. 5 caracteres)';
  END IF;
  SELECT * INTO v_medida FROM public.medidas_disciplinares WHERE id = _medida_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'medida não encontrada'; END IF;
  IF NOT (COALESCE(public.pode_gerir_rh(v_medida.empresa_id), false) OR (v_medida.status_workflow = 'aguardando_gestor' AND COALESCE(public.pode_gerir_pessoas(v_medida.empresa_id), false))) THEN
    RAISE EXCEPTION 'acesso negado';
  END IF;
  IF v_medida.status_workflow NOT IN ('aguardando_gestor','aguardando_rh','aguardando_juridico') THEN
    RAISE EXCEPTION 'só é possível rejeitar medidas em fluxo de aprovação';
  END IF;
  UPDATE public.medidas_disciplinares
     SET status_workflow = 'rejeitada', rejeitado_por = v_uid,
         rejeitado_em = now(), motivo_rejeicao = _motivo, updated_at = now()
   WHERE id = _medida_id;
  INSERT INTO public.medidas_disciplinares_workflow_log
    (medida_id, empresa_id, de_status, para_status, acao, ator_id, observacao)
    VALUES (_medida_id, v_medida.empresa_id, v_medida.status_workflow, 'rejeitada', 'rejeitar', v_uid, _motivo);
  RETURN jsonb_build_object('ok', true, 'status', 'rejeitada');
END; $function$;
CREATE OR REPLACE FUNCTION public.corrigir_batida_ponto(p_batida_id uuid, p_motivo text, p_hora time without time zone DEFAULT NULL::time without time zone, p_tipo text DEFAULT NULL::text)
 RETURNS batidas_ponto
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v public.batidas_ponto;
  v_motivo text := btrim(COALESCE(p_motivo, ''));
  v_nova uuid;
BEGIN
  SELECT * INTO v FROM public.batidas_ponto WHERE id = p_batida_id FOR UPDATE;
  IF NOT FOUND OR NOT public.pode_decidir_ajuste_ponto(v.empresa_id, v.colaborador_id) THEN
    RAISE EXCEPTION 'Sem permissão para corrigir esta batida.' USING ERRCODE = '42501';
  END IF;
  IF length(v_motivo) < 5 THEN
    RAISE EXCEPTION 'Informe o motivo da correção.' USING ERRCODE = '22023';
  END IF;
  IF p_tipo IS NOT NULL AND p_tipo NOT IN ('entrada', 'saida') THEN
    RAISE EXCEPTION 'Tipo de batida inválido.' USING ERRCODE = '22023';
  END IF;
  IF v.desconsiderada_em IS NOT NULL THEN
    RAISE EXCEPTION 'Esta batida já foi corrigida.' USING ERRCODE = '22023';
  END IF;
  IF p_hora IS NOT NULL OR p_tipo IS NOT NULL THEN
    IF (COALESCE(p_hora, v.hora), COALESCE(p_tipo, v.tipo)) = (v.hora, v.tipo) THEN
      RAISE EXCEPTION 'A correção é igual à batida atual.' USING ERRCODE = '22023';
    END IF;
    v_nova := public.fn_batida_de_correcao(v.colaborador_id, v.empresa_id, v.data, COALESCE(p_hora, v.hora), COALESCE(p_tipo, v.tipo),
      v_motivo, jsonb_build_object('corrige_batida', v.id));
  END IF;
  PERFORM public.fn_batida_desconsiderar(v.id, v_nova, v_motivo);
  SELECT * INTO v FROM public.batidas_ponto WHERE id = COALESCE(v_nova, p_batida_id);
  RETURN v;
END
$function$;
CREATE OR REPLACE FUNCTION public.verificar_pin_quiosque(p_colaborador_id uuid, p_pin text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE
  v_row public.colaboradores_pin%ROWTYPE;
  v_uid uuid := auth.uid();
  v_empresa_id uuid;
  v_origem text;
  v_tent public.colaboradores_pin_origem%ROWTYPE;
  v_origens_bloqueadas integer;
  v_ok boolean;
BEGIN
  -- Escopo por empresa: so quando ha sessao. Chamada sem sessao (bridge)
  -- segue protegida apenas pelo lockout por origem.
  IF v_uid IS NOT NULL THEN
    SELECT c.empresa_id INTO v_empresa_id FROM public.colaboradores c WHERE c.id = p_colaborador_id;
    IF v_empresa_id IS NULL
       OR NOT EXISTS (
         SELECT 1 FROM public.get_user_empresas(v_uid) ue WHERE ue = v_empresa_id
       ) THEN
      RAISE EXCEPTION 'SEM_ACESSO_AO_COLABORADOR' USING ERRCODE = 'P0001';
    END IF;
  END IF;

  SELECT * INTO v_row FROM public.colaboradores_pin WHERE colaborador_id = p_colaborador_id;
  IF NOT FOUND THEN
    RETURN false;
  END IF;

  IF v_row.locked_until IS NOT NULL AND v_row.locked_until > now() THEN
    RAISE EXCEPTION 'PIN_BLOQUEADO' USING ERRCODE = 'P0001';
  END IF;

  -- Identidade da origem. Sem sessao, o hash do PIN apresentado agrupa as
  -- tentativas da mesma "senha tentada" -- nunca da o PIN a quem le a tabela.
  v_origem := COALESCE(v_uid::text, 'anon:' || encode(digest(p_pin, 'sha256'), 'hex'));

  SELECT * INTO v_tent
    FROM public.colaboradores_pin_origem
   WHERE colaborador_id = p_colaborador_id AND origem = v_origem;

  IF FOUND AND v_tent.locked_until IS NOT NULL AND v_tent.locked_until > now() THEN
    RAISE EXCEPTION 'PIN_BLOQUEADO' USING ERRCODE = 'P0001';
  END IF;

  v_ok := (crypt(p_pin, v_row.pin_hash) = v_row.pin_hash);

  IF v_ok THEN
    UPDATE public.colaboradores_pin
      SET failed_attempts = 0, locked_until = NULL
      WHERE colaborador_id = p_colaborador_id;
    DELETE FROM public.colaboradores_pin_origem WHERE colaborador_id = p_colaborador_id;
    RETURN true;
  END IF;

  INSERT INTO public.colaboradores_pin_origem AS t (colaborador_id, origem, failed_attempts, locked_until)
  VALUES (
    p_colaborador_id,
    v_origem,
    1,
    CASE WHEN 1 >= 5 THEN now() + interval '5 minutes' ELSE NULL END
  )
  ON CONFLICT (colaborador_id, origem) DO UPDATE
    SET failed_attempts = t.failed_attempts + 1,
        locked_until = CASE WHEN t.failed_attempts + 1 >= 5
                            THEN now() + interval '5 minutes' ELSE NULL END,
        updated_at = now();

  -- Lockout global so quando varias origens distintas ja erraram 5 vezes:
  -- uma unica origem mal-intencionada nao consegue travar o colaborador.
  SELECT count(*) INTO v_origens_bloqueadas
    FROM public.colaboradores_pin_origem
   WHERE colaborador_id = p_colaborador_id
     AND failed_attempts >= 5;

  UPDATE public.colaboradores_pin
    SET failed_attempts = v_origens_bloqueadas,
        locked_until = CASE WHEN v_origens_bloqueadas >= 5
                            THEN now() + interval '5 minutes' ELSE NULL END
    WHERE colaborador_id = p_colaborador_id;

  RETURN false;
END;
$function$;
CREATE OR REPLACE FUNCTION public.registrar_batida_ponto(p_colaborador_id uuid, p_empresa_id uuid, p_data date, p_hora time without time zone, p_tipo text, p_origem text DEFAULT 'web'::text, p_latitude numeric DEFAULT NULL::numeric, p_longitude numeric DEFAULT NULL::numeric, p_precisao_metros integer DEFAULT NULL::integer, p_dispositivo_id text DEFAULT 'web-browser'::text, p_dentro_raio boolean DEFAULT true, p_timezone text DEFAULT 'America/Sao_Paulo'::text, p_hash_integridade text DEFAULT NULL::text, p_foto_biometria_url text DEFAULT NULL::text, p_metadata jsonb DEFAULT NULL::jsonb)
 RETURNS batidas_ponto
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_ordem integer;
  v_batida public.batidas_ponto;
  v_real_empresa_id uuid;
  v_config public.configuracoes_ponto;
  v_local public.locais_trabalho;
  v_local_id uuid;
  v_dentro boolean := true;
  v_distancia numeric;
  v_data date := p_data;
  v_hora time := p_hora;
  v_motivo text := NULLIF(btrim(p_metadata ->> 'motivo_ajuste'), '');
BEGIN
  SELECT empresa_id, local_trabalho_id INTO v_real_empresa_id, v_local_id
    FROM public.colaboradores WHERE id = p_colaborador_id;
  IF v_real_empresa_id IS NULL OR v_real_empresa_id <> p_empresa_id THEN
    RAISE EXCEPTION 'Empresa informada nao corresponde ao colaborador';
  END IF;

  IF p_tipo IS NULL OR p_tipo NOT IN ('entrada', 'saida') THEN
    RAISE EXCEPTION 'Tipo de batida inválido.' USING ERRCODE = '22023';
  END IF;
  IF NOT (public.sou_o_colaborador(p_colaborador_id)
          OR public.pode_gerir_rh(p_empresa_id)
          OR public.pode_gerir_pessoas(p_empresa_id)) THEN
    RAISE EXCEPTION 'Sem permissao para registrar ponto deste colaborador';
  END IF;

  -- Vale o relógio do servidor. Data e hora informadas só entram como correção: com motivo, e por quem pode
  -- decidir o ajuste desta pessoa (RH, ou o gestor para a equipe). Para os demais, horário diferente é pedido de ajuste.
  IF v_motivo IS NOT NULL THEN
    IF NOT public.pode_decidir_ajuste_ponto(p_empresa_id, p_colaborador_id) THEN
      RAISE EXCEPTION 'Horário diferente do atual é pedido de ajuste de ponto.' USING ERRCODE = '42501';
    END IF;
    IF v_data IS NULL OR v_hora IS NULL OR (v_data + v_hora) > (now() AT TIME ZONE 'America/Sao_Paulo') + interval '5 minutes' THEN
      RAISE EXCEPTION 'Informe data e hora que já passaram.' USING ERRCODE = '22023';
    END IF;
  ELSE
    v_data := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
    v_hora := date_trunc('minute', now() AT TIME ZONE 'America/Sao_Paulo')::time;
  END IF;
  IF public.ponto_periodo_fechado(v_data) THEN
    RAISE EXCEPTION 'Período de ponto fechado: a batida não pode ser incluída.' USING ERRCODE = 'check_violation';
  END IF;

  -- Geofence conferido aqui, nunca confiando em p_dentro_raio.
  SELECT * INTO v_config FROM public.configuracoes_ponto WHERE empresa_id = p_empresa_id LIMIT 1;

  IF COALESCE(v_config.exige_geolocalizacao, false) THEN
    IF p_latitude IS NULL OR p_longitude IS NULL THEN
      v_dentro := false;
    ELSE
      SELECT * INTO v_local FROM public.locais_trabalho WHERE id = v_local_id;

      IF v_local.id IS NULL OR v_local.latitude IS NULL OR v_local.longitude IS NULL THEN
        INSERT INTO public.conformidade_ponto_logs (empresa_id, tipo_alerta, descricao, severidade)
        VALUES (p_empresa_id, 'geofencing',
                'Local de trabalho do colaborador sem coordenada cadastrada; geofence nao pode ser conferido.',
                'media');
      ELSE
        v_distancia := public.ponto_distancia_metros(
          v_local.latitude, v_local.longitude, p_latitude, p_longitude);
        v_dentro := v_distancia <= COALESCE(v_config.raio_maximo_metros, 200);
      END IF;
    END IF;
  END IF;

  PERFORM pg_advisory_xact_lock(
    hashtext(p_colaborador_id::text || v_data::text)
  );

  -- 1 a 12 sao as posicoes do relogio: o lancamento feito por pessoa vem depois delas
  SELECT GREATEST(COALESCE(MAX(ordem), 0), CASE WHEN v_motivo IS NOT NULL THEN 12 ELSE 0 END) + 1
    INTO v_ordem
    FROM public.batidas_ponto
   WHERE colaborador_id = p_colaborador_id
     AND data = v_data;

  INSERT INTO public.batidas_ponto (
    colaborador_id, empresa_id, data, hora, ordem, tipo, origem,
    latitude, longitude, precisao_metros, dispositivo_id,
    dentro_raio, timezone, foto_biometria_url, ajustado, ajustado_por, motivo_ajuste, device_metadata
    -- hash_integridade fica de fora de proposito: trg_enforce_batida_ponto_hash sela o que foi gravado.
  ) VALUES (
    p_colaborador_id, p_empresa_id, v_data, v_hora, v_ordem, p_tipo,
    CASE WHEN v_motivo IS NOT NULL THEN 'ajuste_manual' ELSE 'web' END,
    p_latitude, p_longitude, p_precisao_metros, p_dispositivo_id,
    v_dentro, p_timezone, p_foto_biometria_url,
    v_motivo IS NOT NULL, CASE WHEN v_motivo IS NOT NULL THEN auth.uid()::text END, v_motivo,
    -- as marcas de correcao sao do banco, nao de quem chama
    (COALESCE(p_metadata, '{}'::jsonb) - ARRAY['solicitacao_ajuste_id', 'ajustes', 'corrige_batida', 'batidas_antes', 'hora_original']) || jsonb_strip_nulls(jsonb_build_object('device_hash', p_hash_integridade))
  )
  RETURNING * INTO v_batida;

  IF v_motivo IS NOT NULL THEN
    INSERT INTO public.ponto_auditoria (tabela_nome, registro_id, acao, dados_novos, usuario_id, justificativa)
    VALUES ('batidas_ponto', v_batida.id, 'INSERT', jsonb_build_object('data', v_data, 'hora', v_hora, 'tipo', p_tipo), auth.uid(), v_motivo);
  END IF;

  RETURN v_batida;
END;
$function$;
COMMENT ON FUNCTION public.pode_decidir_ajuste_ponto(uuid, uuid) IS 'Decisao sobre ponto, banco de horas, hora extra e despesa de uma pessoa: administrador; RH e gestor da empresa com login ligado a um cadastro, nunca pela propria pessoa.';
-- por ultimo: registrar_batida_ponto e verificar_pin_quiosque ja nao usam
DROP FUNCTION IF EXISTS public.usar_pin_conferido(uuid);
ALTER TABLE public.colaboradores_pin DROP COLUMN IF EXISTS conferido_por, DROP COLUMN IF EXISTS conferido_em;

COMMIT;
