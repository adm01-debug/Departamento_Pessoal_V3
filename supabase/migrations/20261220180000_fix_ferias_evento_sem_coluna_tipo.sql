-- =============================================================================
-- Corrige: criar, mudar status ou excluir ferias falhava com
-- `record "v_row" has no field "tipo"` (42703) desde 20261215150000.
--
-- Causa: ferias_publicar_evento() monta o evento com v_row.tipo, mas a tabela
-- public.ferias nao tem coluna `tipo`. Como o gatilho e AFTER na mesma
-- transacao, a operacao inteira era desfeita.
--
-- Correcao: tirar a chave 'tipo' do evento (nenhum consumidor a le). Corpo
-- identico ao aplicado por 20261220170000 exceto essa linha.
-- =============================================================================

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
    ELSE
      v_chave := 'dp:ferias:' || NEW.id || ':alterada:' || NEW.updated_at::text || ':'
                 || md5(row(NEW.status, NEW.cancelado, NEW.status_aprovacao_gestor,
                            NEW.status_aprovacao_rh, NEW.data_inicio, NEW.data_fim)::text);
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
