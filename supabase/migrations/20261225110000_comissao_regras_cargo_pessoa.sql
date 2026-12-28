-- =============================================================================
-- Comissao gerenciavel por cargo e por pessoa (dono, 25/12).
--   Precedencia: pessoa > cargo > padrao da empresa (4%).
--   Cada regra tem vigencia; nada se apaga: so encerra ou arquiva (cancela).
--   Gravacao somente pelas funcoes abaixo. Edita: admin, RH da empresa ou quem
--   foi autorizado em comissao_percentual_autorizados.
-- O padrao segue em parametros_sistema (comissao.percentual_padrao).
-- Aditiva e idempotente.
-- =============================================================================

-- 1. RH da empresa passa a gerir a comissao (pode_gerir_rh ja inclui admin).
CREATE OR REPLACE FUNCTION public.comissao_pode_ajustar(_empresa_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $fn$
  SELECT _empresa_id IS NOT NULL
     AND (
       public.is_admin(auth.uid())
       OR public.pode_gerir_rh(_empresa_id)
       OR EXISTS (
         SELECT 1 FROM public.comissao_percentual_autorizados a
          WHERE a.empresa_id = _empresa_id
            AND a.user_id = auth.uid()
            AND a.revogado_em IS NULL
       )
     );
$fn$;

-- 2. Parametros comissao.* so mudam pela funcao salvar_comissao_percentual
--    (permissao + historico). RESTRICTIVE: soma-se as policies existentes.
-- audit-migration-style: allow-silent-drop policies criadas nesta mesma migration; DROP e idempotencia do re-run.
DROP POLICY IF EXISTS parametros_comissao_sem_insert_direto ON public.parametros_sistema;
CREATE POLICY parametros_comissao_sem_insert_direto ON public.parametros_sistema
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (nome NOT LIKE 'comissao.%');
-- audit-migration-style: allow-silent-drop recriado logo abaixo nesta migration; DROP e idempotencia do re-run.
DROP POLICY IF EXISTS parametros_comissao_sem_update_direto ON public.parametros_sistema;
CREATE POLICY parametros_comissao_sem_update_direto ON public.parametros_sistema
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (nome NOT LIKE 'comissao.%')
  WITH CHECK (nome NOT LIKE 'comissao.%');
-- audit-migration-style: allow-silent-drop recriado logo abaixo nesta migration; DROP e idempotencia do re-run.
DROP POLICY IF EXISTS parametros_comissao_sem_delete_direto ON public.parametros_sistema;
CREATE POLICY parametros_comissao_sem_delete_direto ON public.parametros_sistema
  AS RESTRICTIVE FOR DELETE TO authenticated
  USING (nome NOT LIKE 'comissao.%');

-- 3. Regras por cargo e por pessoa.
CREATE TABLE IF NOT EXISTS public.comissao_regras (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID NOT NULL REFERENCES public.empresas(id),
  escopo TEXT NOT NULL CHECK (escopo IN ('cargo', 'colaborador')),
  cargo_id UUID REFERENCES public.cargos(id),
  colaborador_id UUID REFERENCES public.colaboradores(id),
  percentual NUMERIC(6,3) NOT NULL CHECK (percentual >= 0 AND percentual <= 100),
  vigencia_inicio DATE NOT NULL,
  vigencia_fim DATE,
  motivo TEXT CHECK (char_length(motivo) <= 500),
  criado_por UUID,
  criado_por_email TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  encerrado_por_email TEXT,
  encerrado_em TIMESTAMPTZ,
  encerrada_por_regra_id UUID REFERENCES public.comissao_regras(id) DEFERRABLE INITIALLY DEFERRED,
  arquivado_por_email TEXT,
  arquivado_em TIMESTAMPTZ,
  CONSTRAINT comissao_regras_alvo_chk CHECK (
    (escopo = 'cargo' AND cargo_id IS NOT NULL AND colaborador_id IS NULL)
    OR (escopo = 'colaborador' AND colaborador_id IS NOT NULL AND cargo_id IS NULL)
  ),
  CONSTRAINT comissao_regras_vigencia_chk CHECK (vigencia_fim IS NULL OR vigencia_fim >= vigencia_inicio)
);

-- Uma unica regra em aberto por alvo.
CREATE UNIQUE INDEX IF NOT EXISTS uq_comissao_regras_aberta
  ON public.comissao_regras (empresa_id, COALESCE(colaborador_id, cargo_id))
  WHERE vigencia_fim IS NULL AND arquivado_em IS NULL;
CREATE INDEX IF NOT EXISTS idx_comissao_regras_alvo
  ON public.comissao_regras (empresa_id, COALESCE(colaborador_id, cargo_id), vigencia_inicio DESC);

ALTER TABLE public.comissao_regras ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comissao_regras FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.comissao_regras FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON TABLE public.comissao_regras TO authenticated, service_role;

-- audit-migration-style: allow-silent-drop policy criada nesta mesma migration; DROP e idempotencia do re-run.
DROP POLICY IF EXISTS comissao_regras_select ON public.comissao_regras;
CREATE POLICY comissao_regras_select ON public.comissao_regras
  FOR SELECT TO authenticated
  USING (public.comissao_pode_ajustar(empresa_id));

-- Nada se apaga e o que foi decidido nao se reescreve.
CREATE OR REPLACE FUNCTION public.comissao_regras_protege()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public, pg_temp
AS $fn$
BEGIN
  IF TG_OP <> 'UPDATE' THEN
    RAISE EXCEPTION 'regras de comissao nao se apagam: encerre ou arquive';
  END IF;
  IF (NEW.id, NEW.empresa_id, NEW.escopo, NEW.cargo_id, NEW.colaborador_id, NEW.percentual,
      NEW.vigencia_inicio, NEW.motivo, NEW.criado_por, NEW.criado_por_email, NEW.criado_em)
     IS DISTINCT FROM
     (OLD.id, OLD.empresa_id, OLD.escopo, OLD.cargo_id, OLD.colaborador_id, OLD.percentual,
      OLD.vigencia_inicio, OLD.motivo, OLD.criado_por, OLD.criado_por_email, OLD.criado_em) THEN
    RAISE EXCEPTION 'regra de comissao e imutavel: crie uma nova';
  END IF;
  IF OLD.arquivado_em IS NOT NULL THEN
    RAISE EXCEPTION 'regra arquivada nao muda';
  END IF;
  -- O fim so e reaberto quando a regra que o causou foi arquivada.
  IF OLD.vigencia_fim IS NOT NULL AND NEW.vigencia_fim IS DISTINCT FROM OLD.vigencia_fim
     AND NOT (NEW.vigencia_fim IS NULL AND EXISTS (
       SELECT 1 FROM public.comissao_regras s
        WHERE s.id = OLD.encerrada_por_regra_id AND s.arquivado_em IS NOT NULL)) THEN
    RAISE EXCEPTION 'vigencia encerrada nao muda';
  END IF;
  RETURN NEW;
END;
$fn$;
REVOKE ALL ON FUNCTION public.comissao_regras_protege() FROM PUBLIC, anon, authenticated;

-- audit-migration-style: allow-silent-drop triggers criados nesta mesma migration; DROP e idempotencia do re-run.
DROP TRIGGER IF EXISTS tr_comissao_regras_protege ON public.comissao_regras;
CREATE TRIGGER tr_comissao_regras_protege
  BEFORE UPDATE OR DELETE ON public.comissao_regras
  FOR EACH ROW EXECUTE FUNCTION public.comissao_regras_protege();
-- audit-migration-style: allow-silent-drop recriado logo abaixo nesta migration; DROP e idempotencia do re-run.
DROP TRIGGER IF EXISTS tr_comissao_regras_protege_truncate ON public.comissao_regras;
CREATE TRIGGER tr_comissao_regras_protege_truncate
  BEFORE TRUNCATE ON public.comissao_regras
  FOR EACH STATEMENT EXECUTE FUNCTION public.comissao_regras_protege();

-- 4. Gravacao.
CREATE OR REPLACE FUNCTION public.salvar_comissao_regra(
  _empresa_id uuid,
  _escopo text,
  _alvo_id uuid,
  _percentual numeric,
  _inicio date,
  _motivo text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $fn$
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
     SET vigencia_fim = _inicio - 1, encerrado_por_email = v_email, encerrado_em = now(),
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
END;
$fn$;

CREATE OR REPLACE FUNCTION public.encerrar_comissao_regra(_regra_id uuid, _fim date)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $fn$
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
  UPDATE public.comissao_regras
     SET vigencia_fim = _fim, encerrado_em = now(),
         encerrado_por_email = (SELECT u.email FROM auth.users u WHERE u.id = auth.uid())
   WHERE id = _regra_id;
END;
$fn$;

-- Cancela (arquiva) regra que ainda nao valeu em dia anterior a hoje.
CREATE OR REPLACE FUNCTION public.arquivar_comissao_regra(_regra_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $fn$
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
     SET arquivado_em = now(),
         arquivado_por_email = (SELECT u.email FROM auth.users u WHERE u.id = auth.uid())
   WHERE id = _regra_id;

  -- Reabre a anterior que esta regra tinha encerrado.
  UPDATE public.comissao_regras
     SET vigencia_fim = NULL, encerrado_em = NULL, encerrado_por_email = NULL, encerrada_por_regra_id = NULL
   WHERE encerrada_por_regra_id = _regra_id AND arquivado_em IS NULL;
END;
$fn$;

-- 5. Leitura. Resolucao interna (sem EXECUTE para a API).
CREATE OR REPLACE FUNCTION public.comissao_resolver(_empresa_id uuid, _colaborador_id uuid, _data date)
RETURNS TABLE (percentual numeric, origem text, regra_id uuid, vigencia_inicio date)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $fn$
  WITH colab AS (
    SELECT c.id, c.cargo_id, c.cargo
      FROM public.colaboradores c
     WHERE c.id = _colaborador_id AND c.empresa_id = _empresa_id
  ), vigentes AS (
    SELECT r.* FROM public.comissao_regras r
     WHERE r.empresa_id = _empresa_id AND r.arquivado_em IS NULL
       AND r.vigencia_inicio <= _data AND (r.vigencia_fim IS NULL OR r.vigencia_fim >= _data)
  ), candidatas AS (
    SELECT 1 AS ordem, v.percentual, 'pessoa'::text AS origem, v.id, v.vigencia_inicio
      FROM vigentes v JOIN colab ON v.colaborador_id = colab.id
    UNION ALL
    -- Cargo: pelo vinculo; sem vinculo, pelo nome do cargo no cadastro.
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
             (SELECT h.percentual_anterior FROM public.comissao_percentual_historico h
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

-- Taxa de uma pessoa numa data: contrato para consumidores (Champions, folha).
CREATE OR REPLACE FUNCTION public.comissao_percentual_efetivo(
  _empresa_id uuid,
  _colaborador_id uuid,
  _data date DEFAULT NULL
)
RETURNS TABLE (percentual numeric, origem text, regra_id uuid, vigencia_inicio date)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $fn$
BEGIN
  -- Com sessao: quem gere a comissao, ou a propria pessoa.
  IF auth.uid() IS NOT NULL
     AND NOT coalesce(public.comissao_pode_ajustar(_empresa_id), false)
     AND NOT EXISTS (SELECT 1 FROM public.colaboradores c
                      WHERE c.id = _colaborador_id AND c.empresa_id = _empresa_id AND c.user_id = auth.uid()) THEN
    RAISE EXCEPTION 'sem permissao para ler esta comissao' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY SELECT * FROM public.comissao_resolver(
    _empresa_id, _colaborador_id, coalesce(_data, (now() AT TIME ZONE 'America/Sao_Paulo')::date));
END;
$fn$;

CREATE OR REPLACE FUNCTION public.comissao_por_colaborador(_empresa_id uuid)
RETURNS TABLE (colaborador_id uuid, nome text, cargo text, percentual numeric, origem text, vigencia_inicio date)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $fn$
BEGIN
  IF NOT coalesce(public.comissao_pode_ajustar(_empresa_id), false) THEN
    RAISE EXCEPTION 'sem permissao para ler a comissao' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT c.id, c.nome_completo::text, c.cargo::text, e.percentual, e.origem, e.vigencia_inicio
    FROM public.colaboradores c
   CROSS JOIN LATERAL public.comissao_resolver(
     _empresa_id, c.id, (now() AT TIME ZONE 'America/Sao_Paulo')::date) e
   WHERE c.empresa_id = _empresa_id AND c.status <> 'desligado'
   ORDER BY c.nome_completo;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.comissao_regras_listar(_empresa_id uuid)
RETURNS TABLE (
  id uuid, escopo text, alvo_id uuid, alvo_nome text, percentual numeric,
  vigencia_inicio date, vigencia_fim date, situacao text, motivo text,
  criado_por_email text, criado_em timestamptz, encerrado_por_email text, arquivado_por_email text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $fn$
BEGIN
  IF NOT coalesce(public.comissao_pode_ajustar(_empresa_id), false) THEN
    RAISE EXCEPTION 'sem permissao para ler a comissao' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT r.id, r.escopo, COALESCE(r.colaborador_id, r.cargo_id),
         COALESCE(c.nome_completo, k.nome)::text, r.percentual, r.vigencia_inicio, r.vigencia_fim,
         CASE
           WHEN r.arquivado_em IS NOT NULL THEN 'cancelada'
           WHEN r.vigencia_inicio > h.hoje THEN 'futura'
           WHEN r.vigencia_fim < h.hoje THEN 'encerrada'
           ELSE 'vigente'
         END,
         r.motivo, r.criado_por_email, r.criado_em, r.encerrado_por_email, r.arquivado_por_email
    FROM public.comissao_regras r
    LEFT JOIN public.colaboradores c ON c.id = r.colaborador_id
    LEFT JOIN public.cargos k ON k.id = r.cargo_id
   CROSS JOIN (SELECT (now() AT TIME ZONE 'America/Sao_Paulo')::date AS hoje) h
   WHERE r.empresa_id = _empresa_id
   ORDER BY r.criado_em DESC;
END;
$fn$;

REVOKE ALL ON FUNCTION public.salvar_comissao_regra(uuid, text, uuid, numeric, date, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.encerrar_comissao_regra(uuid, date) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.arquivar_comissao_regra(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.comissao_percentual_efetivo(uuid, uuid, date) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.comissao_por_colaborador(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.comissao_regras_listar(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.salvar_comissao_regra(uuid, text, uuid, numeric, date, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.encerrar_comissao_regra(uuid, date) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.arquivar_comissao_regra(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.comissao_percentual_efetivo(uuid, uuid, date) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.comissao_por_colaborador(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.comissao_regras_listar(uuid) TO authenticated, service_role;
