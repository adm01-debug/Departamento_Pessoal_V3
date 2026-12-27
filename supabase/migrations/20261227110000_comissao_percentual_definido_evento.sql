-- Publica comissao.percentual.definido v1 (dono: DP; consumidor: Champions).
-- O DP resolve a ordem pessoa > cargo > padrao e manda o percentual pronto de cada pessoa.
--
-- Para o consumidor vale o aviso de definido_em mais novo, a partir de vigencia_inicio. Por isso cada
-- mudanca republica, em ordem, a data que mudou e todas as trocas depois dela (regras e padrao da
-- empresa): senao um aviso com inicio mais cedo apagaria uma troca posterior.
--
-- Nenhum destino e criado aqui. Sem destino ativo o aviso fica em evento_publicacao_falha, como os demais.

CREATE OR REPLACE FUNCTION public.comissao_publicar_percentual(_colaborador_id uuid, _desde date)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE
  v_pessoa record;
  v_data date;
  v_vale record;
  v_anterior text;
  v_definido timestamptz := '-infinity';
  v_marca text := _colaborador_id::text || '@' || _desde::text || ';';
  v_total integer := 0;
BEGIN
  -- Uma publicacao por vez: quem chega depois le o que a outra sessao gravou.
  PERFORM pg_advisory_xact_lock(hashtextextended('comissao_publicar', 0));
  -- Os gatilhos rodam no fim da transacao: a mesma pessoa e data so sai uma vez.
  IF pg_trigger_depth() > 0 THEN
    IF strpos(COALESCE(current_setting('dp.comissao_publicada', true), ''), v_marca) > 0 THEN
      RETURN 0;
    END IF;
    PERFORM set_config('dp.comissao_publicada', COALESCE(current_setting('dp.comissao_publicada', true), '') || v_marca, true);
  END IF;

  SELECT c.id, c.empresa_id, c.cargo_id, c.cargo INTO v_pessoa
    FROM public.colaboradores c
   WHERE c.id = _colaborador_id
     -- Quem saiu ainda recebe o que muda ate a data da saida: vale para o acerto das vendas dele.
     AND (c.status <> 'desligado' OR c.data_desligamento IS NULL OR _desde <= c.data_desligamento);
  IF NOT FOUND THEN
    RETURN 0;
  END IF;

  FOR v_data IN
    WITH regras AS (
      SELECT r.vigencia_inicio, r.vigencia_fim
        FROM public.comissao_regras r
        LEFT JOIN public.cargos k ON k.id = r.cargo_id
       WHERE r.empresa_id = v_pessoa.empresa_id AND r.arquivado_em IS NULL
         AND (r.colaborador_id = v_pessoa.id OR r.cargo_id = v_pessoa.cargo_id
              OR (v_pessoa.cargo_id IS NULL AND lower(btrim(k.nome)) = lower(btrim(v_pessoa.cargo))))
    )
    SELECT _desde UNION
    SELECT vigencia_inicio FROM regras WHERE vigencia_inicio > _desde UNION
    SELECT vigencia_fim + 1 FROM regras WHERE vigencia_fim >= _desde UNION
    SELECT (h.alterado_em AT TIME ZONE 'America/Sao_Paulo')::date FROM public.comissao_percentual_historico h
     WHERE h.empresa_id = v_pessoa.empresa_id AND h.papel = 'padrao'
       AND (h.alterado_em AT TIME ZONE 'America/Sao_Paulo')::date > _desde
    ORDER BY 1
  LOOP
    SELECT * INTO v_vale FROM public.comissao_resolver(v_pessoa.empresa_id, v_pessoa.id, v_data);
    CONTINUE WHEN v_vale.percentual IS NULL
      OR v_anterior = concat_ws('|', v_vale.percentual, v_vale.origem, v_vale.regra_id);
    v_anterior := concat_ws('|', v_vale.percentual, v_vale.origem, v_vale.regra_id);
    v_definido := GREATEST(clock_timestamp(), v_definido + interval '1 microsecond');

    PERFORM public.eventos_publicar(
      'comissao.percentual.definido', 'dp',
      jsonb_build_object(
        'percentual', v_vale.percentual,
        'vigencia_inicio', v_data,
        'origem', v_vale.origem,
        'definido_em', to_char(v_definido AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')),
      jsonb_strip_nulls(jsonb_build_object(
        'dp_colaborador_id', v_pessoa.id::text,
        'dp_empresa_id', v_pessoa.empresa_id::text,
        'dp_comissao_regra_id', v_vale.regra_id::text)),
      'colaborador:' || v_pessoa.id || ':comissao:' || to_char(v_definido AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'));
    v_total := v_total + 1;
  END LOOP;
  RETURN v_total;
END
$fn$;
REVOKE ALL ON FUNCTION public.comissao_publicar_percentual(uuid, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.comissao_publicar_percentual(uuid, date) TO service_role;

-- Uma vez por pessoa, quando o destino for ligado (carga inicial do consumidor). Rodar sozinha e
-- confirmar logo: ate o fim da transacao, quem salva cadastro ou regra espera a trava.
CREATE OR REPLACE FUNCTION public.comissao_publicar_todos(_empresa_id uuid, _desde date)
RETURNS integer LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
  SELECT COALESCE(sum(public.comissao_publicar_percentual(c.id, _desde)), 0)::integer
    FROM public.colaboradores c WHERE c.empresa_id = _empresa_id;
$fn$;
REVOKE ALL ON FUNCTION public.comissao_publicar_todos(uuid, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.comissao_publicar_todos(uuid, date) TO service_role;

-- Regra que nasce, encerra, reabre ou e cancelada.
CREATE OR REPLACE FUNCTION public.fn_comissao_regra_publicar()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE
  v_desde date;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('comissao_publicar', 0));  -- antes de escolher as pessoas
  IF TG_OP = 'INSERT' OR NEW.arquivado_em IS DISTINCT FROM OLD.arquivado_em THEN
    v_desde := NEW.vigencia_inicio;
  ELSIF NEW.vigencia_fim IS DISTINCT FROM OLD.vigencia_fim THEN
    v_desde := LEAST(NEW.vigencia_fim, OLD.vigencia_fim) + 1;
  ELSE
    RETURN NULL;
  END IF;

  IF NEW.escopo = 'colaborador' THEN
    PERFORM public.comissao_publicar_percentual(NEW.colaborador_id, v_desde);
  ELSE
    PERFORM public.comissao_publicar_percentual(c.id, v_desde)
       FROM public.colaboradores c JOIN public.cargos k ON k.id = NEW.cargo_id
      WHERE c.empresa_id = NEW.empresa_id
        AND (c.cargo_id = NEW.cargo_id OR (c.cargo_id IS NULL AND lower(btrim(c.cargo)) = lower(btrim(k.nome))));
  END IF;
  RETURN NULL;
END
$fn$;
REVOKE ALL ON FUNCTION public.fn_comissao_regra_publicar() FROM PUBLIC, anon, authenticated;
-- audit-migration-style: allow-silent-drop gatilho criado nesta migration; o drop so permite reaplicar
DROP TRIGGER IF EXISTS trg_comissao_regra_publicar ON public.comissao_regras;
CREATE CONSTRAINT TRIGGER trg_comissao_regra_publicar
  AFTER INSERT OR UPDATE ON public.comissao_regras DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.fn_comissao_regra_publicar();

-- Padrao da empresa.
CREATE OR REPLACE FUNCTION public.fn_comissao_padrao_publicar()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('comissao_publicar', 0));  -- antes de escolher as pessoas
  PERFORM public.comissao_publicar_todos(NEW.empresa_id, (NEW.alterado_em AT TIME ZONE 'America/Sao_Paulo')::date);
  RETURN NULL;
END
$fn$;
REVOKE ALL ON FUNCTION public.fn_comissao_padrao_publicar() FROM PUBLIC, anon, authenticated;
-- audit-migration-style: allow-silent-drop gatilho criado nesta migration; o drop so permite reaplicar
DROP TRIGGER IF EXISTS trg_comissao_padrao_publicar ON public.comissao_percentual_historico;
CREATE CONSTRAINT TRIGGER trg_comissao_padrao_publicar
  AFTER INSERT ON public.comissao_percentual_historico DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW WHEN (NEW.papel = 'padrao') EXECUTE FUNCTION public.fn_comissao_padrao_publicar();

-- Admissao, volta ao trabalho, troca de cargo ou de empresa.
CREATE OR REPLACE FUNCTION public.fn_comissao_colaborador_publicar()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE
  v_hoje date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
  v_desde date;
BEGIN
  IF TG_OP = 'INSERT'
     OR (OLD.data_admissao IS NULL AND NEW.data_admissao IS NOT NULL)
     OR NEW.data_admissao < OLD.data_admissao THEN
    -- Vale desde a admissao, mesmo que o cadastro tenha chegado depois dela.
    v_desde := COALESCE(NEW.data_admissao, v_hoje);
  ELSIF OLD.status = 'desligado' AND NEW.status <> 'desligado' THEN
    v_desde := GREATEST(LEAST(v_hoje, OLD.data_desligamento + 1), NEW.data_admissao);
  ELSIF (NEW.cargo_id, NEW.cargo, NEW.empresa_id) IS DISTINCT FROM (OLD.cargo_id, OLD.cargo, OLD.empresa_id) THEN
    -- De hoje em diante: venda passada fica com o percentual do cargo que a pessoa tinha.
    v_desde := GREATEST(v_hoje, NEW.data_admissao);
  ELSE
    RETURN NULL;
  END IF;
  PERFORM public.comissao_publicar_percentual(NEW.id, v_desde);
  RETURN NULL;
END
$fn$;
REVOKE ALL ON FUNCTION public.fn_comissao_colaborador_publicar() FROM PUBLIC, anon, authenticated;
-- audit-migration-style: allow-silent-drop gatilho criado nesta migration; o drop so permite reaplicar
DROP TRIGGER IF EXISTS trg_comissao_colaborador_publicar ON public.colaboradores;
CREATE CONSTRAINT TRIGGER trg_comissao_colaborador_publicar
  AFTER INSERT OR UPDATE OF cargo_id, cargo, status, data_admissao, empresa_id ON public.colaboradores
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.fn_comissao_colaborador_publicar();

-- Cargo renomeado: quem esta ligado so pelo nome ganha ou perde a regra dele.
CREATE OR REPLACE FUNCTION public.fn_comissao_cargo_publicar()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('comissao_publicar', 0));  -- antes de escolher as pessoas
  PERFORM public.comissao_publicar_percentual(c.id, (now() AT TIME ZONE 'America/Sao_Paulo')::date)
     FROM public.colaboradores c
    WHERE c.empresa_id = NEW.empresa_id AND c.cargo_id IS NULL
      AND lower(btrim(c.cargo)) IN (lower(btrim(OLD.nome)), lower(btrim(NEW.nome)));
  RETURN NULL;
END
$fn$;
REVOKE ALL ON FUNCTION public.fn_comissao_cargo_publicar() FROM PUBLIC, anon, authenticated;
-- audit-migration-style: allow-silent-drop gatilho criado nesta migration; o drop so permite reaplicar
DROP TRIGGER IF EXISTS trg_comissao_cargo_publicar ON public.cargos;
CREATE CONSTRAINT TRIGGER trg_comissao_cargo_publicar
  AFTER UPDATE OF nome ON public.cargos DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW WHEN (NEW.nome IS DISTINCT FROM OLD.nome) EXECUTE FUNCTION public.fn_comissao_cargo_publicar();

-- O padrao da empresa tambem e remuneracao de quem nao tem regra propria: le quem ajusta a comissao.
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS comissao_padrao_so_quem_ajusta ON public.parametros_sistema;
CREATE POLICY comissao_padrao_so_quem_ajusta ON public.parametros_sistema AS RESTRICTIVE FOR SELECT TO authenticated
  USING (nome NOT LIKE 'comissao.%' OR public.comissao_pode_ajustar(empresa_id));

-- Troca so o trecho indicado; o resto do corpo fica igual ao que esta no banco.
--   comissao_percentual_vigente: a mesma regra de leitura acima;
--   comissao_resolver: antes da primeira mudanca do padrao valia 4%, mesmo sem valor anterior gravado.
DO $funcoes$
DECLARE
  f record;
  v_def text;
BEGIN
  FOR f IN
    SELECT * FROM (VALUES
      ('public.comissao_percentual_vigente(uuid,text)',
       'NOT public.pertence_a_empresa(_empresa_id)', 'NOT COALESCE(public.comissao_pode_ajustar(_empresa_id), false)'),
      ('public.comissao_resolver(uuid,uuid,date)',
       '(SELECT h.percentual_anterior FROM', '(SELECT COALESCE(h.percentual_anterior, 4) FROM')
    ) t(funcao, de, para)
  LOOP
    v_def := pg_get_functiondef(f.funcao::regprocedure);
    CONTINUE WHEN strpos(v_def, f.para) > 0 AND strpos(v_def, f.de) = 0;
    IF strpos(v_def, f.de) = 0 THEN
      RAISE EXCEPTION '% mudou: o trecho esperado nao foi encontrado', f.funcao;
    END IF;
    EXECUTE replace(v_def, f.de, f.para);
  END LOOP;
END
$funcoes$;
