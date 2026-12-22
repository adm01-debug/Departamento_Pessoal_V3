-- =============================================================================
-- TAREFA [29] do coordenador (mural 2026-12-14 21:25, DP V3): admissao,
-- desligamento, mudanca de cargo e ferias precisam disparar sozinhos acesso,
-- substituto e redistribuicao de tarefas nos outros sistemas. A base ja existe
-- (20261207130100: colaborador.criado/atualizado/desligado na outbox do kit
-- RB-004). O que faltava aqui:
--
--   1. `colaborador.cargo.alterado` — antes, mudanca de cargo caia no generico
--      `colaborador.atualizado`, e quem precisa trocar acesso ou redistribuir
--      tarefa do cargo nao tinha gatilho proprio para isso.
--   2. `ferias.*` — a tabela `ferias` nao publicava nada: quem tocava a agenda
--      ou redistribuia tarefa so descobria a ferias por leitura.
--
-- Eventos:
--   INSERT                       -> ferias.solicitada
--   cancelado true (ou status)   -> ferias.cancelada
--   status aprovada              -> ferias.aprovada
--   status em_andamento          -> ferias.iniciada
--   status concluida             -> ferias.concluida
--   outra mudanca relevante      -> ferias.alterada
--   DELETE                       -> ferias.cancelada (motivo 'removida')
--
-- `dados` das ferias = contrato do colaborador (recorte da 130100: sem CPF,
-- salario, endereco, telefone, conta ou PIX) + janela, dias, status, tipo e
-- `chefe_id` — o substituo/redistribuicao sai daqui sem inventar regra nova.
-- Valores monetarios NAO saem no evento: quem precisa de folha pede pela
-- `colaboradores-api`.
--
-- Sem destino cadastrado (`evento_destinos`) o evento fica na outbox de todo
-- jeito: ligar o consumo e cadastrar destino com URL e segredo de cada
-- sistema, e isso depende do dono (segredos) e do chat de cada sistema.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Mudanca de cargo/departamento vira evento proprio
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.colaboradores_publicar_evento()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_row     public.colaboradores;
  v_novo    jsonb;
  v_velho   jsonb;
  v_tipo    text;
  v_chave   text;
  v_dados   jsonb;
  v_ids     jsonb;
  v_cargo_mudou boolean;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_row := OLD;
    v_tipo := 'colaborador.desligado';
    v_chave := 'dp:colaborador:' || OLD.id || ':removido';
    v_dados := public.colaborador_contrato(OLD)
               || jsonb_build_object('ativo', false, 'motivo', 'removido', 'atualizado_em', now());
  ELSE
    v_row := NEW;
    v_novo := public.colaborador_contrato(NEW);
    IF TG_OP = 'INSERT' THEN
      v_tipo := 'colaborador.criado';
      v_chave := 'dp:colaborador:' || NEW.id || ':criado';
      v_dados := v_novo;
    ELSE
      v_velho := public.colaborador_contrato(OLD);
      IF v_novo = v_velho THEN
        RETURN NULL;                                   -- nada do recorte mudou
      END IF;
      v_cargo_mudou := (v_novo ->> 'cargo_id') IS DISTINCT FROM (v_velho ->> 'cargo_id')
                    OR (v_novo ->> 'cargo') IS DISTINCT FROM (v_velho ->> 'cargo')
                    OR (v_novo ->> 'cargo_nivel') IS DISTINCT FROM (v_velho ->> 'cargo_nivel')
                    OR (v_novo ->> 'departamento_id') IS DISTINCT FROM (v_velho ->> 'departamento_id')
                    OR (v_novo ->> 'departamento') IS DISTINCT FROM (v_velho ->> 'departamento');
      IF NEW.status::text = 'desligado' AND OLD.status::text IS DISTINCT FROM 'desligado' THEN
        v_tipo := 'colaborador.desligado';
        v_chave := 'dp:colaborador:' || NEW.id || ':desligado:'
                   || coalesce(NEW.data_desligamento::text, to_char(now(), 'YYYY-MM-DD'));
      ELSIF v_cargo_mudou THEN
        v_tipo := 'colaborador.cargo.alterado';
        v_chave := 'dp:colaborador:' || NEW.id || ':cargo:' || NEW.updated_at::text;
      ELSE
        v_tipo := 'colaborador.atualizado';
        v_chave := NULL;
      END IF;
      v_dados := v_novo || jsonb_build_object(
        'campos_alterados',
        coalesce((SELECT jsonb_agg(n.key ORDER BY n.key)
                    FROM jsonb_each(v_novo) n
                   WHERE n.value IS DISTINCT FROM v_velho -> n.key), '[]'::jsonb))
        || CASE WHEN v_cargo_mudou THEN jsonb_build_object(
             'cargo_anterior',             v_velho -> 'cargo',
             'cargo_id_anterior',          v_velho -> 'cargo_id',
             'departamento_anterior',      v_velho -> 'departamento',
             'departamento_id_anterior',   v_velho -> 'departamento_id')
           ELSE '{}'::jsonb END;
    END IF;
    v_dados := v_dados || jsonb_build_object('atualizado_em', NEW.updated_at);
  END IF;

  -- ids universais (Parte 2.5); o kit exige texto em cada valor.
  v_ids := jsonb_strip_nulls(jsonb_build_object(
    'dp_colaborador_id',  v_row.id::text,
    'dp_empresa_id',      v_row.empresa_id::text,
    'dp_cargo_id',        v_dados ->> 'cargo_id',
    'dp_departamento_id', v_dados ->> 'departamento_id'));

  PERFORM public.eventos_publicar(v_tipo, 'dp', v_dados, v_ids, v_chave);
  RETURN NULL;
END;
$$;
COMMENT ON FUNCTION public.colaboradores_publicar_evento() IS
  'RB-006/TAREFA-29: gatilho AFTER em colaboradores que publica colaborador.criado|desligado|cargo.alterado|atualizado na outbox do kit (promo-tarefas RB-004).';
REVOKE ALL ON FUNCTION public.colaboradores_publicar_evento() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_colaboradores_publicar_evento ON public.colaboradores;
CREATE TRIGGER trg_colaboradores_publicar_evento
  AFTER INSERT OR UPDATE OR DELETE ON public.colaboradores
  FOR EACH ROW EXECUTE FUNCTION public.colaboradores_publicar_evento();

-- -----------------------------------------------------------------------------
-- 2. Ferias na mesma outbox (um so caminho de saida no DP)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.ferias_publicar_evento()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_row      public.ferias;
  v_col      public.colaboradores;
  v_dados    jsonb;
  v_tipo     text;
  v_chave    text;
  v_motivo   text;
  v_tem_col  boolean := false;
  v_empresa  uuid;
BEGIN
  v_row := CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;

  IF TG_OP = 'INSERT' THEN
    v_tipo  := 'ferias.solicitada';
    v_chave := 'dp:ferias:' || NEW.id || ':solicitada';
  ELSIF TG_OP = 'DELETE' THEN
    v_tipo  := 'ferias.cancelada';
    v_chave := 'dp:ferias:' || OLD.id || ':removida';
    v_motivo := 'removida';
  ELSE
    IF NEW.status IS NOT DISTINCT FROM OLD.status
       AND NEW.cancelado IS NOT DISTINCT FROM OLD.cancelado
       AND NEW.status_aprovacao_gestor IS NOT DISTINCT FROM OLD.status_aprovacao_gestor
       AND NEW.status_aprovacao_rh IS NOT DISTINCT FROM OLD.status_aprovacao_rh
       AND NEW.data_inicio IS NOT DISTINCT FROM OLD.data_inicio
       AND NEW.data_fim IS NOT DISTINCT FROM OLD.data_fim THEN
      RETURN NULL;                                     -- nada que outro sistema use mudou
    END IF;
    IF coalesce(NEW.cancelado, false) AND NOT coalesce(OLD.cancelado, false) THEN
      v_tipo  := 'ferias.cancelada';
      v_motivo := coalesce(nullif(btrim(NEW.motivo_cancelamento), ''), 'cancelada');
    ELSIF NEW.status::text = 'cancelada' AND OLD.status::text IS DISTINCT FROM 'cancelada' THEN
      v_tipo  := 'ferias.cancelada';
      v_motivo := coalesce(nullif(btrim(NEW.motivo_cancelamento), ''), 'cancelada');
    ELSIF NEW.status::text = 'aprovada' AND OLD.status::text IS DISTINCT FROM 'aprovada' THEN
      v_tipo  := 'ferias.aprovada';
    ELSIF NEW.status::text = 'em_andamento' AND OLD.status::text IS DISTINCT FROM 'em_andamento' THEN
      v_tipo  := 'ferias.iniciada';
    ELSIF NEW.status::text = 'concluida' AND OLD.status::text IS DISTINCT FROM 'concluida' THEN
      v_tipo  := 'ferias.concluida';
    ELSE
      v_tipo  := 'ferias.alterada';
    END IF;
    IF v_tipo <> 'ferias.alterada' THEN
      v_chave := 'dp:ferias:' || NEW.id || ':' || replace(v_tipo, 'ferias.', '')
                 || ':' || coalesce(NEW.status::text, 'sem_status');
    END IF;
  END IF;

  SELECT c.* INTO v_col FROM public.colaboradores c WHERE c.id = v_row.colaborador_id;
  v_tem_col := FOUND;
  v_empresa := CASE WHEN v_tem_col THEN coalesce(v_row.empresa_id, v_col.empresa_id)
                    ELSE v_row.empresa_id END;

  v_dados := CASE WHEN v_tem_col THEN public.colaborador_contrato(v_col)
                  ELSE '{}'::jsonb END
             || jsonb_strip_nulls(jsonb_build_object(
                  'ferias_id',              v_row.id,
                  'empresa_id',             v_empresa,
                  'colaborador_id',         v_row.colaborador_id,
                  'periodo_aquisitivo_id',  v_row.periodo_aquisitivo_id,
                  'data_inicio',            v_row.data_inicio,
                  'data_fim',               v_row.data_fim,
                  'dias_gozo',              v_row.dias_gozo,
                  'tipo',                   v_row.tipo,
                  'status',                 v_row.status,
                  'cancelado',              v_row.cancelado,
                  'aprovado_em',            v_row.aprovado_em,
                  'aprovado_gestor_em',     v_row.aprovado_gestor_em,
                  'aprovado_rh_em',         v_row.aprovado_rh_em,
                  'motivo',                 v_motivo,
                  'ocorrido_em',            now()));

  PERFORM public.eventos_publicar(
    v_tipo,
    'dp',
    v_dados,
    jsonb_strip_nulls(jsonb_build_object(
      'dp_ferias_id',            v_row.id::text,
      'dp_colaborador_id',       v_row.colaborador_id::text,
      'dp_empresa_id',           v_empresa::text,
      'dp_periodo_aquisitivo_id', v_row.periodo_aquisitivo_id::text)),
    v_chave);

  RETURN NULL;
END;
$$;
COMMENT ON FUNCTION public.ferias_publicar_evento() IS
  'TAREFA-29: gatilho AFTER em ferias que publica ferias.solicitada|aprovada|iniciada|concluida|cancelada|alterada na outbox do kit (promo-tarefas RB-004).';
REVOKE ALL ON FUNCTION public.ferias_publicar_evento() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_ferias_publicar_evento ON public.ferias;
CREATE TRIGGER trg_ferias_publicar_evento
  AFTER INSERT OR UPDATE OR DELETE ON public.ferias
  FOR EACH ROW EXECUTE FUNCTION public.ferias_publicar_evento();
