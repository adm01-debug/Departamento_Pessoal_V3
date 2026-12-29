-- O gestor nao le direto nenhuma tabela que diga motivo, tipo ou etapa de ferias, afastamento, acidente, atestado ou ponto.
-- Criterio unico: cada linha de pessoa e dela, do gestor direto dela (so despesa, aqui), do RH e do administrador. Ser gestor na
-- empresa nao basta. Medida disciplinar: so RH e administrador decidem. Ponto: so a propria pessoa bate, ou o quiosque com o PIN dela.
--
-- Ele le a propria equipe por tres leituras prontas e decide por funcoes, sempre com sou_gestor_direto:
--   ausencias_da_equipe            nome e datas de quem esta fora
--   ferias_para_o_gestor_decidir   pedido de ferias esperando por ele (20261229121000)
--   pedidos_da_equipe              programacao de ferias, ajuste de ponto e hora extra esperando por ele
-- Sem gestor no cadastro, tudo fica com o RH. RH, administrador e a propria pessoa continuam lendo o que liam.
-- Tabela nova com um desses dados: entra na lista da parte 1.
DO $antes$
BEGIN
  IF to_regprocedure('public.sou_gestor_direto(uuid)') IS NULL
     OR (SELECT prosrc FROM pg_proc WHERE oid = 'public.pode_decidir_ajuste_ponto(uuid,uuid)'::regprocedure) NOT LIKE '%public.sou_esta_pessoa(%' THEN
    RAISE EXCEPTION 'aplique antes a 20261227182000 e a 20261229120000';
  END IF;
END
$antes$;

-- 1. TABELAS COM A PESSOA NA LINHA ----------------------------------------------------------
-- As regras que ja existem continuam; estas so apertam. "propria_*" e o que a pessoa faz na linha dela.
DO $tabelas$
DECLARE
  r record;
  c_rh constant text := '(SELECT COALESCE(public.is_admin(auth.uid()), false) OR COALESCE(public.has_role(auth.uid(), ''rh''::public.app_role), false))';
  c_eu constant text := 'public.sou_o_colaborador(colaborador_id)';
  v_gestor text;
BEGIN
  FOR r IN
    SELECT * FROM (VALUES
      ('ferias_programacao',        'false',                                       'false', false),
      ('ferias_solicitacoes',       'status::text = ''pendente''',                 'false', false),
      ('periodos_aquisitivos',      'false',                                       'false', false),
      ('sst_incidentes',            'false',                                       'false', false),
      ('anotacoes_colaborador',     'false',                                       'false', false),
      ('documentos_assinatura',     'true',                                        'false', false),
      ('escalas_trabalho',          'false',                                       'false', false),
      ('registros_ponto',           'false',                                       'false', false),
      ('batidas_ponto',             'false',                                       'false', false),
      ('banco_horas',               'false',                                       'false', false),
      ('controle_acesso',           'false',                                       'false', false),
      ('ajustes_ponto',             'status::text = ''pendente'' AND aprovado_por IS NULL AND aprovado_em IS NULL', 'false', false),
      ('solicitacoes_ajuste_ponto', 'status::text = ''pendente''',                 'status::text IN (''pendente'', ''cancelada'')', false),
      ('solicitacoes_hora_extra',   'status::text = ''pendente''',                 'false', false),
      ('epis_entregas',             'false',                                       'false', false),
      ('epis_fichas',               'false',                                       'false', false),
      ('despesas',                  'status = ''pendente''',                       'status = ''pendente''', true)
    ) t(tabela, propria_inclui, propria_altera, gestor_direto)
  LOOP
    v_gestor := CASE WHEN r.gestor_direto THEN ' OR public.sou_gestor_direto(colaborador_id)' ELSE '' END;
    -- audit-migration-style: allow-silent-drop policies criadas por esta propria migration, para reaplicar
    EXECUTE format('DROP POLICY IF EXISTS porta_da_equipe_le ON public.%I', r.tabela);
    EXECUTE format('DROP POLICY IF EXISTS porta_da_equipe_inclui ON public.%I', r.tabela);
    EXECUTE format('DROP POLICY IF EXISTS porta_da_equipe_altera ON public.%I', r.tabela);
    EXECUTE format('DROP POLICY IF EXISTS porta_da_equipe_exclui ON public.%I', r.tabela);
    EXECUTE format('CREATE POLICY porta_da_equipe_le ON public.%I AS RESTRICTIVE FOR SELECT TO authenticated USING (%s OR %s%s)', r.tabela, c_rh, c_eu, v_gestor);
    EXECUTE format('CREATE POLICY porta_da_equipe_inclui ON public.%I AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (%s OR (%s AND %s)%s)',
                   r.tabela, c_rh, c_eu, r.propria_inclui, v_gestor);
    EXECUTE format('CREATE POLICY porta_da_equipe_altera ON public.%I AS RESTRICTIVE FOR UPDATE TO authenticated USING (%s OR (%s AND %s)%s) WITH CHECK (%s OR (%s AND %s)%s)',
                   r.tabela, c_rh, c_eu, r.propria_altera, v_gestor, c_rh, c_eu, r.propria_altera, v_gestor);
    EXECUTE format('CREATE POLICY porta_da_equipe_exclui ON public.%I AS RESTRICTIVE FOR DELETE TO authenticated USING (%s OR (%s AND %s))',
                   r.tabela, c_rh, c_eu, r.propria_altera);
  END LOOP;
END
$tabelas$;

-- 2. TABELAS QUE CHEGAM A PESSOA POR OUTRA COLUNA OU POR TEXTO LIVRE ---------------------------------
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS porta_da_equipe_le ON public.conformidade_ponto_logs;
CREATE POLICY porta_da_equipe_le ON public.conformidade_ponto_logs AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT COALESCE(public.is_admin(auth.uid()), false) OR COALESCE(public.has_role(auth.uid(), 'rh'::public.app_role), false)));
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS porta_da_equipe_le ON public.pendencias;
CREATE POLICY porta_da_equipe_le ON public.pendencias AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT COALESCE(public.is_admin(auth.uid()), false) OR COALESCE(public.has_role(auth.uid(), 'rh'::public.app_role), false)));
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS porta_da_equipe_le ON public.workflows_execucoes;
CREATE POLICY porta_da_equipe_le ON public.workflows_execucoes AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT COALESCE(public.is_admin(auth.uid()), false) OR COALESCE(public.has_role(auth.uid(), 'rh'::public.app_role), false)) OR solicitante_id = auth.uid());
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS porta_da_equipe_le ON public.fila_processamento;
CREATE POLICY porta_da_equipe_le ON public.fila_processamento AS RESTRICTIVE FOR SELECT TO authenticated
  USING ((SELECT COALESCE(public.is_admin(auth.uid()), false) OR COALESCE(public.has_role(auth.uid(), 'rh'::public.app_role), false)) OR usuario_id = auth.uid());

-- o historico da despesa segue quem le a despesa, e so o gatilho escreve nele
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS porta_da_equipe_le ON public.despesas_aprovacoes_log;
CREATE POLICY porta_da_equipe_le ON public.despesas_aprovacoes_log AS RESTRICTIVE FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.despesas d WHERE d.id = despesa_id));
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS porta_da_equipe_inclui ON public.despesas_aprovacoes_log;
CREATE POLICY porta_da_equipe_inclui ON public.despesas_aprovacoes_log AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (false);
-- despesa paga ou na folha nao se exclui
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS despesa_paga_fica ON public.despesas;
CREATE POLICY despesa_paga_fica ON public.despesas AS RESTRICTIVE FOR DELETE TO authenticated USING (status NOT IN ('pago', 'integrado_folha'));
-- ninguem muda nem exclui a medida aplicada a si mesmo
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS medida_por_outra_pessoa_altera ON public.medidas_disciplinares;
CREATE POLICY medida_por_outra_pessoa_altera ON public.medidas_disciplinares AS RESTRICTIVE FOR UPDATE TO authenticated
  USING ((SELECT public.is_admin(auth.uid())) OR NOT public.sou_esta_pessoa(colaborador_id)) WITH CHECK ((SELECT public.is_admin(auth.uid())) OR NOT public.sou_esta_pessoa(colaborador_id));
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS medida_por_outra_pessoa_exclui ON public.medidas_disciplinares;
CREATE POLICY medida_por_outra_pessoa_exclui ON public.medidas_disciplinares AS RESTRICTIVE FOR DELETE TO authenticated
  USING ((SELECT public.is_admin(auth.uid())) OR NOT public.sou_esta_pessoa(colaborador_id));

-- 3. LISTA DE PESSOAS E QUEM ESTA FORA: o gestor, so de quem responde a ele ---------------------------------
-- As regras das outras tabelas que listam a equipe por colaboradores_publicos acompanham.
CREATE OR REPLACE VIEW public.colaboradores_publicos
WITH (security_invoker = false, security_barrier = true) AS
SELECT c.id, c.empresa_id, c.nome_completo, c.cargo, c.departamento,
       CASE WHEN c.status::text IN ('ferias', 'afastado') AND current_user = 'authenticated'
                 AND c.user_id IS DISTINCT FROM auth.uid() AND NOT COALESCE(public.pode_gerir_rh(c.empresa_id), false)
            THEN ('ausente'::text)::public.status_colaborador ELSE c.status END AS status,
       c.foto_url, c.matricula
  FROM public.colaboradores c
 WHERE current_user IN ('postgres', 'service_role', 'supabase_admin')
    OR (current_user = 'authenticated' AND (c.user_id = auth.uid() OR public.pode_gerir_rh(c.empresa_id) OR public.sou_gestor_direto(c.id)));
COMMENT ON VIEW public.colaboradores_publicos IS
  'Diretorio de trabalho: id, nome, cargo, setor, situacao, foto e matricula. RH ve a empresa; gestor, quem responde a ele; os demais, a si mesmos. Para quem nao e do RH, ferias e afastado aparecem como ausente. Nao acrescentar dado pessoal.';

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
  JOIN public.colaboradores_publicos p ON p.id = a.colaborador_id
 WHERE (auth.uid() IS NULL AND current_user IN ('postgres', 'service_role', 'supabase_admin'))
    OR public.pode_gerir_rh(p.empresa_id) OR public.sou_o_colaborador(p.id) OR public.sou_gestor_direto(p.id);
COMMENT ON VIEW public.ausencias_da_equipe IS
  'Ausencias por pessoa: so nome e datas. RH ve a empresa; gestor, quem responde a ele; os demais, a si mesmos. Nao acrescentar tipo, motivo, situacao nem valor: diria quem esta afastado por saude.';

-- 4. QUEM DECIDE PELA PESSOA: administrador, RH e o gestor direto, nunca ela mesma -----------------------------
CREATE OR REPLACE FUNCTION public.pode_decidir_ajuste_ponto(_empresa_id uuid, _colaborador_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $$
  SELECT COALESCE(public.is_admin(auth.uid()), false)
      OR ((COALESCE(public.pode_gerir_rh(_empresa_id), false) OR COALESCE(public.sou_gestor_direto(_colaborador_id), false))
          AND EXISTS (SELECT 1 FROM public.colaboradores eu WHERE eu.user_id = auth.uid() AND eu.status::text <> 'desligado')
          AND NOT public.sou_esta_pessoa(_colaborador_id));
$$;
COMMENT ON FUNCTION public.pode_decidir_ajuste_ponto(uuid, uuid) IS
  'Decisao sobre ponto, banco de horas, hora extra e despesa de uma pessoa: administrador; RH da empresa e gestor direto, com login ligado a um cadastro, nunca pela propria pessoa.';

-- O ajuste do dia: quem decidiu e quando sao do banco, e ninguem decide o proprio
CREATE OR REPLACE FUNCTION public.fn_ajuste_do_dia_decisao()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $$
BEGIN
  IF current_user <> 'authenticated' THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND (NEW.colaborador_id, NEW.registro_ponto_id) IS DISTINCT FROM (OLD.colaborador_id, OLD.registro_ponto_id) THEN
    RAISE EXCEPTION 'O ajuste não troca de pessoa nem de dia.' USING ERRCODE = '22023';
  END IF;
  IF TG_OP = 'INSERT' AND NOT EXISTS (SELECT 1 FROM public.registros_ponto r WHERE r.id = NEW.registro_ponto_id AND r.colaborador_id = NEW.colaborador_id) THEN
    RAISE EXCEPTION 'Este dia de ponto não é da pessoa do ajuste.' USING ERRCODE = '42501';
  END IF;
  IF (TG_OP = 'INSERT' AND NEW.status = 'pendente' AND NEW.aprovado_por IS NULL AND NEW.aprovado_em IS NULL)
     OR (TG_OP = 'UPDATE' AND (NEW.status, NEW.aprovado_por, NEW.aprovado_em) IS NOT DISTINCT FROM (OLD.status, OLD.aprovado_por, OLD.aprovado_em)) THEN
    RETURN NEW;
  END IF;
  IF NOT COALESCE(public.pode_decidir_ajuste_ponto((SELECT c.empresa_id FROM public.colaboradores c WHERE c.id = NEW.colaborador_id), NEW.colaborador_id), false) THEN
    RAISE EXCEPTION 'O ajuste é decidido por outra pessoa do RH ou pelo administrador.' USING ERRCODE = '42501';
  END IF;
  NEW.aprovado_por := CASE WHEN NEW.status = 'pendente' THEN NULL ELSE auth.uid() END;
  NEW.aprovado_em := CASE WHEN NEW.status = 'pendente' THEN NULL ELSE now() END;
  RETURN NEW;
END
$$;
REVOKE ALL ON FUNCTION public.fn_ajuste_do_dia_decisao() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_ajuste_do_dia_decisao ON public.ajustes_ponto;
CREATE TRIGGER trg_ajuste_do_dia_decisao BEFORE INSERT OR UPDATE ON public.ajustes_ponto
  FOR EACH ROW EXECUTE FUNCTION public.fn_ajuste_do_dia_decisao();

-- O quiosque bate por outra pessoa so com o PIN dela, conferido ha menos de 2 minutos pela mesma conta. Cada PIN vale uma batida.
ALTER TABLE public.colaboradores_pin ADD COLUMN IF NOT EXISTS conferido_por uuid, ADD COLUMN IF NOT EXISTS conferido_em timestamptz;
CREATE OR REPLACE FUNCTION public.usar_pin_conferido(_colaborador_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $$
BEGIN
  UPDATE public.colaboradores_pin SET conferido_por = NULL, conferido_em = NULL
   WHERE colaborador_id = _colaborador_id AND conferido_por = auth.uid() AND conferido_em > now() - interval '2 minutes';
  RETURN FOUND;
END
$$;
REVOKE ALL ON FUNCTION public.usar_pin_conferido(uuid) FROM PUBLIC, anon, authenticated;

-- 5. FUNCOES QUE VALIAM PARA QUALQUER GESTOR: troca so a condicao de acesso, o resto do corpo fica igual -----------
-- Na programacao, o gestor age enquanto a etapa e dele; depois disso ela e do RH e a resposta e a mesma de quem nao tem acesso.
DO $funcoes$
DECLARE
  f record;
  v_def text;
BEGIN
  FOR f IN
    SELECT * FROM (VALUES
      ('public.programacao_ferias_aprovar_gestor(uuid)', 'public.has_role(auth.uid(),''gestor'')',
       '(COALESCE(public.sou_gestor_direto(r.colaborador_id), false) AND r.status::text IN (''rascunho'', ''sugerido_gestor''))'),
      ('public.programacao_ferias_mover(uuid,integer,date)', 'public.has_role(auth.uid(),''gestor'')',
       '(COALESCE(public.sou_gestor_direto(r.colaborador_id), false) AND r.status::text IN (''rascunho'', ''sugerido_gestor''))'),
      ('public.programacao_ferias_rejeitar(uuid,text)', 'public.has_role(auth.uid(),''gestor'')',
       '(COALESCE(public.sou_gestor_direto(r.colaborador_id), false) AND r.status::text IN (''rascunho'', ''sugerido_gestor''))'),
      ('public.get_colaborador_banco_horas(uuid)', 'public.pode_gerir_pessoas(v_empresa_id)', 'COALESCE(public.sou_gestor_direto(p_colaborador_id), false)'),
      ('public.colaboradores_visiveis()', 'public.pode_gerir_pessoas(c.empresa_id)', 'public.sou_gestor_direto(c.id)'),
      ('public.colaborador_usa_relogio_por_id(uuid)', 'public.pode_gerir_pessoas(v_empresa_id)', 'public.sou_gestor_direto(_colaborador_id)'),
      ('public.fn_despesa_propria_so_comprovante()', 'COALESCE(public.pode_gerir_pessoas(OLD.empresa_id), false)',
       '(COALESCE(public.pode_gerir_rh(OLD.empresa_id), false) OR COALESCE(public.sou_gestor_direto(OLD.colaborador_id), false))'),
      ('public.pode_ver_arquivo_de_pessoa(text,text)', 'COALESCE(public.pode_gerir_pessoas(public.storage_path_empresa_id(_nome)), false)',
       'EXISTS (SELECT 1 FROM public.despesas g WHERE g.id::text = split_part(_nome, ''/'', 2) AND public.sou_gestor_direto(g.colaborador_id))'),
      ('public.medida_aprovar(uuid,text)', '(COALESCE(public.pode_gerir_rh(v_medida.empresa_id), false) OR (v_medida.status_workflow = ''aguardando_gestor'' AND COALESCE(public.pode_gerir_pessoas(v_medida.empresa_id), false)))',
       '(COALESCE(public.is_admin(v_uid), false) OR (COALESCE(public.pode_gerir_rh(v_medida.empresa_id), false) AND NOT public.sou_esta_pessoa(v_medida.colaborador_id)))'),
      ('public.medida_rejeitar(uuid,text)', '(COALESCE(public.pode_gerir_rh(v_medida.empresa_id), false) OR (v_medida.status_workflow = ''aguardando_gestor'' AND COALESCE(public.pode_gerir_pessoas(v_medida.empresa_id), false)))',
       '(COALESCE(public.is_admin(v_uid), false) OR (COALESCE(public.pode_gerir_rh(v_medida.empresa_id), false) AND NOT public.sou_esta_pessoa(v_medida.colaborador_id)))'),
      ('public.corrigir_batida_ponto(uuid,text,time without time zone,text)', 'NOT public.pode_decidir_ajuste_ponto(v.empresa_id, v.colaborador_id)',
       'NOT (COALESCE(public.pode_gerir_rh(v.empresa_id), false) AND public.pode_decidir_ajuste_ponto(v.empresa_id, v.colaborador_id))'),
      ('public.verificar_pin_quiosque(uuid,text)', E'SET failed_attempts = 0, locked_until = NULL\n',
       E'SET failed_attempts = 0, locked_until = NULL, conferido_por = v_uid, conferido_em = now()\n'),
      ('public.registrar_batida_ponto(uuid,uuid,date,time without time zone,text,text,numeric,numeric,integer,text,boolean,text,text,text,jsonb)',
       E'          OR public.pode_gerir_rh(p_empresa_id)\n          OR public.pode_gerir_pessoas(p_empresa_id)) THEN\n    RAISE EXCEPTION ''Sem permissao para registrar ponto deste colaborador'';',
       E'          OR (v_motivo IS NULL AND public.usar_pin_conferido(p_colaborador_id))\n          OR (v_motivo IS NOT NULL AND COALESCE(public.pode_gerir_rh(p_empresa_id), false))) THEN\n    RAISE EXCEPTION ''Só a própria pessoa bate o ponto. No quiosque, com o PIN dela.'' USING ERRCODE = ''42501'';')
    ) t(funcao, de, para)
  LOOP
    v_def := pg_get_functiondef(f.funcao::regprocedure);
    CONTINUE WHEN strpos(v_def, f.para) > 0 AND strpos(v_def, f.de) = 0;
    IF strpos(v_def, f.de) = 0 THEN
      RAISE EXCEPTION '% mudou: a condicao de acesso esperada nao foi encontrada', f.funcao;
    END IF;
    EXECUTE replace(v_def, f.de, f.para);
  END LOOP;
END
$funcoes$;

-- 6. A PORTA: o que espera a decisao do gestor, e a decisao ------------------------------------------------
CREATE OR REPLACE FUNCTION public.pedidos_da_equipe()
RETURNS TABLE (tipo text, pedido_id uuid, nome_completo text, data date, detalhe text)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $$
  SELECT q.tipo, q.id, c.nome_completo::text, q.data, q.detalhe
    FROM (SELECT 'programacao_ferias' AS tipo, r.id, r.colaborador_id, COALESCE(r.data_inicio_prevista, make_date(r.ano, r.mes_previsto, 1)) AS data,
                 r.dias_previstos || ' dias ' || CASE WHEN r.data_inicio_prevista IS NULL THEN 'em ' || to_char(make_date(r.ano, r.mes_previsto, 1), 'MM/YYYY')
                                                      ELSE 'a partir de ' || to_char(r.data_inicio_prevista, 'DD/MM/YYYY') END AS detalhe
            FROM public.ferias_programacao r
           WHERE r.status::text IN ('rascunho', 'sugerido_gestor')
          UNION ALL
          SELECT 'ajuste_ponto', a.id, a.colaborador_id, a.data_ponto,
                 replace(a.tipo_ponto, '_', ' ') || CASE WHEN a.hora_original IS NULL THEN ': incluir ' ELSE ': de ' || to_char(a.hora_original, 'HH24:MI') || ' para ' END
                   || to_char(a.hora_sugerida, 'HH24:MI')
            FROM public.solicitacoes_ajuste_ponto a
           WHERE COALESCE(a.status, 'pendente') IN ('pendente', 'em_analise') AND NOT COALESCE(a.rascunho, false)
          UNION ALL
          SELECT 'hora_extra', h.id, h.colaborador_id, h.data, replace(trim_scale(h.horas_solicitadas)::text, '.', ',') || ' h'
            FROM public.solicitacoes_hora_extra h
           WHERE h.status = 'pendente') q
    JOIN public.colaboradores c ON c.id = q.colaborador_id
   WHERE public.sou_gestor_direto(q.colaborador_id)
   ORDER BY q.data, c.nome_completo
$$;
COMMENT ON FUNCTION public.pedidos_da_equipe() IS
  'O que espera a decisao de quem consulta, so de quem responde a ele. Nao acrescentar o motivo escrito pela pessoa: pode dizer que foi saude. O motivo fica com o RH.';

CREATE OR REPLACE FUNCTION public.decidir_pedido_da_equipe(p_tipo text, p_id uuid, p_aprovar boolean, p_motivo text DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $$
DECLARE
  v_pessoa uuid;
  v_empresa uuid;
  v_espera boolean;
  v_motivo text := NULLIF(btrim(COALESCE(p_motivo, '')), '');
BEGIN
  IF p_tipo = 'programacao_ferias' THEN
    SELECT r.colaborador_id, r.empresa_id, r.status::text IN ('rascunho', 'sugerido_gestor') INTO v_pessoa, v_empresa, v_espera
      FROM public.ferias_programacao r WHERE r.id = p_id FOR UPDATE;
  ELSIF p_tipo = 'ajuste_ponto' THEN
    SELECT a.colaborador_id, a.empresa_id, COALESCE(a.status, 'pendente') IN ('pendente', 'em_analise') AND NOT COALESCE(a.rascunho, false) INTO v_pessoa, v_empresa, v_espera
      FROM public.solicitacoes_ajuste_ponto a WHERE a.id = p_id FOR UPDATE;
  ELSIF p_tipo = 'hora_extra' THEN
    SELECT h.colaborador_id, h.empresa_id, h.status = 'pendente' INTO v_pessoa, v_empresa, v_espera
      FROM public.solicitacoes_hora_extra h WHERE h.id = p_id FOR UPDATE;
  END IF;
  -- a mesma resposta para pedido inexistente, de outra equipe e ja fora da etapa do gestor
  IF v_pessoa IS NULL OR NOT v_espera OR NOT COALESCE(public.sou_gestor_direto(v_pessoa), false) OR NOT COALESCE(public.pode_decidir_ajuste_ponto(v_empresa, v_pessoa), false) THEN
    RAISE EXCEPTION 'Este pedido não espera a sua decisão. Atualize a lista.' USING ERRCODE = '42501';
  END IF;
  IF p_aprovar IS NULL THEN
    RAISE EXCEPTION 'Informe se aprova ou recusa.' USING ERRCODE = '22023';
  END IF;
  IF NOT p_aprovar AND COALESCE(length(v_motivo), 0) NOT BETWEEN 10 AND 500 THEN
    RAISE EXCEPTION 'Escreva o motivo da recusa, de 10 a 500 letras.' USING ERRCODE = '22023';
  END IF;

  IF p_tipo = 'programacao_ferias' THEN
    IF p_aprovar THEN PERFORM public.programacao_ferias_aprovar_gestor(p_id);
    ELSE PERFORM public.programacao_ferias_rejeitar(p_id, v_motivo); END IF;
  ELSIF p_tipo = 'ajuste_ponto' THEN
    -- quem analisou, quando, e a batida corrigida saem dos gatilhos da tabela
    UPDATE public.solicitacoes_ajuste_ponto
       SET status = CASE WHEN p_aprovar THEN 'aprovada' ELSE 'rejeitada' END, observacoes_gestor = COALESCE(v_motivo, observacoes_gestor), updated_at = now()
     WHERE id = p_id;
  ELSE
    UPDATE public.solicitacoes_hora_extra
       SET status = CASE WHEN p_aprovar THEN 'aprovada' ELSE 'rejeitada' END, aprovado_por = auth.uid(), aprovado_em = now(),
           observacoes_aprovador = COALESCE(v_motivo, observacoes_aprovador)
     WHERE id = p_id;
  END IF;
END
$$;
COMMENT ON FUNCTION public.decidir_pedido_da_equipe(text, uuid, boolean, text) IS
  'O gestor direto aprova ou recusa a programacao de ferias (primeira etapa), o ajuste de ponto ou a hora extra de quem responde a ele.';

REVOKE ALL ON FUNCTION public.pedidos_da_equipe() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.decidir_pedido_da_equipe(text, uuid, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pedidos_da_equipe() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.decidir_pedido_da_equipe(text, uuid, boolean, text) TO authenticated, service_role;
