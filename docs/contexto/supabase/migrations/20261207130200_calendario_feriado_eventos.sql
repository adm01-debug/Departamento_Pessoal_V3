-- =============================================================================
-- RB-006 + RB-005 (DEC-02): a mesma fila de saída do DP (kit de eventos,
-- 20261207130000) avisa quando a lista de feriados muda, para os sistemas que
-- calculam prazo com o calendário do DP (edge `calendario-api`, PR #1045)
-- saberem quando renovar a cópia. Uma fila só: nada de fila nova aqui.
--
--   INSERT em feriados -> calendario.feriado.criado
--   UPDATE (algum campo mudou) -> calendario.feriado.alterado (com data_anterior)
--   DELETE -> calendario.feriado.removido
--
-- `dados.versao` = versão da lista de feriados da empresa (cadastro da empresa
-- + globais, todos os anos): md5 das linhas em ordem. Muda a cada criação,
-- alteração ou remoção. Não é o mesmo valor da `versao` da `calendario-api`
-- (aquela é o hash da JANELA pedida, calculado na edge): quem recebe o evento
-- só precisa saber que a lista mudou e pedir a janela de novo.
-- Feriado global (empresa_id nulo) vale para todas: o evento sai com
-- `empresa_id` nulo e `versao` da lista global; todo consumidor renova.
--
-- Só depende da tabela `feriados` (existe desde 20251216170303); não depende
-- das funções `calendario_*` do #1045. Funções só para service_role.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.calendario_versao_lista(p_empresa_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT md5(coalesce(string_agg(
           concat_ws('|', f.id, f.data, f.descricao, f.tipo, f.uf, f.cidade, f.empresa_id),
           ';' ORDER BY f.data, f.id), ''))
    FROM public.feriados f
   WHERE f.empresa_id IS NULL
      OR (p_empresa_id IS NOT NULL AND f.empresa_id = p_empresa_id);
$$;
COMMENT ON FUNCTION public.calendario_versao_lista(uuid) IS
  'RB-006/RB-005: versão (md5) da lista de feriados da empresa + globais; muda quando a lista muda. Vai no evento calendario.feriado.*.';
REVOKE ALL ON FUNCTION public.calendario_versao_lista(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.calendario_versao_lista(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.feriados_publicar_evento()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_row   public.feriados;
  v_tipo  text;
  v_chave text := NULL;
  v_dados jsonb;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_row := OLD;
    v_tipo := 'calendario.feriado.removido';
    v_chave := 'dp:feriado:' || OLD.id || ':removido';
  ELSE
    v_row := NEW;
    IF TG_OP = 'INSERT' THEN
      v_tipo := 'calendario.feriado.criado';
      v_chave := 'dp:feriado:' || NEW.id || ':criado';
    ELSE
      IF (NEW.data, NEW.descricao, NEW.tipo, NEW.uf, NEW.cidade, NEW.empresa_id)
         IS NOT DISTINCT FROM (OLD.data, OLD.descricao, OLD.tipo, OLD.uf, OLD.cidade, OLD.empresa_id) THEN
        RETURN NULL;                                   -- nada mudou
      END IF;
      v_tipo := 'calendario.feriado.alterado';
    END IF;
  END IF;

  v_dados := jsonb_build_object(
    'feriado_id', v_row.id,
    'empresa_id', v_row.empresa_id,
    'data',       v_row.data,
    'descricao',  v_row.descricao,
    'tipo',       v_row.tipo,
    'uf',         v_row.uf,
    'cidade',     v_row.cidade,
    'global',     v_row.empresa_id IS NULL,
    -- AFTER: a versão já reflete a mudança (inclusive a remoção).
    'versao',     public.calendario_versao_lista(v_row.empresa_id));
  IF TG_OP = 'UPDATE' THEN
    v_dados := v_dados || jsonb_build_object('data_anterior', OLD.data, 'empresa_id_anterior', OLD.empresa_id);
  END IF;

  PERFORM public.eventos_publicar(
    v_tipo, 'dp', v_dados,
    jsonb_strip_nulls(jsonb_build_object('dp_empresa_id', v_row.empresa_id::text)),
    v_chave);
  RETURN NULL;
END;
$$;
COMMENT ON FUNCTION public.feriados_publicar_evento() IS
  'RB-006/RB-005: gatilho AFTER em feriados que publica calendario.feriado.criado|alterado|removido na outbox do kit.';
REVOKE ALL ON FUNCTION public.feriados_publicar_evento() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_feriados_publicar_evento ON public.feriados;
CREATE TRIGGER trg_feriados_publicar_evento
  AFTER INSERT OR UPDATE OR DELETE ON public.feriados
  FOR EACH ROW EXECUTE FUNCTION public.feriados_publicar_evento();
