-- ============================================================
-- [secdef-authz] comissao_percentual_vigente: prova AUTORIZACAO no corpo
--
-- A 20261215140000 criou comissao_percentual_vigente(_empresa_id, _papel)
-- como SECURITY DEFINER (atravessa o RLS) e deu EXECUTE a `authenticated`,
-- mas o corpo lia `parametros_sistema` do `_empresa_id` RECEBIDO sem
-- conferir vinculo do solicitante. Qualquer usuario autenticado lia o
-- percentual de comissao de qualquer empresa passando outro uuid.
--
-- O gate `Integridade do banco canonico (live)` reprovou com
-- "[secdef-authz] public.comissao_percentual_vigente() — executavel por:
-- authenticated" depois que o lote canonico aplicou a migration.
--
-- Correcao: quando ha sessao (auth.uid() nao nulo), o tenant passa a ser
-- provado por public.pertence_a_empresa(_empresa_id), o predicado canonico
-- de isolamento multi-tenant. Chamador sem sessao (service_role, cron,
-- Champions pelo bridge) continua podendo consultar qualquer empresa -- e
-- a mesma semantica de antes, e `anon` nao tem EXECUTE.
-- ============================================================

CREATE OR REPLACE FUNCTION public.comissao_percentual_vigente(
  _empresa_id uuid,
  _papel text DEFAULT 'padrao'
)
RETURNS TABLE (percentual numeric, origem text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $fn$
BEGIN
  -- autorizacao: quem tem sessao so le a propria empresa.
  IF auth.uid() IS NOT NULL AND NOT public.pertence_a_empresa(_empresa_id) THEN
    RAISE EXCEPTION 'empresa fora do escopo do solicitante'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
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
END;
$fn$;

REVOKE ALL ON FUNCTION public.comissao_percentual_vigente(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.comissao_percentual_vigente(uuid, text) TO authenticated, service_role;

COMMENT ON FUNCTION public.comissao_percentual_vigente(uuid, text) IS
  'DD-32: percentual de comissao vigente para consumidores (Champions). papel padrao = ''padrao''. Com sessao, exige public.pertence_a_empresa(_empresa_id).';
