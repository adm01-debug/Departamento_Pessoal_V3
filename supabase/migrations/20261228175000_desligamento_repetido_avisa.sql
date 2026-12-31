-- Aviso de desligamento: cada desligamento publica o seu. Quem recebe o aviso fecha o acesso da pessoa.
SET lock_timeout = '10s';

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
        -- A hora entra na chave: so com a data, quem voltava e era desligado de novo no mesmo dia nao gerava o segundo aviso.
        v_chave := 'dp:colaborador:' || NEW.id || ':desligado:'
                   || coalesce(NEW.data_desligamento::text, to_char(now(), 'YYYY-MM-DD')) || ':' || clock_timestamp()::text;
      ELSIF v_cargo_mudou THEN
        v_tipo := 'colaborador.cargo.alterado';
        v_chave := 'dp:colaborador:' || NEW.id || ':cargo:' || NEW.updated_at::text;
      ELSE
        v_tipo := 'colaborador.atualizado';
        -- updated_at + hash do recorte: edicoes distintas nunca colidem; a mesma
        -- edicao repetida na mesma transacao vira um evento so (on conflict).
        v_chave := 'dp:colaborador:' || NEW.id || ':atualizado:'
                   || NEW.updated_at::text || ':' || md5(v_novo::text);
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
REVOKE ALL ON FUNCTION public.colaboradores_publicar_evento() FROM PUBLIC, anon, authenticated;
