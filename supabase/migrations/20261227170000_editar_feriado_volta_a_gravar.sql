-- Alterar um feriado publicava o aviso aos outros sistemas sem a chave que o kit exige, e a alteracao inteira era recusada.
-- So CREATE OR REPLACE. Nenhum dado muda.
SET lock_timeout = '10s';

CREATE OR REPLACE FUNCTION public.feriados_publicar_evento() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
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
      -- cada alteracao e um fato novo: voltar a um valor antigo tambem precisa sair
      v_chave := 'dp:feriado:' || NEW.id || ':alterado:' || to_char(clock_timestamp() AT TIME ZONE 'UTC', 'YYYYMMDDHH24MISSUS');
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
REVOKE ALL ON FUNCTION public.feriados_publicar_evento() FROM PUBLIC, anon, authenticated;

RESET lock_timeout;
