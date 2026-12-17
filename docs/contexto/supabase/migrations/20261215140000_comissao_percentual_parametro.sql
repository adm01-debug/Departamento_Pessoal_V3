-- =============================================================================
-- R-COMISSAO-PERCENTUAL (DD-32 / RD:8 / RD:17) — percentual de comissao vira
-- parametro do DP V3, ajustavel em tela, com historico append-only.
--
-- Origem da regra (dono, 14/12/2026):
--   * `~/projetos/_docs/ECOSSISTEMA-COORDENACAO/DOMINIO/RESPOSTAS-DO-DONO.md`:8
--     -> comissao de 4% (Closer e SDR; SDR ainda a confirmar).
--   * `RESPOSTAS-DO-DONO.md`:17 -> quem ajusta e a DIRETORA FINANCEIRA
--     (Danila). Nao existe cargo "Coordenador Financeiro" separado.
--   * `MEDICOES-3.md`:595 -> o dono do parametro passa a ser o DP V3 (tela
--     nova); o Champions calcula lendo o DP em vez da tabela propria por papel.
--
-- Estado anterior: nao existia percentual parametrizado. A tabela `comissoes`
-- guarda valor lancado por colaborador (nao percentual) e o calculo no DP trata
-- comissao como "evento variavel por rubrica". Nada era reaproveitavel como
-- fonte de percentual, entao o numero entra em `parametros_sistema` — a mesma
-- fonte que a tela de Folha ja usa — e o historico fica em tabela propria.
--
-- Autorizacao: nao existe papel de cargo no banco (`app_role` = admin, gestor,
-- rh, user, supervisor, coordenador) e criar um valor `diretor` no enum exigiria
-- ALTER TYPE ADD VALUE, que nao roda no mesmo lote transacional do pipeline.
-- A permissao e explicita por usuario em `comissao_percentual_autorizados`
-- (grant/revoke por email, admin), com `is_admin` sempre autorizado — assim a
-- Diretora Financeira ganha a permissao sem inventar cargo nem adivinhar nome.
--
-- Contrato para o Champions: `comissao_percentual_vigente(empresa_id, papel)`
-- devolve (percentual, origem) e cai em `comissao.percentual_padrao` e depois
-- em 4 quando a empresa nunca configurou. Aditiva e idempotente.
-- =============================================================================

-- 1. Percentual padrao por empresa (4%, RD:8), sem sobrescrever valor existente.
INSERT INTO public.parametros_sistema (empresa_id, nome, valor, tipo_dado)
SELECT e.id, 'comissao.percentual_padrao', '4', 'number'
  FROM public.empresas e
 WHERE NOT EXISTS (
   SELECT 1 FROM public.parametros_sistema p
    WHERE p.empresa_id = e.id AND p.nome = 'comissao.percentual_padrao'
 );

-- 2. Percentual por papel (closer e sdr sao os papeis da DD-32).
INSERT INTO public.parametros_sistema (empresa_id, nome, valor, tipo_dado)
SELECT e.id, v.nome, '4', 'number'
  FROM public.empresas e
 CROSS JOIN (VALUES ('comissao.percentual.closer'), ('comissao.percentual.sdr')) AS v(nome)
 WHERE NOT EXISTS (
   SELECT 1 FROM public.parametros_sistema p
    WHERE p.empresa_id = e.id AND p.nome = v.nome
 );

COMMENT ON COLUMN public.parametros_sistema.valor IS
  'Valor do parametro como texto. Chaves em uso: folha.* e comissao.percentual_padrao / comissao.percentual.<papel> (DD-32, RD:8/RD:17).';

-- 3. Historico append-only: cada gravacao deixa anterior -> novo, quem e quando.
CREATE TABLE IF NOT EXISTS public.comissao_percentual_historico (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID NOT NULL REFERENCES public.empresas(id) ON DELETE CASCADE,
  papel TEXT NOT NULL,
  percentual_anterior NUMERIC(6,3),
  percentual_novo NUMERIC(6,3) NOT NULL,
  usuario_id UUID,
  usuario_email TEXT,
  alterado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT comissao_percentual_hist_valor_chk
    CHECK (percentual_novo >= 0 AND percentual_novo <= 100)
);

CREATE INDEX IF NOT EXISTS idx_comissao_percentual_hist_empresa
  ON public.comissao_percentual_historico (empresa_id, papel, alterado_em DESC);

ALTER TABLE public.comissao_percentual_historico ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comissao_percentual_historico FORCE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.comissao_percentual_historico FROM anon;
GRANT SELECT ON TABLE public.comissao_percentual_historico TO authenticated;
GRANT ALL ON TABLE public.comissao_percentual_historico TO service_role;

-- Mesmo trigger append-only das demais trilhas do DP (honra o GUC de expurgo
-- LGPD so para o caminho autorizado).
-- audit-migration-style: allow-silent-drop trigger criado nesta mesma migration; DROP e idempotencia do re-run.
DROP TRIGGER IF EXISTS tr_comissao_percentual_hist_append_only ON public.comissao_percentual_historico;
CREATE TRIGGER tr_comissao_percentual_hist_append_only
  BEFORE UPDATE OR DELETE ON public.comissao_percentual_historico
  FOR EACH ROW EXECUTE FUNCTION public.audit_log_append_only();

-- 4. Quem pode ajustar (RD:17) — permissao explicita por usuario/empresa.
CREATE TABLE IF NOT EXISTS public.comissao_percentual_autorizados (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID NOT NULL REFERENCES public.empresas(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  user_email TEXT,
  concedido_por UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revogado_em TIMESTAMPTZ,
  CONSTRAINT comissao_percentual_autorizados_uniq UNIQUE (empresa_id, user_id)
);

ALTER TABLE public.comissao_percentual_autorizados ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comissao_percentual_autorizados FORCE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.comissao_percentual_autorizados FROM anon;
GRANT SELECT ON TABLE public.comissao_percentual_autorizados TO authenticated;
GRANT ALL ON TABLE public.comissao_percentual_autorizados TO service_role;

-- 5. Autorizacao efetiva: admin sempre; senao precisa da linha ativa.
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
       OR EXISTS (
         SELECT 1 FROM public.comissao_percentual_autorizados a
          WHERE a.empresa_id = _empresa_id
            AND a.user_id = auth.uid()
            AND a.revogado_em IS NULL
       )
     );
$fn$;

REVOKE ALL ON FUNCTION public.comissao_pode_ajustar(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.comissao_pode_ajustar(uuid) TO authenticated, service_role;

-- audit-migration-style: allow-silent-drop policy criada nesta mesma migration; DROP e idempotencia do re-run.
DROP POLICY IF EXISTS comissao_percentual_autz_select ON public.comissao_percentual_autorizados;
CREATE POLICY comissao_percentual_autz_select ON public.comissao_percentual_autorizados
  FOR SELECT TO authenticated
  USING (public.comissao_pode_ajustar(empresa_id));


COMMENT ON FUNCTION public.comissao_pode_ajustar(uuid) IS
  'RD:17: true para admin ou usuario autorizado em comissao_percentual_autorizados (Diretora Financeira).';

-- 6. Leitura vigente: papel -> padrao da empresa -> 4%.
CREATE OR REPLACE FUNCTION public.comissao_percentual_vigente(
  _empresa_id uuid,
  _papel text DEFAULT 'padrao'
)
RETURNS TABLE (percentual numeric, origem text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $fn$
  WITH papel AS (
    SELECT nullif(p.valor, '')::numeric AS v
      FROM public.parametros_sistema p
     WHERE p.empresa_id = _empresa_id
       AND p.nome = 'comissao.percentual.' || lower(coalesce(_papel, 'padrao'))
  ), padrao AS (
    SELECT nullif(p.valor, '')::numeric AS v
      FROM public.parametros_sistema p
     WHERE p.empresa_id = _empresa_id
       AND p.nome = 'comissao.percentual_padrao'
  )
  SELECT coalesce((SELECT v FROM papel), (SELECT v FROM padrao), 4)::numeric AS percentual,
         CASE
           WHEN (SELECT v FROM papel) IS NOT NULL THEN 'papel'
           WHEN (SELECT v FROM padrao) IS NOT NULL THEN 'padrao_empresa'
           ELSE 'padrao_sistema'
         END AS origem;
$fn$;

REVOKE ALL ON FUNCTION public.comissao_percentual_vigente(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.comissao_percentual_vigente(uuid, text) TO authenticated, service_role;

COMMENT ON FUNCTION public.comissao_percentual_vigente(uuid, text) IS
  'DD-32: percentual de comissao vigente para consumidores (Champions). papel padrao = ''padrao''.';

-- 7. Gravacao: valida faixa, grava em parametros_sistema e registra historico.
CREATE OR REPLACE FUNCTION public.salvar_comissao_percentual(
  _empresa_id uuid,
  _papel text,
  _percentual numeric
)
RETURNS TABLE (papel text, percentual numeric, percentual_anterior numeric)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $fn$
DECLARE
  v_papel text := lower(btrim(coalesce(_papel, 'padrao')));
  v_nome  text;
  v_antes numeric;
  v_email text;
  v_uid   uuid := auth.uid();
BEGIN
  IF _empresa_id IS NULL THEN
    RAISE EXCEPTION 'empresa obrigatoria' USING ERRCODE = '22023';
  END IF;
  IF v_papel !~ '^[a-z_]{2,40}$' THEN
    RAISE EXCEPTION 'papel invalido: %', _papel USING ERRCODE = '22023';
  END IF;
  IF _percentual IS NULL OR _percentual < 0 OR _percentual > 100 THEN
    RAISE EXCEPTION 'percentual deve estar entre 0 e 100' USING ERRCODE = '22023';
  END IF;
  IF NOT public.comissao_pode_ajustar(_empresa_id) THEN
    RAISE EXCEPTION 'somente a Diretora Financeira ajusta o percentual de comissao'
      USING ERRCODE = '42501';
  END IF;

  v_nome := CASE WHEN v_papel = 'padrao'
                 THEN 'comissao.percentual_padrao'
                 ELSE 'comissao.percentual.' || v_papel END;

  SELECT nullif(p.valor, '')::numeric
    INTO v_antes
    FROM public.parametros_sistema p
   WHERE p.empresa_id = _empresa_id AND p.nome = v_nome;

  IF v_antes IS NOT NULL AND v_antes = _percentual THEN
    RETURN QUERY SELECT v_papel, v_antes, v_antes;
    RETURN;
  END IF;

  INSERT INTO public.parametros_sistema (empresa_id, nome, valor, tipo_dado)
  VALUES (_empresa_id, v_nome, trim(to_char(_percentual, 'FM999990.999')), 'number')
  ON CONFLICT (empresa_id, nome)
  DO UPDATE SET valor = EXCLUDED.valor, updated_at = now();

  SELECT u.email INTO v_email FROM auth.users u WHERE u.id = v_uid;

  INSERT INTO public.comissao_percentual_historico
    (empresa_id, papel, percentual_anterior, percentual_novo, usuario_id, usuario_email)
  VALUES (_empresa_id, v_papel, v_antes, _percentual, v_uid, v_email);

  RETURN QUERY SELECT v_papel, _percentual, v_antes;
END;
$fn$;

REVOKE ALL ON FUNCTION public.salvar_comissao_percentual(uuid, text, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.salvar_comissao_percentual(uuid, text, numeric) TO authenticated, service_role;

COMMENT ON FUNCTION public.salvar_comissao_percentual(uuid, text, numeric) IS
  'RD:8/RD:17: grava comissao.percentual_padrao|comissao.percentual.<papel> e registra no historico append-only. Restrito a admin/Diretora Financeira.';

-- 8. Concessao/revogacao da permissao (admin), por email do usuario.
CREATE OR REPLACE FUNCTION public.autorizar_comissao_percentual(
  _empresa_id uuid,
  _email text,
  _autorizar boolean DEFAULT true
)
-- Colunas de saida com prefixo para nao colidirem com as colunas da tabela.
RETURNS TABLE (autorizado_user_id uuid, autorizado_user_email text, autorizado boolean)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $fn$
DECLARE
  v_uid    uuid := auth.uid();
  v_target uuid;
  v_email  text := lower(btrim(coalesce(_email, '')));
BEGIN
  IF _empresa_id IS NULL OR v_email = '' THEN
    RAISE EXCEPTION 'empresa e email obrigatorios' USING ERRCODE = '22023';
  END IF;
  IF NOT public.is_admin(v_uid) THEN
    RAISE EXCEPTION 'somente admin concede a permissao de ajuste de comissao'
      USING ERRCODE = '42501';
  END IF;

  SELECT u.id INTO v_target FROM auth.users u WHERE lower(u.email) = v_email;
  IF v_target IS NULL THEN
    RAISE EXCEPTION 'usuario nao encontrado: %', v_email USING ERRCODE = 'P0002';
  END IF;

  IF _autorizar THEN
    INSERT INTO public.comissao_percentual_autorizados
      (empresa_id, user_id, user_email, concedido_por, revogado_em)
    VALUES (_empresa_id, v_target, v_email, v_uid, NULL)
    ON CONFLICT (empresa_id, user_id)
    DO UPDATE SET revogado_em = NULL,
                  user_email = EXCLUDED.user_email,
                  concedido_por = EXCLUDED.concedido_por,
                  created_at = now();
  ELSE
    UPDATE public.comissao_percentual_autorizados a
       SET revogado_em = now()
     WHERE a.empresa_id = _empresa_id AND a.user_id = v_target;
  END IF;

  RETURN QUERY SELECT v_target, v_email, _autorizar;
END;
$fn$;

REVOKE ALL ON FUNCTION public.autorizar_comissao_percentual(uuid, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.autorizar_comissao_percentual(uuid, text, boolean) TO authenticated, service_role;

COMMENT ON FUNCTION public.autorizar_comissao_percentual(uuid, text, boolean) IS
  'RD:17: admin concede/revoga, por email, quem ajusta o percentual de comissao (Diretora Financeira).';

-- 9. RLS do historico: le quem ajusta; escrita so pela funcao. Sem policy de
--    UPDATE/DELETE — o trigger append-only tambem barra.
-- audit-migration-style: allow-silent-drop policy criada nesta mesma migration; DROP e idempotencia do re-run.
DROP POLICY IF EXISTS comissao_percentual_hist_select ON public.comissao_percentual_historico;
CREATE POLICY comissao_percentual_hist_select ON public.comissao_percentual_historico
  FOR SELECT TO authenticated
  USING (public.comissao_pode_ajustar(empresa_id));
