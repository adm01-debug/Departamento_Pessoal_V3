-- Comissao: quem ajusta, uma fonte so e o cargo que a pessoa tinha na data da venda.
--   1. ajusta so quem esta na lista de autorizados e o administrador; o RH ve;
--   2. historico de cargo de cada pessoa, com a data em que passou a valer;
--   3. o percentual de uma data usa o cargo daquela data;
--   4. regra com data passada so ate o primeiro dia do mes; quem encerra e quem cancela fica com id;
--   5. comissao_percentual_vigente ve a regra do cargo; Closer e SDR deixam de ter campo proprio.
-- Nada e apagado. Pode rodar mais de uma vez.

-- 1. QUEM AJUSTA E QUEM VE -----------------------------------------------------
CREATE OR REPLACE FUNCTION public.comissao_pode_ajustar(_empresa_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
  SELECT _empresa_id IS NOT NULL
     AND (
       public.is_admin(auth.uid())
       OR EXISTS (
         SELECT 1 FROM public.comissao_percentual_autorizados a
          WHERE a.empresa_id = _empresa_id
            AND a.user_id = auth.uid()
            AND a.revogado_em IS NULL
       )
     );
$fn$;

CREATE OR REPLACE FUNCTION public.comissao_pode_ver(_empresa_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
  SELECT coalesce(public.comissao_pode_ajustar(_empresa_id), false)
      OR coalesce(public.pode_gerir_rh(_empresa_id), false);
$fn$;
REVOKE ALL ON FUNCTION public.comissao_pode_ver(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.comissao_pode_ver(uuid) TO authenticated, service_role;
COMMENT ON FUNCTION public.comissao_pode_ver(uuid) IS
  'Le a comissao da empresa: administrador, autorizado e RH. Ajustar e outra permissao: comissao_pode_ajustar.';

-- Nas policies a regra de comissao_pode_ver vai por extenso: a auditoria de tabelas por empresa
-- reconhece estas duas funcoes.
-- audit-migration-style: allow-silent-drop as policies de leitura sao recriadas aqui, agora tambem para o RH
DROP POLICY IF EXISTS comissao_regras_select ON public.comissao_regras;
CREATE POLICY comissao_regras_select ON public.comissao_regras
  FOR SELECT TO authenticated USING (public.comissao_pode_ajustar(empresa_id) OR public.pode_gerir_rh(empresa_id));
-- audit-migration-style: allow-silent-drop recriada logo abaixo nesta migration
DROP POLICY IF EXISTS comissao_percentual_hist_select ON public.comissao_percentual_historico;
CREATE POLICY comissao_percentual_hist_select ON public.comissao_percentual_historico
  FOR SELECT TO authenticated USING (public.comissao_pode_ajustar(empresa_id) OR public.pode_gerir_rh(empresa_id));
-- audit-migration-style: allow-silent-drop recriada logo abaixo nesta migration
DROP POLICY IF EXISTS comissao_percentual_autz_select ON public.comissao_percentual_autorizados;
CREATE POLICY comissao_percentual_autz_select ON public.comissao_percentual_autorizados
  FOR SELECT TO authenticated USING (public.comissao_pode_ajustar(empresa_id) OR public.pode_gerir_rh(empresa_id));
-- audit-migration-style: allow-silent-drop recriada logo abaixo nesta migration, com nome que diz a regra
DROP POLICY IF EXISTS comissao_padrao_so_quem_ajusta ON public.parametros_sistema;
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS comissao_padrao_so_quem_ve ON public.parametros_sistema;
CREATE POLICY comissao_padrao_so_quem_ve ON public.parametros_sistema AS RESTRICTIVE FOR SELECT TO authenticated
  USING (nome NOT LIKE 'comissao.%' OR public.comissao_pode_ver(empresa_id));

-- As tres leituras passam a aceitar quem ve; o resto do corpo fica igual ao que esta no banco.
DO $leituras$
DECLARE
  f text;
  v_def text;
BEGIN
  FOREACH f IN ARRAY ARRAY['public.comissao_percentual_efetivo(uuid,uuid,date)',
                           'public.comissao_por_colaborador(uuid)', 'public.comissao_regras_listar(uuid)'] LOOP
    v_def := pg_get_functiondef(f::regprocedure);
    CONTINUE WHEN strpos(v_def, 'public.comissao_pode_ver(') > 0;
    IF strpos(v_def, 'public.comissao_pode_ajustar(') = 0 THEN
      RAISE EXCEPTION '% mudou: o trecho esperado nao foi encontrado', f;
    END IF;
    EXECUTE replace(v_def, 'public.comissao_pode_ajustar(', 'public.comissao_pode_ver(');
  END LOOP;
END
$leituras$;

-- 2. HISTORICO DE CARGO --------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.colaborador_cargos_historico (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid NOT NULL REFERENCES public.empresas(id),
  colaborador_id uuid NOT NULL REFERENCES public.colaboradores(id),
  cargo_id uuid REFERENCES public.cargos(id),
  cargo text,
  desde date NOT NULL,
  registrado_por uuid DEFAULT auth.uid(),
  registrado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
  promocao_id uuid
);
CREATE INDEX IF NOT EXISTS idx_colaborador_cargos_historico
  ON public.colaborador_cargos_historico (colaborador_id, registrado_em DESC);
CREATE INDEX IF NOT EXISTS idx_colaborador_cargos_historico_cargo
  ON public.colaborador_cargos_historico (cargo_id) WHERE cargo_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_colaborador_cargos_historico_empresa
  ON public.colaborador_cargos_historico (empresa_id);
COMMENT ON TABLE public.colaborador_cargos_historico IS
  'Cargo de cada pessoa e desde quando vale. So entra linha. Numa data, vale a ultima registrada entre as que ja tinham comecado: ela substitui o que foi registrado antes para dali em diante.';
COMMENT ON COLUMN public.colaborador_cargos_historico.promocao_id IS
  'Promocao que deu a data. Sem chave estrangeira: a promocao pode ser excluida e o historico fica.';

ALTER TABLE public.colaborador_cargos_historico ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.colaborador_cargos_historico FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.colaborador_cargos_historico FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON TABLE public.colaborador_cargos_historico TO authenticated, service_role;
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS colaborador_cargos_historico_leitura ON public.colaborador_cargos_historico;
CREATE POLICY colaborador_cargos_historico_leitura ON public.colaborador_cargos_historico
  FOR SELECT TO authenticated
  USING (public.pode_gerir_rh(empresa_id) OR public.sou_o_colaborador(colaborador_id));

CREATE OR REPLACE FUNCTION public.fn_colaborador_cargos_historico_protege()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  RAISE EXCEPTION 'historico de cargo nao muda nem se apaga' USING ERRCODE = '42501';
END
$fn$;
REVOKE ALL ON FUNCTION public.fn_colaborador_cargos_historico_protege() FROM PUBLIC, anon, authenticated;
-- audit-migration-style: allow-silent-drop gatilhos criados nesta migration; o drop so permite reaplicar
DROP TRIGGER IF EXISTS trg_colaborador_cargos_historico_protege ON public.colaborador_cargos_historico;
CREATE TRIGGER trg_colaborador_cargos_historico_protege
  BEFORE UPDATE OR DELETE ON public.colaborador_cargos_historico
  FOR EACH ROW EXECUTE FUNCTION public.fn_colaborador_cargos_historico_protege();
-- audit-migration-style: allow-silent-drop recriado logo abaixo nesta migration
DROP TRIGGER IF EXISTS trg_colaborador_cargos_historico_protege_truncate ON public.colaborador_cargos_historico;
CREATE TRIGGER trg_colaborador_cargos_historico_protege_truncate
  BEFORE TRUNCATE ON public.colaborador_cargos_historico
  FOR EACH STATEMENT EXECUTE FUNCTION public.fn_colaborador_cargos_historico_protege();

-- Troca de cargo vale de hoje em diante; promocao registrada vale da data de vigencia dela.
CREATE OR REPLACE FUNCTION public.fn_colaborador_cargo_historico()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE
  v_hoje date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
  v_desde date;
  v_promocao uuid;
BEGIN
  IF NEW.empresa_id IS NULL THEN
    RETURN NULL;
  ELSIF TG_OP = 'INSERT' THEN
    v_desde := COALESCE(NEW.data_admissao, v_hoje);
  ELSIF (NEW.cargo_id, NEW.cargo, NEW.empresa_id) IS DISTINCT FROM (OLD.cargo_id, OLD.cargo, OLD.empresa_id) THEN
    -- promocoes.data_vigencia e texto: so conta data de verdade, em AAAA-MM-DD. So conta a promocao que
    -- ainda nao virou historico: registrada depois da ultima linha da pessoa, ou corrigida desde entao.
    SELECT p.id, v.vigencia INTO v_promocao, v_desde
      FROM public.promocoes p
      CROSS JOIN LATERAL (
        SELECT GREATEST(CASE WHEN public.carga_valor_aceito('public.colaboradores', 'data_admissao', p.data_vigencia)
                             THEN p.data_vigencia::date END, NEW.data_admissao) AS vigencia,
               public.carga_valor_aceito('public.colaboradores', 'data_admissao', p.data_vigencia) AS valida
      ) v
      LEFT JOIN LATERAL (
        SELECT h.cargo_id, h.desde FROM public.colaborador_cargos_historico h
         WHERE h.promocao_id = p.id ORDER BY h.registrado_em DESC LIMIT 1
      ) usada ON true
     WHERE p.colaborador_id = NEW.id AND p.cargo_novo_id = NEW.cargo_id
       AND NEW.cargo_id IS DISTINCT FROM OLD.cargo_id
       AND v.valida AND p.data_vigencia <= to_char(v_hoje, 'YYYY-MM-DD')
       AND CASE WHEN usada.desde IS NULL
             THEN p.created_at > COALESCE((SELECT max(h.registrado_em) FROM public.colaborador_cargos_historico h
                                            WHERE h.colaborador_id = NEW.id), '-infinity')
             ELSE (usada.cargo_id, usada.desde) IS DISTINCT FROM (p.cargo_novo_id, v.vigencia) END
     ORDER BY p.data_vigencia DESC, p.created_at DESC
     LIMIT 1;
    -- Readmitido ja com outro cargo: vale da nova admissao, e nao do dia em que o RH lancou.
    IF v_desde IS NULL AND OLD.status = 'desligado' AND NEW.status <> 'desligado'
       AND NEW.data_admissao > COALESCE(OLD.data_desligamento, OLD.data_admissao) THEN
      v_desde := LEAST(NEW.data_admissao, v_hoje);
    END IF;
    -- Ninguem tem cargo antes de entrar.
    v_desde := GREATEST(COALESCE(v_desde, v_hoje), NEW.data_admissao);
  ELSE
    RETURN NULL;
  END IF;
  INSERT INTO public.colaborador_cargos_historico (empresa_id, colaborador_id, cargo_id, cargo, desde, promocao_id)
  VALUES (NEW.empresa_id, NEW.id, NEW.cargo_id, NEW.cargo, v_desde, v_promocao);
  RETURN NULL;
END
$fn$;
REVOKE ALL ON FUNCTION public.fn_colaborador_cargo_historico() FROM PUBLIC, anon, authenticated;
-- audit-migration-style: allow-silent-drop gatilho criado nesta migration; o drop so permite reaplicar
DROP TRIGGER IF EXISTS trg_colaborador_cargo_historico ON public.colaboradores;
CREATE TRIGGER trg_colaborador_cargo_historico
  AFTER INSERT OR UPDATE ON public.colaboradores
  FOR EACH ROW EXECUTE FUNCTION public.fn_colaborador_cargo_historico();

-- Promocao ja aplicada e corrigida (data ou cargo): o cargo anterior volta desde a data antiga e o novo vale
-- da data certa. Se o cargo mudou de novo depois dela, nao mexe. Excluir a promocao nao muda o cadastro,
-- entao tambem nao muda o historico.
CREATE OR REPLACE FUNCTION public.fn_promocao_corrige_historico()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE
  v_ultima public.colaborador_cargos_historico%ROWTYPE;
  v_anterior public.colaborador_cargos_historico%ROWTYPE;
  v_pessoa public.colaboradores%ROWTYPE;
  v_nova date;
BEGIN
  SELECT * INTO v_ultima FROM public.colaborador_cargos_historico h
   WHERE h.colaborador_id = OLD.colaborador_id ORDER BY h.registrado_em DESC LIMIT 1;
  IF v_ultima.promocao_id IS DISTINCT FROM OLD.id
     OR NOT public.carga_valor_aceito('public.colaboradores', 'data_admissao', NEW.data_vigencia) THEN
    RETURN NULL;
  END IF;
  SELECT * INTO v_pessoa FROM public.colaboradores c WHERE c.id = OLD.colaborador_id;
  v_nova := GREATEST(NEW.data_vigencia::date, v_pessoa.data_admissao);
  IF (NEW.colaborador_id, NEW.cargo_novo_id, v_nova) IS NOT DISTINCT FROM (OLD.colaborador_id, v_ultima.cargo_id, v_ultima.desde) THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_anterior FROM public.colaborador_cargos_historico h
   WHERE h.colaborador_id = OLD.colaborador_id AND h.registrado_em < v_ultima.registrado_em
     AND h.promocao_id IS DISTINCT FROM OLD.id AND h.desde <= v_ultima.desde
   ORDER BY h.registrado_em DESC LIMIT 1;
  IF FOUND THEN
    INSERT INTO public.colaborador_cargos_historico (empresa_id, colaborador_id, cargo_id, cargo, desde, promocao_id)
    VALUES (v_anterior.empresa_id, v_anterior.colaborador_id, v_anterior.cargo_id, v_anterior.cargo, v_ultima.desde, OLD.id);
  END IF;
  -- O cadastro ja tem o cargo da promocao: so a data mudou (ou a tela desfez a edicao). Cargo diferente
  -- entra quando o cadastro for atualizado.
  IF NEW.colaborador_id = OLD.colaborador_id AND NEW.cargo_novo_id = v_pessoa.cargo_id THEN
    INSERT INTO public.colaborador_cargos_historico (empresa_id, colaborador_id, cargo_id, cargo, desde, promocao_id)
    VALUES (v_ultima.empresa_id, v_pessoa.id, v_pessoa.cargo_id, v_pessoa.cargo, v_nova, OLD.id);
  END IF;
  RETURN NULL;
END
$fn$;
REVOKE ALL ON FUNCTION public.fn_promocao_corrige_historico() FROM PUBLIC, anon, authenticated;
-- audit-migration-style: allow-silent-drop gatilho criado nesta migration; o drop so permite reaplicar
DROP TRIGGER IF EXISTS trg_promocao_corrige_historico ON public.promocoes;
CREATE TRIGGER trg_promocao_corrige_historico
  AFTER UPDATE OF colaborador_id, cargo_novo_id, data_vigencia ON public.promocoes
  FOR EACH ROW EXECUTE FUNCTION public.fn_promocao_corrige_historico();

-- Quem ja esta no cadastro: o cargo de hoje, desde a admissao. Nao muda nenhuma linha de pessoa.
INSERT INTO public.colaborador_cargos_historico (empresa_id, colaborador_id, cargo_id, cargo, desde)
SELECT c.empresa_id, c.id, c.cargo_id, c.cargo,
       COALESCE(c.data_admissao, (c.created_at AT TIME ZONE 'America/Sao_Paulo')::date)
  FROM public.colaboradores c
 WHERE c.empresa_id IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM public.colaborador_cargos_historico h WHERE h.colaborador_id = c.id);

-- 3. PERCENTUAL DE UMA DATA ----------------------------------------------------
CREATE OR REPLACE FUNCTION public.comissao_resolver(_empresa_id uuid, _colaborador_id uuid, _data date)
RETURNS TABLE (percentual numeric, origem text, regra_id uuid, vigencia_inicio date)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
  WITH colab AS (
    -- Cargo na data: a ultima linha registrada entre as que ja tinham comecado; antes da primeira, a mais
    -- antiga; sem nenhuma, o do cadastro.
    SELECT c.id,
           CASE WHEN h.id IS NULL THEN c.cargo_id ELSE h.cargo_id END AS cargo_id,
           CASE WHEN h.id IS NULL THEN c.cargo ELSE h.cargo END AS cargo
      FROM public.colaboradores c
      LEFT JOIN LATERAL (
        SELECT x.id, x.cargo_id, x.cargo
          FROM public.colaborador_cargos_historico x
         WHERE x.colaborador_id = c.id AND x.empresa_id = _empresa_id
         ORDER BY (x.desde <= _data) DESC,
                  CASE WHEN x.desde <= _data THEN x.registrado_em END DESC,
                  x.desde, x.registrado_em DESC
         LIMIT 1
      ) h ON true
     WHERE c.id = _colaborador_id AND c.empresa_id = _empresa_id
  ), vigentes AS (
    SELECT r.* FROM public.comissao_regras r
     WHERE r.empresa_id = _empresa_id AND r.arquivado_em IS NULL
       AND r.vigencia_inicio <= _data AND (r.vigencia_fim IS NULL OR r.vigencia_fim >= _data)
  ), candidatas AS (
    SELECT 1 AS ordem, v.percentual, 'pessoa'::text AS origem, v.id, v.vigencia_inicio
      FROM vigentes v JOIN colab ON v.colaborador_id = colab.id
    UNION ALL
    -- Cargo: pelo vinculo; sem vinculo, pelo nome do cargo.
    SELECT 2, v.percentual, 'cargo', v.id, v.vigencia_inicio
      FROM colab
      JOIN public.cargos k ON k.empresa_id = _empresa_id
       AND (k.id = colab.cargo_id
            OR (colab.cargo_id IS NULL AND lower(btrim(k.nome)) = lower(btrim(colab.cargo))))
      JOIN vigentes v ON v.cargo_id = k.id
    UNION ALL
    -- Padrao na data: historico; antes da primeira alteracao, o valor anterior dela.
    SELECT 3,
           COALESCE(
             (SELECT h.percentual_novo FROM public.comissao_percentual_historico h
               WHERE h.empresa_id = _empresa_id AND h.papel = 'padrao'
                 AND (h.alterado_em AT TIME ZONE 'America/Sao_Paulo')::date <= _data
               ORDER BY h.alterado_em DESC LIMIT 1),
             (SELECT COALESCE(h.percentual_anterior, 4) FROM public.comissao_percentual_historico h
               WHERE h.empresa_id = _empresa_id AND h.papel = 'padrao'
               ORDER BY h.alterado_em LIMIT 1),
             (SELECT nullif(p.valor, '')::numeric FROM public.parametros_sistema p
               WHERE p.empresa_id = _empresa_id AND p.nome = 'comissao.percentual_padrao'),
             4),
           CASE WHEN EXISTS (SELECT 1 FROM public.parametros_sistema p
                              WHERE p.empresa_id = _empresa_id AND p.nome = 'comissao.percentual_padrao')
                THEN 'padrao_empresa' ELSE 'padrao_sistema' END,
           NULL::uuid, NULL::date
      FROM colab
  )
  SELECT c.percentual, c.origem, c.id, c.vigencia_inicio
    FROM candidatas c
   ORDER BY c.ordem, c.vigencia_inicio DESC
   LIMIT 1;
$fn$;
REVOKE ALL ON FUNCTION public.comissao_resolver(uuid, uuid, date) FROM PUBLIC, anon, authenticated, service_role;

-- Aviso ao Champions: as trocas de cargo tambem sao datas de mudanca.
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

  SELECT c.id, c.empresa_id INTO v_pessoa
    FROM public.colaboradores c
   WHERE c.id = _colaborador_id
     -- Quem saiu ainda recebe o que muda ate a data da saida: vale para o acerto das vendas dele.
     AND (c.status <> 'desligado' OR c.data_desligamento IS NULL OR _desde <= c.data_desligamento);
  IF NOT FOUND THEN
    RETURN 0;
  END IF;

  FOR v_data IN
    WITH cargos_da_pessoa AS (
      SELECT h.cargo_id, h.cargo, h.desde FROM public.colaborador_cargos_historico h
       WHERE h.colaborador_id = v_pessoa.id AND h.empresa_id = v_pessoa.empresa_id
    ), regras AS (
      SELECT r.vigencia_inicio, r.vigencia_fim
        FROM public.comissao_regras r
        LEFT JOIN public.cargos k ON k.id = r.cargo_id
       WHERE r.empresa_id = v_pessoa.empresa_id AND r.arquivado_em IS NULL
         AND (r.colaborador_id = v_pessoa.id
              OR EXISTS (SELECT 1 FROM cargos_da_pessoa p
                          WHERE p.cargo_id = r.cargo_id
                             OR (p.cargo_id IS NULL AND lower(btrim(p.cargo)) = lower(btrim(k.nome)))))
    )
    SELECT _desde UNION
    SELECT vigencia_inicio FROM regras WHERE vigencia_inicio > _desde UNION
    SELECT vigencia_fim + 1 FROM regras WHERE vigencia_fim >= _desde UNION
    SELECT desde FROM cargos_da_pessoa WHERE desde > _desde UNION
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

-- Regra de cargo: avisa quem tem ou ja teve o cargo.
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
    PERFORM public.comissao_publicar_percentual(p.colaborador_id, v_desde)
       FROM (SELECT DISTINCT h.colaborador_id
               FROM public.colaborador_cargos_historico h JOIN public.cargos k ON k.id = NEW.cargo_id
              WHERE h.empresa_id = NEW.empresa_id
                AND (h.cargo_id = NEW.cargo_id
                     OR (h.cargo_id IS NULL AND lower(btrim(h.cargo)) = lower(btrim(k.nome))))) p;
  END IF;
  RETURN NULL;
END
$fn$;
REVOKE ALL ON FUNCTION public.fn_comissao_regra_publicar() FROM PUBLIC, anon, authenticated;

-- Troca de cargo: a partir da data em que o cargo novo passou a valer.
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
    -- Venda anterior a troca fica com o percentual do cargo que a pessoa tinha.
    SELECT LEAST(v_hoje, h.desde) INTO v_desde
      FROM public.colaborador_cargos_historico h
     WHERE h.colaborador_id = NEW.id ORDER BY h.registrado_em DESC LIMIT 1;
    v_desde := GREATEST(COALESCE(v_desde, v_hoje), NEW.data_admissao);
  ELSE
    RETURN NULL;
  END IF;
  PERFORM public.comissao_publicar_percentual(NEW.id, v_desde);
  RETURN NULL;
END
$fn$;
REVOKE ALL ON FUNCTION public.fn_comissao_colaborador_publicar() FROM PUBLIC, anon, authenticated;

-- Correcao de promocao nao passa pelo cadastro: avisa pelo historico, no fim da transacao.
CREATE OR REPLACE FUNCTION public.fn_comissao_historico_publicar()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  PERFORM public.comissao_publicar_percentual(NEW.colaborador_id, NEW.desde);
  RETURN NULL;
END
$fn$;
REVOKE ALL ON FUNCTION public.fn_comissao_historico_publicar() FROM PUBLIC, anon, authenticated;
-- audit-migration-style: allow-silent-drop gatilho criado nesta migration; o drop so permite reaplicar
DROP TRIGGER IF EXISTS trg_comissao_historico_publicar ON public.colaborador_cargos_historico;
CREATE CONSTRAINT TRIGGER trg_comissao_historico_publicar
  AFTER INSERT ON public.colaborador_cargos_historico DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW WHEN (NEW.promocao_id IS NOT NULL)
  EXECUTE FUNCTION public.fn_comissao_historico_publicar();

-- 4. DATA PASSADA E QUEM FEZ ---------------------------------------------------
ALTER TABLE public.comissao_regras
  ADD COLUMN IF NOT EXISTS encerrado_por uuid,
  ADD COLUMN IF NOT EXISTS arquivado_por uuid;

-- Limite: o mes corrente. Mes anterior pode ja ter comissao firmada e folha fechada.
CREATE OR REPLACE FUNCTION public.comissao_primeiro_dia_ajustavel()
RETURNS date LANGUAGE sql STABLE SET search_path = pg_catalog, public, pg_temp AS $fn$
  SELECT date_trunc('month', now() AT TIME ZONE 'America/Sao_Paulo')::date;
$fn$;
REVOKE ALL ON FUNCTION public.comissao_primeiro_dia_ajustavel() FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.salvar_comissao_regra(
  _empresa_id uuid, _escopo text, _alvo_id uuid, _percentual numeric, _inicio date, _motivo text DEFAULT NULL
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE
  v_id uuid := gen_random_uuid();
  v_email text;
BEGIN
  IF NOT coalesce(public.comissao_pode_ajustar(_empresa_id), false) THEN
    RAISE EXCEPTION 'sem permissao para ajustar comissao' USING ERRCODE = '42501';
  END IF;
  IF _percentual IS NULL OR _percentual < 0 OR _percentual > 100 THEN
    RAISE EXCEPTION 'percentual deve estar entre 0 e 100' USING ERRCODE = '22023';
  END IF;
  IF _inicio IS NULL OR _alvo_id IS NULL THEN
    RAISE EXCEPTION 'alvo e inicio da vigencia sao obrigatorios' USING ERRCODE = '22023';
  END IF;
  IF _inicio < public.comissao_primeiro_dia_ajustavel() THEN
    RAISE EXCEPTION 'a regra nao pode comecar antes do primeiro dia deste mes' USING ERRCODE = '22023';
  END IF;
  IF NOT coalesce(CASE _escopo
       WHEN 'cargo' THEN EXISTS (SELECT 1 FROM public.cargos c WHERE c.id = _alvo_id AND c.empresa_id = _empresa_id)
       WHEN 'colaborador' THEN EXISTS (SELECT 1 FROM public.colaboradores c WHERE c.id = _alvo_id AND c.empresa_id = _empresa_id)
     END, false) THEN
    RAISE EXCEPTION 'cargo ou colaborador nao encontrado nesta empresa' USING ERRCODE = '22023';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('comissao:' || _empresa_id::text || _alvo_id::text, 0));

  IF EXISTS (
    SELECT 1 FROM public.comissao_regras r
     WHERE r.empresa_id = _empresa_id AND COALESCE(r.colaborador_id, r.cargo_id) = _alvo_id
       AND r.arquivado_em IS NULL
       AND (r.vigencia_inicio >= _inicio OR r.vigencia_fim >= _inicio)
  ) THEN
    RAISE EXCEPTION 'ja existe regra para este periodo: escolha um inicio posterior ou cancele a regra'
      USING ERRCODE = '22023';
  END IF;

  SELECT u.email INTO v_email FROM auth.users u WHERE u.id = auth.uid();

  -- Encerra a regra em aberto na vespera da nova (vinculo conferido no commit).
  UPDATE public.comissao_regras r
     SET vigencia_fim = _inicio - 1, encerrado_por = auth.uid(), encerrado_por_email = v_email, encerrado_em = now(),
         encerrada_por_regra_id = v_id
   WHERE r.empresa_id = _empresa_id AND COALESCE(r.colaborador_id, r.cargo_id) = _alvo_id
     AND r.arquivado_em IS NULL AND r.vigencia_fim IS NULL;

  INSERT INTO public.comissao_regras
    (id, empresa_id, escopo, cargo_id, colaborador_id, percentual, vigencia_inicio, motivo, criado_por, criado_por_email)
  VALUES (v_id, _empresa_id, _escopo,
          CASE WHEN _escopo = 'cargo' THEN _alvo_id END,
          CASE WHEN _escopo = 'colaborador' THEN _alvo_id END,
          _percentual, _inicio, nullif(btrim(_motivo), ''), auth.uid(), v_email);

  RETURN v_id;
END
$fn$;

CREATE OR REPLACE FUNCTION public.encerrar_comissao_regra(_regra_id uuid, _fim date)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE
  r public.comissao_regras%ROWTYPE;
BEGIN
  SELECT * INTO r FROM public.comissao_regras WHERE id = _regra_id FOR UPDATE;
  IF NOT coalesce(public.comissao_pode_ajustar(r.empresa_id), false) THEN
    RAISE EXCEPTION 'sem permissao para ajustar comissao' USING ERRCODE = '42501';
  END IF;
  IF r.arquivado_em IS NOT NULL OR r.vigencia_fim IS NOT NULL THEN
    RAISE EXCEPTION 'regra ja encerrada ou cancelada' USING ERRCODE = '22023';
  END IF;
  IF _fim IS NULL OR _fim < r.vigencia_inicio THEN
    RAISE EXCEPTION 'o fim nao pode ser anterior ao inicio da regra' USING ERRCODE = '22023';
  END IF;
  IF _fim < public.comissao_primeiro_dia_ajustavel() - 1 THEN
    RAISE EXCEPTION 'o fim nao pode ser anterior ao ultimo dia do mes passado' USING ERRCODE = '22023';
  END IF;
  UPDATE public.comissao_regras
     SET vigencia_fim = _fim, encerrado_em = now(), encerrado_por = auth.uid(),
         encerrado_por_email = (SELECT u.email FROM auth.users u WHERE u.id = auth.uid())
   WHERE id = _regra_id;
END
$fn$;

-- Cancela (arquiva) regra que ainda nao valeu em dia anterior a hoje.
CREATE OR REPLACE FUNCTION public.arquivar_comissao_regra(_regra_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE
  r public.comissao_regras%ROWTYPE;
BEGIN
  SELECT * INTO r FROM public.comissao_regras WHERE id = _regra_id FOR UPDATE;
  IF NOT coalesce(public.comissao_pode_ajustar(r.empresa_id), false) THEN
    RAISE EXCEPTION 'sem permissao para ajustar comissao' USING ERRCODE = '42501';
  END IF;
  IF r.arquivado_em IS NOT NULL THEN
    RAISE EXCEPTION 'regra ja cancelada' USING ERRCODE = '22023';
  END IF;
  IF r.vigencia_inicio < (now() AT TIME ZONE 'America/Sao_Paulo')::date THEN
    RAISE EXCEPTION 'regra que ja valeu nao pode ser cancelada: encerre' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.comissao_regras s
     WHERE s.empresa_id = r.empresa_id
       AND COALESCE(s.colaborador_id, s.cargo_id) = COALESCE(r.colaborador_id, r.cargo_id)
       AND s.arquivado_em IS NULL AND s.vigencia_inicio > r.vigencia_inicio
  ) THEN
    RAISE EXCEPTION 'cancele antes a regra mais nova' USING ERRCODE = '22023';
  END IF;

  UPDATE public.comissao_regras
     SET arquivado_em = now(), arquivado_por = auth.uid(),
         arquivado_por_email = (SELECT u.email FROM auth.users u WHERE u.id = auth.uid())
   WHERE id = _regra_id;

  -- Reabre a anterior que esta regra tinha encerrado.
  UPDATE public.comissao_regras
     SET vigencia_fim = NULL, encerrado_em = NULL, encerrado_por = NULL, encerrado_por_email = NULL,
         encerrada_por_regra_id = NULL
   WHERE encerrada_por_regra_id = _regra_id AND arquivado_em IS NULL;
END
$fn$;

-- 5. UMA FONTE SO --------------------------------------------------------------
-- Closer e SDR valiam so num campo da tela, que o calculo nao lia. O dado fica em parametros_sistema.
-- Se algum valor for diferente do padrao, precisa virar regra de cargo antes: a migration para e avisa.
DO $papeis$
DECLARE
  v_fora text;
BEGIN
  SELECT string_agg(p.nome || ' = ' || p.valor, ', ') INTO v_fora
    FROM public.parametros_sistema p
   WHERE p.nome LIKE 'comissao.percentual.%' AND nullif(p.valor, '') IS NOT NULL
     AND p.valor::numeric IS DISTINCT FROM COALESCE(
           (SELECT nullif(d.valor, '')::numeric FROM public.parametros_sistema d
             WHERE d.empresa_id = p.empresa_id AND d.nome = 'comissao.percentual_padrao'), 4)
     AND NOT EXISTS (
           SELECT 1 FROM public.comissao_regras r JOIN public.cargos k ON k.id = r.cargo_id
            WHERE r.empresa_id = p.empresa_id AND r.arquivado_em IS NULL
              AND lower(btrim(k.nome)) = substr(p.nome, length('comissao.percentual.') + 1));
  IF v_fora IS NOT NULL THEN
    RAISE EXCEPTION 'percentual por papel diferente do padrao e sem regra de cargo: %', v_fora;
  END IF;
END
$papeis$;

CREATE OR REPLACE FUNCTION public.comissao_percentual_vigente(_empresa_id uuid, _papel text DEFAULT 'padrao')
RETURNS TABLE (percentual numeric, origem text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE
  v_hoje date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
  -- autorizacao: quem tem sessao so le se ve a comissao da empresa.
  IF auth.uid() IS NOT NULL AND NOT coalesce(public.comissao_pode_ver(_empresa_id), false) THEN
    RAISE EXCEPTION 'empresa fora do escopo do solicitante' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  WITH cargo AS (
    SELECT r.percentual AS v
      FROM public.comissao_regras r JOIN public.cargos k ON k.id = r.cargo_id
     WHERE r.empresa_id = _empresa_id AND r.arquivado_em IS NULL
       AND lower(btrim(k.nome)) = lower(btrim(coalesce(_papel, 'padrao')))
       AND r.vigencia_inicio <= v_hoje AND (r.vigencia_fim IS NULL OR r.vigencia_fim >= v_hoje)
     ORDER BY r.vigencia_inicio DESC
     LIMIT 1
  ), padrao AS (
    SELECT nullif(p.valor, '')::numeric AS v
      FROM public.parametros_sistema p
     WHERE p.empresa_id = _empresa_id AND p.nome = 'comissao.percentual_padrao'
  )
  SELECT coalesce((SELECT v FROM cargo), (SELECT v FROM padrao), 4)::numeric,
         CASE
           WHEN (SELECT v FROM cargo) IS NOT NULL THEN 'cargo'
           WHEN (SELECT v FROM padrao) IS NOT NULL THEN 'padrao_empresa'
           ELSE 'padrao_sistema'
         END;
END
$fn$;
COMMENT ON FUNCTION public.comissao_percentual_vigente(uuid, text) IS
  'Percentual de hoje: regra do cargo com esse nome, senao o padrao da empresa, senao 4%. Para uma pessoa e uma data, use comissao_percentual_efetivo.';

-- So o padrao tem campo proprio; cargo e pessoa sao regras com vigencia.
DO $salvar$
DECLARE
  v_def text := pg_get_functiondef('public.salvar_comissao_percentual(uuid,text,numeric)'::regprocedure);
  v_de text := $t$  IF _percentual IS NULL OR _percentual < 0$t$;
BEGIN
  IF strpos(v_def, 'percentual por cargo ou por pessoa') > 0 THEN
    RETURN;
  END IF;
  IF strpos(v_def, v_de) = 0 THEN
    RAISE EXCEPTION 'salvar_comissao_percentual mudou: o trecho esperado nao foi encontrado';
  END IF;
  EXECUTE replace(v_def, v_de, $t$  IF v_papel <> 'padrao' THEN
    RAISE EXCEPTION 'percentual por cargo ou por pessoa e regra com vigencia: use salvar_comissao_regra'
      USING ERRCODE = '22023';
  END IF;
$t$ || v_de);
END
$salvar$;
